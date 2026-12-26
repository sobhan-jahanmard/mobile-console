// آتش واقعی‌نما: فریم‌های شبیه‌سازی شعله (art/azar/fire8.py → fire_book8.py) روی نوارهایی که همیشه رو به
// دوربین‌اند کشیده می‌شن. هر «کتاب» یه نوع آتشه و همه‌ی شعله‌های اون نوع در کل صحنه با هم یک draw call‌اند.
// هر فریم: begin → flame(...) به تعداد لازم → end.
//
// هر تصویر فقط مقدار نور شعله رو داره (ریشه‌ی دوم)؛ رنگ داخل شیدر ساخته می‌شه: نازک = سرخ، ضخیم = نارنجی، مغز = زرد.

import { writeVertices } from './buffers.js';
export const AZAR_DIR = '/games/duel/assets/models/azar/', FROST_DIR = '/games/duel/assets/models/frost/', SHADOW_DIR = '/games/duel/assets/models/shadow/';

const VS = `precision highp float;
attribute vec3 position; attribute vec2 uv; attribute vec3 fire;
uniform mat4 viewProjection; varying vec2 q; varying vec3 f;
void main() { q = uv; f = fire; gl_Position = viewProjection * vec4(position, 1.); }`;
// lin: با پس‌پردازش، صحنه خطیه و tone mapping بعداً انجام می‌شه؛ بدونش رنگ نهایی همین‌جا نوشته می‌شه
const READ = `precision highp float;
varying vec2 q; varying vec3 f;
uniform sampler2D book; uniform vec4 grid; uniform float lin; uniform float gain; uniform float glow;
vec3 cell(float n) {
  n = mod(n, grid.z);
  float c = mod(n, grid.x), r = floor((n + .01) / grid.x);
  vec2 p = clamp(vec2(f.z > 0. ? q.x : 1. - q.x, q.y), vec2(.006), vec2(.994));
  return texture2D(book, vec2((c + p.x) / grid.x, 1. - (r + 1. - p.y) / grid.y)).rgb;
}
void main() {
  float n = floor(f.x);
  vec3 t = mix(cell(n), cell(n + 1.), fract(f.x)); float s = t.r;
`;
const FS = READ + `  float L = s * s * grid.w * gain * f.y;
  vec3 c = 1. - exp(-vec3(2.6, .62, .055) * pow(vec3(L), vec3(1.15, 1.75, 2.6)));
  vec3 col = lin > .5 ? c * 1.25 : pow(c, vec3(.4545));
  gl_FragColor = vec4(col, clamp(c.r * .3 + c.g * .5, 0., 1.));
}`;

// بخار سرد (art/frost/vapour.py): قرمز = چقدر پشتش رو می‌پوشونه، سبز = چقدر نور خورده. برعکس شعله، پشتش رو واقعاً می‌گیره
const COLD_FS = READ + `
  float a = clamp(s * s * grid.w * gain * f.y, 0., 1.);
  vec3 col = mix(vec3(.10, .30, .66), vec3(.62, .84, 1.), clamp(pow(a, .55) * 1.05, 0., 1.)) * (.45 + .70 * t.g);
  if (lin < .5) col = pow(col * .9, vec3(.4545));
  gl_FragColor = vec4(col * a, a * .82);
}`;

// دود سیاه شبگرد: همون فریم‌های بخار و آتش، ولی نور نمی‌ده؛ پشتش رو می‌پوشونه و فقط لبه‌ی نازکش کمی خاکستریه
const SHADE_FS = READ + `
  float a = 1. - exp(-s * s * grid.w * gain * f.y);
  float rim = a * (1. - a) * (1. - a) * 4.;
  vec3 edge = abs(f.z) > 1.5 ? vec3(.062, .063, .068) : vec3(.034, .035, .039);
  vec3 col = vec3(.0042, .0040, .0046) * (.5 + 1.6 * t.g) * a + edge * rim * glow;
  if (lin < .5) col = pow(col, vec3(.4545)) * .55;
  gl_FragColor = vec4(col, a * .93);
}`;

