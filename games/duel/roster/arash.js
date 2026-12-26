// arash: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, routes, base } from './common.js';
import { PATH } from './path-arash.js';

const { FP, BP, FK, BK } = BTN;
export const remade = true;       // held to tests/roster.test.mjs

// Arash the archer: wins from far, with arrows at three heights. Every arrow is slow to draw, only one volley is in the air at a time,
// and near the rival the bow is only a stick: his blows there are short and light.
export const char = {
  name: 'آرش', nameEn: 'Arash', walkF: 2.4, walkB: 1.9, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'limb', [BP]: 'hook', [FK]: 'shin' },
    6: { [BP]: 'crack', [FK]: 'stepkick', [BK]: 'heel' },
  },
  air: { [FP]: 'apunch', [BP]: 'abow', [FK]: 'akick' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 nock', 'jab cross snare', 'cross crossEnd', 'kick round', 'limb limb2 nock', 'limb limb2 snare', 'crack crackEnd', 'stepkick stepEnd', 'shin nock', 'heel limb2 nock']),
  specials: [sp('DF', FP, 'arrow'), sp('BF', FP, 'swift'), sp('DF', BP, 'skyshot'), sp('DF', FK, 'lowshot'), sp('BF', BP, 'dawn'), sp('DB', FP, 'rain'), sp('DB', BK, 'leapshot'), sp('DB', FK, 'stoop', true)],
  moves: {
    ult: FINISHER,
    // Near: the bow is a staff of 1.4 m, the feet only make room
    jab:       { s: 6,  a: 3, r: 11, dmg: 3.5,   reach: [0.2, 1.05], h: 'high', hs: 14, bs: 8,  push: 0.6 },
    jab2:      { s: 8,  a: 3, r: 14, dmg: 3.5,   reach: [0.2, 1.1],  h: 'mid',  hs: 16, bs: 8,  push: 0.5, k: FP },
    // An arrow at arm's length, the bow lying flat at the hip: the end of his strings
    nock:      { s: 15, a: 3, r: 28, dmg: 6.5, reach: [0.2, 1.9],  h: 'mid',  hs: 0,  bs: 12, push: 1.6, kd: 'knock', fire: true, heavy: true, k: BP },
    // The arrow in the fist, out of the quiver and down
    cross:     { s: 10, a: 3, r: 17, dmg: 6.5, reach: [0.2, 1.2],  h: 'mid',  hs: 18, bs: 9,  push: 0.8 },
    crossEnd:  { s: 12, a: 4, r: 25, dmg: 8.5,   reach: [0.2, 1.4],  h: 'mid',  hs: 0,  bs: 12, push: 1.7, kd: 'knock', fire: true, heavy: true, k: BP },
    snare:     { s: 13, a: 4, r: 28, dmg: 7,   reach: [0.2, 1.35], h: 'low',  hs: 0,  bs: 12, push: 0.2, kd: 'trip', heavy: true, k: BK },
    limb:      { s: 12, a: 3, r: 20, dmg: 4.5,   reach: [0.2, 1.35], h: 'mid',  hs: 17, bs: 9,  push: 0.6 },
    limb2:     { s: 10, a: 3, r: 23, dmg: 4.5,   reach: [0.2, 1.3],  h: 'high', hs: 18, bs: 9,  push: 0.5, k: FP },
    hook:      { s: 13, a: 4, r: 28, dmg: 9, reach: [0.1, 1.2],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', fire: true, heavy: true },
    crack:     { s: 18, a: 4, r: 20, dmg: 9, reach: [0.2, 1.3],  h: 'over', hs: 20, bs: 12, push: 0.8, fire: true, heavy: true },
    crackEnd:  { s: 13, a: 5, r: 28, dmg: 7.5, reach: [0.1, 1.25], h: 'mid',  hs: 0,  bs: 14, push: 0.4, kd: 'launch', fire: true, heavy: true, k: BP },
    kick:      { s: 11, a: 3, r: 18, dmg: 7.5,  reach: [0.25, 1.35], h: 'mid', hs: 19, bs: 11, push: 1.6 },
    round:     { s: 13, a: 4, r: 22, dmg: 9, reach: [0.25, 1.45], h: 'mid', hs: 19, bs: 12, push: 1.7, fire: true, heavy: true },
    cjab:      { s: 6,  a: 3, r: 11, dmg: 3.5,   reach: [0.2, 1.05], h: 'mid',  hs: 14, bs: 7,  push: 0.5, crouch: true },
    lowkick:   { s: 8,  a: 3, r: 13, dmg: 4.5,   reach: [0.25, 1.2], h: 'low',  hs: 15, bs: 8,  push: 0.3, crouch: true },
    upper:     { ...COMMON.upper, s: 11, r: 29, dmg: 11, reach: [0.15, 1.1], fire: true },
    sweep:     { ...COMMON.sweep, s: 13, r: 27, reach: [0.25, 1.45], dmg: 8.5 },
    shin:      { s: 9,  a: 3, r: 16, dmg: 6,   reach: [0.25, 1.25], h: 'low', hs: 16, bs: 9,  push: 0.6 },
    // The sole in the belly while the bow above it is fully drawn
    stepkick:  { s: 13, a: 4, r: 17, dmg: 8.5,   reach: [0.25, 1.35], h: 'mid', hs: 19, bs: 11, push: 1.2, vx: 2.4 },
    stepEnd:   { s: 13, a: 4, r: 28, dmg: 9, reach: [0.25, 1.4],  h: 'mid', hs: 0,  bs: 14, push: 1.8, kd: 'knock', fire: true, heavy: true, k: BK },
    heel:      { s: 14, a: 3, r: 20, dmg: 7.5, reach: [0.25, 1.3],  h: 'high', hs: 20, bs: 11, push: 1.4, heavy: true },
    apunch:    { ...COMMON.apunch, reach: [0.15, 1.05], dmg: 7 },
    abow:      { s: 8,  a: 7, r: 0,  dmg: 8.5,   reach: [0.15, 1.3], h: 'air',  hs: 18, bs: 10, push: 0.9, air: true, fire: true, heavy: true },
    akick:     { ...COMMON.akick, dmg: 9.5 },
    wakeRise:  { ...wakeHigh, dmg: 8.5, fire: true }, wakeLow: { ...wakeLow, dmg: 8.5 },
    dashatk:   { ...COMMON.dashatk, s: 7, r: 20, dmg: 9, reach: [0.2, 1.25] },
    dashkick:  { s: 9,  a: 4, r: 21, dmg: 9.5,   reach: [0.2, 1.35], h: 'mid',  hs: 21, bs: 12, push: 1.3, vx: 3, crouch: true, heavy: true },
    // R2 at the last moment: the arm is caught between string and wood, the string goes back and snaps
    riposte:   { s: 17, a: 3, r: 24, dmg: 10.5,   reach: [0, 1.7],    h: 'mid',  hs: 0,  bs: 12, push: 1.8, kd: 'knock', fire: true, heavy: true, stop: 10 },
    arrow:     { s: 23, a: 1, r: 27, proj: 'arrow' },
    // Runs in with the bow at the trail and swings it up from there
    swift:     { ...base.comet, s: 24, r: 24, dmg: 9.5, reach: [0.2, 1.35], vx: 7.2, vxFrom: 6, fire: true },
    skyshot:   { s: 16, a: 1, r: 30, proj: 'skyarrow' },
    // Slides in on one knee and shoots from there
    lowshot:   { s: 21, a: 1, r: 27, proj: 'lowarrow', crouch: true, vx: 3, vxFrom: 6 },
    // The whole draw: slow enough to walk into, but nothing in the air stops the arrow
    dawn:      { s: 40, a: 1, r: 32, proj: 'dawnarrow', heavy: true },
    // Three arrows go up and come down one after the other, each a step further
    rain:      { s: 24, a: 1, r: 37, proj: 'rainarrow', volley: [14, 21, 28], ahead: [1.5, 2.5, 3.5] },
    leapshot:  { s: 19, a: 1, r: 22, proj: 'leaparrow', vx: -5, vxFrom: 4 },
    stoop:     { s: 9,  a: 1, r: 0,  proj: 'airarrow', volley: [0, 7], air: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  arrow:    { speed: 12, y: 1.42, dmg: 4, hs: 14, bs: 11, push: 0.5, h: 'high', life: 52, stop: 5 },
  lowarrow: { speed: 12, y: 0.3, dmg: 4.5, hs: 18, bs: 11, push: 0.6, h: 'low', life: 52, stop: 5 },
  skyarrow: { speed: 6.5, vy: 9, grav: 5, y: 1.7, dmg: 9, hs: 0, bs: 12, push: 0.8, h: 'mid', kd: 'knock', life: 45, stop: 6 },
  dawnarrow:{ speed: 18, y: 1.12, dmg: 13, hs: 0, bs: 16, push: 1.8, h: 'mid', kd: 'knock', chip: 2, pierce: true, life: 40, stop: 9 },
  rainarrow:{ speed: 0.8, vy: -8, grav: 8, y: 5.6, dmg: 4, hs: 20, bs: 11, push: 0.4, h: 'over', stop: 4 },
  leaparrow:{ speed: 12, y: 1.25, dmg: 6, hs: 18, bs: 10, push: 0.7, h: 'mid', life: 40, stop: 5 },
  airarrow: { speed: 7, vy: -6, grav: 3, y: 1.0, body: true, dmg: 4.5, hs: 19, bs: 12, push: 0.6, h: 'air', stop: 4 },
};

// Arash: the rival becomes the arrow. The bow hooks the neck and he goes round behind them, the grip knocks them flat, the ankles go on the
// string, he draws them back over the floor and lets go: they fly to the end of the arena or to the wall
export const grab = {
  len: 158, release: 112, down: 10, prone: true, about: 28, room: [-1.9, 0.9], path: PATH, grip: [[54, 0, 0], [58, -0.32, 0.44], [62, -0.54, 0.78], [66, -0.74, 1.17], [72, -0.82, 1.52], [112, -0.82, 1.42], [131, 0, 0]],
  beats: [
    { t: 4, swing: 1 },
    { t: 10, dmg: 2, power: 0.45, fx: ['hit', -0.1, 1.45], say: [['grab', 'att']], shake: 0.2, stop: 3 },
    { t: 28, swing: 1 },
    { t: 54, dmg: 2, power: 0.5, gain: true, fx: ['hit', 0, 0.35], shake: 0.25, stop: 4 },
    { t: 78, power: 0.25 },
    { t: 112, dmg: 3, power: 1, heavy: true, el: 'fire', echo: true, swing: 2, fx: ['heavy', 0, 0.9], shake: 0.7, zoom: 0.4, stop: 8 },
    { t: 131, dmg: 4, power: 0.9, heavy: true, el: 'fire', fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.8, stop: 4 },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.3], ang: 0.3, r: 3.6, h: 1.3 }, to: { at: [0.05, 1.2], ang: -0.2, r: 3.0, h: 0.9 } },
    { t: 46, from: { at: [0.05, 1.2], ang: -0.2, r: 3.0, h: 0.9 }, to: { at: [-0.35, 0.9], ang: -0.25, r: 3.5, h: 0.5 } },
    { t: 70, cut: true, from: { at: [-0.2, 1.15], ang: 0.5, r: 3.8, h: 0.9 }, to: { at: [-0.1, 1.15], ang: 0.25, r: 3.3, h: 1.0 } },
    { t: 112, from: { at: [-0.1, 1.15], ang: 0.25, r: 3.3, h: 1.0 }, to: { at: [-2.7, 1.0], ang: 0, r: 6.3, h: 1.2 } },
    { t: 132, from: { at: [-2.7, 1.0], ang: 0, r: 6.3, h: 1.2 }, to: { at: [-2.9, 0.9], ang: 0, r: 6.3, h: 1.2 } },
  ],
};

