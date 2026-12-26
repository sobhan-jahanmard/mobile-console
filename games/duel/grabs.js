// The grabs as plain data. sim.js plays the beats, rig.js the clips, view.js the camera, cinema.js the effects;
// every length and frame comes from here.
//   len        frames until both are free again (hit stop not counted)
//   down       frames the victim stays on the floor before getting up · prone: lies on the face
//   beats      [{ t, …}] in order:
//                dmg, power (vibration and sound of the hit), heavy, el (fire, ice, dark), echo (the attacker feels it too), gain (meter)
//                stop (hit stop), shake, zoom
//                blade: steel bites (sound)
//                fx: [kind, x, y], x measured in front of the attacker from the victim · swing: 1 light, 2 heavy
//                say: sounds, [event, 'att' or 'def']
//   Where the bodies stand, one of the two:
//   path       both walk along recorded lines, all turning is in the clips (roster/path-<id>.js, made together with the clips)
//   about      with path: the frame in which the attacker, seen exactly from the front or from behind, changes to his mirror image: from there on he
//              faces the other side, and his clip is made for that side. So the turn costs him no jump at the end
//   room       with path: [behind the attacker, behind the victim], the room it needs, when that is less than the whole path: a body thrown further stops at the wall
//   grip       [[frame, x, y], …]: the point by which the victim is held, in front of its middle and above the floor (0, 0: nothing holds it).
//              A body larger than the others (`size`) is moved so that this point stays in the hand
//   gap, swap  a distance that changes over time and half a turn around the middle between the two frames of swap
//   turns      with swap: whole turns on top of the half one (2 = two and a half times round before they are on the other sides)
//   share      with swap: [[frame, k], …], how much of the distance is on the attacker's side of the middle (0.5 without it; 0 = he stands in the
//              middle and the other goes round him). They move to where the throw has room while they turn
//   light      edge: times the light from behind the fighters · hall: times the light of the arena, during this grab
//   hide       attacker not there: [from, to, …] · twin: Shadow's second body is there: [from, to]
//   after      { move: { … } }: the same kind of plan for a blow that goes on as a paired scene when it lands on a rival who stands (`after: true` in the move).
//              Such a plan may also have:  clips: { throwing, thrown } · drop: frames in which the attacker, still in the air, comes down onto his line ·
//              stay: the victim keeps his side, because he already lies with the head towards the attacker
//   shots      the camera, as in scenes.js; x is counted from the middle between the two, towards where the victim stood at the start
import { each } from './roster/index.js';

export const GRABS = each('grab');

/** The plan the attacker p is in the middle of: his grab, or the scene of the blow that landed (`after`) */
export const grabOf = (p) => GRABS[p?.ch]?.after?.[p.mv] || GRABS[p?.ch];

/** Place of a body on its path at frame t → [x towards the victim, depth] */
export function onPath(G, who, t) {
  const P = G.path[who], u = Math.max(0, Math.min(P.length - 1, t / 2)), i = Math.min(P.length - 2, Math.floor(u)), k = u - i;
  return [P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k];
}
/** The x where a grab with a path has its middle, read back from the attacker's place */
export const middleOf = (G, p) => p.x - sideOf(G, p) * onPath(G, 'att', p.t)[0];
/** The side the attacker faced when he took hold: 1 or -1 */
export const sideOf = (G, p) => (G.about && p.t >= G.about ? -p.f : p.f);
/** The attacker's part of the distance at frame t (see `share`) */
export function shareAt(G, t) {
  const S = G.share; if (!S) return 0.5;
  let i = 0; while (i < S.length - 1 && t >= S[i + 1][0]) i++;
  if (t <= S[0][0] || i === S.length - 1) return S[t <= S[0][0] ? 0 : i][1];
  const u = (t - S[i][0]) / (S[i + 1][0] - S[i][0]); return S[i][1] + (S[i + 1][1] - S[i][1]) * u * u * (3 - 2 * u);
}
/** The point by which the victim is held at frame t, see `grip` → [x, y] */
export function gripAt(G, t) {
  const L = G.grip; let i = 1; while (i < L.length - 1 && t >= L[i][0]) i++;
  const [a, b] = [L[i - 1], L[i]], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}
/** How far the bodies reach from the middle: [behind the attacker, behind the victim] */
export function reach(G) {
  if (G.room) return G.room;
  const xs = [...G.path.att, ...G.path.def].map((q) => q[0]);
  return [Math.min(...xs), Math.max(...xs)];
}
