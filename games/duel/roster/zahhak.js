// zahhak: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, palm, rise, pillar, routes, base } from './common.js';
import { PATH } from './path-zahhak.js';

const { FP, BP, FK, BK } = BTN;
export const remade = true;       // held to tests/roster.test.mjs

// Zahhak: the serpent king stands still and lets his two serpents work. They bite further than any fist, but every order takes its time
// and so does the way back: whoever gets past the heads and stays close has the better of him.
// still: he does not give way for the serpent that goes out over his shoulder (rig.js)
const snake = { fire: true, still: true };
export const char = {
  name: 'ضحاک', nameEn: 'Zahhak', walkF: 2.2, walkB: 1.7, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'fang', [BP]: 'rearing', [FK]: 'shin' },
    6: { [BP]: 'verdict', [FK]: 'stepkick', [BK]: 'trample' },
  },
  air: { [FP]: 'apunch', [BP]: 'abite', [FK]: 'akick' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 hook', 'jab cross bothfangs', 'cross crossEnd', 'kick round', 'fang fang2', 'fang fang2 bothfangs', 'verdict verdictEnd', 'stepkick stepEnd', 'shin crossEnd']),
  specials: [sp('DF', FP, 'loose'), sp('DB', FP, 'strike'), sp('BF', FP, 'charge'), sp('DF', BP, 'fountain'), sp('DF', FK, 'crawl'), sp('BF', BP, 'crescent'), sp('DB', BP, 'wrath'), sp('DB', FK, 'plunge', true)],
  moves: {
    ult: FINISHER,
    // Two fingers lift, and the left serpent bites; the other hand, and the right one does
    jab:       { s: 7,  a: 3, r: 13, dmg: 3.5, reach: [0.2, 1.1],  h: 'high', hs: 14, bs: 8,  push: 0.6, ...snake },
    jab2:      { s: 8,  a: 3, r: 15, dmg: 3,   reach: [0.2, 1.15], h: 'high', hs: 16, bs: 8,  push: 0.6, ...snake, k: FP },
    hook:      { s: 11, a: 4, r: 23, dmg: 7, reach: [0.2, 1.3],  h: 'mid',  hs: 21, bs: 12, push: 1.5, ...snake, heavy: true, k: BP },
    // The back of the hand, slow and full of contempt
    cross:     { s: 12, a: 3, r: 18, dmg: 7,   reach: [0.2, 1.1],  h: 'mid',  hs: 19, bs: 11, push: 0.9 },
    crossEnd:  { s: 12, a: 4, r: 24, dmg: 7.5,   reach: [0.2, 1.25], h: 'mid',  hs: 0,  bs: 14, push: 1.7, kd: 'knock', fire: true, heavy: true, k: FP },
    kick:      { s: 11, a: 4, r: 18, dmg: 7, reach: [0.25, 1.3], h: 'mid',  hs: 19, bs: 11, push: 1.5 },
    // He turns his back: nobody sees them come over his shoulders
    round:     { s: 14, a: 4, r: 24, dmg: 8, reach: [0.2, 1.5],  h: 'mid',  hs: 20, bs: 12, push: 1.7, ...snake, heavy: true },
    cjab:      { s: 6,  a: 3, r: 12, dmg: 3,   reach: [0.2, 1.05], h: 'mid',  hs: 14, bs: 7,  push: 0.5, ...snake, crouch: true },
    upper:     { s: 11, a: 5, r: 29, dmg: 9.5,  reach: [0.1, 1.1],  h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', ...snake, heavy: true },
    lowkick:   { s: 9,  a: 3, r: 14, dmg: 4.5,   reach: [0.25, 1.4], h: 'low',  hs: 15, bs: 8,  push: 0.4, ...snake, crouch: true },
    // Reins round the ankles
    sweep:     { s: 14, a: 5, r: 27, dmg: 6.5,   reach: [0.25, 1.5], h: 'low',  hs: 0,  bs: 13, push: 0.3, kd: 'trip', ...snake, crouch: true, heavy: true },
    shin:      { s: 10, a: 4, r: 16, dmg: 4.5,   reach: [0.25, 1.2], h: 'low',  hs: 17, bs: 9,  push: 0.4 },
    verdict:   { s: 20, a: 4, r: 21, dmg: 8.5,   reach: [0.2, 1.3],  h: 'over', hs: 21, bs: 14, push: 0.8, fire: true, heavy: true },
    verdictEnd:{ s: 13, a: 5, r: 27, dmg: 7, reach: [0.1, 1.3],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', ...snake, heavy: true, k: BP },
    stepkick:  { s: 12, a: 4, r: 17, dmg: 6, reach: [0.25, 1.35], h: 'mid', hs: 19, bs: 11, push: 1.0, vx: 2.2 },
    stepEnd:   { s: 13, a: 4, r: 27, dmg: 7.5,   reach: [0.2, 1.6],  h: 'mid',  hs: 0,  bs: 12, push: 1.8, kd: 'knock', ...snake, heavy: true, k: BK },
    // Seated in the air on his own serpents
    trample:   { s: 15, a: 4, r: 24, dmg: 7.5,   reach: [0.25, 1.4], h: 'mid',  hs: 20, bs: 12, push: 2.1, fire: true, heavy: true },
    // The serpents alone: further than any fist
    fang:      { s: 18, a: 4, r: 29, dmg: 2.5,   reach: [0.25, 1.6], h: 'mid',  hs: 14, bs: 7,  push: 0.6, ...snake },
    fang2:     { s: 12, a: 4, r: 27, dmg: 3.5, reach: [0.25, 1.75], h: 'mid', hs: 20, bs: 6,  push: 0.7, ...snake, k: FP },
    bothfangs: { s: 13, a: 5, r: 34, dmg: 4.5, reach: [0.2, 1.8],  h: 'mid',  hs: 0,  bs: 5,  push: 1.7, kd: 'knock', ...snake, heavy: true, k: BK },
    rearing:   { s: 14, a: 5, r: 28, dmg: 7.5,   reach: [0.1, 1.35], h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', ...snake, heavy: true },
    apunch:    { ...COMMON.apunch, reach: [0.15, 1.0], dmg: 5.5 },
    abite:     { s: 8,  a: 7, r: 0,  dmg: 7, reach: [0.15, 1.45], h: 'air', hs: 18, bs: 10, push: 0.9, air: true, fire: true, heavy: true },
    akick:     { ...COMMON.akick, dmg: 7.5 },
    wakeRise:  { ...wakeHigh, dmg: 7.5, ...snake }, wakeLow: { ...wakeLow, dmg: 6.5, ...snake },
    dashatk:   { ...COMMON.dashatk, s: 7, r: 20, dmg: 7.5, reach: [0.2, 1.5], ...snake, heavy: true },
    dashkick:  { s: 9,  a: 4, r: 21, dmg: 7.5,   reach: [0.2, 1.35], h: 'mid',  hs: 21, bs: 12, push: 1.4, vx: 3, heavy: true },
    // R2 at the last moment: he bends down to him, hands behind his back; one serpent holds the wrist, the other strikes the face
    riposte:   { s: 15, a: 5, r: 24, dmg: 7.5,   reach: [0, 1.7],    h: 'mid',  hs: 0,  bs: 12, push: 1.6, kd: 'knock', ...snake, heavy: true, stop: 11, inv: [0, 15] },
    // The third serpent: drawn out of his shoulder like a falcon from its hood, and sent off
    loose:     { s: 19, a: 1, r: 27, proj: 'naja' },
    // One serpent flies out to the length of a spear. While it is out, the king stands open
    strike:    { ...palm, s: 22, a: 9, r: 36, dmg: 4, hs: 20, bs: 11, push: 0.5, chip: 1, reach: [0.3, 3], fy: 1.35, ...snake },
    charge:    { ...base.comet, s: 24, r: 28, dmg: 8, reach: [0.2, 1.4], vx: 7.2, vxFrom: 7 },
    // Two pillars of the red light out of the floor under the rival
    fountain:  { ...pillar, s: 24, a: 9, r: 34, dmg: 7.5, bs: 12, chip: 1, reach: [0.2, 5.4], fire: true },
    // The light runs out of his sleeve along the floor
    crawl:     { ...pillar, s: 26, a: 12, r: 36, dmg: 5.5, bs: 10, chip: 1, reach: [0.2, 3.1], h: 'low', kd: 'trip', crouch: true, fire: true },
    // Both serpents draw the circle, on every side of him
    crescent:  { s: 17, a: 8, r: 30, dmg: 9.5, reach: [0, 1.75], h: 'mid', hs: 0, bs: 13, push: 1.5, kd: 'knock', around: true, chip: 1, ...snake, heavy: true },
    wrath:     { ...rise, dmg: 8, vx: 0.9, reach: [0, 1.15], fire: true },
    plunge:    { s: 10, a: 27, r: 0, dmg: 8, reach: [0.05, 1.2], h: 'air', hs: 0, bs: 14, push: 0.7, kd: 'knock', air: true, dive: -5.5, vx: 3.4, vxFrom: 10, fire: true, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  naja: { speed: 9.5, y: 1.22, dmg: 3.5, hs: 20, bs: 12, push: 0.9, h: 'mid', life: 66, stop: 6, own: true },
};

// Zahhak: he never touches them. The serpents take arms and legs and lift; he walks underneath and looks up; they strike the rival
// on the floor in front of him, over his head on the floor behind him, and spit him out
export const grab = {
  len: PATH.len, down: 8, path: PATH, room: [1.5, 1.1], light: { edge: 1.4, hall: 0.7 },
  beats: [
    { t: 10, dmg: 2, power: 0.45, fx: ['hit', 0, 1.2], say: [['grab', 'att']], shake: 0.2, stop: 4 },
    { t: 50, power: 0.25, el: 'fire', shake: 0.1 },
    { t: 84, swing: 2 },
    { t: 90, dmg: 4.5, power: 0.95, heavy: true, el: 'fire', echo: true, gain: true, fx: ['slam', 0, 0.1], shake: 0.8, zoom: 0.35, stop: 9 },
    { t: 105, swing: 2 },
    { t: 118, dmg: 4.5, power: 1, heavy: true, el: 'fire', echo: true, fx: ['slam', 0, 0.1], shake: 0.9, zoom: 0.4, stop: 10 },
    { t: 138, swing: 1 },
    { t: 154, dmg: 3, power: 0.7, echo: true, fx: ['dust', 0, 0.05], say: [['fall', 'def']], shake: 0.5, stop: 4 },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.2], ang: 0, r: 4.4, h: 1.5 }, to: { at: [0.1, 1.5], ang: 0.45, r: 3.9, h: 0.95 } },
    { t: 40, from: { at: [0.1, 1.5], ang: 0.45, r: 3.9, h: 0.95 }, to: { at: [0.05, 1.7], ang: 0.25, r: 4.7, h: 0.6 } },
    { t: 80, from: { at: [0.05, 1.7], ang: 0.25, r: 4.7, h: 0.6 }, to: { at: [0.4, 0.95], ang: 0.15, r: 4.1, h: 0.75 } },
    { t: 92, from: { at: [0.4, 0.95], ang: 0.15, r: 4.1, h: 0.75 }, to: { at: [-0.35, 1.2], ang: -0.2, r: 4.4, h: 0.65 } },
    { t: 126, from: { at: [-0.35, 1.2], ang: -0.2, r: 4.4, h: 0.65 }, to: { at: [-1.0, 1.1], ang: 0, r: 4.8, h: 1.6 } },
  ],
};

// The serpents' feast: one gesture and he kneels. The king turns his back on him, goes to a throne of light and sits down to watch
export const scene = {
  name: { en: "The serpents' feast", fa: 'ضیافت مارها' }, len: 204,
  hits: [[30, 0.9, 7], [60, 0.7, 5], [74, 0.8, 6], [118, 0.5, 3], [140, 0.9, 7], [160, 1.5, 13]],
  att: [[0, 204, 'za_feast', 0, 204, 5]], def: [[0, 204, 'za_prey', 0, 204, 4]],
  move: {
    att: [[0, -0.6, 0, 0], [40, -0.6, 0, 0], [78, -1.32, 0, 0], [204, -1.32, 0, 0]],
    def: [[0, 0.5, 0, 0], [30, 0.5, 0, 0], [42, 0.58, 0, 0], [110, 0.58, 0, 0], [128, 0.5, 0, 0], [204, 0.5, 0, 0]],
  },
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [-0.15, 1.3], ang: 0.7, r: 2.8, h: 1.2 }, to: { at: [-0.05, 1.05], ang: 0.45, r: 2.7, h: 0.8 } },
    { t: 46, cut: true, from: { at: [-0.75, 1.3], ang: -0.75, r: 2.7, h: 1.25, roll: 0.03 }, to: { at: [-0.75, 1.15], ang: -0.45, r: 3.2, h: 0.95 } },
    { t: 86, cut: true, from: { at: [-1.35, 1.15], ang: 0.75, r: 2.7, h: 0.7 }, to: { at: [-1.2, 1.1], ang: 0.5, r: 2.5, h: 0.75 } },
    { t: 114, cut: true, from: { at: [-0.4, 1.15], ang: 0.2, r: 3.7, h: 0.5 }, to: { at: [-0.35, 1.2], ang: -0.05, r: 3.9, h: 0.55 } },
    { t: 156, from: { at: [-0.35, 1.2], ang: -0.05, r: 3.9, h: 0.55 }, to: { at: [-0.4, 1.0], ang: -0.12, r: 4.1, h: 0.7 } },
    { t: 176, cut: true, from: { at: [-1.35, 1.2], ang: 0.55, r: 2.4, h: 0.65 }, to: { at: [-1.3, 1.25], ang: 0.4, r: 2.8, h: 0.8 } },
  ],
  blow: { dmg: 30, kd: 'trip', push: 0 },
};
