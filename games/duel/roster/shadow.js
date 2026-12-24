// shadow: his whole table. char: buttons, strings, blows · proj: what he throws · grab: R1 · scene: L1. What each field means: ../sim.js, ../grabs.js, ../scenes.js
import { BTN, STREET, FINISHER, STRIKES, wakeHigh, wakeLow, sp, pull, rise, pillar, routes, STAGGER, TUMBLE, LYING } from './common.js';
import { PATH } from './path-shadow.js';

const { FP, BP, FK, BK } = BTN;

export const remade = true;

// Undead Hashashin: a dead man who stands bolt upright and does not move, until the arms whip. Long and late: his blows start slower than those of the
// living one but reach further. He never comes alone: his shadows run beside him and ahead of him
export const char = {
  ...STREET, name: 'حشاشین نامیرا', nameEn: 'Undead Hashashin',
  normals: {
    5: { [FP]: 'jab', [BP]: 'straight', [FK]: 'fkick', [BK]: 'round' },
    2: { [FP]: 'cjab', [BP]: 'upper', [FK]: 'bootslide', [BK]: 'lowsickle' },
    4: { [FP]: 'longpoke', [BP]: 'darkpush', [FK]: 'lowslice', [BK]: 'sweep' },
    6: { [BP]: 'turnchop', [BK]: 'sneakkick' },
  },
  air: { [FP]: 'apunch', [BP]: 'asickle', [FK]: 'akick', [BK]: 'akick' },
  wake: { [BP]: 'wakeSickle', [FK]: 'wakeHeel' },
  dash: { [FK]: 'bootslide', [BK]: 'dashchop' },
  routes: routes(['jab jab2 duskwheel', 'jab jab2 straight', 'jab jab2 fkick', 'fkick twist', 'bootslide nightrise', 'longpoke twin straight', 'straight jab2 straight',
    'turnchop straight jab2 straight', 'lowslice twin']),
  specials: [sp('DU', 0, 'portal'), sp('BF', BP, 'tackle'), sp('DB', BK, 'eclipse'), sp('BF', FP, 'wail'),
    sp('DB', FP, 'tether'), sp('DB', BP, 'toss'), sp('BF', FK, 'shslide'), sp('DB', BK, 'dive', true)],
  moves: {
    ult: FINISHER, throw: STRIKES.throw, apunch: { ...STRIKES.apunch }, akick: { ...STRIKES.akick },
    // The dead arm like a whip, there and back again
    jab:      { s: 7,  a: 3, r: 12, dmg: 4,   reach: [0.2, 1.08],  h: 'high', hs: 15, bs: 10,  push: 0.5, stop: 3 },
    jab2:     { s: 8,  a: 3, r: 14, dmg: 4,   reach: [0.2, 1.08],  h: 'high', hs: 16, bs: 10,  push: 0.5, stop: 3, k: FP },
    // A claw torn down through him
    straight: { s: 12, a: 3, r: 18, dmg: 6.5, reach: [0.2, 1.1],   h: 'mid',  hs: 21, bs: 12, push: 0.8, stop: 5, heavy: true },
    // The leg of a hanged man
    fkick:    { s: 11, a: 3, r: 17, dmg: 6,   reach: [0.25, 1.3],  h: 'mid',  hs: 19, bs: 11, push: 0.9, stop: 4 },
    // The body turns, the head stays behind
    round:    { s: 17, a: 4, r: 23, dmg: 8.5, reach: [0.3, 1.45],  h: 'mid',  hs: 23, bs: 14, push: 1.6, stop: 5, heavy: true },
    cjab:     { s: 6,  a: 3, r: 11, dmg: 3,   reach: [0.2, 1.05],  h: 'mid',  hs: 14, bs: 7,  push: 0.5, stop: 3, crouch: true },
    upper:    { ...STRIKES.upper },
    longpoke: { s: 11, a: 3, r: 18, dmg: 6, reach: [0.25, 1.45], h: 'mid',  hs: 19, bs: 10, push: 0.6, stop: 4 },
    // He falls against him like a plank, forehead first
    darkpush: { s: 14, a: 4, r: 24, dmg: 6.5, reach: [0.15, 1.2],  h: 'mid',  hs: 20, bs: 12, push: 2.2, stop: 6, vx: 1.6, heavy: true },
    lowslice: { s: 10, a: 3, r: 16, dmg: 4,   reach: [0.25, 1.2],  h: 'low',  hs: 18, bs: 10, push: 0.5, stop: 3 },
    turnchop: { s: 19, a: 3, r: 19, dmg: 7,   reach: [0.2, 1.3],   h: 'over', hs: 21, bs: 12, push: 0.9, stop: 5, heavy: true },
    // The trapdoor: the trunk drops back, the leg comes up on the other end of the beam
    sneakkick:{ s: 14, a: 4, r: 20, dmg: 6,   reach: [0.3, 1.4],   h: 'mid',  hs: 20, bs: 12, push: 1.6, stop: 5, vx: 2.4 },
    // Down on his face and along the floor, claws first
    bootslide:{ s: 12, a: 8, r: 22, dmg: 4.5, reach: [0.2, 1.0],   h: 'low',  hs: 22, bs: 12, push: 0.6, stop: 4, vx: 4.5, vxFrom: 9, crouch: true },
    lowsickle:{ s: 11, a: 3, r: 18, dmg: 6.5,   reach: [0.25, 1.25], h: 'low',  hs: 18, bs: 11, push: 0.6, stop: 4, crouch: true },
    sweep:    { ...STRIKES.sweep, s: 16, r: 24 },
    // He and his shadow at the same time (inside a string 1+3 is no grab)
    twin:     { s: 11, a: 5, r: 23, dmg: 7,   reach: [0.2, 1.5],   h: 'mid',  hs: 22, bs: 14, push: 1.4, stop: 6, heavy: true, k: FP | FK },
    asickle:  { s: 8,  a: 5, r: 0,  dmg: 5.5, reach: [0.15, 1.3],  h: 'air',  hs: 20, bs: 11, push: 0.5, stop: 5, air: true, heavy: true },
    wakeSickle: { ...wakeHigh, s: 9, dmg: 7 }, wakeHeel: { ...wakeLow, dmg: 5.5 },
    dashatk:  { s: 8,  a: 4, r: 18, dmg: 7.5, reach: [0.2, 1.15],  h: 'mid',  hs: 19, bs: 12, push: 1.6, stop: 5, vx: 2.8 },
    // Ends of his strings: the gallows, the hanged man of the cards, up out of the floor
    duskwheel:{ s: 14, a: 5, r: 26, dmg: 9, reach: [0.2, 1.4],   h: 'mid',  hs: 0,  bs: 14, push: 1.5, stop: 7, kd: 'knock', heavy: true, k: BK },
    twist:    { s: 14, a: 4, r: 25, dmg: 7,   reach: [0.2, 1.25],  h: 'mid',  hs: 0,  bs: 14, push: 1.5, stop: 6, kd: 'knock', heavy: true, k: BK },
    nightrise:{ s: 14, a: 5, r: 27, dmg: 7,   reach: [0.1, 1.2],   h: 'mid',  hs: 0,  bs: 15, push: 0.4, stop: 7, kd: 'launch', heavy: true, k: BP },
    dashchop: { s: 16, a: 4, r: 21, dmg: 8,   reach: [0.2, 1.3],   h: 'over', hs: 22, bs: 13, push: 1.0, stop: 6, vx: 2.6, heavy: true },
    // R2 at the last moment: the blow goes through him. He stands behind, both sickles round the neck, and tears them apart
    riposte:  { s: 19, a: 4, r: 26, dmg: 8,   reach: [0, 1.25],    h: 'mid',  hs: 0,  bs: 14, push: 0.6, stop: 8, kd: 'knock', inv: [0, 19], hide: 4, tele: 9, near: 4, heavy: true },
    // A spirit leaves his mouth and flies screaming at the height of the head
    wail:     { s: 20, a: 1, r: 25, proj: 'spirit' },
    tackle:   { s: 15, a: 1, r: 23, proj: 'clone' },
    shslide:  { s: 14, a: 1, r: 23, proj: 'cloneLow' },
    toss:     { s: 15, a: 1, r: 24, proj: 'sickle' },
    // The sickle on a rope of smoke: hooks him and pulls him off his feet
    tether:   { ...pull, s: 17, reach: [.2, 4.2], pull: 0, hs: 0, kd: 'launch', dmg: 4 },
    eclipse:  { ...rise, vx: 2.1 },
    portal:   { ...pillar, s: 26, dmg: 6, portal: true, both: true },
    // The coffin: arms crossed on the breast, feet first
    dive:     { s: 8, a: 30, r: 0, dmg: 8, reach: [0.1, 1.1], h: 'air', hs: 0, bs: 14, push: 0.8, stop: 6, kd: 'knock', air: true, dive: -4.2, vx: 6.4, vxFrom: 8, heavy: true },
  },
};

