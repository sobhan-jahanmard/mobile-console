// shadow: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, STREET, STRIKES, wakeHigh, wakeLow, sp, pull, rise, pillar, routes, STAGGER, TUMBLE, LYING } from './common.js';
import { PATH } from './path-shadow.js';

const { FP, BP, FK, BK } = BTN;


export const char = {
  ...STREET, name: 'حشاشین نامیرا', nameEn: 'Undead Hashashin',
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
    // R2 at the last moment: the blow goes through him. He stands behind, both sickles round the neck, and tears them apart
    riposte:  { s: 19, a: 4, r: 26, dmg: 8,   reach: [0, 1.25],    h: 'mid',  hs: 0,  bs: 14, push: 0.6, stop: 8, kd: 'knock', inv: [0, 19], hide: 4, tele: 9, near: 4, heavy: true },
    // گوی روح: بالا؛ دفاع نمی‌شه، فقط باید نشست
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
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module · clone: one of his shadows, it runs ·
// after: frames it goes on, slower and slower, once it has struck or run out (no second hit)
export const proj = {
  orb:      { speed: 8, y: 1.45, dmg: 2, hs: 26, bs: 12, push: 0.5, h: 'high', unblock: true, life: 80, stop: 6, own: true },
  sickle:   { speed: 5, vy: 3.5, grav: 7, y: 1.5, dmg: 6, hs: 22, bs: 14, push: 0.6, h: 'air', stop: 6, own: true },
  clone:    { speed: 7.5, y: 1.0, dmg: 5, hs: 0, bs: 14, push: 1.4, h: 'mid', kd: 'knock', life: 42, clone: true, after: 22, stop: 6, own: true },
  cloneLow: { speed: 8, y: 0.3, dmg: 7, hs: 0, bs: 14, push: 0.6, h: 'low', kd: 'trip', life: 40, clone: true, after: 28, stop: 6, own: true },
};

const POOL = (t) => PATH.att[t / 2][0];

// Two of Me: a palm pushes the opponent back into Shadow's twin, who locks both arms; a low blow, a high blow;
// the twin melts, Shadow sinks into the floor, rises behind the falling opponent and drives them down with a knee
export const grab = {
  len: PATH.len, down: 6, prone: true, path: PATH,
  hide: [99, 104], twin: [13, 97],
  // pools of darkness on the floor: where he sinks and where he comes up again: [from, to, x]
  pools: [[80, 103, POOL(92)], [98, 120, POOL(102)]],
  light: { edge: 2.6, hall: 0.55 },
  beats: [
    { t: 12, swing: 1 },
    { t: 17, dmg: 1, power: 0.5, fx: ['hit', -0.22, 1.35], shake: 0.25, stop: 4 },
    { t: 20, say: [['appear', 'att']] },
    { t: 34, power: 0.35, fx: ['chips', 0.1, 1.3], say: [['grab', 'att']], shake: 0.15 },
    { t: 50, swing: 1 },
    { t: 56, dmg: 2, power: 0.7, heavy: true, el: 'dark', echo: true, fx: ['heavy', -0.26, 1.08], shake: 0.4, stop: 6 },
    { t: 72, swing: 1 },
    { t: 77, dmg: 3, power: 0.8, heavy: true, echo: true, fx: ['heavy', -0.2, 1.62], shake: 0.5, zoom: 0.3, stop: 7 },
    { t: 88, say: [['tele', 'att']] },
    { t: 106, say: [['appear', 'att']] },
    { t: 124, dmg: 4, power: 1, heavy: true, el: 'dark', echo: true, gain: true, fx: ['heavy', 0.1, 0.8], shake: 0.7, zoom: 0.4, stop: 9 },
    { t: 131, power: 0.6, fx: ['slam', -0.4, 0.1], say: [['fall', 'def']], shake: 0.5 },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.2], ang: 0, r: 4.4, h: 1.5 }, to: { at: [0.45, 1.15], ang: -0.4, r: 3.2, h: 1.2 } },
    { t: 34, from: { at: [0.45, 1.15], ang: -0.4, r: 3.2, h: 1.2 }, to: { at: [0.75, 1.15], ang: -0.25, r: 2.7, h: 0.95 } },
    { t: 78, from: { at: [0.75, 1.15], ang: -0.25, r: 2.7, h: 0.95 }, to: { at: [0.75, 1.15], ang: 0.2, r: 3.6, h: 0.8 } },
    { t: 100, from: { at: [0.75, 1.15], ang: 0.2, r: 3.6, h: 0.8 }, to: { at: [0.55, 1.5], ang: 0.3, r: 4.1, h: 0.9 } },
    { t: 115, from: { at: [0.55, 1.5], ang: 0.3, r: 4.1, h: 0.9 }, to: { at: [0.25, 0.85], ang: 0.35, r: 3.1, h: 0.8 } },
    { t: 134, from: { at: [0.25, 0.85], ang: 0.35, r: 3.1, h: 0.8 }, to: { at: [0.35, 1.05], ang: 0, r: 4.6, h: 1.6 } },
  ],
};

