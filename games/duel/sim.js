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
//   ضربه‌ای که خورد یا دفاع شد با حرکت ویژه کنسل می‌شه. L1 ضربه‌ی نهایی. →→ دَش، ←← جاخالی، دکمه‌ی گرفتن یا ۱+۳ = گرفتن
//   لیستی که بازیکن می‌بینه: controllers/duel/moves.js · تمرین: createSim({practice}) — کامپیوتر بی‌حرکت، جان تموم نمی‌شه

import { SCENES, placeAt, within } from './scenes.js';
import { GRABS, onPath, reach } from './grabs.js';

const FPS = 60;
export const BTN = { FP: 1, BP: 2, FK: 4, BK: 8, BLOCK: 16, THROW: 32, POWER: 64 };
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
const BUFFER = 8;
const HIST = 72;            // تاریخچه‌ی جهت‌ها برای تشخیص حرکت ویژه (فریم)
const MOTION_WIN = 20;      // دسته‌ی لمسی دقیق نیست: پنجره‌ی بلندتر از دسته‌ی واقعی
// On a touch pad the thumb stays on the last direction while the other hand reaches 1-4. Holding the last direction
// keeps the motion alive this long, and the earlier parts are counted back from where that hold started.
const MOTION_HOLD = 40;
export const METER_MAX = 200;
const METER_RATE = 0.675;   // half of the first versions: a finisher takes twice as long to earn
const BAR = 100;
const FINISHER = { s: 12, a: 34, r: 28, ult: 'rush', cost: METER_MAX, inv: [0, 18] };
const JUGGLE_MAX = 6;
const AIR_CHAIN = 3;        // hits of one string in the air
const BREAK_COST = BAR;     // R2 + L1 while being hit: one bar throws the attacker off
// بلند شدن: برای همه یک اندازه (هیچ‌کدوم نقطه‌ضعف نشه). شکلش برای هر مبارز فرق داره (rig.js)
export const GETUP = 30;
const DRAG = 0.86;          // کم شدن سرعت در هر فریم بعد از ضربه

// ---------------- حرکات ----------------
// s: شروع ، a: فعال ، r: برگشت (فریم) · h: ارتفاع ضربه — high (از روی نشسته رد می‌شه) ، mid ،
// low (باید نشسته دفاع کرد) ، over/air (باید ایستاده دفاع کرد) · hs/bs: گیجی بعد از خوردن/دفاع
// k: دکمه‌ی این ضربه وسط رشته (دو بیت = دو دکمه با هم) · crouch: بدن پایینه · around: دو طرف رو می‌زنه
// up: the frame a `rise` leaves the floor, when that is before it hits · about: the frame he turns round in the air
// hits: فریم‌هایی که ضربه‌ی بعدی همون حرکت باز می‌شه · hang: تا این فریم تو هوا می‌مونه · dive: سرعت شیرجه
const COMMON = {
  jab:     { s: 6,  a: 3, r: 10, dmg: 3,  reach: [0.2, 1.0],  h: 'high', hs: 14, bs: 8,  push: 0.6 },
  cross:   { s: 8,  a: 3, r: 14, dmg: 6,  reach: [0.2, 1.08], h: 'high', hs: 16, bs: 10, push: 0.9 },
  kick:    { s: 9,  a: 3, r: 16, dmg: 7,  reach: [0.25, 1.3], h: 'mid',  hs: 17, bs: 11, push: 1.2 },
  round:   { s: 12, a: 4, r: 20, dmg: 9,  reach: [0.3, 1.42], h: 'mid',  hs: 19, bs: 12, push: 1.6, vx: 1.2, heavy: true },
  cjab:    { s: 5,  a: 3, r: 10, dmg: 3,  reach: [0.2, 0.95], h: 'mid',  hs: 13, bs: 7,  push: 0.5, crouch: true },
  upper:   { s: 9,  a: 4, r: 28, dmg: 12, reach: [0.15, 0.98], h: 'mid', hs: 0,  bs: 16, push: 0.4, kd: 'launch', crouch: true, heavy: true },
  lowkick: { s: 7,  a: 3, r: 12, dmg: 4,  reach: [0.25, 1.25], h: 'low', hs: 14, bs: 8,  push: 0.6, crouch: true },
  sweep:   { s: 11, a: 4, r: 26, dmg: 7,  reach: [0.25, 1.4], h: 'low',  hs: 0,  bs: 14, push: 0.6, kd: 'trip', crouch: true, heavy: true },
  hammer:  { s: 16, a: 3, r: 16, dmg: 8,  reach: [0.2, 1.05], h: 'over', hs: 18, bs: 12, push: 0.9, heavy: true },
  apunch:  { s: 4,  a: 7, r: 0,  dmg: 6,  reach: [0.15, 0.95], h: 'air', hs: 15, bs: 9,  push: 0.7, air: true },
  akick:   { s: 6,  a: 9, r: 0,  dmg: 9,  reach: [0.2, 1.15],  h: 'air', hs: 17, bs: 10, push: 1.0, air: true },
  dashatk: { s: 6,  a: 4, r: 16, dmg: 9,  reach: [0.2, 1.2],   h: 'mid', hs: 18, bs: 12, push: 1.6, vx: 2.5 },
  throw:   { s: 5,  a: 3, r: 22, reach: [0, 0.95], throw: true },
};

// یخ‌زاد و شبگرد: ضربه‌های مشترک (عددهای سند حرکت‌ها؛ ۱۰۰۰ جان سند = ۱۰۰ جان بازی)
const STREET = {
  walkF: 2.4, walkB: 1.8, buffer: 8,
  jump: { pre: 4, vy: 10.4, vx: 3.5, g: 26.7, land: 6 },       // ۴ فریم خیز، ۴۷ فریم هوا، ۲ متر
  // ادامه‌ی هر رشته ۲ فریم بعد از برخورد باز می‌شه و ۱۰ فریم باز می‌مونه
  link: [2, 12], scale: [1, 0.8, 0.6],
};
const STRIKES = {
  ult: FINISHER,
  cjab:    { ...COMMON.cjab },
  dashatk: { ...COMMON.dashatk },
  jab:     { s: 6,  a: 3, r: 12, dmg: 3,   reach: [0.2, 0.95],  h: 'high', hs: 14, bs: 8,  push: 0.5, stop: 3 },
  straight:{ s: 11, a: 3, r: 17, dmg: 5.5, reach: [0.2, 1.1],   h: 'mid',  hs: 20, bs: 12, push: 0.8, stop: 5, heavy: true },
  fkick:   { s: 10, a: 3, r: 16, dmg: 5,   reach: [0.25, 1.3],  h: 'mid',  hs: 18, bs: 11, push: 0.9, stop: 4 },
  lowkick: { s: 9,  a: 3, r: 15, dmg: 4,   reach: [0.25, 1.15], h: 'low',  hs: 17, bs: 10, push: 0.5, stop: 3, crouch: true },
  round:   { s: 15, a: 4, r: 22, dmg: 7,   reach: [0.3, 1.45],  h: 'mid',  hs: 23, bs: 14, push: 1.6, stop: 5, heavy: true },
  upper:   { s: 13, a: 4, r: 25, dmg: 8.5, reach: [0.1, 1.05],  h: 'high', band: [1.2, 2.5], hs: 0, bs: 15, push: 0.6, stop: 6, kd: 'launch', heavy: true },
  sweep:   { s: 14, a: 4, r: 23, dmg: 6.5, reach: [0.25, 1.4],  h: 'low',  hs: 0,  bs: 14, push: 0.6, stop: 5, kd: 'trip', crouch: true, heavy: true },
  apunch:  { s: 7,  a: 4, r: 0,  dmg: 4.5, reach: [0.15, 1.1],  h: 'air',  hs: 18, bs: 10, push: 0.5, stop: 5, air: true },
  akick:   { s: 9,  a: 5, r: 0,  dmg: 6.5, reach: [0.2, 1.4],   h: 'air',  hs: 22, bs: 12, push: 0.5, stop: 5, air: true, heavy: true },
  throw:   { s: 10, a: 3, r: 30, reach: [0, 0.75], throw: true },
};
// بلند شدن با ضربه (بالا + ۲ یا بالا + ۳ موقع بلند شدن): اولش ضربه نمی‌خوره
const wakeHigh = { s: 7, a: 5, r: 24, reach: [0.1, 1.2], h: 'mid', hs: 0, bs: 18, push: 0.5, kd: 'launch', inv: [0, 9], heavy: true };
const wakeLow = { s: 8, a: 4, r: 22, reach: [0.2, 1.35], h: 'low', hs: 0, bs: 16, push: 0.6, kd: 'trip', inv: [0, 8], crouch: true };

