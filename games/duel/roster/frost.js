// frost: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, COMMON, STREET, STRIKES, wakeHigh, wakeLow, sp, rise, pillar, routes, STAGGER, TUMBLE } from './common.js';
import { PATH } from './path-frost.js';

const { FP, BP, FK, BK } = BTN;

export const char = {
  ...STREET, name: 'حشاشین یخ', nameEn: 'Ice Hashashin',
  normals: {
    5: { [FP]: 'jab', [BP]: 'straight', [FK]: 'fkick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'swingkick' },
    4: { [FP]: 'axebash', [BP]: 'riseaxe', [FK]: 'shinshatter', [BK]: 'sweep' },
    6: { [BP]: 'hammer', [BK]: 'pushkick' },
  },
  air: { [FP]: 'apunch', [BP]: 'astraight', [FK]: 'akick', [BK]: 'akick' },
  wake: { [BP]: 'wakeAxe', [FK]: 'wakeHeel' },
  dash: { [FK]: 'dashknee', [BK]: 'dashspin' },
  routes: routes(['jab jab axewheel', 'fkick highkick backkick', 'lowkick icerise', 'straight round', 'jab straight round', 'axebash round fkick', 'straight jab straight', 'riseaxe jab',
    'hammer round', 'round heelturn', 'shinshatter scissor', 'shinshatter straight jab']),
  specials: [sp('DF', FP, 'shot'), sp('BF', FK, 'slide'), sp('DF', BK, 'creep'), sp('DB', FP, 'glacier'),
    sp('DB', FK, 'spire'), sp('DF', BP, 'effigy'), sp('BF', BP, 'barrage'), sp('DB', BP, 'airaxe', true),
    { ...sp('DB', BP, 'upper'), plain: true }],      // ↓ ← 2 is the uppercut too, also when the thumb ends on a clean ←
  moves: {
    ...STRIKES, straight: { ...STRIKES.straight, dmg: 5 }, round: { ...STRIKES.round, dmg: 5 },
    axebash:  { s: 10, a: 3, r: 16, dmg: 5,   reach: [0.2, 1.2],   h: 'mid',  hs: 19, bs: 11, push: 0.8, stop: 4 },
    riseaxe:  { s: 13, a: 4, r: 26, dmg: 7.5, reach: [0.15, 1.15], h: 'mid',  hs: 0,  bs: 16, push: 0.5, stop: 6, kd: 'launch', heavy: true },
    // slow, but it takes the leg away: whoever is hit sways long enough for both feet (scissor)
    shinshatter: { s: 13, a: 3, r: 18, dmg: 4, reach: [0.25, 1.2], h: 'low',  hs: 24, bs: 11, push: 0.3, stop: 4 },
    scissor:  { s: 14, a: 6, r: 30, dmg: 7,   reach: [0.1, 1.45],  h: 'low',  hs: 0,  bs: 16, push: 0.8, stop: 8, kd: 'trip', vx: 2.4, crouch: true, heavy: true, k: BK },
    // the same leg again without putting it down, then the heel out of a turn
    highkick: { s: 10, a: 3, r: 19, dmg: 5,   reach: [0.25, 1.3],  h: 'high', hs: 21, bs: 11, push: 0.5, stop: 5, k: FK },
    backkick: { s: 13, a: 4, r: 26, dmg: 8,   reach: [0.25, 1.5],  h: 'mid',  hs: 0,  bs: 14, push: 1.9, stop: 8, kd: 'knock', heavy: true, k: BK },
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
    // his double of ice steps out of him, slides ahead and strikes once
    effigy:   { s: 16, a: 1, r: 32, proj: 'effigy', ahead: [0.85] }, spire: { ...rise, vy: 6.6 },
    glacier:  { ...pillar, s: 21 },
    // یخ خزنده: روی زمین جلو می‌ره و زیر پای حریف می‌شکفه (پایین؛ باید نشسته دفاع کرد)
    creep:    { s: 16, a: 1, r: 26, proj: 'creep' },
    // رگبار قندیل: سه قندیل پشت سر هم، اولی از بالا، هر کدوم پایین‌تر از قبلی
    barrage:  { s: 14, a: 1, r: 30, proj: 'icicle', volley: [0, 7, 14], lift: [0.36, 0, -0.36] },
    // تبر یخی از هوا: رو به پایین پرت می‌شه
    airaxe:   { s: 9, a: 1, r: 0, proj: 'airaxe', air: true },
    // سُر خوردن: کمی بیشتر از ۲ متر، با برخورد یا دفاع همون‌جا می‌ایسته
    slide:    { s: 12, a: 18, r: 24, dmg: 4.5, reach: [0, 0.8],     h: 'low',  hs: 0,  bs: 18, push: 1.0, stop: 6, kd: 'trip', vx: 6.5, vxFrom: 12, recoil: 30, crouch: true, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  iceshot:  { speed: 10, y: 1.42, dmg: 2, hs: 18, bs: 12, push: 0.7, h: 'high', freeze: 55, life: 60, stop: 6 },
  icicle:   { speed: 11, y: 1.3, dmg: 2.5, hs: 14, bs: 8, push: 0.3, h: 'mid', life: 45, stop: 3 },
  effigy:   { speed: 6.5, y: 1.2, dmg: 8, hs: 0, bs: 16, push: 1.6, h: 'mid', kd: 'knock', life: 25, after: 20, stop: 9, own: true, arm: 0.45 },
  creep:    { speed: 6.5, y: 0.3, dmg: 7, hs: 0, bs: 14, push: 0.4, h: 'low', kd: 'launch', life: 70, stop: 6 },
  airaxe:   { speed: 5.5, vy: -5, grav: 6, y: 0.9, body: true, dmg: 7, hs: 22, bs: 14, push: 0.8, h: 'air', stop: 6 },
};

// Winter Lock: catches the wrist and the ice climbs the arm; drags the frozen arm across; a knee to the ribs;
// passes behind and freezes one foot to the floor; a turning elbow breaks the ice and throws them down
export const grab = {
  len: PATH.len, down: 6, path: PATH,
  arm: [8, 62], foot: [92, 120],
  beats: [
    { t: 8, power: 0.3, fx: ['freeze', -0.35, 1.3], say: [['freeze', 'def']], shake: 0.12 },
    { t: 38, swing: 1 },
    { t: 60, dmg: 3, power: 0.8, heavy: true, echo: true, fx: ['heavy', -0.12, 1.1], shake: 0.5, zoom: 0.3, stop: 7 },
    { t: 95, dmg: 2, power: 0.4, el: 'ice', fx: ['chips', 0.2, 0.15], say: [['freeze', 'def']], shake: 0.2, stop: 3 },
    { t: 112, swing: 2 },
    { t: 120, dmg: 5, power: 1, heavy: true, el: 'ice', echo: true, gain: true, fx: ['heavy', 0.16, 1.45], say: [['shatter', 'def']], shake: 0.8, zoom: 0.5, stop: 10 },
    { t: 132, power: 0.5, fx: ['dust', 0, 0.05], say: [['fall', 'def']], shake: 0.5 },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.2], ang: 0, r: 4.4, h: 1.5 }, to: { at: [0.05, 1.25], ang: -0.42, r: 2.7, h: 1.35 } },
    { t: 36, from: { at: [0.05, 1.25], ang: -0.42, r: 2.7, h: 1.35 }, to: { at: [0.15, 1.1], ang: -0.3, r: 2.75, h: 1.0 } },
    { t: 64, from: { at: [0.15, 1.1], ang: -0.3, r: 2.75, h: 1.0 }, to: { at: [0.6, 0.8], ang: 0.55, r: 3.0, h: 0.85 } },
    { t: 100, from: { at: [0.6, 0.8], ang: 0.55, r: 3.0, h: 0.85 }, to: { at: [0.5, 1.15], ang: 0.42, r: 3.0, h: 0.9 } },
    { t: 122, from: { at: [0.5, 1.15], ang: 0.42, r: 3.0, h: 0.9 }, to: { at: [0.2, 1.05], ang: 0, r: 4.6, h: 1.6 } },
  ],
};

