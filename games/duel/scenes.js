// Finisher scenes: one timeline per fighter, in fight frames (60 a second). Plain data, so the rules (sim.js), the bodies
// (rig.js) and the camera and effects (cinema.js) all read the same script.
//
// x runs from the attacker towards the victim, measured from the point between them; y is height, z depth.
//   att, def   clips: [from, to, clip, first clip frame, last clip frame, blend]   ('loop' instead of the last frame repeats it)
//   move       [frame, x, y, z] keys, eased between; a fifth value 1: straight and even into this key
//   room       [behind the attacker, in front of him]: the room the scene needs, measured from the point between them (1.7 both without it)
//   from       [d, a, b] everything is measured from the attacker, who stands still; the rival begins at least d metres from him, and what he was further
//              away than that he makes up between the frames a and b
//   apart      × how much larger than the others the rival is: so many metres further from him the attacker stays
//   say        [[frame, event, 'att' or 'def'], …]: sounds that no hit makes
//   hide       [from, to] frames in which the body is not drawn
//   turn       [from, to] frames in which the attacker faces the other way
//   hits       [frame, power, hit stop, height of the flash]  (the height may be left out)
//   ice        frames in which the victim is a block of ice
//   shots      camera: { t, cut, at: [x, y], ang, r, h, roll, fov } from → to; a shot runs until the next one.
//              on: this shot is measured from where the rival began (`from`)
//              home: this shot looks at what the attacker has standing in the arena (STANDS), or where he began the match, so many metres from the middle
//   steel      frames of `hits` in which a blade bites (sound)
//   blow       what the last frame does to the victim · prone: he already lies on his face, with the feet towards the attacker ('towards': with the head)
import { each } from './roster/index.js';

export const SCENES = each('scene');

const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** [x, y, z] of a body at frame t */
export function placeAt(keys, t) {
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
    const a = keys[i - 1], b = keys[i], u = (t - a[0]) / (b[0] - a[0]), k = b[4] ? u : ease(u);
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
  }
  return keys[keys.length - 1].slice(1);
}
/** How much further away than the script says the rival still is (`from`) · d: how far he began */
export const farAt = (S, d, t) => (d - S.from[0]) * (1 - ease((t - S.from[1]) / (S.from[2] - S.from[1])));
export const within = (list, t) => { for (let i = 0; i < (list?.length || 0); i += 2) if (t >= list[i] && t < list[i + 1]) return true; return false; };

/** The clip of one body at frame t → { id, f, b, k }; k changes with every new segment. len: length of a clip by name */
export function clipAt(list, t, len) {
  let i = list.length - 1;
  while (i > 0 && t < list[i][0]) i--;
  const [t0, t1, id, f0, f1, b] = list[i];
  const f = f1 === 'loop' ? (f0 + t - t0) % len(id) : f0 + (f1 - f0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  return { id, f, b };
}

const LENS = { ang: 0, r: 3, h: 1, roll: 0, fov: 0.72 };
/** The camera at frame t → { x, y, ang, r, h, roll, fov, cut } */
/** Where the thing stands that a shot with `home` looks at, by player: the fighter that draws it writes it here (the Derafsh of kaveh.js) */
export const STANDS = [null, null];
export function shotAt(scene, t) {
  const S = scene.shots;
  let i = S.length - 1;
  while (i > 0 && t < S[i].t) i--;
  const s = S[i], end = S[i + 1] ? S[i + 1].t : scene.len, u = Math.min(1, Math.max(0, (t - s.t) / (end - s.t))), k = 1 - (1 - u) ** 2;
  const a = { ...LENS, ...s.from }, b = { ...LENS, ...s.to }, mix = (n) => a[n] + (b[n] - a[n]) * k;
  return { x: a.at[0] + (b.at[0] - a.at[0]) * k, y: a.at[1] + (b.at[1] - a.at[1]) * k, ang: mix('ang'), r: mix('r'), h: mix('h'), roll: mix('roll'), fov: mix('fov'), cut: s.cut ? i : -1, home: s.home, on: s.on };
}
