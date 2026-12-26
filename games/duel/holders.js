// Two fighters who are not in this match hold the banner with the ad (billboard.js), one at each pole. A whole fighter takes about 80 MB on a phone,
// so these are light copies with two movements of their own, made by scripts/blender/build_holders.py: `left`, the pole is in the left hand, and `right`.
// They breathe, and their eyes follow the fight.
import { EDGE, edgeLight } from './cinema.js';
import { hairLight } from './hairlight.js';
import { clamp } from './rig.js';

const DIR = '/games/duel/assets/holders/';
// Fighter → what differs from the others; the same numbers as in his own file (kaveh.js …)
export const HOLDERS = {
  frost: {}, ember: { edge: 0.7 }, shadow: { edge: 0.28, sheen: 0.35, deep: 0.5 }, kaveh: {}, zahhak: {},
  rostam: { edge: 0.45, size: 1.2, hair: { tint: [1.32, 1.28, 1.21], direct: 0.55 } }, sohrab: {}, arash: {}, hashashin: {},
};
const GRIP = [0.50, 0.27];      // from the point between his feet to the pole: to the side and to the front (build_holders.py)
const INWARD = 0.14;            // he stands turned to the middle a little

/** Two of the others, by chance */
export function pickHolders(ids, fighting, random = Math.random) {
  const rest = ids.filter((id) => HOLDERS[id] && !fighting.includes(id)), out = [];
  while (out.length < 2 && rest.length) out.push(...rest.splice(Math.floor(random() * rest.length), 1));
  return out;
}

/** side: 0, the pole on the left of the picture, or 1 · pole: { x, z } on the floor. Hidden until show() */
export async function createHolder({ B, scene, id, side, pole }) {
  const kind = HOLDERS[id], size = kind.size || 1, s = side ? -1 : 1;
  const answer = await fetch(`${DIR}${id}.glb`);
  if (!answer.ok) throw new Error(`${id}.glb ${answer.status}`);
  const res = await B.SceneLoader.ImportMeshAsync('', '', new Uint8Array(await answer.arrayBuffer()), scene, undefined, '.glb');
  const outer = new B.TransformNode('holder', scene), top = res.meshes[0], N = {};
  outer.setEnabled(false);
  // As the arenas: Blender X → x, up → y, depth → z. So he looks at the camera, and his left hand is on the right of the picture
  top.rotationQuaternion = B.Quaternion.Identity(); top.scaling.set(1, 1, -1); top.parent = outer;
  outer.scaling.setAll(size); outer.rotation.y = -s * INWARD;
  const x = s * GRIP[0] * size, z = -GRIP[1] * size, sin = Math.sin(outer.rotation.y), cos = Math.cos(outer.rotation.y);
  outer.position.set(pole.x - x * cos - z * sin, 0, pole.z + x * sin - z * cos);
  for (const n of top.getDescendants(false)) if (n.name && !N[n.name]) N[n.name] = n;

  const meshes = res.meshes.filter((m) => m.getTotalVertices() > 0), materials = [...new Set(meshes.map((m) => m.material))];
  for (const m of materials) {
    const hair = /Locks$/.test(m.name);
    m.maxSimultaneousLights = 7; m.environmentIntensity = 1.05 * (kind.sheen ?? 1);
    if (kind.sheen) m.metallicF0Factor = kind.sheen;
    if (kind.deep) m.albedoColor.set(kind.deep, kind.deep, kind.deep);
    if (hair) { m.twoSidedLighting = false; m.directIntensity = kind.hair?.direct ?? 0.32; if (kind.hair) m.albedoColor.set(...kind.hair.tint); }
    const strands = hair && hairLight(B, m, scene);
    if (strands) for (const mesh of meshes) if (mesh.material === m) strands.wear(mesh);
    edgeLight(B, m).edge(EDGE[id][0], (kind.edge ?? 0.4) * (hair ? 0.15 : 1));
  }
  for (const m of meshes) { m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; }
  for (const g of res.animationGroups) g.stop();
  const clip = res.animationGroups.find((g) => g.name === (side ? 'right' : 'left'));
  const tracks = (clip?.targetedAnimations || []).map(({ target, animation }) => ({ target, animation, key: animation.targetProperty }));
  const pose = (f) => { for (const { target, animation, key } of tracks) target[key].copyFrom(animation.evaluate(f)); };
  if (clip) pose(clip.from);

  // The head turns to the fight, on top of the clip. All in the space of the bone it hangs on
  const goal = new B.Vector3(), up = new B.Vector3(), now = new B.Vector3(), ahead = {}, inv = new B.Matrix(), q = new B.Quaternion(), cross = new B.Vector3();
  let yaw = 0, ticks = side;
  outer.computeWorldMatrix(true);
  for (const n of ['neck_01', 'head']) if (N[n]) {
    for (const p of withUp(N[n])) p.computeWorldMatrix(true);
    ahead[n] = B.Vector3.TransformNormal(new B.Vector3(0, 0, -1), B.Matrix.Invert(N[n].getWorldMatrix())).normalize();
  }
  function turnHead(focus) {
    yaw += (clamp(Math.atan2(focus - outer.position.x, outer.position.z + 1.2), -0.85, 0.85) - yaw) * 0.17;
    for (const [n, share] of [['neck_01', 0.35], ['head', 1]]) {
      const b = N[n]; if (!b) continue;
      b.parent.computeWorldMatrix(true).invertToRef(inv);
      B.Vector3.TransformNormalFromFloatsToRef(Math.sin(yaw), 0, -Math.cos(yaw), inv, goal); B.Vector3.TransformNormalFromFloatsToRef(0, 1, 0, inv, up); up.normalize();
      ahead[n].rotateByQuaternionToRef(b.rotationQuaternion, now);
      for (const v of [goal, now]) { const d = B.Vector3.Dot(v, up); v.x -= up.x * d; v.y -= up.y * d; v.z -= up.z * d; }
      B.Vector3.CrossToRef(now, goal, cross);
      B.Quaternion.RotationAxisToRef(up, Math.atan2(B.Vector3.Dot(cross, up), B.Vector3.Dot(now, goal)) * share, q);
      q.multiplyToRef(b.rotationQuaternion, b.rotationQuaternion);
    }
  }

  await Promise.all(meshes.map((m) => m.material.forceCompilationAsync(m).catch(() => {})));
  return {
    id, x: outer.position.x, z: outer.position.z, size,
    solid: meshes.filter((m) => !/Hair|Locks/.test(m.name)),      // what the wet floor shows
    show() { outer.setEnabled(true); },
    /** now: seconds · focus: x of the fight. He moves so slowly that every third picture is enough, and the two take turns */
    update(now, focus) {
      if (!clip || ticks++ % 3) return;
      const long = clip.to - clip.from, fps = clip.targetedAnimations[0].animation.framePerSecond;
      pose(clip.from + ((now * fps + (side ? 0.45 * long : 0)) % long)); turnHead(focus);
    },
    dispose() { for (const g of res.animationGroups) g.dispose(); for (const k of res.skeletons) k.dispose(); outer.dispose(false, true); },
  };
}
function withUp(n) { const out = []; for (; n; n = n.parent) out.unshift(n); return out; }