const SEG = 6;                                     // هر شعله ۶ تکه، تا نوکش بتونه خم بشه
// back: ریشه‌ی شعله در تصویر (سهم از پایین؛ برای آتش‌های خوابیده از چپ) · side: وسط آتش‌های خوابیده · gain: روشنایی
const BOOKS = {
  torch: { cap: 64, gain: 0.62, back: 0.16 },      // شعله‌ی دست، چاقو و تیغ عمودی
  line: { cap: 12, gain: 0.42, back: 0.14 },        // دیوار آتش روی شمشیر
  ball: { cap: 8, gain: 0.42, back: 0.8, side: 0.5 },      // گوی آتش، سر در راست و دنباله در چپ
  bowl: { cap: 12, gain: 0.58, back: 0.1 },        // منقل‌های میدان
  jet: { cap: 4, gain: 0.7, back: 0.075, side: 0.46 },     // کف دست
  pillar: { cap: 8, gain: 0.44, back: 0.035 },     // ستون زیر پا
  burst: { cap: 8, gain: 0.26, back: 0.45 },        // انفجار لحظه‌ی ضربه (یک‌بار پخش می‌شه)
  cold: { cap: 30, gain: 1.5, back: 0.165, ink: 'azcold', img: FROST_DIR + 'cold.jpg' },      // بخار سرد دست‌های یخ‌زاد
  // دود شبگرد عکس تازه نداره: از همون فریم‌ها با رنگ دیگه کشیده می‌شه
  shade: { cap: 72, gain: 4.2, back: 0.165, ink: 'azshade', of: 'cold', img: FROST_DIR + 'cold.jpg', glow: 0.35 },
  shadeBall: { cap: 10, gain: 0.5, back: 0.8, side: 0.5, ink: 'azshade', of: 'ball', glow: 2.6 },
  shadeBurst: { cap: 14, gain: 0.2, back: 0.45, ink: 'azshade', of: 'burst', glow: 0.25 },
};
const FPS = 30;

/**
 * دایره‌ی نرم (هاله، جرقه، سایه) که مستقیم از عدد ساخته می‌شه، نه از canvas.
 * چرا: iOS به گرادیان canvas نویز یک‌واحدی اضافه می‌کنه و موقع جدا کردن رنگ از alpha بعضی کانال‌ها از ۲۵۵
 * رد می‌شن و صفر می‌شن؛ نتیجه‌اش نقطه‌های رنگی روی هاله‌های بزرگ بود.
 * stops: [[فاصله از مرکز ۰..۱, [r, g, b, a ۰..۱]], ...]
 */
export function radialTexture(B, scene, name, size, stops, mipmaps = false) {
  const data = new Uint8Array(size * size * 4), c = size / 2;
  for (let y = 0, o = 0; y < size; y++) for (let x = 0; x < size; x++, o += 4) {
    const d = Math.min(1, Math.hypot(x + 0.5 - c, y + 0.5 - c) / c);
    let i = 1; while (i < stops.length - 1 && d > stops[i][0]) i++;
    const [p0, a] = stops[i - 1], [p1, b] = stops[i], k = Math.min(1, Math.max(0, (d - p0) / (p1 - p0)));
    for (let j = 0; j < 4; j++) data[o + j] = Math.round((a[j] + (b[j] - a[j]) * k) * (j === 3 ? 255 : 1));
  }
  const t = B.RawTexture.CreateRGBATexture(data, size, size, scene, mipmaps, false,
    mipmaps ? B.Texture.TRILINEAR_SAMPLINGMODE : B.Texture.BILINEAR_SAMPLINGMODE);
  t.name = name; t.hasAlpha = true; t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  return t;
}

