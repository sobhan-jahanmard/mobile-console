// یخ واقعی‌نما: یه شیدر برای همه‌ی یخ‌های صحنه (پرتابه، پوسته‌ی حریف یخ‌زده، خرده‌یخ، یخ روی زمین).
// - نور محیط میدان از داخل یخ می‌شکنه و از روش بازتاب می‌شه، پس مشعل‌ها توی یخ دیده می‌شن.
// - ترک‌ها و ابرهای سفید در سه عمق خونده می‌شن (models/frost/ice.jpg)، برای همین داخل یخ عمق داره.
// - سطح‌ها تخت‌اند و لبه‌ها برق می‌زنن.
// همه‌ی خرده‌یخ‌ها و بلورهای زمین با هم یک draw call‌اند. هر فریم: begin → ... → end.

import { FROST_DIR, radialTexture } from './fire.js';

const VS = `precision highp float;
attribute vec3 position; attribute vec3 normal;
#include<bonesDeclaration>
#include<instancesDeclaration>
uniform mat4 viewProjection; uniform vec3 eye; uniform float swell;
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vV; varying vec3 vA;
void main() {
#include<instancesVertex>
#include<bonesVertex>
  vec3 n = normalize(normal);
  vec4 w = finalWorld * vec4(position + n * swell, 1.);
  mat3 m = mat3(finalWorld);
  vW = w.xyz; vN = m * n; vO = position; vA = n;
  vV = (eye - w.xyz) * m;
  gl_Position = viewProjection * w;
}`;
// body: یخ توپر · coat: لایه‌ی یخ روی بدن حریف (front: تا کجا بالا اومده ، crack: چقدر به شکستن نزدیکه)
const FS = `precision highp float;
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vV; varying vec3 vA;
uniform vec3 eye; uniform samplerCube env; uniform float envK; uniform sampler2D tex;
uniform float lin; uniform float tile; uniform float alpha; uniform float coat; uniform float front; uniform float crack; uniform float glow;
vec3 around(vec3 d) {
  vec3 plain = mix(vec3(.03, .035, .05), vec3(.30, .34, .42), smoothstep(-.4, .9, d.y)) + vec3(.9, .5, .2) * pow(max(0., 1. - abs(d.y - .25)), 10.) * .35;
  return envK > .5 ? textureCube(env, d).rgb * 1.6 : plain;
}
void main() {
  vec3 V = normalize(eye - vW), N = normalize(vN);
  if (dot(N, V) < 0.) N = -N;
  // هر سطح تخت بافت رو از روبه‌روی خودش می‌گیره
  vec3 a = abs(vA); vec3 q = a.x > a.y && a.x > a.z ? vec3(1., 0., 0.) : a.y > a.z ? vec3(0., 1., 0.) : vec3(0., 0., 1.);
  #define UV(p) (q.x > .5 ? (p).yz : q.y > .5 ? (p).xz : (p).xy)
  vec3 ov = normalize(vV); float down = max(.35, abs(dot(ov, vA)));
  vec3 t0 = texture2D(tex, UV(vO) * tile).rgb;
  vec3 t1 = texture2D(tex, UV(vO - ov * (.10 / (tile * down))) * tile * .8 + .37).rgb;
  vec3 t2 = texture2D(tex, UV(vO - ov * (.24 / (tile * down))) * tile * .6 + .71).rgb;
  // پستی و بلندی ریز از ارتفاع بافت
  vec3 px = dFdx(vW), py = dFdy(vW); float hx = dFdx(t0.b), hy = dFdy(t0.b);
  vec3 r1 = cross(py, N), r2 = cross(N, px); float det = dot(px, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  N = normalize(abs(det) * N - g * mix(.010, .016, coat));
  float nv = clamp(dot(N, V), 0., 1.), fr = .035 + .965 * pow(1. - nv, 4.), rim = pow(1. - nv, 2.2);
  float cracks = t0.r * .55 + t1.r * .8 + t2.r * .5, cloud = t0.g * .35 + t1.g * .45 + t2.g * .35;
  cracks *= 1. + crack * 2.5;
  vec3 R = reflect(-V, N), T = refract(-V, N, .76);
  // نوری که از داخل یخ رد شده: قرمزش گرفته می‌شه
  vec3 through = around(T) * vec3(.26, .62, .98) + around(normalize(T + N * .25)) * vec3(.10, .24, .42);
  vec3 deep = mix(vec3(.018, .085, .20), vec3(.20, .46, .74), rim * .8 + cloud * .35);
  vec3 c = through * (.62 - .3 * cloud) + deep + vec3(.62, .86, 1.) * (cracks * .50 + cloud * .30);
  c = mix(c, around(R) * 1.15 + vec3(.06, .13, .20), fr);
  // برق نور اصلی و نور پشت
  vec3 L1 = normalize(vec3(-.25, .75, -.6)), L2 = normalize(vec3(.35, .45, .8));
  float s1 = pow(max(0., dot(N, normalize(L1 + V))), 180.), s2 = pow(max(0., dot(N, normalize(L2 + V))), 70.), face = max(0., dot(N, L1));
  c += vec3(1., .95, .88) * (s1 * 3.2 + s2 * .9) + vec3(.16, .26, .34) * face;
  c += vec3(.25, .62, 1.) * (glow * (.35 + rim + cracks * .8));
  float o = alpha;
  if (coat > .5) {
    float edge = front - vW.y + (t0.g + t1.b - .9) * .35;
    if (edge < 0.) discard;
    float line = 1. - smoothstep(0., .10, edge), snow = smoothstep(.30, .85, t0.g * 1.1 + max(0., N.y) * .55);
    c = mix(c * vec3(.62, .84, 1.), vec3(.42, .66, .90) * (.35 + .75 * face), snow * .55) + vec3(.4, .75, 1.) * line * 1.4;
    o = clamp(.50 + rim * .55 + cracks * .40 + snow * .3 + line, 0., .96);
  } else o = clamp(alpha + rim * .25 + cracks * .2, 0., 1.);
  if (lin < .5) { c *= vec3(.80, 1.08, 1.50); c = pow(clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.), vec3(.4545)); }
  gl_FragColor = vec4(c * o, o);
}`;
// یخ نازک روی زمین: از وسط به بیرون پخش می‌شه و محو می‌شه
const GVS = `precision highp float;
attribute vec3 position; uniform mat4 world; uniform mat4 viewProjection; varying vec3 vW;
void main() { vec4 w = world * vec4(position, 1.); vW = w.xyz; gl_Position = viewProjection * w; }`;
const GFS = `precision highp float;
varying vec3 vW; uniform vec3 eye; uniform vec4 box; uniform float round; uniform float fade; uniform sampler2D tex; uniform samplerCube env; uniform float envK; uniform float lin;
void main() {
  vec3 t = texture2D(tex, vW.xz * .9).rgb, u = texture2D(tex, vW.xz * 2.7 + .4).rgb;
  vec2 p = abs(vW.xz - box.xy) - (box.zw - round);
  float d = 1. - length(max(p, 0.)) / round;
  float m = smoothstep(.0, .22, d - (1. - fade) * 1.1 - (t.b * .6 + u.g * .5 - .25) * .55);
  vec3 V = normalize(eye - vW), N = normalize(vec3((t.b - .5) * .35, 1., (u.b - .5) * .35)), R = reflect(-V, N);
  float fr = .06 + .94 * pow(1. - max(0., dot(N, V)), 4.);
  float white = clamp(t.g * .55 + u.g * .35 + (1. - smoothstep(.0, .35, d)) * .45, 0., 1.), ck = t.r * .8 + u.r * .35;
  vec3 c = mix(vec3(.05, .16, .27), vec3(.50, .66, .80), white) + vec3(.45, .72, .9) * ck * .6 + (envK > .5 ? textureCube(env, R).rgb : vec3(.25)) * fr * 1.5;
  float o = m * clamp(.42 + white * .4 + ck * .4, 0., .92);
  if (lin < .5) c = pow(clamp(c * 1.1, 0., 1.), vec3(.4545));
  gl_FragColor = vec4(c * o, o);
}`;

