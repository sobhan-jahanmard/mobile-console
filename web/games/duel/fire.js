// آتش واقعی‌نما برای آتشبان: فریم‌های یه شبیه‌سازی شعله (fire_torch / fire_line / fire_jet.jpg) روی
// نوارهایی که همیشه رو به دوربین‌اند کشیده می‌شه. همه‌ی شعله‌های صحنه (دو مبارز، گوی آتش، ضربه‌ها)
// با هم فقط سه draw call‌اند. هر فریم: begin → flame(...) به تعداد لازم → end.
//
// هر تصویر: R = نور شعله (ریشه‌ی دوم)، G = دود. رنگ داخل شیدر ساخته می‌شه.

export const AZAR_DIR = '/games/duel/models/azar/';

const VS = `precision highp float;
attribute vec3 position; attribute vec2 uv; attribute vec3 fire;
uniform mat4 viewProjection; varying vec2 q; varying vec3 f;
void main() { q = uv; f = fire; gl_Position = viewProjection * vec4(position, 1.); }`;
// lin: با پس‌پردازش، صحنه خطیه و tone mapping بعداً انجام می‌شه؛ بدونش رنگ نهایی همین‌جا نوشته می‌شه
const FS = `precision highp float;
varying vec2 q; varying vec3 f;
uniform sampler2D book; uniform vec4 grid; uniform float lin;
vec2 cell(float n) {
  n = mod(n, grid.z);
  float c = mod(n, grid.x), r = floor((n + .01) / grid.x);
  vec2 p = clamp(vec2(f.z > 0. ? q.x : 1. - q.x, q.y), vec2(.006), vec2(.994));
  return texture2D(book, vec2((c + p.x) / grid.x, 1. - (r + 1. - p.y) / grid.y)).rg;
}
void main() {
  float n = floor(f.x);
  vec2 s = mix(cell(n), cell(n + 1.), fract(f.x));
  float L = s.r * s.r * grid.w * f.y;
  vec3 c = 1. - exp(-pow(L / .1, 1.75) * 8. * vec3(1., .165, .013));
  float k = max(c.r, max(c.g, c.b)), sm = s.g * .42 * min(f.y, 1.);
  vec3 smoke = vec3(.12, .10, .095) * sm * (1. - k);
  vec3 col = lin > .5 ? c * 1.35 + smoke * .1 : pow(c, vec3(.4545)) + smoke;
  gl_FragColor = vec4(col, clamp(k * .92 + sm, 0., 1.));
}`;

