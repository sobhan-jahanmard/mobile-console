// ember: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, rise, routes, base } from './common.js';

export const remade = true;      // moves of his own: scripts/duel-likeness.mjs

const { FP, BP, FK, BK } = BTN;

// Fire Hashashin fights inside the other's arms: elbows, knees, hooks and burning shins out of a high guard. He reaches less far than anyone and
// has to walk in; the coal, the chain and the breath are what he does on the way there. The blade on his back comes out for the rush and the finisher only
export const char = {
  name: 'حشاشین آتش', nameEn: 'Fire Hashashin', walkF: 2.4, walkB: 1.75, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'elbow', [FK]: 'knee', [BK]: 'shin' },
    2: { [FP]: 'dig', [BP]: 'liver', [FK]: 'chop', [BK]: 'reap' },
    4: { [FP]: 'spin', [BP]: 'horns', [FK]: 'press', [BK]: 'scythe' },
    6: { [BP]: 'crown', [FK]: 'flyknee', [BK]: 'calf' },
  },
  air: { [FP]: 'aelbow', [BP]: 'afist', [FK]: 'aknee', [BK]: 'aknee' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashknee' },
  routes: routes(['jab jab2 hook', 'jab jab2 drive', 'jab elbow shin2', 'elbow jab2 shin2', 'elbow hook drive', 'knee knee2 horns', 'knee shin2', 'shin drive', 'dig liver', 'chop horns', 'calf elbow hook', 'spin drive']),
  specials: [sp('DF', FP, 'coal'), sp('BF', FP, 'lash'), sp('BF', BP, 'comet'), sp('DF', BP, 'phoenix'), sp('DF', FK, 'pillar'), sp('DB', FP, 'breath'), sp('DB', BK, 'burst'), sp('DB', FK, 'meteor', true)],
  moves: {
    ult: FINISHER,
    // The back of the fist flicks out of the guard and is home again; then the same arm comes back as an elbow, edge first
    jab:      { ...COMMON.jab, r: 11, reach: [0.2, 0.96] },
    jab2:     { s: 7,  a: 3, r: 13, dmg: 3.5, reach: [0.1, 0.95], h: 'high', hs: 16, bs: 8,  push: 0.5, k: FP, fy: 1.6 },
    elbow:    { s: 9,  a: 3, r: 16, dmg: 5.5,   reach: [0.1, 0.98], h: 'mid',  hs: 18, bs: 10, push: 0.8, fy: 1.55 },
    hook:     { s: 9,  a: 3, r: 20, dmg: 7, reach: [0.1, 1.02], h: 'mid',  hs: 22, bs: 12, push: 1.4, heavy: true, k: BP, fy: 1.5 },
    // Knees that step in, and the leap that ends his strings
    knee:     { s: 11, a: 4, r: 17, dmg: 6, reach: [0.1, 1.05], h: 'mid',  hs: 19, bs: 11, push: 0.8, vx: 2.2 },
    knee2:    { s: 10, a: 4, r: 18, dmg: 4.5,   reach: [0.1, 1.05], h: 'mid',  hs: 20, bs: 11, push: 0.6, vx: 1.2, k: FK },
    drive:    { s: 12, a: 5, r: 25, dmg: 6.5,   reach: [0.1, 1.25], h: 'mid',  hs: 0,  bs: 13, push: 1.5, kd: 'knock', vx: 2, fire: true, heavy: true, k: FK, fy: 1.25 },
    // The shin, not the foot, from low to high with the whole hip behind it. It burns
    shin:     { s: 14, a: 4, r: 22, dmg: 6.5, reach: [0.25, 1.35], h: 'mid', hs: 21, bs: 13, push: 1.3, fire: true, heavy: true, fy: 1.2 },
    shin2:    { s: 12, a: 4, r: 23, dmg: 7, reach: [0.2, 1.3],  h: 'mid',  hs: 0,  bs: 13, push: 1.5, kd: 'knock', fire: true, heavy: true, k: BK, fy: 1.5 },
    dig:      { ...COMMON.cjab },
    liver:    { s: 11, a: 3, r: 20, dmg: 8, reach: [0.1, 1.0],  h: 'mid',  hs: 24, bs: 13, push: 0.8, crouch: true, heavy: true, k: BP },
    chop:     { s: 8,  a: 3, r: 13, dmg: 4, reach: [0.2, 1.2],  h: 'low',  hs: 15, bs: 8,  push: 0.5, crouch: true },
    reap:     { ...COMMON.sweep, s: 12, r: 27, dmg: 6, reach: [0.25, 1.35] },
    // Back turned, and the elbow comes round behind it
    spin:     { s: 13, a: 3, r: 20, dmg: 6.5,   reach: [0.1, 1.02], h: 'high', hs: 22, bs: 12, push: 0.7, heavy: true },
    horns:    { s: 11, a: 4, r: 27, dmg: 8, reach: [0.1, 1.05], h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', fire: true, heavy: true, k: BP, fy: 1.55 },
    press:    { s: 10, a: 3, r: 16, dmg: 4.5,   reach: [0.25, 1.2], h: 'low',  hs: 16, bs: 9,  push: 0.7 },
    scythe:   { s: 14, a: 4, r: 25, dmg: 6.5,   reach: [0.25, 1.35], h: 'low', hs: 0,  bs: 14, push: 0.6, kd: 'trip', heavy: true },
    crown:    { s: 18, a: 4, r: 20, dmg: 7.5,   reach: [0.1, 1.1],  h: 'over', hs: 20, bs: 12, push: 0.7, vx: 1.6, heavy: true, fy: 1.6 },
    flyknee:  { s: 15, a: 6, r: 21, dmg: 7.5,   reach: [0.1, 1.15], h: 'mid',  hs: 21, bs: 12, push: 1.2, vx: 3.4, heavy: true, fy: 1.25 },
    calf:     { s: 9,  a: 3, r: 15, dmg: 4, reach: [0.25, 1.25], h: 'low', hs: 15, bs: 9,  push: 0.5 },
    aelbow:   { ...COMMON.apunch, s: 5, dmg: 6 },
    afist:    { s: 7,  a: 7, r: 0,  dmg: 7, reach: [0.1, 1.05], h: 'air',  hs: 18, bs: 10, push: 0.9, air: true, heavy: true },
    aknee:    { ...COMMON.akick, reach: [0.1, 1.1], dmg: 8 },
    wakeRise: { ...wakeHigh, dmg: 7.5, fire: true }, wakeLow: { ...wakeLow, dmg: 6 },
    dashatk:  { ...COMMON.dashatk, s: 7, reach: [0.1, 1.15], heavy: true, dmg: 8.5 },
    dashknee: { s: 9,  a: 5, r: 19, dmg: 7.5,   reach: [0.1, 1.2],  h: 'mid',  hs: 21, bs: 12, push: 1.3, vx: 3.2, heavy: true },
    // R2 at the last moment: he slips under the blow and comes up beside it, fist first, and the fist goes off
    riposte:  { s: 14, a: 4, r: 22, dmg: 7, reach: [0, 1.3], h: 'mid', hs: 0, bs: 10, push: 1.1, kd: 'knock', inv: [0, 14], fire: true, heavy: true, fy: 1.6 },
    // ---- specials
    // A lump of coal out of the pot at his hip, hurled overarm like a stone. It bursts where it lands
    coal:     { s: 24, a: 1, r: 33, proj: 'coal', heavy: true },
    // The molten chain reaches nearly to the end of the arena and hauls the other in front of the elbows. Blocked or missed it comes home very late
    lash:     { ...base.lash, dmg: 4.5 },
    // Runs in low with the blade out and cuts through him
    comet:    { ...base.comet, s: 19, r: 29, dmg: 9, reach: [0.2, 1.4], vx: 7, vxFrom: 6, fy: 1.35 },
    // Straight up, one knee before him, fire under the other foot
    phoenix:  { ...rise, dmg: 9, vx: 1.2, vy: 6.0, fire: true },
    // He digs both hands into the floor and hauls the fire up under the other's feet
    pillar:   { ...base.pillar, s: 23, r: 28, dmg: 7.5 },
    // Breathes in, and out through the slots of the mask
    breath:   { ...base.palm, s: 18, a: 14, r: 29, dmg: 6.5, reach: [0.2, 2.1], fy: 1.4 },
    // Closes up behind his forearms and throws them open: fire on both sides
    burst:    { s: 17, a: 6, r: 30, dmg: 7.5, reach: [0, 1.25], h: 'mid', hs: 0, bs: 14, push: 1.6, kd: 'knock', around: true, inv: [8, 17], fire: true, chip: 1, heavy: true },
    meteor:   { s: 9,  a: 28, r: 0, dmg: 7.5, reach: [0, 1.0], h: 'air', hs: 0, bs: 14, push: 0.8, kd: 'knock', air: true, dive: -6, vx: 3.4, vxFrom: 9, fire: true, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  coal:     { speed: 9.5, y: 1.3, dmg: 4.5, hs: 17, bs: 12, push: 0.9, h: 'mid', life: 64, stop: 6, own: true },
};

// The clinch: both hands behind the neck, two knees, half a turn with the head held down, two quicker knees, and then both palms on the belly go off
export const grab = {
  len: 160, down: 14, swap: [56, 82], share: [[56, 0.5], [82, 0]], gap: [[10, 0.78], [30, 0.76], [84, 0.76], [118, 0.80], [124, 0.86], [146, 2.75], [160, 2.9]],
  beats: [
    { t: 6, swing: 1 },
    { t: 10, power: 0.4, fx: ['hit', -0.1, 1.35], say: [['grab', 'att']], shake: 0.15, stop: 3 },
    { t: 31, dmg: 1.5, power: 0.25, el: 'fire', fx: ['hit', -0.12, 1.0], shake: 0.25, stop: 5 },
    { t: 52, dmg: 2, power: 0.3, el: 'fire', gain: true, echo: true, fx: ['hit', -0.12, 1.0], shake: 0.3, stop: 5 },
    { t: 68, swing: 1 },
    { t: 88, dmg: 2, power: 0.35, el: 'fire', fx: ['heavy', 0.12, 1.0], shake: 0.35, stop: 5 },
    { t: 102, dmg: 2.5, power: 0.4, el: 'fire', heavy: true, echo: true, fx: ['heavy', 0.12, 1.05], shake: 0.45, stop: 6 },
    { t: 119, swing: 2 },
    { t: 124, dmg: 5, power: 1, heavy: true, el: 'fire', echo: true, gain: true, fx: ['heavy', 0.1, 1.05], shake: 1, zoom: 0.5, stop: 11 },
    { t: 146, power: 0.4, fx: ['dust', 0.1, 0.05], say: [['fall', 'def']], shake: 0.35 },
  ],
  // x from the middle, towards where the victim stood at the start: he ends on the other side, at minus
  shots: [
    { t: 0, cut: true, from: { at: [0, 1.15], ang: 0.35, r: 3.4, h: 1.1 }, to: { at: [0, 1.05], ang: 0.5, r: 2.9, h: 0.95 } },
    { t: 54, from: { at: [0, 1.05], ang: 0.5, r: 2.9, h: 0.95 }, to: { at: [0, 1.05], ang: -0.3, r: 3.1, h: 0.8 } },
    { t: 84, from: { at: [0, 1.05], ang: -0.3, r: 3.1, h: 0.8 }, to: { at: [-0.15, 1.05], ang: -0.5, r: 2.8, h: 0.7, roll: 0.04 } },
    { t: 122, cut: true, from: { at: [-0.5, 1.1], ang: 0.25, r: 3.4, h: 0.75 }, to: { at: [-1.35, 0.95], ang: 0.1, r: 4.3, h: 0.95 } },
  ],
};

// The furnace: two elbows and a knee, the blade out of a whole turn, its point in the floor; the floor opens and lifts the victim into the
// elbow that comes down through the fire. Then he closes his fist, and what is left of the fire goes up
export const scene = {
  name: { en: 'The furnace', fa: 'کوره' }, len: 206,
  hits: [[17, 0.6, 5], [33, 0.7, 5], [52, 0.8, 7], [82, 1, 9], [112, 1.1, 8], [146, 1.4, 12], [182, 1.2, 8]],
  att: [[0, 206, 'em_furnace', 0, 206, 5]], def: [[0, 206, 'em_burnt', 0, 206, 4]],
  move: {
    att: [[0, -0.5, 0, 0], [17, -0.3, 0, 0], [40, -0.3, 0, 0], [52, -0.12, 0, 0], [62, -0.35, 0, 0], [82, -0.2, 0, 0], [96, -0.55, 0, 0], [122, -0.55, 0, 0], [138, 0.35, 1.25, 0], [146, 0.52, 0.85, 0], [154, 0.0, 0, 0], [166, -0.45, 0, 0], [206, -0.5, 0, 0]],
    def: [[0, 0.5, 0, 0], [33, 0.5, 0, 0], [52, 0.62, 0, 0], [64, 0.72, 0, 0], [82, 0.72, 0, 0], [98, 1.05, 0, 0], [111, 1.05, 0, 0], [134, 1.1, 1.35, 0], [145, 1.1, 1.05, 0], [153, 1.35, 0, 0], [181, 1.4, 0, 0], [196, 1.55, 0.95, 0], [206, 1.7, 1.0, 0]],
  },
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [0.05, 1.25], ang: 0.7, r: 2.5, h: 1.2 }, to: { at: [0.15, 1.25], ang: 0.35, r: 2.2, h: 1.3 } },
    { t: 42, cut: true, from: { at: [0.2, 1.05], ang: -0.55, r: 2.5, h: 0.7, roll: 0.04 }, to: { at: [0.2, 1.1], ang: -0.3, r: 2.9, h: 0.9 } },
    { t: 88, cut: true, from: { at: [0.1, 0.7], ang: 0.6, r: 2.7, h: 0.4 }, to: { at: [0.45, 1.3], ang: 0.35, r: 3.9, h: 0.5 } },
    { t: 124, from: { at: [0.5, 1.75], ang: 0.35, r: 4.7, h: 0.6 }, to: { at: [0.7, 1.35], ang: 0.0, r: 4.6, h: 1.1 } },
    { t: 160, cut: true, from: { at: [-0.1, 1.0], ang: -0.8, r: 2.3, h: 0.9 }, to: { at: [0.5, 1.1], ang: -0.35, r: 4.0, h: 0.8 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
