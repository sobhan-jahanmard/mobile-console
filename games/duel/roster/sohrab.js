// sohrab: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, palm, rise, routes, base } from './common.js';

const { FP, BP, FK, BK } = BTN;

// Sohrab: Rostam's young son. The spear keeps everybody at the length of its shaft, but every thrust is thin and leaves him open:
// whoever gets past the point has the better of him. `about`: the frame in the air in which he turns to face the rival again
export const char = {
  name: 'سهراب', nameEn: 'Sohrab', walkF: 2.4, walkB: 1.8, link: [2, 12],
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

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {};

// Sohrab: the shaft goes behind the knee, half a turn with the rival on one leg, down flat, and the spear pins them to the floor
export const grab = {
  len: 114, release: 56, pin: 84, down: 14, swap: [20, 47], gap: [[10, 0.88], [24, 0.8], [47, 0.8], [56, 0.98], [84, 1.05], [114, 1.3]],
  beats: [
    { t: 10, power: 0.4, fx: ['hit', 0, 0.5], say: [['grab', 'att']], shake: 0.2 },
    { t: 24, swing: 1 },
    { t: 56, dmg: 5, power: 0.8, heavy: true, echo: true, gain: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.6, stop: 6 },
    { t: 80, swing: 2 },
    { t: 84, dmg: 9, power: 1, heavy: true, echo: true, fx: ['heavy', 0.2, 0.35], shake: 0.9, zoom: 0.5, stop: 10 },
    { t: 86, fx: ['dust', 0.2, 0.05] },
  ],
};

// Son of the storm: three thrusts and a lunge, up into the sky on the wind, and the spear after them. He has turned his back when it comes down
export const scene = {
  name: { en: 'Son of the storm', fa: 'پسر توفان' }, len: 208,
  hits: [[24, 0.5, 4], [42, 0.6, 4], [60, 0.7, 5], [82, 0.9, 7], [108, 1.1, 9], [166, 1.6, 14]],
  att: [[0, 208, 'so_storm', 0, 208, 5]], def: [[0, 208, 'so_prey', 0, 208, 4]],
  move: {
    att: [[0, -0.75, 0, 0], [24, -0.72, 0, 0], [35, -0.98, 0, 0], [42, -0.95, 0, 0], [60, -0.92, 0, 0], [74, -1.1, 0, 0], [82, -1.0, 0, 0], [98, -0.62, 0, 0], [108, -0.5, 0, 0], [130, -0.75, 0, 0], [208, -0.75, 0, 0]],
    def: [[0, 0.6, 0, 0], [24, 0.6, 0, 0], [60, 0.68, 0, 0], [82, 0.7, 0, 0], [98, 0.62, 0, 0], [108, 0.62, 0, 0], [128, 0.8, 1.75, 0], [156, 0.85, 1.85, 0], [166, 0.85, 0, 0], [208, 0.85, 0, 0]],
  },
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [-0.1, 1.25], ang: 0.7, r: 3.0, h: 1.2 }, to: { at: [0.0, 1.25], ang: 0.4, r: 2.8, h: 1.2 } },
    { t: 38, cut: true, from: { at: [0.0, 1.25], ang: -0.6, r: 3.0, h: 0.9, roll: 0.05 }, to: { at: [0.05, 1.2], ang: -0.35, r: 3.0, h: 0.8 } },
    { t: 74, cut: true, from: { at: [0.0, 1.15], ang: 0.45, r: 3.2, h: 0.55 }, to: { at: [0.1, 1.5], ang: 0.25, r: 3.6, h: 0.5, roll: -0.04 } },
    { t: 112, cut: true, from: { at: [0.1, 1.9], ang: -0.3, r: 4.2, h: 0.4, roll: 0.05 }, to: { at: [0.1, 2.4], ang: -0.15, r: 4.4, h: 0.4 } },
    { t: 148, cut: true, from: { at: [-0.2, 1.55], ang: 0.55, r: 4.0, h: 0.8 }, to: { at: [-0.05, 1.45], ang: 0.4, r: 3.8, h: 0.8 } },
    { t: 166, from: { at: [-0.05, 1.1], ang: 0.4, r: 3.7, h: 0.6 }, to: { at: [0.0, 1.2], ang: 0.1, r: 4.2, h: 0.9 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
