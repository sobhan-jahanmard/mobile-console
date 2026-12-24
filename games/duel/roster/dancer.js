// dancer: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, palm, rise, routes } from './common.js';
import { PATH } from './path-dancer.js';

export const remade = true;

const { FP, BP, FK, BK } = BTN;

// Ember Dancer: always turning. Every blow comes out of a turn, so the turn is also his weakness: he reaches far with the two burning rings,
// hits lightly, and whoever waits for the end of a spin has him from behind. Clips: art/moves11/dancer.py
export const char = {
  name: 'رقصنده‌ی اخگر', nameEn: 'Ember Dancer', walkF: 2.55, walkB: 1.95, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'qlow' },
    4: { [FP]: 'arc', [BP]: 'rising', [FK]: 'flipkick', [BK]: 'sweep' },
    6: { [BP]: 'crown', [FK]: 'stepkick', [BK]: 'shin' },
  },
  air: { [FP]: 'apunch', [BP]: 'astab', [FK]: 'akick', [BK]: 'aspin' },
  wake: { [BP]: 'wakeRing', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick', [BK]: 'dashsweep' },
  routes: routes(['jab cross twirl', 'jab jab2 hook', 'cross crossJab crossEnd', 'cross round twirl', 'kick kick2 lift', 'round twirl', 'arc arcKick arcEnd', 'arc arcKick lift',
    'crown jab jab2', 'stepkick stepEnd', 'shin shinHand lift', 'qlow twirl']),
  specials: [sp('DF', FP, 'disc'), sp('BF', FP, 'orbit'), sp('DB', FP, 'roll'), sp('DF', FK, 'breath'), sp('BF', BP, 'spin'), sp('DF', BK, 'carousel'), sp('DB', BP, 'sunrise'), sp('DB', FK, 'skyfall', true)],
  moves: {
    ult: FINISHER,
    // ---- the four buttons
    jab:      { s: 7,  a: 3, r: 12, dmg: 4,   reach: [0.2, 1.05], h: 'high', hs: 15, bs: 8,  push: 0.6 },                                   // half a turn, the back of the hand over the shoulder
    jab2:     { s: 7,  a: 3, r: 13, dmg: 3,   reach: [0.2, 1.05], h: 'high', hs: 16, bs: 8,  push: 0.6, k: FP },                            // the other half
    hook:     { s: 10, a: 3, r: 21, dmg: 7.5, reach: [0.2, 1.08], h: 'mid',  hs: 22, bs: 12, push: 1.4, heavy: true, fire: true, k: BP },   // both rings close round the head
    cross:    { s: 9,  a: 3, r: 14, dmg: 5,   reach: [0.2, 1.15], h: 'high', hs: 17, bs: 10, push: 0.9 },                                   // the ring pushed with a straight arm
    crossJab: { s: 8,  a: 3, r: 13, dmg: 4,   reach: [0.2, 1.05], h: 'high', hs: 16, bs: 8,  push: 0.6, k: FP },
    crossEnd: { s: 10, a: 3, r: 21, dmg: 7,   reach: [0.2, 1.15], h: 'mid',  hs: 22, bs: 12, push: 1.4, heavy: true, fire: true, k: BP },   // one ring over the other, on one knee
    twirl:    { s: 12, a: 6, r: 28, dmg: 7.5, reach: [0.1, 1.5],  h: 'mid',  hs: 0,  bs: 13, push: 1.5, kd: 'knock', fire: true, heavy: true, around: true, k: BK },
    kick:     { s: 11, a: 3, r: 17, dmg: 7,   reach: [0.25, 1.25], h: 'mid', hs: 18, bs: 11, push: 1.1 },                                   // pirouette, the leg unfolds to the chin
    kick2:    { s: 10, a: 4, r: 18, dmg: 5,   reach: [0.25, 1.3], h: 'mid',  hs: 20, bs: 11, push: 0.8, k: FK },                            // and whips out to the side
    lift:     { s: 12, a: 5, r: 27, dmg: 7,   reach: [0.1, 1.2],  h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', fire: true, heavy: true, k: BP },
    round:    { s: 14, a: 4, r: 22, dmg: 8.5, reach: [0.3, 1.35], h: 'mid',  hs: 21, bs: 12, push: 1.6, vx: 1.2, heavy: true },             // cartwheel, heel first
    // ---- low
    cjab:     { s: 6,  a: 3, r: 11, dmg: 3,   reach: [0.2, 1.05], h: 'mid',  hs: 14, bs: 7,  push: 0.5, crouch: true },
    upper:    { s: 10, a: 4, r: 28, dmg: 10,  reach: [0.15, 1.0], h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', crouch: true, heavy: true, fire: true },
    lowkick:  { s: 8,  a: 3, r: 13, dmg: 4,   reach: [0.25, 1.25], h: 'low', hs: 14, bs: 8,  push: 0.6, crouch: true },                     // the foot drawn in a circle
    qlow:     { s: 8,  a: 3, r: 13, dmg: 4,   reach: [0.25, 1.25], h: 'low', hs: 15, bs: 7,  push: 0.5, crouch: true },                     // turned round on one hand
    sweep:    { s: 12, a: 4, r: 25, dmg: 7,   reach: [0.25, 1.35], h: 'low', hs: 0,  bs: 14, push: 0.6, kd: 'trip', crouch: true, heavy: true },      // spins sitting on one heel
    // ---- with ← and →
    arc:      { s: 10, a: 4, r: 17, dmg: 5.5, reach: [0.2, 1.3],  h: 'mid',  hs: 18, bs: 10, push: 0.7, fire: true },
    arcKick:  { s: 10, a: 4, r: 18, dmg: 6,   reach: [0.25, 1.3], h: 'mid',  hs: 19, bs: 11, push: 1.0, k: BK },
    arcEnd:   { s: 11, a: 4, r: 22, dmg: 7,   reach: [0.25, 1.35], h: 'mid', hs: 0,  bs: 14, push: 1.5, kd: 'knock', heavy: true, k: FK },
    rising:   { s: 11, a: 4, r: 25, dmg: 8,   reach: [0.15, 1.15], h: 'mid', hs: 0,  bs: 16, push: 0.4, kd: 'launch', fire: true, heavy: true },
    flipkick: { s: 18, a: 4, r: 19, dmg: 8,   reach: [0.2, 1.2],  h: 'over', hs: 18, bs: 12, push: 0.9, heavy: true },                      // hands on the floor, the heel falls over his own back
    crown:    { s: 17, a: 4, r: 19, dmg: 8,   reach: [0.2, 1.25], h: 'over', hs: 19, bs: 12, push: 0.8, fire: true, heavy: true },
    stepkick: { s: 13, a: 4, r: 17, dmg: 7,   reach: [0.25, 1.35], h: 'mid', hs: 19, bs: 11, push: 1.0, vx: 2.4 },                          // arabesque
    stepEnd:  { s: 11, a: 4, r: 22, dmg: 8,   reach: [0.25, 1.35], h: 'mid', hs: 0,  bs: 14, push: 1.5, kd: 'knock', heavy: true, k: BK },
    shin:     { s: 10, a: 3, r: 15, dmg: 5,   reach: [0.25, 1.25], h: 'low', hs: 16, bs: 9,  push: 0.6 },
    shinHand: { s: 8,  a: 3, r: 15, dmg: 5,   reach: [0.2, 1.1],  h: 'high', hs: 18, bs: 10, push: 0.8, k: BP },
    // ---- in the air, out of a dash, getting up
    apunch:   { s: 5,  a: 7, r: 0,  dmg: 5.5, reach: [0.15, 1.05], h: 'air', hs: 15, bs: 9,  push: 0.7, air: true },
    astab:    { s: 7,  a: 7, r: 0,  dmg: 7.5, reach: [0.15, 1.2], h: 'air',  hs: 17, bs: 10, push: 0.9, air: true, heavy: true },
    akick:    { s: 7,  a: 9, r: 0,  dmg: 8.5, reach: [0.2, 1.2],  h: 'air',  hs: 17, bs: 10, push: 1.0, air: true },
    aspin:    { s: 8,  a: 10, r: 0, dmg: 7.5, reach: [0.1, 1.2],  h: 'air',  hs: 18, bs: 10, push: 1.0, air: true, heavy: true },
    dashatk:  { s: 7,  a: 5, r: 17, dmg: 8,   reach: [0.2, 1.3],  h: 'mid',  hs: 18, bs: 12, push: 1.5, vx: 2.6, fire: true },             // slides in on both knees
    dashkick: { s: 9,  a: 4, r: 18, dmg: 7.5, reach: [0.2, 1.35], h: 'mid',  hs: 21, bs: 12, push: 1.3, vx: 3, heavy: true },
    dashsweep:{ s: 12, a: 5, r: 24, dmg: 6.5, reach: [0.2, 1.35], h: 'low',  hs: 0,  bs: 14, push: 0.8, kd: 'trip', vx: 2.6, crouch: true, heavy: true, fire: true },
    wakeRing: { ...wakeHigh, dmg: 8, fire: true }, wakeLow: { ...wakeLow, dmg: 6.5 },
    // ---- the guard at the last moment: he turns along the blow, a ring closes round the neck, over the hip
    riposte:  { s: 18, a: 4, r: 24, dmg: 6,   reach: [0, 1.7],    h: 'mid',  hs: 0,  bs: 12, push: 1.2, kd: 'knock', inv: [0, 20], fire: true, heavy: true, stop: 10 },
    // ---- specials. A flat ring of fire, thrown like a discus: all the way across
    disc:     { s: 20, a: 1, r: 20, proj: 'disc' },
    // A ring flies out and comes back, one hit on each way
    orbit:    { ...palm, s: 17, a: 31, r: 24, dmg: 2, hs: 16, push: 0.35, h: 'high', hits: [38], chip: 1, reach: [0, 3.2], returning: true, fire: true },
    // A burning ring rolls along the floor (low)
    roll:     { s: 21, a: 1, r: 30, proj: 'hoop', crouch: true },
    // Fire blown through a ring
    breath:   { ...palm, s: 18, a: 14, r: 32, dmg: 4, hs: 17, push: 0.5, reach: [0.2, 1.75], fire: true, fy: 1.4 },
    // One long leap, then both rings in a tilted wheel
    spin:     { s: 15, a: 8, r: 20, dmg: 9.5, reach: [0.1, 1.35], h: 'mid',  hs: 0,  bs: 13, push: 1.4, kd: 'knock', vx: 6.2, vxFrom: 6, fire: true, heavy: true },
    carousel: { s: 18, a: 22, r: 30, dmg: 5.5, reach: [0, 1.55],  h: 'mid',  hs: 24, bs: 12, push: 0.7, around: true, hits: [34], chip: 1, fire: true, heavy: true },
    sunrise:  { ...rise, dmg: 10, vx: 1.3, vy: 5.8, fire: true },
    skyfall:  { s: 9, a: 28, r: 0, dmg: 8, reach: [0.05, 1.1], h: 'air', hs: 0, bs: 14, push: 0.7, kd: 'knock', air: true, dive: -5, vx: 4.2, vxFrom: 9, fire: true, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  disc:     { speed: 9.2, y: 1.15, dmg: 4.5, hs: 16, bs: 12, push: 0.8, h: 'mid', life: 66, stop: 5, own: true },
  hoop:     { speed: 6.8, y: 0.3, dmg: 6, hs: 0, bs: 14, push: 0.5, h: 'low', kd: 'trip', life: 64, stop: 5, own: true },
};

// The last waltz: he takes the hand and leads. Two turns together, a deep dip with a ring that closes round the partner, and out of the
// last turn the partner flies to the other side
export const grab = {
  len: 160, release: 124, down: 14, path: PATH, light: { edge: 1.5, hall: 0.6 },
  beats: [
    { t: 8, power: 0.3, say: [['grab', 'att']], shake: 0.1 },
    { t: 22, swing: 1 }, { t: 44, swing: 1 },
    { t: 74, dmg: 2, power: 0.5, echo: true, gain: true, fx: ['hit', 0, 0.9], shake: 0.2, stop: 3 },
    { t: 95, dmg: 4, power: 0.8, heavy: true, el: 'fire', echo: true, fx: ['heavy', 0, 0.9], shake: 0.4, zoom: 0.3, stop: 8 },
    { t: 110, swing: 2 },
    { t: 124, dmg: 3, power: 0.8, heavy: true, el: 'fire', echo: true, fx: ['heavy', 0, 1.1], shake: 0.5, stop: 4 },
    { t: 143, dmg: 5, power: 1, heavy: true, el: 'fire', fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.7, stop: 4 },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.15], ang: 0, r: 4.0, h: 1.35 }, to: { at: [0, 1.2], ang: 0.25, r: 2.9, h: 1.15 } },
    { t: 20, from: { at: [0, 1.2], ang: 0.25, r: 2.9, h: 1.15 }, to: { at: [0, 1.15], ang: -0.45, r: 2.9, h: 0.85, roll: 0.03 } },
    { t: 66, from: { at: [0, 1.1], ang: -0.45, r: 2.8, h: 0.9 }, to: { at: [0.1, 0.95], ang: -0.12, r: 2.2, h: 0.75, roll: -0.05 } },
    { t: 104, from: { at: [0.05, 1.05], ang: -0.1, r: 2.6, h: 0.8 }, to: { at: [-0.4, 1.15], ang: 0.1, r: 3.7, h: 0.9 } },
    { t: 127, from: { at: [-0.4, 1.15], ang: 0.1, r: 3.7, h: 0.9 }, to: { at: [-0.5, 1.0], ang: 0, r: 4.3, h: 1.25 } },
  ],
};

// Last dance: chin, cartwheel, both rings up · he runs round the victim in long leaps while the rings beat time · down on them with the sun
export const scene = {
  name: { en: 'Last dance', fa: 'آخرین رقص' }, len: 204,
  hits: [[30, 0.7, 5], [54, 0.9, 6], [80, 1, 8], [102, 0.5, 2], [118, 0.5, 2], [134, 0.5, 2], [160, 1.4, 12]],
  att: [[0, 204, 'da_finale', 0, 204, 5]], def: [[0, 204, 'da_partner', 0, 204, 4]],
  move: PATH.finale,
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [-0.25, 1.3], ang: -0.7, r: 2.7, h: 1.0 }, to: { at: [0.05, 1.35], ang: -0.25, r: 2.8, h: 0.8 } },
    { t: 38, cut: true, from: { at: [0.0, 1.05], ang: 0.5, r: 3.1, h: 0.5, roll: 0.05 }, to: { at: [0.15, 1.1], ang: 0.2, r: 3.0, h: 0.6 } },
    { t: 66, cut: true, from: { at: [0.2, 0.95], ang: -0.35, r: 3.0, h: 0.45 }, to: { at: [0.3, 1.45], ang: -0.1, r: 3.6, h: 0.6, roll: -0.04 } },
    { t: 92, cut: true, from: { at: [0.6, 1.3], ang: 0.35, r: 4.5, h: 1.9 }, to: { at: [0.6, 1.35], ang: -0.25, r: 4.4, h: 1.1 } },
    { t: 140, cut: true, from: { at: [0.3, 1.4], ang: -0.5, r: 3.6, h: 0.5 }, to: { at: [0.45, 1.1], ang: -0.3, r: 3.6, h: 0.6 } },
    { t: 170, cut: true, from: { at: [0.2, 0.9], ang: 0.35, r: 3.4, h: 0.55 }, to: { at: [0.05, 1.05], ang: 0.1, r: 3.0, h: 0.8 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
