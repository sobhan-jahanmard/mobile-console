// rostam: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, rise, pillar, routes } from './common.js';

const { FP, BP, FK, BK } = BTN;
export const remade = true;

// Rostam: a head taller than anyone, a wrestler of the zurkhaneh with a mace nobody else can lift. `size` makes his body bigger in the rules as well:
// he reaches further and is easier to hit. Everything he does starts late and comes back later
export const char = {
  name: 'رستم', nameEn: 'Rostam', size: 1.2, walkF: 2.3, walkB: 1.65, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'backhand', [BP]: 'hoist', [FK]: 'shin' },
    6: { [FP]: 'butt', [BP]: 'crusher', [FK]: 'stepkick', [BK]: 'tread' },
  },
  air: { [FP]: 'apunch', [BP]: 'amace', [FK]: 'akick' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 hook', 'jab cross topple', 'cross crossEnd', 'kick round', 'backhand backhand2', 'backhand backhand2 topple', 'crusher crusherEnd', 'stepkick stepEnd', 'shin hook']),
  specials: [sp('DF', FP, 'boulder'), sp('BF', FP, 'lion'), sp('DF', BP, 'skybreak'), sp('DF', FK, 'stamp'), sp('BF', BP, 'circle'), sp('DB', FP, 'roar'), sp('DB', BP, 'quake'), sp('DB', FK, 'mountain', true), sp('DU', 0, 'skyfall')],
  moves: {
    // He calls: the mace goes up, and Rakhsh is there (`scene`). He comes from behind the rival, wherever that one stands; a guard stops him, a jump clears him
    ult: { ...FINISHER, s: 46, a: 6, r: 30, ult: 'call' },
    // An open palm like a door, straight from the hip; then the pommel; then the mace falls off the shoulder
    jab:       { s: 7,  a: 3, r: 14, dmg: 4,   reach: [0.2, 1.12], h: 'high', hs: 14, bs: 8,  push: 0.6 },
    jab2:      { s: 9,  a: 3, r: 16, dmg: 4,   reach: [0.2, 1.12], h: 'mid',  hs: 17, bs: 9,  push: 0.7, k: FP },
    hook:      { s: 16, a: 4, r: 28, dmg: 8.5, reach: [0.2, 1.3], h: 'mid',  hs: 0,  bs: 13, push: 1.6, kd: 'knock', heavy: true, k: BP },
    // Behind the back like a club of the zurkhaneh, out of the hips, and back again
    cross:     { s: 16, a: 4, r: 29, dmg: 8.5, reach: [0.2, 1.2], h: 'mid',  hs: 18, bs: 5,  push: 0.7, heavy: true },
    crossEnd:  { s: 15, a: 4, r: 30, dmg: 8,   reach: [0.2, 1.3],  h: 'mid',  hs: 22, bs: 5,  push: 1.7, heavy: true, k: FP },
    topple:    { s: 16, a: 4, r: 32, dmg: 7.5, reach: [0.2, 1.4], h: 'low',  hs: 0,  bs: 13, push: 0.8, kd: 'trip', heavy: true, k: BK },
    // Fist on the hip and mace on the shoulder: only the leg moves. The whole sole, then a stamp from the height of the knee
    kick:      { s: 12, a: 3, r: 19, dmg: 7.5, reach: [0.25, 1.35], h: 'mid', hs: 17, bs: 11, push: 1.2 },
    round:     { s: 14, a: 4, r: 24, dmg: 9,   reach: [0.3, 1.42], h: 'mid',  hs: 19, bs: 12, push: 1.6, vx: 1.2, heavy: true },
    cjab:      { s: 8,  a: 3, r: 13, dmg: 3.5, reach: [0.2, 1.15], h: 'low',  hs: 14, bs: 7,  push: 0.3, crouch: true },
    upper:     { s: 13, a: 4, r: 31, dmg: 11,  reach: [0.15, 1.25], h: 'mid', hs: 0,  bs: 16, push: 0.4, kd: 'launch', crouch: true, heavy: true },
    lowkick:   { s: 9,  a: 3, r: 14, dmg: 4.5, reach: [0.25, 1.4], h: 'low',  hs: 14, bs: 8,  push: 0.6, crouch: true },
    sweep:     { s: 15, a: 5, r: 29, dmg: 8,   reach: [0.25, 1.5], h: 'low',  hs: 0,  bs: 14, push: 0.6, kd: 'trip', crouch: true, heavy: true },
    backhand:  { s: 13, a: 3, r: 22, dmg: 6,   reach: [0.2, 1.3],  h: 'mid',  hs: 19, bs: 11, push: 0.9, heavy: true },
    backhand2: { s: 13, a: 3, r: 26, dmg: 6.5, reach: [0.2, 1.3],  h: 'high', hs: 21, bs: 12, push: 0.8, heavy: true, k: FP },
    hoist:     { s: 16, a: 5, r: 33, dmg: 9,   reach: [0.1, 1.25], h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', heavy: true },
    shin:      { s: 10, a: 3, r: 17, dmg: 5,   reach: [0.25, 1.3], h: 'low',  hs: 16, bs: 9,  push: 0.4 },
    butt:      { s: 12, a: 3, r: 22, dmg: 8,   reach: [0.1, 1.1],  h: 'high', hs: 22, bs: 11, push: 1.0, heavy: true },
    crusher:   { s: 22, a: 4, r: 24, dmg: 10,  reach: [0.2, 1.4],  h: 'over', hs: 23, bs: 15, push: 0.8, heavy: true },
    crusherEnd:{ s: 15, a: 5, r: 30, dmg: 8,   reach: [0.1, 1.32], h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', heavy: true, k: BP },
    stepkick:  { s: 13, a: 4, r: 18, dmg: 7,   reach: [0.25, 1.45], h: 'mid', hs: 18, bs: 11, push: 1.0, vx: 2.4 },
    stepEnd:   { s: 13, a: 4, r: 25, dmg: 8.5, reach: [0.25, 1.5], h: 'mid',  hs: 0,  bs: 14, push: 1.5, kd: 'knock', heavy: true, k: BK },
    tread:     { s: 14, a: 3, r: 22, dmg: 8.5, reach: [0.25, 1.38], h: 'mid', hs: 17, bs: 11, push: 2.3, heavy: true },
    apunch:    { ...COMMON.apunch, s: 6, dmg: 6.5, reach: [0.15, 1.1] },
    amace:     { s: 10, a: 7, r: 0,  dmg: 9,   reach: [0.15, 1.4], h: 'air',  hs: 19, bs: 11, push: 0.9, air: true, heavy: true },
    akick:     { ...COMMON.akick, s: 8, reach: [0.2, 1.3] },
    wakeRise:  { ...wakeHigh, s: 9, a: 5, r: 26, dmg: 9, reach: [0.1, 1.35], inv: [0, 10] },
    wakeLow:   { ...wakeLow, s: 9, r: 24, dmg: 7, reach: [0.2, 1.55] },
    dashatk:   { ...COMMON.dashatk, s: 9, r: 20, dmg: 9.5, reach: [0.2, 1.45], heavy: true },
    dashkick:  { s: 10, a: 4, r: 21, dmg: 8,   reach: [0.2, 1.45], h: 'mid',  hs: 21, bs: 12, push: 1.3, vx: 3, heavy: true },
    // R2 at the last moment: the blow is caught in his hand, the rival pulled in, forehead against forehead
    riposte:   { s: 17, a: 4, r: 24, dmg: 8,   reach: [0, 1.7], h: 'mid', hs: 0, bs: 12, push: 1.2, kd: 'knock', heavy: true, stop: 12 },
    // Torn out of the floor and hurled with both hands. It breaks what comes against it
    boulder:   { s: 34, a: 3, r: 27, proj: 'boulder', ahead: [0.85], volley: [0], heavy: true },
    // The mace goes into the floor, a crack runs from it and stones stand up along it
    quake:     { ...pillar, s: 29, a: 10, r: 42, dmg: 6.5, bs: 10, chip: 1, reach: [0.1, 3.1], h: 'low', kd: 'trip' },
    // He runs, heavy at first, and falls on the rival with both paws
    lion:      { s: 28, a: 6, r: 32, dmg: 14, reach: [0.2, 1.35], h: 'mid', hs: 0, bs: 14, push: 1.4, kd: 'knock', vx: 7, vxFrom: 8, heavy: true },
    skybreak:  { ...rise, s: 7, a: 9, r: 34, dmg: 11, reach: [0, 1.15], vx: 0.8, vy: 4.6 },
    // One step that shakes the floor all round him
    stamp:     { s: 18, a: 4, r: 28, dmg: 6, reach: [0, 1.5], h: 'low', hs: 0, bs: 13, push: 0.7, kd: 'trip', around: true, heavy: true },
    circle:    { s: 23, a: 8, r: 36, dmg: 10, reach: [0, 1.6], h: 'mid', hs: 0, bs: 14, push: 1.8, kd: 'knock', around: true, chip: 1, heavy: true },
    // The roar: hardly hurts, but it throws the rival back, and nothing that flies gets through it (`ward`)
    roar:      { s: 14, a: 16, r: 26, dmg: 2, reach: [0, 2.2], h: 'mid', hs: 26, bs: 16, push: 2.6, cast: true, ward: 2.4, fy: 1.4 },
    // Up out of the picture, and down with the fist on the rival's head, wherever he is. A ring of light on the floor shows where; after `seek` it stays there
    skyfall:   { s: 58, a: 4, r: 36, dmg: 9, reach: [0, 1.15], h: 'air', hs: 0, bs: 17, push: 0.5, kd: 'trip', chip: 2, fy: 1.62, heavy: true, stop: 11, zoom: 0.7,
      sky: { up: 12, seek: [24, 47], fall: 49, high: 6.4, touch: 0.42, gap: 0.92 } },
    mountain:  { s: 12, a: 26, r: 0, dmg: 10, reach: [0.05, 1.4], h: 'air', hs: 0, bs: 15, push: 0.6, kd: 'knock', air: true, dive: -6.5, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  boulder: { speed: 8.6, y: 1.12, h: 'mid', dmg: 8, hs: 0, bs: 17, push: 1.5, kd: 'knock', chip: 2, life: 72, stop: 9, pierce: true, own: true },
};

// Rostam: both hands under the rival and up over his head at arm's length. Two steps carry him round to the other side; there his feet stand still and only
// the rival spins, over his palms (the spin is in the clip `ro_held`), faster and faster, and away.
// He stands in the middle of the half turn (`share`): the rival goes round him, not he round the rival
export const grab = {
  len: 162, release: 113, land: 134, down: 14, swap: [46, 66], turns: 0, lift: [25, 130], share: [[24, 0.5], [44, 0]], back: [8, 140],
  gap: [[10, 0.92], [24, 0.70], [44, 0.05], [113, 0.12], [134, 2.35], [148, 2.6], [162, 2.62]],
  beats: [
    { t: 10, power: 0.4, fx: ['hit', 0, 1.1], say: [['grab', 'att']], shake: 0.2 },
    { t: 26, swing: 1 },
    { t: 44, dmg: 3, power: 0.6, gain: true, shake: 0.45, stop: 6 },
    { t: 74, swing: 1 }, { t: 88, swing: 2 }, { t: 98, swing: 2 }, { t: 106, swing: 2 },
    { t: 113, power: 0.5, swing: 2, shake: 0.3, stop: 4 },
    { t: 134, dmg: 11, power: 1, heavy: true, echo: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 1, zoom: 0.5, stop: 10 },
    { t: 136, fx: ['dust', 0, 0.05] },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.2], ang: 0.1, r: 4.4, h: 1.5 }, to: { at: [0, 1.25], ang: 0.45, r: 3.7, h: 0.9 } },
    { t: 30, from: { at: [0, 1.3], ang: 0.45, r: 3.7, h: 0.9 }, to: { at: [0, 1.6], ang: 0.25, r: 4.7, h: 0.6 } },
    { t: 56, from: { at: [0, 1.6], ang: 0.25, r: 4.7, h: 0.6 }, to: { at: [-0.1, 1.5], ang: -0.3, r: 5.3, h: 0.7, roll: 0.03 } },
    { t: 108, from: { at: [-0.1, 1.5], ang: -0.3, r: 5.3, h: 0.7, roll: 0.03 }, to: { at: [-1.3, 1.1], ang: -0.2, r: 5.0, h: 1.1 } },
    { t: 138, from: { at: [-1.3, 1.1], ang: -0.2, r: 5.0, h: 1.1 }, to: { at: [-1.25, 1.1], ang: 0, r: 5.2, h: 1.5 } },
  ],
};

// Rakhsh: he stands where he is and calls. The white horse comes at a gallop from behind the rival (games/duel/rakhsh.js) and strikes him down with both forelegs, at
// Rostam's feet. 4 the hooves · 34 he lies · 58 and 92 the mace on his back · 142 on his head, and golden light runs over the whole floor.
// Everything is measured from Rostam. The bodies: `rakhsh`, `prey` in art/moves11/rostam.py; the horse: clip `scene` in art/rakhsh/anim.py
export const scene = {
  name: { en: 'Rakhsh', fa: 'رخش' }, len: 214, from: [2.7, 4, 32],
  hits: [[4, 1.1, 9, 1.35], [58, 1, 9, 0.35], [92, 1.2, 10, 0.35], [142, 1.9, 18, 0.3]],
  say: [[34, 'fall', 'def'], [50, 'swing', 'att'], [84, 'swing', 'att'], [112, 'neigh', 'att'], [135, 'swing', 'att'], [142, 'blaze', 'att']],
  att: [[0, 214, 'ro_rakhsh', 0, 214, 5]], def: [[0, 214, 'ro_prey', 0, 214, 3]],
  move: {
    att: [[0, 0, 0, 0]],
    def: [[0, 2.7, 0, 0], [4, 2.7, 0, 0], [34, 1.9, 0, 0, 1], [214, 1.9, 0, 0]],
  },
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, on: true, from: { at: [0.5, 1.25], ang: -0.35, r: 4.6, h: 0.7 }, to: { at: [0.1, 1.2], ang: -0.2, r: 4.9, h: 0.6, roll: 0.04 } },
    { t: 24, cut: true, from: { at: [2.35, 1.15], ang: 0.1, r: 6.0, h: 1.0 }, to: { at: [2.15, 1.1], ang: 0.2, r: 5.7, h: 0.9 } },
    { t: 72, cut: true, from: { at: [1.2, 1.15], ang: -0.55, r: 4.6, h: 0.6 }, to: { at: [1.3, 1.0], ang: -0.4, r: 4.4, h: 0.6, roll: 0.03 } },
    { t: 104, cut: true, from: { at: [2.2, 1.5], ang: 0.2, r: 6.1, h: 0.5 }, to: { at: [2.15, 1.5], ang: 0.1, r: 6.0, h: 0.45 } },
    { t: 142, from: { at: [2.1, 1.25], ang: 0.1, r: 5.8, h: 0.7 }, to: { at: [2.15, 1.2], ang: 0.05, r: 6.0, h: 1.3 } },
  ],
  blow: { dmg: 30, kd: 'floor', prone: 'towards', push: 0 },
};
