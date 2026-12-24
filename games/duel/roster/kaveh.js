// kaveh: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeLow, sp, rise, pillar, routes, base, STAGGER } from './common.js';

const { FP, BP, FK, BK } = BTN;

// Kaveh: the slowest and the heaviest. Every blow costs time, and the hammer costs the most; what lands hurts and pushes far
export const char = {
  name: 'کاوه', nameEn: 'Kaveh', walkF: 2.2, walkB: 1.65, link: [2, 12],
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

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {};

// Kaveh: lifted by one hand, carried round, and struck down like a bar on the anvil
export const grab = {
  len: 96, release: 54, down: 14, swap: [24, 46], gap: [[10, 0.8], [23, 0.7], [47, 0.7], [54, 0.84], [78, 1.4], [96, 1.5]],
  beats: [
    { t: 28, dmg: 4, power: 0.6, el: 'fire', gain: true, fx: ['heavy', 0.1, 1.2], shake: 0.3, stop: 4 },
    { t: 48, swing: 2 },
    { t: 54, dmg: 11, power: 1, heavy: true, el: 'fire', echo: true, fx: ['heavy', -0.25, 0.25], say: [['fall', 'def']], shake: 0.9, zoom: 0.4, stop: 8 },
    { t: 56, fx: ['dust', -0.25, 0.05] },
  ],
};

// Strike while hot: two blows of the iron fist, a third from below, and the hammer comes down
export const scene = {
  name: { en: 'Strike while hot', fa: 'تا تنور داغ است' }, len: 170,
  hits: [[24, 0.7, 5], [56, 0.8, 6], [88, 1, 8], [134, 1.5, 12]],
  att: [[0, 24, 'kv11_iron', 0, 11, 5], [24, 44, 'kv11_iron', 11, 30, 0], [44, 56, 'kv13_fall', 2, 13, 6], [56, 72, 'kv13_fall', 13, 32, 0],
    [72, 88, 'kv14_upper', 0, 12, 6], [88, 106, 'kv14_upper', 12, 32, 0], [106, 134, 'kv30_mallet', 0, 22, 8], [134, 170, 'kv30_mallet', 22, 52, 0]],
  def: [[0, 134, STAGGER, 0, 'loop', 4], [134, 170, 'rx04_hit_overhead', 0, 32, 2]],
  move: { att: [[0, -0.5, 0, 0], [170, -0.42, 0, 0]], def: [[0, 0.5, 0, 0], [88, 0.62, 0, 0], [170, 0.62, 0, 0]] },
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [0, 1.2], ang: 0.7, r: 2.6, h: 0.9 }, to: { at: [0.15, 1.2], ang: 0.35, r: 2.3, h: 1.1 } },
    { t: 52, cut: true, from: { at: [0.2, 1.2], ang: -0.7, r: 2.4, h: 1.3, roll: 0.05 }, to: { at: [0.3, 1.25], ang: -0.4, r: 2.2, h: 1.1 } },
    { t: 104, cut: true, from: { at: [0, 1.5], ang: 0.55, r: 3.2, h: 0.45 }, to: { at: [0.2, 1.25], ang: 0.3, r: 2.8, h: 0.6 } },
    { t: 136, from: { at: [0.3, 0.9], ang: 0.1, r: 3.0, h: 0.9 }, to: { at: [0.2, 1.1], ang: -0.2, r: 3.5, h: 0.8 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
