// شنل شبگرد: یه پارچه‌ی صاف که از پشت شونه‌ها آویزونه و شناوره. استخوان و کلیپ نداره؛ هر فریم همین‌جا حساب می‌شه
// (نقطه‌ها با فاصله‌ی ثابت، روش Verlet)، پس با هر حرکت، پرش و تله‌پورتی خودش جور می‌شه.

import { writeVertices } from './buffers.js';

const NX = 8, NY = 12, UP = 3;                     // خانه‌های شبکه‌ی محاسبه؛ هر خانه موقع کشیدن UP تکه می‌شه
const LENGTH = 1.12, HEM = 1.02;                   // بلندی و پهنای پایین (متر)
// جای دوخت پشت شونه‌ها در فضای استخوان spine_03 (art/ninja_shadow/capeseam.py): it comes out from under the hood
const SEAM = [[-0.172, 0.176, -0.16], [-0.128, 0.19, -0.173], [-0.085, 0.199, -0.175], [-0.043, 0.204, -0.17], [0, 0.205, -0.17], [0.043, 0.204, -0.17], [0.085, 0.199, -0.175], [0.128, 0.19, -0.173], [0.172, 0.176, -0.16]];
// بدن برای برخورد: [از گره، تا گره، شعاع]
export const BODY = [['pelvis', 'spine_02', 0.135], ['spine_02', 'spine_03', 0.115], ['thigh_l', 'calf_l', 0.105], ['thigh_r', 'calf_r', 0.105], ['calf_l', 'foot_l', 0.085], ['calf_r', 'foot_r', 0.085], ['upperarm_l', 'lowerarm_l', 0.09], ['upperarm_r', 'lowerarm_r', 0.09]];
// The cape lies over the crossed straps, the belt and the rear cloth of Shadow's armour
const ARMOUR = [['pelvis', 'spine_02', 0.212], ['spine_02', 'spine_03', 0.19], ['spine_03', 'neck_01', 0.184], ['thigh_l', 'thigh_r', 0.125], ['thigh_l', 'calf_l', 0.14], ['thigh_r', 'calf_r', 0.15], ...BODY.slice(4)];
export const CAPE_NODES = [...new Set(ARMOUR.flatMap((b) => b.slice(0, 2)))];
// The torn cloth that hangs behind him, on its own chain (drape.js): two rails, this far left and right of the chain. The cape rides over it
const TAIL = [-0.09, 0.09].flatMap((x) => [['skirt_b_01', 'skirt_b_03', 0.045, x], ['skirt_b_03', 'skirt_b_04', 0.05, x]]);

const COLS = NX + 1, ROWS = NY + 1, N = COLS * ROWS, RC = NX * UP + 1, RR = NY * UP + 1;
const id = (i, j) => j * COLS + i;

// بندهای بین نقطه‌ها: [a, b, طول، سفتی]
const LINKS = (() => {
  const flat = [];                                 // الگوی بریده‌شده روی میز: بالا باریک، پایین پهن، لبه‌ی پایین کمی گرد
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const u = i / NX - 0.5, t = j / NY, w = 0.35 + (HEM - 0.35) * Math.pow(t, 0.85);
    flat.push([u * w, -t * LENGTH * (1 - 0.5 * u * u)]);
  }
  const out = [], link = (a, b, k) => out.push([a, b, Math.hypot(flat[a][0] - flat[b][0], flat[a][1] - flat[b][1]), k]);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    if (j < NY) link(id(i, j), id(i, j + 1), 1);
    if (i < NX && j) link(id(i, j), id(i + 1, j), 0.9);
    if (i < NX && j < NY) { link(id(i, j), id(i + 1, j + 1), 0.35); link(id(i + 1, j), id(i, j + 1), 0.35); }
    if (j < NY - 1) link(id(i, j), id(i, j + 2), 0.16);        // خم نشدن: پارچه صاف می‌مونه و چروک ریز نمی‌گیره
    if (i < NX - 1 && j) link(id(i, j), id(i + 2, j), 0.16);
  }
  return out;
})();
// وزن‌های منحنی نرم (Catmull-Rom) از نقطه‌های محاسبه به نقطه‌های کشیدن
const curve = (n) => Array.from({ length: n * UP + 1 }, (_, k) => {
  const i = Math.min(n - 1, Math.floor(k / UP)), f = k / UP - i, g = f * f, h = g * f, at = (q) => Math.max(0, Math.min(n, i + q));
  return [[at(-1), (-f + 2 * g - h) / 2], [at(0), (2 - 5 * g + 3 * h) / 2], [at(1), (f + 4 * g - 3 * h) / 2], [at(2), (h - g) / 2]];
});
const CX = curve(NX), CY = curve(NY);

