// hashashin: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, rise, routes, base } from './common.js';

const { FP, BP, FK, BK } = BTN;

// Hashashin of Alamut: hands, feet and somersaults. Both daggers stay at his belt; only his specials, the grab and the finisher draw them.
// Quick on his feet with light blows: he has to land many, and what flips costs him when it misses
export const char = {
  name: 'حشاشین', nameEn: 'Hashashin', walkF: 2.55, walkB: 1.95, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'elbow', [BP]: 'flip', [FK]: 'shin' },
    6: { [BP]: 'axe', [FK]: 'stepkick', [BK]: 'butterfly' },
  },
  air: { [FP]: 'apunch', [BP]: 'aheel', [FK]: 'akick' },
  wake: { [BP]: 'wakeKip', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 elbow', 'jab cross trip', 'cross fist wheel', 'cross spring', 'kick kick2 wheel', 'elbow fist trip', 'shin spring', 'stepkick wheel', 'axe jab jab2', 'round trip']),
  specials: [sp('DF', FP, 'fan'), sp('BF', FP, 'moon'), sp('DF', BP, 'eagle'), sp('DF', FK, 'under'), sp('BF', BP, 'vow'), sp('DB', FP, 'smoke'), sp('DB', BK, 'pounce'), sp('DB', FK, 'swoop', true)],
  moves: {
    ...Object.fromEntries('cjab lowkick apunch'.split(' ').map((k) => [k, COMMON[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, r: 11 }, akick: { ...COMMON.akick, dmg: 8 },
    jab2:      { s: 7,  a: 3, r: 13, dmg: 3,   reach: [0.2, 1.0],  h: 'high', hs: 15, bs: 8,  push: 0.5, k: FP },
    cross:     { ...COMMON.cross, dmg: 5.5, h: 'mid' },
    // The back of the fist out of a whole turn
    fist:      { s: 11, a: 3, r: 19, dmg: 5.5, reach: [0.2, 1.1],  h: 'high', hs: 20, bs: 10, push: 0.7, k: FP },
    elbow:     { s: 9,  a: 3, r: 18, dmg: 6.5, reach: [0.15, 1.0], h: 'mid',  hs: 19, bs: 11, push: 1.0, heavy: true, k: BP },
    kick:      { ...COMMON.kick, dmg: 4.5, s: 10, r: 21, hs: 15, bs: 8, reach: [0.3, 1.15] },
    kick2:     { s: 11, a: 4, r: 18, dmg: 3.5, reach: [0.25, 1.15], h: 'high', hs: 20, bs: 8, push: 0.7, k: FK },
    round:     { ...COMMON.round, s: 14, dmg: 7.5 },
    // Ends of his strings: a flying wheel of both legs, a leg along the floor, both feet out of a handstand
    wheel:     { s: 13, a: 5, r: 28, dmg: 5.5, reach: [0.2, 1.3], h: 'mid',  hs: 0,  bs: 9, push: 1.5, kd: 'knock', heavy: true, k: BK },
    trip:      { s: 12, a: 4, r: 26, dmg: 5.5, reach: [0.2, 1.35], h: 'low',  hs: 0,  bs: 12, push: 0.6, kd: 'trip', heavy: true, k: BK },
    spring:    { s: 13, a: 5, r: 27, dmg: 6.5, reach: [0.1, 1.25], h: 'mid',  hs: 0,  bs: 14, push: 0.4, kd: 'launch', heavy: true, k: BP },
    upper:     { ...COMMON.upper, s: 10, dmg: 9.5, reach: [0.15, 1.05] },
    sweep:     { ...COMMON.sweep, dmg: 6.5 },
    flip:      { s: 12, a: 5, r: 29, dmg: 8,   reach: [0.1, 1.2],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', heavy: true },
    shin:      { s: 9,  a: 3, r: 15, dmg: 4.5, reach: [0.25, 1.3], h: 'low',  hs: 15, bs: 9,  push: 0.6 },
    axe:       { s: 18, a: 4, r: 20, dmg: 7.5, reach: [0.2, 1.3],  h: 'over', hs: 19, bs: 12, push: 0.8, heavy: true },
    stepkick:  { ...base.stepkick, dmg: 6.5 },
    butterfly: { s: 15, a: 6, r: 23, dmg: 8,   reach: [0.2, 1.4],  h: 'mid',  hs: 0,  bs: 13, push: 1.4, kd: 'knock', vx: 2, heavy: true },
    aheel:     { s: 8,  a: 7, r: 0,  dmg: 7.5, reach: [0.15, 1.2], h: 'air',  hs: 18, bs: 10, push: 0.9, air: true, heavy: true },
    wakeKip:   { ...wakeHigh, dmg: 6.5 }, wakeLow: { ...wakeLow, dmg: 5.5 },
    dashatk:   { ...COMMON.dashatk, dmg: 7.5 },
    dashkick:  { ...base.dashkick, s: 12, a: 5, r: 19, dmg: 7.5 },      // over his hands, both heels
    // From here on the blades are out. Three knives out of the belt, one after the other
    fan:       { s: 24, a: 1, r: 38, proj: 'knife', volley: [0, 4, 8] },
    // Runs in low and draws both blades across him
    moon:      { ...base.comet, s: 18, r: 32, dmg: 7, reach: [0.2, 1.35], vx: 7.2, fire: false, bs: 9 },
    eagle:     { ...rise, dmg: 9.5, vx: 1.4, vy: 5.9 },
    under:     { s: 14, a: 14, r: 25, dmg: 6.5, reach: [0, 0.95], h: 'low', hs: 0, bs: 16, push: 0.9, kd: 'trip', vx: 6.2, vxFrom: 9, recoil: 28, crouch: true, heavy: true },
    vow:       { s: 16, a: 20, r: 29, dmg: 3.5, reach: [0, 1.45], h: 'mid', hs: 22, bs: 13, push: 0.3, hits: [23, 31], chip: 1, heavy: true },
    // The ball breaks on the floor. Near the rival he comes out behind him, from afar where he stood
    smoke:     { s: 30, a: 4, r: 30, dmg: 6, reach: [0, 1.15], h: 'mid', hs: 21, bs: 9, push: 0.9, inv: [9, 22], hide: 10, tele: 21, near: 3, heavy: true },
    // Over a somersault and down on him with both points
    pounce:    { s: 34, a: 13, r: 19, dmg: 8.5, reach: [0, 1.15], h: 'over', hs: 0, bs: 14, push: 0.8, kd: 'knock', rise: true, up: 9, vy: 7.2, vx: 4.0, vxFrom: 9, heavy: true },
    swoop:     { s: 9,  a: 28, r: 0, dmg: 8, reach: [0.05, 1.1], h: 'air', hs: 0, bs: 14, push: 0.7, kd: 'knock', air: true, dive: -5.5, vx: 4.0, vxFrom: 9, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  knife:    { speed: 11, y: 1.42, dmg: 1.2, hs: 10, bs: 6, push: 0.3, h: 'high', life: 15, stop: 3 },
};

// Hashashin: past his arm and behind him, a hand over the mouth, the blade in the back; then both feet against him and away in a somersault
export const grab = {
  len: 120, release: 84, down: 10, prone: true, swap: [12, 32], gap: [[10, 0.80], [22, 0.74], [34, 0.71], [70, 0.70], [84, 0.72], [96, 1.35], [120, 1.75]],
  beats: [
    { t: 6, swing: 1 },
    { t: 11, dmg: 1.5, power: 0.4, fx: ['hit', -0.1, 1.3], say: [['grab', 'att']], shake: 0.15, stop: 2 },
    { t: 48, swing: 1 },
    { t: 54, dmg: 5.5, power: 0.8, heavy: true, echo: true, gain: true, fx: ['hit', -0.12, 1.15], shake: 0.35, zoom: 0.35, stop: 7 },
    { t: 80, swing: 2 },
    { t: 84, dmg: 5, power: 1, heavy: true, echo: true, fx: ['heavy', -0.12, 1.15], shake: 0.5, stop: 6 },
    { t: 104, power: 0.4, fx: ['dust', 0.2, 0.05], say: [['fall', 'def']], shake: 0.3 },
  ],
};

// 24 the ball · 50 out of the smoke behind him, through · 80 under his guard · 106 over his back · 146 both points · 160 off him with both feet
export const scene = {
  name: { en: 'The night of Alamut', fa: 'شب الموت' }, len: 206,
  hits: [[50, 0.8, 6], [80, 0.8, 6], [106, 0.9, 7], [146, 1.3, 12], [160, 1.4, 8]],
  att: [[0, 206, 'ha_night', 0, 206, 5]], def: [[0, 206, 'ha_prey', 0, 206, 4]],
  move: {
    att: [[0, -0.62, 0, 0], [16, -0.95, 0, 0], [29, -1.0, 0, 0], [30, 1.75, 0, 0], [42, 1.7, 0, 0], [58, -1.25, 0, -0.1], [64, -1.4, 0, 0], [70, -1.3, 0, 0], [90, 1.35, 0, 0.05], [95, 1.3, 0, 0], [98, 1.0, 0.1, 0], [106, 0.25, 0.95, 0], [116, -0.9, 0, 0], [122, -1.15, 0, 0], [134, -1.2, 0, 0], [146, 0.02, 0.55, 0], [158, 0.0, 0.5, 0], [168, -0.8, 0.95, 0], [180, -1.45, 0, 0], [206, -1.45, 0, 0]],
    def: [[0, 0.5, 0, 0], [50, 0.5, 0, 0], [58, 0.42, 0, 0], [80, 0.42, 0, 0], [90, 0.5, 0, 0], [106, 0.5, 0, 0], [116, 0.42, 0, 0], [144, 0.42, 0, 0], [150, 0.55, 0, 0], [160, 0.55, 0, 0], [174, 1.9, 0.7, 0], [190, 3.2, 0.8, 0], [206, 3.8, 0.5, 0]],
  },
  hide: { att: [27, 38] }, turn: [30, 64, 92, 120],
  shots: [
    { t: 0, cut: true, from: { at: [-0.4, 1.3], ang: 0.6, r: 2.7, h: 1.3 }, to: { at: [-0.4, 1.15], ang: 0.35, r: 3.0, h: 1.1 } },
    { t: 30, cut: true, from: { at: [0.55, 1.2], ang: -0.45, r: 3.3, h: 1.0, roll: 0.05 }, to: { at: [0.0, 1.15], ang: -0.2, r: 3.4, h: 0.95 } },
    { t: 64, cut: true, from: { at: [-0.1, 0.9], ang: 0.35, r: 3.3, h: 0.5, roll: -0.05 }, to: { at: [0.3, 0.95], ang: 0.1, r: 3.3, h: 0.55 } },
    { t: 92, cut: true, from: { at: [0.5, 1.25], ang: -0.45, r: 3.5, h: 0.6 }, to: { at: [0.0, 1.35], ang: -0.2, r: 3.9, h: 0.75 } },
    { t: 120, cut: true, from: { at: [-0.95, 1.1], ang: 0.7, r: 2.4, h: 0.9 }, to: { at: [0.0, 1.35], ang: 0.25, r: 3.4, h: 0.8 } },
    { t: 172, cut: true, from: { at: [-1.3, 0.95], ang: -0.5, r: 3.0, h: 0.7 }, to: { at: [-1.35, 0.95], ang: -0.3, r: 2.5, h: 0.8 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
