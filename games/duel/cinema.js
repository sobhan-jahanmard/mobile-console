// The look of a fight around the bodies: finisher camera and effects (script: scenes.js), swing trails, shock rings,
// contact shadows, and the edge light of the fighters. Used by view.js only.
import { writeVertices } from './buffers.js';
import { SCENES, shotAt } from './scenes.js';
import { GRABS, middleOf, onPath, shareAt, sideOf } from './grabs.js';
import { withParents } from './rig.js';

const PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// ---------------------------------------------------------------- Edge light
// Each fighter: [edge colour, strength] for the first and the second outfit. The arena is dark and so are most clothes;
// without an edge the bodies melt into the floor.
export const EDGE = {
  ember: [[1.0, 0.42, 0.12], [1.0, 0.26, 0.16]],
  frost: [[0.24, 0.6, 1.0], [0.62, 0.92, 1.0]],
  shadow: [[0.46, 0.27, 1.0], [1.0, 0.1, 0.13]],
  kaveh: [[1.0, 0.62, 0.38], [1.0, 0.5, 0.26]],
  dancer: [[1.0, 0.55, 0.2], [1.0, 0.34, 0.24]],
  zahhak: [[1.0, 0.44, 0.28], [1.0, 0.22, 0.2]],
  rostam: [[0.62, 0.72, 1.0], [0.72, 0.92, 0.72]],
  sohrab: [[0.56, 0.74, 0.92], [1.0, 0.66, 0.62]],
  arash: [[0.80, 0.88, 0.60], [0.86, 0.90, 0.66]],
  hashashin: [[0.92, 0.90, 0.80], [0.96, 0.80, 0.56]],
};