// Direction strings mirror automatically with the fighter's facing. air: فقط وسط پرش · btn 0: فقط جهت‌ها
const sp = (motion, btn, move, air) => ({ motion, btn, move, ...(air && { air: true }) });
const pull = { s:15, a:14, r:32, dmg:6, reach:[.2,9], h:'high', hs:40, bs:14, push:0, cast:true, grow:true, pull:.9, fy:1.25 };
const palm = { s:15, a:12, r:28, dmg:8, reach:[.2,2.3], h:'mid', hs:22, bs:15, push:1.5, cast:true, chip:2, heavy:true };
const rise = { s:6, a:10, r:28, dmg:11, reach:[0,1], h:'mid', bs:18, kd:'launch', inv:[0,7], vx:1.6, vy:6.1, rise:true, heavy:true };
const pillar = { s:23, a:9, r:26, dmg:10, reach:[.2,6.2], h:'mid', bs:16, kd:'launch', cast:true, chip:2, heavy:true };
const routes = (list) => list.map((r) => r.split(' '));
export const CHARS = {
  frost: {
    ...STREET, name: 'یخ‌زاد',
    normals: {
      5: { [FP]: 'jab', [BP]: 'straight', [FK]: 'fkick', [BK]: 'round' },
      2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'swingkick' },
      4: { [FP]: 'axebash', [BP]: 'riseaxe', [FK]: 'shinshatter', [BK]: 'sweep' },
      6: { [BP]: 'hammer', [BK]: 'pushkick' },
    },
    air: { [FP]: 'apunch', [BP]: 'astraight', [FK]: 'akick', [BK]: 'akick' },
    wake: { [BP]: 'wakeAxe', [FK]: 'wakeHeel' },
    dash: { [FK]: 'dashknee', [BK]: 'dashspin' },
    routes: routes(['jab jab axewheel', 'fkick fkick heelturn', 'lowkick icerise', 'straight round', 'jab straight round', 'axebash round fkick', 'straight jab straight', 'riseaxe jab',
      'hammer round', 'fkick fkick', 'shinshatter straight jab']),
    specials: [sp('DF', FP, 'shot'), sp('BF', FK, 'slide'), sp('DF', BK, 'creep'), sp('DB', FP, 'glacier'),
      sp('DB', FK, 'spire'), sp('DF', BP, 'gust'), sp('DB', BP, 'barrage'), sp('DB', BP, 'airaxe', true)],
    moves: {
      ...STRIKES, straight: { ...STRIKES.straight, dmg: 5 }, round: { ...STRIKES.round, dmg: 5 },
      axebash:  { s: 10, a: 3, r: 16, dmg: 5,   reach: [0.2, 1.2],   h: 'mid',  hs: 19, bs: 11, push: 0.8, stop: 4 },
      riseaxe:  { s: 13, a: 4, r: 26, dmg: 7.5, reach: [0.15, 1.15], h: 'mid',  hs: 0,  bs: 16, push: 0.5, stop: 6, kd: 'launch', heavy: true },
      shinshatter: { s: 9, a: 3, r: 15, dmg: 4, reach: [0.25, 1.2],  h: 'low',  hs: 17, bs: 10, push: 0.5, stop: 3 },
      swingkick:{ s: 11, a: 4, r: 18, dmg: 5,   reach: [0.25, 1.35], h: 'low',  hs: 18, bs: 11, push: 0.6, stop: 4, crouch: true },
      hammer:   { ...COMMON.hammer, reach: [0.2, 1.32], stop: 5 },
      pushkick: { s: 13, a: 4, r: 18, dmg: 6,   reach: [0.3, 1.4],   h: 'mid',  hs: 20, bs: 12, push: 1.8, stop: 5, vx: 2.2, heavy: true },
      astraight:{ s: 8,  a: 4, r: 0,  dmg: 5.5, reach: [0.15, 1.25], h: 'air',  hs: 20, bs: 11, push: 0.5, stop: 5, air: true, heavy: true },
      wakeAxe:  { ...wakeHigh, dmg: 7 }, wakeHeel: { ...wakeLow, dmg: 5.5 },
      // String enders, and strikes out of a dash
      axewheel: { s: 12, a: 5, r: 24, dmg: 7.5, reach: [0.2, 1.5],   h: 'mid',  hs: 0,  bs: 14, push: 1.5, stop: 7, kd: 'knock', heavy: true, k: BK },
      heelturn: { s: 14, a: 5, r: 24, dmg: 8,   reach: [0.25, 1.45], h: 'over', hs: 0,  bs: 14, push: 1.5, stop: 7, kd: 'knock', heavy: true, k: BK },
      icerise:  { s: 12, a: 5, r: 26, dmg: 7,   reach: [0.1, 1.3],   h: 'mid',  hs: 0,  bs: 15, push: 0.4, stop: 7, kd: 'launch', heavy: true, k: BP },
      dashknee: { s: 8,  a: 4, r: 18, dmg: 7,   reach: [0.2, 1.3],   h: 'mid',  hs: 21, bs: 12, push: 1.2, stop: 5, vx: 3, heavy: true },
      dashspin: { s: 15, a: 5, r: 22, dmg: 8,   reach: [0.2, 1.4],   h: 'over', hs: 0,  bs: 13, push: 1.4, stop: 7, kd: 'knock', vx: 2.6, heavy: true },
      shot:     { s: 18, a: 1, r: 23, proj: 'iceshot' },
      gust:     { ...palm, push: 2 }, spire: { ...rise, vy: 6.6 },
      glacier:  { ...pillar, s: 21 },
      // یخ خزنده: روی زمین جلو می‌ره و زیر پای حریف می‌شکفه (پایین؛ باید نشسته دفاع کرد)
      creep:    { s: 16, a: 1, r: 26, proj: 'creep' },
      // رگبار قندیل: سه قندیل پشت سر هم
      barrage:  { s: 14, a: 1, r: 30, proj: 'icicle', volley: [0, 7, 14] },
      // تبر یخی از هوا: رو به پایین پرت می‌شه
      airaxe:   { s: 9, a: 1, r: 0, proj: 'airaxe', air: true },
      // سُر خوردن: کمی بیشتر از ۲ متر، با برخورد یا دفاع همون‌جا می‌ایسته
      slide:    { s: 12, a: 18, r: 24, dmg: 5.5, reach: [0, 0.8],     h: 'low',  hs: 0,  bs: 18, push: 1.0, stop: 6, kd: 'trip', vx: 6.5, vxFrom: 12, recoil: 30, crouch: true, heavy: true },
    },
  },
  shadow: {
    ...STREET, name: 'شبگرد',
    normals: {
      5: { [FP]: 'jab', [BP]: 'straight', [FK]: 'fkick', [BK]: 'round' },
      2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'bootslide', [BK]: 'lowsickle' },
      4: { [FP]: 'longpoke', [BP]: 'darkpush', [FK]: 'lowslice', [BK]: 'sweep' },
      6: { [BP]: 'turnchop', [BK]: 'sneakkick' },
    },
    air: { [FP]: 'apunch', [BP]: 'asickle', [FK]: 'akick', [BK]: 'akick' },
    wake: { [BP]: 'wakeSickle', [FK]: 'wakeHeel' },
    dash: { [FK]: 'bootslide', [BK]: 'dashchop' },
    routes: routes(['jab jab duskwheel', 'fkick twist', 'bootslide nightrise', 'jab jab straight', 'jab jab fkick', 'longpoke twin straight', 'straight jab straight',
      'turnchop straight jab straight', 'lowslice twin']),
    specials: [sp('DU', 0, 'portal'), sp('BF', BP, 'tackle'), sp('DB', BK, 'eclipse'), sp('BF', FP, 'orb'),
      sp('DB', FP, 'tether'), sp('DB', BP, 'toss'), sp('BF', FK, 'shslide'), sp('DB', BK, 'dive', true)],
    moves: {
      ...STRIKES,
      longpoke: { s: 10, a: 3, r: 17, dmg: 4.5, reach: [0.25, 1.45], h: 'mid',  hs: 18, bs: 10, push: 0.6, stop: 4 },
      darkpush: { s: 12, a: 4, r: 20, dmg: 6,   reach: [0.25, 1.55], h: 'mid',  hs: 20, bs: 12, push: 2.2, stop: 5, heavy: true },
      lowslice: { s: 9,  a: 3, r: 15, dmg: 4,   reach: [0.25, 1.2],  h: 'low',  hs: 17, bs: 10, push: 0.5, stop: 3 },
      turnchop: { s: 17, a: 3, r: 17, dmg: 7,   reach: [0.2, 1.3],   h: 'over', hs: 20, bs: 12, push: 0.9, stop: 5, heavy: true },
      sneakkick:{ s: 12, a: 4, r: 18, dmg: 6,   reach: [0.3, 1.4],   h: 'mid',  hs: 20, bs: 12, push: 1.6, stop: 5, vx: 2.4 },
      bootslide:{ s: 10, a: 8, r: 16, dmg: 4.5, reach: [0.2, 1.0],   h: 'low',  hs: 18, bs: 12, push: 0.6, stop: 4, vx: 4.5, vxFrom: 10, crouch: true },
      lowsickle:{ s: 10, a: 3, r: 18, dmg: 5,   reach: [0.25, 1.3],  h: 'low',  hs: 18, bs: 11, push: 0.6, stop: 4, crouch: true },
      // خودش و سایه‌اش با هم می‌زنن (وسط رشته ۱+۳ گرفتن نیست)
      twin:     { s: 9,  a: 5, r: 22, dmg: 7,   reach: [0.2, 1.55],  h: 'mid',  hs: 22, bs: 14, push: 1.4, stop: 6, heavy: true, k: FP | FK },
      asickle:  { s: 8,  a: 5, r: 0,  dmg: 5.5, reach: [0.15, 1.3],  h: 'air',  hs: 20, bs: 11, push: 0.5, stop: 5, air: true, heavy: true },
      wakeSickle: { ...wakeHigh, dmg: 7 }, wakeHeel: { ...wakeLow, dmg: 5.5 },
      // String enders, and an overhead out of a dash
      duskwheel:{ s: 13, a: 5, r: 24, dmg: 7.5, reach: [0.2, 1.45],  h: 'mid',  hs: 0,  bs: 14, push: 1.5, stop: 7, kd: 'knock', heavy: true, k: BK },
      twist:    { s: 12, a: 4, r: 22, dmg: 7,   reach: [0.25, 1.45], h: 'mid',  hs: 0,  bs: 14, push: 1.5, stop: 6, kd: 'knock', heavy: true, k: BK },
      nightrise:{ s: 12, a: 5, r: 26, dmg: 7,   reach: [0.1, 1.3],   h: 'mid',  hs: 0,  bs: 15, push: 0.4, stop: 7, kd: 'launch', heavy: true, k: BP },
      dashchop: { s: 15, a: 4, r: 20, dmg: 8,   reach: [0.2, 1.35],  h: 'over', hs: 22, bs: 13, push: 1.0, stop: 6, vx: 2.6, heavy: true },
      // گوی روح: آهسته و بالا؛ دفاع نمی‌شه، فقط باید نشست
      orb:      { s: 18, a: 1, r: 24, proj: 'orb' },
      tackle:   { s: 14, a: 1, r: 22, proj: 'clone' },
      shslide:  { s: 12, a: 1, r: 22, proj: 'cloneLow' },
      toss:     { s: 15, a: 1, r: 24, proj: 'sickle' },
      // قلاب داس: حریف رو می‌گیره و می‌بره هوا
      tether:   { ...pull, s: 16, reach: [.2, 4.2], pull: 0, hs: 0, kd: 'launch', dmg: 4 },
      eclipse:  { ...rise, vx: 2.1 },
      portal:   { ...pillar, s: 26, dmg: 7.5, portal: true, both: true },
      // شیرجه از هوا با سایه
      dive:     { s: 8, a: 30, r: 0, dmg: 8, reach: [0.1, 1.1], h: 'air', hs: 0, bs: 14, push: 0.8, stop: 6, kd: 'knock', air: true, dive: -3.5, vx: 7, vxFrom: 8, heavy: true },
    },
  },
  ember: {
    name: 'آتشبان', walkF: 2.45, walkB: 1.8, link: [2, 12],
    normals: {
      5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
      2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'qlow' },
      4: { [FP]: 'gutcut', [BP]: 'risesword', [FK]: 'flipkick', [BK]: 'sweep' },
      6: { [FK]: 'stepkick', [BK]: 'shin' },
    },
    air: { [FP]: 'apunch', [BP]: 'astab', [FK]: 'akick', [BK]: 'akick' },
    wake: { [BP]: 'wakeBlade', [FK]: 'wakeLow' },
    dash: { [FK]: 'dashkick', [BK]: 'dashsweep' },
    routes: routes(['jab jab2 bladewheel', 'kick kick2 skycut', 'round bladewheel2', 'qlow skycut', 'jab jab2 hook', 'gutcut cutkick cutjab', 'gutcut cutkick cutkick2', 'cross crossJab emberFist',
      'cross crossJab wrath', 'stepkick cinder', 'stepkick slash', 'shin shinFist shinKick']),
    specials: [sp('BF', FP, 'lash'), sp('DB', FK, 'tele'), sp('DB', FK, 'airtele', true), sp('DF', FP, 'pillar'),
      sp('DF', FK, 'palm'), sp('BF', BP, 'comet'), sp('DF', BK, 'whirl')],
    moves: {
      ult: FINISHER,
      jab2:     { s: 7,  a: 3, r: 12, dmg: 3,  reach: [0.2, 1.0],  h: 'high', hs: 15, bs: 8,  push: 0.6, k: FP },
      hook:     { s: 9,  a: 3, r: 20, dmg: 8,  reach: [0.2, 1.05], h: 'mid',  hs: 22, bs: 12, push: 1.4, heavy: true, k: BP },
      crossJab: { s: 7,  a: 3, r: 12, dmg: 4,  reach: [0.2, 1.0],  h: 'high', hs: 15, bs: 8,  push: 0.6, k: FP },
      emberFist:{ s: 9,  a: 3, r: 20, dmg: 7,  reach: [0.2, 1.08], h: 'mid',  hs: 22, bs: 12, push: 1.4, heavy: true, k: BP },
      // خشم شمشیر: ۲ و ۴ با هم، ضربه‌ی دو دستی که حریف رو پرت می‌کنه
      wrath:    { s: 12, a: 4, r: 26, dmg: 12, reach: [0.2, 1.45], h: 'mid',  hs: 0,  bs: 16, push: 1.4, kd: 'knock', fire: true, heavy: true, k: BP | BK },
      qlow:     { s: 6,  a: 3, r: 11, dmg: 4,  reach: [0.25, 1.2], h: 'low',  hs: 13, bs: 7,  push: 0.5, crouch: true },
      // ضربه‌های شمشیر پهن: بلندتر از مشت‌های معمولی
      gutcut:   { s: 9,  a: 3, r: 16, dmg: 6,  reach: [0.2, 1.35], h: 'mid',  hs: 17, bs: 10, push: 0.8 },
      cutkick:  { s: 10, a: 4, r: 18, dmg: 7,  reach: [0.25, 1.35], h: 'mid', hs: 19, bs: 11, push: 1.2, k: BK },
      cutjab:   { s: 7,  a: 3, r: 16, dmg: 5,  reach: [0.2, 1.05], h: 'high', hs: 18, bs: 9,  push: 1.4, k: FP },
      cutkick2: { s: 10, a: 4, r: 22, dmg: 8,  reach: [0.25, 1.38], h: 'mid', hs: 0,  bs: 14, push: 1.5, kd: 'knock', heavy: true, k: FK },
      risesword:{ s: 11, a: 4, r: 24, dmg: 9,  reach: [0.15, 1.3], h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', fire: true, heavy: true },
      flipkick: { s: 18, a: 4, r: 18, dmg: 8,  reach: [0.2, 1.2],  h: 'over', hs: 18, bs: 12, push: 0.9, heavy: true },
      stepkick: { s: 12, a: 4, r: 16, dmg: 7,  reach: [0.25, 1.3], h: 'mid',  hs: 18, bs: 11, push: 1.0, vx: 2.4 },
      cinder:   { s: 11, a: 4, r: 22, dmg: 9,  reach: [0.25, 1.4], h: 'mid',  hs: 0,  bs: 14, push: 1.5, kd: 'knock', heavy: true, k: BK },
      slash:    { s: 10, a: 4, r: 22, dmg: 9,  reach: [0.2, 1.45], h: 'mid',  hs: 22, bs: 13, push: 1.6, fire: true, heavy: true, k: BP },
      shin:     { s: 9,  a: 3, r: 15, dmg: 5,  reach: [0.25, 1.3], h: 'low',  hs: 15, bs: 9,  push: 0.6 },
      shinFist: { s: 8,  a: 3, r: 14, dmg: 6,  reach: [0.2, 1.08], h: 'high', hs: 16, bs: 10, push: 0.9, k: BP },
      shinKick: { s: 10, a: 4, r: 22, dmg: 8,  reach: [0.25, 1.38], h: 'mid', hs: 0,  bs: 14, push: 1.5, kd: 'knock', heavy: true, k: FK },
      astab:    { s: 6,  a: 7, r: 0,  dmg: 8,  reach: [0.15, 1.25], h: 'air', hs: 17, bs: 10, push: 0.9, air: true, heavy: true },
      wakeBlade:{ ...wakeHigh, dmg: 9, fire: true }, wakeLow: { ...wakeLow, dmg: 7 },
      // گام خاکستر: محو می‌شه، پشت سر حریف ظاهر می‌شه و از بالا می‌کوبه
      tele:     { s: 20, a: 5, r: 18, dmg: 10, reach: [0, 1.05], h: 'mid', hs: 0, bs: 16, push: 1.2, kd: 'knock', inv: [0, 17], tele: 13, heavy: true },
      // همون، از وسط پرش: پشت سر حریف بالای سرش درمیاد
      airtele:  { s: 16, a: 6, r: 0, dmg: 9, reach: [0, 1.1], h: 'air', hs: 0, bs: 14, push: 1.0, kd: 'knock', inv: [0, 15], hide: 5, tele: 13, hang: 14, ty: 1.25, tvy: 0, air: true, fire: true, heavy: true },
      // زنجیر گداخته: تقریباً تا ته میدان می‌رسه؛ کم‌کم جلو می‌ره و حریف رو می‌کشه تا دم مشت. اگه دفاع بشه یا خطا بره، برگشتش خیلی کنده
      lash:     { s: 14, a: 14, r: 32, dmg: 5,  reach: [0.2, 9.0], h: 'high', hs: 40, bs: 14, push: 0, cast: true, grow: true, pull: 0.85, fy: 1.25 },
      // نفس آتش: شعله‌ی پیوسته از کف دست
      palm:     { s: 16, a: 14, r: 28, dmg: 8, reach: [0.2, 2.3], h: 'mid', hs: 22, bs: 15, push: 1.5, cast: true, fire: true, chip: 2, heavy: true, fy: 1.3 },
      // ستون آتش که زیر پای حریف از زمین درمیاد
      pillar:   { s: 22, a: 10, r: 26, dmg: 8, reach: [0.2, 6.2], h: 'mid', hs: 0,  bs: 16, push: 0.3, kd: 'launch', cast: true, fire: true, chip: 2, heavy: true },
      // هجوم: از فریم vxFrom می‌دوه و با شمشیر می‌بره
      comet:    { s: 17, a: 6,  r: 26, dmg: 12, reach: [0.2, 1.5], h: 'mid', hs: 0,  bs: 14, push: 1.4, kd: 'knock', vx: 7, vxFrom: 7, fire: true, heavy: true },
      // چرخش زنجیر: دور بدن می‌چرخه، دو ضربه و از هر دو طرف
      whirl:    { s: 18, a: 22, r: 30, dmg: 6, reach: [0, 1.6], h: 'mid', hs: 24, bs: 12, push: 0.7, around: true, hits: [34], chip: 1, fire: true, heavy: true },
      dashatk:  { ...COMMON.dashatk, reach: [0.2, 1.4], fire: true },
      // Blade enders, and strikes out of a dash
      bladewheel:{ s: 12, a: 5, r: 24, dmg: 9, reach: [0.2, 1.6],  h: 'mid',  hs: 0,  bs: 14, push: 1.5, kd: 'knock', fire: true, heavy: true, k: BK },
      bladewheel2:{ s: 13, a: 5, r: 24, dmg: 9, reach: [0.2, 1.6], h: 'mid',  hs: 0,  bs: 14, push: 1.5, kd: 'knock', fire: true, heavy: true, k: BP },
      kick2:    { s: 9,  a: 4, r: 18, dmg: 5,  reach: [0.25, 1.36], h: 'mid', hs: 20, bs: 11, push: 0.8, k: FK },
      skycut:   { s: 12, a: 5, r: 26, dmg: 8,  reach: [0.1, 1.35], h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', fire: true, heavy: true, k: BP },
      dashkick: { s: 8,  a: 4, r: 18, dmg: 8,  reach: [0.2, 1.35], h: 'mid',  hs: 21, bs: 12, push: 1.3, vx: 3, heavy: true },
      dashsweep:{ s: 11, a: 5, r: 24, dmg: 7,  reach: [0.2, 1.4],  h: 'low',  hs: 0,  bs: 14, push: 0.8, kd: 'trip', vx: 2.6, crouch: true, heavy: true },
    },
  },
};
const base = CHARS.ember.moves;
// Ember Dancer: quick, always turning, with a long reach from the two burning rings; pays for it with slow ends of his spins.
// He shares clips with Ember, but the buttons, the strings and the specials are his own
CHARS.dancer = {
  name: 'رقصنده‌ی اخگر', walkF: 2.55, walkB: 1.95, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'qlow' },
    4: { [FP]: 'arc', [BP]: 'rising', [FK]: 'flipkick', [BK]: 'sweep' },
    6: { [BP]: 'crown', [FK]: 'stepkick', [BK]: 'shin' },
  },
  air: { [FP]: 'apunch', [BP]: 'astab', [FK]: 'akick', [BK]: 'aspin' },
  wake: { [BP]: 'wakeRing', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick', [BK]: 'dashsweep' },
  routes: routes(['jab cross twirl', 'jab jab2 hook', 'cross crossJab crossEnd', 'cross round twirl', 'kick kick2 shinRise', 'round twirl', 'arc arcKick arcEnd', 'arc arcKick shinRise',
    'crown jab jab2', 'stepkick stepEnd', 'shin shinHand shinRise', 'qlow twirl']),
  specials: [sp('BF', FP, 'orbit'), sp('DF', FP, 'roll'), sp('DF', FK, 'breath'), sp('BF', BP, 'spin'), sp('DF', BK, 'carousel'), sp('DB', BP, 'sunrise'), sp('DB', FK, 'skyfall', true)],
  moves: {
    ...Object.fromEntries('jab2 hook crossJab qlow flipkick stepkick shin astab wakeLow dashatk kick2 dashkick dashsweep'.split(' ').map((k) => [k, base[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, r: 12, dmg: 4 }, cross: { ...COMMON.cross, dmg: 5 },
    crossEnd: { ...base.emberFist }, rising: { ...base.risesword, dmg: 8 }, wakeRing: { ...base.wakeBlade },
    // Blows with a ring: longer than a fist, shorter than a sword
    arc:      { s: 9,  a: 4, r: 17, dmg: 5.5, reach: [0.2, 1.3],  h: 'mid',  hs: 17, bs: 10, push: 0.7, fire: true },
    arcKick:  { ...base.cutkick, dmg: 6 }, arcEnd: { ...base.cutkick2, dmg: 7 },
    crown:    { s: 17, a: 4, r: 18, dmg: 8,   reach: [0.2, 1.35], h: 'over', hs: 19, bs: 12, push: 0.8, fire: true, heavy: true },
    stepEnd:  { ...base.cinder, dmg: 8 },
    shinHand: { ...base.shinFist, dmg: 5 },
    shinRise: { s: 12, a: 5, r: 27, dmg: 7,   reach: [0.1, 1.3],  h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', fire: true, heavy: true, k: BP },
    twirl:    { s: 12, a: 6, r: 28, dmg: 7.5, reach: [0.1, 1.5],  h: 'mid',  hs: 0,  bs: 13, push: 1.5, kd: 'knock', fire: true, heavy: true, around: true, k: BK },
    aspin:    { s: 8,  a: 10, r: 0, dmg: 7.5, reach: [0.1, 1.2],  h: 'air',  hs: 18, bs: 10, push: 1.0, air: true, heavy: true },
    // A ring flies out and comes back, one hit on each way
    orbit:    { ...palm, s: 22, a: 31, r: 26, dmg: 2.5, hs: 16, push: 0.35, h: 'high', hits: [38], chip: 1, reach: [0, 3.2], returning: true, fire: true },
    // A burning ring rolls along the floor (low)
    roll:     { s: 21, a: 1, r: 30, proj: 'hoop', crouch: true },
    // Fire out of the mouth
    breath:   { ...base.palm, s: 20, a: 14, r: 44, dmg: 6.5, hs: 17, push: 0.5, reach: [0.2, 1.75], fy: 1.4 },
    spin:     { s: 15, a: 8, r: 27, dmg: 10, reach: [0.1, 1.35],  h: 'mid',  hs: 0,  bs: 13, push: 1.4, kd: 'knock', vx: 6.4, vxFrom: 7, fire: true, heavy: true },
    carousel: { ...base.whirl, dmg: 5.5 },
    sunrise:  { ...rise, dmg: 10, vx: 1.3, vy: 5.8, fire: true },
    skyfall:  { s: 9, a: 28, r: 0, dmg: 8, reach: [0.05, 1.1], h: 'air', hs: 0, bs: 14, push: 0.7, kd: 'knock', air: true, dive: -5, vx: 4.2, vxFrom: 9, fire: true, heavy: true },
  },
};
// Kaveh: the slowest and the heaviest. Every blow costs time, and the hammer costs the most; what lands hurts and pushes far
CHARS.kaveh = {
  name: 'کاوه', walkF: 2.2, walkB: 1.65, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'anvil', [BP]: 'rivet', [FK]: 'shin' },
    6: { [BP]: 'mallet', [FK]: 'stepkick', [BK]: 'boot' },
  },
  air: { [FP]: 'apunch', [BP]: 'astab', [FK]: 'akick' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  routes: routes(['jab jab2 hook', 'cross crossJab crossEnd', 'anvil anvilEnd', 'mallet malletEnd', 'stepkick stepEnd', 'jab cross hook']),
  specials: [sp('DF', FP, 'bellows'), sp('BF', FP, 'shears'), sp('DF', BP, 'quake'), sp('BF', BP, 'ram'), sp('DF', BK, 'mill'), sp('DB', BP, 'temper'), sp('DB', FK, 'dropforge', true)],
  moves: {
    ...Object.fromEntries('jab2 hook crossJab stepkick shin astab wakeLow dashatk'.split(' ').map((k) => [k, base[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, s: 7, r: 12, dmg: 3.5 }, cross: { ...COMMON.cross, s: 10, r: 17, dmg: 7.5, push: 1.2 },
    crossEnd: { ...base.emberFist }, wakeRise: { ...base.wakeBlade }, boot: { ...COMMON.kick, s: 13, r: 20, dmg: 8, push: 2.2, heavy: true },
    anvil:     { s: 12, a: 4, r: 19, dmg: 7,  reach: [0.2, 1.4],  h: 'mid',  hs: 19, bs: 11, push: 0.8, fire: true },
    anvilEnd:  { s: 13, a: 4, r: 25, dmg: 9,  reach: [0.2, 1.45], h: 'mid',  hs: 0,  bs: 13, push: 1.5, kd: 'knock', fire: true, heavy: true, k: FP },
    rivet:     { ...base.risesword, s: 14, r: 30, dmg: 9 },
    mallet:    { s: 20, a: 4, r: 22, dmg: 10, reach: [0.2, 1.5],  h: 'over', hs: 22, bs: 15, push: 0.9, fire: true, heavy: true },
    malletEnd: { s: 15, a: 5, r: 28, dmg: 9,  reach: [0.2, 1.6],  h: 'mid',  hs: 0,  bs: 14, push: 2.0, kd: 'knock', fire: true, heavy: true, k: BP },
    stepEnd:   { ...base.cinder, dmg: 9 },
    // The arm is opened like a furnace: a short, hot breath out of the palm
    bellows:   { ...base.palm, s: 21, r: 50, dmg: 5, bs: 10, chip: 1, reach: [0.2, 1.9] },
    // Both blades cross like shears
    shears:    { s: 13, a: 5, r: 24, dmg: 10, reach: [0.2, 1.55], h: 'mid',  hs: 23, bs: 13, push: 1.4, fire: true, heavy: true },
    // The hammer on the floor: a low wave runs forward
    quake:     { ...pillar, s: 28, r: 42, dmg: 6, bs: 9, chip: 1, reach: [0.1, 2.9], h: 'low', kd: 'trip' },
    // Head down behind the iron shoulder: what is thrown at head height goes over him
    ram:       { ...base.comet, s: 16, r: 28, dmg: 14, vx: 7.8, crouch: true, fire: false },
    mill:      { ...base.whirl, s: 20, r: 32, dmg: 6, push: 1.0 },
    temper:    { ...rise, dmg: 11, vx: 0.9, fire: true },
    dropforge: { s: 11, a: 26, r: 0, dmg: 9, reach: [0.05, 1.15], h: 'air', hs: 0, bs: 15, push: 0.6, kd: 'knock', air: true, dive: -6, fire: true, heavy: true },
  },
};
// Zahhak: the serpent king keeps his rivals at the distance his two serpents can bite and his fists don't have to go. They start slowly
// and come back slowly: whoever gets past the heads and stays close has the better of him
CHARS.zahhak = {
  name: 'ضحاک', walkF: 2.3, walkB: 1.7, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'fang', [BP]: 'rearing', [FK]: 'shin' },
    6: { [BP]: 'verdict', [FK]: 'stepkick', [BK]: 'trample' },
  },
  air: { [FP]: 'apunch', [BP]: 'abite', [FK]: 'akick' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 hook', 'jab cross bothfangs', 'cross crossEnd', 'kick round', 'fang fang2', 'fang fang2 bothfangs', 'verdict verdictEnd', 'stepkick stepEnd', 'shin crossEnd']),
  specials: [sp('DF', FP, 'strike'), sp('BF', FP, 'charge'), sp('DF', BP, 'fountain'), sp('DF', FK, 'crawl'), sp('BF', BP, 'crescent'), sp('DB', BP, 'wrath'), sp('DB', FK, 'plunge', true)],
  moves: {
    ...Object.fromEntries('jab2 hook stepkick shin wakeLow dashatk dashkick'.split(' ').map((k) => [k, base[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, s: 7, r: 12, dmg: 4 }, cross: { ...COMMON.cross, s: 10, r: 16, dmg: 6.5 },
    kick: { ...COMMON.kick, s: 10, r: 18 }, round: { ...COMMON.round, s: 13, r: 22 },
    // The glowing fist
    crossEnd:  { s: 12, a: 4, r: 24, dmg: 8.5, reach: [0.2, 1.2],  h: 'mid',  hs: 0,  bs: 14, push: 1.6, kd: 'knock', fire: true, heavy: true, k: FP },
    verdict:   { s: 19, a: 4, r: 21, dmg: 9,   reach: [0.2, 1.3],  h: 'over', hs: 21, bs: 14, push: 0.8, fire: true, heavy: true },
    verdictEnd:{ s: 13, a: 5, r: 27, dmg: 7.5, reach: [0.1, 1.3],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', fire: true, heavy: true, k: BP },
    trample:   { ...COMMON.kick, s: 13, r: 20, dmg: 7.5, push: 2.0, heavy: true },
    stepEnd:   { ...base.cinder, dmg: 8.5, fire: true },
    // The serpents bite: further than any fist
    fang:      { s: 18, a: 4, r: 29, dmg: 3,   reach: [0.25, 1.5], h: 'mid', hs: 13, bs: 7, push: 0.6, fire: true },
    fang2:     { s: 12, a: 4, r: 27, dmg: 3.5, reach: [0.25, 1.7],  h: 'mid', hs: 20, bs: 6, push: 0.7, fire: true, k: FP },
    bothfangs: { s: 13, a: 5, r: 34, dmg: 6.5, reach: [0.2, 1.75],  h: 'mid', hs: 0,  bs: 5, push: 1.7, kd: 'knock', fire: true, heavy: true, k: BK },
    rearing:   { s: 14, a: 5, r: 28, dmg: 8,   reach: [0.1, 1.35],  h: 'mid', hs: 0,  bs: 16, push: 0.4, kd: 'launch', fire: true, heavy: true },
    abite:     { s: 7,  a: 7, r: 0,  dmg: 7.5, reach: [0.15, 1.4],  h: 'air', hs: 18, bs: 10, push: 0.9, air: true, fire: true, heavy: true },
    wakeRise:  { ...base.wakeBlade, dmg: 8 },
    // One serpent flies out to the length of a spear. While it is out, the king stands open
    strike:    { ...palm, s: 22, a: 9, r: 38, dmg: 4, hs: 20, bs: 11, push: 0.4, chip: 1, reach: [0.3, 3], fy: 1.35, fire: true },
    charge:    { ...base.comet, s: 17, r: 28, dmg: 11, reach: [0.2, 1.35], vx: 7.2 },
    // Two pillars of the red light out of the floor under the rival
    fountain:  { ...pillar, s: 26, a: 9, r: 34, dmg: 8, bs: 12, chip: 1, reach: [0.2, 5.4], fire: true },
    // The light leaves his hand as a serpent and runs along the floor
    crawl:     { ...pillar, s: 26, a: 12, r: 36, dmg: 4, bs: 10, chip: 1, reach: [0.2, 3.1], h: 'low', kd: 'trip', crouch: true, fire: true },
    // A crescent drawn round him with the open hand; it cuts on both sides
    crescent:  { s: 17, a: 8, r: 30, dmg: 9, reach: [0, 1.75], h: 'mid', hs: 0, bs: 13, push: 1.5, kd: 'knock', around: true, chip: 1, fire: true, heavy: true },
    wrath:     { ...rise, dmg: 8.5, vx: 0.9, reach: [0, 1.15], fire: true },
    plunge:    { s: 10, a: 27, r: 0, dmg: 8.5, reach: [0.05, 1.2], h: 'air', hs: 0, bs: 14, push: 0.7, kd: 'knock', air: true, dive: -5.5, vx: 3.4, vxFrom: 10, fire: true, heavy: true },
  },
};
// Rostam: a head taller than anyone, with a mace nobody else can lift. `size` makes his body bigger in the rules as well: he reaches further
// and is easier to hit. Everything he does starts late and comes back later
CHARS.rostam = {
  name: 'رستم', size: 1.2, walkF: 2.3, walkB: 1.65, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'backhand', [BP]: 'hoist', [FK]: 'shin' },
    6: { [BP]: 'crusher', [FK]: 'stepkick', [BK]: 'tread' },
  },
  air: { [FP]: 'apunch', [BP]: 'amace', [FK]: 'akick' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 hook', 'jab cross topple', 'cross crossEnd', 'kick round', 'backhand backhand2', 'backhand backhand2 topple', 'crusher crusherEnd', 'stepkick stepEnd', 'shin hook']),
  specials: [sp('DF', FP, 'quake'), sp('BF', FP, 'lion'), sp('DF', BP, 'skybreak'), sp('DF', FK, 'stamp'), sp('BF', BP, 'circle'), sp('DB', FP, 'roar'), sp('DB', FK, 'mountain', true)],
  moves: {
    ult: FINISHER,
    jab:       { ...COMMON.jab, s: 7, r: 14, dmg: 4, reach: [0.2, 1.09] },
    jab2:      { s: 9,  a: 3, r: 16, dmg: 4,   reach: [0.2, 1.08], h: 'mid',  hs: 17, bs: 9,  push: 0.7, k: FP },
    // The mace: out of the hips, back again, and down
    cross:     { s: 17, a: 4, r: 29, dmg: 7.5, reach: [0.2, 1.04],  h: 'mid',  hs: 18, bs: 5, push: 0.7, heavy: true },
    hook:      { s: 16, a: 4, r: 28, dmg: 8.5,   reach: [0.2, 1.15],  h: 'mid',  hs: 0,  bs: 13, push: 1.6, kd: 'knock', heavy: true, k: BP },
    crossEnd:  { s: 15, a: 4, r: 30, dmg: 7, reach: [0.2, 1.2], h: 'mid',  hs: 22, bs: 5, push: 1.7, heavy: true, k: FP },
    topple:    { s: 16, a: 4, r: 32, dmg: 7.5, reach: [0.2, 1.32],  h: 'low',  hs: 0,  bs: 13, push: 0.8, kd: 'trip', heavy: true, k: BK },
    kick:      { ...COMMON.kick, s: 12, r: 19, dmg: 7.5, reach: [0.25, 1.35] },
    round:     { ...COMMON.round, s: 14, r: 24, dmg: 9, reach: [0.3, 1.42] },
    cjab:      { ...COMMON.cjab, s: 7, r: 12, dmg: 3.5, reach: [0.2, 1.1] },
    upper:     { ...COMMON.upper, s: 13, r: 31, dmg: 11, reach: [0.15, 1.25] },
    lowkick:   { ...COMMON.lowkick, s: 9, r: 14, dmg: 4.5, reach: [0.25, 1.4] },
    sweep:     { ...COMMON.sweep, s: 14, a: 5, r: 29, dmg: 8, reach: [0.25, 1.45] },
    backhand:  { s: 14, a: 4, r: 23, dmg: 6,   reach: [0.2, 1.3],  h: 'mid',  hs: 19, bs: 11, push: 0.9, heavy: true },
    backhand2: { s: 14, a: 4, r: 26, dmg: 6.5, reach: [0.2, 1.3],  h: 'high', hs: 21, bs: 12, push: 0.8, heavy: true, k: FP },
    hoist:     { s: 16, a: 5, r: 33, dmg: 9,   reach: [0.1, 1.25],  h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', heavy: true },
    shin:      { s: 10, a: 3, r: 17, dmg: 5,   reach: [0.25, 1.35], h: 'low', hs: 16, bs: 9,  push: 0.6 },
    crusher:   { s: 22, a: 4, r: 24, dmg: 10,  reach: [0.2, 1.4], h: 'over', hs: 23, bs: 15, push: 0.8, heavy: true },
    crusherEnd:{ s: 15, a: 5, r: 30, dmg: 8,   reach: [0.1, 1.32], h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', heavy: true, k: BP },
    stepkick:  { ...base.stepkick, s: 13, r: 18, reach: [0.25, 1.45] },
    stepEnd:   { ...base.cinder, s: 13, r: 25, dmg: 8.5, reach: [0.25, 1.5] },
    tread:     { ...COMMON.kick, s: 14, r: 22, dmg: 8.5, reach: [0.25, 1.38], push: 2.3, heavy: true },
    apunch:    { ...COMMON.apunch, s: 6, dmg: 6.5, reach: [0.15, 1.1] },
    amace:     { s: 10, a: 7, r: 0,  dmg: 9,   reach: [0.15, 1.4], h: 'air',  hs: 19, bs: 11, push: 0.9, air: true, heavy: true },
    akick:     { ...COMMON.akick, s: 8, reach: [0.2, 1.3] },
    wakeRise:  { ...wakeHigh, s: 9, a: 5, r: 26, dmg: 9, reach: [0.1, 1.35], inv: [0, 10] },
    wakeLow:   { ...wakeLow, s: 9, r: 24, dmg: 7, reach: [0.2, 1.55] },
    dashatk:   { ...COMMON.dashatk, s: 9, r: 20, dmg: 9.5, reach: [0.2, 1.45], heavy: true },
    dashkick:  { ...base.dashkick, s: 10, r: 21, reach: [0.2, 1.45] },
    // The mace goes into the floor, a crack runs from it and stones stand up along it
    quake:     { ...pillar, s: 29, a: 10, r: 42, dmg: 6.5, bs: 10, chip: 1, reach: [0.1, 3.1], h: 'low', kd: 'trip' },
    // Shoulder first, the pelt flying behind him. What is thrown at head height goes over him
    lion:      { ...base.comet, s: 15, r: 32, dmg: 13.5, reach: [0.2, 1.35], vx: 8.2, crouch: true, fire: false },
    skybreak:  { ...rise, s: 7, a: 9, r: 34, dmg: 11, reach: [0, 1.15], vx: 0.8, vy: 4.6 },
    // One step that shakes the floor all round him
    stamp:     { s: 18, a: 4, r: 28, dmg: 6, reach: [0, 1.5], h: 'low', hs: 0, bs: 13, push: 0.7, kd: 'trip', around: true, heavy: true },
    circle:    { s: 23, a: 8, r: 36, dmg: 10, reach: [0, 1.6], h: 'mid', hs: 0, bs: 14, push: 1.8, kd: 'knock', around: true, chip: 1, heavy: true },
    // The roar: hardly hurts, but it throws the rival back, and nothing that flies gets through it (`ward`)
    roar:      { s: 14, a: 16, r: 26, dmg: 2, reach: [0, 2.2], h: 'mid', hs: 26, bs: 16, push: 2.6, cast: true, ward: 2.4, fy: 1.4 },
    mountain:  { s: 12, a: 26, r: 0, dmg: 10, reach: [0.05, 1.4], h: 'air', hs: 0, bs: 15, push: 0.6, kd: 'knock', air: true, dive: -6.5, heavy: true },
  },
};
// Sohrab: Rostam's young son. The spear keeps everybody at the length of its shaft, but every thrust is thin and leaves him open:
// whoever gets past the point has the better of him. `about`: the frame in the air in which he turns to face the rival again
CHARS.sohrab = {
  name: 'سهراب', walkF: 2.4, walkB: 1.8, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'poke', [BP]: 'gaff', [FK]: 'shin' },
    6: { [BP]: 'chop', [FK]: 'stepkick', [BK]: 'heel' },
  },
  air: { [FP]: 'apunch', [BP]: 'alance', [FK]: 'akick' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 butt', 'jab cross topple', 'cross crossEnd', 'kick round', 'poke poke2 poke3', 'poke poke2 topple', 'chop chopEnd', 'stepkick stepEnd', 'shin butt', 'heel poke2 poke3']),
  specials: [sp('DF', FP, 'javelin'), sp('BF', FP, 'gallop'), sp('DF', BP, 'rearup'), sp('DF', FK, 'hooves'), sp('BF', BP, 'wheel'), sp('DB', FP, 'vault'), sp('DB', FK, 'falcon', true)],
  moves: {
    ...Object.fromEntries('stepkick shin wakeLow dashkick'.split(' ').map((k) => [k, base[k]])),
    ...Object.fromEntries('cjab lowkick apunch akick'.split(' ').map((k) => [k, COMMON[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, r: 11 }, round: { ...COMMON.round, r: 21, dmg: 8 },
    jab2:      { s: 8,  a: 3, r: 14, dmg: 3,   reach: [0.2, 1.05], h: 'mid',  hs: 16, bs: 8,  push: 0.6, k: FP },
    // The butt of the shaft, and the point
    butt:      { s: 11, a: 4, r: 24, dmg: 8.5,   reach: [0.2, 1.2],  h: 'mid',  hs: 0,  bs: 13, push: 1.6, kd: 'knock', heavy: true, k: BP, fire: true },
    cross:     { s: 11, a: 3, r: 19, dmg: 6, reach: [0.2, 1.3],  h: 'mid',  hs: 18, bs: 9,  push: 0.8, fire: true },
    crossEnd:  { s: 12, a: 4, r: 25, dmg: 7.5, reach: [0.2, 1.55], h: 'mid',  hs: 0,  bs: 12, push: 1.7, kd: 'knock', heavy: true, k: BP, fire: true },
    topple:    { s: 13, a: 4, r: 28, dmg: 6.5, reach: [0.2, 1.5],  h: 'low',  hs: 0,  bs: 12, push: 0.7, kd: 'trip', heavy: true, k: BK, fire: true },
    poke:      { s: 15, a: 3, r: 27, dmg: 4, reach: [0.25, 1.3], h: 'mid',  hs: 17, bs: 8,  push: 0.6, fire: true },
    poke2:     { s: 10, a: 3, r: 23, dmg: 2.5,   reach: [0.25, 1.5], h: 'high', hs: 18, bs: 8,  push: 0.6, k: FP, fire: true },
    poke3:     { s: 12, a: 4, r: 28, dmg: 5.5, reach: [0.25, 1.55], h: 'mid',  hs: 0,  bs: 11, push: 1.7, kd: 'knock', heavy: true, k: FP, fire: true },
    gaff:      { s: 13, a: 4, r: 28, dmg: 8,   reach: [0.1, 1.3],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', heavy: true, fire: true },
    chop:      { s: 19, a: 4, r: 21, dmg: 8,   reach: [0.2, 1.5],  h: 'over', hs: 21, bs: 13, push: 0.8, heavy: true, fire: true },
    chopEnd:   { s: 13, a: 5, r: 28, dmg: 7,   reach: [0.1, 1.35], h: 'mid',  hs: 0,  bs: 14, push: 0.4, kd: 'launch', heavy: true, k: BP, fire: true },
    kick:      { ...COMMON.kick, r: 17, dmg: 6 },
    upper:     { ...COMMON.upper, s: 11, r: 29, dmg: 10, reach: [0.15, 1.15], fire: true },
    sweep:     { ...COMMON.sweep, s: 13, r: 27, reach: [0.25, 1.55] },
    stepEnd:   { ...base.cinder, dmg: 8 },
    heel:      { ...COMMON.kick, s: 13, r: 20, dmg: 6.5, push: 1.6, heavy: true },
    alance:    { s: 8,  a: 7, r: 0,  dmg: 7.5, reach: [0.15, 1.45], h: 'air', hs: 18, bs: 10, push: 0.9, air: true, heavy: true, fire: true },
    wakeRise:  { ...wakeHigh, dmg: 8, reach: [0.1, 1.3], fire: true },
    dashatk:   { ...COMMON.dashatk, s: 8, r: 20, dmg: 8, reach: [0.2, 1.5], fire: true },
    // The spear flies out and comes home on its ribbon: one hit on each way. Meanwhile his hands are empty
    javelin:   { ...palm, s: 24, a: 31, r: 34, dmg: 2.7, hs: 14, bs: 11, push: 0.8, hits: [40], chip: 1, reach: [0, 3.1], returning: true },
    gallop:    { ...base.comet, s: 17, r: 29, dmg: 12, reach: [0.2, 1.55], vx: 7.6 },
    // A horse that rears: he goes up behind the point
    rearup:    { ...rise, s: 7, r: 32, dmg: 9.5, vx: 1.1, vy: 5.6 },
    hooves:    { s: 17, a: 5, r: 28, dmg: 7, reach: [0, 1.7], h: 'low', hs: 0, bs: 12, push: 0.7, kd: 'trip', around: true, crouch: true, heavy: true, fire: true },
    // The spear turns in front of him so fast that nothing flies through it
    wheel:     { s: 15, a: 22, r: 28, dmg: 4, reach: [0, 1.45], h: 'mid', hs: 20, bs: 12, push: 0.7, hits: [27], chip: 1, ward: 1.3, heavy: true, fire: true },
    // Over the rival on the shaft; the point comes from behind
    vault:     { s: 43, a: 11, r: 20, dmg: 8, reach: [0, 1.3], h: 'mid', hs: 0, bs: 13, push: 1.1, kd: 'knock', rise: true, up: 9, vy: 8, vx: 4.8, vxFrom: 11, about: 34, around: true, heavy: true, fire: true },
    falcon:    { s: 10, a: 27, r: 0, dmg: 8.5, reach: [0.05, 1.25], h: 'air', hs: 0, bs: 14, push: 0.7, kd: 'knock', air: true, dive: -5.5, vx: 4.6, vxFrom: 10, heavy: true, fire: true },
  },
};

// Arash the archer: wins from far, with arrows at three heights. Every arrow is slow to draw, only one volley is in the air at a time,
// and near the rival the bow is only a stick: his blows there are short and light.
CHARS.arash = {
  name: 'آرش', walkF: 2.4, walkB: 1.9, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'limb', [BP]: 'hook', [FK]: 'shin' },
    6: { [BP]: 'crack', [FK]: 'stepkick', [BK]: 'heel' },
  },
  air: { [FP]: 'apunch', [BP]: 'abow', [FK]: 'akick' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 nock', 'jab cross snare', 'cross crossEnd', 'kick round', 'limb limb2 nock', 'limb limb2 snare', 'crack crackEnd', 'stepkick stepEnd', 'shin nock', 'heel limb2 nock']),
  specials: [sp('DF', FP, 'arrow'), sp('BF', FP, 'swift'), sp('DF', BP, 'skyshot'), sp('DF', FK, 'lowshot'), sp('BF', BP, 'dawn'), sp('DB', FP, 'rain'), sp('DB', BK, 'leapshot'), sp('DB', FK, 'stoop', true)],
  moves: {
    ...Object.fromEntries('stepkick shin wakeLow dashkick'.split(' ').map((k) => [k, base[k]])),
    ...Object.fromEntries('cjab lowkick apunch akick'.split(' ').map((k) => [k, COMMON[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, r: 11 }, round: { ...COMMON.round, r: 22, dmg: 7.5 },
    jab2:      { s: 8,  a: 3, r: 14, dmg: 3,   reach: [0.2, 1.05], h: 'mid',  hs: 16, bs: 8,  push: 0.5, k: FP },
    // An arrow at arm's length: the end of his strings
    nock:      { s: 15, a: 3, r: 28, dmg: 4.5, reach: [0.2, 1.9],  h: 'mid',  hs: 0,  bs: 12, push: 1.6, kd: 'knock', fire: true, heavy: true, k: BP },
    cross:     { s: 10, a: 3, r: 17, dmg: 5.5, reach: [0.2, 1.15], h: 'mid',  hs: 18, bs: 9,  push: 0.8 },
    crossEnd:  { s: 12, a: 4, r: 25, dmg: 7,   reach: [0.2, 1.4],  h: 'mid',  hs: 0,  bs: 12, push: 1.7, kd: 'knock', fire: true, heavy: true, k: BP },
    snare:     { s: 13, a: 4, r: 28, dmg: 6,   reach: [0.2, 1.35], h: 'low',  hs: 0,  bs: 12, push: 0.6, kd: 'trip', heavy: true, k: BK },
    limb:      { s: 12, a: 3, r: 20, dmg: 3, reach: [0.2, 1.35], h: 'mid',  hs: 17, bs: 9,  push: 0.6 },
    limb2:     { s: 10, a: 3, r: 23, dmg: 3,   reach: [0.2, 1.3],  h: 'high', hs: 18, bs: 9,  push: 0.5, k: FP },
    hook:      { s: 13, a: 4, r: 28, dmg: 7.5, reach: [0.1, 1.2],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', fire: true, heavy: true },
    crack:     { s: 18, a: 4, r: 20, dmg: 7.5, reach: [0.2, 1.3],  h: 'over', hs: 20, bs: 12, push: 0.8, fire: true, heavy: true },
    crackEnd:  { s: 13, a: 5, r: 28, dmg: 6.5, reach: [0.1, 1.25], h: 'mid',  hs: 0,  bs: 14, push: 0.4, kd: 'launch', fire: true, heavy: true, k: BP },
    kick:      { ...COMMON.kick, r: 17, dmg: 6 },
    upper:     { ...COMMON.upper, s: 11, r: 29, dmg: 9.5, reach: [0.15, 1.1] },
    sweep:     { ...COMMON.sweep, s: 12, r: 27, reach: [0.25, 1.4] },
    stepEnd:   { ...base.cinder, dmg: 7.5, fire: true },
    heel:      { ...COMMON.kick, s: 13, r: 20, dmg: 6.5, push: 1.8, heavy: true },
    abow:      { s: 8,  a: 7, r: 0,  dmg: 7,   reach: [0.15, 1.3], h: 'air',  hs: 18, bs: 10, push: 0.9, air: true, fire: true, heavy: true },
    wakeRise:  { ...wakeHigh, dmg: 7, fire: true },
    dashatk:   { ...COMMON.dashatk, s: 7, r: 20, dmg: 7.5, reach: [0.2, 1.3] },
    arrow:     { s: 23, a: 1, r: 30, proj: 'arrow' },
    // Runs in low and strikes with the limb of the bow
    swift:     { ...base.comet, s: 16, r: 28, dmg: 8, reach: [0.2, 1.3], vx: 7.2, fire: true },
    skyshot:   { s: 16, a: 1, r: 30, proj: 'skyarrow' },
    lowshot:   { s: 21, a: 1, r: 27, proj: 'lowarrow', crouch: true },
    // The whole draw: slow enough to walk into, but nothing in the air stops the arrow
    dawn:      { s: 40, a: 1, r: 32, proj: 'dawnarrow', heavy: true },
    // Three arrows go up and come down one after the other, each a step further
    rain:      { s: 24, a: 1, r: 37, proj: 'rainarrow', volley: [14, 21, 28], ahead: [1.5, 2.5, 3.5] },
    leapshot:  { s: 19, a: 1, r: 25, proj: 'leaparrow', vx: -5, vxFrom: 4 },
    stoop:     { s: 9,  a: 1, r: 0,  proj: 'airarrow', volley: [0, 7], air: true },
  },
};
// Hashashin of Alamut: hands, feet and somersaults. Both daggers stay at his belt; only his specials, the grab and the finisher draw them.
// Quick on his feet with light blows: he has to land many, and what flips costs him when it misses
CHARS.hashashin = {
  name: 'حشاشین', walkF: 2.55, walkB: 1.95, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'elbow', [BP]: 'flip', [FK]: 'shin' },
    6: { [BP]: 'axe', [FK]: 'stepkick', [BK]: 'butterfly' },
  },
  air: { [FP]: 'apunch', [BP]: 'aheel', [FK]: 'akick' },
  wake: { [BP]: 'wakeKip', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 elbow', 'jab cross trip', 'cross fist wheel', 'cross spring', 'kick kick2 wheel', 'elbow fist trip', 'shin spring', 'stepkick wheel', 'axe jab jab2', 'round trip']),
  specials: [sp('DF', FP, 'fan'), sp('BF', FP, 'moon'), sp('DF', BP, 'eagle'), sp('DF', FK, 'under'), sp('BF', BP, 'vow'), sp('DB', FP, 'smoke'), sp('DB', BK, 'pounce'), sp('DB', FK, 'swoop', true)],
  moves: {
    ...Object.fromEntries('cjab lowkick apunch'.split(' ').map((k) => [k, COMMON[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, r: 11 }, akick: { ...COMMON.akick, dmg: 8 },
    jab2:      { s: 7,  a: 3, r: 13, dmg: 3,   reach: [0.2, 1.0],  h: 'high', hs: 15, bs: 8,  push: 0.5, k: FP },
    cross:     { ...COMMON.cross, dmg: 5.5, h: 'mid' },
    // The back of the fist out of a whole turn
    fist:      { s: 11, a: 3, r: 19, dmg: 5.5, reach: [0.2, 1.1],  h: 'high', hs: 20, bs: 10, push: 0.7, k: FP },
    elbow:     { s: 9,  a: 3, r: 18, dmg: 6.5, reach: [0.15, 1.0], h: 'mid',  hs: 19, bs: 11, push: 1.0, heavy: true, k: BP },
    kick:      { ...COMMON.kick, dmg: 4.5, s: 10, r: 21, hs: 15, bs: 8, reach: [0.3, 1.15] },
    kick2:     { s: 11, a: 4, r: 18, dmg: 3.5, reach: [0.25, 1.15], h: 'high', hs: 20, bs: 8, push: 0.7, k: FK },
    round:     { ...COMMON.round, s: 14, dmg: 7.5 },
    // Ends of his strings: a flying wheel of both legs, a leg along the floor, both feet out of a handstand
    wheel:     { s: 13, a: 5, r: 28, dmg: 5.5, reach: [0.2, 1.3], h: 'mid',  hs: 0,  bs: 9, push: 1.5, kd: 'knock', heavy: true, k: BK },
    trip:      { s: 12, a: 4, r: 26, dmg: 5.5, reach: [0.2, 1.35], h: 'low',  hs: 0,  bs: 12, push: 0.6, kd: 'trip', heavy: true, k: BK },
    spring:    { s: 13, a: 5, r: 27, dmg: 6.5, reach: [0.1, 1.25], h: 'mid',  hs: 0,  bs: 14, push: 0.4, kd: 'launch', heavy: true, k: BP },
    upper:     { ...COMMON.upper, s: 10, dmg: 9.5, reach: [0.15, 1.05] },
    sweep:     { ...COMMON.sweep, dmg: 6.5 },
    flip:      { s: 12, a: 5, r: 29, dmg: 8,   reach: [0.1, 1.2],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', heavy: true },
    shin:      { s: 9,  a: 3, r: 15, dmg: 4.5, reach: [0.25, 1.3], h: 'low',  hs: 15, bs: 9,  push: 0.6 },
    axe:       { s: 18, a: 4, r: 20, dmg: 7.5, reach: [0.2, 1.3],  h: 'over', hs: 19, bs: 12, push: 0.8, heavy: true },
    stepkick:  { ...base.stepkick, dmg: 6.5 },
    butterfly: { s: 15, a: 6, r: 23, dmg: 8,   reach: [0.2, 1.4],  h: 'mid',  hs: 0,  bs: 13, push: 1.4, kd: 'knock', vx: 2, heavy: true },
    aheel:     { s: 8,  a: 7, r: 0,  dmg: 7.5, reach: [0.15, 1.2], h: 'air',  hs: 18, bs: 10, push: 0.9, air: true, heavy: true },
    wakeKip:   { ...wakeHigh, dmg: 6.5 }, wakeLow: { ...wakeLow, dmg: 5.5 },
    dashatk:   { ...COMMON.dashatk, dmg: 7.5 },
    dashkick:  { ...base.dashkick, s: 12, a: 5, r: 19, dmg: 7.5 },      // over his hands, both heels
    // From here on the blades are out. Three knives out of the belt, one after the other
    fan:       { s: 24, a: 1, r: 38, proj: 'knife', volley: [0, 4, 8] },
    // Runs in low and draws both blades across him
    moon:      { ...base.comet, s: 18, r: 32, dmg: 7, reach: [0.2, 1.35], vx: 7.2, fire: false, bs: 9 },
    eagle:     { ...rise, dmg: 9.5, vx: 1.4, vy: 5.9 },
    under:     { s: 14, a: 14, r: 25, dmg: 6.5, reach: [0, 0.95], h: 'low', hs: 0, bs: 16, push: 0.9, kd: 'trip', vx: 6.2, vxFrom: 9, recoil: 28, crouch: true, heavy: true },
    vow:       { s: 16, a: 20, r: 29, dmg: 3.5, reach: [0, 1.45], h: 'mid', hs: 22, bs: 13, push: 0.3, hits: [23, 31], chip: 1, heavy: true },
    // The ball breaks on the floor. Near the rival he comes out behind him, from afar where he stood
    smoke:     { s: 30, a: 4, r: 30, dmg: 6, reach: [0, 1.15], h: 'mid', hs: 21, bs: 9, push: 0.9, inv: [9, 22], hide: 10, tele: 21, near: 3, heavy: true },
    // Over a somersault and down on him with both points
    pounce:    { s: 34, a: 13, r: 19, dmg: 8.5, reach: [0, 1.15], h: 'over', hs: 0, bs: 14, push: 0.8, kd: 'knock', rise: true, up: 9, vy: 7.2, vx: 4.0, vxFrom: 9, heavy: true },
    swoop:     { s: 9,  a: 28, r: 0, dmg: 8, reach: [0.05, 1.1], h: 'air', hs: 0, bs: 14, push: 0.7, kd: 'knock', air: true, dive: -5.5, vx: 4.0, vxFrom: 9, heavy: true },
  },
};
base.hook = { ...base.hook, push: 2.1 };      // only his: the others took theirs above
for (const ch in CHARS) CHARS[ch].grab = GRABS[ch];
export const ROSTER = ['frost', 'ember', 'shadow', 'kaveh', 'dancer', 'zahhak', 'rostam', 'sohrab', 'arash', 'hashashin'];
const BURNS = new Set(['ember', 'dancer', 'kaveh', 'zahhak', 'sohrab', 'arash']);      // their blows are fire (Zahhak's and Arash's: red and gold light that burns the same way)
// دکمه‌ی هر ضربه وسط رشته: ضربه‌های ایستاده‌ی بی‌جهت، یا k خود حرکت
for (const C of Object.values(CHARS)) {
  C.key = {};
  for (const b of [FP, BP, FK, BK]) C.key[C.normals[5][b]] = b;
  for (const [n, m] of Object.entries(C.moves)) if (m.k) C.key[n] = m.k;
}

// body: ارتفاع از بدن پرتاب‌کننده · grav: قوس · unblock: دفاع نمی‌شه · clone: سایه‌ی شبگرد
export const PROJ = {
  iceshot:  { speed: 10, y: 1.42, dmg: 2, hs: 18, bs: 12, push: 0.7, h: 'high', freeze: 55, life: 60, stop: 6 },
  icicle:   { speed: 11, y: 1.3, dmg: 2.5, hs: 14, bs: 8, push: 0.3, h: 'mid', life: 45, stop: 3 },
  creep:    { speed: 6.5, y: 0.3, dmg: 7, hs: 0, bs: 14, push: 0.4, h: 'low', kd: 'launch', life: 70, stop: 6 },
  airaxe:   { speed: 5.5, vy: -5, grav: 6, y: 0.9, body: true, dmg: 7, hs: 22, bs: 14, push: 0.8, h: 'air', stop: 6 },
  orb:      { speed: 3.4, y: 1.45, dmg: 2, hs: 26, bs: 12, push: 0.5, h: 'high', unblock: true, life: 150, stop: 6 },
  hoop:     { speed: 6.6, y: 0.3, dmg: 6, hs: 0, bs: 14, push: 0.5, h: 'low', kd: 'trip', life: 64, stop: 5 },
  sickle:   { speed: 5, vy: 3.5, grav: 7, y: 1.5, dmg: 6, hs: 22, bs: 14, push: 0.6, h: 'air', stop: 6 },
  clone:    { speed: 7.5, y: 1.0, dmg: 5, hs: 0, bs: 14, push: 1.4, h: 'mid', kd: 'knock', life: 42, clone: true, stop: 6 },
  // Arash's arrows
  arrow:    { speed: 12, y: 1.42, dmg: 3, hs: 14, bs: 11, push: 0.5, h: 'high', life: 45, stop: 5 },
  lowarrow: { speed: 12, y: 0.3, dmg: 4, hs: 18, bs: 11, push: 0.6, h: 'low', life: 45, stop: 5 },
  skyarrow: { speed: 6.5, vy: 9, grav: 5, y: 1.7, dmg: 7.5, hs: 0, bs: 12, push: 0.8, h: 'mid', kd: 'knock', life: 45, stop: 6 },
  dawnarrow:{ speed: 18, y: 1.12, dmg: 11, hs: 0, bs: 16, push: 1.8, h: 'mid', kd: 'knock', chip: 2, pierce: true, life: 40, stop: 9 },
  rainarrow:{ speed: 0.8, vy: -8, grav: 8, y: 5.6, dmg: 3.5, hs: 20, bs: 11, push: 0.4, h: 'over', stop: 4 },
  leaparrow:{ speed: 12, y: 1.25, dmg: 5, hs: 18, bs: 10, push: 0.7, h: 'mid', life: 40, stop: 5 },
  airarrow: { speed: 7, vy: -6, grav: 3, y: 1.0, body: true, dmg: 4, hs: 19, bs: 12, push: 0.6, h: 'air', stop: 4 },
  // Hashashin's throwing knives
  knife:    { speed: 11, y: 1.42, dmg: 1.2, hs: 10, bs: 6, push: 0.3, h: 'high', life: 15, stop: 3 },
  cloneLow: { speed: 8, y: 0.3, dmg: 7, hs: 0, bs: 14, push: 0.6, h: 'low', kd: 'trip', life: 40, clone: true, stop: 6 },
};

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
        shots.some(p => p.owner === rival && Math.abs(p.x - self.x) < 2);
      const roll = Math.random();
      if (self.st === 'hit' && rival.combo >= 3 && self.meter >= BREAK_COST && roll < .12) {
        hold(3, 0, 0, BLOCK | POWER); hold(8);
      } else if (self.st === 'atk' && rival.st === 'fly' && self.contact >= 0 && roll < .5) {
        // Follow a launch into the air
        hold(6, 0, -1); hold(6); hold(2, 0, 0, FP); hold(9); hold(2, 0, 0, BP); hold(9); hold(2, 0, 0, FK); hold(12);
      } else if (self.meter >= METER_MAX && distance < 2.6 && roll < .45) {
        hold(2, 0, 0, POWER); hold(30);
      } else if (danger && roll < .55) {
        hold(15, 0, Math.random() < .25 ? 1 : 0, BLOCK);
      } else if (distance > 1.22) {
        if (roll < .19 && distance > 1.8) {
          const list = CHARS[self.ch].specials.filter((s) => !s.air);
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
export function createSim({ players, lang = 'fa', practice = false }) {
  const cpu = players[1].cpu && !practice ? computer() : null;
  const floor = practice ? 1 : 0;
  const en = lang === 'en';
  const fighterName = f => en ? f.ch[0].toUpperCase() + f.ch.slice(1) : charOf(f).name;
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
      prevB: 0, buf: 0, bufT: 0, bufDir: 5, bufPower: false, bufThrow: false, hist: [], bufHist: [], prevDir: 5,
      hidden: false, tw: 0, z: 0, jumpX: 0,
      combo: 0, comboShow: 0, comboDmg: 0, flash: 0, juggle: 0, freezeImm: 0, counterHit: false, ex: false,
      prone: false, route: [], contact: -1, guardAt: -1,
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
  const busy = (f, name) => !!moveOf(f, name).proj && projs.some((p) => p.owner === f);
  const other = (f) => (f === F[0] ? F[1] : F[0]);
  const grounded = (f) => f.y <= 0.0001 && f.vy <= 0;
  const setState = (f, st) => {
    f.st = st; f.t = 0; f.mv = null; f.ex = false;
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
    if (f.st === 'crouch' || f.st === 'cblock' || f.st === 'cbstun' || (f.st === 'atk' && (moveOf(f, f.mv) || {}).crouch)) return [0, Math.min(1.19, 1.15 * sizeOf(f))];      // a big one ducks deeper: high blows pass over everybody
    if (!grounded(f) || f.st === 'fly') return [f.y, f.y + 1.6 * sizeOf(f)];
    return [0, 1.8 * sizeOf(f)];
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
    f.buf = 0; f.bufT = 0;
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
      events.push({ type: 'swing', id: f.id, heavy: !!(mv.heavy || mv.kd), ch: f.ch, fire: !!(mv.rise || mv.fire) });
    }
    return true;
  }

  // ---------- ضربه خوردن ----------
  function applyHit(att, def, mv, opts = {}) {
    const dir = Math.sign(def.x - att.x) || att.face;
    let dmg = mv.dmg || 0;
    const counter = def.st === 'atk' && def.t < (moveOf(def, def.mv) || {}).s;
    if (counter && !opts.noCounter) { dmg *= 1.25; popText(att, en ? 'Counter!' : 'ضدحمله!', '#ffd166'); }
    att.combo++;
    att.comboShow = att.combo;
    const S = charOf(att).scale;
    const scale = S ? S[Math.min(att.combo, S.length) - 1] : Math.max(0.4, 1 - 0.1 * (att.combo - 1));
    const real = S ? tenth(dmg * scale) : Math.max(1, Math.round(dmg * scale));
    att.comboDmg = tenth(att.comboDmg + real);
    def.hp = Math.max(floor, tenth(def.hp - real));
    def.flash = 6;
    gain(att, 8 + real * 1.1); gain(def, 5 + real * 0.7);
    const wasFrozen = def.st === 'frozen';
    if (wasFrozen) { addFx('shatter', def.x, 1.1); events.push({ type: 'shatter', id: def.id }); }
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
      events.push({ type: 'freeze', id: def.id });
      popText(def, en ? 'Frozen!' : 'یخ زد!', '#9be7ff');
      return;
    }
    const airborne = !grounded(def) || def.st === 'fly';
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
      def.vx = dir * (mv.kd === 'launch' ? 1.2 : mv.air ? 0.9 : 1.7);
      // The last hit of an air string drives the opponent into the floor
      if (mv.air && !tooMany && att.route.length >= AIR_CHAIN) { def.vy = -9.5; def.vx = dir * 1.6; }
      def.y = Math.max(def.y, 0.01);
    } else if (mv.kd === 'trip' || mv.kd === 'knock') {
      setState(def, mv.kd === 'knock' ? 'fly' : 'down');
      if (mv.kd === 'knock') { def.vy = 4.5; def.vx = dir * 4; def.y = 0.01; }
      def.stun = 42; def.vx = def.vx || dir * 1.5;
    } else {
      setState(def, 'hit');
      def.stun = (mv.hs || 16) + (counter ? 6 : 0);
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

  function checkMelee(f) {
    const mv = moveOf(f, f.mv);
    if (!mv || mv.proj || mv.ult || f.hitDone) return;
    if (f.t < mv.s || f.t >= mv.s + mv.a) return;
    const d = other(f), R = BODY_R * sizeOf(d);
    const side = mv.around ? Math.sign(d.x - f.x) || f.face : f.face;
    const rel = (d.x - f.x) * side;
    // زنجیر: هر فریم کمی دورتر می‌رسه
    const far = mv.grow ? mv.reach[1] * (0.12 + 0.88 * (f.t - mv.s + 1) / mv.a) : mv.reach[1];
    if (mv.returning) {
      const axe = .6 + (mv.reach[1] - .6) * Math.sin(Math.PI * (f.t - mv.s) / (mv.a - 1)) ** 1.2;
      if (Math.abs(rel - axe) > R + .25) return;
    }
    if (rel + R < mv.reach[0] || rel - R > far) return;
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
      setState(f, 'throwing'); setState(d, 'thrown');
      for (const g of [f,d]) {
        g.buf = g.bufT = 0; g.bufThrow = g.bufPower = false;
        g.hist.length = 0;
      }
      f.vx = f.vy = d.vx = d.vy = 0; f.y = d.y = 0;
      d.face = -f.face; d.hidden = false;
      f.grabGap = Math.abs(d.x - f.x); f.grabX = (f.x + d.x) / 2;
      popText(f, en ? 'Grab!' : 'گرفتن!', '#ffd166');
      events.push({ type: 'grab', id: f.id, ch: f.ch });
      events.push({ type: 'hit', ids: [d.id], power: 0.4 });
      return;
    }
    const ab = attackBand(f, mv), hb = hurtBand(d);
    if (!overlap(ab, hb)) return;
    f.hitDone = true;
    const y = mv.fy || (Math.max(ab[0], hb[0]) + Math.min(ab[1], hb[1])) / 2;
    const sx = f.x + side * Math.min(mv.reach[1], Math.max(rel - R * 0.5, mv.reach[0]));
    if (blocks(d, mv.h, side, mv.both)) {
      applyBlock(f, d, mv);
      f.guardAt = f.t;
      addFx('block', sx, y);
      events.push({ type: 'block', ids: [d.id] });
      freeze = 3;
      if (mv.recoil) { setState(f, 'recoil'); f.stun = mv.recoil; f.vx = -f.face * 3.2; }
    } else {
      f.contact = f.t;
      const power = (mv.dmg || 8) / 12;
      // وسط رشته حریف کم عقب می‌ره تا ضربه‌ی بعدی برسه؛ ضربه‌ی آخر کامل هل می‌ده
      const C = charOf(f), n = f.route.length;
      const more = n && C.routes.some((r) => r.length > n && f.route.every((m, i) => r[i] === m));
      applyHit(f, d, mv, { power, pushK: more ? 0.35 : 1 });
      addFx(mv.kd || mv.dmg >= 12 ? 'heavy' : 'hit', sx, y, { ch: f.ch, fire: BURNS.has(f.ch) && !!(mv.rise || mv.fire) });
      events.push({ type: 'hit', ids: [d.id], power, heavy: !!(mv.heavy || mv.kd), dark: f.ch === 'shadow' && !!mv.tele, fire: BURNS.has(f.ch) && !!(mv.rise || mv.tele || mv.fire) });
      events.push({ type: 'hit', ids: [f.id], power: power * 0.25, echo: true });
      freeze = mv.stop || (mv.heavy || mv.kd ? 8 : 5);
      // کشیدن با زنجیر: سرعتی که با اصطکاک حالت «hit» دقیقاً جلوی مشت تموم بشه
      if (mv.pull && d.st === 'hit') {
        d.vx = -f.face * Math.max(0, Math.abs(d.x - f.x) - mv.pull) * FPS * (1 - DRAG) / DRAG;
        popText(f, en ? 'Got you!' : 'گرفتمت!', '#ffae54');
      }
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
    // هجوم
    f.vx = f.face * 7;
    if (rel > 0 && rel < 1.04 && d.y < 1.1) hit = true;
    if (!hit) return;
    f.hitDone = true;
    f.vx = 0;
    if (blocks(d, 'mid', f.face)) {
      applyBlock(f, d, { bs: 20, push: 1.5, chip: 8 });
      addFx('block', d.x, 1.1);
      return;
    }
    const S = SCENES[f.ch] || SCENES.ember, mid = (f.x + d.x) / 2;
    cin = { att: f, def: d, t: 0, len: S.len, kind: f.ch, S, x0: mid, x1: Math.max(-WALL + 1.7, Math.min(WALL - 1.7, mid)), x: mid, f: f.face };
    setState(d, 'cin'); d.vx = d.vy = d.y = 0;
    placeScene();
    zoom = 1;
  }

  // Both bodies follow the script (scenes.js). Near a wall the whole scene slides into the arena.
  function placeScene() {
    const { att, def, S, t, f } = cin, u = Math.min(1, t / 30);
    cin.x = cin.x0 + (cin.x1 - cin.x0) * u * u * (3 - 2 * u);
    for (const [g, k] of [[att, 'att'], [def, 'def']]) {
      const [x, y, z] = placeAt(S.move[k], t);
      g.x = Math.max(-WALL, Math.min(WALL, cin.x + f * x)); g.y = y; g.z = z;
      g.hidden = within(S.hide[k], t);
    }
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
      const [, power, stop] = hit;
      addFx('heavy', def.x - cin.f * 0.12, def.y + (def.y > 0.05 ? 0.9 : 0.8 + Math.random() * 0.6), { ch: att.ch, fire, o: F.indexOf(att) });
      events.push({ type: 'hit', ids: [def.id], power, heavy: power >= 1, fire, ice: att.ch === 'frost', dark: att.ch === 'shadow' });
      shake = Math.min(1, shake + 0.25 + power * 0.4);
      freeze = stop;
      def.flash = 6;
    } else if (def.flash > 0) def.flash--;
    if (cin.t >= cin.len) {
      const d = def;
      att.face = cin.f; att.hidden = d.hidden = false; att.y = att.z = d.z = 0;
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
  // A thumb seldom goes straight down. In the history a steep diagonal is written as STEEP + direction: it is still
  // that diagonal, and it also counts as the "down" of a motion that ends in a clean ← or →.
  const STEEP = 10;
  const noteDir = (dir, inp) => dir <= 3 && dir !== 2 && inp.y > Math.abs(inp.x) * 1.3 ? dir + STEEP : dir;
  const IS = {
    B: (d) => d % STEEP === 4 || d % STEEP === 1 || d === 7,
    F: (d) => d % STEEP === 6 || d % STEEP === 3 || d === 9,
    D: (d) => d === 2,
    U: (d) => d >= 7 && d < STEEP,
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
    // اول نگه داشتن جزء آخر: بقیه‌ی جزءها از اونجا به عقب شمرده می‌شن
    let start = i;
    while (start > 0 && seq[k](h[start - 1]) && i - start < MOTION_HOLD) start--;
    if (start > 0 && seq[k](h[start - 1])) return 0;        // too long ago: that was walking, not a motion
    k--;
    const end = i;
    for (i = start - 1; i >= 0 && start - 1 - i < MOTION_WIN && k >= 0; i--) if (seq[k](h[i])) k--;
    const score = (at) => HIST + 1 - n + at;        // n: two histories of different lengths compare
    if (k < 0) return HIST * 2 + score(i + 1);
    // No straight ↓, but a steep diagonal that went on into a clean ← or →. Any motion drawn exactly goes before it
    if (seq[0] !== IS.D || seq[1] === IS.U || h[end] % STEEP > 6 || h[end] % STEEP < 4) return 0;
    for (i = end; i >= 0 && h[i] === h[end]; i--);
    if (end - i > MOTION_HOLD) return 0;
    for (let j = i; j >= 0 && i - j < MOTION_WIN; j--) if (h[j] > STEEP) return score(j);
    return 0;
  }
  // The motion counts as it was when the button went down: a press that waits in the buffer must not go stale
  const motionFor = (f, name) => Math.max(motion(f.hist, name), motion(f.bufHist, name));
  // دو بار زدن جلو/عقب: جهت تازه زده شده، قبلش رها شده، قبل‌ترش همون جهت
  function doubleTap(f, dir) {
    const h = f.hist, n = h.length;
    // A diagonal on the way through the stick's dead zone is not a horizontal tap.
    // Keep the broader IS.F / IS.B matches for special moves only.
    if (n < 3 || h[n - 1] !== dir || h[n - 2] !== 5) return false;
    let i = n - 2;
    while (i >= 0 && h[i] === 5) i--;
    if (i < 0 || n - 1 - i > 12 || h[i] !== dir) return false;
    const end = i;
    while (i >= 0 && h[i] === dir) i--;
    return end - i <= 8;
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
      const d = noteDir(dirOf(f, at), at);
      if (!always && d === f.hist[f.hist.length - 1]) return;
      f.hist.push(d);
      if (f.hist.length > HIST) f.hist.shift();
    };
    if (inp.path) for (const at of inp.path) note(at, false);
    note(inp, !paused);
    const act = pressed & (ATTACK | THROW | POWER);
    if (act) {
      f.buf = (f.bufT > 0 ? f.buf : 0) | (act & ATTACK);
      f.bufThrow = (f.bufT > 0 && f.bufThrow) || !!(act & THROW);
      f.bufPower = (f.bufT > 0 && f.bufPower) || !!(pressed & POWER);
      f.bufDir = dir; f.bufT = charOf(f).buffer || BUFFER;
      f.bufHist = f.hist.slice();
    } else if (f.bufT > 0 && !paused && f.st !== 'dashB') {
      // Backdash locks attacks for longer than the buffer. Resume its clock on recovery.
      if (--f.bufT === 0) { f.buf = 0; f.bufThrow = false; f.bufPower = false; }
    }
    return dir;
  }

  function leap(f) {
    const J = charOf(f).jump || JUMP;
    setState(f, 'jump');
    f.vy = J.vy; f.vx = f.jumpX * J.vx; f.y = 0.001;
    events.push({ type: 'jump', id: f.id });
  }

  function stepFighter(f, inp) {
    const d = other(f);
    const b = inp.b | 0;
    const dir = readInput(f, inp, false);
    const dirX = dir === 6 || dir === 3 || dir === 9 ? f.face : dir === 4 || dir === 1 || dir === 7 ? -f.face : 0;
    const up = dir >= 7, down = dir <= 3;
    const clearBuf = () => { f.buf = 0; f.bufT = 0; f.bufThrow = false; f.bufPower = false; };

    const fight = phase === 'fight';
    const holdBlock = !!(b & BLOCK);
    f.t++;
    if (f.flash > 0) f.flash--;
    if (f.freezeImm > 0) f.freezeImm--;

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
          const m = sp.air || !(bb & sp.btn) ? 0 : motionFor(f, sp.motion);
          if (m > at) { best = sp; at = m; }
        }
        if (best) return busy(f, best.move) ? null : best.move;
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
        if (half && (!best || bits(C.key[best]) < 2) && f.bufT > (C.buffer || BUFFER) - 3) return null;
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
        if (mv && startMove(f, mv)) { f.route = [mv]; clearBuf(); f.hist.length = 0; return; }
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
      if (mv.proj && (mv.volley || [0]).includes(f.t - mv.s)) spawnProj(f, mv.proj, mv.ahead?.[mv.volley.indexOf(f.t - mv.s)]);
      if (mv.hits && mv.hits.includes(f.t)) f.hitDone = false;       // ضربه‌ی بعدی همون حرکت
      if (mv.hang && f.t <= mv.hang) { f.vy = 0; f.vx = 0; }       // تو هوا می‌مونه
      if (mv.dive && f.t >= mv.s && f.t < mv.s + mv.a) f.vy = mv.dive;   // شیرجه با زاویه‌ی ثابت
      if (mv.about && f.t === mv.about) f.face = d.x >= f.x ? 1 : -1;      // over the rival: from here on he faces them again
      if (mv.vx && f.t >= (mv.vxFrom || mv.s) && f.t < (mv.about || mv.s + mv.a) && !(mv.vxFrom && f.hitDone)) f.vx = f.face * mv.vx;
      else if (mv.vxFrom) f.vx *= 0.8;          // هجوم بعد از ضربه ترمز می‌کنه
      if (mv.rise && f.t === (mv.up || mv.s)) { f.vy = mv.vy; f.y = 0.01; }
      if (mv.tele) {
        f.hidden = f.t >= (mv.hide || 4) && f.t < mv.tele;
        if (f.t === mv.hide) { addFx('vanish', f.x, 1.0, { ch: f.ch }); events.push({ type: 'tele', id: f.id, ch: f.ch }); }
        if (f.t === mv.tele) teleport(f, d, mv);
      }
      checkMelee(f);
      checkUlt(f);
      if (f.st !== 'atk') return;
      // رشته و کنسل: دکمه‌ی بعدی بعد از فریم‌های فعال (روی خطا هم رشته ادامه پیدا می‌کنه، ویژه فقط روی برخورد)
      // ضربه‌ای که خورد رشته رو ادامه می‌ده؛ ضربه‌ای که دفاع شد فقط با حرکت ویژه کنسل می‌شه
      const at = f.contact >= 0 ? f.contact : f.guardAt, since = f.t - at;
      if (at >= 0 && f.buf && fight && grounded(f) && !mv.air && since >= own.link[0] && since <= own.link[1]) {
        const next = chooseMove(true, f.contact < 0);
        if (next && startMove(f, next)) { f.route.push(next); clearBuf(); f.hist.length = 0; return; }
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
          if (next && startMove(f, next)) { f.route.push(next); clearBuf(); return; }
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
        if (next && startMove(f, next)) { f.route.push(next); clearBuf(); return; }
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
      if (--f.stun <= 0) { setState(f, 'idle'); addFx('shatter', f.x, 1.1); events.push({ type: 'shatter', id: f.id }); }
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
      if (name && startMove(f, name)) { f.route = [name]; clearBuf(); return; }
      if (f.t >= GETUP) setState(f, 'idle');
    }
    if (f.st === 'portal') {
      // Drop through a floor rift and emerge high above it, then accelerate into the slam.
      f.y = f.t < 12 ? -1.9 * (f.t / 12) ** 2 : 3.1 * (1 - ((f.t - 12) / 22) ** 2);
      f.hidden = f.t >= 10 && f.t < 13;
      if (f.t === 12) addFx('appear', f.x, 3, { ch:'shadow' });
      if (f.t >= 34) {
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
    const G = charOf(f).grab, t = ++f.t;
    d.t = t;
    for (const g of [f,d]) {
      if (g.flash > 0) g.flash--;
      if (g.freezeImm > 0) g.freezeImm--;
    }
    if (d.st === 'thrown') {
      if (G.path) {
        // Both follow the lines recorded with the clips. The first frames take up the real distance and,
        // next to a wall, the whole scene slides away from it so that nobody leaves the arena.
        const F_ = f.face, ends = reach(G).map((x) => F_ * x), want = f.grabX;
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
        const center = Math.max(-WALL + gap/2, Math.min(WALL - gap/2, (f.x + d.x)/2));
        // Half a turn around the middle: x and depth (z) follow a circle, the models turn with it (tw, see rig.js)
        const [s0, s1] = G.swap, u = Math.max(0, Math.min(1, (t - s0) / (s1 - s0))), tw = Math.PI * u * u * (3 - 2 * u);
        f.tw = d.tw = tw;
        f.x = center - f.face * Math.cos(tw) * gap/2; d.x = center + f.face * Math.cos(tw) * gap/2;
        f.z = f.face * Math.sin(tw) * gap/2; d.z = -f.z;
        // بعد از چرخوندن، پشت حریف به مهاجمه
        d.face = !G.turn || t < (G.turn[0] + G.turn[1]) / 2 ? -f.face : f.face;
      }
    }
    for (const b of G.beats) if (b.t === t) beat(f, d, b);
    if (t < G.len) return;
    // The half turn is over: from here on they simply stand on the other sides
    f.face = -f.face;
    for (const g of [f, d]) g.tw = g.z = 0;
    f.hidden = false;
    // پاهاش سمت مهاجم
    d.face = -f.face;
    setState(d, d.hp <= 0 ? 'ko' : 'down');
    d.prone = !!G.prone; d.stun = G.down; d.vx = 0; d.y = 0;
    setState(f, 'idle');
    if (d.st === 'ko') onKO(d);
  }
  function beat(f, d, b) {
    if (b.swing) events.push({ type: 'swing', id: f.id, heavy: b.swing > 1, ch: f.ch, fire: BURNS.has(f.ch) });
    if (b.dmg) { d.hp = Math.max(floor, tenth(d.hp - b.dmg)); d.flash = 6; f.combo = 1; f.comboShow = 0; }
    if (b.gain) { gain(f, 14); gain(d, 6); }
    if (b.fx) addFx(b.fx[0], d.x + f.face * b.fx[1], b.fx[2], { ch: f.ch, dir: -f.face, fire: b.el === 'fire', near: charOf(f).grab.shots ? 1 : 0 });
    if (b.power) events.push({ type: 'hit', ids: [d.id], power: b.power, heavy: !!b.heavy, echo: !b.dmg, fire: b.el === 'fire', ice: b.el === 'ice', dark: b.el === 'dark' });
    if (b.echo) events.push({ type: 'hit', ids: [f.id], power: 0.3, echo: true });
    for (const [type, who] of b.say || []) events.push({ type, id: (who === 'att' ? f : d).id, ch: f.ch });
    if (b.shake) shake = Math.min(1, shake + b.shake);
    if (b.zoom) zoom = Math.max(zoom, b.zoom);
    if (b.stop) freeze = b.stop;
  }

  // تله‌پورت: پشت سر حریف (اگه دیوار جا نداد، جلوش) و یه کم بالاتر، رو به حریف
  function teleport(f, d, mv) {
    if (!mv.near || Math.abs(d.x - f.x) <= mv.near) {
      const behind = -d.face, gap = mv.near ? 0.9 : 0.86;
      let nx = d.x + behind * gap;
      if (Math.abs(nx) > WALL - 0.1) nx = d.x - behind * gap;
      f.x = Math.max(-WALL, Math.min(WALL, nx));
      f.face = d.x >= f.x ? 1 : -1;
    }
    if (!mv.near) { f.y = mv.ty ?? 0.35; f.vy = mv.tvy ?? 1.5; }
    f.vx = 0; f.hidden = false;
    addFx('appear', f.x, 1.0, { ch: f.ch });
    events.push({ type: 'appear', id: f.id, ch: f.ch });
  }

  // ahead: how far in front of him it appears
  function spawnProj(f, type, ahead = 0.6) {
    const P0 = PROJ[type];
    projs.push({ type, x: f.x + f.face * ahead, y: P0.y + (P0.body ? f.y : 0), vx: f.face * P0.speed, vy: P0.vy || 0, owner: f, face: f.face, age: 0 });
    events.push({ type: 'proj', id: f.id, k: type });
  }

  function physics(f, dt) {
    if (f.st === 'thrown' || f.st === 'throwing' || f.st === 'cin' || f.st === 'portal') return;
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
    const push = (gapMin - gap) / 2;
    // اونی که جلو می‌ره بیشتر عقب زده می‌شه (حس وزن): حمله‌کننده حریف رو هل نمی‌ده از وسطش
    const wa = 1 + .55 * Math.tanh((Math.abs(a.vx) - Math.abs(b.vx)) * .65);
    a.x -= dir * push * wa; b.x += dir * push * (2 - wa);
    for (const f of F) {
      if (f.x < -WALL) { other(f).x += -WALL - f.x; f.x = -WALL; }
      if (f.x > WALL) { other(f).x -= f.x - WALL; f.x = WALL; }
      if ((other(f).x - f.x)*f.vx > 0) f.vx = 0;
    }
  }

  function stepProjectiles(dt) {
    for (const p of projs) {
      const P0 = PROJ[p.type];
      p.age++;
      p.x += p.vx * dt;
      if (P0.grav) { p.vy -= P0.grav * dt; p.y += p.vy * dt; if (p.y < 0.15) { p.dead = true; addFx(p.owner.ch === 'frost' ? 'chips' : 'heavy', p.x, 0.2, { ch: p.owner.ch, fire: p.owner.ch === 'ember' || p.owner.ch === 'arash' }); } }
      if (Math.abs(p.x) > WALL + 1) p.dead = true;
      if (P0.life && p.age > P0.life) { p.dead = true; addFx(p.owner.ch === 'frost' ? 'chips' : 'fade', p.x, p.y); }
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
      const W = d.st === 'atk' && moveOf(d, d.mv);
      if (W && W.ward && d.t >= W.s && d.t < W.s + W.a && (p.x - d.x) * d.face > -0.2 && Math.abs(p.x - d.x) < W.ward) {      // blown away before it arrives
        p.dead = true; addFx(p.owner.ch === 'frost' ? 'chips' : 'fade', p.x, p.y, { ch: p.owner.ch }); addFx('block', p.x, p.y);
        continue;
      }
      const hb = hurtBand(d);
      const P0 = PROJ[p.type];
      if (!hb || Math.abs(d.x - p.x) > BODY_R * sizeOf(d) + 0.2 || !overlap([p.y - 0.22, p.y + 0.22], hb)) continue;
      p.dead = true;
      const fromDir = Math.sign(p.vx);
      if (!P0.unblock && blocks(d, P0.h, fromDir)) {
        applyBlock(p.owner, d, P0);
        addFx('block', p.x, p.y, { ch: p.owner.ch });
        if (P0.freeze) { addFx('chips', p.x, p.y); events.push({ type: 'shatter', id: d.id }); }
        events.push({ type: 'block', ids: [d.id] });
      } else {
        applyHit(p.owner, d, P0, { power: 0.8, freeze: P0.freeze });
        const dark = p.owner.ch === 'shadow', fire = BURNS.has(p.owner.ch), ice = p.owner.ch === 'frost';
        addFx(ice ? 'chips' : 'heavy', p.x, p.y, { fire, ...(!ice && { ch: p.owner.ch }) });
        events.push({ type: 'hit', ids: [d.id], power: 0.8, heavy: true, fire, ice, dark });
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
      for (const f of F) {
        stepFighter(f, (phase === 'fight' && inputs && inputs[f.id]) || none);
        if (f.st === 'throwing' || cin) break;
      }
    }
    for (const f of F) physics(f, dt);
    separate();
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
      return frame(inputs);
    },
    snapshot() {
      return {
        ph: phase, pt, rd: round, msg, sub,
        tm: practice ? null : Math.ceil(timeLeft / FPS),
        sk: Math.round(shake * 100) / 100,
        zm: Math.round(zoom * 100) / 100,
        sl: slow > 0 ? 1 : 0, fz: freeze > 0 ? 1 : 0,
        cin: cin ? { a: F.indexOf(cin.att), t: cin.t, len: cin.len, k: cin.kind, x: cin.x, f: cin.f } : null,
        p: F.map((f) => ({
          id: f.id, n: f.name, c: f.color, ch: f.ch, sk: f.skin,
          x: f.x, y: f.y, f: f.face, hp: f.hp, st: f.st, mv: f.mv, t: f.t, ex: f.ex,
          s: f.wins, cb: f.comboShow, fl: f.flash, m: f.meter, fr: f.st === 'frozen' ? f.stun : 0, hh: !!f.hitHigh, hd: f.hidden ? 1 : 0, tw: f.tw, z: f.z, j: f.juggle, pn: f.prone ? 1 : 0,
          // Length of the running grab. A phone with another version of the rules sees that its own clips don't fit (rig.js)
          gl: f.st === 'throwing' ? charOf(f).grab.len : f.st === 'thrown' ? charOf(other(f)).grab.len : 0,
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
