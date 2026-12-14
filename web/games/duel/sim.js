// نبرد عناصر — منطق مبارزه‌ی دونفره (2.5D: حرکت روی یک خط، کاراکترها سه‌بعدی).
// فقط روی گوشی میزبان با گام ثابت ۶۰ فریم بر ثانیه اجرا می‌شه. همه‌ی زمان‌ها بر حسب فریم‌اند.
//
// ورودی هر بازیکن: {x, y, b}  —  b یه bitmask ـه:
//   بیت ۰ مشت · ۱ لگد · ۲ دفاع · ۳ ویژه · ۴ L1 (دَش) · ۵ R1 (قدرت)
//
// حرکات مشترک:
//   مشت / لگد ، پایین+مشت = آپرکات ، پایین+لگد = جارو ، در هوا مشت/لگد
//   دفاع+مشت (نزدیک) = پرتاب (دفاع رو می‌شکنه)
//   L1 = دَش به جلو ، عقب+L1 = جاخالی به عقب (لحظه‌ی اولش ضربه نمی‌خوره)
//   ویژه = پرتابه‌ی شخصیت ، پایین+ویژه = حرکت امضای شخصیت
//   R1+ویژه = نسخه‌ی قوی (EX، یک خونه انرژی) ، L1+R1 با هم = ضربه‌ی نهایی (دو خونه انرژی)

const FPS = 60;
export const BTN = { P: 1, K: 2, B: 4, S: 8, L1: 16, R1: 32 };
const { P: PUNCH, K: KICK, B: BLOCK, S: SPECIAL, L1, R1 } = BTN;

const WALL = 4.6;
const START_X = 1.7;
const BODY_R = 0.3;
const MIN_GAP = 0.62;
const JUMP_VY = 6.8, JUMP_VX = 2.8, GRAVITY = 19;
const ROUND_TIME = 75;
const WINS_NEEDED = 2;
const MAX_ROUNDS = 5;
const BUFFER = 8;
const METER_MAX = 200, BAR = 100;
const JUGGLE_MAX = 5;

// ---------------- شخصیت‌ها ----------------
// h: ارتفاع ضربه — high (از روی نشسته رد می‌شه) ، mid ، low (باید نشسته دفاع کرد) ، air/over (باید ایستاده دفاع کرد)
const COMMON = {
  jab:    { s: 5,  a: 3, r: 9,  dmg: 5,  reach: [0.2, 1.0],   h: 'high', hs: 14, bs: 8,  push: 0.8, chain: ['jab', 'kick', 'upper', 'special', 'sig'] },
  kick:   { s: 9,  a: 4, r: 15, dmg: 9,  reach: [0.25, 1.32], h: 'mid',  hs: 18, bs: 11, push: 1.3, chain: ['special', 'sig'] },
  upper:  { s: 7,  a: 4, r: 24, dmg: 12, reach: [0.15, 0.95], h: 'mid',  hs: 0,  bs: 14, push: 0.4, kd: 'launch', chain: ['sig'] },
  sweep:  { s: 10, a: 4, r: 22, dmg: 8,  reach: [0.25, 1.38], h: 'low',  hs: 0,  bs: 12, push: 0.6, kd: 'trip' },
  apunch: { s: 4,  a: 7, r: 0,  dmg: 6,  reach: [0.15, 0.95], h: 'air',  hs: 15, bs: 9,  push: 0.7, air: true },
  akick:  { s: 6,  a: 9, r: 0,  dmg: 9,  reach: [0.2, 1.15],  h: 'air',  hs: 17, bs: 10, push: 1.0, air: true },
  dashatk:{ s: 6,  a: 4, r: 16, dmg: 9,  reach: [0.2, 1.2],   h: 'mid',  hs: 18, bs: 12, push: 1.6, vx: 2.5 },
  throw:  { s: 4,  a: 2, r: 20, reach: [0, 0.95], throw: true },
};

