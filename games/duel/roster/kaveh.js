// kaveh: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { PATH } from './path-kaveh.js';
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, rise, pillar, routes, base } from './common.js';

const { FP, BP, FK, BK } = BTN;

// Kaveh: everything he does he learnt at the anvil. The hammer hangs from a straight arm until it falls; it comes round late and hard, and
// between its blows he works with straight punches, hooks, shoulder and boot. The slowest to come back; what lands hurts and pushes far
export const remade = true;

export const char = {
  name: 'کاوه آهنگر', nameEn: 'Kaveh Ahangar', walkF: 2.2, walkB: 1.65, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'tap', [BP]: 'rivet', [FK]: 'shin' },
    6: { [BP]: 'mallet', [FK]: 'stepkick', [BK]: 'boot' },
  },
  air: { [FP]: 'apunch', [BP]: 'ahammer', [FK]: 'akick' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  routes: routes(['jab jab2 hook', 'jab cross hook', 'cross crossJab crossEnd', 'tap tap2 tapEnd', 'mallet malletEnd', 'stepkick stepEnd', 'kick round', 'shin hook']),
  specials: [sp('DF', FP, 'hurl'), sp('BF', FP, 'lance'), sp('DF', BP, 'quake'), sp('BF', BP, 'ram'), sp('DF', BK, 'mill'), sp('DB', BP, 'temper'), sp('DB', FK, 'dropforge', true)],
  moves: {
    ult: FINISHER,
    // Fists: a long straight left, a left hook, a big right hook round the haft, a left one to the ribs. Then the shoulder
    jab:       { ...COMMON.jab, s: 7, r: 12, dmg: 3.5, reach: [0.2, 1.25] },
    jab2:      { s: 8,  a: 3, r: 13, dmg: 3,   reach: [0.1, 1.15], h: 'high', hs: 16, bs: 8,  push: 0.6, k: FP },
    cross:     { ...COMMON.cross, s: 10, r: 17, dmg: 7, push: 1.2, reach: [0.1, 1.4] },
    crossJab:  { s: 8,  a: 3, r: 14, dmg: 4,   reach: [0.1, 1.25], h: 'mid',  hs: 17, bs: 8,  push: 0.6, k: FP },
    cjab:      { ...COMMON.cjab, s: 6 },
    stepkick:  { s: 13, a: 4, r: 17, dmg: 7,   reach: [0.1, 1.15], h: 'mid',  hs: 19, bs: 11, push: 1.0, vx: 2.6 },
    dashatk:   { ...COMMON.dashatk, s: 8, r: 18, reach: [0.1, 1.2], heavy: true },
    // The hammer in one hand, the other holds the iron
    hook:      { s: 11, a: 3, r: 21, dmg: 8,   reach: [0.2, 1.3],  h: 'mid',  hs: 22, bs: 12, push: 1.4, fire: true, heavy: true, k: BP },
    crossEnd:  { s: 11, a: 4, r: 22, dmg: 7.5, reach: [0.2, 1.3],  h: 'mid',  hs: 0,  bs: 13, push: 1.6, kd: 'knock', fire: true, heavy: true, k: BP },
    // Two light strokes and a full one, the rhythm of the smithy
    tap:       { s: 11, a: 3, r: 18, dmg: 4.5, reach: [0.2, 1.45],  h: 'mid',  hs: 18, bs: 9,  push: 0.6, fire: true },
    tap2:      { s: 9,  a: 3, r: 18, dmg: 3.5, reach: [0.2, 1.45],  h: 'mid',  hs: 19, bs: 9,  push: 0.6, fire: true, k: FP },
    tapEnd:    { s: 14, a: 4, r: 27, dmg: 8.5, reach: [0.2, 1.55], h: 'mid',  hs: 0,  bs: 13, push: 1.5, kd: 'knock', fire: true, heavy: true, k: FP },
    // The hammer swings through from behind on a straight arm, the face of it comes up under the chin
    rivet:     { s: 15, a: 4, r: 31, dmg: 9,   reach: [0.1, 1.25], h: 'mid',  hs: 0,  bs: 16, push: 0.4, fy: 1.5, kd: 'launch', fire: true, heavy: true },
    // The hammer goes once round the shoulder on a straight arm, and swings back up from below
    mallet:    { s: 19, a: 4, r: 23, dmg: 10,  reach: [0.2, 1.65],  h: 'over', hs: 22, bs: 15, push: 0.9, fire: true, heavy: true },
    malletEnd: { s: 15, a: 5, r: 28, dmg: 9,   reach: [0.2, 1.65], h: 'mid',  hs: 0,  bs: 14, push: 2.0, kd: 'knock', fire: true, heavy: true, k: BP },
    upper:     { ...COMMON.upper, s: 12, r: 30, dmg: 11, reach: [0.1, 1.15], fire: true },
    lowkick:   { s: 10, a: 4, r: 16, dmg: 4.5, reach: [0.25, 1.35], h: 'low', hs: 15, bs: 8,  push: 0.7, crouch: true },
    // Slow and wide: the hammer goes once round over the floor, from behind his right side to his left
    sweep:     { ...COMMON.sweep, s: 21, a: 6, r: 32, dmg: 9.5, reach: [0.2, 1.6], push: 0.9, fire: true },
    ahammer:   { s: 8,  a: 7, r: 0,  dmg: 8,   reach: [0.15, 1.3], h: 'air',  hs: 18, bs: 11, push: 0.9, air: true, fire: true, heavy: true },
    apunch:    { ...COMMON.apunch, s: 5 },
    wakeRise:  { ...wakeHigh, s: 8, r: 25, dmg: 9, reach: [0.1, 1.25], fire: true },
    wakeLow:   { ...wakeLow, s: 9, r: 23, dmg: 7, reach: [0.2, 1.45] },
    // Boots
    kick:      { ...COMMON.kick, s: 11, a: 4, r: 18, dmg: 7, push: 1.4, fy: 0.95 },
    round:     { s: 14, a: 4, r: 22, dmg: 9,   reach: [0.25, 1.25], h: 'mid', hs: 21, bs: 12, push: 0.9, fy: 1.1, heavy: true },
    akick:     { ...COMMON.akick, s: 8 },
    shin:      { s: 10, a: 3, r: 16, dmg: 5,   reach: [0.25, 1.25], h: 'low', hs: 16, bs: 9,  push: 0.6 },
    stepEnd:   { s: 12, a: 4, r: 24, dmg: 9,   reach: [0.25, 1.4], h: 'mid',  hs: 0,  bs: 14, push: 1.7, fy: 1.05, kd: 'knock', heavy: true, k: BK },
    boot:      { ...COMMON.kick, s: 14, a: 4, r: 21, dmg: 8, push: 2.4, fy: 1.2, heavy: true },
    // R2 at the last moment: the blow rings on the hammer, the haft comes up under the chin
    riposte:   { s: 15, a: 4, r: 24, dmg: 8,   reach: [0, 1.6], h: 'mid', hs: 0, bs: 10, push: 0.5, kd: 'launch', fire: true, heavy: true, inv: [0, 15] },
    // ---- specials
    // The spear of the Derafsh comes over his shoulder and flies; it is on his back again once it has burnt out
    hurl:      { s: 24, a: 1, r: 26, proj: 'derafsh', heavy: true },
    // Drawn from the back and held by its end: one thrust with the whole length of it, and back over the shoulder
    lance:     { s: 18, a: 5, r: 30, dmg: 7, reach: [0.2, 2.4], h: 'mid', hs: 22, bs: 11, push: 1.5, chip: 1, fy: 1.35, fire: true, heavy: true },
    // The hammer on the floor: a low wave runs forward
    quake:     { ...pillar, s: 26, r: 37, dmg: 7, bs: 9, chip: 1, reach: [0.1, 2.9], h: 'low', kd: 'trip' },
    // A heavy run, then the shoulder. What is thrown at head height goes over him
    ram:       { ...base.comet, s: 20, r: 27, dmg: 12.5, reach: [0.1, 1.25], vx: 6.8, vxFrom: 5, crouch: true, fire: false },
    mill:      { ...base.whirl, s: 20, r: 32, dmg: 6, push: 1.0 },
    temper:    { ...rise, dmg: 11, vx: 0.9, fire: true },
    dropforge: { s: 11, a: 26, r: 0, dmg: 9, reach: [0.05, 1.15], h: 'air', hs: 0, bs: 15, push: 0.6, kd: 'knock', air: true, dive: -6, fire: true, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  derafsh: { speed: 12.5, y: 1.3, dmg: 6, hs: 20, bs: 12, push: 0.9, h: 'mid', life: 48, stop: 6, own: true },
};

// R1: the salto. Both arms round the waist, the haft behind the rival's back; he lifts him off the floor, arches back over his own heels and turns over in the
// air: the rival lands on his back on the anvil that rose behind him. He stands up, holds him with the tongs and strikes three times, the third sends the
// victim off (lines and clips: art/moves11/kh_grab.py)
export const grab = {
  len: PATH.len, release: 138, down: 14, path: PATH, grip: [[6, 0, 0], [12, 0, 0.85], [26, 0, 1.09], [36, 0, 1.35], [46, 0, 1.25], [50, 0, 0.66], [138, 0, 0.66], [162, 0, 0]],
  beats: [
    { t: 12, power: 0.4, fx: ['hit', 0, 1.0], say: [['grab', 'att']], shake: 0.2, stop: 3 },
    { t: 34, swing: 2 },
    { t: 50, dmg: 4, power: 1, heavy: true, el: 'fire', echo: true, fx: ['heavy', 0, 0.72], say: [['fall', 'def']], shake: 0.8, zoom: 0.4, stop: 9 },
    { t: 86, dmg: 1, power: 0.6, el: 'fire', echo: true, gain: true, fx: ['heavy', -0.05, 0.95], shake: 0.35, stop: 5 },
    { t: 104, dmg: 2, power: 0.7, el: 'fire', echo: true, fx: ['heavy', -0.05, 0.95], shake: 0.4, stop: 6 },
    { t: 128, swing: 2 },
    { t: 138, dmg: 7, power: 1, heavy: true, el: 'fire', echo: true, fx: ['heavy', 0, 0.95], say: [['fall', 'def']], shake: 1, zoom: 0.5, stop: 11 },
    { t: 162, power: 0.4, fx: ['dust', 0, 0.05], say: [['fall', 'def']], shake: 0.4 },
  ],
  // close on the lock, wide and low for the arch, then round to the anvil, low while the hammer goes up, and after the victim
  shots: [
    { t: 0, from: { at: [0.0, 1.15], ang: 0.1, r: 4.0, h: 1.3 }, to: { at: [-0.1, 1.05], ang: 0.25, r: 3.2, h: 0.9 } },
    { t: 27, from: { at: [-0.3, 1.2], ang: 0.2, r: 4.0, h: 0.65 }, to: { at: [-0.85, 1.05], ang: -0.1, r: 3.9, h: 0.7 } },
    { t: 58, from: { at: [-0.85, 1.05], ang: -0.1, r: 3.9, h: 0.8 }, to: { at: [-0.82, 1.05], ang: -0.55, r: 3.0, h: 1.25 } },
    { t: 108, from: { at: [-0.82, 1.05], ang: -0.55, r: 3.0, h: 1.2 }, to: { at: [-0.78, 1.4], ang: -0.3, r: 3.7, h: 0.4, roll: 0.04 } },
    { t: 138, from: { at: [-0.78, 1.3], ang: -0.3, r: 3.7, h: 0.4, roll: 0.04 }, to: { at: [-1.42, 1.05], ang: 0, r: 4.7, h: 1.4 } },
  ],
};

// While the iron is hot: haft, shoulder, two swings of the hammer that follow each other, one on the bent back, then he turns once with the
// whole weight at the end of his arms and sends the rival away. Before that the Derafsh is torn out of the floor where it stood, and after the last blow it comes down beside him
export const scene = {
  name: { en: 'While the iron is hot', fa: 'تا تنور داغ است' }, len: 190,
  hits: [[16, 0.6, 5], [38, 0.7, 6], [62, 0.9, 7], [80, 0.9, 7], [106, 1.1, 9], [154, 1.6, 14]],
  att: [[0, 190, 'kh_forge', 0, 190, 4]], def: [[0, 190, 'kh_iron', 0, 190, 4]],
  move: {
    att: [[0, -0.5, 0, 0], [16, -0.42, 0, 0], [30, -0.42, 0, 0], [38, -0.2, 0, 0], [52, -0.3, 0, 0], [106, -0.3, 0, 0], [122, -0.42, 0, 0], [154, -0.3, 0, 0], [190, -0.3, 0, 0]],
    def: [[0, 0.5, 0, 0], [16, 0.5, 0, 0], [37, 0.52, 0, 0], [54, 0.72, 0, 0], [106, 0.72, 0, 0], [153, 0.72, 0, 0], [172, 1.7, 1.15, 0], [190, 2.5, 0.7, 0]],
  },
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [0.1, 1.15], ang: 0.75, r: 2.5, h: 1.1 }, to: { at: [0.15, 1.2], ang: 0.45, r: 2.4, h: 1.2 } },
    { t: 48, cut: true, from: { at: [0.2, 1.2], ang: -0.65, r: 2.9, h: 0.8, roll: 0.05 }, to: { at: [0.25, 1.2], ang: -0.35, r: 2.8, h: 0.95 } },
    { t: 92, cut: true, from: { at: [0.2, 1.25], ang: 0.6, r: 2.9, h: 0.45 }, to: { at: [0.3, 1.0], ang: 0.35, r: 2.7, h: 0.5 } },
    { t: 112, cut: true, home: 2.3, from: { at: [0.1, 1.45], ang: 0.22, r: 4.3, h: 1.0 }, to: { at: [0.1, 1.8], ang: 0.12, r: 4.1, h: 0.7 } },      // the Derafsh leaves its place
    { t: 133, cut: true, from: { at: [0.0, 1.1], ang: -0.2, r: 3.6, h: 1.3 }, to: { at: [0.2, 1.1], ang: 0.1, r: 3.5, h: 0.7, roll: -0.04 } },
    { t: 156, from: { at: [0.3, 1.25], ang: 0.1, r: 3.6, h: 0.5 }, to: { at: [0.35, 1.35], ang: 0.3, r: 4.2, h: 0.55 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
