// The grabs as plain data. sim.js plays the beats, rig.js the clips, view.js the camera, cinema.js the effects;
// every length and frame comes from here.
//   len        frames until both are free again (hit stop not counted)
//   down       frames the victim stays on the floor before getting up · prone: lies on the face
//   beats      [{ t, …}] in order:
//                dmg, power (vibration and sound of the hit), heavy, el (fire, ice, dark), echo (the attacker feels it too), gain (meter)
//                stop (hit stop), shake, zoom
//                fx: [kind, x, y], x measured in front of the attacker from the victim · swing: 1 light, 2 heavy
//                say: sounds, [event, 'att' or 'def']
//   Where the bodies stand, one of the two:
//   path       both walk along recorded lines, all turning is in the clips (grab-paths.js, made together with the clips)
//   gap, swap  a distance that changes over time and half a turn around the middle between the two frames of swap
//   light      edge: times the light from behind the fighters · hall: times the light of the arena, during this grab
//   hide       attacker not there: [from, to, …] · twin: Shadow's second body is there: [from, to]
//   shots      the camera, as in scenes.js; x is counted from the middle between the two at the start, towards the victim
import { PATHS } from './grab-paths.js';

export const GRABS = {
  // Holds the opponent by the collar, turns them, runs the blade through the back; they fall on the face
  ember: {
    len: 180, down: 14, prone: true, turn: [36, 56], swap: [60, 94], stab: 108, burst: 126,
    gap: [[12, 0.78], [40, 0.79], [66, 0.70], [86, 0.70], [98, 0.77], [108, 0.84], [140, 0.9], [156, 1.05], [180, 1.24]],
    beats: [
      { t: 92, swing: 2 },
      { t: 108, dmg: 12, power: 1, heavy: true, el: 'fire', echo: true, gain: true, fx: ['heavy', 0.12, 1.2], shake: 0.8, zoom: 0.6, stop: 10 },
      { t: 126, dmg: 4, power: 0.7, heavy: true, el: 'fire', fx: ['heavy', -0.18, 1.2], shake: 0.4 },
      { t: 144, swing: 1 },
      { t: 172, fx: ['dust', -0.4, 0.05], say: [['fall', 'def']], shake: 0.25 },
    ],
  },

  // Winter Lock: catches the wrist and the ice climbs the arm; drags the frozen arm across; a knee to the ribs;
  // passes behind and freezes one foot to the floor; a turning elbow breaks the ice and throws them down
  frost: {
    len: PATHS.frost.len, down: 6, path: PATHS.frost,
    arm: [8, 62], foot: [92, 120],
    beats: [
      { t: 8, power: 0.3, fx: ['freeze', -0.35, 1.3], say: [['freeze', 'def']], shake: 0.12 },
      { t: 38, swing: 1 },
      { t: 60, dmg: 3, power: 0.8, heavy: true, echo: true, fx: ['heavy', -0.12, 1.1], shake: 0.5, zoom: 0.3, stop: 7 },
      { t: 95, dmg: 2, power: 0.4, el: 'ice', fx: ['chips', 0.2, 0.15], say: [['freeze', 'def']], shake: 0.2, stop: 3 },
      { t: 112, swing: 2 },
      { t: 120, dmg: 5, power: 1, heavy: true, el: 'ice', echo: true, gain: true, fx: ['heavy', 0.16, 1.45], say: [['shatter', 'def']], shake: 0.8, zoom: 0.5, stop: 10 },
      { t: 132, power: 0.5, fx: ['dust', 0, 0.05], say: [['fall', 'def']], shake: 0.5 },
    ],
    shots: [
      { t: 0, from: { at: [0, 1.2], ang: 0, r: 4.4, h: 1.5 }, to: { at: [0.05, 1.25], ang: -0.42, r: 2.7, h: 1.35 } },
      { t: 36, from: { at: [0.05, 1.25], ang: -0.42, r: 2.7, h: 1.35 }, to: { at: [0.15, 1.1], ang: -0.3, r: 2.75, h: 1.0 } },
      { t: 64, from: { at: [0.15, 1.1], ang: -0.3, r: 2.75, h: 1.0 }, to: { at: [0.6, 0.8], ang: 0.55, r: 3.0, h: 0.85 } },
      { t: 100, from: { at: [0.6, 0.8], ang: 0.55, r: 3.0, h: 0.85 }, to: { at: [0.5, 1.15], ang: 0.42, r: 3.0, h: 0.9 } },
      { t: 122, from: { at: [0.5, 1.15], ang: 0.42, r: 3.0, h: 0.9 }, to: { at: [0.2, 1.05], ang: 0, r: 4.6, h: 1.6 } },
    ],
  },

  // Two of Me: a palm pushes the opponent back into Shadow's twin, who locks both arms; a low blow, a high blow;
  // the twin melts, Shadow sinks into the floor, rises behind the falling opponent and drives them down with a knee
  shadow: {
    len: PATHS.shadow.len, down: 6, prone: true, path: PATHS.shadow,
    hide: [99, 104], twin: [13, 97], sink: [84, 99], rise: [102, 116],
    light: { edge: 2.6, hall: 0.55 },
    beats: [
      { t: 12, swing: 1 },
      { t: 17, dmg: 1, power: 0.5, fx: ['hit', -0.22, 1.35], shake: 0.25, stop: 4 },
      { t: 20, say: [['appear', 'att']] },
      { t: 34, power: 0.35, fx: ['chips', 0.1, 1.3], say: [['grab', 'att']], shake: 0.15 },
      { t: 50, swing: 1 },
      { t: 56, dmg: 2, power: 0.7, heavy: true, el: 'dark', echo: true, fx: ['heavy', -0.26, 1.08], shake: 0.4, stop: 6 },
      { t: 72, swing: 1 },
      { t: 77, dmg: 3, power: 0.8, heavy: true, echo: true, fx: ['heavy', -0.2, 1.62], shake: 0.5, zoom: 0.3, stop: 7 },
      { t: 88, say: [['tele', 'att']] },
      { t: 106, say: [['appear', 'att']] },
      { t: 124, dmg: 4, power: 1, heavy: true, el: 'dark', echo: true, gain: true, fx: ['heavy', 0.1, 0.8], shake: 0.7, zoom: 0.4, stop: 9 },
      { t: 131, power: 0.6, fx: ['slam', -0.4, 0.1], say: [['fall', 'def']], shake: 0.5 },
    ],
    shots: [
      { t: 0, from: { at: [0, 1.2], ang: 0, r: 4.4, h: 1.5 }, to: { at: [0.45, 1.15], ang: -0.4, r: 3.2, h: 1.2 } },
      { t: 34, from: { at: [0.45, 1.15], ang: -0.4, r: 3.2, h: 1.2 }, to: { at: [0.75, 1.15], ang: -0.25, r: 2.7, h: 0.95 } },
      { t: 78, from: { at: [0.75, 1.15], ang: -0.25, r: 2.7, h: 0.95 }, to: { at: [0.75, 1.15], ang: 0.2, r: 3.6, h: 0.8 } },
      { t: 100, from: { at: [0.75, 1.15], ang: 0.2, r: 3.6, h: 0.8 }, to: { at: [0.55, 1.5], ang: 0.3, r: 4.1, h: 0.9 } },
      { t: 115, from: { at: [0.55, 1.5], ang: 0.3, r: 4.1, h: 0.9 }, to: { at: [0.25, 0.85], ang: 0.35, r: 3.1, h: 0.8 } },
      { t: 134, from: { at: [0.25, 0.85], ang: 0.35, r: 3.1, h: 0.8 }, to: { at: [0.35, 1.05], ang: 0, r: 4.6, h: 1.6 } },
    ],
  },

  // An axe blow out of a short hold
  // Round about: he turns the opponent past him like a partner and throws them out of the spin, in a burst of fire
  dancer: {
    len: 84, release: 40, down: 14, swap: [8, 36], gap: [[8, 0.8], [30, 0.72], [40, 0.8], [62, 1.7], [84, 1.8]],
    beats: [
      { t: 22, swing: 1 },
      { t: 40, dmg: 9, power: 0.8, heavy: true, el: 'fire', echo: true, gain: true, fx: ['heavy', 0.1, 1.1], shake: 0.6, zoom: 0.4, stop: 6 },
      { t: 60, dmg: 5, power: 0.8, heavy: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.7, stop: 4 },
    ],
  },
  // Kaveh: lifted by one hand, carried round, and struck down like a bar on the anvil
  kaveh: {
    len: 96, release: 54, down: 14, swap: [24, 46], gap: [[10, 0.8], [23, 0.7], [47, 0.7], [54, 0.84], [78, 1.4], [96, 1.5]],
    beats: [
      { t: 28, dmg: 4, power: 0.6, el: 'fire', gain: true, fx: ['heavy', 0.1, 1.2], shake: 0.3, stop: 4 },
      { t: 48, swing: 2 },
      { t: 54, dmg: 11, power: 1, heavy: true, el: 'fire', echo: true, fx: ['heavy', -0.25, 0.25], say: [['fall', 'def']], shake: 0.9, zoom: 0.4, stop: 8 },
      { t: 56, fx: ['dust', -0.25, 0.05] },
    ],
  },
  // Zahhak: he never touches them. The serpents wind round the chest, lift the rival over his other side, tighten twice and strike them down
  zahhak: {
    len: 124, release: 86, down: 14, swap: [15, 41], gap: [[10, 0.86], [38, 0.84], [78, 0.88], [86, 1.05], [104, 1.35], [124, 1.45]],
    beats: [
      { t: 11, power: 0.35, fx: ['hit', 0, 1.25], say: [['grab', 'att']], shake: 0.15 },
      { t: 46, dmg: 3, power: 0.6, el: 'fire', echo: true, fx: ['hit', -0.1, 1.6], shake: 0.3, stop: 5 },
      { t: 64, dmg: 4, power: 0.8, heavy: true, el: 'fire', echo: true, gain: true, fx: ['heavy', -0.1, 1.6], shake: 0.45, zoom: 0.3, stop: 7 },
      { t: 79, swing: 2 },
      { t: 86, dmg: 7, power: 1, heavy: true, el: 'fire', echo: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.9, zoom: 0.4, stop: 9 },
      { t: 88, fx: ['dust', 0, 0.05] },
    ],
  },
  // Rostam: one hand on the chest, up over his head at arm's length, half a turn with the rival held there, and down into the floor
  rostam: {
    len: 122, release: 68, down: 14, swap: [26, 54], lift: [25, 66], gap: [[10, 0.9], [24, 0.72], [38, 0.3], [58, 0.3], [68, 0.95], [94, 1.4], [122, 1.5]],
    beats: [
      { t: 10, power: 0.4, fx: ['hit', 0, 1.35], say: [['grab', 'att']], shake: 0.2 },
      { t: 26, swing: 1 },
      { t: 38, dmg: 3, power: 0.6, gain: true, shake: 0.3, stop: 4 },
      { t: 60, swing: 2 },
      { t: 68, dmg: 11, power: 1, heavy: true, echo: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 1, zoom: 0.5, stop: 10 },
      { t: 70, fx: ['dust', 0, 0.05] },
    ],
  },
  // Sohrab: the shaft goes behind the knee, half a turn with the rival on one leg, down flat, and the spear pins them to the floor
  sohrab: {
    len: 114, release: 56, pin: 84, down: 14, swap: [20, 47], gap: [[10, 0.88], [24, 0.8], [47, 0.8], [56, 0.98], [84, 1.05], [114, 1.3]],
    beats: [
      { t: 10, power: 0.4, fx: ['hit', 0, 0.5], say: [['grab', 'att']], shake: 0.2 },
      { t: 24, swing: 1 },
      { t: 56, dmg: 5, power: 0.8, heavy: true, echo: true, gain: true, fx: ['slam', 0, 0.1], say: [['fall', 'def']], shake: 0.6, stop: 6 },
      { t: 80, swing: 2 },
      { t: 84, dmg: 9, power: 1, heavy: true, echo: true, fx: ['heavy', 0.2, 0.35], shake: 0.9, zoom: 0.5, stop: 10 },
      { t: 86, fx: ['dust', 0.2, 0.05] },
    ],
  },  // Arash: the bow goes over the head and round the neck, half a turn, a push, and an arrow in the back; they fall on the face
  arash: {
    len: 114, release: 52, down: 10, prone: true, swap: [20, 46], gap: [[10, 0.86], [24, 0.72], [46, 0.76], [52, 0.86], [74, 1.5], [88, 1.62], [114, 2.0]],
    beats: [
      { t: 6, swing: 1 },
      { t: 10, dmg: 2, power: 0.45, fx: ['hit', -0.1, 1.45], say: [['grab', 'att']], shake: 0.2, stop: 3 },
      { t: 30, swing: 1 },
      { t: 52, dmg: 3, power: 0.6, echo: true, gain: true, fx: ['hit', -0.12, 1.2], shake: 0.3, stop: 4 },
      { t: 86, swing: 2 },
      { t: 89, dmg: 6, power: 1, heavy: true, el: 'fire', echo: true, fx: ['heavy', -0.14, 1.25], shake: 0.6, zoom: 0.4, stop: 8 },
      { t: 107, power: 0.4, fx: ['dust', 0.2, 0.05], say: [['fall', 'def']], shake: 0.3 },
    ],
  },
  // Hashashin: past his arm and behind him, a hand over the mouth, the blade in the back; then both feet against him and away in a somersault
  hashashin: {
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
  },
};

/** Place of a body on its path at frame t → [x towards the victim, depth] */
export function onPath(G, who, t) {
  const P = G.path[who], u = Math.max(0, Math.min(P.length - 1, t / 2)), i = Math.min(P.length - 2, Math.floor(u)), k = u - i;
  return [P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k];
}
/** The x where a grab with a path has its middle, read back from the attacker's place */
export const middleOf = (G, p) => p.x - p.f * onPath(G, 'att', p.t)[0];
/** How far the bodies reach from the middle: [behind the attacker, behind the victim] */
export function reach(G) {
  const xs = [...G.path.att, ...G.path.def].map((q) => q[0]);
  return [Math.min(...xs), Math.max(...xs)];
}