// Heavy wool, woven and worn: threads both ways, darker folds that run down it, a stitched border, dust at the bottom, and a hem that is
// torn in places (cut out by alpha)
function cloth(B, scene, base, trim) {
  const W = 256, H = 256, d = new Uint8Array(W * H * 4), rnd = (x, y) => { const q = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return q - Math.floor(q); };
  const soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (rnd(i, j) * (1 - a) + rnd(i + 1, j) * a) * (1 - b) + (rnd(i, j + 1) * (1 - a) + rnd(i + 1, j + 1) * a) * b; };
  for (let x = 0; x < W; x++) {
    // How deep the hem is torn here: shallow waves, and a few narrow rips
    const rip = [0.13, 0.31, 0.46, 0.68, 0.87].reduce((m, c, k) => Math.max(m, (13 + 11 * rnd(k, 3)) * Math.max(0, 1 - Math.abs(x / W - c) * (52 - 6 * k))), 0), torn = 1.5 + 4 * soft(x / 9, 1) + 2 * rnd(x, 5) + rip;
    for (let y = 0; y < H; y++) {
      const o = (y * W + x) * 4, e = Math.min(x, W - 1 - x), b = Math.min(e * (0.6 + 0.4 * y / H), (H - 1 - y) * 0.95), band = b > 5 && b < 11 ? 1 : b > 3 && b < 13 ? 0.35 : 0, seam = band === 1 && b > 7.4 && b < 8.8 && (x + y) % 7 < 4 ? 0.5 : 1;
      const wear = soft(x / 15, y / 19), weave = 0.9 + 0.12 * ((x + (y >> 1)) % 3 ? 1 : 0) + 0.12 * (rnd(x, y) - 0.5), fold = 0.82 + 0.3 * soft(x / 17, y / 120 + 9), dust = Math.max(0, y / H - 0.72) * 60 * soft(x / 7, y / 9 + 4);
      const k = band * (0.55 + 0.45 * wear) * seam;
      for (let j = 0; j < 3; j++) d[o + j] = Math.min(255, Math.max(0, (base[j] + (trim[j] - base[j]) * k) * weave * fold + dust * 0.5));
      d[o + 3] = H - 1 - y < torn ? 0 : 255;
    }
  }
  const t = B.RawTexture.CreateRGBATexture(d, W, H, scene, true, false, B.Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = 4; t.hasAlpha = true;
  return t;
}
let mats = null;
function materials(B, scene) {
  if (mats && mats[0].getScene() === scene) return mats;
  mats = [[[21, 18, 33], [80, 60, 136]], [[104, 16, 22], [150, 146, 148]]].map(([a, b], i) => {
    const m = new B.PBRMaterial('shadowCape' + i, scene);
    m.albedoTexture = cloth(B, scene, a, b); m.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHATEST; m.alphaCutOff = 0.5; m.metallic = 0; m.roughness = 0.82; m.metallicF0Factor = 0.3; m.environmentIntensity = 0.7; m.maxSimultaneousLights = 7;
    m.backFaceCulling = false; m.twoSidedLighting = true;
    return m;
  });
  return mats;
}

