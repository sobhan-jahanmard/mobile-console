// sohrab: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, rise, routes, base } from './common.js';
import { PATH, ANSWER } from './path-sohrab.js';

const { FP, BP, FK, BK } = BTN;

// Sohrab: Rostam's young son. The spear keeps everybody at the length of its shaft, but every thrust is thin and leaves him open:
// whoever gets past the point has the better of him. `about`: the frame in the air in which he turns to face the rival again
export const remade = true;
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
    ult: FINISHER,
    // The point, short: only the shaft runs through the front hand. And out from under the arm of the rival, from the other side
    jab:       { s: 7,  a: 3, r: 12, dmg: 3,   reach: [0.2, 1.2],  h: 'mid',  hs: 14, bs: 8,  push: 0.6, fire: true },
    jab2:      { s: 8,  a: 3, r: 14, dmg: 3,   reach: [0.2, 1.2],  h: 'mid',  hs: 16, bs: 8,  push: 0.6, k: FP, fire: true },
    // The butt of the shaft, and the long lunge
    butt:      { s: 12, a: 4, r: 24, dmg: 8.5, reach: [0.2, 1.25], h: 'mid',  hs: 0,  bs: 13, push: 1.6, kd: 'knock', heavy: true, k: BP, fire: true },
    cross:     { s: 12, a: 3, r: 20, dmg: 6,   reach: [0.2, 1.5],  h: 'mid',  hs: 18, bs: 9,  push: 0.8, fire: true },
    crossEnd:  { s: 14, a: 4, r: 26, dmg: 7.5, reach: [0.2, 1.55], h: 'mid',  hs: 0,  bs: 12, push: 1.7, kd: 'knock', heavy: true, k: BP, fire: true },
    topple:    { s: 13, a: 4, r: 28, dmg: 6.5, reach: [0.2, 1.5],  h: 'low',  hs: 0,  bs: 12, push: 0.7, kd: 'trip', heavy: true, k: BK, fire: true },
    // The long thrusts: the hand holds the shaft near its end, so the point goes half as far again as it would from the middle
    poke:      { s: 15, a: 3, r: 27, dmg: 3,    reach: [0.25, 2.78], h: 'mid',  hs: 17, bs: 8,  push: 0.6, fire: true },
    poke2:     { s: 11, a: 3, r: 23, dmg: 2, reach: [0.25, 2.2], h: 'high', hs: 18, bs: 8,  push: 0.6, k: FP, fire: true },
    poke3:     { s: 13, a: 4, r: 28, dmg: 4.5, reach: [0.25, 2.2], h: 'mid',  hs: 0,  bs: 11, push: 1.7, kd: 'knock', heavy: true, k: FP, fire: true },
    gaff:      { s: 13, a: 4, r: 28, dmg: 8,   reach: [0.1, 1.3],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', heavy: true, fire: true },
    chop:      { s: 20, a: 4, r: 21, dmg: 8,   reach: [0.2, 1.5],  h: 'over', hs: 21, bs: 13, push: 0.8, heavy: true, fire: true },
    chopEnd:   { s: 13, a: 5, r: 28, dmg: 7,   reach: [0.1, 1.3],  h: 'mid',  hs: 0,  bs: 14, push: 0.4, kd: 'launch', heavy: true, k: BP, fire: true },
    // A rider's legs: the spear stands on the floor and carries him
    kick:      { s: 10, a: 3, r: 17, dmg: 6,   reach: [0.25, 1.3], h: 'mid',  hs: 17, bs: 11, push: 1.3 },
    shin:      { s: 10, a: 3, r: 15, dmg: 5,   reach: [0.25, 1.2], h: 'low',  hs: 16, bs: 9,  push: 0.6 },
    stepkick:  { s: 14, a: 4, r: 18, dmg: 7,   reach: [0.25, 1.3], h: 'mid',  hs: 19, bs: 11, push: 1.0, vx: 1.6 },
    stepEnd:   { s: 15, a: 5, r: 25, dmg: 8,   reach: [0.25, 1.5], h: 'mid',  hs: 0,  bs: 14, push: 1.7, kd: 'knock', heavy: true, k: BK },
    heel:      { s: 14, a: 4, r: 21, dmg: 6.5, reach: [0.25, 1.35], h: 'mid', hs: 18, bs: 11, push: 1.7, heavy: true },
    round:     { s: 14, a: 4, r: 23, dmg: 8,   reach: [0.2, 1.3],  h: 'mid',  hs: 20, bs: 12, push: 1.6, heavy: true, fire: true },
    lowkick:   { s: 8,  a: 3, r: 14, dmg: 4,   reach: [0.25, 1.25], h: 'low', hs: 14, bs: 8,  push: 0.6, crouch: true },
    cjab:      { s: 7,  a: 3, r: 11, dmg: 3,   reach: [0.2, 1.15], h: 'mid',  hs: 13, bs: 7,  push: 0.5, crouch: true, fire: true },
    upper:     { s: 11, a: 4, r: 29, dmg: 10,  reach: [0.15, 1.1], h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', crouch: true, heavy: true, fire: true },
    sweep:     { s: 14, a: 5, r: 27, dmg: 7,   reach: [0.25, 1.55], h: 'low', hs: 0,  bs: 14, push: 0.6, kd: 'trip', crouch: true, heavy: true, fire: true },
    apunch:    { s: 5,  a: 7, r: 0,  dmg: 5.5, reach: [0.15, 0.95], h: 'air', hs: 15, bs: 9,  push: 0.7, air: true, fire: true },
    akick:     { s: 7,  a: 9, r: 0,  dmg: 8,   reach: [0.2, 1.2],  h: 'air',  hs: 17, bs: 10, push: 1.0, air: true },
    alance:    { s: 8,  a: 7, r: 0,  dmg: 7.5, reach: [0.15, 1.45], h: 'air', hs: 18, bs: 10, push: 0.9, air: true, heavy: true, fire: true },
    wakeRise:  { ...wakeHigh, dmg: 8, reach: [0.1, 1.25], fire: true }, wakeLow: { ...wakeLow, dmg: 7 },
    dashatk:   { ...COMMON.dashatk, s: 9, r: 21, dmg: 8, reach: [0.2, 1.55], fire: true },
    dashkick:  { s: 9,  a: 4, r: 20, dmg: 8,   reach: [0.2, 1.35], h: 'mid',  hs: 21, bs: 12, push: 1.3, vx: 3, heavy: true },
    // R2 at the last moment: the turning shaft takes the arm along, and the point is there. It goes on as `grab.after.riposte`: five thrusts and the throw
    riposte:   { s: 13, a: 3,  r: 26, dmg: 4, reach: [0, 2.3],    h: 'mid',  hs: 24, bs: 12, push: 0.8, after: true, heavy: true, stop: 5, inv: [0, 16], fire: true },
    // The spear itself, the whole way across. While it is out his hands are empty, and then it comes home on its ribbon
    javelin:   { s: 19, a: 1, r: 36, proj: 'lance' },
    // He really runs: six strides behind the lance
    gallop:    { ...base.comet, s: 26, r: 26, dmg: 11.5, reach: [0.2, 1.55], vx: 7.4, vxFrom: 6 },
    // A horse that rears: he goes up behind the point
    rearup:    { ...rise, s: 7, r: 32, dmg: 9.5, vx: 1.1, vy: 5.6 },
    hooves:    { s: 17, a: 5, r: 28, dmg: 7, reach: [0, 1.7], h: 'low', hs: 0, bs: 12, push: 0.7, kd: 'trip', around: true, crouch: true, heavy: true, fire: true },
    // The spear turns in front of him so fast that nothing flies through it, from the moment it begins to turn until it stands still again
    wheel:     { s: 15, a: 22, r: 28, dmg: 4, reach: [0, 1.45], h: 'mid', hs: 20, bs: 12, push: 0.7, hits: [27], chip: 1, ward: 1.3, wardAt: [3, 54], heavy: true, fire: true },
    // Over the rival on the shaft; the point comes from behind
    vault:     { s: 43, a: 11, r: 20, dmg: 8, reach: [0, 1.3], h: 'mid', hs: 0, bs: 13, push: 1.1, kd: 'knock', rise: true, up: 9, vy: 8, vx: 4.8, vxFrom: 11, about: 34, around: true, heavy: true, fire: true },
    falcon:    { s: 10, a: 27, r: 0, dmg: 8.5, reach: [0.05, 1.25], h: 'air', hs: 0, bs: 14, push: 0.7, kd: 'knock', air: true, dive: -5.5, vx: 4.6, vxFrom: 10, heavy: true, fire: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  lance: { speed: 12.8, y: 1.32, dmg: 5, hs: 20, bs: 12, push: 1.1, h: 'mid', life: 38, stop: 6, own: true },
};

// Sohrab: the spear goes under the belt and the rival goes up on it like a banner; he gallops a circle and a half with them, plants the butt,
// hangs his whole weight on the shaft, and it flings them back over the way they came
export const grab = {
  len: PATH.len, down: 12, path: PATH,
  beats: [
    { t: 14, dmg: 2, power: 0.45, fx: ['hit', 0, 0.95], say: [['grab', 'att']], shake: 0.25, stop: 4 },
    { t: 27, swing: 2 },
    { t: 113, power: 0.35, shake: 0.35, stop: 3 },
    { t: 131, swing: 2, shake: 0.3, stop: 4 },
    { t: 153, dmg: 11, power: 1, heavy: true, echo: true, gain: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.9, zoom: 0.4, stop: 10 },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.15], ang: 0, r: 4.2, h: 1.4 }, to: { at: [0.05, 1.3], ang: 0.4, r: 3.8, h: 0.7 } },
    { t: 20, from: { at: [0.05, 1.3], ang: 0.4, r: 3.8, h: 0.7 }, to: { at: [0.1, 1.75], ang: 0.25, r: 5.0, h: 0.6 } },
    { t: 34, from: { at: [0.1, 1.75], ang: 0.25, r: 5.0, h: 0.6 }, to: { at: [0.1, 1.6], ang: 0.05, r: 5.2, h: 0.6 } },
    { t: 66, from: { at: [0.1, 1.6], ang: 0.05, r: 5.2, h: 0.6 }, to: { at: [0.3, 1.6], ang: -0.35, r: 4.8, h: 0.9 } },
    { t: 110, from: { at: [0.3, 1.6], ang: -0.35, r: 4.8, h: 0.9 }, to: { at: [0.1, 1.6], ang: -0.15, r: 4.4, h: 0.6 } },
    { t: 131, from: { at: [0.1, 1.6], ang: -0.15, r: 4.4, h: 0.6 }, to: { at: [-0.5, 1.0], ang: 0, r: 4.8, h: 1.2 } },
  ],
  // R2 at the last moment: thigh, shoulder, ribs, out of a turn the other shoulder, and the fifth goes into the belly and stays there.
  // He lifts them off the floor on the spear and throws them over his head to the other side
  after: {
    riposte: {
      len: ANSWER.len, down: 14, path: ANSWER, clips: { throwing: 'so_answer', thrown: 'so_skewered' },
      beats: [
        { t: 1, dmg: 1.5, power: 0.5, blade: true, echo: true, fx: ['hit', -0.15, 0.75], say: [['grab', 'att']], shake: 0.15, stop: 4 },
        { t: 9, swing: 1 }, { t: 14, dmg: 1.5, power: 0.55, blade: true, echo: true, fx: ['hit', -0.1, 1.38], shake: 0.15, stop: 4 },
        { t: 22, swing: 1 }, { t: 27, dmg: 1.5, power: 0.55, blade: true, echo: true, fx: ['hit', -0.12, 1.1], shake: 0.18, stop: 4 },
        { t: 38, swing: 2 }, { t: 45, dmg: 1.5, power: 0.7, blade: true, heavy: true, echo: true, fx: ['hit', -0.22, 1.32], shake: 0.25, stop: 5 },
        { t: 58, swing: 2 }, { t: 64, dmg: 2.5, power: 1, heavy: true, blade: true, echo: true, gain: true, fx: ['heavy', -0.15, 1.0], shake: 0.5, zoom: 0.4, stop: 12 },
        { t: 92, swing: 2 },
        { t: 124, dmg: 2.5, power: 1, heavy: true, echo: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.7, zoom: 0.3, stop: 8 },
      ],
      shots: [
        { t: 0, from: { at: [0, 1.1], ang: 0.2, r: 4.3, h: 1.1 }, to: { at: [0.1, 1.1], ang: 0.42, r: 3.7, h: 0.8 } },
        { t: 32, from: { at: [0.1, 1.1], ang: 0.42, r: 3.7, h: 0.8 }, to: { at: [0.2, 1.05], ang: 0.2, r: 3.5, h: 0.7 } },
        { t: 64, from: { at: [0.2, 1.05], ang: 0.2, r: 3.3, h: 0.7 }, to: { at: [0.0, 1.75], ang: 0.0, r: 5.1, h: 0.5 } },
        { t: 92, from: { at: [0.0, 1.75], ang: 0.0, r: 5.1, h: 0.5 }, to: { at: [-1.1, 1.0], ang: -0.12, r: 4.9, h: 0.9 } },
      ],
    },
  },
};

