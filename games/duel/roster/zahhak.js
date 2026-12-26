// zahhak: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeHigh, wakeLow, sp, palm, rise, pillar, routes, base } from './common.js';
import { PATH } from './path-zahhak.js';

const { FP, BP, FK, BK } = BTN;
export const remade = true;       // held to tests/roster.test.mjs

// Zahhak: the serpent king. His two serpents bite further than any fist, and up close he strikes with the whole weight of his body while they bite along.
// He is slower on his feet than the others, and what he misses costs him: whoever makes him strike the air has the better of him.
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
  routes: routes(['jab jab2 hook lift', 'jab jab2 round', 'jab cross bothfangs', 'cross crossEnd', 'cross cross2 slam', 'kick round', 'kick kick2 kickEnd', 'round scissor',
    'fang fang2 bothfangs', 'fang fang2 coil', 'verdict verdictEnd', 'verdict stomp', 'stepkick stepEnd', 'stepkick kick2 kickEnd', 'shin crossEnd', 'shin lift', 'cjab lowkick sweep']),
  specials: [sp('DF', FP, 'loose'), sp('DB', FP, 'strike'), sp('BF', FP, 'charge'), sp('DF', BP, 'fountain'), sp('DF', FK, 'crawl'), sp('BF', BP, 'crescent'), sp('DB', BP, 'wrath'), sp('DB', FK, 'plunge', true)],
  moves: {
    // He stands where he is: the throne comes down behind him, he sits, and whom his hand can reach from there is lifted off the floor
    ult: { ...FINISHER, s: 26, a: 6, r: 36, ult: 'seat', far: 3 },
    // The heel of the hand with a step behind it, and the left serpent bites along; then the claw of the other hand, and the right one
    jab:       { s: 7,  a: 3, r: 12, dmg: 4, reach: [0.2, 1.15],  h: 'high', hs: 14, bs: 8,  push: 0.6, ...snake },
    jab2:      { s: 8,  a: 3, r: 14, dmg: 4,   reach: [0.2, 1.2], h: 'high', hs: 17, bs: 8,  push: 0.6, ...snake, k: FP },
    hook:      { s: 11, a: 4, r: 21, dmg: 7, reach: [0.2, 1.35],  h: 'mid',  hs: 22, bs: 12, push: 0.8, ...snake, heavy: true, k: BP },
    // Both claws scoop him up, and the serpents carry him on
    lift:      { s: 12, a: 5, r: 26, dmg: 7, reach: [0.1, 1.3],  h: 'mid',  hs: 0,  bs: 14, push: 0.4, kd: 'launch', ...snake, heavy: true, k: BP },
    // The back of the hand, slow and full of contempt
    cross:     { s: 11, a: 3, r: 17, dmg: 7,   reach: [0.2, 1.2],  h: 'mid',  hs: 20, bs: 11, push: 0.7, fire: true, heavy: true },
    // The elbow after it, and then both fists from above
    cross2:    { s: 11, a: 3, r: 19, dmg: 5.5, reach: [0.2, 1.15], h: 'mid',  hs: 21, bs: 11, push: 0.6, heavy: true, k: BP },
    slam:      { s: 15, a: 4, r: 27, dmg: 8.5, reach: [0.1, 1.35], h: 'mid',  hs: 0,  bs: 15, push: 0.6, kd: 'trip', ...snake, heavy: true, k: BP },
    crossEnd:  { s: 12, a: 4, r: 24, dmg: 7.5,   reach: [0.2, 1.25], h: 'mid',  hs: 0,  bs: 14, push: 1.7, kd: 'knock', fire: true, heavy: true, k: FP },
    kick:      { s: 11, a: 4, r: 17, dmg: 7, reach: [0.25, 1.35], h: 'mid',  hs: 20, bs: 11, push: 1.0 },
    // The heel of the other foot, and once round with the back of the fist
    kick2:     { s: 12, a: 4, r: 18, dmg: 5.5, reach: [0.25, 1.45], h: 'mid',  hs: 21, bs: 11, push: 0.9, k: FK },
    kickEnd:   { s: 14, a: 4, r: 26, dmg: 8, reach: [0.2, 1.55], h: 'mid',  hs: 0,  bs: 13, push: 1.8, kd: 'knock', ...snake, heavy: true, k: BK },
    // He turns his back: nobody sees them come over his shoulders
    round:     { s: 14, a: 4, r: 23, dmg: 8, reach: [0.2, 1.5],  h: 'mid',  hs: 24, bs: 12, push: 1.0, ...snake, heavy: true },
    // His arms cut across each other like shears, a serpent from either side
    scissor:   { s: 13, a: 4, r: 26, dmg: 7.5, reach: [0.2, 1.6], h: 'mid',  hs: 0,  bs: 13, push: 1.8, kd: 'knock', ...snake, heavy: true, k: BK },
    cjab:      { s: 6,  a: 3, r: 12, dmg: 3,   reach: [0.2, 1.05], h: 'mid',  hs: 14, bs: 7,  push: 0.5, ...snake, crouch: true },
    // From the throne: the finger, the floor, the reins
    upper:     { s: 11, a: 5, r: 29, dmg: 9.5,  reach: [0.1, 1.1],  h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', ...snake, heavy: true },
    lowkick:   { s: 9,  a: 3, r: 14, dmg: 4.5,   reach: [0.25, 1.4], h: 'low',  hs: 16, bs: 8,  push: 0.4, ...snake, crouch: true, k: FK },
    // Reins round the ankles
    sweep:     { s: 14, a: 5, r: 27, dmg: 6.5,   reach: [0.25, 1.5], h: 'low',  hs: 0,  bs: 13, push: 0.3, kd: 'trip', ...snake, crouch: true, heavy: true, k: BK },
    shin:      { s: 10, a: 4, r: 16, dmg: 4.5,   reach: [0.25, 1.2], h: 'low',  hs: 17, bs: 9,  push: 0.4 },
    verdict:   { s: 20, a: 4, r: 21, dmg: 8.5,   reach: [0.2, 1.3],  h: 'over', hs: 21, bs: 14, push: 0.8, fire: true, heavy: true },
    verdictEnd:{ s: 13, a: 5, r: 27, dmg: 7, reach: [0.1, 1.3],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', ...snake, heavy: true, k: BP },
    // Down with it: his foot, and the floor answers
    stomp:     { s: 13, a: 4, r: 25, dmg: 7.5, reach: [0.1, 1.45], h: 'low',  hs: 0,  bs: 13, push: 0.4, kd: 'trip', fire: true, heavy: true, k: BK },
    stepkick:  { s: 12, a: 4, r: 16, dmg: 6, reach: [0.25, 1.4], h: 'mid', hs: 21, bs: 11, push: 1.0, vx: 2.2 },
    stepEnd:   { s: 13, a: 4, r: 27, dmg: 7.5,   reach: [0.2, 1.6],  h: 'mid',  hs: 0,  bs: 12, push: 1.8, kd: 'knock', ...snake, heavy: true, k: BK },
    // Seated in the air on his own serpents
    trample:   { s: 15, a: 4, r: 24, dmg: 7.5,   reach: [0.25, 1.4], h: 'mid',  hs: 20, bs: 12, push: 2.1, fire: true, heavy: true },
    // The serpents alone: further than any fist
    fang:      { s: 17, a: 4, r: 28, dmg: 3.5,   reach: [0.25, 1.7], h: 'mid',  hs: 18, bs: 7,  push: 0.6, ...snake },
    fang2:     { s: 12, a: 4, r: 24, dmg: 4, reach: [0.25, 1.8], h: 'mid', hs: 21, bs: 6,  push: 0.7, ...snake, k: FP },
    bothfangs: { s: 13, a: 5, r: 31, dmg: 5.5, reach: [0.2, 1.85],  h: 'mid',  hs: 0,  bs: 8,  push: 1.7, kd: 'knock', ...snake, heavy: true, k: BK },
    // Both serpents take hold of him and drag him to the king's fists
    coil:      { s: 13, a: 4, r: 24, dmg: 3.5, reach: [0.2, 1.95], h: 'mid',  hs: 34, bs: 8,  push: 0, pull: 0.9, ...snake, heavy: true, k: BP },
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

// Zahhak: the serpents take a wrist and an ankle. Five times he strikes the rival against the floor, faster every time and the last time from high above, on the back
// and on the belly in turn; then over his own head and away behind him, turning in the air. He looks where it lands and turns round
export const grab = {
  len: PATH.len, down: 8, path: PATH, room: [2.3, 1.2], light: { edge: 1.4, hall: 0.7 },
  beats: [
    { t: 10, dmg: 1, power: 0.45, fx: ['hit', 0, 1.2], say: [['grab', 'att']], shake: 0.2, stop: 4 },
    { t: 27, swing: 1 },
    { t: 34, dmg: 2, power: 0.75, heavy: true, el: 'fire', echo: true, gain: true, fx: ['slam', 0, 0.1], shake: 0.55, zoom: 0.2, stop: 6 },
    { t: 46, swing: 1 },
    { t: 53, dmg: 2, power: 0.8, heavy: true, el: 'fire', echo: true, fx: ['slam', 0, 0.1], shake: 0.6, zoom: 0.2, stop: 6 },
    { t: 63, swing: 2 },
    { t: 70, dmg: 2, power: 0.85, heavy: true, el: 'fire', echo: true, fx: ['slam', 0, 0.1], shake: 0.65, zoom: 0.25, stop: 6 },
    { t: 78, swing: 2 },
    { t: 85, dmg: 2, power: 0.9, heavy: true, el: 'fire', echo: true, fx: ['slam', 0, 0.1], shake: 0.7, zoom: 0.25, stop: 7 },
    { t: 101, swing: 2 },
    { t: 108, dmg: 3.5, power: 1, heavy: true, el: 'fire', echo: true, gain: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 1, zoom: 0.45, stop: 12 },
    { t: 122, swing: 2 },
    { t: 166, dmg: 3, power: 0.85, heavy: true, echo: true, fx: ['dust', 0, 0.05], say: [['fall', 'def']], shake: 0.6, stop: 5 },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.2], ang: 0, r: 4.4, h: 1.5 }, to: { at: [0.1, 1.25], ang: 0.35, r: 4.2, h: 0.95 } },
    { t: 24, from: { at: [0.1, 1.25], ang: 0.35, r: 4.2, h: 0.95 }, to: { at: [0.2, 1.35], ang: 0.25, r: 4.9, h: 0.75 } },
    { t: 74, from: { at: [0.2, 1.35], ang: 0.25, r: 4.9, h: 0.75 }, to: { at: [0.1, 1.85], ang: 0.1, r: 6.1, h: 0.6 } },
    { t: 114, from: { at: [0.1, 1.85], ang: 0.1, r: 6.1, h: 0.6 }, to: { at: [-1.1, 1.9], ang: -0.08, r: 6.7, h: 1.0 } },
    { t: 146, from: { at: [-1.1, 1.9], ang: -0.08, r: 6.7, h: 1.0 }, to: { at: [-1.7, 1.1], ang: 0, r: 5.6, h: 1.5 } },
  ],
};

