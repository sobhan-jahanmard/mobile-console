// frost: Ice Hashashin, his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
// Straight lines only: knife hands, palms and long straight legs. He is the one fighter who freezes. Key poses: art/moves11/frost.py · what shows: ../frost.js
import { BTN, COMMON, STREET, STRIKES, FINISHER, wakeHigh, wakeLow, sp, palm, rise, pillar, routes } from './common.js';
import { PATH } from './path-frost.js';

const { FP, BP, FK, BK } = BTN;

export const remade = true;

export const char = {
  ...STREET, name: 'حشاشین یخ', nameEn: 'Ice Hashashin',
  normals: {
    5: { [FP]: 'jab', [BP]: 'straight', [FK]: 'fkick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'chop', [BP]: 'gate', [FK]: 'skate', [BK]: 'crescent' },
    6: { [BP]: 'avalanche', [BK]: 'lunge' },
  },
  air: { [FP]: 'apunch', [BP]: 'shears', [FK]: 'akick', [BK]: 'akick' },
  wake: { [BP]: 'wakePalms', [FK]: 'wakeSpin' },
  dash: { [FK]: 'beam', [BK]: 'axel' },
  routes: routes(['jab jab door', 'fkick fkick skyfall', 'lowkick bowl', 'straight round', 'jab straight round', 'chop crescent fkick', 'straight jab straight', 'gate jab', 'avalanche round', 'skate straight jab', 'cjab sweep']),
  specials: [sp('DF', FP, 'shot'), sp('BF', FK, 'slide'), sp('DF', BK, 'rift'), sp('DB', FP, 'glacier'),
    sp('DB', FK, 'spire'), sp('DF', BP, 'breath'), sp('DB', BP, 'icicles'), sp('DB', BP, 'stake', true)],
  moves: {
    ult: FINISHER, throw: STRIKES.throw, dashatk: { ...COMMON.dashatk, dmg: 9, reach: [0.2, 1.35] },
    // Spear hand, palm from the hip, the side kick that stays out for a moment, the front leg that falls like a gate
    jab:      { ...STRIKES.jab, dmg: 3.5 },
    straight: { ...STRIKES.straight, dmg: 5.5 },
    fkick:    { ...STRIKES.fkick, reach: [0.25, 1.35], dmg: 5.5 },
    round:    { s: 16, a: 4, r: 22, dmg: 6.5, reach: [0.25, 1.35], h: 'over', hs: 21, bs: 13, push: 1.0, stop: 6, heavy: true },
    cjab:     { ...COMMON.cjab, h: 'low', s: 6, dmg: 3.5 },
    upper:    { ...STRIKES.upper, dmg: 9.5 },
    lowkick:  { ...STRIKES.lowkick, dmg: 4.5 },
    sweep:    { ...STRIKES.sweep, r: 24, reach: [0.25, 1.4], k: BK, dmg: 7 },
    chop:     { s: 10, a: 3, r: 16, dmg: 5.5,   reach: [0.2, 1.1],   h: 'mid',  hs: 19, bs: 11, push: 0.7, stop: 4 },
    gate:     { s: 13, a: 4, r: 26, dmg: 8.5, reach: [0.15, 1.1],  h: 'mid',  hs: 0,  bs: 16, push: 0.4, stop: 6, kd: 'launch', heavy: true },
    skate:    { s: 9,  a: 3, r: 15, dmg: 4.5,   reach: [0.25, 1.2],  h: 'low',  hs: 17, bs: 10, push: 0.5, stop: 3 },
    crescent: { s: 13, a: 4, r: 18, dmg: 6.5,   reach: [0.25, 1.35], h: 'mid',  hs: 19, bs: 12, push: 0.9, stop: 5, heavy: true, k: BK },
    avalanche:{ ...COMMON.hammer, reach: [0.2, 1.2], stop: 5, dmg: 9 },
    lunge:    { s: 13, a: 4, r: 18, dmg: 6.5,   reach: [0.3, 1.45],  h: 'mid',  hs: 20, bs: 12, push: 1.8, stop: 5, vx: 2.2, heavy: true },
    apunch:   { ...STRIKES.apunch, dmg: 5.5 },
    shears:   { ...STRIKES.apunch, s: 8, a: 5, dmg: 6.5, reach: [0.1, 1.1], heavy: true },
    akick:    { ...STRIKES.akick, dmg: 7 },
    wakePalms:{ ...wakeHigh, dmg: 7.5 }, wakeSpin: { ...wakeLow, a: 6, r: 26, dmg: 6 },
    // Ends of his strings, and strikes out of a dash
    door:     { s: 12, a: 5, r: 24, dmg: 8.5, reach: [0.2, 1.35],  h: 'mid',  hs: 0,  bs: 14, push: 1.5, stop: 7, kd: 'knock', heavy: true, k: BK },
    skyfall:  { s: 15, a: 5, r: 25, dmg: 9,   reach: [0.25, 1.4],  h: 'over', hs: 0,  bs: 14, push: 1.3, stop: 8, kd: 'knock', heavy: true, k: BK },
    bowl:     { s: 12, a: 5, r: 26, dmg: 7.5,   reach: [0.1, 1.25],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, stop: 7, kd: 'launch', heavy: true, k: BP },
    beam:     { s: 10, a: 5, r: 19, dmg: 7.5,   reach: [0.2, 1.4],   h: 'mid',  hs: 21, bs: 12, push: 1.3, stop: 5, vx: 3, heavy: true },
    axel:     { s: 16, a: 5, r: 22, dmg: 9,   reach: [0.2, 1.4],   h: 'over', hs: 0,  bs: 13, push: 1.4, stop: 7, kd: 'knock', vx: 2.6, heavy: true },
    // The counter: the blow sticks in the sheet of ice, and he breaks the sheet into the face behind it
    riposte:  { s: 14, a: 4, r: 24, dmg: 6.5, reach: [0, 1.5],     h: 'mid',  hs: 0,  bs: 14, push: 1.7, stop: 10, kd: 'knock', heavy: true },
    // A shard as long as an arm, that turns as it flies: whoever it hits stands frozen
    shot:     { s: 18, a: 1, r: 32, proj: 'shard' },
    // The breath of winter over a flat palm
    breath:   { ...palm, push: 2, dmg: 9 },
    // The pillar that carries him up while he turns
    spire:    { ...rise, vy: 6.6, dmg: 12 },
    glacier:  { ...pillar, s: 21, dmg: 11 },
    // The heel comes down and the floor splits towards the rival (low: guard it crouched)
    rift:     { s: 16, a: 1, r: 26, proj: 'rift' },
    icicles:  { s: 14, a: 1, r: 30, proj: 'needle', volley: [0, 7, 14] },
    stake:    { s: 9,  a: 1, r: 0,  proj: 'stake', air: true },
    // On one heel over a little more than 2 m; a hit or a guard stops him there
    slide:    { s: 12, a: 18, r: 26, dmg: 5.5, reach: [0, 0.8],    h: 'low',  hs: 0,  bs: 18, push: 1.0, stop: 6, kd: 'trip', vx: 6.5, vxFrom: 12, recoil: 30, crouch: true, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  shard:  { speed: 10, y: 1.42, dmg: 2, hs: 18, bs: 12, push: 0.7, h: 'high', freeze: 46, life: 60, stop: 6, own: true },
  needle: { speed: 11, y: 1.3, dmg: 3, hs: 14, bs: 8, push: 0.3, h: 'mid', life: 45, stop: 3, own: true },
  rift:   { speed: 7, y: 0.3, dmg: 7.5, hs: 0, bs: 14, push: 0.4, h: 'low', kd: 'launch', life: 70, stop: 6, own: true },
  stake:  { speed: 5.5, vy: -5, grav: 6, y: 0.9, body: true, dmg: 7.5, hs: 22, bs: 14, push: 0.8, h: 'air', stop: 6, own: true },
};

// The ring: 9 the palm on the chest, the feet freeze to the floor · 32–104 he skates one and a half times round and draws the ring ·
// 118 the pillar lifts the victim · 152 his heel fells it · 167 the fall. What grows out of the floor is in ../frost.js
export const grab = {
  len: PATH.len, down: 8, prone: true, path: PATH, room: [-1.35, 1.5],
  beats: [
    { t: 6, swing: 1 },
    { t: 9, dmg: 2, power: 0.5, el: 'ice', fx: ['hit', -0.14, 1.3], say: [['freeze', 'def']], shake: 0.2, stop: 5 },
    { t: 40, swing: 1 }, { t: 62, swing: 1 }, { t: 84, swing: 1 },
    { t: 105, power: 0.3, el: 'ice', echo: true, say: [['slide', 'att']], shake: 0.12 },
    { t: 119, dmg: 3, power: 0.8, heavy: true, el: 'ice', echo: true, fx: ['chips', 0, 0.3], say: [['freeze', 'def']], shake: 0.6, zoom: 0.25, stop: 4 },
    { t: 148, swing: 2 },
    { t: 152, dmg: 8, power: 1, heavy: true, el: 'ice', echo: true, gain: true, fx: ['heavy', 0.1, 1.0], say: [['shatter', 'def']], shake: 0.95, zoom: 0.5, stop: 11 },
    { t: 167, power: 0.5, fx: ['dust', 0, 0.05], say: [['fall', 'def']], shake: 0.5 },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.2], ang: 0, r: 4.4, h: 1.5 }, to: { at: [0.1, 1.3], ang: -0.5, r: 2.7, h: 1.4 } },
    { t: 24, from: { at: [0.1, 1.3], ang: -0.5, r: 2.7, h: 1.4 }, to: { at: [0.4, 0.95], ang: -0.25, r: 3.7, h: 1.9 } },
    { t: 52, from: { at: [0.4, 0.95], ang: -0.25, r: 3.7, h: 1.9 }, to: { at: [0.5, 1.0], ang: 0.45, r: 3.7, h: 1.2 } },
    { t: 104, from: { at: [0.5, 1.0], ang: 0.45, r: 3.7, h: 1.2 }, to: { at: [0.6, 1.5], ang: 0.35, r: 3.8, h: 0.5 } },
    { t: 134, from: { at: [0.6, 1.5], ang: 0.35, r: 3.8, h: 0.5 }, to: { at: [0.4, 1.35], ang: 0.1, r: 3.9, h: 0.75 } },
    { t: 154, from: { at: [0.4, 1.35], ang: 0.1, r: 3.9, h: 0.75 }, to: { at: [0.1, 1.05], ang: 0, r: 4.6, h: 1.6 } },
  ],
};

