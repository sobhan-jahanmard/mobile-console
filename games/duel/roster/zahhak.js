// zahhak: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, FINISHER, COMMON, wakeLow, sp, palm, rise, pillar, routes, base } from './common.js';

const { FP, BP, FK, BK } = BTN;

// Zahhak: the serpent king keeps his rivals at the distance his two serpents can bite and his fists don't have to go. They start slowly
// and come back slowly: whoever gets past the heads and stays close has the better of him
export const char = {
  name: 'ضحاک', nameEn: 'Zahhak', walkF: 2.3, walkB: 1.7, link: [2, 12],
  normals: {
    5: { [FP]: 'jab', [BP]: 'cross', [FK]: 'kick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'lowkick', [BK]: 'sweep' },
    4: { [FP]: 'fang', [BP]: 'rearing', [FK]: 'shin' },
    6: { [BP]: 'verdict', [FK]: 'stepkick', [BK]: 'trample' },
  },
  air: { [FP]: 'apunch', [BP]: 'abite', [FK]: 'akick' },
  wake: { [BP]: 'wakeRise', [FK]: 'wakeLow' },
  dash: { [FK]: 'dashkick' },
  routes: routes(['jab jab2 hook', 'jab cross bothfangs', 'cross crossEnd', 'kick round', 'fang fang2', 'fang fang2 bothfangs', 'verdict verdictEnd', 'stepkick stepEnd', 'shin crossEnd']),
  specials: [sp('DF', FP, 'strike'), sp('BF', FP, 'charge'), sp('DF', BP, 'fountain'), sp('DF', FK, 'crawl'), sp('BF', BP, 'crescent'), sp('DB', BP, 'wrath'), sp('DB', FK, 'plunge', true)],
  moves: {
    ...Object.fromEntries('jab2 hook stepkick shin wakeLow dashatk dashkick'.split(' ').map((k) => [k, base[k]])),
    ult: FINISHER, jab: { ...COMMON.jab, s: 7, r: 12, dmg: 4 }, cross: { ...COMMON.cross, s: 10, r: 16, dmg: 6.5 },
    kick: { ...COMMON.kick, s: 10, r: 18 }, round: { ...COMMON.round, s: 13, r: 22 },
    // The glowing fist
    crossEnd:  { s: 12, a: 4, r: 24, dmg: 8.5, reach: [0.2, 1.2],  h: 'mid',  hs: 0,  bs: 14, push: 1.6, kd: 'knock', fire: true, heavy: true, k: FP },
    verdict:   { s: 19, a: 4, r: 21, dmg: 9,   reach: [0.2, 1.3],  h: 'over', hs: 21, bs: 14, push: 0.8, fire: true, heavy: true },
    verdictEnd:{ s: 13, a: 5, r: 27, dmg: 7.5, reach: [0.1, 1.3],  h: 'mid',  hs: 0,  bs: 15, push: 0.4, kd: 'launch', fire: true, heavy: true, k: BP },
    trample:   { ...COMMON.kick, s: 13, r: 20, dmg: 7.5, push: 2.0, heavy: true },
    stepEnd:   { ...base.cinder, dmg: 8.5, fire: true },
    // The serpents bite: further than any fist
    fang:      { s: 18, a: 4, r: 29, dmg: 3,   reach: [0.25, 1.5], h: 'mid', hs: 13, bs: 7, push: 0.6, fire: true },
    fang2:     { s: 12, a: 4, r: 27, dmg: 3.5, reach: [0.25, 1.7],  h: 'mid', hs: 20, bs: 6, push: 0.7, fire: true, k: FP },
    bothfangs: { s: 13, a: 5, r: 34, dmg: 6.5, reach: [0.2, 1.75],  h: 'mid', hs: 0,  bs: 5, push: 1.7, kd: 'knock', fire: true, heavy: true, k: BK },
    rearing:   { s: 14, a: 5, r: 28, dmg: 8,   reach: [0.1, 1.35],  h: 'mid', hs: 0,  bs: 16, push: 0.4, kd: 'launch', fire: true, heavy: true },
    abite:     { s: 7,  a: 7, r: 0,  dmg: 7.5, reach: [0.15, 1.4],  h: 'air', hs: 18, bs: 10, push: 0.9, air: true, fire: true, heavy: true },
    wakeRise:  { ...base.wakeBlade, dmg: 8 },
    // One serpent flies out to the length of a spear. While it is out, the king stands open
    strike:    { ...palm, s: 22, a: 9, r: 38, dmg: 4, hs: 20, bs: 11, push: 0.4, chip: 1, reach: [0.3, 3], fy: 1.35, fire: true },
    charge:    { ...base.comet, s: 17, r: 28, dmg: 11, reach: [0.2, 1.35], vx: 7.2 },
    // Two pillars of the red light out of the floor under the rival
    fountain:  { ...pillar, s: 26, a: 9, r: 34, dmg: 8, bs: 12, chip: 1, reach: [0.2, 5.4], fire: true },
    // The light leaves his hand as a serpent and runs along the floor
    crawl:     { ...pillar, s: 26, a: 12, r: 36, dmg: 4, bs: 10, chip: 1, reach: [0.2, 3.1], h: 'low', kd: 'trip', crouch: true, fire: true },
    // A crescent drawn round him with the open hand; it cuts on both sides
    crescent:  { s: 17, a: 8, r: 30, dmg: 9, reach: [0, 1.75], h: 'mid', hs: 0, bs: 13, push: 1.5, kd: 'knock', around: true, chip: 1, fire: true, heavy: true },
    wrath:     { ...rise, dmg: 8.5, vx: 0.9, reach: [0, 1.15], fire: true },
    plunge:    { s: 10, a: 27, r: 0, dmg: 8.5, reach: [0.05, 1.2], h: 'air', hs: 0, bs: 14, push: 0.7, kd: 'knock', air: true, dive: -5.5, vx: 3.4, vxFrom: 10, fire: true, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · own: drawn by the fighter's own module
export const proj = {};

// Zahhak: he never touches them. The serpents wind round the chest, lift the rival over his other side, tighten twice and strike them down
export const grab = {
  len: 124, release: 86, down: 14, swap: [15, 41], gap: [[10, 0.86], [38, 0.84], [78, 0.88], [86, 1.05], [104, 1.35], [124, 1.45]],
  beats: [
    { t: 11, power: 0.35, fx: ['hit', 0, 1.25], say: [['grab', 'att']], shake: 0.15 },
    { t: 46, dmg: 3, power: 0.6, el: 'fire', echo: true, fx: ['hit', -0.1, 1.6], shake: 0.3, stop: 5 },
    { t: 64, dmg: 4, power: 0.8, heavy: true, el: 'fire', echo: true, gain: true, fx: ['heavy', -0.1, 1.6], shake: 0.45, zoom: 0.3, stop: 7 },
    { t: 79, swing: 2 },
    { t: 86, dmg: 7, power: 1, heavy: true, el: 'fire', echo: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.9, zoom: 0.4, stop: 9 },
    { t: 88, fx: ['dust', 0, 0.05] },
  ],
};

// The serpents' feast: one bites, the other bites, both wind round the prey and hold it up, and the burning fist comes from below
export const scene = {
  name: { en: "The serpents' feast", fa: 'ضیافت مارها' }, len: 204,
  hits: [[30, 0.7, 5], [52, 0.8, 6], [76, 0.9, 7], [108, 0.5, 3], [140, 1.5, 13], [168, 0.9, 5]],
  att: [[0, 204, 'za_feast', 0, 204, 5]], def: [[0, 204, 'za_prey', 0, 204, 4]],
  move: {
    att: [[0, -0.6, 0, 0], [76, -0.55, 0, 0], [106, -0.5, 0, 0], [128, -0.42, 0, 0], [140, -0.2, 0, 0], [172, -0.3, 0, 0], [204, -0.35, 0, 0]],
    def: [[0, 0.6, 0, 0], [30, 0.6, 0, 0], [54, 0.7, 0, 0], [78, 0.62, 0, 0], [106, 0.55, 0.42, 0], [139, 0.5, 0.46, 0], [152, 0.95, 0.95, 0], [168, 1.35, 0, 0], [204, 1.45, 0, 0]],
  },
  hide: {}, turn: [],
  shots: [
    { t: 0, cut: true, from: { at: [-0.3, 1.45], ang: 0.75, r: 2.3, h: 1.35 }, to: { at: [0.0, 1.35], ang: 0.45, r: 2.4, h: 1.25 } },
    { t: 44, cut: true, from: { at: [0.15, 1.3], ang: -0.65, r: 2.5, h: 1.0, roll: 0.05 }, to: { at: [0.2, 1.3], ang: -0.35, r: 2.6, h: 0.9 } },
    { t: 82, cut: true, from: { at: [0.1, 1.2], ang: 0.5, r: 3.0, h: 0.55 }, to: { at: [0.15, 1.6], ang: 0.2, r: 3.0, h: 0.6, roll: -0.04 } },
    { t: 126, cut: true, from: { at: [0.0, 1.25], ang: -0.5, r: 3.0, h: 0.35, roll: 0.05 }, to: { at: [0.25, 1.65], ang: -0.35, r: 3.5, h: 0.3 } },
    { t: 160, from: { at: [0.3, 1.5], ang: -0.35, r: 3.6, h: 0.35 }, to: { at: [0.3, 1.1], ang: -0.15, r: 4.1, h: 0.9 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