// The mirror: his palm stops the victim, his double of ice rises behind, takes them by both shoulders and pulls them up, two kicks while it holds them, then both feet through the ice of both
export const scene = {
  name: { en: 'Ice mirror', fa: 'آینه‌ی یخ' }, len: 176,
  hits: [[20, 0.6, 4, 1.2], [78, 0.6, 4, 0.3], [98, 0.9, 6, 1.4], [144, 1.5, 13]],
  att: [[0, 176, 'fz_mirror', 0, 176, 5]],
  def: [[0, 36, STAGGER, 0, 9, 5], [36, 144, 'fz_held', 0, 108, 4], [144, 176, TUMBLE, 0, 'loop', 3]],
  move: {
    att: [[0, -0.5, 0, 0], [20, -0.42, 0, 0], [50, -0.62, 0, 0], [72, -0.5, 0, 0], [98, -0.48, 0, 0], [122, -1.3, 0, 0], [130, -1.3, 0, 0], [144, -0.42, 0.36, 0], [160, -0.62, 0, 0], [176, -0.62, 0, 0]],
    def: [[0, 0.5, 0, 0], [20, 0.5, 0, 0], [30, 0.56, 0, 0], [144, 0.56, 0, 0], [158, 1.1, 0.75, 0], [176, 1.6, 0.35, 0]],
  },
  hide: {}, turn: [], ice: [104, 144],
  twin: [38, 144], behind: 0.46,          // his double: from which frame to which, and how far behind the victim (frost.js, GAP in the source of the clips: its hands lie on the shoulders of `fz_held`)
  shots: [
    { t: 0, cut: true, from: { at: [0, 1.0], ang: 0.55, r: 2.9, h: 0.8 }, to: { at: [0.1, 1.2], ang: 0.35, r: 2.4, h: 1.1 } },
    { t: 36, cut: true, from: { at: [0.75, 0.9], ang: -0.75, r: 2.7, h: 0.5, roll: 0.04 }, to: { at: [0.65, 1.25], ang: -0.45, r: 2.5, h: 1.15 } },
    { t: 70, cut: true, from: { at: [0.15, 0.95], ang: 0.35, r: 3.3, h: 0.8 }, to: { at: [0.25, 1.15], ang: 0.2, r: 3.2, h: 1.0 } },
    { t: 108, cut: true, from: { at: [-0.35, 1.0], ang: 0.7, r: 3.9, h: 0.6, roll: -0.05 }, to: { at: [-0.1, 1.12], ang: 0.45, r: 3.8, h: 0.7, roll: -0.03 } },
    { t: 141, cut: true, from: { at: [0.25, 1.15], ang: -0.1, r: 3.6, h: 0.6 }, to: { at: [0.4, 1.1], ang: -0.25, r: 4.0, h: 0.8 } },
  ],
  blow: { dmg: 30, kd: 'knock', push: 1 },
};
