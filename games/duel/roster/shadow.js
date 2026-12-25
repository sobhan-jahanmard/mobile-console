// shadow: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, STREET, STRIKES, wakeHigh, wakeLow, sp, pull, rise, pillar, routes, STAGGER, TUMBLE, LYING } from './common.js';
import { PATH } from './path-shadow.js';

const { FP, BP, FK, BK } = BTN;


export const char = {
  ...STREET, name: 'حشاشین شبح', nameEn: 'Ghost Hashashin',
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
    // His ghosts need these frames to run up to him and past him: from close by too they are seen to run before they strike. The short recovery makes up for it
    tackle:   { s: 16, a: 1, r: 14, proj: 'clone' },
    shslide:  { s: 16, a: 1, r: 12, proj: 'cloneLow' },
    toss:     { s: 15, a: 1, r: 24, proj: 'sickle' },
    // سیخ سیاه: از کف دست درمیاد، فرو می‌ره و حریف رو می‌کشه طرفش
    tether:   { ...pull, s: 16, reach: [.2, 4.2], pull: 0, haul: 1.6, hs: 0, kd: 'launch', dmg: 4 },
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
  clone:    { speed: 7.5, y: 1.0, dmg: 6, hs: 0, bs: 14, push: 1.4, h: 'mid', kd: 'knock', life: 42, clone: true, after: 26, stop: 6, own: true },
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

// Abyss: a palm, the pit, and a ghost pulls the victim in. High above the two of them take him between them, he and one ghost: feet from both sides, sickles from both
// sides, then down on him together to the floor. There he stays; the ghost comes apart
export const scene = {
  name: { en: 'Abyss', fa: 'مغاک' }, len: 182,
  hits: [[12, 0.7, 5], [80, 0.9, 7, 1.0], [100, 0.9, 7, 1.0], [118, 0.9, 6, 0.4], [128, 1.4, 10, 0.2]],
  att: [[0, 182, 'sd_abyss', 0, 182, 5]],
  def: [[0, 136, 'sd_abyssPrey', 0, 136, 4], [136, 182, LYING, 0, 'loop', 6]],
  move: {
    att: [[0, -0.5, 0, 0], [54, -0.5, 0, 0], [55, -1.9, 1.75, 0], [66, -1.9, 1.75, 0], [80, -0.36, 1.35, 0], [88, -0.42, 1.4, 0], [89, 2.2, 1.6, 0], [94, 2.2, 1.6, 0], [100, 1.32, 1.35, 0], [106, 1.2, 1.35, 0],
      [107, 0.12, 2.7, 0], [111, 0.12, 2.6, 0], [118, 0.12, 1.42, 0], [128, 0.12, 0.2, 0], [134, 0.12, 0.2, 0], [144, -0.42, 0, 0], [182, -0.42, 0, 0]],
    def: [[0, 0.5, 0, 0], [12, 0.5, 0, 0], [18, 0.62, 0, 0], [44, 0.62, 0, 0], [57, 0.62, -1.95, 0], [58, 0.55, 3.7, 0], [80, 0.55, 1.35, 0], [100, 0.55, 1.35, 0], [112, 0.55, 1.45, 0], [118, 0.55, 1.2, 0], [128, 0.55, 0, 0], [182, 0.55, 0, 0]],
  },
  hide: { att: [53, 67, 88, 94, 106, 111], def: [56, 60] }, turn: [89, 107],
  twin: [66, 172], poof: 146,          // his ghost: from which frame to which, and from when it comes apart (shadow.js)
  shots: [
    { t: 0, cut: true, from: { at: [0, 1.25], ang: 0.55, r: 2.7, h: 1.3 }, to: { at: [0.15, 1.1], ang: 0.35, r: 2.8, h: 1.2 } },
    { t: 27, cut: true, from: { at: [0.35, 0.9], ang: -0.55, r: 3.5, h: 1.7, roll: 0.05 }, to: { at: [0.5, 0.55], ang: -0.4, r: 2.9, h: 1.6, roll: 0.03 } },
    { t: 58, cut: true, from: { at: [0.55, 3.3], ang: 0.05, r: 4.6, h: 1.6 }, to: { at: [0.55, 2.35], ang: 0.0, r: 4.1, h: 1.9 } },
    { t: 89, from: { at: [0.55, 2.35], ang: 0.0, r: 4.1, h: 1.9 }, to: { at: [0.55, 2.45], ang: -0.3, r: 4.0, h: 1.7, roll: -0.04 } },
    { t: 110, from: { at: [0.55, 2.45], ang: -0.3, r: 4.0, h: 1.7, roll: -0.04 }, to: { at: [0.5, 0.75], ang: -0.15, r: 3.9, h: 0.9 } },
    { t: 136, cut: true, from: { at: [0.35, 0.85], ang: 0.45, r: 3.7, h: 0.6 }, to: { at: [0.3, 1.05], ang: 0.25, r: 4.1, h: 0.9 } },
  ],
  blow: { dmg: 30, kd: 'floor', push: 0 },
};