// Absolute zero: 14 the spear · 36 the blade on the neck · 62 the beam sends him gliding · 97 winter leaves a statue · 117 three shards into it ·
// 152 a heel out of the sky breaks it · 176 the palm
export const scene = {
  name: { en: 'Absolute zero', fa: 'صفر مطلق' }, len: 200,
  hits: [[14, 0.6, 4], [36, 0.8, 5], [62, 1.0, 7], [117, 1.1, 6], [152, 1.5, 12], [176, 1.6, 10]],
  att: [[0, 200, 'fz_zero', 0, 200, 4]], def: [[0, 200, 'fz_statue', 0, 200, 4]],
  move: {
    att: [[0, -0.6, 0, 0], [14, -0.48, 0, 0], [29, -0.5, 0, 0], [36, -0.32, 0, 0], [50, -0.4, 0, 0], [62, -0.5, 0, 0], [84, -0.55, 0, 0], [106, -0.5, 0, 0], [124, -0.35, 0, 0], [131, -0.3, 0, 0], [152, 0.86, 0, 0], [164, 0.92, 0, 0], [176, 1.3, 0, 0], [200, 1.35, 0, 0]],
    def: [[0, 0.5, 0, 0], [13, 0.5, 0, 0], [20, 0.62, 0, 0], [36, 0.58, 0, 0], [62, 0.62, 0, 0], [84, 2.0, 0, 0], [152, 2.0, 0, 0], [160, 2.1, 0, 0], [176, 2.2, 0, 0], [188, 3.3, 0.55, 0], [200, 4.2, 0.6, 0]],
  },
  hide: {}, turn: [], ice: [99, 152],
  shots: [
    { t: 0, cut: true, from: { at: [-0.1, 1.15], ang: 0.75, r: 2.5, h: 1.0 }, to: { at: [0.1, 1.2], ang: 0.45, r: 2.7, h: 1.2 } },
    { t: 28, cut: true, from: { at: [0.1, 1.35], ang: -0.55, r: 2.5, h: 1.7, roll: 0.04 }, to: { at: [0.15, 1.1], ang: -0.35, r: 2.6, h: 1.2 } },
    { t: 54, cut: true, from: { at: [0.2, 0.95], ang: 0.25, r: 3.1, h: 0.5 }, to: { at: [0.75, 1.0], ang: 0.05, r: 4.0, h: 0.6 } },
    { t: 88, cut: true, from: { at: [-0.3, 1.35], ang: 0.95, r: 2.2, h: 1.35 }, to: { at: [0.75, 1.15], ang: 0.4, r: 4.1, h: 1.25 } },
    { t: 104, cut: true, from: { at: [0.9, 1.35], ang: -0.6, r: 3.7, h: 0.9, roll: 0.05 }, to: { at: [1.35, 1.2], ang: -0.45, r: 3.2, h: 0.8 } },
    { t: 129, cut: true, from: { at: [0.7, 1.2], ang: 0.1, r: 4.1, h: 0.4 }, to: { at: [1.4, 1.2], ang: 0.25, r: 3.6, h: 0.5 } },
    { t: 167, cut: true, from: { at: [1.75, 1.2], ang: 0.5, r: 2.5, h: 1.25 }, to: { at: [2.6, 1.15], ang: 0.1, r: 4.0, h: 1.1 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
