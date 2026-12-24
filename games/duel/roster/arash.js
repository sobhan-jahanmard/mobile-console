// arash: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, routes, base } from './common.js';

const { FP, BP, FK, BK } = BTN;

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
    ...Object.fromEntries('stepkick shin wakeLow dashkick'.split(' ').map((k) => [k, base[k]])),
    ...Object.fromEntries('cjab lowkick apunch akick'.split(' ').map((k) => [k, COMMON[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, r: 11 }, round: { ...COMMON.round, r: 22, dmg: 7.5 },
    jab2:      { s: 8,  a: 3, r: 14, dmg: 3,   reach: [0.2, 1.05], h: 'mid',  hs: 16, bs: 8,  push: 0.5, k: FP },
    // An arrow at arm's length: the end of his strings
    nock:      { s: 15, a: 3, r: 28, dmg: 4.5, reach: [0.2, 1.9],  h: 'mid',  hs: 0,  bs: 12, push: 1.6, kd: 'knock', fire: true, heavy: true, k: BP },
    cross:     { s: 10, a: 3, r: 17, dmg: 5.5, reach: [0.2, 1.15], h: 'mid',  hs: 18, bs: 9,  push: 0.8 },
    crossEnd:  { s: 12, a: 4, r: 25, dmg: 7,   reach: [0.2, 1.4],  h: 'mid',  hs: 0,  bs: 12, push: 1.7, kd: 'knock', fire: true, heavy: true, k: BP },
    snare:     { s: 13, a: 4, r: 28, dmg: 6,   reach: [0.2, 1.35], h: 'low',  hs: 0,  bs: 12, push: 0.6, kd: 'trip', heavy: true, k: BK },
    limb:      { s: 12, a: 3, r: 20, dmg: 3, reach: [0.2, 1.35], h: 'mid',  hs: 17, bs: 9,  push: 0.6 },
    limb2:     { s: 10, a: 3, r: 23, dmg: 3,   reach: [0.2, 1.3],  h: 'high', hs: 18, bs: 9,  push: 0.5, k: FP },
    hook:      { s: 13, a: 4, r: 28, dmg: 7.5, reach: [0.1, 1.2],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', fire: true, heavy: true },
    crack:     { s: 18, a: 4, r: 20, dmg: 7.5, reach: [0.2, 1.3],  h: 'over', hs: 20, bs: 12, push: 0.8, fire: true, heavy: true },
    crackEnd:  { s: 13, a: 5, r: 28, dmg: 6.5, reach: [0.1, 1.25], h: 'mid',  hs: 0,  bs: 14, push: 0.4, kd: 'launch', fire: true, heavy: true, k: BP },
    kick:      { ...COMMON.kick, r: 17, dmg: 6 },
    upper:     { ...COMMON.upper, s: 11, r: 29, dmg: 9.5, reach: [0.15, 1.1] },
    sweep:     { ...COMMON.sweep, s: 12, r: 27, reach: [0.25, 1.4] },
    stepEnd:   { ...base.cinder, dmg: 7.5, fire: true },
    heel:      { ...COMMON.kick, s: 13, r: 20, dmg: 6.5, push: 1.8, heavy: true },
    abow:      { s: 8,  a: 7, r: 0,  dmg: 7,   reach: [0.15, 1.3], h: 'air',  hs: 18, bs: 10, push: 0.9, air: true, fire: true, heavy: true },
    wakeRise:  { ...wakeHigh, dmg: 7, fire: true },
    dashatk:   { ...COMMON.dashatk, s: 7, r: 20, dmg: 7.5, reach: [0.2, 1.3] },
    arrow:     { s: 23, a: 1, r: 30, proj: 'arrow' },
    // Runs in low and strikes with the limb of the bow
    swift:     { ...base.comet, s: 16, r: 28, dmg: 8, reach: [0.2, 1.3], vx: 7.2, fire: true },
    skyshot:   { s: 16, a: 1, r: 30, proj: 'skyarrow' },
    lowshot:   { s: 21, a: 1, r: 27, proj: 'lowarrow', crouch: true },
    // The whole draw: slow enough to walk into, but nothing in the air stops the arrow
    dawn:      { s: 40, a: 1, r: 32, proj: 'dawnarrow', heavy: true },
    // Three arrows go up and come down one after the other, each a step further
    rain:      { s: 24, a: 1, r: 37, proj: 'rainarrow', volley: [14, 21, 28], ahead: [1.5, 2.5, 3.5] },
    leapshot:  { s: 19, a: 1, r: 25, proj: 'leaparrow', vx: -5, vxFrom: 4 },
    stoop:     { s: 9,  a: 1, r: 0,  proj: 'airarrow', volley: [0, 7], air: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  arrow:    { speed: 12, y: 1.42, dmg: 3, hs: 14, bs: 11, push: 0.5, h: 'high', life: 45, stop: 5 },
  lowarrow: { speed: 12, y: 0.3, dmg: 4, hs: 18, bs: 11, push: 0.6, h: 'low', life: 45, stop: 5 },
  skyarrow: { speed: 6.5, vy: 9, grav: 5, y: 1.7, dmg: 7.5, hs: 0, bs: 12, push: 0.8, h: 'mid', kd: 'knock', life: 45, stop: 6 },
  dawnarrow:{ speed: 18, y: 1.12, dmg: 11, hs: 0, bs: 16, push: 1.8, h: 'mid', kd: 'knock', chip: 2, pierce: true, life: 40, stop: 9 },
  rainarrow:{ speed: 0.8, vy: -8, grav: 8, y: 5.6, dmg: 3.5, hs: 20, bs: 11, push: 0.4, h: 'over', stop: 4 },
  leaparrow:{ speed: 12, y: 1.25, dmg: 5, hs: 18, bs: 10, push: 0.7, h: 'mid', life: 40, stop: 5 },
  airarrow: { speed: 7, vy: -6, grav: 3, y: 1.0, body: true, dmg: 4, hs: 19, bs: 12, push: 0.6, h: 'air', stop: 4 },
};

// Arash: the bow goes over the head and round the neck, half a turn, a push, and an arrow in the back; they fall on the face
export const grab = {
  len: 114, release: 52, down: 10, prone: true, swap: [20, 46], gap: [[10, 0.86], [24, 0.72], [46, 0.76], [52, 0.86], [74, 1.5], [88, 1.62], [114, 2.0]],
  beats: [
    { t: 6, swing: 1 },
    { t: 10, dmg: 2, power: 0.45, fx: ['hit', -0.1, 1.45], say: [['grab', 'att']], shake: 0.2, stop: 3 },
    { t: 30, swing: 1 },
    { t: 52, dmg: 3, power: 0.6, echo: true, gain: true, fx: ['hit', -0.12, 1.2], shake: 0.3, stop: 4 },
    { t: 86, swing: 2 },
    { t: 89, dmg: 6, power: 1, heavy: true, el: 'fire', echo: true, fx: ['heavy', -0.14, 1.25], shake: 0.6, zoom: 0.4, stop: 8 },
    { t: 107, power: 0.4, fx: ['dust', 0.2, 0.05], say: [['fall', 'def']], shake: 0.3 },
  ],
};

// The arrow of the border: from the front, from behind, from above, and then the whole draw with the sun rising behind him
export const scene = {
  name: { en: 'The arrow of the border', fa: 'تیر مرز' }, len: 214,
  hits: [[35, 0.7, 5], [65, 0.8, 6], [95, 0.9, 7], [179, 1.6, 14]],
  att: [[0, 214, 'ar_border', 0, 214, 5]], def: [[0, 214, 'ar_prey', 0, 214, 4]],
  move: {
    att: [[0, -0.7, 0, 0], [22, -1.5, 0, 0], [43, -1.55, 0, 0], [44, 2.5, 0, 0], [71, 2.55, 0, 0], [72, -1.1, 1.5, 0], [84, -0.95, 1.9, 0], [96, -0.9, 1.75, 0], [108, -1.0, 0, 0], [117, -1.0, 0, 0], [118, -2.0, 0, 0], [214, -2.05, 0, 0]],
    def: [[0, 0.55, 0, 0], [35, 0.55, 0, 0], [44, 0.7, 0, 0], [65, 0.7, 0, 0], [74, 0.55, 0, 0], [95, 0.55, 0, 0], [178, 0.6, 0, 0], [184, 1.4, 0.45, 0], [200, 3.6, 0.7, 0], [214, 4.6, 0.5, 0]],
  },
  hide: {}, turn: [44, 72],
  shots: [
    { t: 0, cut: true, from: { at: [-0.4, 1.3], ang: 0.65, r: 2.9, h: 1.3 }, to: { at: [-0.45, 1.3], ang: 0.4, r: 3.2, h: 1.25 } },
    { t: 44, cut: true, from: { at: [1.55, 1.25], ang: -0.6, r: 3.3, h: 0.95, roll: 0.05 }, to: { at: [1.55, 1.25], ang: -0.4, r: 3.2, h: 0.9 } },
    { t: 72, cut: true, from: { at: [-0.25, 1.75], ang: 0.4, r: 4.2, h: 0.5, roll: -0.05 }, to: { at: [-0.25, 1.6], ang: 0.25, r: 4.2, h: 0.55 } },
    { t: 118, cut: true, from: { at: [-1.75, 1.4], ang: 0.5, r: 2.7, h: 1.15 }, to: { at: [-1.7, 1.45], ang: 0.2, r: 2.2, h: 1.2 } },
    { t: 174, from: { at: [-1.7, 1.45], ang: 0.2, r: 2.2, h: 1.2 }, to: { at: [-0.4, 1.3], ang: 0.1, r: 4.4, h: 1.0 } },
    { t: 190, cut: true, from: { at: [-2.0, 1.4], ang: -0.45, r: 2.5, h: 1.0 }, to: { at: [-1.95, 1.4], ang: -0.3, r: 2.9, h: 1.1 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