// body: height counted from the thrower · grav: arc · unblock: no guard stops it · clone: one of his shadows, it runs · own: drawn by the fighter's own module
export const proj = {
  spirit:   { speed: 8.6, y: 1.5, dmg: 3.5, hs: 22, bs: 13, push: 0.7, h: 'high', life: 74, stop: 6, own: true },
  sickle:   { speed: 6, vy: 3.5, grav: 7, y: 1.5, dmg: 5.5, hs: 22, bs: 14, push: 0.6, h: 'air', stop: 6, own: true },
  clone:    { speed: 7.5, y: 1.0, dmg: 4, hs: 0, bs: 14, push: 1.4, h: 'mid', kd: 'knock', life: 44, clone: true, stop: 6, own: true },
  cloneLow: { speed: 7.5, y: 0.3, dmg: 6, hs: 0, bs: 14, push: 0.6, h: 'low', kd: 'trip', life: 44, clone: true, stop: 6, own: true },
};

// Into the grave: he sinks through the floor, his own hands come up at the feet of the victim and drag him in to the waist. He rises behind him,
// lifts him out by the neck and throws him over the arena (lines and clips: art/moves11/sh_grab.py)
export const grab = {
  len: 156, down: 8, prone: true, path: PATH, about: 48, room: [1.75, 0.95], hide: [47, 52],
  // pools of darkness on the floor: [from, to, x]
  pools: [[4, 28, -0.5], [20, 96, 0.45], [50, 84, 0.86]],
  light: { edge: 2.2, hall: 0.6 },
  beats: [
    { t: 10, swing: 1 },
    { t: 13, say: [['tele', 'att']] },
    { t: 28, power: 0.4, fx: ['chips', 0, 0.2], say: [['grab', 'att']], shake: 0.15 },
    { t: 43, dmg: 3, power: 0.8, heavy: true, el: 'dark', echo: true, fx: ['heavy', 0, 0.5], shake: 0.45, stop: 5 },
    { t: 56, say: [['appear', 'att']] },
    { t: 79, dmg: 1, power: 0.4, echo: true, fx: ['chips', 0, 0.8], say: [['grab', 'att']], shake: 0.15, stop: 3 },
    { t: 90, swing: 2 },
    { t: 106, dmg: 2, power: 0.6, echo: true, swing: 2, fx: ['hit', 0, 1.7], shake: 0.25 },
    { t: 126, dmg: 4, power: 1, heavy: true, el: 'dark', echo: true, gain: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.7, zoom: 0.3, stop: 9 },
  ],
  shots: [
    { t: 0, from: { at: [0, 1.2], ang: 0, r: 4.2, h: 1.4 }, to: { at: [0.15, 0.9], ang: 0.35, r: 3.4, h: 1.0 } },
    { t: 24, from: { at: [0.35, 0.7], ang: 0.45, r: 2.9, h: 0.75 }, to: { at: [0.45, 0.7], ang: 0.25, r: 2.7, h: 0.6 } },
    { t: 54, from: { at: [0.55, 0.9], ang: 0.3, r: 3.0, h: 0.7 }, to: { at: [0.6, 1.2], ang: 0.1, r: 3.1, h: 0.75 } },
    { t: 84, from: { at: [0.6, 1.3], ang: 0.1, r: 3.1, h: 0.75 }, to: { at: [0.5, 1.5], ang: -0.25, r: 3.6, h: 0.6 } },
    { t: 106, from: { at: [0.3, 1.4], ang: -0.25, r: 4.0, h: 0.7 }, to: { at: [-0.5, 0.95], ang: -0.05, r: 4.4, h: 1.0 } },
    { t: 132, from: { at: [-0.5, 0.95], ang: -0.05, r: 4.4, h: 1.0 }, to: { at: [-0.4, 1.05], ang: 0, r: 4.7, h: 1.5 } },
  ],
};