// The dragon of Ahriman. From his throne he lifts the rival and spreads arms and legs like a cross; the two serpents leave his shoulders and become one dragon.
// It winds round the rival, eats the head, and goes back to him. All places are measured from him, who does not get up before it is over
export const scene = {
  name: { en: 'The dragon of Ahriman', fa: 'اژدهای اهریمن' }, len: 246, room: [0.9, 2.6], from: [1.8, 2, 34],
  hits: [[6, 0.6, 4, 1.1], [56, 0.7, 5, 1.4], [70, 0.85, 6, 1.4], [132, 0.7, 4, 1.3], [148, 0.8, 5, 1.4], [168, 1.6, 14, 2.1], [204, 1, 6, 0.2]],
  say: [[93, 'roar', 'att'], [168, 'bite', 'att'], [206, 'fall', 'def']],
  att: [[0, 246, 'za_feast', 0, 246, 3]], def: [[0, 246, 'za_prey', 0, 246, 4]],
  move: { att: [[0, 0, 0, 0], [246, 0, 0, 0]], def: [[0, 1.8, 0, 0], [246, 1.8, 0, 0]] },
  hide: {}, turn: [], apart: 0.6,
  shots: [
    { t: 0, cut: true, from: { at: [0.8, 1.15], ang: 0.25, r: 4.7, h: 1.0 }, to: { at: [0.95, 1.35], ang: 0.08, r: 4.7, h: 0.8 } },
    { t: 46, cut: true, from: { at: [1.75, 1.72], ang: -0.5, r: 3.7, h: 1.2 }, to: { at: [1.75, 1.76], ang: -0.25, r: 3.4, h: 1.35 } },
    { t: 76, cut: true, from: { at: [-0.05, 1.45], ang: 0.55, r: 3.1, h: 0.75 }, to: { at: [0.1, 1.95], ang: 0.35, r: 4.3, h: 0.55 } },
    { t: 106, cut: true, from: { at: [0.95, 1.55], ang: 0.15, r: 5.2, h: 1.1 }, to: { at: [1.1, 1.65], ang: -0.25, r: 4.6, h: 1.3 } },
    { t: 154, cut: true, from: { at: [1.7, 2.1], ang: -0.55, r: 3.4, h: 1.3 }, to: { at: [1.75, 2.1], ang: -0.4, r: 3.0, h: 1.2 } },
    { t: 187, cut: true, from: { at: [0.9, 1.2], ang: 0.1, r: 5.0, h: 0.8 }, to: { at: [0.6, 1.2], ang: 0.25, r: 4.6, h: 0.9 } },
    { t: 216, cut: true, from: { at: [-0.1, 1.35], ang: 0.5, r: 2.9, h: 1.0 }, to: { at: [0.05, 1.25], ang: 0.3, r: 3.7, h: 1.0 } },
  ],
  blow: { dmg: 30, kd: 'floor', push: 0 },
};
