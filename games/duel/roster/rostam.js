// rostam: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, rise, pillar, routes, base } from './common.js';

const { FP, BP, FK, BK } = BTN;

// Rostam: a head taller than anyone, with a mace nobody else can lift. `size` makes his body bigger in the rules as well: he reaches further
// and is easier to hit. Everything he does starts late and comes back later
export const char = {
  name: 'رستم', nameEn: 'Rostam', size: 1.2, walkF: 2.3, walkB: 1.65, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'backhand', [BP]: 'hoist', [FK]: 'shin' },
    6: { [BP]: 'crusher', [FK]: 'stepkick', [BK]: 'tread' },
  },
  air: { [FP]: 'apunch', [BP]: 'amace', [FK]: 'akick' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 hook', 'jab cross topple', 'cross crossEnd', 'kick round', 'backhand backhand2', 'backhand backhand2 topple', 'crusher crusherEnd', 'stepkick stepEnd', 'shin hook']),
  specials: [sp('DF', FP, 'quake'), sp('BF', FP, 'lion'), sp('DF', BP, 'skybreak'), sp('DF', FK, 'stamp'), sp('BF', BP, 'circle'), sp('DB', FP, 'roar'), sp('DB', FK, 'mountain', true)],
  moves: {
    ult: FINISHER,
    jab:       { ...COMMON.jab, s: 7, r: 14, dmg: 4, reach: [0.2, 1.09] },
    jab2:      { s: 9,  a: 3, r: 16, dmg: 4,   reach: [0.2, 1.08], h: 'mid',  hs: 17, bs: 9,  push: 0.7, k: FP },
    // The mace: out of the hips, back again, and down
    cross:     { s: 17, a: 4, r: 29, dmg: 7.5, reach: [0.2, 1.04],  h: 'mid',  hs: 18, bs: 5, push: 0.7, heavy: true },
    hook:      { s: 16, a: 4, r: 28, dmg: 8.5,   reach: [0.2, 1.15],  h: 'mid',  hs: 0,  bs: 13, push: 1.6, kd: 'knock', heavy: true, k: BP },
    crossEnd:  { s: 15, a: 4, r: 30, dmg: 7, reach: [0.2, 1.2], h: 'mid',  hs: 22, bs: 5, push: 1.7, heavy: true, k: FP },
    topple:    { s: 16, a: 4, r: 32, dmg: 7.5, reach: [0.2, 1.32],  h: 'low',  hs: 0,  bs: 13, push: 0.8, kd: 'trip', heavy: true, k: BK },
    kick:      { ...COMMON.kick, s: 12, r: 19, dmg: 7.5, reach: [0.25, 1.35] },
    round:     { ...COMMON.round, s: 14, r: 24, dmg: 9, reach: [0.3, 1.42] },
    cjab:      { ...COMMON.cjab, s: 7, r: 12, dmg: 3.5, reach: [0.2, 1.1] },
    upper:     { ...COMMON.upper, s: 13, r: 31, dmg: 11, reach: [0.15, 1.25] },
    lowkick:   { ...COMMON.lowkick, s: 9, r: 14, dmg: 4.5, reach: [0.25, 1.4] },
    sweep:     { ...COMMON.sweep, s: 14, a: 5, r: 29, dmg: 8, reach: [0.25, 1.45] },
    backhand:  { s: 14, a: 4, r: 23, dmg: 6,   reach: [0.2, 1.3],  h: 'mid',  hs: 19, bs: 11, push: 0.9, heavy: true },
    backhand2: { s: 14, a: 4, r: 26, dmg: 6.5, reach: [0.2, 1.3],  h: 'high', hs: 21, bs: 12, push: 0.8, heavy: true, k: FP },
    hoist:     { s: 16, a: 5, r: 33, dmg: 9,   reach: [0.1, 1.25],  h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', heavy: true },
    shin:      { s: 10, a: 3, r: 17, dmg: 5,   reach: [0.25, 1.35], h: 'low', hs: 16, bs: 9,  push: 0.6 },
    crusher:   { s: 22, a: 4, r: 24, dmg: 10,  reach: [0.2, 1.4], h: 'over', hs: 23, bs: 15, push: 0.8, heavy: true },
    crusherEnd:{ s: 15, a: 5, r: 30, dmg: 8,   reach: [0.1, 1.32], h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', heavy: true, k: BP },
    stepkick:  { ...base.stepkick, s: 13, r: 18, reach: [0.25, 1.45] },
    stepEnd:   { ...base.cinder, s: 13, r: 25, dmg: 8.5, reach: [0.25, 1.5] },
    tread:     { ...COMMON.kick, s: 14, r: 22, dmg: 8.5, reach: [0.25, 1.38], push: 2.3, heavy: true },
    apunch:    { ...COMMON.apunch, s: 6, dmg: 6.5, reach: [0.15, 1.1] },
    amace:     { s: 10, a: 7, r: 0,  dmg: 9,   reach: [0.15, 1.4], h: 'air',  hs: 19, bs: 11, push: 0.9, air: true, heavy: true },
    akick:     { ...COMMON.akick, s: 8, reach: [0.2, 1.3] },
    wakeRise:  { ...wakeHigh, s: 9, a: 5, r: 26, dmg: 9, reach: [0.1, 1.35], inv: [0, 10] },
    wakeLow:   { ...wakeLow, s: 9, r: 24, dmg: 7, reach: [0.2, 1.55] },
    dashatk:   { ...COMMON.dashatk, s: 9, r: 20, dmg: 9.5, reach: [0.2, 1.45], heavy: true },
    dashkick:  { ...base.dashkick, s: 10, r: 21, reach: [0.2, 1.45] },
    // The mace goes into the floor, a crack runs from it and stones stand up along it
    quake:     { ...pillar, s: 29, a: 10, r: 42, dmg: 6.5, bs: 10, chip: 1, reach: [0.1, 3.1], h: 'low', kd: 'trip' },
    // Shoulder first, the pelt flying behind him. What is thrown at head height goes over him
    lion:      { ...base.comet, s: 15, r: 32, dmg: 13.5, reach: [0.2, 1.35], vx: 8.2, crouch: true, fire: false },
    skybreak:  { ...rise, s: 7, a: 9, r: 34, dmg: 11, reach: [0, 1.15], vx: 0.8, vy: 4.6 },
    // One step that shakes the floor all round him
    stamp:     { s: 18, a: 4, r: 28, dmg: 6, reach: [0, 1.5], h: 'low', hs: 0, bs: 13, push: 0.7, kd: 'trip', around: true, heavy: true },
    circle:    { s: 23, a: 8, r: 36, dmg: 10, reach: [0, 1.6], h: 'mid', hs: 0, bs: 14, push: 1.8, kd: 'knock', around: true, chip: 1, heavy: true },
    // The roar: hardly hurts, but it throws the rival back, and nothing that flies gets through it (`ward`)
    roar:      { s: 14, a: 16, r: 26, dmg: 2, reach: [0, 2.2], h: 'mid', hs: 26, bs: 16, push: 2.6, cast: true, ward: 2.4, fy: 1.4 },
    mountain:  { s: 12, a: 26, r: 0, dmg: 10, reach: [0.05, 1.4], h: 'air', hs: 0, bs: 15, push: 0.6, kd: 'knock', air: true, dive: -6.5, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {};

// Rostam: one hand on the chest, up over his head at arm's length, half a turn with the rival held there, and down into the floor
export const grab = {
  len: 122, release: 68, down: 14, swap: [26, 54], lift: [25, 66], gap: [[10, 0.9], [24, 0.72], [38, 0.3], [58, 0.3], [68, 0.95], [94, 1.4], [122, 1.5]],
  beats: [
    { t: 10, power: 0.4, fx: ['hit', 0, 1.35], say: [['grab', 'att']], shake: 0.2 },
    { t: 26, swing: 1 },
    { t: 38, dmg: 3, power: 0.6, gain: true, shake: 0.3, stop: 4 },
    { t: 60, swing: 2 },
    { t: 68, dmg: 11, power: 1, heavy: true, echo: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 1, zoom: 0.5, stop: 10 },
    { t: 70, fx: ['dust', 0, 0.05] },
  ],
};

// Seven labours: seven blows, each heavier than the one before, the last with the mace out of the sky. Then he leans on it in the dust
export const scene = {
  name: { en: 'Seven labours', fa: 'هفت‌خان' }, len: 214,
  hits: [[24, 0.5, 4], [42, 0.6, 4], [60, 0.7, 5], [80, 0.8, 6], [102, 0.9, 7], [124, 1.1, 8], [160, 1.6, 14]],
  att: [[0, 214, 'ro_labours', 0, 214, 5]], def: [[0, 214, 'ro_prey', 0, 214, 4]],
  move: {
    att: [[0, -0.6, 0, 0], [24, -0.56, 0, 0], [42, -0.48, 0, 0], [56, -0.86, 0, 0], [66, -0.86, 0, 0], [80, -0.36, 0, 0], [92, -0.5, 0, 0], [102, -0.34, 0, 0], [116, -0.62, 0, 0], [124, -0.58, 0, 0], [138, -0.5, 0, 0], [150, -0.42, 0.75, 0], [160, -0.42, 0, 0], [214, -0.4, 0, 0]],
    def: [[0, 0.6, 0, 0], [24, 0.6, 0, 0], [59, 0.66, 0, 0], [66, 0.84, 0, 0], [80, 0.66, 0, 0], [92, 0.78, 0, 0], [102, 0.78, 0, 0], [114, 0.9, 0, 0], [124, 0.82, 0, 0], [138, 0.9, 0.95, 0], [152, 0.9, 1.0, 0], [160, 0.9, 0, 0], [214, 0.95, 0, 0]],
  },
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [0.0, 1.35], ang: 0.7, r: 3.1, h: 1.2 }, to: { at: [0.1, 1.35], ang: 0.4, r: 2.9, h: 1.25 } },
    { t: 50, cut: true, from: { at: [0.1, 1.35], ang: -0.6, r: 3.1, h: 0.9, roll: 0.05 }, to: { at: [0.15, 1.3], ang: -0.35, r: 3.0, h: 0.8 } },
    { t: 91, cut: true, from: { at: [0.15, 1.3], ang: 0.5, r: 3.1, h: 0.6 }, to: { at: [0.2, 1.45], ang: 0.25, r: 3.3, h: 0.55, roll: -0.04 } },
    { t: 128, cut: true, from: { at: [0.2, 2.1], ang: -0.35, r: 4.0, h: 0.4, roll: 0.05 }, to: { at: [0.25, 1.9], ang: -0.25, r: 4.2, h: 0.4 } },
    { t: 160, from: { at: [0.25, 1.1], ang: -0.25, r: 4.0, h: 0.5 }, to: { at: [0.2, 1.3], ang: 0.1, r: 4.3, h: 0.9 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