// Abyss: dropped through the floor, struck from three sides in the fall, buried by the last blow
export const scene = {
  name: { en: 'Abyss', fa: 'مغاک' }, len: 216,
  hits: [[15, 0.7, 5], [88, 0.8, 6], [110, 0.8, 6], [136, 1.2, 9], [146, 1, 6], [200, 0.5, 0]],
  att: [[0, 216, 'sd_abyss', 0, 216, 4]],
  def: [[0, 14, STAGGER, 0, 10, 4], [14, 44, 'rx02_hit_heavy', 0, 30, 2], [44, 70, 'rx05_launch', 0, 20, 4], [70, 145, TUMBLE, 0, 'loop', 2], [145, 200, LYING, 0, 'loop', 2], [200, 216, TUMBLE, 0, 'loop', 5]],
  move: {
    att: [[0, -0.5, 0, 0], [66, -0.55, 0, 0], [67, -0.75, 1.25, 0], [84, -0.4, 1.2, 0], [96, -0.3, 1.15, 0], [97, 1.55, 1.35, 0], [108, 1.3, 1.25, 0], [119, 1.2, 1.15, 0],
      [120, -0.1, 2.05, 0], [132, 0.0, 1.9, 0], [144, 0.1, 0.4, 0], [152, -0.35, 0, 0], [216, -0.5, 0, 0]],
    def: [[0, 0.5, 0, 0], [44, 0.6, 0, 0], [60, 0.6, -1.9, 0], [61, 0.55, 3.6, 0], [84, 0.5, 1.25, 0], [96, 0.6, 1.25, 0], [108, 0.55, 1.2, 0], [120, 0.45, 1.25, 0], [135, 0.5, 1.15, 0], [145, 0.6, 0, 0],
      [198, 0.6, 0, 0], [216, 0.6, 0.8, 0]],
  },
  hide: { att: [60, 67, 94, 97, 117, 120], def: [57, 66] }, turn: [97, 119],
  shots: [
    { t: 0, cut: true, from: { at: [0, 1.25], ang: 0.6, r: 2.5, h: 1.3 }, to: { at: [0.2, 1.2], ang: 0.3, r: 2.4, h: 1.2 } },
    { t: 32, cut: true, from: { at: [0.3, 0.5], ang: -0.65, r: 2.9, h: 1.9, roll: 0.07 }, to: { at: [0.5, 0.1], ang: -0.45, r: 2.5, h: 1.7, roll: 0.03 } },
    { t: 61, cut: true, from: { at: [0.5, 3.0], ang: 0.1, r: 4.0, h: 1.2 }, to: { at: [0.5, 2.1], ang: 0.0, r: 3.5, h: 1.6 } },
    { t: 97, from: { at: [0.7, 2.2], ang: -0.3, r: 3.2, h: 1.7, roll: -0.06 }, to: { at: [0.6, 2.4], ang: -0.35, r: 3.1, h: 1.5, roll: -0.04 } },
    { t: 124, from: { at: [0.4, 2.5], ang: 0.35, r: 3.5, h: 1.0, roll: 0.05 }, to: { at: [0.4, 0.8], ang: 0.45, r: 3.7, h: 0.8 } },
    { t: 160, cut: true, from: { at: [0.1, 1.0], ang: 0.7, r: 3.1, h: 0.55 }, to: { at: [0.1, 1.2], ang: 0.4, r: 3.6, h: 0.7 } },
  ],
  blow: { dmg: 30, kd: 'launch', push: 1 },
};
