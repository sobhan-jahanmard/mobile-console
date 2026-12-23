// Football's picture with Babylon.js. It only draws snapshots of sim.js.
// stadium.js the place, squads.js, moves.js and players.js the men, camera.js the camera, hud.js score, names and radar, paint.js the shaders' tools.
import { frameCodeRects } from '/shared/rtc.js';
import { PITCH, R } from './ball.js';
import { createCamera, LINED } from './camera.js';
import { createHud } from './hud.js';
import { clamp, lerp } from './maths.js';
import { canvasTexture, hex, LIGHTS, mesh, shader, TONE } from './paint.js';
import { loadBodies } from './players.js';
import { createSquads } from './squads.js';
import { createStadium } from './stadium.js';
import { kitOf, squad } from './teams.js';
export { createAudio } from './audio.js';

let loading = null;
const script = src => new Promise((done, fail) => {
  const s = document.createElement('script');
  s.src = src; s.onload = done; s.onerror = () => fail(new Error('load ' + src));
  document.head.appendChild(s);
});
export async function preload() {
  loading ||= (async () => {
    if (!window.BABYLON) await script('/vendor/babylon.js');
    if (!window.BABYLON.GUI) await script('/vendor/babylon.gui.js');
    await loadBodies();
  })();
  await loading.catch(error => { loading = null; throw error; });
}

const { L, GOAL } = PITCH, LEVELS = { low: 0, medium: 2, high: 3 };