// Three arrows of the border: he runs in and puts his sole in the belly (12), the rival reels two metres back and cannot find his feet. Meanwhile he hops away,
// takes three arrows out of the quiver at once (46), lays them on the string (62) and draws until they are full of golden light. All three fly together (128),
// burst on the rival (135), and carry him off as far as the arena goes: `move.def` ends far behind the wall, and there the wall stops him.
// The bodies: `border`, `prey` in art/moves11/arash.py. The feet of the rival are planted by the way he reels: `REEL` there holds the same numbers
const reel = [[12, 0.55], [20, 1.15], [32, 1.85], [44, 2.35], [54, 2.55]];
export const scene = {
  name: { en: 'Three arrows of the border', fa: 'سه تیر مرز' }, len: 210, room: [2.0, 2.4],
  hits: [[12, 1, 8, 1.05], [135, 2, 16, 1.2]],
  say: [[4, 'swing', 'att'], [30, 'jump', 'att'], [36, 'land', 'att'], [62, 'ult', 'att'], [128, 'cast', 'att'], [164, 'fall', 'def']],
  att: [[0, 210, 'ar_border', 0, 210, 4]], def: [[0, 210, 'ar_prey', 0, 210, 4]],
  move: {
    att: [[0, -0.62, 0, 0], [12, -0.6, 0, 0], [24, -0.6, 0, 0], [36, -1.3, 0, 0], [210, -1.3, 0, 0]],
    def: [[0, 0.55, 0, 0], ...reel.map(([t, x]) => [t, x, 0, 0, 1]), [135, 2.55, 0, 0], [146, 4.75, 0.5, 0, 1], [154, 6.2, 0.45, 0, 1], [164, 7.7, 0, 0, 1], [182, 8.4, 0, 0], [210, 8.4, 0, 0]],
  },
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [0.0, 1.05], ang: -0.3, r: 3.2, h: 0.7 }, to: { at: [0.1, 1.05], ang: -0.15, r: 3.1, h: 0.7 } },
    { t: 14, from: { at: [0.1, 1.05], ang: -0.15, r: 3.1, h: 0.7 }, to: { at: [0.65, 1.1], ang: 0.05, r: 4.9, h: 1.0 } },
    { t: 46, cut: true, from: { at: [-1.15, 1.4], ang: 0.6, r: 2.7, h: 1.25 }, to: { at: [-1.05, 1.4], ang: 0.35, r: 2.4, h: 1.3 } },
    { t: 84, cut: true, from: { at: [-0.75, 1.4], ang: 1.0, r: 2.2, h: 1.1 }, to: { at: [-0.8, 1.45], ang: 0.8, r: 1.9, h: 1.25 } },
    { t: 110, cut: true, from: { at: [0.6, 1.2], ang: -0.75, r: 5.0, h: 1.4 }, to: { at: [0.7, 1.2], ang: -0.8, r: 4.7, h: 1.35 } },
    { t: 135, from: { at: [0.7, 1.2], ang: -0.8, r: 4.7, h: 1.35 }, to: { at: [1.8, 1.05], ang: -0.72, r: 6.2, h: 1.8 } },
    { t: 178, cut: true, from: { at: [-1.1, 1.3], ang: 0.45, r: 2.9, h: 1.0 }, to: { at: [-1.1, 1.3], ang: 0.3, r: 3.3, h: 1.05 } },
  ],
  blow: { dmg: 30, kd: 'floor', push: 0 },
};
