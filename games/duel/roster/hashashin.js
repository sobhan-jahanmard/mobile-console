// hashashin: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, rise, routes, base } from './common.js';
import { PATH, PERCH } from './path-hashashin.js';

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
    4: { [FP]: 'ribs', [BP]: 'flip', [FK]: 'shin' },
    6: { [BP]: 'axe', [FK]: 'stepkick', [BK]: 'butterfly' },
  },
  air: { [FP]: 'apunch', [BP]: 'aheel', [FK]: 'akick' },
  wake: { [BP]: 'wakeKip', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 ribs', 'jab cross trip', 'cross fist wheel', 'cross spring', 'kick kick2 wheel', 'ribs fist trip', 'shin spring', 'stepkick wheel', 'axe jab jab2', 'round trip']),
  specials: [sp('DF', FP, 'dagger'), sp('BF', FP, 'moon'), sp('DF', BP, 'eagle'), sp('DF', FK, 'under'), sp('BF', BP, 'vow'), sp('DB', FP, 'smoke'), sp('DB', BK, 'pounce'), sp('DB', FK, 'swoop', true)],
  moves: {
    ...Object.fromEntries('apunch'.split(' ').map((k) => [k, COMMON[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, r: 11, stop: 6 }, cjab: { ...COMMON.cjab, s: 6, dmg: 3.5, stop: 6 }, akick: { ...COMMON.akick, dmg: 8 },
    jab2:      { s: 8,  a: 3, r: 13, stop: 6, dmg: 3,   reach: [0.2, 1.0],  h: 'high', hs: 15, bs: 8,  push: 0.5, k: FP },
    // A long step in, the rear fist into the belly
    cross:     { ...COMMON.cross, s: 11, r: 17, dmg: 6, h: 'mid', hs: 19, stop: 7 },
    // The back of the fist out of a whole turn
    fist:      { s: 13, a: 3, r: 19, stop: 8, dmg: 5.5, reach: [0.2, 1.1],  h: 'high', hs: 20, bs: 10, push: 0.7, k: FP },
    // Under the ribs: a hand on the shoulder, the fist from close by
    ribs:      { s: 11, a: 3, r: 19, stop: 9, zoom: 0.35, dmg: 5.5, reach: [0.15, 1.0], h: 'mid',  hs: 19, bs: 11, push: 1.0, heavy: true, k: BP },
    // Both hands on the floor, the heel behind him
    kick:      { ...COMMON.kick, dmg: 3, s: 12, a: 4, r: 22, hs: 18, bs: 8, reach: [0.3, 1.2], stop: 7 },
    kick2:     { s: 12, a: 4, r: 18, stop: 7, dmg: 3.5, reach: [0.25, 1.15], h: 'high', hs: 20, bs: 8, push: 0.7, k: FK },
    // Back onto one hand, both legs close like scissors
    round:     { ...COMMON.round, s: 16, a: 5, r: 22, dmg: 8, hs: 22, vx: 0, stop: 9, zoom: 0.3 },
    // A roll over the shoulder, the heel comes down out of it
    lowkick:   { ...COMMON.lowkick, s: 14, a: 4, r: 18, dmg: 5.5, hs: 17, bs: 9, reach: [0.2, 1.3], glide: [4, 2.4], stop: 7 },
    // Ends of his strings: a flying wheel of both legs, a leg along the floor, both feet out of a handstand
    wheel:     { s: 15, a: 5, r: 28, stop: 11, zoom: 0.45, dmg: 4, reach: [0.2, 1.3], h: 'mid',  hs: 0,  bs: 9, push: 1.5, kd: 'knock', heavy: true, k: BK },
    trip:      { s: 13, a: 4, r: 26, stop: 9, zoom: 0.35, dmg: 5.5, reach: [0.2, 1.35], h: 'low',  hs: 0,  bs: 12, push: 0.6, kd: 'trip', heavy: true, k: BK },
    spring:    { s: 14, a: 5, r: 27, stop: 11, zoom: 0.45, dmg: 6.5, reach: [0.1, 1.25], h: 'mid',  hs: 0,  bs: 14, push: 0.4, kd: 'launch', heavy: true, k: BP },
    upper:     { ...COMMON.upper, s: 10, dmg: 9.5, reach: [0.15, 1.05], stop: 11, zoom: 0.4 },
    sweep:     { ...COMMON.sweep, s: 12, dmg: 6.5, stop: 9 },
    flip:      { s: 13, a: 5, r: 29, stop: 11, zoom: 0.45, dmg: 8,   reach: [0.1, 1.2],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', heavy: true },
    shin:      { s: 9,  a: 3, r: 15, dmg: 4.5, reach: [0.25, 1.3], h: 'low',  hs: 17, bs: 9,  push: 0.6, stop: 7 },
    axe:       { stop: 10, zoom: 0.4, s: 18, a: 4, r: 20, dmg: 7.5, reach: [0.2, 1.3],  h: 'over', hs: 19, bs: 12, push: 0.8, heavy: true },
    stepkick:  { ...base.stepkick, dmg: 6.5, stop: 8 },
    butterfly: { stop: 11, zoom: 0.45, s: 16, a: 6, r: 23, dmg: 8,   reach: [0.2, 1.4],  h: 'mid',  hs: 0,  bs: 13, push: 1.4, kd: 'knock', vx: 2, heavy: true },
    aheel:     { s: 8,  a: 7, r: 0,  dmg: 7.5, reach: [0.15, 1.2], h: 'air',  hs: 18, bs: 10, push: 0.9, air: true, heavy: true },
    wakeKip:   { ...wakeHigh, dmg: 6.5 }, wakeLow: { ...wakeLow, dmg: 5.5 },
    dashatk:   { ...COMMON.dashatk, s: 7, r: 21, dmg: 7.5 },
    dashkick:  { ...base.dashkick, stop: 10, zoom: 0.35, s: 12, a: 5, r: 19, dmg: 7.5 },      // over his hands, both heels
    // R2 at the last moment: he has led the blow past him, drops into the bridge, and both feet come up under the chin
    riposte:   { s: 17, a: 5, r: 26, dmg: 6, reach: [0, 1.3], h: 'mid', hs: 0, bs: 14, push: 0.5, kd: 'launch', stop: 11, zoom: 0.5, inv: [0, 17], vx: 3, vxFrom: 7, heavy: true },
    // From here on the blades are out. One dagger, out of a whole turn, across the arena
    dagger:    { s: 19, a: 1, r: 17, proj: 'knife' },
    // Runs in low and draws both blades across him
    moon:      { ...base.comet, s: 18, r: 32, dmg: 5, reach: [0.2, 1.35], vx: 7.2, fire: false, blade: true, zoom: 0.4, bs: 9 },
    eagle:     { ...rise, blade: true, stop: 10, zoom: 0.45, dmg: 9.5, vx: 1.4, vy: 5.9 },
    under:     { blade: true, stop: 9, zoom: 0.35, s: 14, a: 14, r: 25, dmg: 6.5, reach: [0, 0.95], h: 'low', hs: 0, bs: 16, push: 0.9, kd: 'trip', vx: 6.2, vxFrom: 9, recoil: 28, crouch: true, heavy: true },
    vow:       { blade: true, stop: 8, zoom: 0.35, s: 16, a: 20, r: 29, dmg: 3.5, reach: [0, 1.45], h: 'mid', hs: 22, bs: 13, push: 0.3, hits: [23, 31], chip: 1, heavy: true },
    // The ball breaks on the floor, and from anywhere in the arena he comes out on the other side of the rival, also when that one stands at the wall.
    // The pommel of the dagger comes down on the back of the head: the rival reels long enough for one free blow (`daze`, see ember.js)
    smoke:     { daze: [12, 0.6], fy: 1.5, stop: 12, zoom: 0.5, s: 30, a: 4, r: 30, dmg: 5, reach: [0, 1.15], h: 'mid', hs: 21, bs: 9, push: 0.9, inv: [9, 22], hide: 10, tele: 21, near: 99, across: true, wedge: true, heavy: true },
    // Over a somersault and down on him with both points. On a rival who stands it goes on as `grab.after.pounce`
    pounce:    { blade: true, s: 34, a: 13, r: 19, dmg: 8.5, reach: [0, 1.15], h: 'over', hs: 0, bs: 14, push: 0.8, kd: 'knock', rise: true, up: 9, vy: 7.2, vx: 4.0, vxFrom: 9, stop: 6, after: true, both: true, heavy: true },
    swoop:     { blade: true, zoom: 0.4, s: 9,  a: 28, r: 0, dmg: 8, reach: [0.05, 1.1], h: 'air', hs: 0, bs: 14, push: 0.7, kd: 'knock', air: true, dive: -5.5, vx: 4.0, vxFrom: 9, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  knife:    { speed: 11.5, y: 1.44, dmg: 3, hs: 18, bs: 11, push: 0.8, h: 'high', life: 54, stop: 7, own: true, blade: true },
};

// The noose: a foot on his thigh, a foot on his chest, the legs shut round the neck. Two whole turns round him, then he lets himself fall and pulls him
// over to the other side. The ball breaks; out of the smoke he kneels on his back with the blade at the throat (lines and clips: art/moves11/ha_grab.py)
export const grab = {
  len: 176, release: 84, down: 12, prone: true, path: PATH, hide: [109, 112, 154, 157], light: { edge: 1.5, hall: 0.8 },
  beats: [
    { t: 6, swing: 1 },
    { t: 9, power: 0.3, say: [['grab', 'att']], shake: 0.1 },
    { t: 18, dmg: 1, power: 0.4, echo: true, fx: ['dust', 0.1, 0.6], stop: 2 },
    { t: 25, dmg: 2, power: 0.6, heavy: true, echo: true, fx: ['hit', -0.12, 1.2], shake: 0.25, stop: 4 },
    { t: 38, swing: 1 }, { t: 48, swing: 2 }, { t: 58, swing: 2 }, { t: 68, swing: 2 },
    { t: 80, swing: 2 },
    { t: 104, dmg: 4, power: 1, heavy: true, echo: true, gain: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.6, stop: 7 },
    { t: 109, fx: ['vanish', -0.25, 0.3], say: [['tele', 'att']] },
    { t: 122, say: [['bladeDraw', 'att']] },
    { t: 145, swing: 1 },
    { t: 147, dmg: 5, power: 1, heavy: true, blade: true, echo: true, fx: ['hit', -0.62, 0.42], shake: 0.45, zoom: 0.3, stop: 8 },
    { t: 154, fx: ['vanish', -0.1, 0.3], say: [['tele', 'att']] },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.1], ang: 0.35, r: 3.5, h: 1.2 }, to: { at: [0.1, 1.15], ang: 0.55, r: 3.1, h: 0.8 } },
    { t: 27, from: { at: [0.3, 1.3], ang: 0.4, r: 3.5, h: 0.5 }, to: { at: [0.3, 1.35], ang: -0.45, r: 3.7, h: 0.45, roll: 0.04 } },
    { t: 74, from: { at: [0, 1.05], ang: -0.35, r: 4.0, h: 0.7 }, to: { at: [-0.6, 0.8], ang: 0.05, r: 4.1, h: 0.9 } },
    { t: 104, from: { at: [-1.15, 0.6], ang: 0.35, r: 2.9, h: 0.6 }, to: { at: [-1.3, 0.55], ang: 0.55, r: 2.2, h: 0.5 } },
    { t: 113, from: { at: [-1.05, 0.78], ang: 0.30, r: 2.6, h: 0.8 }, to: { at: [-1.05, 0.95], ang: 0.12, r: 2.3, h: 0.95 } },
    { t: 143, from: { at: [-1.1, 0.68], ang: 0.35, r: 2.5, h: 0.6 }, to: { at: [-1.1, 0.7], ang: 0.45, r: 2.4, h: 0.6 } },
    { t: 154, from: { at: [-0.5, 0.95], ang: 0.2, r: 3.8, h: 1.1 }, to: { at: [-0.1, 1.05], ang: 0, r: 4.6, h: 1.4 } },
  ],
  // The pounce that landed: both daggers in the chest, he rides him down, sits on the chest like an eagle, and rolls off over the head (art/moves11/ha_perch.py)
  after: {
    pounce: {
      len: 122, down: 16, stay: true, path: PERCH, clips: { throwing: 'ha_perch', thrown: 'ha_preyFall' }, drop: 5, light: { edge: 1.3, hall: 0.85 },
      beats: [
        { t: 5, dmg: 4.5, power: 0.9, heavy: true, blade: true, echo: true, gain: true, fx: ['heavy', -0.12, 1.4], say: [['grab', 'att']], shake: 0.35, stop: 7 },
        { t: 26, dmg: 4, power: 1, heavy: true, echo: true, fx: ['slam', 0.3, 0.1], say: [['fall', 'def']], shake: 0.6, zoom: 0.3, stop: 7 },
        { t: 48, swing: 1, fx: ['hit', 0.35, 0.35] }, { t: 63, swing: 2, say: [['jump', 'att']] }, { t: 71, say: [['land', 'att']] }, { t: 89, say: [['land', 'att']] },
      ],
      shots: [
        { t: 0, from: { at: [0.1, 1.25], ang: 0.3, r: 3.9, h: 1.3 }, to: { at: [0.7, 0.75], ang: 0.15, r: 3.3, h: 0.7 } },
        { t: 28, from: { at: [1.0, 0.7], ang: 0.35, r: 2.9, h: 0.55 }, to: { at: [1.05, 0.72], ang: 0.55, r: 2.5, h: 0.5 } },
        { t: 60, from: { at: [1.5, 0.75], ang: 0.25, r: 3.6, h: 0.8 }, to: { at: [2.0, 0.85], ang: 0.05, r: 4.4, h: 1.2 } },
      ],
    },
  },
};

// 14 up his thigh and chest · 34 both feet push off the chest · 61 on one knee · 96 and 108 the stars leave the hand (106, 118 they land) · 126 the ball ·
// 145 out of the dust behind him · 181 the throat · 218 he falls. The clips read `move` (art/moves11/ha_night.py): bake after a change here
export const scene = {
  name: { en: 'The night of Alamut', fa: 'شب الموت' }, len: 246, room: [2.3, 2.3], apart: 0.7,
  hits: [[34, 1.1, 8, 1.2], [106, 0.8, 5, 1.3], [118, 0.9, 6, 1.2], [181, 0.7, 13, 1.4], [218, 0.7, 5, 0.15]],
  steel: [106, 118, 181],
  say: [[14, 'jump', 'att'], [34, 'swing', 'att'], [61, 'land', 'att'], [86, 'bladeDraw', 'att'], [96, 'bladeThrow', 'att'], [108, 'bladeThrow', 'att'], [126, 'tele', 'att'], [144, 'appear', 'att'], [150, 'bladeDraw', 'att'], [178, 'swing', 'att'], [218, 'fall', 'def']],
  att: [[0, 246, 'ha_night', 0, 246, 5]], def: [[0, 246, 'ha_prey', 0, 246, 4]],
  move: {
    att: [[0, -0.62, 0, 0], [6, -0.62, 0, 0], [22, 0.0, 0, 0], [34, 0.04, 0, 0], [61, -2.2, 0, 0], [135, -2.2, 0, 0], [136, 1.86, 0, 0], [190, 1.86, 0, 0], [206, 2.1, 0, 0], [246, 2.1, 0, 0]],
    def: [[0, 0.5, 0, 0], [28, 0.5, 0, 0], [34, 0.52, 0, 0], [54, 1.2, 0, 0], [105, 1.2, 0, 0], [116, 1.32, 0, 0], [130, 1.42, 0, 0], [206, 1.42, 0, 0], [218, 1.1, 0, 0], [246, 1.1, 0, 0]],
  },
  hide: { att: [131, 144] }, turn: [136, 999],
  shots: [
    { t: 0, cut: true, from: { at: [-0.1, 1.15], ang: 0.45, r: 3.2, h: 1.1 }, to: { at: [0.1, 1.35], ang: 0.2, r: 3.1, h: 0.7 } },
    { t: 34, cut: true, from: { at: [-0.3, 1.45], ang: -0.25, r: 4.2, h: 0.6, roll: 0.05 }, to: { at: [-1.3, 0.8], ang: 0.25, r: 3.7, h: 0.55 } },
    { t: 64, cut: true, from: { at: [-2.1, 0.75], ang: 0.95, r: 2.5, h: 0.55 }, to: { at: [-2.0, 1.05], ang: 0.75, r: 2.6, h: 0.95 } },
    { t: 92, cut: true, from: { at: [-0.6, 1.2], ang: 0.35, r: 4.3, h: 1.15 }, to: { at: [-0.3, 1.15], ang: 0.1, r: 4.4, h: 1.1 } },
    { t: 120, cut: true, from: { at: [-2.0, 1.1], ang: 0.5, r: 3.0, h: 1.1 }, to: { at: [-2.0, 0.9], ang: 0.35, r: 3.3, h: 0.9 } },
    { t: 138, cut: true, from: { at: [1.6, 1.15], ang: -0.35, r: 3.3, h: 1.1 }, to: { at: [1.55, 1.38], ang: -0.5, r: 2.15, h: 1.45 } },
    { t: 186, cut: true, from: { at: [1.5, 1.2], ang: -0.2, r: 3.0, h: 0.8 }, to: { at: [1.6, 0.85], ang: 0.15, r: 3.9, h: 0.8 } },
  ],
  blow: { dmg: 30, kd: 'floor', prone: true, push: 0 },
};