/** Adds an edge light and a hit flash to a PBR material. Returns { edge(rgb, k), flash(k) } */
export function edgeLight(B, material) {
  const color = new Float32Array([1, 1, 1]);
  let strength = 1, flash = 0, heat = 0;
  class Edge extends B.MaterialPluginBase {
    constructor(m) { super(m, 'FighterEdge', 200, { FIGHTEREDGE: false }); this._enable(true); }
    prepareDefines(defines) { defines.FIGHTEREDGE = true; }
    getClassName() { return 'FighterEdge'; }
    getUniforms() {
      return { ubo: [{ name: 'edgeColor', size: 4, type: 'vec4' }, { name: 'edgeMore', size: 4, type: 'vec4' }], fragment: 'uniform vec4 edgeColor; uniform vec4 edgeMore;' };
    }
    bindForSubMesh(ubo) {
      ubo.updateFloat4('edgeColor', color[0], color[1], color[2], strength);
      ubo.updateFloat4('edgeMore', flash, heat, 0, 0);
    }
    getCustomCode(type) {
      // Strongest on the side turned to the moon behind the fighters and from above; a faint fill lifts the darkest cloth
      return type !== 'fragment' ? null : { CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
        vec3 edgeW = normalize(mix(normalW, geometricNormalW, .75));
        float edgeN = min(abs(dot(edgeW, viewDirectionW)), 1.);      // abs: the inside of a cloth is not an edge
        float edgeR = pow(1. - edgeN, 3.6) * .62;
        float edgeS = .30 + .70 * clamp(edgeW.y * .55 + edgeW.z * .75 + .15, 0., 1.);
        finalEmissive += edgeColor.rgb * edgeColor.a * edgeR * edgeS;
        finalEmissive += surfaceAlbedo * (.10 + .16 * clamp(normalW.y * .5 + .5, 0., 1.)) * edgeColor.a;
        finalEmissive += vec3(1., .86, .68) * edgeMore.x * (.10 + .9 * edgeR);
      ` };
    }
  }
  new Edge(material);
  return {
    edge(rgb, k) { color.set(rgb); strength = k; },
    flash(k) { flash = k; },
  };
}

// ---------------------------------------------------------------- Swing trails
// A ribbon behind the hand or foot that strikes. The limb is the one that reaches furthest when the blow lands; it is
// measured the first time a move is seen and remembered.
const TRAIL = 14, LIMBS = ['hand_l', 'hand_r', 'ball_l', 'ball_r'];
export const TINT = { ember: [1.5, 0.55, 0.12], frost: [0.5, 1.05, 1.7], shadow: [0.6, 0.38, 1.35], kaveh: [1.5, 0.5, 0.2], dancer: [1.6, 0.7, 0.16], zahhak: [1.5, 0.05, 0.10], rostam: [1.5, 0.82, 0.12], sohrab: [0.07, 0.42, 1.6], arash: [1.5, 0.82, 0.12], hashashin: [0.95, 0.90, 0.74] };
const TINT2 = { ember: [1.6, 0.3, 0.12], frost: [1.1, 1.5, 1.7], shadow: [1.5, 0.14, 0.18], kaveh: [1.6, 0.42, 0.14], dancer: [1.6, 0.4, 0.14], zahhak: [1.5, 0.03, 0.07], rostam: [1.45, 0.84, 0.16], sohrab: [0.07, 0.42, 1.6], arash: [1.45, 0.84, 0.16], hashashin: [1.05, 0.84, 0.56] };
const best = {};

export function createTrails(B, scene) {
  const VS = 'precision highp float; attribute vec3 position; attribute vec4 color; uniform mat4 viewProjection; varying vec4 c; void main() { c = color; gl_Position = viewProjection * vec4(position, 1.); }';
  const FS = 'precision highp float; varying vec4 c; uniform float lin; void main() { float k = c.a * c.a; vec3 q = c.rgb * k; if (lin < .5) q = pow(clamp(q, 0., 1.), vec3(.4545)) * .8; gl_FragColor = vec4(q, k); }';
  B.Effect.ShadersStore.swingVertexShader = VS; B.Effect.ShadersStore.swingFragmentShader = FS;
  const mat = new B.ShaderMaterial('swing', scene, { vertex: 'swing', fragment: 'swing' }, { attributes: ['position', 'color'], uniforms: ['viewProjection', 'lin'], needAlphaBlending: true });
  mat.backFaceCulling = false; mat.alphaMode = B.Engine.ALPHA_ADD; mat.disableDepthWrite = true; mat.setFloat('lin', 1);
  const rows = 3;                                   // outer edge, core, inner edge
  const sets = [0, 1].map((i) => {
    const m = new B.Mesh('swing' + i, scene), P = new Float32Array(TRAIL * rows * 3), C = new Float32Array(TRAIL * rows * 4), idx = [];
    for (let k = 0; k < TRAIL - 1; k++) for (let r = 0; r < rows - 1; r++) { const a = k * rows + r; idx.push(a, a + 1, a + rows, a + 1, a + rows + 1, a + rows); }
    m.setVerticesData('position', P, true); m.setVerticesData('color', C, true, 4); m.setIndices(idx);
    m.hasVertexAlpha = true; m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; m.isVisible = false;
    return { m, P, C, hist: {}, fade: 0, limb: '', lastX: null, nodes: null, of: null };
  });
  const v = new B.Vector3();
  return {
    meshes: sets.map((s) => s.m),
    setLinear(on) { mat.setFloat('lin', on ? 1 : 0); },
    reset() { for (const s of sets) { s.hist = {}; s.fade = 0; s.m.isVisible = false; s.of = null; } },
    /** body: the rig (N: nodes) · m: move data or null */
    update(i, body, p, m, dt, eye) {
      const S = sets[i], N = body.N;
      if (!N || !N.hand_l || p.hd) { S.m.isVisible = false; S.hist = {}; return; }
      const arms = ['mace_head', 'spear_tip', 'bow_top', 'bow_low'].filter((n) => N[n]);      // the ends of a long weapon
      if (S.of !== body) { S.of = body; S.nodes = withParents(N, [...LIMBS, 'pelvis', ...arms]); S.hist = {}; }
      for (const n of S.nodes) n.computeWorldMatrix(true);
      const jumped = S.lastX !== null && Math.abs(p.x - S.lastX) > 0.6; S.lastX = p.x;
      const ends = arms.length ? [...LIMBS, ...arms] : LIMBS;
      for (const n of ends) {
        const q = N[n]; v.set(0, 0.07, 0); const w = B.Vector3.TransformCoordinates(v, q.getWorldMatrix());
        const h = jumped ? (S.hist[n] = []) : S.hist[n] || (S.hist[n] = []);
        h.unshift([w.x, w.y, w.z]); if (h.length > TRAIL) h.pop();
      }
      const id = p.ch + ':' + p.mv, on = p.st === 'atk' && m && m.reach && !m.throw && !m.cast && !m.ult;
      if (on && p.t >= m.s && !best[id]) best[id] = ends.reduce((a, n) => ((S.hist[n][0][0] - p.x) * p.f > (S.hist[a][0][0] - p.x) * p.f ? n : a), LIMBS[0]);
      if (on && best[id] && p.t >= m.s - 5 && p.t <= m.s + m.a + 1) { S.limb = best[id]; S.fade = Math.min(1, S.fade + dt * 0.4); S.heavy = !!(m.heavy || m.kd); } else S.fade = Math.max(0, S.fade - dt * 0.13);
      const h = S.hist[S.limb];
      S.m.isVisible = S.fade > 0.02 && !!h && h.length > 3;
      if (!S.m.isVisible) return;
      const tint = (p.sk ? TINT2 : TINT)[p.ch] || TINT.ember, W = S.heavy ? 0.105 : 0.062, power = S.fade * (S.heavy ? 0.95 : 0.6);
      for (let k = 0; k < TRAIL; k++) {
        const a = h[Math.min(k, h.length - 1)], b = h[Math.min(k + 1, h.length - 1)], c = h[Math.max(0, Math.min(k, h.length - 1) - 1)];
        // Across the path, facing the camera
        let dx = c[0] - b[0], dy = c[1] - b[1], dz = c[2] - b[2]; const sp = Math.hypot(dx, dy, dz) || 1e-4; dx /= sp; dy /= sp; dz /= sp;
        const ex = eye.x - a[0], ey = eye.y - a[1], ez = eye.z - a[2];
        let nx = dy * ez - dz * ey, ny = dz * ex - dx * ez, nz = dx * ey - dy * ex; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const u = k / (TRAIL - 1), w = W * (1 - u * 0.75), al = k >= h.length - 1 ? 0 : power * (1 - u) * clamp(sp * 5 - 0.12, 0, 1);
        for (let r = 0; r < rows; r++) {
          const o = (k * rows + r) * 3, q = (k * rows + r) * 4, s = (r - 1) * w, core = r === 1 ? 1 : 0;
          S.P[o] = a[0] + nx * s; S.P[o + 1] = a[1] + ny * s; S.P[o + 2] = a[2] + nz * s;
          S.C[q] = tint[0]; S.C[q + 1] = tint[1]; S.C[q + 2] = tint[2]; S.C[q + 3] = al * core;
        }
      }
      writeVertices(S.m, { position: S.P, color: S.C });
    },
  };
}

// ---------------------------------------------------------------- Shock rings, streaks, contact shadows
export function createImpacts(B, scene, spark) {
  const canvas = (name, size, draw) => { const t = new B.DynamicTexture(name, { width: size, height: size }, scene, true); draw(t.getContext(), size); t.hasAlpha = true; t.update(); return t; };
  const ringTex = canvas('ringTex', 256, (g, n) => {
    const c = n / 2, r = g.createRadialGradient(c, c, c * 0.74, c, c, c * 0.98);
    r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.55, 'rgba(255,255,255,.25)'); r.addColorStop(0.8, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, n, n);
  });
  // A burst of thin rays: reads as a hard blow, unlike a soft round glow
  const starTex = canvas('starTex', 256, (g, n) => {
    const c = n / 2; g.translate(c, c); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const a = i * 2.399, len = c * (0.45 + 0.5 * ((i * 37) % 17) / 17), w = 2 + (i * 13) % 5;
      g.save(); g.rotate(a);
      const l = g.createLinearGradient(0, 0, len, 0); l.addColorStop(0, 'rgba(255,255,255,.95)'); l.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = l; g.beginPath(); g.moveTo(0, -w); g.lineTo(len, 0); g.lineTo(0, w); g.fill(); g.restore();
    }
    const r = g.createRadialGradient(0, 0, 0, 0, 0, c * 0.3); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(-c, -c, n, n);
  });
  const glow = (name, tex) => {
    const m = new B.StandardMaterial(name, scene);
    m.emissiveTexture = m.opacityTexture = tex; m.disableLighting = true; m.backFaceCulling = false; m.fogEnabled = false; m.disableDepthWrite = true; m.alphaMode = B.Engine.ALPHA_ADD;
    m.diffuseColor = B.Color3.Black(); m.specularColor = B.Color3.Black();
    return m;
  };
  const pool = Array.from({ length: 6 }, (_, i) => {
    const flat = i >= 4, m = flat ? B.MeshBuilder.CreateGround('shock' + i, { width: 1, height: 1 }, scene) : B.MeshBuilder.CreatePlane('shock' + i, { size: 1 }, scene);
    m.material = glow('shockM' + i, i % 2 || flat ? ringTex : starTex); m.isPickable = false; m.isVisible = false;
    if (!flat) m.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
    return { m, t: 1, life: 1, size: 1, k: 1 };
  });
  let star = 0, ground = 0;
  const go = (o, x, y, z, size, life, k, rgb) => { o.m.position.set(x, y, z); o.size = size; o.life = life; o.t = 0; o.k = k; o.m.material.emissiveColor = new B.Color3(...rgb); o.m.isVisible = true; if (o.m.billboardMode) o.m.rotation.z = Math.random() * 6; };
  return {
    meshes: pool.map((o) => o.m),
    hit(x, y, power, rgb) {
      const i = (star++ % 2) * 2;
      go(pool[i], x, y, -0.32, 0.75 + power * 0.95, 9, 0.9, rgb.map((c) => 0.55 + c * 0.6));
      if (power > 0.6) go(pool[i + 1], x, y, -0.28, 1 + power * 0.9, 11, 0.09, rgb);
    },
    slam(x, power, rgb) { go(pool[4 + ground++ % 2], x, 0.05, 0, 2.2 + power * 2.4, 24, 0.55, rgb); },
    update(dt) {
      for (const o of pool) if (o.m.isVisible) {
        o.t += dt; const u = o.t / o.life;
        if (u >= 1) { o.m.isVisible = false; continue; }
        const e = 1 - (1 - u) ** 3; o.m.scaling.setAll(o.size * (0.3 + 0.7 * e)); o.m.material.alpha = o.k * (1 - u) ** 1.6;
      }
    },
    spark,
  };
}

/** Soft shadows under the hips and both feet: they tie the bodies to the baked floor */
export function createContacts(B, scene, tex) {
  const mat = new B.StandardMaterial('contactM', scene);
  mat.diffuseTexture = tex; mat.useAlphaFromDiffuseTexture = true; mat.disableLighting = true; mat.emissiveColor = B.Color3.Black(); mat.specularColor = B.Color3.Black(); mat.alpha = 0.8;
  const pads = [0, 1].map((i) => ['pelvis', 'ball_l', 'ball_r'].map((n, k) => {
    const m = B.MeshBuilder.CreateGround('contact' + i + k, { width: k ? 0.5 : 1.35, height: k ? 0.3 : 0.7 }, scene);
    m.material = mat; m.isPickable = false; m.position.y = 0.03 + k * 0.002; return { n, m, k };
  }));
  return (i, body, p) => {
    for (const { n, m, k } of pads[i]) {
      const node = body.N && body.N[n];
      m.isVisible = !p.hd && (!!node || !k) && p.y > -0.4;
      if (!m.isVisible) continue;
      const q = node ? node.getAbsolutePosition() : { x: p.x, y: p.y + 0.95, z: 0 }, h = Math.max(0, k ? q.y - 0.05 : p.y), s = clamp(1 - h * (k ? 1.7 : 0.32), 0, 1);
      m.position.x = q.x; m.position.z = q.z; m.scaling.set(0.55 + 0.45 * s, 1, 0.55 + 0.45 * s); m.visibility = k ? s : 0.35 + 0.65 * s;
      if (m.visibility < 0.03) m.isVisible = false;
    }
  };
}

// ---------------------------------------------------------------- Finisher
/** Where the camera is → fills pos and tgt; returns { roll, fov, cut } */
export function sceneCamera(cin, pos, tgt) {
  const S = SCENES[cin.k] || SCENES.ember, c = shotAt(S, cin.t), f = cin.f, ang = c.ang * f;
  tgt.set(cin.x + f * c.x, c.y, 0);
  pos.set(tgt.x + Math.sin(ang) * c.r, Math.max(0.28, c.h), -Math.cos(ang) * c.r);
  return { roll: c.roll * f, fov: c.fov, cut: c.cut };
}
/**
 * Call after the camera was turned, every frame. Babylon turns its "up" along only on a frame where rotation.z changes, so
 * the frame in which the roll of a grab or a finisher ended left its own "up" behind, and the picture stayed tilted.
 */
export function levelCamera(B, cam) {
  const r = cam.rotation, sx = Math.sin(r.x), cx = Math.cos(r.x), sy = Math.sin(r.y), cy = Math.cos(r.y), sz = Math.sin(r.z), cz = Math.cos(r.z);
  cam.upVector.set(cz * sx * sy - sz * cy, cz * cx, cz * sx * cy + sz * sy);
}
export const sceneName = (k, en) => (SCENES[k] ? SCENES[k].name[en ? 'en' : 'fa'] : '');

/** Light during a scene: how dark the arena gets and the tint of the element */
export function sceneLight(cin) {
  if (!cin) return null;
  const S = SCENES[cin.k] || SCENES.ember, u = cin.t;
  const near = S.hits.reduce((m, h) => (u >= h[0] && u < h[0] + 14 ? Math.max(m, (1 - (u - h[0]) / 14) * h[1]) : m), 0);
  return { dim: 0.22 + 0.5 * near, tint: { ember: [1, 0.62, 0.36], frost: [0.52, 0.8, 1], shadow: [0.68, 0.55, 1], kaveh: [1, 0.72, 0.5], dancer: [1, 0.7, 0.42], zahhak: [1, 0.52, 0.46], rostam: [1, 0.86, 0.66], sohrab: [0.5, 0.7, 1], arash: [1, 0.86, 0.66], hashashin: [0.78, 0.86, 1] }[cin.k] || [1, 1, 1] };
}

/** The camera of a grab: shots from grabs.js, mirrored with the side of the attacker */
export function grabCamera(p, pos, tgt, v) {
  const G = GRABS[p.ch], c = shotAt(G, p.t), f = sideOf(G, p), ang = c.ang * f;
  tgt.set((G.path ? middleOf(G, p) : p.x + (v.x - p.x) * shareAt(G, p.t)) + f * c.x, c.y, 0);
  pos.set(clamp(tgt.x + Math.sin(ang) * c.r, -5.6, 5.6), Math.max(0.28, c.h), -Math.cos(ang) * c.r);
  return { roll: c.roll * f, cut: -1 };
}

/** Effects that run on during a grab (the blows themselves are beats in grabs.js) */
export function createGrabFx(B, fire, ice, impacts) {
  let last = -1;
  const e = new B.Vector3(), h = new B.Vector3();
  return (s, fighters) => {
    const i = s.p.findIndex((p) => p.st === 'throwing' && GRABS[p.ch]?.path && p.gl === GRABS[p.ch].len);
    if (i < 0) { last = -1; return; }
    const p = s.p[i], v = s.p[1 - i], N = fighters[1 - i]?.N, G = GRABS[p.ch], f = p.f, t = p.t, T = fire.frame();
    const at = (n) => t !== last && last < n && t >= n, span = (x, y) => clamp((t - x) / 6, 0, 1) * clamp((y - t) / 6, 0, 1);
    if (p.ch === 'frost' && N) {
      // Ice grows from the wrist up to the shoulder
      const [a0, a1] = G.arm;
      if (t >= a0 && t < 120) {
        const grown = clamp((t - a0) / 26, 0, 1), left = 1 - 0.35 * clamp((t - a1) / 10, 0, 1);
        const [hand, elbow, shoulder] = ['hand_l', 'lowerarm_l', 'upperarm_l'].map((n) => N[n].getAbsolutePosition());
        ice.rind(hand, elbow, clamp(grown * 2, 0, 1), left); ice.rind(elbow, shoulder, clamp(grown * 2 - 1, 0, 1) * 0.8, 1.15 * left);
        e.copyFrom(hand); ice.chill(e.x, e.y, e.z, 0.22, 5);
        if (t < a1) ice.lamp(1, e.x, e.y, -0.6, 2 * grown, true);
      }
      // One foot is frozen to the floor
      const [b0, b1] = G.foot, q = N.ball_r.getAbsolutePosition();
      if (at(b0)) { ice.floe('grab', q.x - 0.4, q.x + 0.4, 0.45, 0.8, 0.7); ice.cloud(q.x, 0.15, 0.3, 24, 0.3); }
      if (t !== last && t >= b0 && t < b0 + 12 && t % 2 === 0) { const w = t * 1.9; ice.spike(q.x + Math.cos(w) * 0.17, q.z + Math.sin(w) * 0.15, 0.2 + (t % 3) * 0.07, 0.1, -Math.cos(w) * 0.25, (b1 - t) / 60 + 0.25); }
      if (t >= b0 && t < b1) ice.chill(q.x, 0.15, q.z, 0.35, 6);
      if (at(120)) { h.copyFrom(N.spine_03.getAbsolutePosition()); ice.shards(h.x, h.y, 30, 3.4, -f * 0.8, 0.9, 0.12); ice.cloud(h.x, h.y, 0.3, 34, 0.16); ice.shards(q.x, 0.2, 16, 2.6, 0, 0.9, 0.1); }
      if (at(132)) impacts.slam(v.x, 0.7, [0.5, 1.1, 1.7]);
    } else if (p.ch === 'shadow') {
      fire.hue(p.sk);
      // Hands out of the floor: smoke stands round the one who is dragged in, until he is pulled out again
      const grave = span(26, 96), F_ = sideOf(G, p), gx = middleOf(G, p) + F_ * 0.45;
      for (let j = 0; j < 7 && grave > 0.02; j++) { const w = j * 0.9 + T * 0.05; fire.flame('shade', gx + Math.cos(w) * 0.42, 0.02, 0.05 + Math.sin(w) * 0.3, 0, 1, 0, 0.75 + 0.25 * Math.sin(j * 1.9), 0, 0.1, 0, T * 1.2 + j * 17, 0.95 * grave, j & 1); }
      if (at(12) || at(28)) fire.smoke(t < 20 ? p.x : gx, 0.25, 0.8, 1);
      if (at(43)) { fire.smoke(gx, 0.35, 1.2); impacts.slam(gx, 0.7, [0.8, 0.3, 1.7]); }
      if (at(56)) fire.smoke(p.x, 0.4, 1, 2);
      if (at(126)) { fire.smoke(v.x, 0.25, 1.2); impacts.slam(v.x, 1.1, [0.8, 0.3, 1.7]); }
      fire.hue(0);
    }
    last = t;
  };
}

/** Effects of the scenes, on top of what the bodies carry themselves */
export function createSceneFx(B, scene, fire, ice, impacts) {
  let last = -1;
  return (s) => {
    const c = s.cin;
    if (!c) { last = -1; return; }
    const t = c.t, fresh = t !== last, a = s.p[c.a], v = s.p[1 - c.a], f = c.f, T = fire.frame();
    const at = (n) => fresh && last < n && t >= n, span = (x, y) => clamp((t - x) / 6, 0, 1) * clamp((y - t) / 8, 0, 1);
    if (c.k === 'ember') {
      // A ring of low fire closes the two in
      const ring = span(4, 206);
      for (let i = 0; i < 9 && ring > 0.02; i++) { const w = i / 9 * 6.283 + 0.35, x = c.x + f * 0.35 + Math.cos(w) * 2.05, z = 0.55 + Math.sin(w) * 1.15; if (z > -0.35) fire.flame('torch', x, 0, z, 0, 1, 0, 0.75 + 0.25 * Math.sin(i * 2.3), 0, 0.1, 0, T + i * 17, 0.85 * ring, i & 1); }
      for (const [n, k] of [[17, 0.26], [33, 0.3], [52, 0.42]]) if (at(n)) { fire.puff(v.x - f * 0.12, n === 52 ? 1.0 : 1.5, k); impacts.slam(v.x, 0.3, [1.5, 0.55, 0.12]); }
      if (at(82)) { fire.puff(v.x + f * 0.05, 1.2, 0.6); impacts.slam(v.x, 0.5, [1.6, 0.6, 0.15]); }
      // The point of the blade is in the floor: a crack of fire runs to the victim, and there the furnace opens
      const crack = clamp((t - 100) / 11, 0, 1), low = 1 - clamp((t - 150) / 16, 0, 1), k = span(109, 152);
      if (crack > 0) for (let i = 0; i < 8; i++) if (i / 8 < crack && low > 0.02) fire.flame('torch', a.x + (v.x - a.x) * (i + 1.2) / 8.6, 0.01, 0.05 * Math.sin(i * 2.1), 0, 1, 0, 0.34 + 0.2 * k, 0, 0, 0, T + i * 21, 0.9 * low, i & 1);
      if (t >= 100 && t < 124) fire.lamp(1, a.x + f * 0.4, 0.3, -0.4, 4 * crack);
      if (k > 0.02) {
        fire.flame('pillar', v.x, 0, 0.16, 0, 1, 0, 3.4 * k, 0, 0, 0, T * 1.4 + 13, 0.85 * k, true);
        fire.flame('pillar', v.x + 0.12, -0.02, -0.16, 0, 1, 0, 1.5 * k, 0, 0, 0, T * 1.5, 0.45 * k, false);
        fire.lamp(1, v.x, 0.9, -0.5, 10 * k); fire.spark(v.x, 0.2, 0, 0.8); fire.spark(v.x, 1.2, 0, 0.9);
      }
      if (at(112)) impacts.slam(v.x, 1.0, [1.6, 0.6, 0.15]);
      if (at(146)) { fire.puff(v.x, v.y + 0.8, 0.85); impacts.slam(v.x, 0.6, [1.6, 0.6, 0.15]); }
      if (at(153)) impacts.slam(v.x, 1.2, [1.6, 0.6, 0.15]);
      // Embers creep to the one who lies there while he holds his hand open; the fist closes, and they go up at once
      const creep = clamp((t - 158) / 22, 0, 1) * (t < 183 ? 1 : 0), out = span(181, 214);
      for (let i = 0; i < 10 && creep > 0.02; i++) { const w = i * 0.628 + t * 0.03, r = 1.25 - 0.85 * creep; fire.flame('torch', v.x + Math.cos(w) * r, 0.01, Math.sin(w) * r * 0.6, -Math.cos(w) * 0.5, 0.8, 0, 0.20 + 0.28 * creep, 0, 0, 0, T + i * 13, 0.9 * creep, i & 1); }
      if (creep > 0) fire.lamp(1, v.x, 0.4, -0.5, 3 * creep);
      if (at(182)) { fire.puff(v.x, 0.5, 1.5); impacts.slam(v.x, 1.4, [1.6, 0.6, 0.15]); }
      if (out > 0.02) { fire.flame('pillar', v.x, 0, 0.2, 0, 1, 0, 2.7 * out, 0, 0, 0, T * 1.4, 0.8 * out, false); fire.lamp(1, v.x, 0.9, -0.5, 10 * out); fire.spark(v.x, 0.5, 0, 0.9); }
    } else if (c.k === 'frost') {
      if (fresh && t >= 24 && t < 44 && t % 2 === 0) { const u = (t - 24) / 20, w = t * 1.9; ice.spike(a.x + f * (0.35 + u * 0.75), Math.sin(w) * 0.3, 0.16 + 0.22 * u, 0.13, f * 0.3, 2.2 - u); }
      if (at(26)) { ice.floe('scene', a.x + f * 0.3, v.x + f * 0.7, 0.95, 2.2, 1); ice.cloud(v.x, 0.3, 0.5, 40, 0.4); }
      if (fresh && t >= 40 && t < 60 && t % 3 === 0) { const w = t * 2.4; ice.spike(v.x + Math.cos(w) * 0.5, Math.sin(w) * 0.36, 0.4 + (t - 40) * 0.024, 0.17, Math.cos(w) * 0.5, 1.5); }
      if (t > 36 && t < 138) { ice.chill(v.x, 0.9, 0, 0.55, 9); ice.lamp(1, v.x, 1.1, -0.7, 2.6 + Math.sin(t * 0.2) * 0.4, true); }
      // Shards of the shot fly on and stick in the ice
      if (t >= 60 && t < 88) for (let i = 0; i < 3; i++) { const w = i * 2.1 + t * 0.09, k = ease((t - 60) / 12), g = clamp((t - 82) / 5, 0, 1); ice.dart(a.x + f * (0.45 + g * 0.8) + Math.cos(w) * 0.32 * (1 - g), 1.25 + Math.sin(w) * 0.36 * (1 - g), -0.15, f, 0.85 * k, T + i * 9, 0.8); }
      if (at(87)) ice.hit(v.x - f * 0.2, 1.25, f, 0.9);
      if (at(138)) { ice.shatter(v.x); ice.hit(v.x, 1.3, f, 1.6); impacts.slam(v.x, 1, [0.5, 1.1, 1.7]); for (let i = 0; i < 12; i++) { const w = i / 12 * 6.283; ice.spike(v.x + Math.cos(w) * 0.75, Math.sin(w) * 0.5, 0.3 + (i % 3) * 0.2, 0.17, Math.cos(w) * 0.9, 1); } }
      if (fresh && t > 176 && t < 206 && t % 4 === 0) { const w = t * 1.7; ice.spike(v.x + Math.cos(w) * 0.42, Math.sin(w) * 0.3, 0.55 + (t - 176) * 0.03, 0.2, Math.cos(w) * 0.35, 0.7); }
    } else if (c.k === 'shadow') {
      const veil = span(30, 212);
      for (let i = 0; i < 8 && veil > 0.02; i++) { const w = i / 8 * 6.283 + T * 0.012, x = c.x + f * 0.2 + Math.cos(w) * 2.1, z = 0.7 + Math.sin(w) * 0.9; fire.flame('shade', x, 0, z, 0, 1, 0, 1.5 + 0.3 * Math.sin(i * 1.9), 0, 0.1, 0, T + i * 23, 1.1 * veil, i & 1); }
      if (at(60)) fire.smoke(a.x, 1, 1.1, 1);
      for (const n of [68, 98, 121]) if (at(n)) fire.smoke(a.x, a.y + 0.9, 1);
      for (const n of [93, 116]) if (at(n)) fire.smoke(a.x, a.y + 0.9, 0.9);
      if (t > 122 && t < 150) for (let i = 0; i < 5; i++) fire.flame('shade', a.x - f * 0.1, a.y + 0.9 + i * 0.3, -0.05, 0, 1, 0, 1.2, 0, 0.2, 0, T * 1.3 + i * 13, 1.3, i & 1);
      if (at(145)) { fire.smoke(v.x, 0.25, 1.3); impacts.slam(v.x, 1.1, [0.8, 0.3, 1.7]); }
      if (t > 158) { const k = ease((t - 158) / 40); for (let i = 0; i < 9; i++) { const w = i * 0.7 + T * 0.09, r = 1.15 * (1.1 - k); fire.flame('shade', v.x + Math.cos(w) * r, 0.05 + k * 0.5, Math.sin(w) * r * 0.55, 0, 1, 0, 0.7 + k * 0.9, -Math.cos(w) * 0.3 * k, 0.1, 0, T + i * 11, 1.2, i & 1); } fire.lamp(1, v.x, 0.7, -0.5, 1.5 + 3.5 * k, 'violet'); }
    } else if (c.k === 'dancer') {
      // Low fire closes the two in; from the third blow a spiral of it lifts the victim, until both rings strike the floor
      const ring = span(4, 180);
      for (let i = 0; i < 9 && ring > 0.02; i++) { const w = i / 9 * 6.283 + T * 0.02, x = c.x + f * 0.3 + Math.cos(w) * 2.05, z = 0.55 + Math.sin(w) * 1.15; if (z > -0.35) fire.flame('torch', x, 0, z, 0, 1, 0, 0.62 + 0.25 * Math.sin(i * 2.3), 0, 0.1, 0, T + i * 19, 0.85 * ring, i & 1); }
      for (const n of [30, 54]) if (at(n)) { fire.puff(v.x + f * 0.1, 1.1, 0.42); impacts.slam(v.x, 0.3, [1.5, 0.6, 0.14]); }
      if (at(80)) { fire.puff(v.x, 0.2, 0.7); impacts.slam(v.x, 0.7, [1.5, 0.6, 0.14]); }
      const spiral = span(84, 156);
      for (let i = 0; i < 26 && spiral > 0.02; i++) {
        const u = i / 26, w = u * 12.6 - t * 0.24, r = (0.48 + 0.3 * u) * (1.15 - 0.25 * spiral);
        fire.flame('torch', v.x + Math.cos(w) * r, 0.03 + u * 1.9 * spiral, Math.sin(w) * r * 0.8, -Math.sin(w) * 0.5, 0.85, 0, 0.78 + 0.2 * Math.sin(i * 1.7), 0, 0.12, 0, T * 1.2 + i * 13, 0.95 * spiral, i & 1);
      }
      if (spiral > 0.02) { fire.lamp(1, v.x, 1.1, -0.6, 8 * spiral); fire.spark(v.x, 0.3, 0, 0.9); fire.spark(v.x, 1.4, 0, 0.9); }
      if (at(160)) { fire.puff(v.x, 0.2, 1.1); impacts.slam(v.x, 1.2, [1.6, 0.65, 0.15]); }
      const after = span(160, 190);
      if (after > 0.02) { fire.flame('pillar', v.x, 0, 0.12, 0, 1, 0, 2.6 * after, 0, 0, 0, T * 1.4, 0.8 * after, false); fire.lamp(1, v.x, 0.8, -0.5, 9 * after); }
    } else if (c.k === 'kaveh' && at(154)) impacts.slam(v.x, 1.1, [1.6, 0.6, 0.15]);
    else if (c.k === 'zahhak') { if (at(30)) impacts.slam(v.x, 0.6, [1.5, 0.12, 0.16]); if (at(160)) impacts.slam(v.x, 1.4, [1.5, 0.14, 0.18]); }
    else if (c.k === 'rostam') { if (at(124)) impacts.slam(v.x, 0.7, [1.5, 0.85, 0.14]); if (at(160)) impacts.slam(v.x, 1.3, [1.5, 0.88, 0.16]); }
    else if (c.k === 'sohrab') { if (at(106)) impacts.slam(v.x, 0.8, [0.12, 0.45, 1.6]); if (at(162)) impacts.slam(v.x, 1.2, [0.14, 0.5, 1.7]); }
    else if (c.k === 'arash' && at(201)) impacts.slam(v.x, 1.0, [1.5, 0.88, 0.16]);
    else if (c.k === 'hashashin' && at(180)) impacts.slam(a.x, 0.5, [0.9, 0.86, 0.7]);
    last = t;
  };
}
