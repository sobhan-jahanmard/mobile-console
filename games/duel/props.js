// Weapons that exist for one blow: Frost's axe of ice and Shadow's sickle. They hang on the `weapon_r` bone, whose scale in the
// clips is 1 while the weapon is out and almost 0 otherwise, so a clip alone decides when they are seen. +Y of the bone is the
// length of the weapon, EDGE the side that cuts.
const EDGE = [0.71, -0.704], SIDE = [0.704, 0.71];

// Flat shaded solid from closed outlines: rings of [y, edge, half thickness]
function solid(B, scene, name, parts) {
  const P = [], N = [], I = [], UV = [];         // u: 0 on the back of the blade, 1 on the cutting edge
  const at = (y, e, s, u = 0) => [EDGE[0] * e + SIDE[0] * s, y, EDGE[1] * e + SIDE[1] * s, u];
  const tri = (a, b, c) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1; n = n.map((x) => x / l);
    for (const p of [a, b, c]) { I.push(P.length / 3); P.push(p[0], p[1], p[2]); N.push(...n); UV.push(p[3], 0.5); }
  };
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  for (const part of parts) {
    // rod: stations [y, edge, radius] round a six sided ring · plate: pairs of points, thick in the middle, sharp at the edge
    if (part.rod) {
      const R = part.rod.map(([y, e, r]) => [0, 1, 2, 3, 4, 5].map((k) => at(y, e + Math.cos(k * 1.0472) * r, Math.sin(k * 1.0472) * r)));
      for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < 6; k++) quad(R[i][k], R[i][(k + 1) % 6], R[i + 1][(k + 1) % 6], R[i + 1][k]);
    } else {
      const { back, edge, thick } = part, n = back.length;
      for (const s of [1, -1]) for (let i = 0; i < n - 1; i++) {
        const mid = (j) => { const k = 0.42; return at(back[j][0] + (edge[j][0] - back[j][0]) * k, back[j][1] + (edge[j][1] - back[j][1]) * k, s * thick * (j % 2 ? 1 : 0.7), 0.42); };
        const a = at(...back[i], s * thick * 0.5), b = at(...back[i + 1], s * thick * 0.5), c = at(...edge[i], 0, 1), d = at(...edge[i + 1], 0, 1);
        quad(a, b, mid(i + 1), mid(i)); quad(mid(i), mid(i + 1), d, c);
      }
      for (let i = 0; i < n - 1; i++) quad(at(...back[i], thick * 0.5), at(...back[i], -thick * 0.5), at(...back[i + 1], -thick * 0.5), at(...back[i + 1], thick * 0.5));
    }
  }
  const m = new B.Mesh(name, scene), d = new B.VertexData();
  d.positions = P; d.normals = N; d.indices = I; d.uvs = UV; d.applyToMesh(m);
  m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true;
  return m;
}
function paint(B, scene, name, o) {
  const m = new B.PBRMaterial(name, scene);
  m.albedoColor = B.Color3.FromHexString(o.color).toLinearSpace(); m.metallic = o.metal; m.roughness = o.rough; m.emissiveColor = B.Color3.White();
  // Faint on the flat, bright along the cutting edge
  const W = 64, px = new Uint8Array(W * 4);
  for (let i = 0; i < W; i++) { const k = Math.pow(i / (W - 1), 5); for (let j = 0; j < 3; j++) px[i * 4 + j] = Math.min(255, (o.glow[j] + (o.edge[j] - o.glow[j]) * k) * 255); px[i * 4 + 3] = 255; }
  m.emissiveTexture = B.RawTexture.CreateRGBATexture(px, W, 1, scene, false, false, B.Texture.BILINEAR_SAMPLINGMODE);
  m.emissiveTexture.wrapU = m.emissiveTexture.wrapV = B.Texture.CLAMP_ADDRESSMODE; m.emissiveIntensity = o.power;
  m.backFaceCulling = false; m.maxSimultaneousLights = 7; m.environmentIntensity = 1.4;
  return m;
}

export function iceAxe(B, scene, hand) {
  const m = solid(B, scene, 'iceAxe', [
    { rod: [[-0.16, 0, 0.004], [-0.1, 0.004, 0.02], [0.1, 0, 0.016], [0.34, 0.006, 0.02], [0.56, 0, 0.024], [0.74, -0.012, 0.002]] },
    { back: [[0.66, 0.0], [0.58, 0.01], [0.5, 0.012], [0.42, 0.01], [0.34, 0.0]], edge: [[0.78, 0.17], [0.66, 0.225], [0.52, 0.24], [0.38, 0.215], [0.24, 0.13]], thick: 0.026 },
    { back: [[0.6, 0.0], [0.53, 0.0], [0.46, 0.0]], edge: [[0.57, -0.13], [0.52, -0.19], [0.47, -0.1]], thick: 0.022 },
    { back: [[0.36, 0.005], [0.31, 0.01], [0.26, 0.005]], edge: [[0.33, -0.05], [0.28, -0.085], [0.26, -0.03]], thick: 0.014 }]);
  m.material = paint(B, scene, 'iceAxe', { color: '#a9dcff', metal: 0.05, rough: 0.12, glow: [0.2, 0.42, 0.6], edge: [0.75, 0.95, 1], power: 1.1 });
  m.parent = hand;
  return m;
}

export function sickle(B, scene, hand) {
  // A quarter of a ring that narrows to a point
  const back = [], edge = [];
  for (let i = 0; i <= 9; i++) {
    const a = -0.35 + i / 9 * 2.55, w = 0.115 * Math.pow(1 - i / 9, 0.6) + 0.001, R = 0.265;
    back.push([0.4 + Math.sin(a) * R + 0.05, 0.2 - Math.cos(a) * R]); edge.push([0.4 + Math.sin(a) * (R - w) + 0.05, 0.2 - Math.cos(a) * (R - w)]);
  }
  const m = solid(B, scene, 'sickle', [
    { rod: [[-0.13, 0, 0.012], [-0.1, 0, 0.02], [-0.02, 0, 0.014], [0.14, 0, 0.016], [0.3, 0.0, 0.015], [0.4, -0.01, 0.024], [0.45, -0.005, 0.006]] },
    { back, edge, thick: 0.013 }]);
  m.material = paint(B, scene, 'sickle', { color: '#3a3848', metal: 0.8, rough: 0.28, glow: [0.2, 0.13, 0.36], edge: [0.86, 0.62, 1], power: 1.7 });
  m.parent = hand;
  return m;
}
