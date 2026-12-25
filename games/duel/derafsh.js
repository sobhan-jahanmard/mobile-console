// The Derafsh Kaviani, the smith's apron that became a royal standard, and the spear of it that he carries on his back (kaveh.js).
// Cloth: the well-known design, violet with jewels, four petals and four discs of gold (art/kaveh4/derafsh.py). Everything else is turned here.
import { ribbonTexture } from './ribbon.js';
import { writeVertices } from './buffers.js';
import { clamp } from './rig.js';

const DIR = '/games/duel/assets/kaveh/', PI = Math.PI;
export const SPEAR_TIP = 1.02, SPEAR_BUTT = 0.66;                      // from the grip to the point and to the other end
const BAR = 2.36, SIDE = 0.96, HANG = 0.62, FIELD = 1024 / 1280;       // the crossbar over the floor, the cloth, its ribbons; the part of the picture that is cloth
const STRIPS = [[-0.41, 0], [-0.205, 1], [0, 2], [0.205, 1], [0.41, 0]];      // where a ribbon hangs, and which strip of the picture it is

// ---------------------------------------------------------------- shapes
/** Collects solids into one mesh. Every solid is a skin over rings of points */
function solids(B, scene, name, material) {
  const P = [], I = [], U = [];
  const rings = (list, uv = 1) => {
    const n = list[0].length, base = P.length / 3;
    list.forEach((r, i) => r.forEach((p, j) => { P.push(...p); U.push(j / (n - 1), i / (list.length - 1) * uv); }));
    for (let i = 0; i < list.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = base + i * n + j; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  };
  const turned = (at, n) => Array.from({ length: n + 1 }, (_, k) => at(k / n * 2 * PI));
  return {
    rings,
    /** profile: [height, radius] from below; flat: how thick it is in depth */
    lathe: (profile, n = 12, flat = 1, x = 0, z = 0) => rings(profile.map(([y, r]) => turned((w) => [x + Math.cos(w) * r, y, z + Math.sin(w) * r * flat], n))),
    /** the same lying down, along x */
    across: (profile, y, z, n = 10) => rings(profile.map(([x, r]) => turned((w) => [x, y + Math.cos(w) * r, z + Math.sin(w) * r], n))),
    make(parent) {
      const m = new B.Mesh(name, scene), v = new B.VertexData(), N = [];
      B.VertexData.ComputeNormals(P, I, N); Object.assign(v, { positions: P, indices: I, normals: N, uvs: U }); v.applyToMesh(m);
      Object.assign(m, { material, parent, isPickable: false, alwaysSelectAsActiveMesh: true }); return m;
    },
  };
}
/** A leaf-shaped blade with a ridge, from y0 upwards */
const leaf = (y0, long, wide, thick) => [0, 0.06, 0.16, 0.30, 0.46, 0.62, 0.78, 0.90, 1].map((u) => {
  const w = Math.max(0.001, wide * Math.sin(PI * Math.pow(u, 0.62)) ** 0.85 + 0.010 * (1 - u)), t = thick * (1 - u * 0.75), y = y0 + long * u;
  return [[w, y, 0], [w * 0.35, y, t], [0, y, t * 1.7], [-w * 0.35, y, t], [-w, y, 0], [-w * 0.35, y, -t], [0, y, -t * 1.7], [w * 0.35, y, -t], [w, y, 0]];
});
const knob = (y, r, h = 0.012) => [[y - h * 1.6, r * 0.66], [y - h, r * 0.9], [y, r], [y + h, r * 0.9], [y + h * 1.6, r * 0.66]];

let mats = null;
function materials(B, scene) {
  if (mats && mats.scene === scene) return mats;
  const pbr = (name, o, albedo) => { const m = new B.PBRMaterial(name, scene); Object.assign(m, { metallic: 0, roughness: 0.7, environmentIntensity: 1.05, maxSimultaneousLights: 7, backFaceCulling: false, twoSidedLighting: true }, o); if (albedo) m.albedoColor = B.Color3.FromHexString(albedo).toLinearSpace(); return m; };
  const pic = (f, srgb) => { const t = new B.Texture(DIR + f, scene); t.gammaSpace = srgb; t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = 4; return t; };
  const cloth = pbr('kaveh derafsh cloth', { metallic: 0.45, roughness: 1, directIntensity: 1.7 });
  cloth.albedoTexture = pic('derafsh.webp', true); cloth.bumpTexture = pic('derafsh_n.webp', false); cloth.metallicTexture = pic('derafsh_m.webp', false);
  Object.assign(cloth, { useRoughnessFromMetallicTextureAlpha: false, useRoughnessFromMetallicTextureGreen: true, useMetallnessFromMetallicTextureBlue: true });
  cloth.emissiveTexture = cloth.albedoTexture; cloth.emissiveColor = new B.Color3(0.10, 0.10, 0.10);      // the arena is dark, its gold has to be read from afar
  const silk = (name, base) => { const m = pbr(name, { roughness: 0.6 }); m.albedoTexture = ribbonTexture(B, scene, 32, 128, (u, v) => { const e = Math.min(u, 1 - u); return e > 0.06 && e < 0.17 || v > 0.95 ? [214, 164, 74] : base.map((c) => c * (0.85 + 0.15 * Math.sin(u * 15 + v * 6))); }); return m; };
  mats = { scene, cloth, gold: pbr('kaveh derafsh gold', { metallic: 0.95, roughness: 0.34, directIntensity: 1.3 }, '#e2ad4c'), wood: pbr('kaveh derafsh wood', { roughness: 0.55 }, '#8f5528'), leather: pbr('kaveh derafsh leather', { roughness: 0.72 }, '#4a2b1a'),
    violet: silk('kaveh derafsh violet', [98, 36, 140]), red: silk('kaveh derafsh red', [186, 26, 38]), yellow: silk('kaveh derafsh yellow', [222, 160, 48]) };
  return mats;
}

// ---------------------------------------------------------------- the standard in the arena
/**
 * It stands on one spot from the first frame that is drawn, all through the match. goTo() gives it another one: it is pulled out upwards
 * and comes down there, driven into the floor. land(x, z) is called when it hits, leave(x, z) when it comes out of the floor.
 */
export function createDerafsh(B, scene, land, leave) {
  const M = materials(B, scene), root = new B.TransformNode('kaveh derafsh', scene);
  const wood = solids(B, scene, 'kaveh derafsh pole', M.wood), gold = solids(B, scene, 'kaveh derafsh mounts', M.gold);
  wood.lathe([[0.02, 0.017], [0.9, 0.020], [1.8, 0.019], [2.66, 0.016]]); wood.across([[-0.52, 0.0125], [0, 0.015], [0.52, 0.0125]], BAR, -0.03);
  gold.lathe([[0, 0.052], [0.012, 0.060], [0.03, 0.050], [0.05, 0.030], [0.12, 0.024], [0.15, 0.028], [0.165, 0.021]], 16);
  for (const y of [0.62, 1.24, BAR - 0.05, BAR + 0.05, 2.62]) gold.lathe(knob(y, 0.031), 14);
  gold.lathe([[2.62, 0.022], [2.68, 0.034], [2.72, 0.020], [2.75, 0.030], [2.79, 0.014]], 14); gold.rings(leaf(2.77, 0.30, 0.050, 0.009));
  for (const s of [-1, 1]) { gold.across([[s * 0.50, 0.016], [s * 0.52, 0.026], [s * 0.545, 0.030], [s * 0.57, 0.022], [s * 0.60, 0.002]], BAR, -0.03); gold.lathe([[BAR - 0.135, 0.018], [BAR - 0.06, 0.010], [BAR - 0.03, 0.014], [BAR - 0.015, 0.004]], 8, 1, s * 0.545, -0.03); }
  for (const x of [-0.42, -0.25, -0.09, 0.09, 0.25, 0.42]) gold.across([[x - 0.014, 0.016], [x - 0.012, 0.0215], [x + 0.012, 0.0215], [x + 0.014, 0.016]], BAR, -0.03);
  const parts = [wood.make(root), gold.make(root)];

  // the cloth and its ribbons are one mesh whose points move every frame
  const NX = 18, NY = 18, RN = 12, G = [], uv = [], idx = [];             // G: [across, down (1 = lower edge), free length]
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { G.push([(i / NX - 0.5) * SIDE, j / NY]); uv.push(i / NX, 1 - j / NY * FIELD); if (i < NX && j < NY) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  for (const [x, k] of STRIPS) { const base = G.length, v0 = 1 - FIELD - (k + 0.03) * 0.05, v1 = 1 - FIELD - (k + 0.97) * 0.05; for (let j = 0; j <= RN; j++) for (const s of [0, 1]) { G.push([x + (s - 0.5) * 0.078, 0.985 + j / RN * HANG / SIDE]); uv.push(j / RN, s ? v1 : v0); if (s && j < RN) { const a = base + j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } }
  const V = new Float32Array(G.length * 3), N = new Float32Array(G.length * 3), hide = new B.Mesh('kaveh derafsh hide', scene);
  hide.setVerticesData('position', V, true); hide.setVerticesData('normal', N, true); hide.setVerticesData('uv', uv); hide.setIndices(idx);
  Object.assign(hide, { material: M.cloth, parent: root, isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true });
  const p = [0, 0, 0], q = [0, 0, 0], r = [0, 0, 0];
  let time = 0, blow = 0, side = 1;
  function at(x, u, o) {
    const free = Math.max(0, u - 1), a = u ** 1.4, t = time;
    o[0] = x * (1 - 0.02 * a) + free * 0.10 * Math.sin(t * 0.035 + x * 9 - free * 5);
    o[1] = BAR - 0.022 - u * SIDE * (1 - 0.012 * Math.abs(Math.sin(t * 0.02)));
    o[2] = -0.055 - a * (0.030 * Math.sin(x * 6.5 + u * 1.8 - t * 0.048) + 0.012 * Math.sin(x * 15 + u * 3.5 - t * 0.083)) - 0.05 * u * Math.sin(t * 0.021) - free * 0.12 * Math.sin(t * 0.05 + x * 7 - free * 6) - blow * a * 0.30;
  }
  function wave() {
    for (let i = 0; i < G.length; i++) {
      const [x, u] = G[i], e = 0.01; at(x, u, p); at(x + e, u, q); at(x, u + e, r);
      const ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2], bx = r[0] - p[0], by = r[1] - p[1], bz = r[2] - p[2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.sign(-nz) / (Math.hypot(nx, ny, nz) || 1);
      V.set(p, i * 3); N[i * 3] = nx * l; N[i * 3 + 1] = ny * l; N[i * 3 + 2] = nz * l;
    }
    writeVertices(hide, { position: V, normal: N });
  }
  const spot = { x: 0, z: 0 }, goal = { x: 0, z: 0 }, UP = 24, DOWN = 10, TEAR = 6, HIGH = 7;
  let way = 0, held = false, placed = false, called = false, shiver = 99;                                // way: 0 it stands · up to UP it is torn out and flies up, out of the picture · up to UP + DOWN it comes down
  root.setEnabled(false);
  return {
    meshes: [...parts, hide],
    stands: () => placed && way === 0,
    get x() { return spot.x; },
    /** Without a flight. again: also when it stands somewhere already (a new match) */
    place(x, z, facing, again) { if (placed && !again) return; if (spot.x !== x || !placed) shiver = 99; placed = true; way = 0; held = called = false; side = facing; spot.x = goal.x = x; spot.z = goal.z = z; },
    /** Every frame while he calls it: once out of the floor, up, and down to this place, and there it stays. wait: it stays up there until this is over · near: it needn't move when it stands this close */
    call(x, z, wait = false, near = 0) {
      if (!called && way === 0 && Math.hypot(x - spot.x, z - spot.z) >= near) way = 0.001;
      called = true; held = wait; if (way > 0) { goal.x = x; goal.z = z; if (way > UP) { spot.x = x; spot.z = z; } }
    },
    rest() { called = held = false; },
    update(dt) {
      if (!placed) return;
      if (!root.isEnabled()) root.setEnabled(true);
      time += dt; shiver += dt;
      if (way > 0) {
        const was = way; way += dt; if (held && was <= UP) way = Math.min(way, UP);
        if (was < TEAR && way >= TEAR) leave(spot.x, spot.z);
        if (was <= UP && way > UP) { spot.x = goal.x; spot.z = goal.z; }
        if (way >= UP + DOWN) { way = 0; shiver = 0; land(spot.x, spot.z); }
      }
      const pull = clamp(way / TEAR, 0, 1), y = way === 0 ? 0 : way <= TEAR ? 0.10 * pull : way <= UP ? 0.10 + (HIGH - 0.10) * ((way - TEAR) / (UP - TEAR)) ** 1.7 : HIGH * (1 - ((way - UP) / DOWN) ** 1.6), k = Math.exp(-shiver / 14);
      blow = k * Math.sin(shiver * 0.42) + (way > UP ? 0.35 : way > 0 ? -0.3 : 0);
      root.position.set(spot.x, y, spot.z); root.rotation.set(0, side * 0.24, 0.02 * side + 0.03 * k * Math.sin(shiver * 0.9) + (way > 0 && way <= UP ? 0.035 * pull * Math.sin(way * 2.1) * (1 - way / UP) : 0));
      wave();
    },
    release() { placed = held = called = false; way = 0; root.setEnabled(false); },
  };
}

// ---------------------------------------------------------------- the spear on his back
/** Origin in the grip, the point at +y. The cloth of a small standard is rolled round it below the blade; two ribbons fly from there */
export function createSpear(B, scene, parent) {
  const M = materials(B, scene), root = new B.TransformNode('kaveh spear', scene), knot = new B.TransformNode('kaveh spear knot', scene);
  root.parent = parent; root.rotationQuaternion = B.Quaternion.Identity(); knot.parent = root; knot.position.y = 0.40;
  const wood = solids(B, scene, 'kaveh spear shaft', M.wood), gold = solids(B, scene, 'kaveh spear blade', M.gold), roll = solids(B, scene, 'kaveh spear cloth', M.violet), T = SPEAR_TIP;
  wood.lathe([[-SPEAR_BUTT + 0.05, 0.015], [-0.2, 0.0175], [0.3, 0.017], [T - 0.36, 0.015]]);
  gold.rings(leaf(T - 0.33, 0.33, 0.054, 0.010)); gold.lathe([[T - 0.42, 0.018], [T - 0.40, 0.025], [T - 0.385, 0.019], [T - 0.36, 0.021], [T - 0.345, 0.031], [T - 0.33, 0.024], [T - 0.29, 0.011]], 14);
  for (const y of [-0.16, 0.16, 0.36, 0.645]) gold.lathe(knob(y, 0.026, 0.009), 14);
  gold.lathe([[-SPEAR_BUTT, 0.003], [-SPEAR_BUTT + 0.05, 0.017], [-SPEAR_BUTT + 0.09, 0.022], [-SPEAR_BUTT + 0.11, 0.017]], 12);
  // rolled cloth: folds that wind round the shaft, thick in the middle
  roll.rings(Array.from({ length: 22 }, (_, i) => { const u = i / 21, y = 0.37 + 0.265 * u, r = 0.020 + 0.026 * Math.sin(PI * clamp(u, 0.02, 0.98)) ** 0.6; return Array.from({ length: 15 }, (_, k) => { const w = k / 14 * 2 * PI, f = 1 + 0.17 * Math.sin(w * 3 + u * 13); return [Math.cos(w) * r * f, y, Math.sin(w) * r * f]; }); }), 0.9);
  return { root, knot, ribbons: [[M.red, M.red], [M.yellow, M.violet]], meshes: [wood.make(root), gold.make(root), roll.make(root)] };
}

/** What holds it: two loops of leather with a gold ring, on the spine. at: a place in the space of that bone, along: where the spear looks */
export function createLoops(B, scene, bone, at, along) {
  const M = materials(B, scene), root = new B.TransformNode('kaveh spear loops', scene), hold = solids(B, scene, 'kaveh spear holder', M.leather), rim = solids(B, scene, 'kaveh spear rings', M.gold);
  for (const y of [-0.34, 0.06]) { hold.lathe([[y - 0.045, 0.024], [y - 0.045, 0.030], [y + 0.045, 0.030], [y + 0.045, 0.024]], 12); rim.lathe(knob(y - 0.045, 0.034, 0.005), 12); rim.lathe(knob(y + 0.045, 0.034, 0.005), 12); }
  root.parent = bone; root.position.copyFrom(at);
  const y = along.clone().normalize(), z = B.Vector3.Cross(new B.Vector3(1, 0, 0), y).normalize(), x = B.Vector3.Cross(y, z);
  root.rotationQuaternion = B.Quaternion.RotationQuaternionFromAxis(x, y, z);
  return { meshes: [hold.make(root), rim.make(root)] };
}
