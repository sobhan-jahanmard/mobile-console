// What Zahhak calls up out of the red light: his throne, which stands under him whenever he sits, and the dragon of Ahriman that his two serpents
// become in his finisher (L1). Model: art/zahhak/court.py. When and where they are there: zahhak.js; everything follows from the snapshot, so a guest online sees the same.
import { edgeLight } from './cinema.js';
import { writeVertices } from './buffers.js';
import { clamp, lerp } from './rig.js';

const FILE = '/games/duel/assets/zahhak/court.glb', PI = Math.PI;
const HIGH = 2.2;          // the throne with its horns
const LONG = 7.14;         // the dragon's body
const SAMPLES = 96;        // points of the line it lies on
const HINGE = [0.02, -0.028];

export const loadCourt = () => fetch(FILE).then((r) => { if (!r.ok) throw new Error('court.glb ' + r.status); return r.arrayBuffer(); });

/** The models, once per match. The points are taken out of the file and turned into the game's own space: y up, z = away from the camera of a fighter who looks along x */
export async function courtProp({ B, scene, data }) {
  const c = await B.SceneLoader.LoadAssetContainerAsync('', new Uint8Array(data.court), scene, undefined, '.glb'), parts = {}, burn = [];
  for (const m of c.meshes) {
    const n = m.name.replace(/_primitive\d+$/, ''), P = m.getVerticesData('position'); if (!P || !/^(Throne|Drake)/.test(n)) continue;
    const Q = Float32Array.from(P), N = Float32Array.from(m.getVerticesData('normal')), I = Array.from(m.getIndices());
    for (let i = 2; i < Q.length; i += 3) { Q[i] = -Q[i]; N[i] = -N[i]; }
    for (let i = 0; i < I.length; i += 3) { const k = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = k; }
    parts[n] = { P: Q, N, I, U: Float32Array.from(m.getVerticesData('uv')), material: m.material };
  }
  for (const m of new Set(Object.values(parts).map((p) => p.material))) {
    const drake = /Drake/.test(m.name); m.maxSimultaneousLights = 6; m.environmentIntensity = drake ? 1.15 : 1.0; m.backFaceCulling = false;
    if (drake) m.emissiveIntensity = 0.8;
    edgeLight(B, m).edge(drake ? [1.0, 0.16, 0.12] : [1.0, 0.62, 0.44], drake ? 0.42 : 0.32); burn.push(ember(B, m));
  }
  return { parts, burn, dispose() { c.dispose(); for (const p of Object.values(parts)) p.material.dispose(false, true); } };
}

/** It comes out of red light and burns away into it. at: [height above which nothing is there yet, how much of it has burnt away 0…1, -, on] */
function ember(B, material) {
  let own = null;
  class Ember extends B.MaterialPluginBase {
    constructor(m) { super(m, 'CourtEmber', 210, { COURTEMBER: false }); this._enable(true); }
    prepareDefines(d) { d.COURTEMBER = true; }
    getClassName() { return 'CourtEmber'; }
    getUniforms() { return { ubo: [{ name: 'emberAt', size: 4, type: 'vec4' }], fragment: 'uniform vec4 emberAt;' }; }
    bindForSubMesh(ubo) { const v = own || [0, 0, 0, 0]; ubo.updateFloat4('emberAt', v[0], v[1], v[2], v[3]); }
    getCustomCode(type) {
      return type !== 'fragment' ? null : {
        CUSTOM_FRAGMENT_MAIN_BEGIN: `
          float emberD = -9.;
          if (emberAt.w > .5) {
            vec3 q = vPositionW * 8.; float n = sin(q.x * 1.7 + sin(q.y * 1.3 + q.z) * 1.6) * sin(q.y * 2.1 + sin(q.z * 1.9 + q.x) * 1.4) * .5 + sin(q.x * 4.3 + q.y * 3.7 + q.z * 5.1) * .22;
            emberD = max(vPositionW.y - emberAt.x + n * .13, emberAt.y > .001 ? (emberAt.y * 1.7 - .85 + n) * .5 : -9.);
            if (emberD > 0.) discard;
          }`,
        CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: 'if (emberAt.w > .5) finalEmissive += vec3(1.7, .10, .07) * (exp(emberD * 22.) * 2.2 + exp(emberD * 5.) * .30) + vec3(1., .5, .4) * exp(emberD * 60.) * 1.4;',
      };
    }
  }
  new Ember(material);
  return (v) => { own = v; };
}