// Son of the storm: the lance carries the rival off at a run, off the point, the butt out of a turn, the foot and the shaft throw them up,
// the horse rears under them, and he goes up after them on his spear and rides it down
export const scene = {
  name: { en: 'Son of the storm', fa: 'پسر توفان' }, len: 212,
  hits: [[8, 0.9, 6], [44, 0.9, 7], [64, 0.8, 6], [84, 0.8, 6], [106, 1.1, 9], [162, 1.6, 14]],
  att: [[0, 212, 'so_storm', 0, 212, 5]], def: [[0, 212, 'so_prey', 0, 212, 4]],
  move: {
    att: [[0, -0.55, 0, 0], [8, -0.42, 0, 0], [38, 0.53, 0, 0], [44, 0.56, 0, 0], [52, 0.58, 0, 0], [64, 0.72, 0, 0], [84, 0.72, 0, 0], [98, 0.62, 0, 0], [119, 0.6, 0, 0], [127, 0.64, 0.5, 0], [140, 0.8, 2.3, 0], [150, 0.86, 2.75, 0], [157, 0.84, 1.7, 0], [162, 0.82, 0, 0], [179, 0.82, 0, 0], [195, 0.46, 0, 0], [212, 0.46, 0, 0]],
    def: [[0, 0.5, 0, 0], [8, 0.68, 0, 0], [38, 1.63, 0, 0], [44, 1.7, 0, 0], [54, 1.76, 0, 0], [64, 1.74, 0, 0], [76, 1.78, 0, 0], [84, 1.74, 0, 0], [94, 1.6, 0.65, 0], [106, 1.45, 0.45, 0], [120, 1.38, 1.6, 0], [136, 1.32, 2.05, 0], [150, 1.28, 1.75, 0], [162, 1.24, 0, 0], [212, 1.24, 0, 0]],
  },
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [-0.1, 1.15], ang: 0.7, r: 3.2, h: 0.8 }, to: { at: [1.1, 1.1], ang: 0.35, r: 3.0, h: 0.6 } },
    { t: 48, cut: true, from: { at: [1.1, 1.2], ang: -0.6, r: 3.0, h: 0.95, roll: 0.05 }, to: { at: [1.2, 1.2], ang: -0.35, r: 3.1, h: 0.8 } },
    { t: 76, cut: true, from: { at: [1.2, 1.15], ang: 0.45, r: 3.2, h: 0.5 }, to: { at: [1.1, 1.6], ang: 0.25, r: 3.7, h: 0.45, roll: -0.04 } },
    { t: 116, cut: true, from: { at: [1.0, 1.7], ang: -0.35, r: 4.3, h: 0.4, roll: 0.05 }, to: { at: [1.0, 3.0], ang: -0.2, r: 4.4, h: 0.5 } },
    { t: 148, cut: true, from: { at: [1.05, 2.4], ang: 0.5, r: 4.4, h: 0.6 }, to: { at: [1.0, 0.9], ang: 0.4, r: 3.5, h: 0.6 } },
    { t: 164, from: { at: [1.0, 0.9], ang: 0.4, r: 3.5, h: 0.6 }, to: { at: [0.95, 1.1], ang: 0.15, r: 3.9, h: 0.7 } },
  ],
  blow: { dmg: 30, kd: 'floor', push: 0 },      // he lies where the spear has nailed him down
};