export function createView(canvas, opts = {}) {
  const B = window.BABYLON, V = (x, y, z) => new B.Vector3(x, y, z);
  let width = opts.width || 1280, height = opts.height || 720, phones = !!opts.phones;
  canvas.width = width; canvas.height = height;
  const engine = new B.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, antialias: true, powerPreference: 'high-performance' }, false);
  engine.setSize(width, height);
  engine.enableOfflineSupport = false;
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(0.012, 0.018, 0.04, 1);
  scene.skipPointerMovePicking = true; scene.autoClear = true;
  scene.setRenderingAutoClearDepthStencil(1, false);

  const camera = createCamera(B, scene), { cam } = camera;
  const stadium = createStadium(B, scene), squads = createSquads(B, scene, opts), hud = createHud(B, scene, opts);

  // ---------- Ball ----------
  const skin = canvasTexture(B, scene, 'ball', 512, 256, g => {
    g.fillStyle = '#f7f7f3'; g.fillRect(0, 0, 512, 256);
    // Twelve dark patches, spread evenly over the sphere, and a coloured line around each
    const t = (1 + Math.sqrt(5)) / 2;
    for (const [col, k] of [['#e0443a', 1.32], ['#f7f7f3', 1.17], ['#1c2430', 1]]) for (const [x, y, z] of [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]) {
      const v = Math.acos(y / Math.hypot(1, t)) / Math.PI, u = Math.atan2(z, x) / Math.PI / 2 + 0.5, w = 24 * k / Math.max(0.25, Math.sin(v * Math.PI));
      g.fillStyle = col;
      for (const o of [-512, 0, 512]) { g.beginPath(); g.ellipse(u * 512 + o, v * 256, w, 23 * k, 0, 0, 7); g.fill(); }
    }
  }, { wrap: true });
  const ballMat = shader(B, scene, 'fbBall', `
attribute vec3 position, normal; attribute vec2 uv; uniform mat4 world, viewProjection; varying vec3 p, n; varying vec2 t;
void main() { vec4 q = world * vec4(position, 1.); p = q.xyz; n = mat3(world) * normal; t = uv; gl_Position = viewProjection * q; }`, `
varying vec3 p, n; varying vec2 t; uniform sampler2D skin;
${TONE}
void main() {
  vec3 m = normalize(n), c = pow(texture2D(skin, t).rgb, vec3(2.2)) * .86;
  float l = .34 + .2 * m.y + .85 * max(0., dot(m, vec3(${LIGHTS[0].join()}))) + .7 * max(0., dot(m, vec3(${LIGHTS[1].join()})));
  gl_FragColor = vec4(finish(c * l + .05, p), 1.);
}`, ['position', 'normal', 'uv'], [], ['skin']);
  ballMat.setTexture('skin', skin);
  const BIG = 1.32, ball = B.MeshBuilder.CreateSphere('ball', { diameter: R * 2 * BIG, segments: 14 }, scene);      // a little larger than life, to be seen from the sofa
  ball.material = ballMat; ball.rotationQuaternion = B.Quaternion.Identity(); ball.alwaysSelectAsActiveMesh = true; ball.isPickable = false;
  const axis = V(0, 0, 0), turn = new B.Quaternion();

  // The line a hard or bent shot draws in the air
  const TRAIL = 14, tp = new Float32Array(TRAIL * 6), tc = new Float32Array(TRAIL * 2), ti = [], track = Array.from({ length: TRAIL }, () => [0, -5, 0]);
  for (let i = 0; i < TRAIL; i++) { tc[i * 2] = tc[i * 2 + 1] = (1 - i / (TRAIL - 1)) ** 2; if (i) ti.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
  const trailMat = shader(B, scene, 'fbTrail', 'attribute vec3 position; attribute vec2 uv; uniform mat4 viewProjection; varying float k; void main() { k = uv.x; gl_Position = viewProjection * vec4(position, 1.); }',
    'varying float k; uniform vec4 ink; void main() { gl_FragColor = vec4(ink.rgb, ink.a * k); }', ['position', 'uv'], ['ink'], [], { cull: false, needAlphaBlending: true });
  trailMat.disableDepthWrite = true;
  const trail = mesh(B, scene, 'trail', trailMat, { positions: tp, uvs: Array.from(tc).flatMap(v => [v, 0]), indices: ti }, true), ink = new B.Vector4(1, 1, 1, 0);

  // A soft dark spot under everyone: all there is of a shadow on low quality, and what holds the feet to the grass on high
  const blobMat = shader(B, scene, 'fbBlob', 'attribute vec3 position; attribute vec4 spot; uniform mat4 viewProjection; varying vec2 t; void main() { t = position.xz * 2.; float c = cos(spot.w), s = sin(spot.w); vec2 q = vec2(position.x * spot.z, position.z); gl_Position = viewProjection * vec4(spot.x + q.x * c - q.y * s, .012, spot.y + q.x * s + q.y * c, 1.); }',
    'varying vec2 t; uniform float ink; void main() { gl_FragColor = vec4(0., .01, 0., ink * smoothstep(1., .1, length(t))); }', ['position', 'spot'], ['ink'], [], { cull: false, needAlphaBlending: true });
  blobMat.disableDepthWrite = true; blobMat.zOffset = -2;
  const BP = [], BI = [], ALL = 25, spots = new Float32Array(ALL * 16);
  for (let i = 0; i < ALL; i++) { BP.push(-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5); BI.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  const blob = mesh(B, scene, 'blob', blobMat, { positions: BP, indices: BI }), spotBuffer = new B.VertexBuffer(engine, spots, 'spot', true, false, 4);
  blob.setVerticesBuffer(spotBuffer);
  function drawBlobs(s) {
    for (let i = 0; i < ALL; i++) { const [x, , z, off] = squads.spots[i], row = s.a[i], f = row ? row[2] : 0, lie = row && [22, 26, 27, 28, 29].includes(Math.abs(row[3])); for (let k = i * 16; k < i * 16 + 16; k += 4) { spots[k] = x; spots[k + 1] = off ? 999 : z; spots[k + 2] = lie ? 1.9 : 1; spots[k + 3] = f; } }
    spotBuffer.update(spots);
  }

  // ---------- Quality ----------
  // 0: round shadows, simple bodies · 1: round shadows · 2: real shadows · 3: sharper ones and the finest bodies
  const QKEY = 'mc.q1.football' + (phones ? '.phone' : ''), FIXED = LEVELS[opts.gfx] ?? null;
  let quality = -1;
  function applyQuality(q) {
    if (q === quality) return;
    quality = q;
    squads.quality?.(q);
    blobMat.setFloat('ink', q < 2 ? 0.62 : 0.34);
  }
  function setQuality(q, keep = true) {
    if (FIXED !== null || q < 0 || q > 3) return false;
    applyQuality(q);
    if (keep) try { localStorage.setItem(QKEY, q); } catch (e) { /* private mode */ }
    return true;
  }
  let saved = null;
  try { saved = localStorage.getItem(QKEY); } catch (e) { /* private mode */ }
  applyQuality(FIXED ?? (saved === null ? 3 : clamp(+saved || 0, 0, 3)));

  // ---------- Replay: the last seconds before a goal, from another place ----------
  const KEEP = 300, film = []; let goalAt = -1, playing = null;
  const between = (a, b, k) => {
    const near = Math.abs(a.b[0] - b.b[0]) + Math.abs(a.b[2] - b.b[2]) < 4, row = (p, q) => { if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 2) return q; const f = ((q[2] - p[2] + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return [lerp(p[0], q[0], k), lerp(p[1], q[1], k), p[2] + f * k, p[3], p[3] === q[3] ? lerp(p[4], q[4], k) : p[4], lerp(p[5], q[5], k), q[6]]; };
    return { a: a.a.map((p, i) => row(p, b.a[i])), b: near ? [lerp(a.b[0], b.b[0], k), lerp(a.b[1], b.b[1], k), lerp(a.b[2], b.b[2], k), b.b[3], b.b[4], b.b[5]] : b.b };
  };
  function replay(s) {
    if (s.ph === 'play' || s.ph === 'set') { film.push(s); if (film.length > KEEP) film.shift(); goalAt = -1; }
    if (s.ph === 'goal' && s.pt < 45) { if (goalAt < 0) goalAt = film.length; film.push(s); if (film.length > KEEP) { film.shift(); goalAt--; } }
    if (s.ph !== 'replay' || film.length < 60) { playing = null; return s; }
    // 3 seconds in 3.8, slower at the end
    const from = Math.max(0, goalAt - 118), to = film.length - 2, k = clamp(s.pt / 228, 0, 1), at = from + (to - from) * (k < 0.55 ? k * 1.12 : 0.616 + (k - 0.55) * 0.853), i = Math.floor(at), end = film[Math.min(film.length - 1, Math.max(0, goalAt))];
    playing = { side: Math.sign(end.b[0]) || 1, z: end.b[2], shot: 0 };
    const f = between(film[i], film[Math.min(i + 1, to + 1)], at - i);
    return { ...s, a: f.a, b: f.b, msg: '', sub: '' };
  }

  // ---------- Before the match both teams stand in a row. Only here: in the match they are already in their places ----------
  function lineup(s) {
    if (s.ph !== 'intro' || s.pt > LINED) return s;
    return { ...s, c: -1, lined: true, b: [0, 0.11, -40, 0, -1, 0], a: s.a.map((r, i) => [(i < 11 ? -1 : 1) * (2.3 + i % 11 * 0.92), 8, -Math.PI / 2, 0, 0, 0, 0]) };
  }

  stadium.grass.setTexture('shade', squads.shade);
  let last = 0, lastPh = '', closed = false, sides = '', flown = 0, danger = 0;
  const colours = ['#ffffff', '#ffffff'], tmp = V(0, 0, 0), out = V(0, 0, 0), right = V(1, 0, 0), up = V(0, 1, 0), vec4 = (a, b, c, d) => new B.Vector4(a, b, c, d), port = new B.Viewport(0, 0, 1, 1), unit = B.Matrix.Identity();
  const names = i => { const s = sides.split('|')[i < 11 ? 0 : 1], m = squad(s.split('.')[0]).players[i % 11]; return `${opts.lang === 'en' ? m.n : String(m.n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d])}  ${opts.lang === 'en' ? m.en : m.fa}`; };
  const screen = (x, y, z) => { tmp.set(x, y, z); B.Vector3.ProjectToRef(tmp, unit, scene.getTransformMatrix(), port, out); if (out.z < 0 || out.z > 1) return null; const [w, h] = hud.page(); return [out.x * w, out.y * h]; };

  function drawBall(s, dt) {
    const [x, y, z, curl] = s.b, r = R * BIG, dx = x - ball.position.x, dz = z - ball.position.z, d = Math.hypot(dx, dz);
    if (d > 0.001 && d < 2) { axis.set(dz / d, 0, -dx / d); B.Quaternion.RotationAxisToRef(axis, d / r, turn); turn.multiplyToRef(ball.rotationQuaternion, ball.rotationQuaternion); }
    ball.position.set(x, y + r - R, z);
    // Trail: only for fast or bent balls
    const fast = d < 2 ? d / Math.max(dt, 0.001) : 0, free = s.b[4] < 0;
    flown += (clamp((fast - 15) / 8, 0, 1) - flown) * 0.3;
    const old = track.pop(); old[0] = x; old[1] = y + r - R; old[2] = z; track.unshift(old);
    if (d >= 2 || !free) for (const p of track) { p[0] = x; p[1] = y; p[2] = z; }
    trail.setEnabled(flown > 0.02 && free);
    if (flown <= 0.02 || !free) return;
    for (let i = 0; i < TRAIL; i++) { const h = 0.11 * (1 - i / TRAIL), [a, b, c] = track[i]; tp.set([a, b + h, c, a, b - h, c], i * 6); }
    trail.updateVerticesData('position', tp);
    const bent = Math.abs(curl) > 20; ink.set(1, bent ? 0.88 : 0.97, bent ? 0.5 : 1, flown * 0.34); trailMat.setVector4('ink', ink);
  }
  function marks(s) {
    const grass = stadium.grass, live = (s.ph === 'play' || s.ph === 'set') && !playing; let aim = false;
    s.p.forEach((p, i) => {
      const r = s.a[i * 11 + p.ctl], on = live && !p.cpu && r, k = i ? 'B' : 'A';
      grass.setVector4('ring' + k, vec4(on ? r[0] : 0, on ? r[1] : 0, p.rn ? 1 : 0, on ? 1 : 0));
      const c = B.Vector3.FromArray(hex(/^#[0-9a-f]{6}$/i.test(p.c || '') ? p.c : '#ffffff')); grass.setVector3('ink' + k, c);
      if (on && p.aim != null) { aim = true; grass.setVector4('aimAt', vec4(s.b[0], s.b[2], p.aim, 1)); grass.setVector3('inkAim', c); }
    });
    if (!aim) grass.setVector4('aimAt', vec4(0, 0, 0, 0));
    grass.setVector4('ballAt', vec4(s.b[0], s.b[1], s.b[2], 1));
    grass.setFloat('soft', quality >= 2 && squads.shade ? 0.05 : 0);
    grass.setVector4('area', squads.area || vec4(0, 0, 1, 1));
  }

  function render(real) {
    const t = performance.now(), dt = last ? clamp((t - last) / 1000, 0.004, 0.05) : 1 / 60;
    last = t;
    const s = lineup(replay(real)), key = s.p.map(p => p.ch + '.' + (p.sk ? 1 : 0)).join('|');
    if (key !== sides) {
      sides = key; const kits = s.p.map(p => kitOf(p.ch, p.sk));
      kits.forEach((k, i) => { colours[i] = k.shirt; }); stadium.fans(...kits);
    }
    if (s.ph === 'goal' && lastPh !== 'goal') { stadium.score(s.b); stadium.cheer(1.25); }
    if (playing && lastPh === 'replay' && s.b[1] < 2.6 && Math.abs(s.b[0]) > L + 0.5 && Math.abs(s.b[2]) < GOAL && !render.hit) { stadium.score(s.b); render.hit = true; }
    if (!playing) render.hit = false;
    lastPh = s.ph;
    danger = s.ph === 'play' || s.ph === 'set' ? clamp((Math.abs(s.b[0]) - 24) / 20, 0, 1) : s.ph === 'intro' ? 0.6 : 0.3;
    camera.update(s, dt, { phones, aspect: width / height, replay: playing });
    squads.update(s, dt, { eye: camera.eye, aim: camera.aim, tall: height / 2 / Math.tan(cam.fov / 2), time: t / 1000 });
    drawBlobs(s);
    drawBall(s, dt); marks(s);
    cam.getDirectionToRef(B.Vector3.RightReadOnly, right); cam.getDirectionToRef(B.Vector3.UpReadOnly, up);
    stadium.update(dt, camera.eye, right, up, { danger, party: s.ph === 'goal' });
    ballMat.setVector3('eye', camera.eye);
    hud.draw(s, { screen, names, colours, replay: !!playing });
    engine.beginFrame();
    scene.render();
    engine.endFrame();
  }
  hud.layout({ width, height, phones });

  // Compile every shader before the match, so nobody is missing in the first seconds
  async function warmUp() {
    const a = []; for (let i = 0; i < 22; i++) a.push([i - 11, 0, 0, 0, 0, 3, 0]);
    const p = i => ({ n: '', c: '#ffffff', s: 0, ch: '', sk: i, cpu: 0, ctl: 1, pw: 0.5, st: 1, rn: 0 });
    const s = { ph: 'play', pt: 0, c: 0, msg: ' ', sub: '', sk: 0, tm: 0, ad: 0, nw: 0, k: '', by: -1, dr: 1, p: [p(0), p(1)], b: [0, 1, 0, 0, -1, 9], a, sc: -1 };
    for (let i = 0; i < 100 && !stop; i++) {
      s.b[0] = i % 8 * 0.4;
      render(s);
      if (i > 3 && scene.isReady() && squads.ready()) break;
      await new Promise(r => setTimeout(r, 40));
    }
    film.length = 0; camera.cut();
  }
  let stop = false;
  // What does not change: stadium, grass, crowd, ball, words
  const rest = scene.meshes.reduce((n, m) => n + (m.forcedInstanceCount || /^(body|gloves|hair|cast)/.test(m.name) ? 0 : m.getTotalIndices()), 0);
  const on = new B.Color4(1, 1, 1, 1), off = new B.Color4(0, 0, 0, 1);
  return {
    render(s) { stop = true; if (!closed) render(s); },
    ready: warmUp().catch(e => console.warn('warm-up', e)),
    drawCode(n) {
      for (const r of frameCodeRects(n, width, height)) { engine.enableScissor(r.x, height - r.y - r.h, r.w, r.h); engine.clear(r.on ? on : off, true, false, false); }
      engine.disableScissor();
    },
    setLayout(o) { width = o.width; height = o.height; phones = !!o.phones; engine.setSize(width, height); hud.layout({ width, height, phones }); camera.cut(); },
    quality: () => quality,
    lowerQuality: () => setQuality(quality - 1),
    raiseQuality: () => setQuality(quality + 1),
    stats: () => ({ calls: scene.getActiveMeshes().length + (quality > 1 ? 1 : 0), triangles: Math.round(rest / 3) + squads.triangles, simple: squads.simple }),
    destroy() { stop = closed = true; scene.dispose(); engine.dispose(); },
  };
}