// Abyss: dropped through the floor, struck from three sides in the fall, buried by the last blow
export const scene = {
  name: { en: 'Abyss', fa: 'مغاک' }, len: 216,
  hits: [[15, 0.7, 5], [88, 0.8, 6], [110, 0.8, 6], [136, 1.2, 9], [146, 1, 6], [200, 0.5, 0]],
  att: [[0, 15, 'sh11_straight', 0, 11, 4], [15, 30, 'sh11_straight', 11, 26, 0], [30, 62, 'sh02_victory', 6, 38, 8], [62, 80, 'sh21_jump_kick', 0, 6, 0], [80, 98, 'sh21_jump_kick', 6, 18, 0],
    [98, 108, 'ar05_hop_spin_kick', 6, 15, 0], [108, 120, 'ar05_hop_spin_kick', 15, 25, 0], [120, 134, 'ar06_descending_blade', 2, 12, 0], [134, 142, 'ar06_descending_blade', 12, 21, 0],
    [142, 160, 'ar06_descending_blade', 21, 48, 0], [160, 216, 'sh02_victory', 0, 44, 10]],
  def: [[0, 14, STAGGER, 0, 10, 4], [14, 44, 'rx02_hit_heavy', 0, 30, 2], [44, 70, 'rx05_launch', 0, 20, 4], [70, 145, TUMBLE, 0, 'loop', 2], [145, 200, LYING, 0, 'loop', 2], [200, 216, TUMBLE, 0, 'loop', 5]],
  move: {
    att: [[0, -0.5, 0, 0], [66, -0.55, 0, 0], [67, -0.75, 1.25, 0], [84, -0.4, 1.2, 0], [96, -0.3, 1.15, 0], [97, 1.55, 1.35, 0], [108, 1.3, 1.25, 0], [119, 1.2, 1.15, 0],
      [120, -0.1, 2.05, 0], [132, 0.0, 1.9, 0], [144, 0.1, 0.4, 0], [152, -0.35, 0, 0], [216, -0.5, 0, 0]],
    def: [[0, 0.5, 0, 0], [44, 0.6, 0, 0], [60, 0.6, -1.9, 0], [61, 0.55, 3.6, 0], [84, 0.5, 1.25, 0], [96, 0.6, 1.25, 0], [108, 0.55, 1.2, 0], [120, 0.45, 1.25, 0], [135, 0.5, 1.15, 0], [145, 0.6, 0, 0],
      [198, 0.6, 0, 0], [216, 0.6, 0.8, 0]],
  },
  hide: { att: [62, 74, 95, 100, 118, 123], def: [57, 66] }, turn: [97, 119],
  shots: [
    { t: 0, cut: true, from: { at: [0, 1.25], ang: 0.6, r: 2.5, h: 1.3 }, to: { at: [0.2, 1.2], ang: 0.3, r: 2.4, h: 1.2 } },
    { t: 32, cut: true, from: { at: [0.3, 0.5], ang: -0.65, r: 2.9, h: 1.9, roll: 0.07 }, to: { at: [0.5, 0.1], ang: -0.45, r: 2.5, h: 1.7, roll: 0.03 } },
    { t: 61, cut: true, from: { at: [0.5, 3.0], ang: 0.1, r: 4.0, h: 1.2 }, to: { at: [0.5, 2.1], ang: 0.0, r: 3.5, h: 1.6 } },
    { t: 97, from: { at: [0.7, 2.2], ang: -0.3, r: 3.2, h: 1.7, roll: -0.06 }, to: { at: [0.6, 2.4], ang: -0.35, r: 3.1, h: 1.5, roll: -0.04 } },
    { t: 124, from: { at: [0.4, 2.5], ang: 0.35, r: 3.5, h: 1.0, roll: 0.05 }, to: { at: [0.4, 0.8], ang: 0.45, r: 3.7, h: 0.8 } },
    { t: 160, cut: true, from: { at: [0.1, 1.0], ang: 0.7, r: 3.1, h: 0.55 }, to: { at: [0.1, 1.2], ang: 0.4, r: 3.6, h: 0.7 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
