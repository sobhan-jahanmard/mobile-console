// dancer: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeLow, sp, palm, rise, routes, base, STAGGER, TUMBLE, LYING } from './common.js';

const { FP, BP, FK, BK } = BTN;

// Ember Dancer: quick, always turning, with a long reach from the two burning rings; pays for it with slow ends of his spins.
// He shares clips with Ember, but the buttons, the strings and the specials are his own
export const char = {
  name: 'رقصنده‌ی اخگر', nameEn: 'Ember Dancer', walkF: 2.55, walkB: 1.95, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'qlow' },
    4: { [FP]: 'arc', [BP]: 'rising', [FK]: 'flipkick', [BK]: 'sweep' },
    6: { [BP]: 'crown', [FK]: 'stepkick', [BK]: 'shin' },
  },
  air: { [FP]: 'apunch', [BP]: 'astab', [FK]: 'akick', [BK]: 'aspin' },
  wake: { [BP]: 'wakeRing', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick', [BK]: 'dashsweep' },
  routes: routes(['jab cross twirl', 'jab jab2 hook', 'cross crossJab crossEnd', 'cross round twirl', 'kick kick2 shinRise', 'round twirl', 'arc arcKick arcEnd', 'arc arcKick shinRise',
    'crown jab jab2', 'stepkick stepEnd', 'shin shinHand shinRise', 'qlow twirl']),
  specials: [sp('BF', FP, 'orbit'), sp('DF', FP, 'roll'), sp('DF', FK, 'breath'), sp('BF', BP, 'spin'), sp('DF', BK, 'carousel'), sp('DB', BP, 'sunrise'), sp('DB', FK, 'skyfall', true)],
  moves: {
    ...Object.fromEntries('jab2 hook crossJab qlow flipkick stepkick shin astab wakeLow dashatk kick2 dashkick dashsweep'.split(' ').map((k) => [k, base[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, r: 12, dmg: 4 }, cross: { ...COMMON.cross, dmg: 5 },
    crossEnd: { ...base.emberFist }, rising: { ...base.risesword, dmg: 8 }, wakeRing: { ...base.wakeBlade },
    // Blows with a ring: longer than a fist, shorter than a sword
    arc:      { s: 9,  a: 4, r: 17, dmg: 5.5, reach: [0.2, 1.3],  h: 'mid',  hs: 17, bs: 10, push: 0.7, fire: true },
    arcKick:  { ...base.cutkick, dmg: 6 }, arcEnd: { ...base.cutkick2, dmg: 7 },
    crown:    { s: 17, a: 4, r: 18, dmg: 8,   reach: [0.2, 1.35], h: 'over', hs: 19, bs: 12, push: 0.8, fire: true, heavy: true },
    stepEnd:  { ...base.cinder, dmg: 8 },
    shinHand: { ...base.shinFist, dmg: 5 },
    shinRise: { s: 12, a: 5, r: 27, dmg: 7,   reach: [0.1, 1.3],  h: 'mid',  hs: 0,  bs: 16, push: 0.4, kd: 'launch', fire: true, heavy: true, k: BP },
    twirl:    { s: 12, a: 6, r: 28, dmg: 7.5, reach: [0.1, 1.5],  h: 'mid',  hs: 0,  bs: 13, push: 1.5, kd: 'knock', fire: true, heavy: true, around: true, k: BK },
    aspin:    { s: 8,  a: 10, r: 0, dmg: 7.5, reach: [0.1, 1.2],  h: 'air',  hs: 18, bs: 10, push: 1.0, air: true, heavy: true },
    // A ring flies out and comes back, one hit on each way
    orbit:    { ...palm, s: 22, a: 31, r: 26, dmg: 2.5, hs: 16, push: 0.35, h: 'high', hits: [38], chip: 1, reach: [0, 3.2], returning: true, fire: true },
    // A burning ring rolls along the floor (low)
    roll:     { s: 21, a: 1, r: 30, proj: 'hoop', crouch: true },
    // Fire out of the mouth
    breath:   { ...base.palm, s: 20, a: 14, r: 44, dmg: 6.5, hs: 17, push: 0.5, reach: [0.2, 1.75], fy: 1.4 },
    spin:     { s: 15, a: 8, r: 27, dmg: 10, reach: [0.1, 1.35],  h: 'mid',  hs: 0,  bs: 13, push: 1.4, kd: 'knock', vx: 6.4, vxFrom: 7, fire: true, heavy: true },
    carousel: { ...base.whirl, dmg: 5.5 },
    sunrise:  { ...rise, dmg: 10, vx: 1.3, vy: 5.8, fire: true },
    skyfall:  { s: 9, a: 28, r: 0, dmg: 8, reach: [0.05, 1.1], h: 'air', hs: 0, bs: 14, push: 0.7, kd: 'knock', air: true, dive: -5, vx: 4.2, vxFrom: 9, fire: true, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {
  hoop:     { speed: 6.6, y: 0.3, dmg: 6, hs: 0, bs: 14, push: 0.5, h: 'low', kd: 'trip', life: 64, stop: 5 },
};

// An axe blow out of a short hold
// Round about: he turns the opponent past him like a partner and throws them out of the spin, in a burst of fire
export const grab = {
  len: 84, release: 40, down: 14, swap: [8, 36], gap: [[8, 0.8], [30, 0.72], [40, 0.8], [62, 1.7], [84, 1.8]],
  beats: [
    { t: 22, swing: 1 },
    { t: 40, dmg: 9, power: 0.8, heavy: true, el: 'fire', echo: true, gain: true, fx: ['heavy', 0.1, 1.1], shake: 0.6, zoom: 0.4, stop: 6 },
    { t: 60, dmg: 5, power: 0.8, heavy: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.7, stop: 4 },
  ],
};

// Last dance: three blows on the beat, a spiral of fire that holds the victim in the air, and both rings into the floor
export const scene = {
  name: { en: 'Last dance', fa: 'آخرین رقص' }, len: 196,
  hits: [[35, 0.7, 5], [53, 0.8, 6], [83, 1, 8], [106, 0.5, 2], [122, 0.5, 2], [138, 0.5, 2], [158, 1.4, 12]],
  att: [[0, 88, 'ul01_dance_of_embers', 0, 88, 5], [88, 158, 'sp07_ring_of_fire', 0, 70, 8], [158, 196, 'sp07_ring_of_fire', 70, 90, 0]],
  def: [[0, 34, STAGGER, 0, 24, 4], [34, 52, 'rx02_hit_heavy', 0, 20, 2], [52, 83, 'rx02_hit_heavy', 0, 34, 2], [83, 107, 'rx05_launch', 0, 24, 2], [107, 158, TUMBLE, 0, 'loop', 4], [158, 196, LYING, 0, 'loop', 4]],
  move: {
    att: [[0, -0.55, 0, 0], [35, -0.5, 0, 0], [83, -0.45, 0, 0], [110, -0.85, 0, 0], [150, -0.75, 0, 0], [158, -0.55, 0, 0], [196, -0.6, 0, 0]],
    def: [[0, 0.5, 0, 0], [35, 0.5, 0, 0], [60, 0.68, 0, 0], [83, 0.7, 0, 0], [108, 0.85, 0.7, 0], [152, 0.85, 0.85, 0], [160, 0.85, 0, 0], [196, 0.85, 0, 0]],
  },
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [-0.1, 1.25], ang: -0.8, r: 2.6, h: 1.1 }, to: { at: [0.05, 1.2], ang: -0.3, r: 2.7, h: 1.2 } },
    { t: 44, cut: true, from: { at: [0.1, 1.15], ang: 0.6, r: 2.8, h: 0.6, roll: 0.05 }, to: { at: [0.2, 1.1], ang: 0.3, r: 2.7, h: 0.8 } },
    { t: 84, cut: true, from: { at: [0.2, 1.0], ang: 0.35, r: 3.3, h: 0.5 }, to: { at: [0.2, 1.7], ang: -0.35, r: 4.0, h: 0.8, roll: -0.05 } },
    { t: 146, cut: true, from: { at: [0.1, 1.5], ang: -0.55, r: 3.4, h: 1.5 }, to: { at: [0.15, 0.7], ang: -0.35, r: 3.5, h: 0.7 } },
    { t: 168, from: { at: [0.15, 0.7], ang: -0.35, r: 3.5, h: 0.7 }, to: { at: [0.1, 0.95], ang: -0.15, r: 4.1, h: 1.0 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