// ---------------- شکل بلورها ----------------
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// یه بلور شش‌ضلعی کج‌وکوله از at در جهت dir به طول L و شعاع r. هر مثلث تخته تا لبه‌ها برق بزنن.
function crystal(out, rnd, at, dir, L, r, tail = 0.12) {
  const l = Math.hypot(...dir), d = dir.map((v) => v / l);
  let s = Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]];
  const sl = Math.hypot(...s); s = s.map((v) => v / sl);
  const f = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
  const n = 6, a0 = rnd() * 6.28, flat = 0.72 + rnd() * 0.28;
  const pt = (a, y, k) => [0, 1, 2].map((i) => at[i] + d[i] * y * L + (s[i] * Math.cos(a) + f[i] * Math.sin(a) * flat) * r * k);
  const A = [], M = [], T = [], tip = pt(rnd() * 6.28, 1, 0.12), end = pt(0, -tail, 0);
  for (let i = 0; i < n; i++) {
    const a = a0 + (i + (rnd() - 0.5) * 0.5) / n * 6.283;
    A.push(pt(a, 0.04 + rnd() * 0.1, 0.82 + rnd() * 0.3)); M.push(pt(a, 0.52 + rnd() * 0.26, 0.72 + rnd() * 0.22)); T.push(i);
  }
  const tri = (p, q, w) => {
    const u = [0, 1, 2].map((i) => q[i] - p[i]), v = [0, 1, 2].map((i) => w[i] - p[i]);
    const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], cl = Math.hypot(...c) || 1;
    for (const P of [p, q, w]) { out.p.push(...P); out.n.push(c[0] / cl, c[1] / cl, c[2] / cl); out.i.push(out.i.length); }
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(A[i], A[j], M[i]); tri(A[j], M[j], M[i]); tri(M[i], M[j], tip); tri(A[j], A[i], end);
  }
}
const shape = () => ({ p: [], n: [], i: [] });
/** An icicle: thin, and narrower all the way up to a real point */
function icicle(out, rnd, L, r) {
  const n = 5, rings = [[0, 1], [0.22, 0.74], [0.5, 0.42], [0.78, 0.16]].map(([y, k], j) => Array.from({ length: n }, (_, i) => { const a = (i + (j % 2) * 0.5 + (rnd() - 0.5) * 0.3) / n * 6.283; return [Math.cos(a) * r * k, y * L, Math.sin(a) * r * k]; }));
  const tri = (p, q, w) => { const u = [0, 1, 2].map((i) => q[i] - p[i]), v = [0, 1, 2].map((i) => w[i] - p[i]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...c) || 1; for (const P of [p, q, w]) { out.p.push(...P); out.n.push(c[0] / l, c[1] / l, c[2] / l); out.i.push(out.i.length); } };
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, A = rings[j], M = rings[j + 1]; tri(A[i], A[k], M[i]); tri(A[k], M[k], M[i]); }
  for (let i = 0; i < n; i++) tri(rings[3][i], rings[3][(i + 1) % n], [0, L, 0]);
}

