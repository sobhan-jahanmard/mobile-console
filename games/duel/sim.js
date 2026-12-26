// نبرد عناصر — منطق مبارزه‌ی دونفره (2.5D: حرکت روی یک خط، کاراکترها سه‌بعدی).
// فقط روی گوشی میزبان با گام ثابت ۶۰ فریم بر ثانیه اجرا می‌شه. همه‌ی زمان‌ها بر حسب فریم‌اند.
//
// ورودی هر بازیکن: {x, y, b}  —  b یه bitmask ـه (چیدمان سبک بازی‌های مبارزه‌ای کلاسیک):
//   بیت ۰ «۱» مشت جلو · ۱ «۲» مشت عقب · ۲ «۳» لگد جلو · ۳ «۴» لگد عقب · ۴ دفاع · ۵ گرفتن · ۶ قدرت
//
// هر مبارز جدول خودش رو در CHARS داره (جهت‌ها نسبت به رو به حریف: ← عقب، → جلو):
//   normals: ردیف ۵ بی‌جهت، ۲ پایین، ۴ عقب، ۶ جلو · air: وسط پرش · wake: ↑ + دکمه موقع بلند شدن
//   routes: رشته‌ها؛ فقط وقتی ادامه دارن که ضربه‌ی قبلی خورده باشه. دو دکمه با هم (k: BP|BK) یعنی هم‌زمان
//   specials: sp(حرکت، دکمه، ضربه، هوایی) با BF (←→)، DF (↓→)، DB (↓←)، DU (↓↑ بی‌دکمه)؛ آخرین حرکتِ شروع‌شده برنده‌ست
//     plain: a motion that only gives a plain blow (never in the middle of a string)
//   ضربه‌ای که خورد یا دفاع شد با حرکت ویژه کنسل می‌شه. L1 ضربه‌ی نهایی. →→ دَش، ←← جاخالی، دکمه‌ی گرفتن یا ۱+۳ = گرفتن
//   لیستی که بازیکن می‌بینه: controllers/duel/moves.js · تمرین: createSim({practice}) — کامپیوتر بی‌حرکت، جان تموم نمی‌شه

import { SCENES, farAt, placeAt, within } from './scenes.js';
import { GRABS, grabOf, onPath, reach, shareAt } from './grabs.js';
import { BTN, COMMON, METER_MAX } from './roster/common.js';
import { FIGHTERS, ROSTER, each } from './roster/index.js';
import { SEEN } from './roster/seen.js';

const FPS = 60;
export { BTN, METER_MAX, ROSTER };
const { FP, BP, FK, BK, BLOCK, THROW, POWER } = BTN;
const ATTACK = FP | BP | FK | BK;

const WALL = 4.6;
const START_X = 1.7;
const BODY_R = 0.3;           // × size of the fighter
const MIN_GAP = 0.8;
const GRAVITY = 19;
// A jump peaks at about 2 m. It stays above CLEAR for half a second, long enough to pass over a standing opponent.
const JUMP = { vy: 9.8, vx: 3.3, g: 23.5 };
const CLEAR = 1.05;
const ROUND_TIME = 90;
const WINS_NEEDED = 2;
const MAX_ROUNDS = 5;
const BUFFER = 10;
const CHORD = 4;            // buttons pressed within this many frames belong together (1+3); later ones wait for their turn
const WAIT = 30;            // a second press that waits behind the first is forgotten after this many frames
const PORTAL = 40;          // Ghost Hashashin's pit: from the grip under the floor to the slam
const LATE = 4;             // a motion that is finished this many frames after its button still counts
const HIST = 90;            // تاریخچه‌ی جهت‌ها برای تشخیص حرکت ویژه (فریم)
const MOTION_WIN = 20;      // دسته‌ی لمسی دقیق نیست: پنجره‌ی بلندتر از دسته‌ی واقعی
// On a touch pad the thumb stays on the last direction while the other hand reaches 1-4. Holding the last direction
// keeps the motion alive this long, and the earlier parts are counted back from where that hold started.
const MOTION_HOLD = 40;
const DOWN_HOLD = 55;        // the same for a motion that begins with ↓: nobody walks that way, so it can wait longer for its button
const METER_RATE = 0.675;   // half of the first versions: a finisher takes twice as long to earn
const BAR = 100;
const JUGGLE_MAX = 6;
const AIR_CHAIN = 3;        // hits of one string in the air
const COUNTER = 7;          // a guard raised at most this many frames before the blow answers it (`riposte`)
const COUNTER_WAIT = 90;    // and not again before this many frames: tapping R2 all the time is no answer
const SOFT = 0.13;          // bodies that meet slide apart at most this far in a frame, so that nobody jumps
const BREAK_COST = BAR;     // R2 + L1 while being hit: one bar throws the attacker off
// بلند شدن: برای همه یک اندازه (هیچ‌کدوم نقطه‌ضعف نشه). شکلش برای هر مبارز فرق داره (rig.js)
export const GETUP = 30;
const DRAG = 0.86;          // کم شدن سرعت در هر فریم بعد از ضربه

// ---------------- حرکات ----------------
// s: شروع ، a: فعال ، r: برگشت (فریم) · h: ارتفاع ضربه — high (از روی نشسته رد می‌شه) ، mid ،
// low (باید نشسته دفاع کرد) ، over/air (باید ایستاده دفاع کرد) · hs/bs: گیجی بعد از خوردن/دفاع
// k: دکمه‌ی این ضربه وسط رشته (دو بیت = دو دکمه با هم) · crouch: بدن پایینه · around: دو طرف رو می‌زنه
// riposte: the blow of a guard raised at the last moment (R2 within COUNTER frames of the hit); only fighters who have a move with this name
// last: what is different about the last hit of a move with `hits` (it knocks down, the ones before it only shake)
// up: the frame a `rise` leaves the floor, when that is before it hits · about: the frame he turns round in the air
// hits: فریم‌هایی که ضربه‌ی بعدی همون حرکت باز می‌شه · hang: تا این فریم تو هوا می‌مونه · dive: سرعت شیرجه
// ward: nothing that flies comes nearer than this while the blow lasts · wardAt: [from, to]: while these frames last, and from every side
// across: a `tele` that comes out on the far side of the rival, wherever that one looks · after: the blow goes on as a paired scene (grabs.js)
// glide: [frame, speed]: he travels at that speed from this frame until the blow lands (a roll covers ground) · zoom: how much the camera leans in when it lands · blade: steel does it (sound)
// sky: he leaps out of the picture and comes down on the rival, wherever that one is: { up: leaves the floor, seek: [above everything, the place is
// fixed], fall: he comes down, high, touch: how high his feet still are when the blow lands at `s`, gap: from him to the rival }
// Every fighter has his tables in roster/<id>.js
export const CHARS = each('char');
for (const ch in CHARS) CHARS[ch].grab = GRABS[ch];
const BURNS = new Set(['ember', 'kaveh', 'zahhak', 'sohrab', 'arash']);      // their blows are fire (Zahhak's and Arash's: red and gold light that burns the same way)
// دکمه‌ی هر ضربه وسط رشته: ضربه‌های ایستاده‌ی بی‌جهت، یا k خود حرکت
for (const C of Object.values(CHARS)) {
  C.key = {};
  for (const b of [FP, BP, FK, BK]) C.key[C.normals[5][b]] = b;
  for (const [n, m] of Object.entries(C.moves)) if (m.k) C.key[n] = m.k;
}

// body: ارتفاع از بدن پرتاب‌کننده · grav: قوس · unblock: دفاع نمی‌شه · clone: سایه‌ی شبگرد
export const PROJ = Object.assign({}, ...Object.values(FIGHTERS).map((f) => f.proj));

const BANDS = { high: [1.25, 1.7], mid: [0.6, 1.3], low: [0.0, 0.5] };

// CPU uses the same stick, button edges, recovery and move costs as a human.
// Decide in short bursts, never from the opponent's pending inputs.
function computer() {
  const plan = [];
  function hold(frames, x = 0, y = 0, b = 0) {
    const input = { x, y, b };
    for (let i = 0; i < frames; i++) plan.push(input);
  }
  return (self, rival, shots) => {
    if (!plan.length) {
      const distance = Math.abs(self.x - rival.x), forward = Math.sign(rival.x - self.x);
      const danger = rival.st === 'atk' && distance < 1.65 ||
        shots.some(p => p.owner === rival && !p.spent && Math.abs(p.x - self.x) < 2);
      const roll = Math.random();
      if (self.st === 'hit' && rival.combo >= 3 && self.meter >= BREAK_COST && roll < .12) {
        hold(3, 0, 0, BLOCK | POWER); hold(8);
      } else if (self.st === 'atk' && rival.st === 'fly' && self.contact >= 0 && roll < .5) {
        // Follow a launch into the air
        hold(6, 0, -1); hold(6); hold(2, 0, 0, FP); hold(9); hold(2, 0, 0, BP); hold(9); hold(2, 0, 0, FK); hold(12);
      } else if (self.meter >= METER_MAX && (distance < 2.6 || CHARS[self.ch].moves.ult?.ult === 'call') && roll < .45) {
        hold(2, 0, 0, POWER); hold(30);
      } else if (danger && roll < .55) {
        hold(15, 0, Math.random() < .25 ? 1 : 0, BLOCK);
      } else if (distance > 1.22) {
        if (roll < .19 && distance > 1.8) {
          const list = CHARS[self.ch].specials.filter((s) => !s.air && !s.plain);
          const special = list[Math.floor(Math.random() * list.length)];
          if (special.motion === 'BF') hold(3, -forward);
          else hold(3, 0, 1);
          if (special.motion === 'DU') hold(2, 0, -1);
          else hold(2, special.motion === 'DB' ? -forward : forward, 0, special.btn);
          hold(25);
        } else hold(12, forward);
      } else if (roll < .16) hold(12, -forward);
      else if (roll < .28) hold(15, 0, 0, BLOCK);
      else {
        const grab = distance < .95 && (rival.st === 'block' || roll < .38);
        const attack = grab ? THROW : [FP, BP, FK, BK][Math.floor(Math.random() * 4)];
        hold(2, 0, !grab && roll > .79 ? 1 : 0, attack);
        hold(10);
        if (attack === FP || attack === FK) hold(2, 0, 0, attack === FP ? BP : BK);
        hold(9);
      }
    }
    return plan.shift();
  };
}