export const CHARS = {
  frost: {
    name: 'یخ‌زاد', walkF: 2.2, walkB: 1.75,
    moves: {
      special:  { s: 13, a: 1, r: 22, proj: 'shard' },
      specialEX:{ s: 9,  a: 1, r: 18, proj: 'shardEX', cost: BAR },
      // حالت ضدحمله: اگه در این مدت ضربه بخوره، خودکار ضدحمله می‌زنه
      sig:      { s: 3,  a: 26, r: 16, parry: true },
      sigEX:    { s: 2,  a: 36, r: 12, parry: true, cost: BAR, ex: true },
      counter:  { s: 3,  a: 4,  r: 18, dmg: 14, reach: [0, 1.6], h: 'mid', hs: 0, bs: 14, push: 1.2, kd: 'launch', inv: [0, 10] },
      ult:      { s: 14, a: 30, r: 30, ult: 'spikes', cost: 2 * BAR, inv: [0, 20] },
    },
  },
  ember: {
    name: 'آتشبان', walkF: 2.45, walkB: 1.8,
    moves: {
      special:  { s: 14, a: 1, r: 22, proj: 'fireball' },
      specialEX:{ s: 10, a: 1, r: 18, proj: 'fireballEX', cost: BAR },
      // ضربه‌ی شعله‌ی صعودی: اولش ضربه نمی‌خوره و حریف رو پرت می‌کنه هوا
      sig:      { s: 4,  a: 10, r: 30, dmg: 12, reach: [0, 0.95], h: 'mid', hs: 0, bs: 18, push: 0.5, kd: 'launch', inv: [0, 7], vx: 1.6, vy: 6.2, rise: true },
      sigEX:    { s: 3,  a: 12, r: 26, dmg: 17, reach: [0, 1.05], h: 'mid', hs: 0, bs: 18, push: 0.5, kd: 'launch', inv: [0, 14], vx: 2.0, vy: 7.2, rise: true, cost: BAR, ex: true },
      ult:      { s: 12, a: 34, r: 28, ult: 'rush', cost: 2 * BAR, inv: [0, 18] },
    },
  },
};
export const ROSTER = ['frost', 'ember'];

const PROJ = {
  shard:      { speed: 8.5, y: 1.2,  dmg: 8,  chip: 2, hs: 18, bs: 12, push: 0.9, h: 'mid', freeze: 48 },
  shardEX:    { speed: 11,  y: 1.2,  dmg: 11, chip: 3, hs: 18, bs: 14, push: 1.0, h: 'mid', freeze: 70, pierce: true },
  fireball:   { speed: 5.6, y: 1.25, dmg: 11, chip: 3, hs: 20, bs: 14, push: 1.3, h: 'mid' },
  fireballEX: { speed: 9.5, y: 1.15, dmg: 15, chip: 4, hs: 0, bs: 16, push: 1.4, h: 'mid', kd: 'knock', pierce: true },
};

const BANDS = { high: [1.25, 1.7], mid: [0.6, 1.3], low: [0.0, 0.5] };

