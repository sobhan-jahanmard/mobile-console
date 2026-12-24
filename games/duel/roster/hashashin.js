// hashashin: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, rise, routes, base } from './common.js';
import { PATH } from './path-hashashin.js';

const { FP, BP, FK, BK } = BTN;

// His moves are his own (docs/kombat-moves-redesign.md); tests/roster.test.mjs holds him to it
export const remade = true;

// Hashashin of Alamut: hands, feet and somersaults. Both daggers stay at his belt; only his specials, the grab and the finisher draw them.
// Quick on his feet with light blows: he has to land many, and what flips costs him when it misses
export const char = {
  name: 'حشاشین', nameEn: 'Hashashin', walkF: 2.55, walkB: 1.95, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'wing', [BP]: 'flip', [FK]: 'shin' },
    6: { [BP]: 'axe', [FK]: 'stepkick', [BK]: 'butterfly' },
  },
  air: { [FP]: 'apunch', [BP]: 'aheel', [FK]: 'akick' },
  wake: { [BP]: 'wakeKip', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 wing', 'jab cross trip', 'cross fist wheel', 'cross spring', 'kick kick2 wheel', 'wing fist trip', 'shin spring', 'stepkick wheel', 'axe jab jab2', 'round trip']),
  specials: [sp('DF', FP, 'dagger'), sp('BF', FP, 'moon'), sp('DF', BP, 'eagle'), sp('DF', FK, 'under'), sp('BF', BP, 'vow'), sp('DB', FP, 'smoke'), sp('DB', BK, 'pounce'), sp('DB', FK, 'swoop', true)],
  moves: {
    ...Object.fromEntries('apunch'.split(' ').map((k) => [k, COMMON[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, r: 11 }, cjab: { ...COMMON.cjab, s: 6, dmg: 3.5 }, akick: { ...COMMON.akick, dmg: 8 },
    jab2:      { s: 7,  a: 3, r: 13, dmg: 3,   reach: [0.2, 1.0],  h: 'high', hs: 15, bs: 8,  push: 0.5, k: FP },
    // A palm out of a whole turn just above the floor
    cross:     { ...COMMON.cross, s: 11, r: 16, dmg: 6, h: 'mid', hs: 18 },
    // The back of the fist out of a whole turn
    fist:      { s: 11, a: 3, r: 19, dmg: 5.5, reach: [0.2, 1.1],  h: 'high', hs: 20, bs: 10, push: 0.7, k: FP },
    // The eagle's wing: up on one leg, both arms open
    wing:      { s: 10, a: 3, r: 19, dmg: 5.5, reach: [0.15, 1.0], h: 'mid',  hs: 19, bs: 11, push: 1.0, heavy: true, k: BP },
    // Both hands on the floor, the heel behind him
    kick:      { ...COMMON.kick, dmg: 3.5, s: 11, a: 4, r: 22, hs: 17, bs: 8, reach: [0.3, 1.2] },
    kick2:     { s: 11, a: 4, r: 18, dmg: 3.5, reach: [0.25, 1.15], h: 'high', hs: 20, bs: 8, push: 0.7, k: FK },
    // Back onto one hand, both legs close like scissors
    round:     { ...COMMON.round, s: 15, a: 5, r: 22, dmg: 8, hs: 21, vx: 0 },
    // A roll over the shoulder, the heel comes down out of it
    lowkick:   { ...COMMON.lowkick, s: 13, a: 4, r: 18, dmg: 5.5, hs: 17, bs: 9, reach: [0.2, 1.3] },
    // Ends of his strings: a flying wheel of both legs, a leg along the floor, both feet out of a handstand
    wheel:     { s: 13, a: 5, r: 28, dmg: 4.5, reach: [0.2, 1.3], h: 'mid',  hs: 0,  bs: 9, push: 1.5, kd: 'knock', heavy: true, k: BK },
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
    dashatk:   { ...COMMON.dashatk, s: 7, r: 21, dmg: 7.5 },
    dashkick:  { ...base.dashkick, s: 12, a: 5, r: 19, dmg: 7.5 },      // over his hands, both heels
    // R2 at the last moment: he has led the blow past him, drops into the bridge, and both feet come up under the chin
    riposte:   { s: 17, a: 5, r: 26, dmg: 6, reach: [0, 1.3], h: 'mid', hs: 0, bs: 14, push: 0.5, kd: 'launch', inv: [0, 17], vx: 3, vxFrom: 7, heavy: true },
    // From here on the blades are out. One dagger, out of a whole turn, across the arena
    dagger:    { s: 19, a: 1, r: 17, proj: 'knife' },
    // Runs in low and draws both blades across him
    moon:      { ...base.comet, s: 18, r: 32, dmg: 5.5, reach: [0.2, 1.35], vx: 7.2, fire: false, bs: 9 },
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
  knife:    { speed: 11.5, y: 1.44, dmg: 3, hs: 18, bs: 11, push: 0.8, h: 'high', life: 54, stop: 5, own: true },
};

// The noose: a foot on his thigh, a foot on his chest, the legs shut round the neck. Two whole turns round him, then he lets himself fall and pulls him
// over to the other side. The ball breaks; out of the smoke he kneels on his back with the blade at the throat (lines and clips: art/moves11/ha_grab.py)
export const grab = {
  len: 160, release: 84, down: 12, prone: true, path: PATH, hide: [109, 112, 138, 141], light: { edge: 1.5, hall: 0.8 },
  beats: [
    { t: 6, swing: 1 },
    { t: 9, power: 0.3, say: [['grab', 'att']], shake: 0.1 },
    { t: 18, dmg: 1, power: 0.4, echo: true, fx: ['dust', 0.1, 0.6], stop: 2 },
    { t: 25, dmg: 2, power: 0.6, heavy: true, echo: true, fx: ['hit', -0.12, 1.2], shake: 0.25, stop: 4 },
    { t: 38, swing: 1 }, { t: 48, swing: 2 }, { t: 58, swing: 2 }, { t: 68, swing: 2 },
    { t: 80, swing: 2 },
    { t: 104, dmg: 4, power: 1, heavy: true, echo: true, gain: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.6, stop: 7 },
    { t: 109, fx: ['vanish', -0.25, 0.3], say: [['tele', 'att']] },
    { t: 128, swing: 1 },
    { t: 131, dmg: 5, power: 1, heavy: true, echo: true, fx: ['heavy', 0.55, 0.45], shake: 0.45, zoom: 0.3, stop: 8 },
    { t: 138, fx: ['vanish', -0.1, 0.3], say: [['tele', 'att']] },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.1], ang: 0.35, r: 3.5, h: 1.2 }, to: { at: [0.1, 1.15], ang: 0.55, r: 3.1, h: 0.8 } },
    { t: 27, from: { at: [0.3, 1.3], ang: 0.4, r: 3.5, h: 0.5 }, to: { at: [0.3, 1.35], ang: -0.45, r: 3.7, h: 0.45, roll: 0.04 } },
    { t: 74, from: { at: [0, 1.05], ang: -0.35, r: 4.0, h: 0.7 }, to: { at: [-0.6, 0.8], ang: 0.05, r: 4.1, h: 0.9 } },
    { t: 104, from: { at: [-1.15, 0.6], ang: 0.35, r: 2.9, h: 0.6 }, to: { at: [-1.3, 0.55], ang: 0.55, r: 2.2, h: 0.5 } },
    { t: 138, from: { at: [-0.5, 0.95], ang: 0.2, r: 3.8, h: 1.1 }, to: { at: [-0.1, 1.05], ang: 0, r: 4.6, h: 1.4 } },
  ],
};

// 24 the ball · 50 out of the smoke behind him at a run, through · 80 under his guard · 106 over his back · 146 both points · 160 off him with both feet
export const scene = {
  name: { en: 'The night of Alamut', fa: 'شب الموت' }, len: 206,
  hits: [[50, 0.8, 6], [80, 0.8, 6], [106, 0.9, 7], [146, 1.3, 12], [160, 1.4, 8]],
  att: [[0, 206, 'ha_night', 0, 206, 5]], def: [[0, 206, 'ha_prey', 0, 206, 4]],
  move: {
    att: [[0, -0.62, 0, 0], [16, -0.95, 0, 0], [29, -1.0, 0, 0], [30, 3.0, 0, 0], [65, -1.6, 0, -0.1], [66, -2.0, 0, 0], [91, 1.5, 0, 0.05], [95, 1.35, 0, 0], [98, 1.0, 0.1, 0], [106, 0.25, 0.95, 0], [116, -0.9, 0, 0], [122, -1.15, 0, 0], [134, -1.2, 0, 0], [146, 0.02, 0.55, 0], [158, 0.0, 0.5, 0], [168, -0.8, 0.95, 0], [180, -1.45, 0, 0], [206, -1.45, 0, 0]],
    def: [[0, 0.5, 0, 0], [50, 0.5, 0, 0], [58, 0.42, 0, 0], [80, 0.42, 0, 0], [90, 0.5, 0, 0], [106, 0.5, 0, 0], [116, 0.42, 0, 0], [144, 0.42, 0, 0], [150, 0.55, 0, 0], [160, 0.55, 0, 0], [174, 1.9, 0.7, 0], [190, 3.2, 0.8, 0], [206, 3.8, 0.5, 0]],
  },
  hide: { att: [27, 38] }, turn: [30, 66, 92, 120],
  shots: [
    { t: 0, cut: true, from: { at: [-0.4, 1.3], ang: 0.6, r: 2.7, h: 1.3 }, to: { at: [-0.4, 1.15], ang: 0.35, r: 3.0, h: 1.1 } },
    { t: 30, cut: true, from: { at: [1.3, 1.1], ang: -0.45, r: 3.7, h: 0.8, roll: 0.05 }, to: { at: [0.0, 1.15], ang: -0.2, r: 3.4, h: 0.95 } },
    { t: 66, cut: true, from: { at: [-0.6, 0.9], ang: 0.35, r: 3.3, h: 0.5, roll: -0.05 }, to: { at: [0.3, 0.95], ang: 0.1, r: 3.3, h: 0.55 } },
    { t: 92, cut: true, from: { at: [0.5, 1.25], ang: -0.45, r: 3.5, h: 0.6 }, to: { at: [0.0, 1.35], ang: -0.2, r: 3.9, h: 0.75 } },
    { t: 120, cut: true, from: { at: [-0.95, 1.1], ang: 0.7, r: 2.4, h: 0.9 }, to: { at: [0.0, 1.35], ang: 0.25, r: 3.4, h: 0.8 } },
    { t: 172, cut: true, from: { at: [-1.3, 0.95], ang: -0.5, r: 3.0, h: 0.7 }, to: { at: [-1.35, 0.95], ang: -0.3, r: 2.5, h: 0.8 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