export function createFire(B, scene, meta) {
  for (const [n, fs] of [['azfire', FS], ['azcold', COLD_FS], ['azshade', SHADE_FS]]) { B.Effect.ShadersStore[n + 'VertexShader'] = VS; B.Effect.ShadersStore[n + 'FragmentShader'] = fs; }
  const engine = scene.getEngine();
  const books = {};
  for (const name in BOOKS) {
    const K = BOOKS[name], m = meta[K.of || name], ink = K.ink || 'azfire', cap = K.cap, across = K.side !== undefined, nv = cap * (SEG + 1) * 2;
    const mat = new B.ShaderMaterial('azfire_' + name, scene, { vertex: ink, fragment: ink },
      { attributes: ['position', 'uv', 'fire'], uniforms: ['viewProjection', 'grid', 'lin', 'gain', 'glow'], samplers: ['book'], needAlphaBlending: true });
    mat.setTexture('book', new B.Texture(K.img || AZAR_DIR + `fire_${K.of || name}.jpg`, scene, false, true, B.Texture.TRILINEAR_SAMPLINGMODE));
    mat.setVector4('grid', new B.Vector4(m.cols, m.rows, m.frames, m.top));
    mat.setFloat('lin', 0); mat.setFloat('gain', K.gain); mat.setFloat('glow', K.glow || 0);
    mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.alphaMode = B.Constants.ALPHA_PREMULTIPLIED;
    const mesh = new B.Mesh('flame_' + name, scene);
    const P = new Float32Array(nv * 3), U = new Float32Array(nv * 2), F = new Float32Array(nv * 3), idx = [];
    for (let i = 0; i < cap; i++) for (let j = 0; j <= SEG; j++) {
      const b = (i * (SEG + 1) + j) * 2, t = j / SEG;
      // آتش‌های خوابیده از چپ به راست‌اند، پس گوشه‌هاشون یک‌چهارم دور می‌چرخه
      U.set(across ? [t, 0, t, 1] : [0, t, 1, t], b * 2);
      if (j < SEG) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    const buf = (kind, data, size) => mesh.setVerticesBuffer(new B.VertexBuffer(engine, data, kind, kind !== 'uv', false, size));
    buf('position', P, 3); buf('uv', U, 2); buf('fire', F, 3);
    mesh.setIndices(idx);
    mesh.material = mat;
    mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.isPickable = false; mesh.isVisible = false;
    books[name] = { mesh, mat, P, F, cap, n: 0, last: 0, w: m.w, h: m.h, back: K.back, across, off: across ? 0.5 - K.side : 0 };
  }

  // دو نور که شعله‌ها روی بدن می‌ندازن (همیشه هستن؛ عوض شدن تعداد نور یعنی کامپایل دوباره‌ی شیدر)
  const lamps = [0, 1].map((i) => {
    const l = new B.PointLight('azarFire' + i, new B.Vector3(0, -20, 0), scene);
    l.diffuse = new B.Color3(1, 0.42, 0.1); l.specular = l.diffuse; l.range = 5; l.intensity = 0;
    return { l, want: 0, x: 0, y: -20, z: 0 };
  });

  // جرقه‌ها
  const dot = new B.DynamicTexture('emberDot', 32, scene, false);
  const g = dot.getContext(), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#ffd9a0'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32); dot.update();
  const ps = new B.ParticleSystem('embers', 180, scene);
  const hot = [];                                  // جاهای داغ این فریم: x, y, z, شعاع
  ps.particleTexture = dot; ps.blendMode = B.ParticleSystem.BLENDMODE_ADD; ps.emitter = B.Vector3.Zero();
  ps.billboardMode = B.ParticleSystem.BILLBOARDMODE_STRETCHED;
  ps.minLifeTime = 0.35; ps.maxLifeTime = 1.2; ps.minSize = 0.008; ps.maxSize = 0.02; ps.minScaleY = 1; ps.maxScaleY = 2.6;
  ps.emitRate = 0; ps.gravity = new B.Vector3(0, 1.3, 0);
  ps.color1 = new B.Color4(1, 0.62, 0.22, 1); ps.color2 = new B.Color4(1, 0.38, 0.08, 1); ps.colorDead = new B.Color4(0.5, 0.05, 0, 0);
  ps.startPositionFunction = (w, out) => {
    const n = hot.length / 4;
    if (!n) { out.set(0, -20, 0); return; }
    const i = (Math.random() * n | 0) * 4, r = hot[i + 3];
    out.set(hot[i] + (Math.random() - 0.5) * r, hot[i + 1] + Math.random() * r, hot[i + 2] + (Math.random() - 0.5) * r);
  };
  ps.startDirectionFunction = (w, out) => out.set((Math.random() - 0.5) * 0.7, 0.5 + Math.random() * 1.1, (Math.random() - 0.5) * 0.7);
  ps.start();

  // Black flecks: what is left of a ghost that comes apart. They fly out, slow down and rise a little
  const flecks = new B.ParticleSystem('ghostAsh', 260, scene), born = [];      // born: [x, y, z, how far round it, speed] for every fleck of this frame
  flecks.particleTexture = radialTexture(B, scene, 'ashDot', 32, [[0, [255, 255, 255, 1]], [0.55, [255, 255, 255, 0.95]], [1, [255, 255, 255, 0]]]);
  flecks.blendMode = B.ParticleSystem.BLENDMODE_STANDARD; flecks.emitter = B.Vector3.Zero(); flecks.manualEmitCount = 0; flecks.gravity = new B.Vector3(0, 0.55, 0);
  flecks.minLifeTime = 0.35; flecks.maxLifeTime = 1.0; flecks.minSize = 0.016; flecks.maxSize = 0.062; flecks.addDragGradient(0, 0.05); flecks.addDragGradient(1, 0.5);
  flecks.color1 = new B.Color4(0.003, 0.003, 0.004, 1); flecks.color2 = new B.Color4(0.03, 0.031, 0.034, 0.95); flecks.colorDead = new B.Color4(0.01, 0.01, 0.011, 0);
  let fleck = null;
  flecks.startPositionFunction = (w, out) => { fleck = born.pop(); if (!fleck) { out.set(0, -20, 0); return; } const [x, y, z, r] = fleck; out.set(x + (Math.random() - 0.5) * r, y, z + (Math.random() - 0.5) * r * 0.6); };
  flecks.startDirectionFunction = (w, out) => { const a = Math.random() * 6.283, k = (fleck?.[4] || 0) * (0.3 + 0.7 * Math.random()); out.set(Math.cos(a) * k, Math.sin(a) * k * 0.8 + 0.2 * k, (Math.random() - 0.5) * k); };
  flecks.start();
  const ash = (x, y0, y1, z, n, r = 0.3, speed = 1) => { for (let i = 0; i < n && born.length < 160; i++) born.push([x, y0 + (y1 - y0) * Math.random(), z, r, speed]); };

  const puffs = [], veils = [];
  let ex = 0, ey = 0, ez = 0, time = 0, red = false;      // red: his second outfit (a paler edge on the smoke)

  // یک شعله: پایه p، جهت u (واحد)، بلندی H، کشیدگی نوک d، فریم، شدت. along: محور ثابت عرض (لبه‌ی شمشیر)
  function flame(name, px, py, pz, ux, uy, uz, H, dx, dy, dz, frame, power, flip, along) {
    const b = books[name];
    if (b.n >= b.cap || power < 0.02 || H < 0.02) return;
    const W = b.across ? H * b.h / b.w : H * b.w / b.h;
    let rx, ry, rz;
    if (along) { rx = along.x; ry = along.y; rz = along.z; } else {
      const vx = ex - px, vy = ey - py, vz = ez - pz;
      rx = uy * vz - uz * vy; ry = uz * vx - ux * vz; rz = ux * vy - uy * vx;
      const l = Math.hypot(rx, ry, rz) || 1; rx /= l; ry /= l; rz /= l;
    }
    if (b.across) {
      if (ry < 0) { rx = -rx; ry = -ry; rz = -rz; }
      px += rx * b.off * W; py += ry * b.off * W; pz += rz * b.off * W;
    }
    const back = b.back, P = b.P, F = b.F, o = b.n++ * (SEG + 1) * 6;
    for (let j = 0; j <= SEG; j++) {
      const t = j / SEG, h = (t - back) * H, k = t > back ? Math.pow(t - back, 1.6) : 0;
      const cx = px + ux * h + dx * k, cy = py + uy * h + dy * k, cz = pz + uz * h + dz * k;
      for (let s = 0; s < 2; s++) {
        const w = (s - 0.5) * W, i = o + (j * 2 + s) * 3;
        P[i] = cx + rx * w; P[i + 1] = cy + ry * w; P[i + 2] = cz + rz * w;
        F[i] = frame; F[i + 1] = power; F[i + 2] = (flip ? -1 : 1) * (red ? 2 : 1);
      }
    }
  }
  const flicker = () => 0.82 + 0.12 * Math.sin(time * 23) + 0.09 * Math.sin(time * 37 + 1) + 0.06 * Math.sin(time * 61);
  const spark = (x, y, z, r) => { hot.push(x, y, z, r); };
  // قوی‌ترین منبع هر چراغ در این فریم برنده است
  // cold: نور آبی یخ · 'ash': کنار انرژی سیاه، نوری کم و بی‌رنگ تا سیاهی دیده بشه
  const WARM = new B.Color3(1, 0.42, 0.1), COLD = new B.Color3(0.28, 0.62, 1), ASH = new B.Color3(0.30, 0.31, 0.34), NONE = new B.Color3(0, 0, 0), RED = new B.Color3(1, 0.08, 0.1), BLUE = new B.Color3(0.08, 0.32, 1), GOLD = new B.Color3(1, 0.66, 0.16), MOONLIT = new B.Color3(0.92, 0.88, 0.74);
  const lamp = (i, x, y, z, k, cold) => { const L = lamps[i]; if (k > L.want) { L.want = k; L.x = x; L.y = y; L.z = z; L.l.diffuse = cold === 'red' ? RED : cold === 'blue' ? BLUE : cold === 'gold' ? GOLD : cold === 'moon' ? MOONLIT : cold === 'ash' ? ASH : cold ? COLD : WARM; L.l.specular = cold === 'ash' ? NONE : L.l.diffuse; } };

  return {
    flame, flicker, spark, lamp,
    /** n black flecks from y0 to y1 at (x, z): r how wide, speed how hard they fly apart */
    ash,
    hue(second) { red = !!second; },
    meshes: Object.values(books).map((b) => b.mesh),
    frame: () => time * FPS,
    eye(out) { out.x = ex; out.y = ey; out.z = ez; return out; },
    // انفجار شعله موقع ضربه
    puff(x, y, size) { puffs.push({ x, y, size, t: 0, seed: Math.random() * 60 }); if (puffs.length > 4) puffs.shift(); },
    calm() { puffs.length = veils.length = born.length = 0; flecks.reset(); },
    // دود سیاه: ضربه (کوچیک) یا غیب و ظاهر شدن (tall 1: ستون دود از زمین · 2: همون، ولی بیشترش پشت بدن تا خودش دیده بشه)
    smoke(x, y, size, tall) { veils.push({ x, y, size, tall, red, t: 0, seed: Math.random() * 60 }); if (veils.length > 5) veils.shift(); },
    // تیر سایه: هسته‌ی سیاه با لبه‌ی خاکستری و دنباله‌ی دود
    darkbolt(x, y, z, dir, age, size, power) {
      const T = time * FPS * 1.4, wob = Math.sin(age * 0.4) * 0.02;
      flame('shadeBall', x + dir * 0.05, y + wob, z + 0.04, dir, 0, 0, 1.75 * size, 0, 0, 0, T + 13, 0.8 * power, dir < 0);
      flame('shadeBall', x + dir * 0.07, y, z - 0.05, dir, 0, 0, 1.35 * size, 0, 0, 0, T, 1.25 * power, dir < 0);
      flame('shadeBall', x + dir * 0.03, y - wob, z - 0.09, -dir, 0, 0, 0.6 * size, 0, 0, 0, T + 7, 1.1 * power, dir > 0);
      for (let i = 0; i < 3; i++) flame('shade', x - dir * (0.1 + i * 0.16), y + Math.sin(age * 0.5 + i * 2) * 0.05, -0.12 + i * 0.06, -dir, 0.12 * (i - 1), 0, 1.3 * size, 0, 0.06, 0, T + i * 21, 1.2 * power, i & 1);
      lamp(1, x, y + 0.1, z - 0.4, 1.1 * power * size, 'ash');
    },
    // گوی آتش: سر گرد و دنباله‌ی کشیده؛ دو لایه با فریم‌های جدا تا حجم داشته باشه
    fireball(x, y, dir, big, age) {
      const T = time * FPS * 1.5, s = big ? 1.5 : 1.15, wob = Math.sin(age * 0.35) * 0.03;
      flame('ball', x + dir * 0.05, y + wob, 0.03, dir, 0, 0, 2.5 * s, 0, 0, 0, T + 17, 0.75, dir < 0);
      flame('ball', x + dir * 0.08, y, -0.05, dir, 0, 0, 2.2 * s, 0, 0, 0, T, 1, dir < 0);
      spark(x - dir * 0.2, y - 0.08, 0, 0.2 * s); spark(x - dir * 0.5, y - 0.05, 0, 0.25 * s);
      lamp(1, x, y + 0.1, -0.4, 6 * flicker() * s);
    },
    setLinear(on) { for (const k in books) books[k].mat.setFloat('lin', on ? 1 : 0); },
    setLights(on) { for (const L of lamps) L.l.setEnabled(on); },
    begin(dt, eye) {
      time += dt; ex = eye.x; ey = eye.y; ez = eye.z; hot.length = 0;
      for (const k in books) books[k].n = 0;
      for (const L of lamps) L.want = 0;
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]; p.t += dt * 60;
        if (p.t > 24) { puffs.splice(i, 1); continue; }
        const k = p.t / 24, fr = Math.min(meta.burst.frames - 1.01, 5 + p.t * 0.6), a = Math.sin(p.seed * 7) * 0.7;
        // یه انفجار بزرگ و یکی کوچیک‌تر و عقب‌تر که دیرتر باز می‌شه
        flame('burst', p.x, p.y, -0.27, Math.sin(a), Math.cos(a), 0, p.size * 1.6, 0, 0.12 * k, 0, fr, 1.1, p.seed > 30);
        flame('burst', p.x + Math.sin(p.seed) * 0.12, p.y + 0.1, -0.2, Math.sin(a + 2), Math.cos(a + 2), 0, p.size * 1.25, 0, 0, 0, Math.max(0, fr - 2), 0.7, p.seed < 30);
        spark(p.x, p.y, -0.2, 0.2); spark(p.x, p.y, -0.2, 0.35);
        lamp(1, p.x, p.y, -0.6, 8 * (1 - k) * p.size);
      }
      for (let i = veils.length - 1; i >= 0; i--) {
        const p = veils[i], life = p.tall ? 34 : 22; p.t += dt * 60; red = p.red;
        if (p.t > life) { veils.splice(i, 1); continue; }
        const k = p.t / life, out = (1 - k) * (1 - k), fr = Math.min(meta.burst.frames - 1.01, 4 + p.t * (p.tall ? 0.45 : 0.6));
        for (let j = 0; j < (p.tall ? 3 : 1); j++) {
          const a = p.seed * 7 + j * 2.1;
          flame('shadeBurst', p.x + Math.sin(a) * 0.1 * p.size, p.y + (p.tall ? (j - 1) * 0.45 : 0), p.tall === 2 ? 0.24 : j & 1 ? -0.3 : -0.16, Math.sin(a), Math.cos(a), 0, p.size * (1.7 - j * 0.15), 0, 0.15 * k, 0, Math.max(0, fr - j), (1.5 - k) * Math.min(1, out * 2.2), j & 1);
        }
        // رشته‌های دود: دور ضربه به همه طرف، و برای غیب شدن از زمین تا بالای سر
        const open = 1 - (1 - k) * (1 - k) * (1 - k);
        for (let j = 0; j < (p.tall ? 12 : 7); j++) {
          const a = p.seed * 3 + j * 2.4, T = p.seed + p.t * 1.1 + j * 17, z = (p.tall === 2 ? j % 4 === 1 : j % 3) ? -0.3 + (j % 2) * 0.08 : 0.2;
          if (p.tall) { const u = ((j * 5) % 12) / 12, w = Math.sin(a) * (0.16 + 0.3 * open); flame('shade', p.x + w, Math.max(0.02, p.y - 0.95 + u * 1.25 + 0.3 * open), z, w * 0.9, 1, 0, 1.15 + 0.6 * k, w * 0.3, 0.1, 0, T, 1.5 * Math.min(1, out * 1.6), j & 1); }
          else flame('shade', p.x + Math.cos(a) * 0.22 * open * p.size, p.y + Math.sin(a) * 0.22 * open * p.size, z, Math.cos(a), Math.sin(a) + 0.15, 0, p.size * (0.7 + 0.8 * open), 0, 0.12 * k, 0, T, 1.4 * out, j & 1);
        }
        lamp(1, p.x, p.y, -0.6, 1.2 * out * p.size, 'ash');
      }
      red = false;
    },
    end() {
      const step = (SEG + 1) * 6;
      for (const k in books) {
        const b = books[k];
        if (b.last > b.n) b.P.fill(0, b.n * step, b.last * step);
        if (b.n || b.last) { writeVertices(b.mesh, { position: b.P, fire: b.F }); }
        b.mesh.isVisible = b.n > 0; b.last = b.n;
      }
      for (const L of lamps) { L.l.intensity = L.want; if (L.want > 0) L.l.position.set(L.x, L.y, L.z); }
      flecks.manualEmitCount = born.length;
      ps.emitRate = hot.length * 4;                // هر جای داغ ~۱۶ جرقه در ثانیه
    },
  };
}