const BITS = 150;                                  // بیشترین تعداد خرده‌یخ و بلور زمین با هم

export function createIce(B, scene, opts = {}) {
  B.Effect.ShadersStore.duelIceVertexShader = VS; B.Effect.ShadersStore.duelIceFragmentShader = FS;
  B.Effect.ShadersStore.duelFloeVertexShader = GVS; B.Effect.ShadersStore.duelFloeFragmentShader = GFS;
  const tex = new B.Texture(FROST_DIR + 'ice.jpg', scene, false, true, B.Texture.TRILINEAR_SAMPLINGMODE);
  tex.anisotropicFilteringLevel = 4;
  const none = new B.RawCubeTexture(scene, Array.from({ length: 6 }, () => new Uint8Array([40, 44, 60, 255])), 1);      // تا وقتی نقشه‌ی محیط آماده بشه
  let time = 0, linear = 0, flash = null;                      // flash: نور کوتاه لحظه‌ی برخورد
  const mats = [];
  const common = (m) => {
    m.setTexture('tex', tex); m.setTexture('env', none); m.setFloat('envK', 0); m.setFloat('lin', linear); m.setVector3('eye', B.Vector3.Zero());
    m.alphaMode = B.Constants.ALPHA_PREMULTIPLIED; m.backFaceCulling = false; mats.push(m); return m;
  };
  function material(name, o = {}) {
    const m = common(new B.ShaderMaterial(name, scene, { vertex: 'duelIce', fragment: 'duelIce' }, {
      attributes: ['position', 'normal'], uniforms: ['world', 'viewProjection', 'eye', 'swell', 'envK', 'lin', 'tile', 'alpha', 'coat', 'front', 'crack', 'glow'],
      samplers: ['env', 'tex'], needAlphaBlending: true,
    }));
    for (const [k, v] of Object.entries({ swell: 0, tile: 2.6, alpha: 0.78, coat: 0, front: 9, crack: 0, glow: 0, ...o })) m.setFloat(k, v);
    m.needDepthPrePass = true;
    return m;
  }
  function mesh(name, s, mat, parent) {
    const m = new B.Mesh(name, scene), vd = new B.VertexData();
    vd.positions = s.p; vd.normals = s.n; vd.indices = s.i; vd.applyToMesh(m);
    m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true;
    if (parent) m.parent = parent;
    return m;
  }

  // ---------- خرده‌یخ‌ها و بلورهایی که از زمین درمیان ----------
  const one = shape(); crystal(one, random(5), [0, 0, 0], [0, 1, 0], 1, 0.16);
  const bitMat = material('iceBits', { tile: 1.4, alpha: 0.74 }); bitMat.needDepthPrePass = false; bitMat.backFaceCulling = true; bitMat.forceDepthWrite = true;
  const bitMesh = mesh('iceBits', one, bitMat), BM = new Float32Array(BITS * 16);
  bitMesh.thinInstanceSetBuffer('matrix', BM, 16, false); bitMesh.thinInstanceCount = 0; bitMesh.isVisible = false;
  const pinShape = shape(); icicle(pinShape, random(11), 1, 0.16);
  const pinMesh = mesh('icePins', pinShape, bitMat), PM = new Float32Array(BITS * 16);      // the sharp ones on the floor
  pinMesh.thinInstanceSetBuffer('matrix', PM, 16, false); pinMesh.thinInstanceCount = 0; pinMesh.isVisible = false;
  const bits = [], Q = new B.Quaternion(), S = new B.Vector3(), P = new B.Vector3(), X = new B.Matrix();
  const add = (b) => { bits.push(b); if (bits.length > BITS) bits.shift(); };
  const rnd = Math.random, spread = (n) => (rnd() - 0.5) * 2 * n;
  // بلور ایستاده روی زمین: زود درمیاد، می‌مونه، بعد فرو می‌ره
  function spike(x, z, h, r, lean, life, delay = 0, sharp = false) {
    const yaw = rnd() * 6.28;
    add({ up: 1, sharp, x, y: -0.03, z, h, r, t: -delay, life, q: B.Quaternion.RotationAxis(new B.Vector3(0, 0, 1), -lean).multiply(B.Quaternion.RotationAxis(B.Axis.X, spread(0.25))).multiply(B.Quaternion.RotationAxis(B.Axis.Y, yaw)) });
  }
  function shards(x, y, n, power, dir = 0, size = 1, box = 0.12) {
    for (let i = 0; i < n; i++) {
      const L = (0.025 + rnd() * rnd() * rnd() * 0.15) * size;      // بیشترشون ریزن، چندتا بزرگ
      add({ x: x + spread(box), y: y + spread(box * 1.6), z: spread(box * 0.8), vx: dir * power * (0.3 + rnd()) + spread(power * 0.7), vy: power * (0.15 + rnd() * 0.75), vz: spread(power * 0.65),
        h: L, r: L * (0.35 + rnd() * 0.75), t: 0, life: 0.55 + rnd() * 0.55, q: B.Quaternion.RotationYawPitchRoll(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28), ax: new B.Vector3(spread(1), spread(1), spread(1)).normalize(), w: spread(16) });
    }
  }
  const spin = new B.Quaternion();
  function moveBits(dt) {
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; if (b.t > b.life) bits.splice(i, 1); }
    let n = 0, pins = 0;
    for (const b of bits) {
      if (b.t < 0) continue;
      let k;
      if (b.up) {
        const g = Math.min(1, b.t / 0.09), e = Math.max(0, (b.t - b.life + 0.28) / 0.28);
        k = (1 - (1 - g) * (1 - g)) * (1 - e * e);
        S.set(b.h * b.r * 6.2 * Math.min(1, k * 1.3), b.h * k, b.h * b.r * 6.2 * Math.min(1, k * 1.3)); Q.copyFrom(b.q);
      } else {
        b.vy -= 13 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.y < 0.03 && b.vy < 0) { b.y = 0.03; b.vy *= -0.32; b.vx *= 0.6; b.vz *= 0.6; b.w *= 0.5; }
        B.Quaternion.RotationAxisToRef(b.ax, b.w * dt, spin); spin.multiplyToRef(b.q, b.q);
        k = Math.min(1, (b.life - b.t) / 0.25);
        S.set(b.r * 5 * k, b.h * 1.7 * k, b.r * 5 * k); Q.copyFrom(b.q);
      }
      B.Matrix.ComposeToRef(S, Q, P.set(b.x, b.y, b.z), X); if (b.sharp) X.copyToArray(PM, pins++ * 16); else X.copyToArray(BM, n++ * 16);
    }
    bitMesh.thinInstanceCount = n; bitMesh.isVisible = n > 0;
    if (n) bitMesh.thinInstanceBufferUpdated('matrix');
    pinMesh.thinInstanceCount = pins; pinMesh.isVisible = pins > 0;
    if (pins) pinMesh.thinInstanceBufferUpdated('matrix');
  }

  // ---------- یخ روی زمین ----------
  const floes = Array.from({ length: 4 }, (_, i) => {
    const m = B.MeshBuilder.CreateGround('floe' + i, { width: 1, height: 1 }, scene);
    const mat = common(new B.ShaderMaterial('floe' + i, scene, { vertex: 'duelFloe', fragment: 'duelFloe' }, { attributes: ['position'], uniforms: ['world', 'viewProjection', 'eye', 'box', 'round', 'fade', 'envK', 'lin'], samplers: ['tex', 'env'], needAlphaBlending: true }));
    mat.disableDepthWrite = true; mat.setVector4('box', new B.Vector4(0, 0, 1, 1)); mat.setFloat('round', 0.3); mat.setFloat('fade', 1);
    m.material = mat; m.isPickable = false; m.position.y = 0.022; m.setEnabled(false); m.alwaysSelectAsActiveMesh = true; m.alphaIndex = 0;
    return { m, mat, v: new B.Vector4(), id: '', t: 9, hold: 0, out: 1, x0: 0, x1: 0, half: 0.3 };
  });
  // id یکسان = همون تکه یخ، فقط درازتر
  function floe(id, x0, x1, half, hold, out) {
    let f = floes.find((o) => o.id === id && o.t < o.hold + o.out);
    if (!f) { f = floes.reduce((a, b) => (b.t - b.hold - b.out > a.t - a.hold - a.out ? b : a)); f.grow = 0; }
    Object.assign(f, { id, x0: Math.min(x0, x1), x1: Math.max(x0, x1), half, hold, out, t: 0 });
  }
  function moveFloes(dt) {
    for (const f of floes) {
      f.t += dt; f.grow = Math.min(1, (f.grow || 0) + dt * 7);
      const k = f.t < f.hold ? f.grow : f.grow * (1 - (f.t - f.hold) / f.out), on = k > 0.01 && !!f.id;
      if (f.m.isEnabled() !== on) f.m.setEnabled(on);
      if (!on) continue;
      const w = (f.x1 - f.x0) / 2 + f.half;
      f.m.position.x = (f.x0 + f.x1) / 2; f.m.scaling.set(w * 2, 1, f.half * 2);
      f.mat.setVector4('box', f.v.set(f.m.position.x, 0, w, f.half)); f.mat.setFloat('round', f.half); f.mat.setFloat('fade', k);
    }
  }

  // ---------- بخار سرد ----------
  const cold = [];                                 // جاهای سرد این فریم: x, y, z, شعاع, سهم
  const mist = new B.ParticleSystem('coldMist', 130, scene);
  mist.particleTexture = new B.Texture(FROST_DIR + 'mist.jpg', scene); mist.emitter = B.Vector3.Zero(); mist.blendMode = B.ParticleSystem.BLENDMODE_ADD;
  mist.minLifeTime = 0.5; mist.maxLifeTime = 1.3; mist.minSize = 0.22; mist.maxSize = 0.5; mist.emitRate = 0;
  mist.minInitialRotation = 0; mist.maxInitialRotation = 6.28; mist.minAngularSpeed = -0.7; mist.maxAngularSpeed = 0.7;
  mist.addSizeGradient(0, 0.5); mist.addSizeGradient(1, 1.35);
  mist.addColorGradient(0, new B.Color4(0.10, 0.19, 0.28, 0)); mist.addColorGradient(0.25, new B.Color4(0.11, 0.20, 0.29, 1)); mist.addColorGradient(1, new B.Color4(0, 0, 0, 0));
  mist.gravity = new B.Vector3(0, -0.35, 0);       // هوای سرد پایین می‌ره
  const snow = new B.ParticleSystem('iceDust', 160, scene);
  const dot = radialTexture(B, scene, 'iceDot', 32, [[0, [255, 255, 255, 1]], [0.3, [225, 242, 255, 0.7]], [1, [150, 205, 255, 0]]]);
  snow.particleTexture = dot; snow.emitter = B.Vector3.Zero(); snow.blendMode = B.ParticleSystem.BLENDMODE_ADD;
  snow.minLifeTime = 0.35; snow.maxLifeTime = 1; snow.minSize = 0.008; snow.maxSize = 0.026; snow.emitRate = 0; snow.gravity = new B.Vector3(0, -1.1, 0);
  snow.color1 = new B.Color4(0.75, 0.92, 1, 1); snow.color2 = new B.Color4(0.4, 0.72, 1, 1); snow.colorDead = new B.Color4(0.1, 0.25, 0.5, 0);
  for (const [ps, up, out] of [[mist, 0.05, 0.35], [snow, 0.5, 1.1]]) {
    ps.startPositionFunction = (w, o) => {
      let k = rnd() * cold.sum, i = 0;
      while (i < cold.length - 5 && (k -= cold[i + 4]) > 0) i += 5;
      if (!cold.length) { o.set(0, -20, 0); return; }
      const r = cold[i + 3]; o.set(cold[i] + spread(r), cold[i + 1] + spread(r), cold[i + 2] + spread(r * 0.8));
    };
    ps.startDirectionFunction = (w, o) => o.set(spread(out), up + spread(out * 0.6), spread(out));
    ps.start();
  }
  const chill = (x, y, z, r, k) => { cold.push(x, y, z, r, k); cold.sum = (cold.sum || 0) + k; };
  const clouds = [];                               // ابری که چند فریم ادامه داره: بعد از ضربه و شکستن
  const cloud = (x, y, r, k, life) => clouds.push({ x, y, r, k, t: 0, life });

  // ---------- پرتابه: یه نیزه‌ی یخ با بلورهای خوابیده به عقب ----------
  const dartShape = shape(), dr = random(21);
  crystal(dartShape, dr, [-0.10, 0, 0], [1, 0, 0], 0.46, 0.066, 0.5);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + dr() * 0.5; crystal(dartShape, dr, [0.03 - dr() * 0.08, Math.cos(a) * 0.025, Math.sin(a) * 0.025], [-0.75 - dr() * 0.5, Math.cos(a), Math.sin(a)], 0.15 + dr() * 0.12, 0.024 + dr() * 0.012); }
  const dartMat = material('iceDart', { tile: 2.2, alpha: 0.7, glow: 0.55 });
  const halos = radialTexture(B, scene, 'iceHalo', 64, [[0, [190, 232, 255, 0.85]], [0.22, [110, 190, 255, 0.4]], [1, [40, 110, 220, 0]]], true);
  const dart0 = mesh('iceDart', dartShape, dartMat);
  const darts = Array.from({ length: 12 }, (_, i) => {
    const m = i ? dart0.clone('iceDart' + i) : dart0; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false);
    const h = B.MeshBuilder.CreatePlane('iceHalo', { size: 1 }, scene), hm = new B.StandardMaterial('iceHalo' + i, scene);
    hm.emissiveTexture = halos; hm.opacityTexture = halos; hm.disableLighting = true; hm.fogEnabled = false; hm.alphaMode = B.Engine.ALPHA_ADD; hm.backFaceCulling = false; hm.disableDepthWrite = true;
    h.material = hm; h.billboardMode = B.Mesh.BILLBOARDMODE_ALL; h.isPickable = false; h.setEnabled(false);
    return { m, halo: h, hm };
  });
  // Ice grown over a limb (a grab): two sleeves of crystals, each laid from one joint towards the next
  const rindShape = shape(), rr = random(57);
  for (let i = 0; i < 26; i++) { const u = rr() * 0.9, a = i * 2.4 + rr() * 0.5, c = Math.cos(a), s = Math.sin(a); crystal(rindShape, rr, [u, c * 0.03, s * 0.03], [(rr() - 0.15) * 2.2, c, s], 0.07 + rr() * 0.09, 0.034 + rr() * 0.022, 0.1); }
  const rind0 = mesh('iceRind', rindShape, dartMat), rinds = [rind0, rind0.clone('iceRind1')], along = new B.Vector3(), UNIT = new B.Vector3(1, 0, 0);
  for (const m of rinds) { m.alwaysSelectAsActiveMesh = true; m.rotationQuaternion = new B.Quaternion(); m.setEnabled(false); }
  let rindN = 0;
  /** from, to: joints · k: how much of the way is frozen (0..1) · thick: 1 = as thick as a forearm */
  function rind(from, to, k, thick = 1) {
    if (k < 0.03 || rindN >= rinds.length) return;
    const m = rinds[rindN++]; to.subtractToRef(from, along);
    const l = along.length() || 1; along.scaleInPlace(1 / l);
    m.setEnabled(true); m.position.copyFrom(from); B.Quaternion.FromUnitVectorsToRef(UNIT, along, m.rotationQuaternion);
    m.scaling.set(l * k, thick * (0.5 + 0.5 * k), thick * (0.5 + 0.5 * k));
  }
  // درخشش سرد کوتاه لحظه‌ی برخورد
  const glare = darts[0].halo.clone('iceGlare'); glare.material = darts[0].hm.clone('iceGlare'); glare.setEnabled(false);
  let dartN = 0;
  // k: بزرگی (هنگام جمع شدن سرما بین دست‌ها از صفر بزرگ می‌شه) · pale: نور دورش
  function dart(x, y, z, dir, k, turn, light) {
    if (k < .02 || dartN >= darts.length) return;
    const d = darts[dartN++];
    d.m.setEnabled(true); d.m.position.set(x, y, z); d.m.rotation.set(turn, dir < 0 ? Math.PI : 0, 0); d.m.scaling.setAll(k);
    d.halo.setEnabled(true); d.halo.position.set(x, y, z + 0.05); d.halo.scaling.setAll(light * (1 + 0.08 * Math.sin(time * 31))); d.hm.alpha = Math.min(1, light);
    opts.lamp && opts.lamp(1, x, y + 0.05, z - 0.35, 5 * light * k, true);
  }

  // ---------- حریف یخ‌زده ----------
  const rock = shape(), rk = random(41);            // بلورهایی که از دور پاها بالا میان
  for (let i = 0; i < 15; i++) {
    const a = i / 15 * 6.283 + rk() * 0.3, z = Math.sin(a), big = z > 0.1 ? 0.62 + rk() * 0.45 : 0.20 + rk() * 0.26, d = 0.26 + rk() * 0.12;      // پشتی‌ها بلند، جلویی‌ها کوتاه
    crystal(rock, rk, [Math.cos(a) * d * 1.15, -0.04, z * d * 0.8], [Math.cos(a) * (0.35 + rk() * 0.4), 1, z * 0.3], big, 0.055 + big * 0.075, 0.05);
  }
  for (let i = 0; i < 16; i++) { const a = rk() * 6.283, d = 0.36 + rk() * 0.26; crystal(rock, rk, [Math.cos(a) * d * 1.2, -0.03, Math.sin(a) * d * 0.7], [Math.cos(a) * 0.9, 1, Math.sin(a) * 0.5], 0.08 + rk() * 0.14, 0.028 + rk() * 0.02, 0.05); }
  function encase(outer, meshes) {
    const coat = material('iceCoat', { coat: 1, tile: 2.4, swell: 0.012 }), rockMat = material('iceRock', { tile: 1.5, alpha: 0.55 });
    const skins = meshes.map((m) => {
      const c = m.clone('iceCoat', m.parent, true); c.skeleton = m.skeleton; c.material = coat; c.renderOverlay = false;
      c.isPickable = false; c.alwaysSelectAsActiveMesh = true; c.doNotSyncBoundingInfo = true; c.setEnabled(false); return c;
    });
    const base = mesh('iceRock', rock, rockMat, outer); base.setEnabled(false);
    let on = false, statue = null, stands = false;
    return {
      meshes: [...skins, base],
      /** The whole body is ice and nothing else (Ice Hashashin's double). k: how far it has grown out of the floor, 0 = no statue · end: how near it is to breaking */
      statue(k, end = 0) {
        if ((k > 0) !== stands) {
          stands = k > 0; statue ||= material('iceStatue', { coat: 1, tile: 2.0, swell: 0.004, glow: 0.35 });
          skins.forEach((c, i) => { c.material = stands ? statue : coat; c.setEnabled(stands); meshes[i].setEnabled(!stands); });
        }
        if (stands) { statue.setFloat('front', -0.2 + 2.5 * Math.min(1, k)); statue.setFloat('crack', end); }
      },
      // t: ثانیه از یخ زدن · left: ثانیه تا آزاد شدن
      set(frozen, t = 0, left = 1) {
        if (frozen !== on) { on = frozen; for (const c of skins) c.setEnabled(on); base.setEnabled(on); }
        if (!on) return;
        const k = Math.min(1, t / 0.20), e = 1 - (1 - k) * (1 - k), end = Math.max(0, 1 - left / 0.4);
        coat.setFloat('front', -0.2 + 2.5 * e); coat.setFloat('crack', end); rockMat.setFloat('crack', end); coat.setFloat('glow', 0.5 * (1 - k) + end * 0.25);
        base.scaling.set(0.5 + 0.5 * e, e, 0.5 + 0.5 * e); base.rotation.z = end ? Math.sin(time * 70) * 0.012 * end : 0;
        const x = outer.position.x; chill(x, 0.25, 0, 0.5, 5); chill(x, 1.1, 0, 0.35, 3);
        floe('frozen' + Math.sign(outer.scaling.x), x - 0.25, x + 0.25, 0.62, 0.15, 0.7);
        opts.lamp && opts.lamp(1, x, 0.7, -0.5, 2.4, true);
      },
    };
  }

  /** A thing of ice for a fighter's own module: crystals as [at, direction, length, radius, tail] in one mesh. o: see material */
  function make(name, crystals, o) { const s = shape(), r = random(name.length * 7 + crystals.length); for (const c of crystals) crystal(s, r, ...c); const m = mesh(name, s, material(name, o)); m.setEnabled(false); return m; }

  return {
    make, flame: opts.flame, frame: opts.frame, lamp: opts.lamp, encase, shards, spike, floe, chill, cloud, dart, rind,
    // برخورد: خرده‌یخ، بخار و گرد برف
    hit(x, y, dir, power) { shards(x, y, Math.round(7 + 12 * power), 2.4 + 1.8 * power, dir * 0.8, 0.65 + 0.4 * power, 0.06); cloud(x, y, 0.12 + 0.1 * power, 22 * power, 0.12); flash = { x, y, k: 3 + 4 * power, t: 0.13, life: 0.13 }; },
    shatter(x, y = 0.95) {
      for (let i = 0; i < 4; i++) shards(x, 0.35 + i * 0.42, 19, 3.6, 0, 1.45, 0.22);
      cloud(x, y, 0.42, 60, 0.16); cloud(x, 0.3, 0.4, 26, 0.3); flash = { x, y, k: 12, t: 0.2, life: 0.2 };
    },
    setLinear(on) { linear = on ? 1 : 0; for (const m of mats) m.setFloat('lin', linear); },
    begin(dt, eye) {
      time += dt; dartN = rindN = 0; cold.length = 0; cold.sum = 0;
      const env = scene.environmentTexture;
      for (const m of mats) {
        m.setVector3('eye', eye);
        if (env && env.isReady() && m._env !== env) { m._env = env; m.setTexture('env', env); m.setFloat('envK', 1); }
      }
    },
    end(dt) {
      for (let i = clouds.length - 1; i >= 0; i--) { const c = clouds[i]; c.t += dt; if (c.t > c.life) clouds.splice(i, 1); else chill(c.x, c.y, 0, c.r, c.k); }
      if (flash) { flash.t -= dt; if (flash.t <= 0) flash = null; }
      if (glare.isEnabled() !== !!flash) glare.setEnabled(!!flash);
      if (flash) {
        const k = flash.t / flash.life; glare.position.set(flash.x, flash.y, -0.3); glare.scaling.setAll((0.35 + flash.k * 0.06) * (1.5 - 0.5 * k)); glare.material.alpha = k;
        if (opts.lamp) opts.lamp(1, flash.x, flash.y, -0.5, flash.k * k, true);
      }
      for (let i = dartN; i < darts.length; i++) if (darts[i].m.isEnabled()) { darts[i].m.setEnabled(false); darts[i].halo.setEnabled(false); }
      for (let i = rindN; i < rinds.length; i++) if (rinds[i].isEnabled()) rinds[i].setEnabled(false);
      moveBits(dt); moveFloes(dt);
      mist.emitRate = cold.sum * (linear ? 7 : 1.6);      // بدون تون‌مپ، بخار روی هم زود سفید می‌شه
      snow.emitRate = cold.sum * 9;
    },
    // Nothing of the warm-up is left when the first round opens
    calm() { bits.length = clouds.length = 0; flash = null; for (const f of floes) Object.assign(f, { id: '', t: 9, grow: 0 }); mist.reset(); snow.reset(); },
    // همه‌ی شیدرها یک بار کشیده بشن
    warm() { shards(0, 1, 3, 1); spike(0, 0, 0.3, 0.16, 0, 0.5); spike(0, 0.2, 0.3, 0.1, 0, 0.5, 0, true); floe('warm', -0.5, 0.5, 0.4, 0.2, 0.3); cloud(0, 1, 0.3, 10, 0.3); },
  };
}
