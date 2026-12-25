// ember: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, routes, STAGGER, TUMBLE, LYING } from './common.js';

const { FP, BP, FK, BK } = BTN;

export const char = {
  name: 'حشاشین آتش', nameEn: 'Fire Hashashin', walkF: 2.45, walkB: 1.8, link: [2, 12],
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
    hook:     { s: 9,  a: 3, r: 20, dmg: 9,  reach: [0.2, 1.05], h: 'mid',  hs: 22, bs: 12, push: 2.1, heavy: true, k: BP },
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
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {};

// Holds the opponent by the collar, turns them, runs the blade through the back; they fall on the face
export const grab = {
  len: 180, down: 14, prone: true, turn: [36, 56], swap: [60, 94], stab: 108, burst: 126,
  gap: [[12, 0.78], [40, 0.79], [66, 0.70], [86, 0.70], [98, 0.77], [108, 0.84], [140, 0.9], [156, 1.05], [180, 1.24]],
  beats: [
    { t: 92, swing: 2 },
    { t: 108, dmg: 12, power: 1, heavy: true, el: 'fire', echo: true, gain: true, fx: ['heavy', 0.12, 1.2], shake: 0.8, zoom: 0.6, stop: 10 },
    { t: 126, dmg: 4, power: 0.7, heavy: true, el: 'fire', fx: ['heavy', -0.18, 1.2], shake: 0.4 },
    { t: 144, swing: 1 },
    { t: 172, fx: ['dust', -0.4, 0.05], say: [['fall', 'def']], shake: 0.25 },
  ],
};

// Inferno: two sword blows, a leap out of the flames above the victim, a pillar of fire from the cracked floor
export const scene = {
  name: { en: 'Inferno', fa: 'دوزخ' }, len: 214,
  hits: [[17, 0.8, 5], [49, 1, 7], [120, 1.2, 10], [172, 1.1, 5], [184, 0.6, 0], [196, 0.6, 0]],
  att: [[0, 14, 'sp09b_heavy_cut', 0, 12, 4], [14, 34, 'sp09b_heavy_cut', 12, 30, 0], [34, 48, 'n05_rising_cut', 0, 13, 6], [48, 70, 'n05_rising_cut', 13, 32, 0],
    [70, 84, 'sp02_ash_step', 0, 12, 5], [84, 114, 'ar06_descending_blade', 0, 11, 0], [114, 124, 'ar06_descending_blade', 11, 21, 0], [124, 142, 'ar06_descending_blade', 21, 48, 0],
    [142, 170, 'sp04_hearth_mid', 0, 20, 6], [170, 214, 'sp04_hearth_mid', 20, 38, 0]],
  def: [[0, 16, STAGGER, 0, 12, 4], [16, 48, 'rx02_hit_heavy', 0, 26, 2], [48, 70, 'rx05_launch', 0, 24, 2], [70, 134, TUMBLE, 0, 'loop', 4],
    [134, 168, LYING, 0, 'loop', 3], [168, 214, TUMBLE, 0, 'loop', 5]],
  move: {
    att: [[0, -0.5, 0, 0], [34, -0.42, 0, 0], [83, -0.5, 0, 0], [84, -0.15, 1.95, 0], [112, 0.0, 1.85, 0], [124, 0.25, 0.9, 0], [134, 0.02, 0, 0], [214, -0.1, 0, 0]],
    def: [[0, 0.5, 0, 0], [48, 0.55, 0, 0], [80, 0.8, 1.2, 0], [114, 0.88, 1.25, 0], [122, 0.9, 1.0, 0], [133, 1.1, 0, 0], [168, 1.15, 0, 0], [186, 1.15, 1.25, 0], [214, 1.15, 1.05, 0]],
  },
  hide: { att: [83, 90] }, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [0, 1.2], ang: -0.75, r: 2.7, h: 1.0 }, to: { at: [0.1, 1.25], ang: -0.35, r: 2.3, h: 1.15 } },
    { t: 36, cut: true, from: { at: [0.3, 1.0], ang: 0.55, r: 2.9, h: 0.45, roll: 0.06 }, to: { at: [0.45, 1.75], ang: 0.4, r: 3.5, h: 0.35, roll: 0.03 } },
    { t: 84, cut: true, from: { at: [0.35, 2.65], ang: -0.35, r: 3.3, h: 2.2, roll: -0.08 }, to: { at: [0.45, 2.45], ang: 0.05, r: 2.8, h: 2.0, roll: -0.03 } },
    { t: 120, from: { at: [0.55, 1.9], ang: 0.12, r: 3.2, h: 1.8 }, to: { at: [0.7, 0.8], ang: 0.25, r: 3.9, h: 1.2 } },
    { t: 146, cut: true, from: { at: [0.35, 0.95], ang: -0.7, r: 3.1, h: 0.55 }, to: { at: [0.7, 1.4], ang: -0.3, r: 4.3, h: 0.9 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