export function createCourt({ B, scene, prop, shadow }) {
  const meshes = [], T = prop.parts;
  /** state: what the burning edge needs, one for the throne and one for the dragon */
  function part(name, state, moving) {
    const p = T[name], m = new B.Mesh('court' + name, scene);
    m.setVerticesData('position', p.P.slice(), !!moving); m.setVerticesData('normal', p.N.slice(), !!moving); m.setVerticesData('uv', p.U); m.setIndices(p.I);
    Object.assign(m, { material: p.material, isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true }); m.rotationQuaternion = new B.Quaternion();
    m.onBeforeRenderObservable.add(() => { for (const b of prop.burn) b(state); });
    shadow?.addShadowCaster(m); m.setEnabled(false); meshes.push(m); return m;
  }
  const seatAt = [0, 0, 0, 0], beastAt = [99, 0, 0, 0];
  const chair = part('Throne', seatAt), body = part('DrakeBody', beastAt, true), head = part('DrakeHead', beastAt), jaw = part('DrakeJaw', beastAt);
  // the body: every point belongs to a place along the line and keeps its offset across it
  const P0 = T.DrakeBody.P, N0 = T.DrakeBody.N, n = P0.length / 3, P = new Float32Array(n * 3), Q = new Float32Array(n * 3);
  const L = new Float32Array(SAMPLES * 3), F = new Float32Array(SAMPLES * 3), U = new Float32Array(SAMPLES * 3), S = new Float32Array(SAMPLES * 3);
  const M = new B.Matrix(), v = [0, 0, 0], q = new B.Quaternion();

  /** x, z: where he sits · f: the way he looks · y: how deep it stands in the floor · k: 0…1 how much of it is there · turn: towards the camera */
  function throne(x, z, f, y, k, turn = 0.2) {
    const on = k > 0.02; if (chair.isEnabled() !== on) chair.setEnabled(on); if (!on) return;
    chair.position.set(x, y, z); B.Quaternion.RotationYawPitchRollToRef(-f * (PI / 2 - turn), 0, 0, chair.rotationQuaternion);
    seatAt[0] = k >= 1 ? 99 : y + lerp(-0.1, HIGH + 0.2, k); seatAt[3] = k < 1 ? 1 : 0;
  }
  const norm = (A, i) => { const l = Math.hypot(A[i], A[i + 1], A[i + 2]) || 1e-6; A[i] /= l; A[i + 1] /= l; A[i + 2] /= l; };
  /**
   * line(s, out): where the point s metres along its way lies · at: how far the neck has come · back(point, out): the way its spines point there
   * dir: where the head looks · gape 0…1 · gone: 0…1 burnt away · size: how thick
   */
  function dragon({ line, at, back, dir, gape, gone = 0, size = 1 }) {
    const on = gone < 0.99 && at > 0.05; for (const m of [body, head, jaw]) if (m.isEnabled() !== on) m.setEnabled(on); if (!on) return;
    beastAt[1] = gone; beastAt[3] = gone > 0.001 ? 1 : 0;
    const step = LONG / (SAMPLES - 1), tail = at - LONG;
    for (let i = 0; i < SAMPLES; i++) { line(Math.max(0, tail + i * step), v); L.set(v, i * 3); }
    for (let i = 0; i < SAMPLES; i++) {
      const o = i * 3, a = Math.max(0, i - 1) * 3, b = Math.min(SAMPLES - 1, i + 1) * 3;
      for (let j = 0; j < 3; j++) F[o + j] = L[b + j] - L[a + j];
      if (Math.hypot(F[o], F[o + 1], F[o + 2]) < 1e-5) { F[o] = 0; F[o + 1] = 1; F[o + 2] = 0; } norm(F, o);
      v[0] = L[o]; v[1] = L[o + 1]; v[2] = L[o + 2]; back(v, v); U.set(v, o);
    }
    // where its back points changes slowly along the body, however sharp the line turns
    for (let r = 0; r < 3; r++) for (let i = SAMPLES - 2; i > 0; i--) for (let j = 0; j < 3; j++) U[i * 3 + j] = 0.5 * U[i * 3 + j] + 0.25 * (U[i * 3 + j - 3] + U[i * 3 + j + 3]);
    for (let i = 0; i < SAMPLES; i++) {
      const o = i * 3, d = U[o] * F[o] + U[o + 1] * F[o + 1] + U[o + 2] * F[o + 2]; for (let j = 0; j < 3; j++) U[o + j] -= F[o + j] * d; norm(U, o);
      S[o] = F[o + 1] * U[o + 2] - F[o + 2] * U[o + 1]; S[o + 1] = F[o + 2] * U[o] - F[o] * U[o + 2]; S[o + 2] = F[o] * U[o + 1] - F[o + 1] * U[o];
    }
    for (let i = 0; i < n; i++) {
      const o = i * 3, s = P0[o], x = clamp(s / step, 0, SAMPLES - 1.001), k = Math.floor(x), w = x - k, a = k * 3, b = a + 3, seen = clamp((s + tail) / 0.5, 0, 1) * size, u = P0[o + 1] * seen, z = P0[o + 2] * seen, e = s - x * step, nf = N0[o], nu = N0[o + 1], ns = N0[o + 2];
      for (let j = 0; j < 3; j++) {
        const ff = F[a + j] + (F[b + j] - F[a + j]) * w, uu = U[a + j] + (U[b + j] - U[a + j]) * w, ss = S[a + j] + (S[b + j] - S[a + j]) * w;
        P[o + j] = L[a + j] + (L[b + j] - L[a + j]) * w + uu * u + ss * z + ff * e; Q[o + j] = ff * nf + uu * nu + ss * ns;
      }
    }
    writeVertices(body, { position: P, normal: Q });
    // the head sits on the end of the neck
    const e = (SAMPLES - 1) * 3, l = Math.hypot(...dir) || 1, fx = dir[0] / l, fy = dir[1] / l, fz = dir[2] / l; let ux = U[e], uy = U[e + 1], uz = U[e + 2]; const d = ux * fx + uy * fy + uz * fz; ux -= fx * d; uy -= fy * d; uz -= fz * d; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const sx = fy * uz - fz * uy, sy = fz * ux - fx * uz, sz = fx * uy - fy * ux;
    B.Matrix.FromValuesToRef(fx, fy, fz, 0, ux, uy, uz, 0, sx, sy, sz, 0, 0, 0, 0, 1, M); B.Quaternion.FromRotationMatrixToRef(M, head.rotationQuaternion);
    const grow = clamp(at / 0.5, 0.05, 1) * size; for (const m of [head, jaw]) m.scaling.setAll(grow);
    head.position.set(L[e] + fx * 0.06 * grow, L[e + 1] + fy * 0.06 * grow, L[e + 2] + fz * 0.06 * grow);
    const hx = HINGE[0] * grow, hy = HINGE[1] * grow; jaw.position.set(head.position.x + fx * hx + ux * hy, head.position.y + fy * hx + uy * hy, head.position.z + fz * hx + uz * hy);
    B.Quaternion.RotationAxisToRef(B.Axis.Z, -0.95 * gape, q); head.rotationQuaternion.multiplyToRef(q, jaw.rotationQuaternion);
  }
  const mouth = [0, 0, 0];
  return {
    meshes, throne, dragon,
    /** the middle of its mouth, for the light */
    mouth() { const m = head.computeWorldMatrix(true).m; for (let i = 0; i < 3; i++) mouth[i] = m[12 + i] + m[i] * 0.3 - m[4 + i] * 0.05; return mouth; },
    /** a point of its body: 0 the tail, 1 the neck */
    along(u, o) { const x = clamp(u, 0, 1) * (SAMPLES - 1), k = Math.min(SAMPLES - 2, Math.floor(x)), w = x - k; for (let j = 0; j < 3; j++) o[j] = L[k * 3 + j] + (L[k * 3 + 3 + j] - L[k * 3 + j]) * w; return o; },
    rest() { for (const m of [body, head, jaw]) if (m.isEnabled()) m.setEnabled(false); },
    hide() { for (const m of meshes) if (m.isEnabled()) m.setEnabled(false); },
  };
}