export function createSim({ players }) {
  const roster = players.slice(0, 2);
  const F = roster.map((p, i) => ({
    id: p.id, name: p.name, color: p.color, ch: ROSTER.includes(p.ch) ? p.ch : ROSTER[i % ROSTER.length],
    wins: 0, meter: 0,
  }));
  const charOf = (f) => CHARS[f.ch];
  const moveOf = (f, name) => charOf(f).moves[name] || COMMON[name];

  let phase = 'intro', pt = 0;         // intro | fight | ko | over
  let round = 1, timeLeft = ROUND_TIME * FPS;
  let freeze = 0, slow = 0, shake = 0, zoom = 0, fxSerial = 0;
  let cin = null;                       // صحنه‌ی ضربه‌ی نهایی {att, def, t, len, kind}
  let msg = '', sub = '';
  const projs = [];
  const fx = [];                        // جلوه‌ها برای نما: جرقه، یخ‌زدگی، متن‌ها…
  let events = [];
  let winner = null, over = false;

  function resetFighter(f, i) {
    Object.assign(f, {
      x: i === 0 ? -START_X : START_X, y: 0, vx: 0, vy: 0, face: i === 0 ? 1 : -1,
      hp: 100, st: 'intro', t: 0, mv: null, hitDone: false, stun: 0,
      prevB: 0, buf: 0, bufT: 0, bufDown: false, bufBack: false,
      combo: 0, comboShow: 0, comboDmg: 0, flash: 0, juggle: 0, freezeImm: 0, counterHit: false, ex: false,
      parried: false,
    });
  }
  function resetRound() {
    F.forEach(resetFighter);
    projs.length = 0;
    timeLeft = ROUND_TIME * FPS;
    phase = 'intro'; pt = 0; cin = null;
  }
  resetRound();

  const other = (f) => (f === F[0] ? F[1] : F[0]);
  const grounded = (f) => f.y <= 0.0001 && f.vy <= 0;
  const setState = (f, st) => { f.st = st; f.t = 0; f.mv = null; f.ex = false; };
  const gain = (f, n) => { f.meter = Math.min(METER_MAX, f.meter + n); };
  function addFx(k, x, y, extra) {
    fx.push(Object.assign({ n: ++fxSerial, k, x, y }, extra || {}));
    if (fx.length > 12) fx.shift();
  }
  function popText(f, text, color) { addFx('text', f.x, 2.1, { text, color: color || '#ffd166', o: F.indexOf(f) }); }

  function invulnerable(f) {
    if (f.st === 'dashB' && f.t < 9) return true;
    if (f.st === 'atk') {
      const mv = moveOf(f, f.mv);
      if (mv && mv.inv && f.t >= mv.inv[0] && f.t < mv.inv[1]) return true;
    }
    return f.st === 'down' || f.st === 'getup' || f.st === 'ko' || f.st === 'thrown' || f.st === 'intro' || f.st === 'win';
  }

  function hurtBand(f) {
    if (invulnerable(f)) return null;
    if (f.st === 'crouch' || f.st === 'cblock' || f.st === 'cbstun' || (f.st === 'atk' && (f.mv === 'sweep' || f.mv === 'upper'))) return [0, 1.15];
    if (!grounded(f) || f.st === 'fly') return [f.y, f.y + 1.6];
    return [0, 1.8];
  }
  function attackBand(f, mv) {
    if (mv.h === 'air' || mv.rise) return [f.y + 0.3, f.y + 1.5];
    return BANDS[mv.h] || BANDS.mid;
  }
  const overlap = (a, b) => a && b && a[0] < b[1] && b[0] < a[1];

  function blocks(def, h, fromDir) {
    if (def.face !== -fromDir) return false;          // از پشت نمی‌شه دفاع کرد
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
      popText(f, mv.ult ? 'ضربه‌ی نهایی!' : 'قدرتی!', mv.ult ? '#ff5d73' : '#b388ff');
    }
    f.st = 'atk'; f.t = 0; f.mv = name; f.hitDone = false; f.ex = !!mv.ex || name.endsWith('EX');
    f.parried = false;
    if (!mv.air && !mv.vx) f.vx = 0;
    f.buf = 0; f.bufT = 0;
    if (mv.ult) {
      // مکث کوتاه نمایشی قبل از ضربه‌ی نهایی
      freeze = 28; zoom = 1; addFx('ult', f.x, 1.2, { o: F.indexOf(f), ch: f.ch });
      events.push({ type: 'hit', ids: [f.id], power: 0.5 });
    }
    return true;
  }

  // ---------- ضربه خوردن ----------
  function applyHit(att, def, mv, opts = {}) {
    const dir = Math.sign(def.x - att.x) || att.face;
    let dmg = mv.dmg || 0;
    const counter = def.st === 'atk' && def.t < (moveOf(def, def.mv) || {}).s;
    if (counter && !opts.noCounter) { dmg *= 1.25; popText(att, 'ضدحمله!', '#ffd166'); }
    att.combo++;
    att.comboShow = att.combo;
    const scale = Math.max(0.4, 1 - 0.1 * (att.combo - 1));
    const real = Math.max(1, Math.round(dmg * scale));
    att.comboDmg += real;
    def.hp = Math.max(0, def.hp - real);
    def.flash = 6;
    gain(att, 8 + real * 1.1); gain(def, 5 + real * 0.7);
    const wasFrozen = def.st === 'frozen';
    if (wasFrozen) addFx('shatter', def.x, 1.1);
    def.mv = null;
    if (def.hp <= 0) {
      setState(def, 'ko');
      def.vy = 5.5; def.vx = dir * 2.4; def.y = Math.max(def.y, 0.01);
      return;
    }
    if (opts.freeze && def.freezeImm <= 0 && grounded(def)) {
      setState(def, 'frozen');
      def.stun = opts.freeze; def.freezeImm = 240; def.vx = 0;
      addFx('freeze', def.x, 1.0, { o: F.indexOf(def) });
      popText(def, 'یخ زد!', '#9be7ff');
      return;
    }
    const airborne = !grounded(def) || def.st === 'fly';
    if (airborne) def.juggle++;
    if (mv.kd === 'launch' || airborne) {
      setState(def, 'fly');
      // بعد از چند ضربه‌ی هوایی، حریف دیگه بالا نمی‌ره (جلوی کمبوی بی‌پایان)
      const tooMany = def.juggle > JUGGLE_MAX;
      def.vy = tooMany ? 1.5 : mv.kd === 'launch' ? 7.6 : 4.4;
      def.vx = dir * (mv.kd === 'launch' ? 1.2 : 1.7);
      def.y = Math.max(def.y, 0.01);
    } else if (mv.kd === 'trip' || mv.kd === 'knock') {
      setState(def, mv.kd === 'knock' ? 'fly' : 'down');
      if (mv.kd === 'knock') { def.vy = 4.5; def.vx = dir * 4; def.y = 0.01; }
      def.stun = 50; def.vx = def.vx || dir * 1.5;
    } else {
      setState(def, 'hit');
      def.stun = (mv.hs || 16) + (counter ? 6 : 0);
      def.hitHigh = (mv.h === 'high' || mv.h === 'air' || mv.h === 'over');
      def.vx = dir * (mv.push || 1) * 4;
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

  // ضدحمله‌ی یخ‌زاد: اگه در حالت آماده ضربه بخوره
  function tryParry(def, att, x, y) {
    if (def.st !== 'atk') return false;
    const mv = moveOf(def, def.mv);
    if (!mv || !mv.parry || def.t < mv.s || def.t >= mv.s + mv.a) return false;
    const ex = mv.ex;
    addFx('parry', def.x + def.face * 0.4, y || 1.2, { o: F.indexOf(def) });
    popText(def, 'دفع شد!', '#9be7ff');
    def.face = Math.sign(att.x - def.x) || def.face;
    startMove(def, 'counter');
    def.counterEx = ex;
    freeze = 10;
    if (att) { setState(att, 'hit'); att.stun = 24; att.vx = 0; }
    return true;
  }

  function checkMelee(f) {
    const mv = moveOf(f, f.mv);
    if (!mv || mv.proj || mv.parry || mv.ult || f.hitDone) return;
    if (f.t < mv.s || f.t >= mv.s + mv.a) return;
    const d = other(f);
    const rel = (d.x - f.x) * f.face;
    if (rel + BODY_R < mv.reach[0] || rel - BODY_R > mv.reach[1]) return;
    if (mv.throw) {
      // پرتاب: فقط روی حریفی که روی زمینه و گیج یا تو هوا نیست
      if (!grounded(d) || invulnerable(d) || ['hit', 'fly', 'frozen', 'bstun', 'cbstun'].indexOf(d.st) >= 0) return;
      f.hitDone = true;
      if (d.st === 'atk' && d.mv === 'throw' && d.t < 6) {
        // هر دو هم‌زمان پرتاب کردن: خنثی
        addFx('block', (f.x + d.x) / 2, 1.2);
        for (const g of [f, d]) { setState(g, 'bstun'); g.stun = 14; g.vx = -g.face * 3; }
        popText(f, 'خنثی!', '#ffffff');
        return;
      }
      setState(f, 'throwing'); setState(d, 'thrown');
      d.face = -f.face;
      popText(f, 'پرتاب!', '#ffd166');
      return;
    }
    const ab = attackBand(f, mv), hb = hurtBand(d);
    if (!overlap(ab, hb)) return;
    f.hitDone = true;
    const y = (Math.max(ab[0], hb[0]) + Math.min(ab[1], hb[1])) / 2;
    const sx = f.x + f.face * Math.min(mv.reach[1], Math.max(rel - BODY_R * 0.5, mv.reach[0]));
    if (tryParry(d, f, sx, y)) return;
    if (blocks(d, mv.h, f.face)) {
      applyBlock(f, d, mv);
      addFx('block', sx, y);
      events.push({ type: 'block', ids: [d.id] });
      freeze = 3;
    } else {
      const power = (mv.dmg || 8) / 12;
      applyHit(f, d, mv, { power });
      addFx(mv.kd || mv.dmg >= 12 ? 'heavy' : 'hit', sx, y, { ch: f.ch, fire: f.ch === 'ember' && (mv.rise || f.mv === 'counter') });
      events.push({ type: 'hit', ids: [d.id], power });
      events.push({ type: 'hit', ids: [f.id], power: power * 0.25 });
      freeze = 5 + (mv.kd ? 3 : 0);
      if (f.mv === 'counter' && f.counterEx) { d.stun = 0; }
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
    if (mv.ult === 'spikes') {
      // تیغه‌های یخ از زمین جلوی یخ‌زاد بیرون می‌زنن و جلو می‌رن
      const front = 0.4 + (f.t - mv.s) * 0.16;
      if (rel > 0 && rel < front + 0.3 && grounded(d)) hit = true;
      if (f.t === mv.s) addFx('spikes', f.x, 0, { o: F.indexOf(f), dir: f.face });
    } else if (mv.ult === 'rush') {
      f.vx = f.face * 7;
      if (rel > -0.2 && rel < 0.9) hit = true;
    }
    if (!hit) return;
    f.hitDone = true;
    f.vx = 0;
    if (blocks(d, 'mid', f.face)) {
      applyBlock(f, d, { bs: 20, push: 1.5, chip: 8 });
      addFx('block', d.x, 1.1);
      return;
    }
    cin = { att: f, def: d, t: 0, len: 96, kind: mv.ult };
    setState(d, 'cin'); d.vx = 0;
    zoom = 1;
  }

  function stepCinematic() {
    const { att, def } = cin;
    cin.t++;
    att.t++; def.t++;
    if (cin.t % 12 === 6 && cin.t < 80) {
      addFx(cin.kind === 'spikes' ? 'shatter' : 'heavy', def.x + (Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 1.0, { ch: att.ch, fire: att.ch === 'ember' });
      events.push({ type: 'hit', ids: [def.id], power: 0.6 });
      shake = Math.min(1, shake + 0.35);
    }
    if (cin.t >= cin.len) {
      const d = def;
      cin = null;
      att.combo = 0;
      applyHit(att, d, { dmg: 30, kd: 'launch', push: 1 }, { power: 1, noCounter: true });
      popText(att, `${(30).toLocaleString('fa-IR')} آسیب!`, '#ff5d73');
      if (att.st === 'atk') setState(att, 'idle');
      if (d.st === 'ko') onKO(d);
    }
  }

  function onKO(loser) {
    const w = other(loser);
    w.wins++;
    phase = 'ko'; pt = 0;
    slow = 80; zoom = 1;
    msg = 'ناک‌اوت!';
    sub = w.hp >= 100 ? 'بی‌نقص!' : '';
    events.push({ type: 'out', id: loser.id });
  }

  // ---------- هر کاراکتر در هر فریم ----------
  function stepFighter(f, inp) {
    const d = other(f);
    const b = inp.b | 0;
    const pressed = b & ~f.prevB;
    f.prevB = b;
    const dirX = inp.x > 0.45 ? 1 : inp.x < -0.45 ? -1 : 0;
    const up = inp.y < -0.55, down = inp.y > 0.55;
    const back = dirX === -f.face;
    // بافر: دکمه‌ای که زده شده چند فریم منتظر می‌مونه
    const act = pressed & (PUNCH | KICK | SPECIAL | L1);
    if (act || ((pressed & R1) && (b & L1))) {
      f.buf = act | (pressed & R1); f.bufT = BUFFER; f.bufDown = down; f.bufBack = back;
      f.bufR1 = !!(b & R1); f.bufBlock = !!(b & BLOCK);
    } else if (f.bufT > 0 && --f.bufT === 0) f.buf = 0;

    const fight = phase === 'fight';
    const holdBlock = !!(b & BLOCK);
    f.t++;
    if (f.flash > 0) f.flash--;
    if (f.freezeImm > 0) f.freezeImm--;

    // تصمیم برای دکمه‌های بافرشده
    function chooseMove(fromChain) {
      const bb = f.buf;
      if (!bb) return null;
      const r1 = f.bufR1, dn = f.bufDown;
      if ((bb & L1) && (bb & R1 || r1) && f.meter >= 2 * BAR && !fromChain) return 'ult';
      if (bb & SPECIAL) {
        if (r1 && f.meter >= BAR) return dn ? 'sigEX' : 'specialEX';
        return dn ? 'sig' : 'special';
      }
      if ((bb & PUNCH) && f.bufBlock && !fromChain) return 'throw';
      if (bb & KICK) return dn ? 'sweep' : 'kick';
      if (bb & PUNCH) return dn ? 'upper' : 'jab';
      return null;
    }

    const canAct = ['idle', 'walkF', 'walkB', 'crouch', 'block', 'cblock'].indexOf(f.st) >= 0 && grounded(f);
    if (canAct) {
      f.face = d.x >= f.x ? 1 : -1;
      if (fight && f.buf) {
        if ((f.buf & L1) && !(f.buf & R1) && !f.bufR1) {
          setState(f, f.bufBack ? 'dashB' : 'dashF');
          f.vx = f.bufBack ? -f.face * 6.5 : f.face * 7.5;
          f.buf = 0; f.bufT = 0;
          return;
        }
        const mv = chooseMove(false);
        if (mv && startMove(f, mv)) return;
      }
      if (fight && up && !holdBlock) {
        setState(f, 'jump');
        f.vy = JUMP_VY; f.vx = dirX * JUMP_VX; f.y = 0.001;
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
      if (f.st === 'dashF' && f.t >= 5 && f.buf & (PUNCH | KICK)) { startMove(f, 'dashatk'); f.vx = f.face * 2.5; return; }
      if (f.t >= (f.st === 'dashF' ? 16 : 18)) setState(f, 'idle');
    } else if (f.st === 'jump') {
      if (fight && f.buf & (PUNCH | KICK)) startMove(f, f.buf & KICK ? 'akick' : 'apunch');
    } else if (f.st === 'atk') {
      const mv = moveOf(f, f.mv);
      if (mv.proj && f.t === mv.s) spawnProj(f, mv.proj);
      if (mv.vx && f.t >= mv.s && f.t < mv.s + mv.a) f.vx = f.face * mv.vx;
      if (mv.rise && f.t === mv.s) { f.vy = mv.vy; f.y = 0.01; }
      checkMelee(f);
      checkUlt(f);
      if (f.st !== 'atk') return;
      // زنجیره (کنسل): ضربه نشست + دکمه‌ی بعدی زودی
      if (f.hitDone && mv.chain && f.buf && f.t >= mv.s + mv.a - 1) {
        const next = chooseMove(true);
        const key = next && next.replace('EX', '');
        if (next && mv.chain.indexOf(key) >= 0 && startMove(f, next)) return;
      }
      if (mv.air) {
        if (grounded(f)) setState(f, 'idle');
      } else if (mv.rise) {
        if (grounded(f) && f.t > mv.s + 4) { setState(f, 'land'); f.stun = mv.r; }
      } else if (f.t >= mv.s + mv.a + mv.r) {
        setState(f, down ? 'crouch' : 'idle');
      }
    } else if (f.st === 'land') {
      if (--f.stun <= 0) setState(f, 'idle');
    } else if (f.st === 'throwing') {
      if (f.t === 24) {
        // پرت کردن حریف به پشت سر
        d.x = f.x - f.face * 0.8;
        const dmg = 12;
        d.hp = Math.max(0, d.hp - dmg);
        gain(f, 14); gain(d, 6);
        f.combo = 1; f.comboShow = 0;
        addFx('heavy', d.x, 0.4);
        events.push({ type: 'hit', ids: [d.id], power: 0.9 });
        shake = 0.8;
        if (d.hp <= 0) { setState(d, 'ko'); d.vy = 3; d.vx = -f.face * 2; d.y = 0.01; onKO(d); }
        else { setState(d, 'down'); d.stun = 46; d.vx = -f.face * 1.5; }
      }
      if (f.t >= 40) setState(f, 'idle');
    } else if (f.st === 'thrown') {
      // حریف دست مهاجمه
      const a = d;
      const k = Math.min(1, f.t / 24);
      f.x = a.x + a.face * (0.55 - k * 1.35);
      f.y = Math.sin(k * Math.PI) * 1.1;
      f.vx = 0; f.vy = 0;
    } else if (f.st === 'hit' || f.st === 'bstun' || f.st === 'cbstun') {
      if (--f.stun <= 0) setState(f, f.st === 'cbstun' ? 'cblock' : 'idle');
    } else if (f.st === 'frozen') {
      if (--f.stun <= 0) { setState(f, 'idle'); addFx('shatter', f.x, 1.1); }
    } else if (f.st === 'fly') {
      if (grounded(f) && f.t > 2) { setState(f, 'down'); f.stun = 40; f.juggle = 0; shake = Math.min(1, shake + 0.15); }
    } else if (f.st === 'down') {
      if (--f.stun <= 0) setState(f, 'getup');
    } else if (f.st === 'getup') {
      if (f.t >= 22) setState(f, 'idle');
    }
    // پایان کمبو وقتی حریف آزاد شد
    if (['hit', 'fly', 'down', 'frozen', 'cin', 'thrown'].indexOf(d.st) < 0 && f.combo) {
      if (f.comboShow >= 2) popText(f, `${f.comboShow.toLocaleString('fa-IR')} ضربه · ${f.comboDmg.toLocaleString('fa-IR')}٪`, '#ffd166');
      f.combo = 0; f.comboDmg = 0;
    }
  }

  function spawnProj(f, type) {
    const P0 = PROJ[type];
    projs.push({ type, x: f.x + f.face * 0.6, y: P0.y, vx: f.face * P0.speed, vy: P0.vy || 0, owner: f, face: f.face, age: 0 });
  }

  function physics(f, dt) {
    if (f.st === 'thrown' || f.st === 'cin') return;
    if (!grounded(f) || f.vy > 0) {
      f.vy -= GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0; f.vy = 0;
        if (f.st === 'jump') setState(f, 'idle');
      }
    } else if (['hit', 'bstun', 'cbstun', 'down', 'ko', 'land'].indexOf(f.st) >= 0) {
      f.vx *= 0.86;
    }
    f.x += f.vx * dt;
    f.x = Math.max(-WALL, Math.min(WALL, f.x));
  }

  function separate() {
    const [a, b] = F;
    if (Math.abs(a.y - b.y) > 1.2) return;
    const skip = ['down', 'ko', 'thrown', 'throwing', 'cin'];
    if (skip.indexOf(a.st) >= 0 || skip.indexOf(b.st) >= 0) return;
    const dx = b.x - a.x;
    const gap = Math.abs(dx);
    if (gap >= MIN_GAP) return;
    const dir = dx === 0 ? (a.face || 1) : Math.sign(dx);
    const push = (MIN_GAP - gap) / 2;
    a.x -= dir * push; b.x += dir * push;
    for (const f of F) {
      if (f.x < -WALL) { other(f).x += -WALL - f.x; f.x = -WALL; }
      if (f.x > WALL) { other(f).x -= f.x - WALL; f.x = WALL; }
    }
  }

  function stepProjectiles(dt) {
    for (const p of projs) {
      const P0 = PROJ[p.type];
      p.age++;
      p.x += p.vx * dt;
      if (P0.grav) { p.vy -= P0.grav * dt; p.y += p.vy * dt; if (p.y < 0.15) { p.dead = true; addFx('heavy', p.x, 0.2, { fire: true }); } }
      if (Math.abs(p.x) > WALL + 1) p.dead = true;
    }
    // برخورد دو پرتابه
    for (const p of projs) for (const q of projs) {
      if (p !== q && !p.dead && !q.dead && p.owner !== q.owner && Math.abs(q.x - p.x) < 0.45 && Math.abs(q.y - p.y) < 0.5) {
        const pp = PROJ[p.type].pierce, qp = PROJ[q.type].pierce;
        addFx('block', (p.x + q.x) / 2, (p.y + q.y) / 2);
        if (!pp || qp) p.dead = true;
        if (!qp || pp) q.dead = true;
      }
    }
    for (const p of projs) {
      if (p.dead) continue;
      const d = other(p.owner);
      const hb = hurtBand(d);
      const P0 = PROJ[p.type];
      if (!hb || Math.abs(d.x - p.x) > BODY_R + 0.2 || !overlap([p.y - 0.22, p.y + 0.22], hb)) continue;
      p.dead = true;
      if (tryParry(d, p.owner, p.x, p.y)) continue;
      const fromDir = Math.sign(p.vx);
      if (blocks(d, P0.h, fromDir)) {
        applyBlock(p.owner, d, P0);
        addFx('block', p.x, p.y);
        events.push({ type: 'block', ids: [d.id] });
      } else {
        applyHit(p.owner, d, P0, { power: 0.8, freeze: P0.freeze });
        addFx(P0.freeze ? 'shatter' : 'heavy', p.x, p.y, { fire: !P0.freeze });
        events.push({ type: 'hit', ids: [d.id], power: 0.8 });
        freeze = 5;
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
    if (freeze > 0) { freeze--; return events; }
    if (slow > 0) { slow--; if (slow % 3 !== 0) return events; }
    if (cin) { stepCinematic(); return events; }

    if (phase === 'intro') {
      if (pt === 1) { msg = `راند ${round.toLocaleString('fa-IR')}`; sub = `${charOf(F[0]).name}  در برابر  ${charOf(F[1]).name}`; }
      if (pt === 75) { msg = 'مبارزه!'; sub = ''; }
      if (pt >= 105) { phase = 'fight'; pt = 0; msg = ''; for (const f of F) setState(f, 'idle'); }
    } else if (phase === 'fight') {
      if (--timeLeft <= 0) {
        const [a, b] = F;
        if (a.hp !== b.hp) { const w = a.hp > b.hp ? a : b; w.wins++; }
        phase = 'ko'; pt = 0; msg = 'وقت تمام!'; sub = '';
      }
    }

    const dt = 1 / FPS;
    const none = { x: 0, y: 0, b: 0 };
    for (const f of F) stepFighter(f, (phase === 'fight' && inputs && inputs[f.id]) || none);
    for (const f of F) physics(f, dt);
    separate();
    stepProjectiles(dt);
    for (const f of F) if (f.comboShow && f.combo === 0 && f.t > 40) f.comboShow = 0;

    if (phase === 'ko') {
      for (const f of F) if (f.st !== 'ko' && grounded(f) && pt > 50 && f.st !== 'win' && other(f).st === 'ko') setState(f, 'win');
      if (pt >= 190) {
        const champ = F.find((f) => f.wins >= WINS_NEEDED);
        if (champ || round >= MAX_ROUNDS) {
          const best = champ || (F[0].wins === F[1].wins ? null : F[0].wins > F[1].wins ? F[0] : F[1]);
          winner = best ? { id: best.id, name: best.name, color: best.color } : null;
          phase = 'over'; pt = 0; over = true;
          msg = best ? `${best.name} برنده شد!` : 'مساوی!';
          sub = best ? charOf(best).name : '';
        } else {
          round++;
          resetRound();
        }
      }
    }
    return events;
  }

  return {
    step(dt, inputs) { return frame(inputs); },
    snapshot() {
      return {
        ph: phase, pt, rd: round, msg, sub,
        tm: Math.ceil(timeLeft / FPS),
        sk: Math.round(shake * 100) / 100,
        zm: Math.round(zoom * 100) / 100,
        sl: slow > 0 ? 1 : 0, fz: freeze > 0 ? 1 : 0,
        cin: cin ? { a: F.indexOf(cin.att), t: cin.t, len: cin.len, k: cin.kind } : null,
        p: F.map((f) => ({
          id: f.id, n: f.name, c: f.color, ch: f.ch,
          x: f.x, y: f.y, f: f.face, hp: f.hp, st: f.st, mv: f.mv, t: f.t, ex: f.ex,
          s: f.wins, cb: f.comboShow, fl: f.flash, m: f.meter, hh: !!f.hitHigh,
        })),
        pr: projs.map((p) => ({ x: p.x, y: p.y, f: p.face, o: F.indexOf(p.owner), k: p.type, a: p.age })),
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