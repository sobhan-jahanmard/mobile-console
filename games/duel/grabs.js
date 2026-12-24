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
//   path       both walk along recorded lines, all turning is in the clips (roster/path-<id>.js, made together with the clips)
//   gap, swap  a distance that changes over time and half a turn around the middle between the two frames of swap
//   turns      with swap: whole turns on top of the half one (2 = two and a half times round before they are on the other sides)
//   light      edge: times the light from behind the fighters · hall: times the light of the arena, during this grab
//   hide       attacker not there: [from, to, …] · twin: Shadow's second body is there: [from, to]
//   shots      the camera, as in scenes.js; x is counted from the middle between the two at the start, towards the victim
import { each } from './roster/index.js';

export const GRABS = each('grab');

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
