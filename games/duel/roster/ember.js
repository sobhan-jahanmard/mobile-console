// ember: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, routes, STAGGER, TUMBLE, LYING } from './common.js';
import { PATH } from './path-ember.js';

const { FP, BP, FK, BK } = BTN;

export const char = {
  name: 'حشاشین دوزخی', nameEn: 'Hellbound Hashashin', walkF: 2.45, walkB: 1.8, link: [2, 12],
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
    sp('DF', FK, 'coal'), sp('BF', BP, 'comet'), sp('DF', BK, 'whirl')],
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
    // گام خاکستر: محو می‌شه، پشت سر حریف ظاهر می‌شه و از بالا می‌کوبه. wedge: no room behind (a rival at the wall) → he pushes himself in
    // The blow does not throw him down, it leaves him reeling for one free blow, like Hashashin's out of the smoke (`daze`, see lash)
    tele:     { s: 20, a: 5, r: 18, dmg: 5, reach: [0, 1.05], h: 'mid', hs: 21, bs: 16, push: 0.9, daze: [12, 0.6], fy: 1.5, stop: 12, zoom: 0.5, inv: [0, 17], tele: 13, wedge: true, heavy: true },
    // همون، از وسط پرش: پشت سر حریف بالای سرش درمیاد
    // (its daze is longer by the twelve frames he still falls after the blow)
    airtele:  { s: 16, a: 6, r: 0, dmg: 5, reach: [0, 1.1], h: 'air', hs: 21, bs: 14, push: 0.9, daze: [24, 0.6], stop: 12, zoom: 0.5, inv: [0, 15], hide: 5, tele: 13, wedge: true, hang: 14, ty: 1.25, tvy: 0, air: true, fire: true, heavy: true },
    // زنجیر گداخته: تقریباً تا ته میدان می‌رسه؛ کم‌کم جلو می‌ره و حریف رو می‌کشه تا دم مشت. اگه دفاع بشه یا خطا بره، برگشتش خیلی کنده
    // daze [frames, damage]: he reels until this many frames after the chain is home again, long enough for one free blow. That blow throws him down
    // and does only this share of its damage, so do all that follow in the combo; without that this one throw won 8 of 10 fights (scripts/duel-balance.mjs)
    lash:     { s: 14, a: 14, r: 32, dmg: 2,  reach: [0.2, 9.0], h: 'high', hs: 40, bs: 14, push: 0, cast: true, grow: true, pull: 0.85, fy: 1.25, daze: [14, 0.6] },
    // A lump of his own fire, torn off the burning fist and hurled overarm like a stone. It bursts where it lands
    coal:     { s: 20, a: 1, r: 30, proj: 'coal', heavy: true },
    // ستون آتش که زیر پای حریف از زمین درمیاد
    pillar:   { s: 22, a: 10, r: 26, dmg: 8, reach: [0.2, 6.2], h: 'mid', hs: 0,  bs: 16, push: 0.3, kd: 'launch', cast: true, fire: true, chip: 2, heavy: true },
    // هجوم: از فریم vxFrom می‌دوه و با شمشیر می‌بره
    comet:    { s: 17, a: 6,  r: 26, dmg: 12, reach: [0.2, 1.5], h: 'mid', hs: 0,  bs: 14, push: 1.4, kd: 'knock', vx: 7, vxFrom: 7, fire: true, heavy: true },
    // چرخش زنجیر: خودش ثابت می‌ایسته و زنجیر عمودی مثل چرخ کنارش می‌چرخه؛ هر دور (۱۱ فریم) یک ضربه، از هر دو طرف
    // What it touches on the screen it hits: reach and band are those of the drawn wheel, all six rounds count, and the small push keeps him in it until the last
    whirl:    { s: 18, a: 56, r: 22, dmg: 2.5, reach: [0, 1.8], band: [0.05, 1.8], h: 'mid', hs: 24, bs: 12, push: 0.12, around: true, hits: [29, 40, 51, 62, 73], last: { push: 1.2 }, chip: 0.4, fire: true, heavy: true },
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
export const proj = {
  coal: { speed: 9.5, y: 1.3, dmg: 7, hs: 20, bs: 12, push: 0.9, h: 'mid', life: 64, stop: 6, own: true },
};

// The chain: he drives its hooks into the belly, vaults over the head with the chain running out behind him, and heaves over his shoulder. The victim is
// torn off the feet, turns over backwards and comes down on the face. They have changed sides (lines and clips: art/moves11/em_grab.py)
export const grab = {
  len: PATH.len, down: 14, prone: true, path: PATH, light: { edge: 1, hall: 0.8 },
  // the chain, for azar.js: hooks in the belly · he is over the head · over his own shoulder · out again · home
  chain: { bite: 18, over: 46, haul: 72, slam: 102, home: 120 },
  beats: [
    { t: 8, power: 0.3, say: [['grab', 'att']], shake: 0.1 },
    { t: 13, swing: 2 },
    { t: 18, dmg: 5, power: 0.9, heavy: true, el: 'fire', echo: true, fx: ['heavy', -0.2, 1.05], shake: 0.45, zoom: 0.3, stop: 8 },
    { t: 36, swing: 1 },
    { t: 68, power: 0.3, echo: true, fx: ['dust', 1.4, 0.05], shake: 0.15 },
    { t: 78, swing: 2 },
    { t: 82, dmg: 3, power: 0.6, heavy: true, el: 'fire', fx: ['hit', 0, 1.1], shake: 0.25, stop: 3 },
    { t: 102, dmg: 8, power: 1, heavy: true, el: 'fire', echo: true, gain: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.8, zoom: 0.5, stop: 10 },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.15], ang: 0.2, r: 3.6, h: 1.2 }, to: { at: [0.05, 1.1], ang: -0.35, r: 2.7, h: 0.9 } },
    { t: 28, from: { at: [0.05, 1.15], ang: -0.3, r: 3.2, h: 0.7 }, to: { at: [0.7, 1.6], ang: 0.05, r: 4.6, h: 0.7 } },
    { t: 66, from: { at: [0.9, 1.2], ang: 0.1, r: 4.2, h: 0.7 }, to: { at: [1.1, 1.15], ang: 0.35, r: 3.9, h: 0.6 } },
    { t: 102, from: { at: [1.05, 0.8], ang: 0.35, r: 3.5, h: 0.6 }, to: { at: [1.1, 0.9], ang: 0.15, r: 3.9, h: 1.0 } },
    { t: 126, from: { at: [1.1, 0.9], ang: 0.15, r: 3.9, h: 1.0 }, to: { at: [1.15, 1.05], ang: 0, r: 4.6, h: 1.5 } },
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