const SEG = 6;                                     // هر شعله ۶ تکه، تا نوکش بتونه خم بشه
const CAP = { torch: 72, line: 8, jet: 4 };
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
  B.Effect.ShadersStore.azfireVertexShader = VS;
  B.Effect.ShadersStore.azfireFragmentShader = FS;
  const engine = scene.getEngine();
  const books = {};
  for (const name of ['torch', 'line', 'jet']) {
    const m = meta[name], cap = CAP[name], nv = cap * (SEG + 1) * 2;
    const mat = new B.ShaderMaterial('azfire_' + name, scene, { vertex: 'azfire', fragment: 'azfire' },
      { attributes: ['position', 'uv', 'fire'], uniforms: ['viewProjection', 'grid', 'lin'], samplers: ['book'], needAlphaBlending: true });
    mat.setTexture('book', new B.Texture(AZAR_DIR + `fire_${name}.jpg`, scene, false, true, B.Texture.TRILINEAR_SAMPLINGMODE));
    mat.setVector4('grid', new B.Vector4(m.cols, m.rows, m.frames, m.top));
    mat.setFloat('lin', 0);
    mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.alphaMode = B.Constants.ALPHA_PREMULTIPLIED;
    const mesh = new B.Mesh('flame_' + name, scene);
    const P = new Float32Array(nv * 3), U = new Float32Array(nv * 2), F = new Float32Array(nv * 3), idx = [];
    for (let i = 0; i < cap; i++) for (let j = 0; j <= SEG; j++) {
      const b = (i * (SEG + 1) + j) * 2, t = j / SEG;
      // تصویر jet از چپ به راست می‌ره، پس گوشه‌هاش یک‌چهارم دور می‌چرخه
      U.set(name === 'jet' ? [t, 0, t, 1] : [0, t, 1, t], b * 2);
      if (j < SEG) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    const buf = (kind, data, size) => mesh.setVerticesBuffer(new B.VertexBuffer(engine, data, kind, kind !== 'uv', false, size));
    buf('position', P, 3); buf('uv', U, 2); buf('fire', F, 3);
    mesh.setIndices(idx);
    mesh.material = mat;
    mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.isPickable = false; mesh.isVisible = false;
    books[name] = { mesh, mat, P, F, cap, n: 0, last: 0, w: m.w, h: m.h, jet: name === 'jet' };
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

  const puffs = [];
  let ex = 0, ey = 0, ez = 0, time = 0;

  // یک شعله: پایه p، جهت u (واحد)، بلندی H، کشیدگی نوک d، فریم، شدت. along: محور ثابت عرض (لبه‌ی شمشیر)
  function flame(name, px, py, pz, ux, uy, uz, H, dx, dy, dz, frame, power, flip, along) {
    const b = books[name];
    if (b.n >= b.cap || power < 0.02 || H < 0.02) return;
    const W = b.jet ? H * b.h / b.w : H * b.w / b.h;
    let rx, ry, rz;
    if (along) { rx = along.x; ry = along.y; rz = along.z; } else {
      const vx = ex - px, vy = ey - py, vz = ez - pz;
      rx = uy * vz - uz * vy; ry = uz * vx - ux * vz; rz = ux * vy - uy * vx;
      const l = Math.hypot(rx, ry, rz) || 1; rx /= l; ry /= l; rz /= l;
    }
    if (b.jet) {
      if (ry < 0) { rx = -rx; ry = -ry; rz = -rz; }
      px += rx * 0.087 * W; py += ry * 0.087 * W; pz += rz * 0.087 * W;
    }
    const back = b.jet ? 0.073 : 0.07, P = b.P, F = b.F, o = b.n++ * (SEG + 1) * 6;
    for (let j = 0; j <= SEG; j++) {
      const t = j / SEG, h = (t - back) * H, k = t > 0.08 ? Math.pow(t - 0.08, 1.6) : 0;
      const cx = px + ux * h + dx * k, cy = py + uy * h + dy * k, cz = pz + uz * h + dz * k;
      for (let s = 0; s < 2; s++) {
        const w = (s - 0.5) * W, i = o + (j * 2 + s) * 3;
        P[i] = cx + rx * w; P[i + 1] = cy + ry * w; P[i + 2] = cz + rz * w;
        F[i] = frame; F[i + 1] = power; F[i + 2] = flip ? -1 : 1;
      }
    }
  }
  const flicker = () => 0.82 + 0.12 * Math.sin(time * 23) + 0.09 * Math.sin(time * 37 + 1) + 0.06 * Math.sin(time * 61);
  const spark = (x, y, z, r) => { hot.push(x, y, z, r); };
  // قوی‌ترین منبع هر چراغ در این فریم برنده است
  const lamp = (i, x, y, z, k) => { const L = lamps[i]; if (k > L.want) { L.want = k; L.x = x; L.y = y; L.z = z; } };

  return {
    flame, flicker, spark, lamp,
    meshes: Object.values(books).map((b) => b.mesh),
    frame: () => time * FPS,
    eye(out) { out.x = ex; out.y = ey; out.z = ez; return out; },
    // شعله‌ای که موقع ضربه باز می‌شه
    puff(x, y, size) { puffs.push({ x, y, size, t: 0, seed: Math.random() * 60 }); if (puffs.length > 4) puffs.shift(); },
    // گوی آتش: چند شعله که رو به عقب کشیده شدن
    fireball(x, y, dir, big, age) {
      const T = time * FPS * 1.3, s = big ? 1.4 : 1;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.571 + age * 0.12, up = 0.18 + 0.2 * Math.sin(a), l = Math.hypot(1, up);
        flame('torch', x + dir * 0.12 * s, y + Math.sin(a) * 0.05 * s, Math.cos(a) * 0.05 * s, -dir / l, up / l, 0, (0.95 - i * 0.12) * s, 0, 0.12, 0, T + i * 17, 1.15, i & 1);
      }
      flame('torch', x - dir * 0.02, y - 0.12 * s, -0.06, 0, 1, 0, 0.5 * s, -dir * 0.3, 0, 0, T + 31, 1.1, false);
      spark(x - dir * 0.15, y - 0.08, 0, 0.18 * s);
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
        if (p.t > 16) { puffs.splice(i, 1); continue; }
        const k = p.t / 16, grow = 0.55 + 0.6 * Math.sqrt(k), pw = 1.25 * (1 - k * k);
        // شعله‌های نامنظم که به همه طرف باز می‌شن و بعد بالا می‌رن
        for (let j = 0; j < 6; j++) {
          const n = Math.sin(p.seed * 7 + j * 12.9), a = j * 1.047 + n * 0.5 + p.seed, ux = Math.cos(a), uy = Math.sin(a) * 0.8 + 0.35 + k * 0.5, l = Math.hypot(ux, uy) || 1;
          flame('torch', p.x + ux * 0.08, p.y + uy * 0.05, -0.25, ux / l, uy / l, 0, p.size * grow * (0.8 + 0.35 * n), 0, 0.5 * k, 0, p.seed + j * 13 + p.t * 0.8, pw, j & 1);
        }
        for (let j = 0; j < 2; j++) flame('torch', p.x + (j - 0.5) * 0.1, p.y - 0.22 * p.size, -0.28, 0, 1, 0, p.size * grow, 0, 0.3 * k, 0, p.seed + 40 + j * 21 + p.t, pw, j);
        spark(p.x, p.y, -0.2, 0.2); spark(p.x, p.y, -0.2, 0.35);
        lamp(1, p.x, p.y, -0.6, 8 * (1 - k) * p.size);
      }
    },
    end() {
      const step = (SEG + 1) * 6;
      for (const k in books) {
        const b = books[k];
        if (b.last > b.n) b.P.fill(0, b.n * step, b.last * step);
        if (b.n || b.last) { b.mesh.updateVerticesData('position', b.P); b.mesh.updateVerticesData('fire', b.F); }
        b.mesh.isVisible = b.n > 0; b.last = b.n;
      }
      for (const L of lamps) { L.l.intensity = L.want; if (L.want > 0) L.l.position.set(L.x, L.y, L.z); }
      ps.emitRate = hot.length * 4;                // هر جای داغ ~۱۶ جرقه در ثانیه
    },
  };
}