// practice: تمرین — کامپیوتر کاری نمی‌کنه، جان تموم نمی‌شه و دوباره پر می‌شه، وقت و راند نداره، نوار قدرت همیشه پره
// dummy: how the computer stands in practice, { low, guard }. It is read in every frame, so the host changes it during the match
export function createSim({ players, lang = 'fa', practice = false, dummy = {} }) {
  const cpu = players[1].cpu && !practice ? computer() : null;
  const floor = practice ? 1 : 0;
  const en = lang === 'en';
  const fighterName = f => en ? charOf(f).nameEn : charOf(f).name;
  const roster = players.slice(0, 2);
  const F = roster.map((p, i) => ({
    id: p.id, name: p.name, color: p.color, ch: ROSTER.includes(p.ch) ? p.ch : ROSTER[i % ROSTER.length],
    wins: 0, meter: 0,
    // لباس دوم: وقتی هر دو یک کاراکتر رو انتخاب کردن، نفر دوم رنگ دیگه‌ای می‌پوشه
    skin: p.skin === undefined ? (i === 1 && roster[0].ch === p.ch ? 1 : 0) : p.skin | 0,
  }));
  const charOf = (f) => CHARS[f.ch];
  const sizeOf = (f) => charOf(f).size || 1;
  const moveOf = (f, name) => charOf(f).moves[name] || COMMON[name];

  let phase = 'intro', pt = 0;         // intro | fight | ko | over
  let round = 1, timeLeft = ROUND_TIME * FPS;
  let freeze = 0, slow = 0, shake = 0, zoom = 0, fxSerial = 0;
  let cin = null;                       // صحنه‌ی ضربه‌ی نهایی {att, def, t, len, kind}
  let msg = '', sub = '';
  const projs = [];
  const fx = [];                        // جلوه‌ها برای نما: جرقه، یخ‌زدگی، متن‌ها…
  let events = [];
  let winner = null, over = false, flawlessAt = 0;

  function resetFighter(f, i) {
    Object.assign(f, {
      x: i === 0 ? -START_X : START_X, y: 0, vx: 0, vy: 0, face: i === 0 ? 1 : -1,
      hp: 100, st: 'intro', t: 0, mv: null, hitDone: false, stun: 0,
      prevB: 0, buf: 0, bufT: 0, bufDir: 5, bufPower: false, bufThrow: false, hist: [], bufHist: [], bufAge: 0, next: null, fresh: 0, past: [], stepIn: 0, prevDir: 5,
      hidden: false, tw: 0, z: 0, jumpX: 0,
      combo: 0, comboShow: 0, comboDmg: 0, flash: 0, juggle: 0, freezeImm: 0, counterHit: false, ex: false,
      prone: false, route: [], contact: -1, guardAt: -1, counterWait: 0,
    });
  }
  function resetRound() {
    F.forEach(resetFighter);
    projs.length = 0;
    timeLeft = ROUND_TIME * FPS;
    phase = 'intro'; pt = 0; cin = null;
  }
  resetRound();

  // از هر پرتابه‌ی قدرت فقط یکی هم‌زمان تو هواست
  const busy = (f, name) => !!moveOf(f, name).proj && projs.some((p) => p.owner === f && !p.spent);
  const other = (f) => (f === F[0] ? F[1] : F[0]);
  const grounded = (f) => f.y <= 0.0001 && f.vy <= 0;
  const setState = (f, st) => {
    f.st = st; f.t = 0; f.mv = null; f.ex = false; f.dizzy = false;
    if (st !== 'down' && st !== 'getup' && st !== 'ko') f.prone = false;      // با صورت روی زمین
  };
  const grabbing = () => F.some((f) => f.st === 'throwing');
  const gain = (f, n) => { f.meter = Math.min(METER_MAX, f.meter + n * METER_RATE); };
  function addFx(k, x, y, extra) {
    fx.push(Object.assign({ n: ++fxSerial, k, x, y }, extra || {}));
    if (fx.length > 12) fx.shift();
  }
  const tenth = (v) => Math.round(v * 10) / 10;
  function popText(f, text, color) { addFx('text', f.x, 2.1, { text, color: color || '#ffd166', o: F.indexOf(f) }); }

  function invulnerable(f) {
    if (f.st === 'dashB' && f.t < 9) return true;
    if (f.st === 'atk') {
      const mv = moveOf(f, f.mv);
      if (mv && mv.inv && f.t >= mv.inv[0] && f.t < mv.inv[1]) return true;
    }
    return f.st === 'down' || f.st === 'getup' || f.st === 'ko' || f.st === 'thrown' || f.st === 'throwing' || f.st === 'intro' || f.st === 'win' || f.st === 'portal';
  }

  function hurtBand(f) {
    if (invulnerable(f)) return null;
    if (f.st === 'crouch' || f.st === 'cblock' || f.st === 'cbstun' || (f.st === 'atk' && (moveOf(f, f.mv) || {}).crouch && f.t < (SEEN[f.ch]?.[f.mv]?.[2] || 999))) return [0, Math.min(1.19, 1.15 * sizeOf(f))];      // a big one ducks deeper: high blows pass over everybody
    if (!grounded(f) || f.st === 'fly') return [f.y, f.y + 1.6 * sizeOf(f)];
    return [0, 1.8 * sizeOf(f)];
  }
  // What the eye sees counts: a blow reaches as far as hand, foot or weapon does on the screen, and who strikes is met where
  // his chest is, not where he stood. Measured from the picture by scripts/duel-reach.mjs (roster/seen.js)
  const farOf = (f, name, mv) => (mv.grow ? mv.reach[1] : Math.max(mv.reach[1], SEEN[f.ch]?.[name]?.[0] || 0));
  function frontOf(f, dir) {
    const R = BODY_R * sizeOf(f), lean = f.st === 'atk' && f.face === dir && SEEN[f.ch]?.[f.mv]?.[1];
    return lean ? Math.max(R, parseInt(lean[Math.min(lean.length - 1, f.t >> 2)], 36) * 0.05) : R;
  }
  function attackBand(f, mv) {
    if (mv.band) return mv.band;
    if (mv.h === 'air' || mv.rise) return [f.y + 0.3, f.y + 1.5];
    return BANDS[mv.h] || BANDS.mid;
  }
  const overlap = (a, b) => a && b && a[0] < b[1] && b[0] < a[1];

  function blocks(def, h, fromDir, both) {
    if (def.face !== -fromDir && !both) return false;          // از پشت نمی‌شه دفاع کرد
    if (def.st === 'block' || def.st === 'bstun') return h !== 'low';
    if (def.st === 'cblock' || def.st === 'cbstun') return h !== 'air' && h !== 'over' && h !== 'high';
    return false;
  }

  function startMove(f, name) {
    const mv = moveOf(f, name);
    if (!mv) return false;
    if (mv.cost) {
      if (f.meter < mv.cost) return false;
      f.meter -= mv.cost;
      popText(f, mv.ult ? (en ? 'Finisher!' : 'ضربه‌ی نهایی!') : (en ? 'Power!' : 'قدرتی!'), mv.ult ? '#ff5d73' : '#b388ff');
    }
    f.st = 'atk'; f.t = 0; f.mv = name; f.hitDone = false; f.ex = !!mv.ex || name.endsWith('EX');
    f.contact = -1;                        // فریمی که ضربه واقعاً نشست
    f.guardAt = -1;                        // فریمی که ضربه دفاع شد
    if (!mv.air && !mv.vx) f.vx = 0;
    f.buf = 0; f.bufT = 0; f.stepIn = 0;
    if (mv.ult) {
      // مکث کوتاه نمایشی قبل از ضربه‌ی نهایی
      freeze = 28; zoom = 1; addFx('ult', f.x, 1.2, { o: F.indexOf(f), ch: f.ch });
      events.push({ type: 'hit', ids: [f.id], power: 0.5, own: true });   // own: خودش شروع کرده، ضربه نخورده
      events.push({ type: 'ult', id: f.id, ch: f.ch });
    } else if (mv.tele && !mv.hide) {
      addFx('vanish', f.x, 1.0, { ch: f.ch });
      events.push({ type: 'tele', id: f.id, ch: f.ch });
    } else if (mv.proj || mv.cast) {
      events.push({ type: 'cast', id: f.id, ch: f.ch, ex: f.ex });
    } else if (name === 'slide') {
      events.push({ type: 'slide', id: f.id });
    } else {
      events.push({ type: 'swing', id: f.id, heavy: !!(mv.heavy || mv.kd), ch: f.ch, fire: !!(mv.rise || mv.fire), blade: !!mv.blade });
    }
    return true;
  }

  // ---------- ضربه خوردن ----------
  function applyHit(att, def, mv, opts = {}) {
    const dir = Math.sign(def.x - att.x) || att.face;
    let dmg = mv.dmg || 0;
    const counter = def.st === 'atk' && def.t < (moveOf(def, def.mv) || {}).s;
    if (counter && !opts.noCounter) { dmg *= 1.25; popText(att, en ? 'Counter!' : 'ضدحمله!', '#ffd166'); }
    if (++att.combo === 1) att.dazed = 0;
    att.comboShow = att.combo;
    const S = charOf(att).scale;
    const scale = S ? S[Math.min(att.combo, S.length) - 1] : Math.max(0.4, 1 - 0.1 * (att.combo - 1));
    if (att.dazed) dmg *= att.dazed;
    const real = S ? tenth(dmg * scale) : Math.max(1, Math.round(dmg * scale));
    att.comboDmg = tenth(att.comboDmg + real);
    def.hp = Math.max(floor, tenth(def.hp - real));
    def.flash = 6;
    gain(att, 8 + real * 1.1); gain(def, 5 + real * 0.7);
    const wasFrozen = def.st === 'frozen';
    if (wasFrozen) { addFx('shatter', def.x, 1.1, { ch: 'frost' }); events.push({ type: 'shatter', id: def.id }); }
    def.mv = null;
    if (mv.kd === 'floor') {      // a finisher that ends with him on the floor: he stays there, alive or not
      setState(def, def.hp <= 0 ? 'ko' : 'down'); def.stun = 42; def.vx = def.vy = def.y = 0;
      return;
    }
    if (def.hp <= 0) {
      setState(def, 'ko');
      def.vy = 5.5; def.vx = dir * 2.4; def.y = Math.max(def.y, 0.01);
      return;
    }
    if (opts.freeze && def.freezeImm <= 0 && grounded(def)) {
      setState(def, 'frozen');
      def.stun = opts.freeze; def.freezeImm = 240; def.vx = 0;
      addFx('freeze', def.x, 1.0, { o: F.indexOf(def), ch: att.ch });
      events.push({ type: 'freeze', id: def.id });
      popText(def, en ? 'Frozen!' : 'یخ زد!', '#9be7ff');
      return;
    }
    const airborne = !grounded(def) || def.st === 'fly';
    const reeling = def.dizzy && !airborne;      // a dizzy man falls at the first blow: that one is free, not a whole string
    if (airborne) def.juggle++;
    if (mv.portal && !airborne) {
      setState(def, 'portal');
      def.vy = def.vx = 0;
      addFx('vanish', def.x, .1, { ch:'shadow' });
    } else if (mv.kd === 'launch' || airborne) {
      setState(def, 'fly');
      // بعد از چند ضربه‌ی هوایی، حریف دیگه بالا نمی‌ره (جلوی کمبوی بی‌پایان)
      const tooMany = def.juggle > JUGGLE_MAX;
      def.vy = tooMany ? 1.5 : mv.kd === 'launch' ? 7.6 : mv.air ? 3.4 : 4.4;
      def.vx = mv.haul ? -dir * Math.min(3, Math.max(0, Math.abs(def.x - att.x) - mv.haul)) : dir * (mv.kd === 'launch' ? 1.2 : mv.air ? 0.9 : 1.7);      // haul: dragged towards him, down to that distance
      // The last hit of an air string drives the opponent into the floor
      if (mv.air && !tooMany && att.route.length >= AIR_CHAIN) { def.vy = -9.5; def.vx = dir * 1.6; }
      def.y = Math.max(def.y, 0.01);
    } else if (mv.kd === 'trip' || mv.kd === 'knock' || reeling) {
      setState(def, mv.kd !== 'trip' ? 'fly' : 'down');
      if (mv.kd !== 'trip') { def.vy = 4.5; def.vx = dir * 4; def.y = 0.01; }
      def.stun = 42; def.vx = def.vx || dir * 1.5;
    } else {
      setState(def, 'hit');
      def.stun = (mv.hs || 16) + (counter ? 6 : 0);
      // Dizzy until some frames after the attacker is free again, from near and far alike. Once in a combo, or the chain could go on for ever
      if (mv.daze && !att.dazed) { def.dizzy = true; att.dazed = mv.daze[1]; def.stun = Math.max(def.stun, mv.s + mv.a + mv.r - att.t + mv.daze[0]); }
      def.hitHigh = (mv.h === 'high' || mv.h === 'air' || mv.h === 'over');
      def.vx = dir * (mv.push || 1) * 4 * (opts.pushK ?? 1);
      if (Math.abs(def.x) > WALL - 0.2) att.vx = -dir * (mv.push || 1) * 3;
    }
    shake = Math.min(1, shake + 0.25 + (opts.power || 0.5) * 0.45);
    if (real >= 12) zoom = Math.max(zoom, 0.5);
  }

  function applyBlock(att, def, mv) {
    setState(def, def.st === 'cblock' || def.st === 'cbstun' ? 'cbstun' : 'bstun');
    def.stun = mv.bs || 10;
    const dir = Math.sign(def.x - att.x) || att.face;
    def.vx = dir * (mv.push || 1) * 3;
    if (mv.chip) def.hp = Math.max(1, def.hp - mv.chip);
    gain(def, 3); gain(att, 2);
    shake = Math.min(1, shake + 0.08);
  }

  // R2 at the last moment: the guard turns the blow away and answers it at once, each fighter in his own way
  function counter(att, def, mv, x, y) {
    if (practice && players[1].cpu && def === F[1]) return false;      // the dummy only guards, it never answers
    if (!moveOf(def, 'riposte') || def.st !== 'block' && def.st !== 'cblock' || def.t > COUNTER || def.counterWait || mv.cast || !grounded(att) || !grounded(def)) return false;
    def.counterWait = COUNTER_WAIT;
    def.face = att.x >= def.x ? 1 : -1;
    setState(att, 'recoil'); att.stun = 40; att.vx = 0;
    startMove(def, 'riposte'); def.route = ['riposte'];
    gain(def, 10);
    addFx('block', x, y, { o: F.indexOf(def), ch: def.ch });
    popText(def, en ? 'Counter!' : 'ضدحمله!', '#ffd166');
    events.push({ type: 'block', ids: [def.id], counter: def.ch }, { type: 'hit', ids: [att.id], power: 0.4, echo: true });
    freeze = 12; zoom = 1; shake = Math.min(1, shake + 0.35);
    return true;
  }

  // Does the blow of f meet d in frame t of the move? → where, or null
  function meets(f, d, name, t) {
    let mv = moveOf(f, name);
    if (!mv || !mv.reach || mv.proj || mv.ult || t < mv.s || t >= mv.s + mv.a) return null;
    if (mv.last && t >= mv.hits[mv.hits.length - 1]) mv = { ...mv, ...mv.last };
    const R = BODY_R * sizeOf(d), side = mv.around ? Math.sign(d.x - f.x) || f.face : f.face, rel = (d.x - f.x) * side;
    // زنجیر: هر فریم کمی دورتر می‌رسه
    const far = farOf(f, name, mv) * (mv.grow ? 0.12 + 0.88 * (t - mv.s + 1) / mv.a : 1);
    if (rel + R < mv.reach[0] || rel - (mv.throw ? R : frontOf(d, -side)) > far) return null;
    const at = { mv, side, rel, R, far };
    if (mv.throw) return at;
    at.ab = attackBand(f, mv); at.hb = hurtBand(d);
    return overlap(at.ab, at.hb) ? at : null;
  }
  function checkMelee(f, both) {
    if (f.hitDone) return;
    const d = other(f), at = meets(f, d, f.mv, f.t);
    if (at) land(f, d, { ...at, both });
  }
  // Both strike in the same frame and both would meet: nobody is first because of the side he plays on
  function clash() {
    const [a, b] = F, ready = (f) => {
      const mv = f.st === 'atk' && moveOf(f, f.mv);
      return mv && !mv.throw && (!f.hitDone || mv.hits?.includes(f.t + 1)) && !!meets(f, other(f), f.mv, f.t + 1);
    };
    const at = ready(a) && ready(b) ? meets(b, a, b.mv, b.t + 1) : null;
    return at && { ...at, both: true };
  }

  // From here on both follow one timeline (stepGrab). name: the blow that goes on as a scene
  function takeHold(f, d, name = null) {
    setState(f, 'throwing'); setState(d, 'thrown'); f.mv = name;
    for (const g of [f, d]) {
      g.buf = g.bufT = 0; g.bufThrow = g.bufPower = false; g.next = null;
      g.hist.length = 0; g.fresh = 0;
    }
    f.grabY = name ? f.y : 0;
    f.vx = f.vy = d.vx = d.vy = 0; f.y = f.grabY; d.y = 0;
    d.face = -f.face; d.hidden = false;
    f.grabGap = Math.abs(d.x - f.x); f.grabX = (f.x + d.x) / 2;
  }

  function land(f, d, at) {
    const { mv, side, rel, R, far } = at;
    if (mv.throw) {
      // گرفتن: فقط روی حریفی که روی زمینه و گیج یا تو هوا نیست
      if (!grounded(d) || invulnerable(d) || ['hit', 'fly', 'frozen', 'bstun', 'cbstun'].indexOf(d.st) >= 0) return;
      f.hitDone = true;
      if (d.st === 'atk' && d.mv === 'throw' && d.t <= moveOf(d, 'throw').s) {
        // هر دو هم‌زمان گرفتن: خنثی
        addFx('block', (f.x + d.x) / 2, 1.2);
        for (const g of [f, d]) { setState(g, 'bstun'); g.stun = 14; g.vx = -g.face * 3; }
        popText(f, en ? 'Escape!' : 'خنثی!', '#ffffff');
        return;
      }
      takeHold(f, d);
      popText(f, en ? 'Grab!' : 'گرفتن!', '#ffd166');
      events.push({ type: 'grab', id: f.id, ch: f.ch });
      events.push({ type: 'hit', ids: [d.id], power: 0.4 });
      return;
    }
    const { ab, hb } = at;
    f.hitDone = true;
    const y = mv.fy || (Math.max(ab[0], hb[0]) + Math.min(ab[1], hb[1])) / 2;
    const sx = f.x + side * Math.min(far, Math.max(rel - R * 0.5, mv.reach[0]));
    if (blocks(d, mv.h, side, mv.both)) {
      if (counter(f, d, mv, sx, y)) return;
      applyBlock(f, d, mv);
      f.guardAt = f.t;
      addFx('block', sx, y, { ch: d.ch, o: F.indexOf(d) });
      events.push({ type: 'block', ids: [d.id] });
      freeze = 3;
      if (mv.recoil) { setState(f, 'recoil'); f.stun = mv.recoil; f.vx = -f.face * 3.2; }
    } else if (mv.after && !at.both && grounded(d) && d.st !== 'fly') {
      takeHold(f, d, f.mv);      // he goes on with him: the beats of the scene hurt, not this contact
    } else {
      if (f.st === 'atk') f.contact = f.t;
      const power = (mv.dmg || 8) / 12;
      // وسط رشته حریف کم عقب می‌ره تا ضربه‌ی بعدی برسه؛ ضربه‌ی آخر کامل هل می‌ده
      const C = charOf(f), n = f.route.length;
      const more = n && C.routes.some((r) => r.length > n && f.route.every((m, i) => r[i] === m));
      applyHit(f, d, mv, { power, pushK: more ? 0.35 : 1, noCounter: at.both });
      addFx(mv.kd || mv.dmg >= 12 ? 'heavy' : 'hit', sx, y, { ch: f.ch, fire: BURNS.has(f.ch) && !!(mv.rise || mv.fire) });
      events.push({ type: 'hit', ids: [d.id], power, heavy: !!(mv.heavy || mv.kd), blade: !!mv.blade, dark: f.ch === 'shadow' && !!mv.tele, fire: BURNS.has(f.ch) && !!(mv.rise || mv.tele || mv.fire) });
      events.push({ type: 'hit', ids: [f.id], power: power * 0.25, echo: true });
      freeze = mv.stop || (mv.heavy || mv.kd ? 8 : 5);
      if (mv.zoom) zoom = Math.max(zoom, mv.zoom);
      // کشیدن با زنجیر: سرعتی که با اصطکاک حالت «hit» دقیقاً جلوی مشت تموم بشه
      if (mv.pull && d.st === 'hit') {
        d.vx = -f.face * Math.max(0, Math.abs(d.x - f.x) - mv.pull) * FPS * (1 - DRAG) / DRAG;
        popText(f, en ? 'Got you!' : 'گرفتمت!', '#ffae54');
      } else if (d.st === 'hit' && rel - R > far) d.vx -= side * (rel - R - far) * FPS * (1 - DRAG) / DRAG;      // struck while he leaned in: he stands up where he was met, so the string goes on
      if (d.st === 'ko') onKO(d);
    }
  }

  // ---------- ضربه‌ی نهایی ----------
  function checkUlt(f) {
    const mv = moveOf(f, f.mv);
    if (!mv || !mv.ult || f.hitDone || f.t < mv.s || f.t >= mv.s + mv.a) return;
    const d = other(f);
    if (invulnerable(d)) return;
    const rel = (d.x - f.x) * f.face;
    let hit = false;
    if (mv.ult === 'call') { f.vx = 0; hit = rel > 0 && d.y < 1.1; }      // he stands where he is: whom he has called comes from behind the rival, however far away that is
    else if (mv.ult === 'seat') { f.vx = 0; hit = rel > 0 && rel < mv.far && d.y < 1.1; }      // he sits down where he is and reaches out: only whom he can reach from there (Zahhak)
    else {
      // هجوم
      f.vx = f.face * 7;
      if (rel > 0 && rel < 1.04 && d.y < 1.1) hit = true;
    }
    if (!hit) return;
    f.hitDone = true;
    f.vx = 0;
    if (blocks(d, 'mid', f.face)) {
      applyBlock(f, d, { bs: 20, push: mv.ult === 'rush' ? 1.5 : 0, chip: 8 });
      addFx('block', d.x, 1.1, { ch: d.ch, o: F.indexOf(d) });
      return;
    }
    const S = SCENES[f.ch] || SCENES.ember, mid = (f.x + d.x) / 2;
    const [back, ahead] = S.room || [1.7, 1.7], [left, right] = f.face > 0 ? [back, ahead] : [ahead, back];
    cin = { att: f, def: d, t: 0, len: S.len, kind: f.ch, S, x0: mid, x1: Math.max(-WALL + left, Math.min(WALL - right, mid)), x: mid, f: f.face };
    if (S.from) {      // measured from the attacker, who stands still. Under the first cut both move so that there is room between them, inside the walls
      const gap = Math.max(S.from[0], rel), x = Math.max(-WALL, Math.min(WALL, d.x - f.face * gap));
      cin.x0 = cin.x1 = cin.x = x; cin.d = gap;
    }
    setState(d, 'cin'); d.vx = d.vy = d.y = 0;
    placeScene();
    zoom = 1;
  }

  // Both bodies follow the script (scenes.js). Near a wall the whole scene slides into the arena.
  function placeScene() {
    const { att, def, S, t, f } = cin, u = Math.min(1, t / 30);
    cin.x = cin.x0 + (cin.x1 - cin.x0) * u * u * (3 - 2 * u);
    for (const [g, k] of [[att, 'att'], [def, 'def']]) {
      const [x, y, z] = placeAt(S.move[k], t), far = S.from && k === 'def' ? farAt(S, cin.d, t) : 0;
      g.x = Math.max(-WALL, Math.min(WALL, cin.x + f * (x + far))); g.y = y; g.z = z;
      g.hidden = within(S.hide[k], t);
    }
    if (S.apart) att.x = Math.max(-WALL, Math.min(WALL, att.x + Math.sign(att.x - def.x) * (sizeOf(def) - 1) * S.apart));
    att.face = within(S.turn, t) ? -f : f;
    def.face = -f;
  }

  function stepCinematic() {
    const { att, def, S } = cin;
    cin.t++;
    att.t++; def.t++;
    placeScene();
    const hit = S.hits.find((h) => h[0] === cin.t), fire = BURNS.has(att.ch);
    if (hit) {
      const [, power, stop, high] = hit;
      addFx('heavy', def.x - cin.f * 0.12, def.y + (high ?? (def.y > 0.05 ? 0.9 : 0.8 + Math.random() * 0.6)), { ch: att.ch, fire, o: F.indexOf(att) });
      events.push({ type: 'hit', ids: [def.id], power, heavy: power >= 1, blade: !!S.steel?.includes(cin.t), fire, ice: att.ch === 'frost', dark: att.ch === 'shadow' });
      shake = Math.min(1, shake + 0.25 + power * 0.4);
      freeze = stop;
      def.flash = 6;
    } else if (def.flash > 0) def.flash--;
    for (const [t, type, who] of S.say || []) if (t === cin.t) events.push({ type, id: (who === 'att' ? att : def).id, ch: att.ch });
    if (cin.t >= cin.len) {
      const d = def;
      att.face = cin.f; if (S.blow.prone === 'towards') { d.face = -cin.f; d.prone = 2; } else if (S.blow.prone) { att.face = Math.sign(d.x - att.x) || cin.f; d.face = -att.face; d.prone = true; } att.hidden = d.hidden = false; att.y = att.z = d.z = 0;
      cin = null;
      att.combo = 0;
      applyHit(att, d, S.blow, { power: 1, noCounter: true });
      popText(att, en ? '30 damage!' : '۳۰ آسیب!', '#ff5d73');
      events.push({ type: 'ann', k: 'finisher' });
      events.push({ type: 'hit', ids: [d.id], power: 1, heavy: true, ult: true });
      if (att.st === 'atk') setState(att, 'idle');
      if (d.st === 'ko') onKO(d);
    }
  }

  function onKO(loser) {
    const w = other(loser);
    w.wins++;
    phase = 'ko'; pt = 0;
    slow = 80; zoom = 1;
    msg = en ? 'K.O.!' : 'ناک‌اوت!';
    sub = w.hp >= 100 ? (en ? 'Flawless!' : 'بی‌نقص!') : '';
    events.push({ type: 'out', id: loser.id });
    events.push({ type: 'ann', k: 'ko' });
    flawlessAt = w.hp >= 100 ? 70 : 0;
  }

  // ---------- ورودی: جهت‌ها و حرکت‌های ویژه ----------
  // جهت به شکل شماره‌ی صفحه‌کلید عددی و نسبت به رو به حریف: ۴ عقب ، ۶ جلو ، ۲ پایین ، ۸ بالا ، ۵ رها
  // `path` in an input: where the stick has been between two steps (web/host/inputs.js)
  function dirOf(f, inp) {
    const x = inp.x > 0.42 ? 1 : inp.x < -0.42 ? -1 : 0;
    const y = inp.y > 0.5 ? -1 : inp.y < -0.55 ? 1 : 0;   // y مثبت = بالا
    const fx = x * f.face;
    return 5 + fx + y * 3;
  }
  // A thumb seldom goes straight down, least of all one that was already holding ←. So the history also says how low a
  // direction was, in steps of 5° under ← or →: direction + LOW × steps. A dip that is low enough, and clearly lower than the
  // clean ← or → after it, counts as the "down" of a motion. A thumb that only wanders while it holds ← stays above that.
  const LOW = 10, DIP = 6, TURN = 3;                    // from 30°, and at least 15° lower than the end
  const noteDir = (dir, inp) => dir === 2 || dir === 5 || inp.y <= 0 ? dir : dir + LOW * Math.floor(Math.atan2(inp.y, Math.abs(inp.x)) * 36 / Math.PI);
  const way = (h) => h % LOW, low = (h) => Math.floor(h / LOW);
  const IS = {
    B: (d) => way(d) === 4 || way(d) === 1 || way(d) === 7,
    F: (d) => way(d) === 6 || way(d) === 3 || way(d) === 9,
    D: (d) => way(d) === 2,
    U: (d) => way(d) >= 7,
  };
  // دنباله‌ی جهت‌ها در چند فریم اخیر (به ترتیب). آخرین جزء باید تازه باشه.
  // جواب: ۰ یعنی نه؛ وگرنه هرچی بزرگ‌تر، اول حرکت تازه‌تر (پایین، جلو بعد از عقب رفتن یعنی پایین، جلو)
  function motion(h, name) {
    const n = h.length;
    const seq = name === 'BF' ? [IS.B, IS.F] : name === 'DF' ? [IS.D, IS.F] : name === 'DB' ? [IS.D, IS.B] : name === 'DU' ? [IS.D, IS.U] : null;
    if (!seq) return 0;
    let k = seq.length - 1, i = n - 1;
    // جزء آخر باید در ۱۰ فریم اخیر باشه (یا از اون موقع نگه داشته شده باشه)
    while (i >= 0 && n - 1 - i < 10 && !seq[k](h[i])) i--;
    if (i < 0 || n - 1 - i >= 10) return 0;
    const held = seq[0] === IS.D && low(h[i]) < 9 ? DOWN_HOLD : MOTION_HOLD;      // lower than 45° is still crouching
    // اول نگه داشتن جزء آخر: بقیه‌ی جزءها از اونجا به عقب شمرده می‌شن
    let start = i;
    while (start > 0 && seq[k](h[start - 1]) && i - start < held) start--;
    const walked = start > 0 && seq[k](h[start - 1]);       // too long ago: that was walking, not a motion
    k--;
    const end = i;
    if (!walked) for (i = start - 1; i >= 0 && start - 1 - i < MOTION_WIN && k >= 0; i--) if (seq[k](h[i])) k--;
    const score = (at) => HIST + 1 - n + at;        // n: two histories of different lengths compare
    if (k < 0) return HIST * 2 + score(i + 1);
    // No straight ↓, but a dip that went on into a clean ← or →, also out of a long walk. Any motion drawn exactly goes before it
    if (seq[0] !== IS.D || seq[1] === IS.U || way(h[end]) > 6 || way(h[end]) < 4) return 0;
    for (i = end; i >= 0 && way(h[i]) === way(h[end]); i--);
    if (end - i > held) return 0;
    for (let j = i; j >= 0 && i - j < MOTION_WIN; j--) if (way(h[j]) <= 3 && low(h[j]) >= Math.max(DIP, low(h[end]) + TURN)) return score(j);
    return 0;
  }
  // The motion counts as it was when the button went down: a press that waits in the buffer must not go stale
  const motionFor = (f, name) => Math.max(motion(f.hist, name), motion(f.bufHist, name));
  // دو بار زدن جلو/عقب: جهت تازه زده شده، قبلش رها شده، قبل‌ترش همون جهت
  function doubleTap(f, dir) {
    const h = f.hist, n = h.length;
    // A diagonal on the way through the stick's dead zone is not a horizontal tap.
    // Keep the broader IS.F / IS.B matches for special moves only.
    if (n < 3 || way(h[n - 1]) !== dir || h[n - 2] !== 5) return false;
    let i = n - 2;
    while (i >= 0 && h[i] === 5) i--;
    if (i < 0 || n - 1 - i > 12 || way(h[i]) !== dir) return false;
    const end = i;
    while (i >= 0 && way(h[i]) === dir) i--;
    return end - i <= 8;
  }

  // From the first frame of a blow until its string can't go on any more
  function linking(f) {
    const mv = f.st === 'atk' && f.buf && !f.bufThrow && !f.bufPower && moveOf(f, f.mv);
    if (!mv || mv.air || mv.proj || !mv.reach) return false;
    const at = f.contact >= 0 ? f.contact : f.guardAt;
    return at >= 0 ? f.t - at <= charOf(f).link[1] : f.t < mv.s + mv.a;
  }
  // The press that waited behind the one just played
  function takeNext(f) {
    const n = f.next;
    f.next = null;
    if (!n) return;
    f.buf = n.buf; f.bufThrow = n.thr; f.bufPower = n.pow; f.bufDir = n.dir; f.bufHist = n.hist; f.bufAge = n.age; f.bufT = charOf(f).buffer || BUFFER;
  }
  // A move began: its motion is spent. What the thumb did after the button already belongs to the next one
  function spend(f) {
    f.past = f.bufHist;
    f.hist = f.fresh ? f.hist.slice(-f.fresh) : [];
    f.bufHist = [];
  }
  // The next blow of a string goes to where the rival was pushed, so what began as a string doesn't end in the air
  function follow(f, d, name) {
    const mv = moveOf(f, name);
    if (mv.air || mv.vx || mv.tele || mv.cast || mv.proj || mv.rise || !mv.reach || mv.s < 3) return;
    const away = (d.x - f.x) * f.face, slides = d.vx * f.face * DRAG / (1 - DRAG) / FPS;
    const need = Math.min(0.5, away + slides - farOf(f, name, mv) - BODY_R * sizeOf(d) + 0.08);
    if (need > 0) f.stepIn = need * FPS / (mv.s - 1);
  }

  // ---------- هر کاراکتر در هر فریم ----------
  // دکمه‌های تازه رو در بافر می‌ذاره. وسط مکث ضربه (hit-stop) هم صدا زده می‌شه تا فشار دکمه گم نشه.
  function readInput(f, inp, paused) {
    const b = inp.b | 0;
    // The host also sees releases between ticks. Direct callers and the CPU supply only b.
    const pressed = inp.pressed ?? (b & ~f.prevB);
    f.prevB = b;
    const dir = dirOf(f, inp);
    const note = (at, always) => {
      const d = noteDir(dirOf(f, at), at), last = f.hist[f.hist.length - 1];
      if (!always && way(d) === way(last)) { if (d > last) f.hist[f.hist.length - 1] = d; return; }     // only the lowest place on the way
      // From ↘ to ↙ between two pictures: the thumb went through ↓
      if (way(d) + way(last) === 4 && way(d) !== 2) { f.hist.push(2); f.fresh++; }
      f.hist.push(d); f.fresh++;
      while (f.hist.length > HIST) f.hist.shift();
    };
    if (inp.path) for (const at of inp.path) note(at, false);
    note(inp, !paused);
    const act = pressed & (ATTACK | THROW | POWER);
    const press = act && { buf: act & ATTACK, thr: !!(act & THROW), pow: !!(pressed & POWER), dir, age: 0 };
    if (press && f.bufT > 0 && f.bufAge >= CHORD && f.buf && press.buf) {
      // A string typed ahead: this press comes after the one that still waits
      if (f.next && f.next.age < CHORD) f.next.buf |= press.buf;
      else f.next = { ...press, hist: f.fresh ? f.hist.slice(-f.fresh) : [] };
    } else if (press) {
      // An L1 without a full meter does nothing, so it must not swallow the button that comes after it
      const idle = f.bufPower && !press.pow && f.meter < METER_MAX && f.st !== 'hit' && f.st !== 'fly';
      const more = f.bufT > 0 && !idle;
      f.buf = (more ? f.buf : 0) | press.buf;
      f.bufThrow = more && f.bufThrow || press.thr;
      f.bufPower = more && f.bufPower || press.pow;
      f.bufDir = dir; f.bufT = charOf(f).buffer || BUFFER; if (!more) f.bufAge = 0;
      f.bufHist = f.hist.slice(); f.fresh = 0;
    } else f.bufAge++;
    if (!press && !paused) {
      // Backdash locks attacks for longer than the buffer. Resume its clock on recovery. A blow that can still go on into the next one keeps the press too
      if (f.bufT > 0 && f.st !== 'dashB' && !linking(f) && --f.bufT === 0) { f.buf = 0; f.bufThrow = false; f.bufPower = false; takeNext(f); }
    }
    if (f.next && !paused && ++f.next.age > WAIT) f.next = null;
    return dir;
  }

  function leap(f) {
    const J = charOf(f).jump || JUMP;
    setState(f, 'jump');
    f.vy = J.vy; f.vx = f.jumpX * J.vx; f.y = 0.001;
    events.push({ type: 'jump', id: f.id });
  }

  function stepFighter(f, inp, both) {
    const d = other(f);
    const b = inp.b | 0;
    const dir = readInput(f, inp, false);
    const dirX = dir === 6 || dir === 3 || dir === 9 ? f.face : dir === 4 || dir === 1 || dir === 7 ? -f.face : 0;
    const up = dir >= 7, down = dir <= 3;
    const clearBuf = () => { f.buf = 0; f.bufT = 0; f.bufThrow = false; f.bufPower = false; takeNext(f); };

    const fight = phase === 'fight';
    const holdBlock = !!(b & BLOCK);
    f.t++;
    if (f.flash > 0) f.flash--;
    if (f.freezeImm > 0) f.freezeImm--;
    if (f.counterWait > 0) f.counterWait--;

    // تصمیم برای دکمه‌های بافرشده. chain: وسط یه حرکت (رشته یا کنسل ویژه) · specialOnly: ضربه دفاع شده، فقط ویژه
    function chooseMove(chain, specialOnly) {
      const bb = f.buf;
      const C = charOf(f);
      if (f.bufPower && !chain) return f.meter >= METER_MAX ? 'ult' : null;
      // بعد از فرود (land) حرکت فعلی پاک شده: آخرین ضربه‌ی رشته جاش حساب می‌شه
      const cur = chain ? moveOf(f, f.mv || f.route[f.route.length - 1]) || {} : null;
      if (!bb && !f.bufThrow) return null;
      // حرکت ویژه (اول از همه، تا رشته‌ها جلوش رو نگیرن)
      if (!chain || (!cur.cast && !cur.proj && !cur.tele && !cur.rise && !cur.vxFrom)) {
        let best = null, at = 0;
        for (const sp of C.specials) {
          const m = sp.air || !(bb & sp.btn) || sp.plain && chain ? 0 : motionFor(f, sp.motion);
          if (m > at) { best = sp; at = m; }
        }
        if (best && !busy(f, best.move)) return best.move;      // his last one is still in the air: the button gives its plain blow
      }
      return specialOnly ? null : ownMove(C, bb, chain);
    }

    // گرفتن ← ضربه‌ی نشسته ← ضربه‌ی جهت‌دار ← ضربه‌ی ایستاده. وسط حرکت، فقط ادامه‌ی یکی از routes
    function ownMove(C, bb, chain) {
      if (f.bufThrow) return chain ? null : 'throw';
      // بعد از ضربه‌ی هوایی که خورد، هر رشته‌ای از اول شروع می‌شه
      if (chain && moveOf(f, f.route[f.route.length - 1])?.air) { chain = false; f.route.length = 0; }
      if (chain) {
        const n = f.route.length, bits = (k) => (k & 1) + (k >> 1 & 1) + (k >> 2 & 1) + (k >> 3 & 1);
        let best = null, half = false;
        for (const r of C.routes) {
          if (r.length <= n || !f.route.every((m, i) => r[i] === m)) continue;
          const k = C.key[r[n]];
          if ((bb & k) === k) { if (!best || bits(k) > bits(C.key[best])) best = r[n]; }
          else if (bb & k) half = true;
        }
        // نصف یه ضربه‌ی دو دکمه‌ای زده شده: چند فریم به دکمه‌ی دوم فرصت بده
        if (half && (!best || bits(C.key[best]) < 2) && f.bufAge < 3) return null;
        return best;
      }
      if (bb & FP && bb & FK) return 'throw';
      const row = C.normals[f.bufDir <= 3 ? 2 : f.bufDir];
      for (const btn of [FP, BP, FK, BK]) if (bb & btn) return row?.[btn] || C.normals[5][btn];
      return null;
    }

    const canAct = ['idle', 'walkF', 'walkB', 'crouch', 'block', 'cblock'].indexOf(f.st) >= 0 && grounded(f);
    if (canAct) {
      f.face = d.x >= f.x ? 1 : -1;
      f.jumpX = 0;
      if (fight && (f.buf || f.bufThrow || f.bufPower)) {
        const mv = chooseMove(false);
        f.pressedBtn = f.buf;
        if (mv && startMove(f, mv)) { f.route = [mv]; spend(f); clearBuf(); return; }
      }
      if (fight && !holdBlock && !down && !up) {
        const fwd = doubleTap(f, 6), bwd = doubleTap(f, 4);
        if (fwd || bwd) {
          setState(f, bwd ? 'dashB' : 'dashF');
          f.vx = bwd ? -f.face * 6.5 : f.face * 7.5;
          f.hist.length = 0;
          events.push({ type: 'dash', id: f.id });
          return;
        }
      }
      if (fight && up && !holdBlock) {
        // پایین، بالا: حرکت ویژه‌ی بی‌دکمه (دروازه‌ی شبگرد) به‌جای پرش
        const du = charOf(f).specials.find((s) => s.motion === 'DU');
        if (du && motion(f.hist, 'DU') && startMove(f, du.move)) { f.route = [du.move]; clearBuf(); f.hist.length = 0; return; }
        f.jumpX = dirX;
        if (charOf(f).jump) { setState(f, 'prejump'); f.vx = 0; } else leap(f);
        return;
      }
      const C = charOf(f);
      const want = !fight ? 'idle'
        : holdBlock ? (down ? 'cblock' : 'block')
        : down ? 'crouch'
        : dirX === f.face ? 'walkF' : dirX === -f.face ? 'walkB' : 'idle';
      if (want !== f.st) setState(f, want);
      f.vx = f.st === 'walkF' ? f.face * C.walkF : f.st === 'walkB' ? -f.face * C.walkB : f.vx * 0.7;
    } else if (f.st === 'dashF' || f.st === 'dashB') {
      f.vx *= 0.86;
      // حمله از وسط دَش
      if (f.st === 'dashF' && f.t >= 5 && f.buf & ATTACK) { 
        const D = charOf(f).dash, name = (D && D[[FK, BK].find((k) => f.buf & k)]) || 'dashatk';
        startMove(f, name); f.route = [name]; clearBuf(); f.vx = f.face * 2.5; return;
      }
      if (f.t >= (f.st === 'dashF' ? 16 : 18)) setState(f, 'idle');
    } else if (f.st === 'prejump') {
      if (f.t >= charOf(f).jump.pre) leap(f);
    } else if (f.st === 'recoil') {
      f.vx *= 0.86;
      if (--f.stun <= 0) setState(f, 'idle');
    } else if (f.st === 'jump') {
      // From close range the bodies touch on the way up and lose their speed. Above the opponent the jump goes on.
      if (f.jumpX && !f.vx && f.y - d.y > CLEAR) f.vx = f.jumpX * (charOf(f).jump || JUMP).vx;
      if (fight && f.buf & ATTACK) {
        // حرکت ویژه‌ی هوایی، وگرنه ضربه‌ی هوایی همون دکمه
        const C = charOf(f), sp = C.specials.find((s) => s.air && f.buf & s.btn && motionFor(f, s.motion) > 0);
        const name = sp ? sp.move : C.air[[FP, BP, FK, BK].find((k) => f.buf & k)];
        // Already past the opponent: the attack turns around to them (cross-up)
        if (Math.abs(d.x - f.x) > 0.12) f.face = d.x >= f.x ? 1 : -1;
        if (name && startMove(f, name)) { f.route = [name]; if (sp) f.hist.length = 0; }
        clearBuf();
      }
    } else if (f.st === 'atk') {
      let mv = moveOf(f, f.mv);
      const own = charOf(f);
      if (mv.proj && (mv.volley || [0]).includes(f.t - mv.s)) { const n = mv.volley ? mv.volley.indexOf(f.t - mv.s) : 0; spawnProj(f, mv.proj, mv.ahead?.[n], mv.lift?.[n]); }
      if (mv.hits && mv.hits.includes(f.t)) f.hitDone = false;       // ضربه‌ی بعدی همون حرکت
      // The thumb was a moment later than the button: the plain blow that just began turns into the special
      if (f.t <= LATE && f.past.length && f.route.length === 1 && !mv.air && grounded(f) && !own.specials.some((q) => q.move === f.mv && !q.plain)) {
        const h = [...f.past, ...f.hist], late = own.specials.find((q) => !q.air && q.move !== f.mv && q.btn && f.pressedBtn & q.btn && motion(h, q.motion) && !motion(f.past, q.motion) && !busy(f, q.move));
        if (late && startMove(f, late.move)) { f.route = [late.move]; f.past = []; f.hist = []; f.fresh = 0; return; }
      }
      if (f.stepIn) { f.vx = f.t < mv.s ? f.face * f.stepIn : 0; if (f.t >= mv.s) f.stepIn = 0; }
      if (mv.glide && f.t >= mv.glide[0] && f.t <= mv.s) f.vx = f.t < mv.s ? f.face * mv.glide[1] : 0;
      if (mv.hang && f.t <= mv.hang) { f.vy = 0; f.vx = 0; }       // تو هوا می‌مونه
      if (mv.dive && f.t >= mv.s && f.t < mv.s + mv.a) f.vy = mv.dive;   // شیرجه با زاویه‌ی ثابت
      if (mv.about && f.t === mv.about) f.face = d.x >= f.x ? 1 : -1;      // over the rival: from here on he faces them again
      if (mv.vx && f.t >= (mv.vxFrom || mv.s) && f.t < (mv.about || mv.s + mv.a) && !(mv.vxFrom && f.hitDone)) f.vx = f.face * mv.vx;
      else if (mv.vxFrom) f.vx *= 0.8;          // هجوم بعد از ضربه ترمز می‌کنه
      if (mv.rise && f.t === (mv.up || mv.s)) { f.vy = mv.vy; f.y = 0.01; }
      if (mv.sky) skyward(f, d, mv);
      if (mv.ult === 'call' && !f.hitDone) { if (f.t === 3) events.push({ type: 'neigh', id: f.id }); if (f.t === 11) events.push({ type: 'gallop', id: f.id }); }
      if (mv.ult === 'seat' && f.t === 13) { events.push({ type: 'throne', id: f.id }); addFx('dust', f.x - f.face * 0.2, 0.05); }
      if (mv.tele) {
        f.hidden = f.t >= (mv.hide || 4) && f.t < mv.tele;
        if (f.t === mv.hide) { addFx('vanish', f.x, 1.0, { ch: f.ch }); events.push({ type: 'tele', id: f.id, ch: f.ch }); }
        if (f.t === mv.tele) teleport(f, d, mv);
        if (mv.wedge && f.t >= mv.tele && f.t <= mv.s && Math.abs(f.x) > WALL - 0.1) f.wedge = d.x;
      }
      checkMelee(f, both);
      checkUlt(f);
      if (f.st !== 'atk') return;
      // رشته و کنسل: دکمه‌ی بعدی بعد از فریم‌های فعال (روی خطا هم رشته ادامه پیدا می‌کنه، ویژه فقط روی برخورد)
      // ضربه‌ای که خورد رشته رو ادامه می‌ده؛ ضربه‌ای که دفاع شد فقط با حرکت ویژه کنسل می‌شه
      const at = f.contact >= 0 ? f.contact : f.guardAt, since = f.t - at;
      if (at >= 0 && f.buf && fight && grounded(f) && !mv.air && since >= own.link[0] && since <= own.link[1]) {
        const next = chooseMove(true, f.contact < 0);
        if (next && startMove(f, next)) { f.route.push(next); spend(f); clearBuf(); follow(f, d, next); return; }
      }
      // A launcher that landed can be followed into the air: hold up
      if (mv.kd === 'launch' && !mv.air && !mv.rise && !mv.cast && f.contact >= 0 && fight && up && !holdBlock && grounded(f) && d.st === 'fly' && since >= 2 && since <= 16) {
        f.jumpX = Math.sign(d.x - f.x) || f.face;
        leap(f);
        f.vx = f.jumpX * Math.min(4.2, Math.max(1.2, Math.abs(d.x - f.x) * 2.4));
        clearBuf();
        return;
      }
      // Air string: an air strike that hit an airborne opponent goes on into another one, up to three.
      // The last one slams them down. On a standing opponent the strings of the ground go on after landing instead.
      if (mv.air && !grounded(f) && d.y > 0.05 && f.contact >= 0 && f.buf & ATTACK && fight && since >= 4 && f.route.length < AIR_CHAIN && !mv.hide && !mv.dive) {
        const next = own.air[[FP, BP, FK, BK].find((k) => f.buf & k)];
        if (next && !f.route.includes(next)) {
          const route = [...f.route, next];
          if (startMove(f, next)) {
            f.route = route; f.vy = Math.max(f.vy, 2.6);
            const gap = d.x - f.x;
            if (Math.abs(gap) > 0.12) f.face = gap > 0 ? 1 : -1;
            f.vx = f.face * Math.min(4, Math.max(0.6, (Math.abs(gap) - 0.8) * 6));      // drift along with the opponent
            clearBuf();
            return;
          }
        }
      }
      if (mv.air) {
        if (grounded(f) && !(mv.hang && f.t <= mv.hang)) {
          const J = own.jump, next = J && f.contact >= 0 && d.st === 'hit' && f.buf && fight ? chooseMove(true) : null;
          if (next && startMove(f, next)) { f.route.push(next); spend(f); clearBuf(); follow(f, d, next); return; }
          // بعد از لگد هوایی که خورده، رشته تا پایان فرود بازه
          setState(f, J ? 'land' : 'idle'); if (J) { f.stun = J.land; f.contact = f.contact >= 0 ? 1 : -1; events.push({ type: 'land', id: f.id }); }
        }
      } else if (mv.rise) {
        if (grounded(f) && f.t > (mv.up || mv.s) + 4) { setState(f, 'land'); f.stun = mv.r; events.push({ type: 'land', id: f.id }); }
      } else if (f.t >= mv.s + mv.a + mv.r) {
        setState(f, down ? 'crouch' : 'idle');
      }
    } else if (f.st === 'land') {
      if (f.contact >= 0 && f.route.length && d.st === 'hit' && f.buf && fight && charOf(f).link) {
        const next = chooseMove(true);
        if (next && startMove(f, next)) { f.route.push(next); spend(f); clearBuf(); follow(f, d, next); return; }
      }
      if (--f.stun <= 0) { f.contact = -1; setState(f, 'idle'); }
    } else if ((f.st === 'hit' || (f.st === 'fly' && f.y > 0.15)) && fight && holdBlock && f.bufPower && f.meter >= BREAK_COST && d.combo >= 2) {
      // Breaker: one bar ends the combo and throws the attacker back
      f.meter -= BREAK_COST;
      if (grounded(f)) setState(f, 'recoil'); else { setState(f, 'jump'); f.vy = 2; f.jumpX = 0; }
      f.stun = 8; f.vx = 0; f.juggle = 0; clearBuf();
      const away = Math.sign(d.x - f.x) || f.face;
      setState(d, 'fly'); d.vy = 4.6; d.vx = away * 4; d.y = Math.max(d.y, 0.01); d.hidden = false; d.combo = d.comboDmg = d.comboShow = 0;
      addFx('break', f.x, f.y + 1.1, { ch: f.ch, o: F.indexOf(f) });
      popText(f, en ? 'Breaker!' : 'شکستن کمبو!', '#8ff0ff');
      events.push({ type: 'breaker', id: f.id, ch: f.ch }, { type: 'hit', ids: [d.id], power: 0.7, heavy: true });
      shake = 0.8; zoom = Math.max(zoom, 0.4); freeze = 10;
      return;
    } else if (f.st === 'hit' || f.st === 'bstun' || f.st === 'cbstun') {
      if (--f.stun <= 0) setState(f, f.st === 'cbstun' ? 'cblock' : 'idle');
    } else if (f.st === 'frozen') {
      if (--f.stun <= 0) { setState(f, 'idle'); addFx('shatter', f.x, 1.1, { ch: 'frost' }); events.push({ type: 'shatter', id: f.id }); }
    } else if (f.st === 'fly') {
      if (grounded(f) && f.t > 2) {
        setState(f, 'down'); f.stun = 32; f.juggle = 0;
        shake = Math.min(1, shake + 0.2);
        addFx('dust', f.x, 0.05);
        events.push({ type: 'fall', id: f.id });
      }
    } else if (f.st === 'down') {
      if (--f.stun <= 0) setState(f, 'getup');
    } else if (f.st === 'getup') {
      // بالا + ۲ یا بالا + ۳ موقع بلند شدن: بلند شدن با ضربه
      const W = charOf(f).wake, name = fight && f.buf && f.bufDir >= 7 && f.t <= GETUP - 8 ? W[f.buf & BP ? BP : f.buf & FK ? FK : 0] : null;
      if (name) f.face = d.x >= f.x ? 1 : -1;      // the other one may stand behind his head
      if (name && startMove(f, name)) { f.route = [name]; clearBuf(); return; }
      if (f.t >= GETUP) setState(f, 'idle');
    }
    if (f.st === 'portal') {
      // A ghost drags him through the floor (12), brings him out high above it, lets go and drives him down with its heel (28). The ghost itself: `doubles` in shadow.js
      const t = f.t; f.y = t < 12 ? -1.9 * (t / 12) ** 2 : t < 28 ? 1.75 + 0.9 * Math.max(0, 1 - (t - 12) / 10) ** 2 : 1.75 * (1 - ((t - 28) / (PORTAL - 28)) ** 1.4);
      f.hidden = f.t >= 10 && f.t < 13;
      if (f.t === 28) { addFx('heavy', f.x, f.y + .25, { ch:'shadow' }); f.flash = 6; shake = Math.min(1, shake + .4); freeze = 5; events.push({ type:'hit', ids:[f.id], heavy:true, dark:true, power:.7, echo:true }); }
      if (f.t >= PORTAL) {
        f.y = 0; setState(f, 'down'); f.stun = 21;
        addFx('slam', f.x, .1, { ch:'shadow', dir:-f.face });
        shake = .85; freeze = 6; zoom = .45;
        events.push({ type:'fall', id:f.id }, { type:'hit', ids:[f.id], heavy:true, dark:true, power:.85 });
      }
    } else if (f.st !== 'atk') f.hidden = false;
    // پایان کمبو وقتی حریف آزاد شد
    if (['hit', 'fly', 'down', 'frozen', 'cin', 'thrown'].indexOf(d.st) < 0 && f.combo) {
      if (f.comboShow >= 2) popText(f, en ? `${f.comboShow} hits · ${f.comboDmg}%` : `${f.comboShow.toLocaleString('fa-IR')} ضربه · ${f.comboDmg.toLocaleString('fa-IR')}٪`, '#ffd166');
      f.combo = 0; f.comboDmg = 0;
    }
  }

  // The grab: f attacker, d victim. Everything about it is data (grabs.js)
  function stepGrab(f, d) {
    const G = grabOf(f), t = ++f.t;
    d.t = t;
    for (const g of [f,d]) {
      if (g.flash > 0) g.flash--;
      if (g.freezeImm > 0) g.freezeImm--;
    }
    if (d.st === 'thrown') {
      if (G.path) {
        // Both follow the lines recorded with the clips. The first frames take up the real distance and,
        // next to a wall, the whole scene slides away from it so that nobody leaves the arena.
        if (t === G.about) f.face = -f.face;
        const F_ = G.about && t >= G.about ? -f.face : f.face, ends = reach(G).map((x) => F_ * x), want = f.grabX;
        const c = Math.max(-WALL - Math.min(...ends), Math.min(WALL - Math.max(...ends), want));
        const mix = (n) => { const u = Math.min(1, t / n); return u * u * (3 - 2 * u); };
        const mid = want + (c - want) * mix(40), spare = (f.grabGap - (onPath(G, 'def', 0)[0] - onPath(G, 'att', 0)[0])) / 2 * (1 - mix(10));
        for (const [g, who, side] of [[f, 'att', -1], [d, 'def', 1]]) {
          const [x, z] = onPath(G, who, t);
          g.x = Math.max(-WALL, Math.min(WALL, mid + F_ * (x + side * spare))); g.z = z;
        }
        f.hidden = within(G.hide, t);
      } else {
        const gaps = G.gap;
        let gap = gaps[gaps.length - 1][1];
        for (let i = 0, t0 = 0, g0 = f.grabGap; i < gaps.length; i++) {
          const [t1, g1] = gaps[i];
          if (t <= t1) { const k = (t - t0) / (t1 - t0); gap = g0 + (g1 - g0) * k * k * (3 - 2 * k); break; }
          t0 = t1; g0 = g1;
        }
        // نزدیک دیوار جا نیست: به‌جای حریف، خودش عقب می‌ره
        let center = Math.max(-WALL + gap/2, Math.min(WALL - gap/2, (f.x + d.x)/2));
        // Half a turn around the middle: x and depth (z) follow a circle, the models turn with it (tw, see rig.js)
        const [s0, s1] = G.swap, u = Math.max(0, Math.min(1, (t - s0) / (s1 - s0))), tw = Math.PI * (1 + 2 * (G.turns || 0)) * u * u * (3 - 2 * u);
        f.tw = d.tw = tw;
        const mine = shareAt(G, t);
        if (G.share) {
          const far = gaps[gaps.length - 1][1] * (1 - G.share[G.share.length - 1][1]), side = -f.face, edge = side * f.grabX + far;
          center = f.grabX - side * Math.max(0, edge - WALL) * u * u * (3 - 2 * u);
        }
        f.x = center - f.face * Math.cos(tw) * gap * mine; d.x = center + f.face * Math.cos(tw) * gap * (1 - mine);
        f.z = f.face * Math.sin(tw) * gap * mine; d.z = -f.face * Math.sin(tw) * gap * (1 - mine);
        // بعد از چرخوندن، پشت حریف به مهاجمه
        d.face = !G.turn || t < (G.turn[0] + G.turn[1]) / 2 ? -f.face : f.face;
      }
    }
    if (f.grabY) { const u = Math.min(1, t / (G.drop || 1)); f.y = f.grabY * (1 - u * u * (3 - 2 * u)); }
    for (const b of G.beats) if (b.t === t) beat(f, d, b);
    if (t < G.len) return;
    // The half turn is over: from here on they simply stand on the other sides
    if (!G.about) f.face = -f.face;
    for (const g of [f, d]) g.tw = g.z = 0;
    f.hidden = false; f.y = f.grabY = 0;
    // پاهاش سمت مهاجم
    d.face = G.stay ? f.face : -f.face;
    setState(d, d.hp <= 0 ? 'ko' : 'down');
    d.prone = !!G.prone; d.stun = G.down; d.vx = 0; d.y = 0;
    setState(f, 'idle');
    if (d.st === 'ko') onKO(d);
  }
  function beat(f, d, b) {
    if (b.swing) events.push({ type: 'swing', id: f.id, heavy: b.swing > 1, ch: f.ch, fire: BURNS.has(f.ch) });
    if (b.dmg) { d.hp = Math.max(floor, tenth(d.hp - b.dmg)); d.flash = 6; f.combo = 1; f.comboShow = f.dazed = 0; }
    if (b.gain) { gain(f, 14); gain(d, 6); }
    if (b.fx) addFx(b.fx[0], d.x + f.face * b.fx[1], b.fx[2], { ch: f.ch, dir: -f.face, fire: b.el === 'fire', near: grabOf(f).shots ? 1 : 0 });
    if (b.power) events.push({ type: 'hit', ids: [d.id], power: b.power, heavy: !!b.heavy, blade: !!b.blade, echo: !b.dmg, fire: b.el === 'fire', ice: b.el === 'ice', dark: b.el === 'dark' });
    if (b.echo) events.push({ type: 'hit', ids: [f.id], power: 0.3, echo: true });
    for (const [type, who] of b.say || []) events.push({ type, id: (who === 'att' ? f : d).id, ch: f.ch });
    if (b.shake) shake = Math.min(1, shake + b.shake);
    if (b.zoom) zoom = Math.max(zoom, b.zoom);
    if (b.stop) freeze = b.stop;
  }

  // تله‌پورت: پشت سر حریف (اگه دیوار جا نداد، جلوش؛ با wedge همیشه پشتش؛ با across اون طرف حریف، هر طرفی که نگاه کنه) و یه کم بالاتر، رو به حریف
  function teleport(f, d, mv) {
    if (!mv.near || Math.abs(d.x - f.x) <= mv.near) {
      const behind = mv.across ? Math.sign(d.x - f.x) || f.face : -d.face, gap = mv.near ? 0.9 : 0.86;
      let nx = d.x + behind * gap;
      const tight = Math.abs(nx) > WALL - 0.1;
      if (tight && !mv.wedge) nx = d.x - behind * gap;
      f.x = Math.max(-WALL, Math.min(WALL, nx));
      if (tight && mv.wedge && (f.x - d.x) * behind < 0.02) d.x = f.x - behind * 0.02;      // he stood right at the wall
      f.face = tight && mv.wedge ? -behind : d.x >= f.x ? 1 : -1;
    }
    if (!mv.near) { f.y = mv.ty ?? 0.35; f.vy = mv.tvy ?? 1.5; }
    f.vx = 0; f.hidden = false;
    addFx('appear', f.x, 1.0, { ch: f.ch });
    events.push({ type: 'appear', id: f.id, ch: f.ch });
  }

  // A leap out of the picture. Up there he stays over the rival until his place is fixed; then he falls on it, and who has left it by then is safe
  function skyward(f, d, mv) {
    const { up, seek, fall, high, touch, gap } = mv.sky, t = f.t, soft = Math.min(1, (t - up) / (seek[0] - up));
    if (t < up || t > mv.s + 3) return;
    if (t === up) addFx('dust', f.x, 0.05);
    f.y = t < fall ? high * soft * (1.25 - 0.25 * soft) : t <= mv.s ? touch + (high - touch) * (1 - ((t - fall) / (mv.s - fall)) ** 1.25) : touch * (1 - (t - mv.s) / 3);
    f.vx = f.vy = 0;
    if (t >= seek[0] && t <= seek[1]) {
      let to = d.x - f.face * gap;
      if (Math.abs(to) > WALL) { f.face = -f.face; to = d.x - f.face * gap; }      // no room on this side of him
      f.x += (to - f.x) / (seek[1] - t + 1);
    }
    if (t === mv.s) { shake = Math.min(1, shake + 0.45); events.push({ type: 'fall', id: f.id }); }
  }

  // ahead: how far in front of him it appears
  function spawnProj(f, type, ahead = 0.6, lift = 0) {      // lift: this one flies so much higher than the table says
    const P0 = PROJ[type];
    projs.push({ type, x: f.x + f.face * ahead, y: P0.y + lift + (P0.body ? f.y : 0), vx: f.face * P0.speed, vy: P0.vy || 0, owner: f, face: f.face, age: 0 });
    events.push({ type: 'proj', id: f.id, k: type });
  }

  function physics(f, dt) {
    if (f.st === 'thrown' || f.st === 'throwing' || f.st === 'cin' || f.st === 'portal') return;
    if (f.st === 'atk' && f.y > 0 && moveOf(f, f.mv)?.sky) return;      // skyward() says where he is
    if (!grounded(f) || f.vy > 0) {
      // در کمبوی هوایی هر ضربه حریف رو سنگین‌تر می‌کنه تا کمبو بی‌پایان نشه
      const J = charOf(f).jump, g = f.st === 'fly' ? GRAVITY * (1 + 0.09 * f.juggle) : J && (f.st === 'jump' || f.st === 'atk') ? J.g : f.st === 'jump' || (f.st === 'atk' && moveOf(f, f.mv)?.air) ? JUMP.g : GRAVITY;
      f.vy -= g * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0; f.vy = 0;
        if (f.st === 'jump') { const J = charOf(f).jump; f.contact = -1; setState(f, J ? 'land' : 'idle'); if (J) f.stun = J.land; events.push({ type: 'land', id: f.id }); }
      }
    } else if (['hit', 'bstun', 'cbstun', 'down', 'ko', 'land'].indexOf(f.st) >= 0) {
      f.vx *= DRAG;
    }
    f.x += f.vx * dt;
    if (Math.abs(f.x) > WALL) {
      // برخورد به دیوار وقتی پرت شده: برگشت و لرزش
      if (f.st === 'fly' && Math.abs(f.vx) > 2.5) {
        f.vx = -f.vx * 0.35; shake = Math.min(1, shake + 0.35);
        addFx('heavy', Math.sign(f.x) * WALL, f.y + 0.9);
        events.push({ type: 'wall', id: f.id });
      } else f.vx = 0;
      f.x = Math.sign(f.x) * WALL;
    }
  }

  function separate() {
    const [a, b] = F;
    if (Math.abs(a.y - b.y) > CLEAR) return;            // یکی کاملاً بالای سر اون یکیه: رد شدن آزاده
    const skip = ['thrown', 'throwing', 'cin'];
    if (a.hidden || b.hidden) return;
    if (skip.indexOf(a.st) >= 0 || skip.indexOf(b.st) >= 0) return;
    // کسی که روی زمین افتاده هم بدن داره (نمی‌شه ازش رد شد یا روش ایستاد)، فقط کمی باریک‌تر
    const lying = (f) => f.st === 'down' || f.st === 'ko' || f.st === 'getup';
    const gapMin = MIN_GAP * (sizeOf(a) + sizeOf(b)) / 2 * (lying(a) || lying(b) ? .95 : 1);
    const dx = b.x - a.x;
    const gap = Math.abs(dx);
    if (gap >= gapMin) return;
    // اگه یکی تو هواست و از روی اون یکی رد شده، سمتش رو از روی جهت حرکت نگه دار (از وسط هم رد نشه)
    // A jumper coming down almost on top of the opponent keeps going the way they jumped.
    const over = F.find((f) => f.jumpX && f.y > 0.05 && (f.st === 'jump' || f.st === 'atk'));
    const dir = over && gap < 0.4 ? (over === a ? -over.jumpX : over.jumpX) : dx === 0 ? (a.face || 1) : Math.sign(dx);
    // Two who walk into each other never overlap. Deep overlap (a jump that lands on somebody) opens over a few frames
    const push = Math.min(gapMin - gap, SOFT) / 2;
    // اونی که جلو می‌ره بیشتر عقب زده می‌شه (حس وزن): حمله‌کننده حریف رو هل نمی‌ده از وسطش
    const wa = 1 + .55 * Math.tanh((Math.abs(a.vx) - Math.abs(b.vx)) * .65);
    a.x -= dir * push * wa; b.x += dir * push * (2 - wa);
    for (const f of F) {
      if (f.x < -WALL) { other(f).x += -WALL - f.x; f.x = -WALL; }
      if (f.x > WALL) { other(f).x -= f.x - WALL; f.x = WALL; }
      if ((other(f).x - f.x)*f.vx > 0) f.vx = 0;
    }
  }

  // An ash step with `wedge` came out between the wall and the rival: the rival is pushed off until there is room, never further than SOFT in a frame
  function makeRoom() {
    for (const f of F) {
      if (f.wedge === undefined) continue;
      const d = other(f), out = -Math.sign(f.x), room = Math.min(0.86 - (d.x - f.x) * out, SOFT - (d.x - f.wedge) * out);
      if (room > 0) d.x += out * room;
      f.wedge = undefined;
    }
  }

  function stepProjectiles(dt) {
    for (const p of projs) {
      const P0 = PROJ[p.type];
      p.age++;
      p.x += p.vx * dt;
      if (p.spent) { p.vx *= 0.95; if (++p.spent > P0.after) { p.dead = true; addFx(p.owner.ch === 'frost' ? 'shatter' : 'fade', p.x, p.y, { ch: p.owner.ch }); } continue; }
      if (P0.grav) { p.vy -= P0.grav * dt; p.y += p.vy * dt; if (p.y < 0.15) { p.dead = true; addFx(p.owner.ch === 'frost' ? 'chips' : 'heavy', p.x, 0.2, { ch: p.owner.ch, fire: p.owner.ch === 'ember' || p.owner.ch === 'arash' }); } }
      if (Math.abs(p.x) > WALL + 1) p.dead = true;
      if (P0.life && p.age > P0.life) { if (P0.after) { p.spent = 1; if (P0.arm) p.vx *= 0.001; continue; } p.dead = true; addFx(p.owner.ch === 'frost' ? 'chips' : 'fade', p.x, p.y, { ch: p.owner.ch }); }
    }
    // برخورد دو پرتابه
    for (const p of projs) for (const q of projs) {
      if (p !== q && !p.dead && !q.dead && !p.spent && !q.spent && p.owner !== q.owner && Math.abs(q.x - p.x) < 0.45 && Math.abs(q.y - p.y) < 0.5) {
        const pp = PROJ[p.type].pierce, qp = PROJ[q.type].pierce;
        addFx('block', (p.x + q.x) / 2, (p.y + q.y) / 2);
        if (!pp || qp) p.dead = true;
        if (!qp || pp) q.dead = true;
      }
    }
    for (const p of projs) {
      if (p.dead || p.spent) continue;
      const d = other(p.owner);
      const W = d.st === 'atk' && moveOf(d, d.mv);
      const [from, to] = W && W.wardAt || [W && W.s, W && W.s + W.a];
      if (W && W.ward && d.t >= from && d.t < to && (W.wardAt || (p.x - d.x) * d.face > -0.2) && Math.abs(p.x - d.x) < W.ward) {      // blown away before it arrives
        p.dead = true; addFx(p.owner.ch === 'frost' ? 'chips' : 'fade', p.x, p.y, { ch: p.owner.ch }); addFx('block', p.x, p.y);
        continue;
      }
      const hb = hurtBand(d);
      const P0 = PROJ[p.type];
      if (!hb || Math.abs(d.x - p.x) > frontOf(d, Math.sign(p.x - d.x)) + 0.2 || !overlap([p.y - 0.22, p.y + 0.22], hb)) continue;
      if (P0.after) p.spent = 1; else p.dead = true;
      if (P0.arm) { p.vx = Math.sign(p.vx) * 0.001; p.x = p.owner.x + p.face * Math.max(0.7, Math.abs(d.x - p.owner.x) - P0.arm); }      // it stands still where its fist landed
      const fromDir = Math.sign(p.vx);
      if (!P0.unblock && blocks(d, P0.h, fromDir)) {
        applyBlock(p.owner, d, P0);
        addFx('block', p.x, p.y, { ch: d.ch, o: F.indexOf(d) });
        if (P0.freeze) { addFx('chips', p.x, p.y, { ch: p.owner.ch }); events.push({ type: 'shatter', id: d.id }); }
        events.push({ type: 'block', ids: [d.id] });
      } else {
        applyHit(p.owner, d, P0, { power: 0.8, freeze: P0.freeze });
        const dark = p.owner.ch === 'shadow', fire = BURNS.has(p.owner.ch), ice = p.owner.ch === 'frost';
        addFx(ice ? 'chips' : 'heavy', p.x, p.y, { fire, ch: p.owner.ch });
        events.push({ type: 'hit', ids: [d.id], power: 0.8, heavy: true, blade: !!P0.blade, fire, ice, dark });
        if (P0.link && p.owner.st === 'atk' && moveOf(p.owner, p.owner.mv).proj) p.owner.contact = p.owner.t;
        freeze = P0.stop || 5;
        if (d.st === 'ko') onKO(d);
      }
    }
    for (let i = projs.length - 1; i >= 0; i--) if (projs[i].dead) projs.splice(i, 1);
  }

  function frame(inputs) {
    events = [];
    pt++;
    if (shake > 0) shake = Math.max(0, shake - 0.06);
    if (zoom > 0) zoom = Math.max(0, zoom - 0.025);
    if (freeze > 0) {
      freeze--;
      if (phase === 'fight' && inputs) for (const f of F) readInput(f, inputs[f.id] || { x: 0, y: 0, b: 0 }, true);
      return events;
    }
    if (slow > 0) { slow--; if (slow % 3 !== 0) return events; }
    if (cin) { stepCinematic(); return events; }

    if (phase === 'intro') {
      if (pt === 1) {
        msg = practice ? (en ? 'Practice' : 'تمرین') : en ? `Round ${round}` : `راند ${round.toLocaleString('fa-IR')}`;
        sub = F.map(fighterName).join(en ? '  VS  ' : '  در برابر  ');
        const final = F[0].wins === WINS_NEEDED - 1 && F[1].wins === WINS_NEEDED - 1;
        events.push({ type: 'ann', k: final ? 'final' : 'round', n: round });
      }
      if (pt === 75) { msg = en ? 'Fight!' : 'مبارزه!'; sub = ''; events.push({ type: 'ann', k: 'fight' }); }
      if (pt >= 105) { phase = 'fight'; pt = 0; msg = ''; for (const f of F) setState(f, 'idle'); }
    } else if (phase === 'fight') {
      if (!practice && !grabbing() && --timeLeft <= 0) {       // وسط صحنه‌ی گرفتن وقت تموم نمی‌شه
        const [a, b] = F;
        if (a.hp !== b.hp) { const w = a.hp > b.hp ? a : b; w.wins++; }
        phase = 'ko'; pt = 0; msg = en ? 'Time up!' : 'وقت تمام!'; sub = '';
        events.push({ type: 'ann', k: 'time' });
      }
    }

    const dt = 1 / FPS;
    const none = { x: 0, y: 0, b: 0 };
    // One paired timeline, independent of whether the attacker occupies slot 0 or 1.
    const grabber = F.find(f => f.st === 'throwing');
    if (grabber) {
      for (const f of F) f.prevB = inputs?.[f.id]?.b | 0;
      stepGrab(grabber, other(grabber));
    } else {
      const both = phase === 'fight' ? clash() : null;
      for (const f of F) {
        stepFighter(f, (phase === 'fight' && inputs && inputs[f.id]) || none, !!both);
        if (f.st === 'throwing' || cin) break;
        if (both && f === F[0] && F[1].st !== 'atk' && F[1].hp > 0) land(F[1], F[0], both);
      }
    }
    for (const f of F) physics(f, dt);
    separate(); makeRoom();
    stepProjectiles(dt);
    for (const f of F) if (f.comboShow && f.combo === 0 && f.t > 40) f.comboShow = 0;
    // تمرین: کمی بعد از پایان کمبو جان دوباره پر می‌شه
    if (practice) for (const f of F) {
      f.meter = METER_MAX;
      const free = ['idle', 'walkF', 'walkB', 'crouch', 'block', 'cblock'].includes(f.st) && !other(f).combo;
      f.refill = free && f.hp < 100 ? (f.refill || 0) + 1 : 0;
      if (f.refill > 45) { f.hp = 100; f.refill = 0; }
    }

    if (phase === 'ko') {
      if (flawlessAt && pt === flawlessAt) { events.push({ type: 'ann', k: 'flawless' }); flawlessAt = 0; }
      for (const f of F) if (f.st !== 'ko' && grounded(f) && pt > 50 && f.st !== 'win' && other(f).st === 'ko') setState(f, 'win');
      if (pt >= 190) {
        const champ = F.find((f) => f.wins >= WINS_NEEDED);
        if (champ || round >= MAX_ROUNDS) {
          const best = champ || (F[0].wins === F[1].wins ? null : F[0].wins > F[1].wins ? F[0] : F[1]);
          winner = best ? { id: best.id, name: best.name, color: best.color } : null;
          phase = 'over'; pt = 0; over = true;
          msg = best ? best.name + (en ? ' wins!' : ' برنده شد!') : (en ? 'Draw!' : 'مساوی!');
          if (best) events.push({ type: 'ann', k: 'wins', id: best.id });
          sub = best ? fighterName(best) : '';
        } else {
          round++;
          resetRound();
        }
      }
    }
    return events;
  }

  return {
    step(dt, inputs) {
      if (cpu && phase === 'fight' && !freeze && !cin) {
        inputs = { ...inputs, [F[1].id]: cpu(F[1], F[0], projs) };
      }
      if (practice && players[1].cpu) inputs = { ...inputs, [F[1].id]: { x: 0, y: dummy.low ? 1 : 0, b: dummy.guard ? BLOCK : 0 } };
      return frame(inputs);
    },
    snapshot() {
      return {
        ph: phase, pt, rd: round, msg, sub,
        tm: practice ? null : Math.ceil(timeLeft / FPS),
        sk: Math.round(shake * 100) / 100,
        zm: Math.round(zoom * 100) / 100,
        sl: slow > 0 ? 1 : 0, fz: freeze > 0 ? 1 : 0,
        cin: cin ? { a: F.indexOf(cin.att), t: cin.t, len: cin.len, k: cin.kind, x: cin.x, f: cin.f, d: cin.d } : null,
        p: F.map((f) => ({
          id: f.id, n: f.name, c: f.color, ch: f.ch, sk: f.skin,
          x: f.x, y: f.y, f: f.face, hp: f.hp, st: f.st, mv: f.mv, t: f.t, ex: f.ex,
          s: f.wins, cb: f.comboShow, fl: f.flash, m: f.meter, fr: f.st === 'frozen' ? f.stun : 0, hh: !!f.hitHigh, hd: f.hidden ? 1 : 0, tw: f.tw, z: f.z, j: f.juggle, pn: +f.prone, dz: f.st === 'hit' && f.dizzy ? 1 : 0,
          // Length of the running grab. A phone with another version of the rules sees that its own clips don't fit (rig.js)
          gl: f.st === 'throwing' ? grabOf(f).len : f.st === 'thrown' ? grabOf(other(f)).len : 0,
        })),
        pr: projs.map((p) => ({ x: p.x, y: p.y, f: p.face, o: F.indexOf(p.owner), k: p.type, a: p.age, ...(p.spent && { e: p.spent }) })),
        fx: fx.slice(),
      };
    },
    // فقط برای تست: پر کردن نوار قدرت
    _debugMeter(i, v) { F[i].meter = v; },
    get over() { return over; },
    get winner() { return winner; },
  };
}

export function moveData(ch, name) { return (CHARS[ch] && CHARS[ch].moves[name]) || COMMON[name]; }