/** nodes: گره‌های بدن که ماتریس جهانی‌شون هر فریم قبل از update تازه شده */
export function createCape(B, scene, nodes) {
  const skins = materials(B, scene), mesh = new B.Mesh('shadowCape', scene);
  const P = new Float32Array(N * 3), O = new Float32Array(N * 3), V = new Float32Array(RC * RR * 3), M = new Float32Array(RC * RR * 3), uv = [], idx = [];
  for (let j = 0; j < RR; j++) for (let i = 0; i < RC; i++) {
    uv.push(i / (RC - 1), j / (RR - 1));
    if (i < RC - 1 && j < RR - 1) { const q = j * RC + i; idx.push(q, q + 1, q + RC, q + 1, q + RC + 1, q + RC); }
  }
  mesh.setVerticesData('position', V, true); mesh.setVerticesData('normal', M, true); mesh.setVerticesData('uv', uv); mesh.setIndices(idx);
  mesh.material = skins[0]; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.setEnabled(false);
  const ice = new B.Color3(0.15, 0.35, 0.55), p = new B.Vector3(), q = new B.Vector3(), seam = new Float32Array(COLS * 3), caps = [...ARMOUR, ...TAIL].filter(([a, b]) => nodes[a] && nodes[b]).map(([a, b, r, x = 0]) => ({ a: nodes[a], b: nodes[b], r, x, v: new Float32Array(6) }));
  let ready = false, face = 0, time = Math.random() * 20, left = 0, stray = 0;

  // تازه از انبار یا بعد از یه پرش بزرگ: آویزون از شونه‌ها، کمی به عقب
  function hang() {
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const o = id(i, j) * 3, t = j / NY, w = 1 + t * 1.6, s = i * 3, m = (NX / 2) * 3;
      P[o] = seam[m] + (seam[s] - seam[m]) * w - face * 0.42 * t; P[o + 1] = seam[s + 1] - LENGTH * 0.88 * t; P[o + 2] = seam[m + 2] + (seam[s + 2] - seam[m + 2]) * w + 0.10 * t;
    }
    O.set(P); ready = true;
  }
  function step(dt, from, k, wind, lift) {
    time += dt;
    // After a somersault or a full turn the cloth can come to rest on his chest, where the body itself holds it. Once he stands
    // upright again it slides back through him to where it belongs (dark cloth on a dark suit, a few frames)
    let ahead = 0; const s2 = caps[0].v, up = s2[4] / (Math.hypot(s2[3], s2[4], s2[5]) || 1);
    for (let n = COLS * 5; n < N; n++) ahead += (P[n * 3] - s2[0]) * face;
    stray = up > 0.6 && ahead / (N - COLS * 5) > (stray > 8 ? -0.16 : 0.03) ? stray + 1 : 0;
    const home = stray > 8;
    // بالای شنل همراه شونه‌ها میاد
    for (let i = 0; i < COLS * 3; i++) P[i] = O[i] = from[i] + (seam[i] - from[i]) * k;
    const g = dt * dt;
    for (let n = COLS; n < N; n++) {
      const o = n * 3, t = n / N, x = P[o], y = P[o + 1], z = P[o + 2], a = time * 2.6 - t * 5.2, b = time * 1.7 + x * 2.1;
      const vx = Math.max(-0.16, Math.min(0.16, (x - O[o]) * 0.94)), vy = Math.max(-0.16, Math.min(0.16, (y - O[o + 1]) * 0.93)), vz = Math.max(-0.12, Math.min(0.12, (z - O[o + 2]) * 0.94));
      O[o] = x; O[o + 1] = y; O[o + 2] = z;
      // سبک‌تر از پارچه‌ی واقعی، با نسیمی که همیشه از جلو میاد و موج می‌اندازه
      P[o] = x + vx + g * (-face * (wind + 1.6 * Math.sin(a) + (home ? 46 : 0)) * (0.35 + t));
      P[o + 1] = y + vy + g * (-8.4 + lift * t + 2.4 * t * Math.sin(a + 1.2));
      P[o + 2] = z + vz + g * (1.1 + 1.3 * Math.sin(b)) * t;
    }
    // هر چقدر هم تند بچرخه، شنل بالای شونه‌ها جمع و گلوله نمی‌شه
    const top = seam[(NX / 2) * 3 + 1];
    for (let n = COLS; n < N; n++) { const o = n * 3 + 1, over = P[o] - top + 0.5 * LENGTH * Math.floor(n / COLS) / NY; if (over > 0) { P[o] -= over * 0.22; O[o] -= over * 0.16; } }
    for (let it = 0; it < 7; it++) {
      for (const [a, b, L, s] of LINKS) {
        const i = a * 3, j = b * 3, dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2], d = Math.hypot(dx, dy, dz) || 1e-6;
        const wa = a < COLS ? 0 : 1, wb = b < COLS ? 0 : 1, c = (d - L) / d * s / (wa + wb || 1);
        P[i] += dx * c * wa; P[i + 1] += dy * c * wa; P[i + 2] += dz * c * wa; P[j] -= dx * c * wb; P[j + 1] -= dy * c * wb; P[j + 2] -= dz * c * wb;
      }
      if (it % 3 === 0 && !home) for (let n = COLS; n < N; n++) {
        const o = n * 3;
        for (const c of caps) {
          const v = c.v, r = c.r + 0.012, x = P[o] - v[0], y = P[o + 1] - v[1], z = P[o + 2] - v[2], u = Math.max(0, Math.min(1, (x * v[3] + y * v[4] + z * v[5]) / (v[3] * v[3] + v[4] * v[4] + v[5] * v[5] || 1)));
          const ex = x - v[3] * u, ey = y - v[4] * u, ez = z - v[5] * u, d = Math.hypot(ex, ey, ez);
          if (d < r && d > 1e-5) { const k2 = (r - d) / d; P[o] += ex * k2; P[o + 1] += ey * k2; P[o + 2] += ez * k2; }
        }
        if (P[o + 1] < 0.02) { P[o + 1] = 0.02; O[o] += (P[o] - O[o]) * 0.5; O[o + 2] += (P[o + 2] - O[o + 2]) * 0.5; }      // روی زمین می‌کشه
      }
    }
  }
  function draw() {
    for (let j = 0, o = 0; j < RR; j++) for (let i = 0; i < RC; i++, o += 3) {
      let x = 0, y = 0, z = 0;
      for (const [b, wb] of CY[j]) for (const [a, wa] of CX[i]) { const w = wa * wb, n = id(a, b) * 3; x += P[n] * w; y += P[n + 1] * w; z += P[n + 2] * w; }
      V[o] = x; V[o + 1] = y; V[o + 2] = z;
    }
    for (let j = 0, o = 0; j < RR; j++) for (let i = 0; i < RC; i++, o += 3) {
      const a = (j * RC + Math.max(0, i - 1)) * 3, b = (j * RC + Math.min(RC - 1, i + 1)) * 3, c = (Math.max(0, j - 1) * RC + i) * 3, d = (Math.min(RR - 1, j + 1) * RC + i) * 3;
      const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[d] - V[c], wy = V[d + 1] - V[c + 1], wz = V[d + 2] - V[c + 2];
      const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.hypot(x, y, z) || 1;
      M[o] = x / l; M[o + 1] = y / l; M[o + 2] = z / l;
    }
    writeVertices(mesh, { position: V, normal: M });
  }
  return {
    mesh,
    /** A spot on the cloth as it hangs now: u across (0..1), t from the shoulders (0) to the hem (1). Smoke starts there */
    point(u, t, out) { const n = id(Math.round(u * NX), Math.round(t * NY)) * 3; return out.set(P[n], P[n + 1], P[n + 2]); },
    /** dir: جهت نگاه مبارز · wind: نسیم از جلو · lift: چقدر بالا میاد */
    update(dt, dir, { skin = 0, hidden = false, frozen = false, wind = 3.8, lift = 1.8 } = {}) {
      if (mesh.isEnabled() === hidden) mesh.setEnabled(!hidden);
      if (mesh.material !== skins[skin]) mesh.material = skins[skin];
      if (mesh.renderOverlay !== frozen) { mesh.renderOverlay = frozen; mesh.overlayColor = ice; mesh.overlayAlpha = 0.14; }
      if (hidden) { ready = false; return; }
      const was = seam.slice(), W = nodes.spine_03.getWorldMatrix();
      for (let i = 0; i < COLS; i++) { B.Vector3.TransformCoordinatesToRef(p.set(...SEAM[i]), W, q); seam[i * 3] = q.x; seam[i * 3 + 1] = q.y; seam[i * 3 + 2] = q.z; }
      const l = nodes.thigh_l.getAbsolutePosition(), r = nodes.thigh_r.getAbsolutePosition(), w = 1 / (Math.hypot(r.x - l.x, r.y - l.y, r.z - l.z) || 1);
      for (const c of caps) { const a = c.a.getAbsolutePosition(), b = c.b.getAbsolutePosition(), x = c.x * w; c.v.set([a.x + (r.x - l.x) * x, a.y + (r.y - l.y) * x, a.z + (r.z - l.z) * x, b.x - a.x, b.y - a.y, b.z - a.z]); }
      const m = (NX / 2) * 3, jump = Math.hypot(seam[m] - was[m], seam[m + 1] - was[m + 1]);
      if (ready && dir !== face) { for (let o = 0; o < N * 3; o += 3) { P[o] = 2 * was[m] - P[o]; O[o] = 2 * was[m] - O[o]; } for (let i = 0; i < COLS * 3; i += 3) was[i] = 2 * was[m] - was[i]; }      // برگشتن: شنل هم آینه می‌شه
      face = dir;
      if (!ready || jump > 0.7) { hang(); was.set(seam); for (let n = 0; n < 20; n++) step(1 / 60, was, 1, wind, lift); left = 0; }
      if (!frozen) {
        left = Math.min(left + dt, 4 / 60);
        const n = Math.floor(left * 60 + 0.2); left -= n / 60;
        for (let i = 1; i <= n; i++) step(1 / 60, was, i / n, wind, lift);
        if (!n) for (let i = 0; i < COLS * 3; i++) P[i] = O[i] = seam[i];
      }
      draw();
    },
    release() { ready = false; mesh.setEnabled(false); },
  };
}
