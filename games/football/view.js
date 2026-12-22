// Football's picture with Babylon.js: pitch and stands (stadium.js), players (body.js, moves.js), ball, camera, score.
// It only draws snapshots of sim.js. Nothing is downloaded: every mesh and texture is made in code.
import { frameCodeRects } from '/shared/rtc.js';
import { PITCH, R } from './ball.js';
import { createSquads } from './body.js';
import { createStadium } from './stadium.js';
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
  })();
  await loading.catch(error => { loading = null; throw error; });
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), { L, W } = PITCH;
const FONT = 'Vazirmatn, Tahoma, "Noto Sans Arabic", sans-serif';
const LEVELS = { low: 0, medium: 2, high: 3 };

export function createView(canvas, opts = {}) {
  const B = window.BABYLON, G = B.GUI, V = (x, y, z) => new B.Vector3(x, y, z);
  let width = opts.width || 1280, height = opts.height || 720, phones = !!opts.phones;
  canvas.width = width; canvas.height = height;
  const engine = new B.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, antialias: true, powerPreference: 'high-performance' }, false);
  engine.setSize(width, height);
  engine.enableOfflineSupport = false;
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(0.025, 0.04, 0.085, 1);
  scene.skipPointerMovePicking = true;
  scene.autoClear = true;
  scene.fogMode = B.Scene.FOGMODE_LINEAR; scene.fogStart = 45; scene.fogEnd = 105; scene.fogColor = new B.Color3(0.05, 0.08, 0.16);
  const ipc = scene.imageProcessingConfiguration;
  ipc.toneMappingEnabled = true; ipc.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ipc.exposure = 1.45; ipc.contrast = 1.12;

  const cam = new B.FreeCamera('cam', V(0, 11, -26), scene);
  cam.minZ = 0.3; cam.maxZ = 140;
  const sky = new B.HemisphericLight('sky', V(0, 1, -0.4), scene);
  sky.intensity = 0.5; sky.diffuse = new B.Color3(0.86, 0.92, 1); sky.groundColor = new B.Color3(0.26, 0.33, 0.27);
  const key = new B.DirectionalLight('key', V(0.42, -1, 0.5), scene);
  key.intensity = 1.55; key.diffuse = new B.Color3(1, 0.97, 0.9); key.position = V(0, 20, 0);
  const back = new B.DirectionalLight('back', V(-0.35, -0.55, -0.8), scene);
  back.intensity = 0.7; back.diffuse = new B.Color3(0.72, 0.84, 1);

  const stadium = createStadium(B, scene);
  back.excludedMeshes.push(stadium.pitch);         // it only draws the bodies' edges
  let shadows = null;
  const squads = createSquads(B, scene, mesh => shadows?.addShadowCaster(mesh, false));

  // ---------- Ball ----------
  const ballTex = new B.DynamicTexture('ball', { width: 512, height: 256 }, scene, true);
  {
    const g = ballTex.getContext();
    g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, 512, 256);
    // Twelve dark patches, spread evenly over the sphere
    const t = (1 + Math.sqrt(5)) / 2;
    for (const [x, y, z] of [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]) {
      const v = Math.acos(y / Math.hypot(1, t)) / Math.PI, u = Math.atan2(z, x) / Math.PI / 2 + 0.5, w = 26 / Math.max(0.25, Math.sin(v * Math.PI));
      g.fillStyle = '#20242c';
      for (const o of [-512, 0, 512]) { g.beginPath(); g.ellipse(u * 512 + o, v * 256, w, 25, 0, 0, 7); g.fill(); }
    }
    ballTex.update();
  }
  const ball = B.MeshBuilder.CreateSphere('ball', { diameter: R * 2.5, segments: 12 }, scene);      // a little larger than life, to be seen from the sofa
  const ballMat = ball.material = new B.StandardMaterial('ball', scene);
  ballMat.diffuseTexture = ballTex; ballMat.emissiveColor = new B.Color3(0.3, 0.3, 0.3); ballMat.specularColor = new B.Color3(0.2, 0.2, 0.2);
  ball.rotationQuaternion = B.Quaternion.Identity(); ball.alwaysSelectAsActiveMesh = true;
  const axis = V(0, 0, 0), turn = new B.Quaternion();

  // The line a hard or bent shot draws in the air
  const TRAIL = 14, trailPath = [0, 1].map(() => Array.from({ length: TRAIL }, () => V(0, -5, 0)));
  const trailColors = []; for (let s = 0; s < 2; s++) for (let i = 0; i < TRAIL; i++) trailColors.push(new B.Color4(1, 1, 1, (1 - i / (TRAIL - 1)) ** 2 * 0.5));
  let trail = B.MeshBuilder.CreateRibbon('trail', { pathArray: trailPath, updatable: true, colors: trailColors }, scene);
  const trailMat = trail.material = new B.StandardMaterial('trail', scene);
  trailMat.disableLighting = true; trailMat.emissiveColor = new B.Color3(0.85, 0.95, 1); trailMat.backFaceCulling = false; trailMat.alpha = 0.999; trail.hasVertexAlpha = true; trail.alwaysSelectAsActiveMesh = true;
  const track = Array.from({ length: TRAIL }, () => V(0, -5, 0));

  // ---------- Shadows ----------
  // Soft round shadows under everyone; on better phones the floodlight's real shadow comes on top
  const round = new B.DynamicTexture('round', 64, scene, true);
  { const g = round.getContext(), r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); round.update(); round.hasAlpha = true; }
  const blob = B.MeshBuilder.CreateGround('blob', { width: 1, height: 1 }, scene);
  const blobMat = blob.material = new B.StandardMaterial('blob', scene);
  blobMat.diffuseTexture = round; blobMat.useAlphaFromDiffuseTexture = true; blobMat.disableLighting = true; blobMat.diffuseColor = B.Color3.Black(); blobMat.disableDepthWrite = true; blobMat.zOffset = -2;
  blob.alwaysSelectAsActiveMesh = true;
  let blobs = null;
  const matrix = new B.Matrix(), flatTurn = new B.Quaternion(), size = V(1, 1, 1), at = V(0, 0, 0);

  // ---------- Marks on the grass: who is controlled, how hard the kick will be ----------
  const marks = [0, 1].map(i => {
    const ring = B.MeshBuilder.CreateTorus('ring' + i, { diameter: 0.95, thickness: 0.07, tessellation: 28 }, scene), tip = B.MeshBuilder.CreateCylinder('tip' + i, { height: 0.24, diameterTop: 0.3, diameterBottom: 0, tessellation: 4 }, scene);
    const m = new B.StandardMaterial('mark' + i, scene); m.disableLighting = true;
    ring.material = tip.material = m; ring.scaling.y = 0.2;
    const rail = B.MeshBuilder.CreatePlane('rail' + i, { width: 1.3, height: 0.17 }, scene), bar = B.MeshBuilder.CreatePlane('bar' + i, { width: 1.22, height: 0.1 }, scene);
    const rm = new B.StandardMaterial('rail' + i, scene), bm = new B.StandardMaterial('bar' + i, scene);
    for (const x of [rm, bm]) { x.disableLighting = true; x.backFaceCulling = false; x.fogEnabled = false; }
    rm.emissiveColor = new B.Color3(0.03, 0.05, 0.08); rail.material = rm; bar.material = bm;
    for (const x of [rail, bar]) { x.renderingGroupId = 1; x.isPickable = false; }
    return { ring, tip, m, rail, bar, bm, color: '' };
  });

  // ---------- Score ----------
  const ui = G.AdvancedDynamicTexture.CreateFullscreenUI('hud', true, scene);
  ui.idealHeight = 1080; ui.renderAtIdealSize = false;
  const text = (parent, px, color = '#fff', o = {}) => { const t = new G.TextBlock(); Object.assign(t, { fontSize: px, color, fontFamily: FONT, fontWeight: 'bold', textWrapping: false }, o); parent.addControl(t); return t; };
  const box = (parent, w, h, color, o = {}) => { const r = new G.Rectangle(); Object.assign(r, { widthInPixels: w, heightInPixels: h, background: color, thickness: 0 }, o); parent.addControl(r); return r; };
  const board = box(ui, 640, 62, 'rgba(8,14,26,.86)', { cornerRadius: 12, verticalAlignment: 0, isPointerBlocker: false });
  const seats = [0, 1].map(i => {
    const h = i ? 1 : 0, name = text(board, 28, '#fff', { widthInPixels: 200, resizeToFit: false, horizontalAlignment: h, textHorizontalAlignment: h });
    const chip = box(board, 10, 40, '#fff', { horizontalAlignment: h, cornerRadius: 4 });
    chip.leftInPixels = i ? -12 : 12; name.leftInPixels = i ? -34 : 34;
    return { name, chip };
  });
  const middle = box(board, 150, 62, '#ffffff'), score = text(middle, 36, '#0b1626');
  const clock = text(box(ui, 104, 36, 'rgba(8,14,26,.86)', { cornerRadius: 10, verticalAlignment: 0, isPointerBlocker: false }), 22, '#cfe3ff'), clockBox = clock.parent;
  const banner = text(ui, 170, '#ffffff', { outlineWidth: 12, outlineColor: '#0b1626' }), small = text(ui, 58, '#ffd23c', { outlineWidth: 8, outlineColor: '#0b1626' });
  function layoutHud() {
    cam.fov = phones ? 0.4 : 0.42;
    const y = phones ? 14 : 34;
    board.topInPixels = y; clockBox.topInPixels = y + 66;
    // On phones the pause button sits in the middle, 12.5% down, so the score goes above it
    if (phones) { board.topInPixels = 18; clockBox.topInPixels = 84; board.alpha = clockBox.alpha = 0.92; } else board.alpha = clockBox.alpha = 1;
    banner.topInPixels = -70; small.topInPixels = 60;
  }
  layoutHud();
  const digits = v => opts.lang === 'en' ? String(v) : String(v).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const set = (c, k, v) => { if (c[k] !== v) c[k] = v; };      // the score texture is only sent to the GPU when something changed

  // ---------- Quality ----------
  // 0: round shadows, no anisotropy · 1: round shadows · 2: the players' real shadows · 3: sharper ones
  const QKEY = 'mc.q1.football' + (phones ? '.phone' : ''), FIXED = LEVELS[opts.gfx] ?? null;
  let quality = -1;
  function applyQuality(q) {
    if (q === quality) return;
    quality = q;
    shadows?.dispose(); shadows = null;
    if (q >= 2) {
      shadows = new B.ShadowGenerator(q === 3 ? 2048 : 1024, key);
      shadows.usePercentageCloserFiltering = true; shadows.filteringQuality = q === 3 ? B.ShadowGenerator.QUALITY_MEDIUM : B.ShadowGenerator.QUALITY_LOW;
      shadows.bias = 0.004; shadows.normalBias = 0.01; shadows.darkness = 0.12;
      key.shadowFrustumSize = 44; key.autoUpdateExtends = false; key.autoCalcShadowZBounds = false; key.shadowMinZ = 1; key.shadowMaxZ = 60;
      for (const m of squads.meshes) shadows.addShadowCaster(m, false);
      shadows.addShadowCaster(ball, false);
    }
    stadium.pitch.material.diffuseTexture.anisotropicFilteringLevel = q ? 8 : 1;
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

  // ---------- Camera ----------
  const eye = V(0, 11, -26), aim = V(0, 0, 0), wantEye = V(0, 0, 0), wantAim = V(0, 0, 0);
  let cut = true, lastPh = '';
  function camera(s, dt) {
    const [bx, by, bz] = s.b, tight = phones ? 0.9 : 1;
    let speed = 3.2;
    wantAim.set(clamp(bx, -L + 7, L - 7) * 0.94, 0.4 + by * 0.12, bz * 0.42 - 0.6);
    wantEye.set(wantAim.x * 0.86, 12.2 * tight, -W - 14 * tight + bz * 0.2);
    if (s.ph === 'intro') {
      const k = clamp(s.pt / 150, 0, 1), e = 1 - (1 - k) ** 3;
      wantEye.set(-30 * (1 - e) + wantEye.x * e, 5 + (wantEye.y - 5) * e, -W * 0.4 * (1 - e) + wantEye.z * e); wantAim.y += 2 * (1 - e); speed = 60;
    } else if (s.ph === 'goal' && s.sc >= 0 && s.pt > 45) {
      // Down on the grass with the scorer
      const [x, z, f] = s.a[s.sc], a = f + 0.5 + s.pt * 0.004;
      wantAim.set(x, 1.05, z); wantEye.set(x + Math.cos(a) * 6.5, 1.9, z + Math.sin(a) * 6.5); speed = 4;
      wantEye.z = Math.min(wantEye.z, W + 2);
      if (s.pt === 46) cut = true;
    } else if (s.ph === 'end') { wantEye.set(Math.sin(s.pt * 0.003) * 14, 8, -W - 8); speed = 1.2; }
    if (s.ph !== lastPh) { if (s.ph === 'ready') cut = true; lastPh = s.ph; }
    const k = cut ? 1 : 1 - Math.exp(-dt * speed);
    cut = false;
    B.Vector3.LerpToRef(eye, wantEye, k, eye); B.Vector3.LerpToRef(aim, wantAim, k, aim);
    const j = s.sk > 0 ? s.sk * 0.006 : 0;
    cam.position.set(eye.x + (Math.random() - 0.5) * j, eye.y + (Math.random() - 0.5) * j, eye.z);
    cam.setTarget(aim);
  }

  function drawBall(s, dt) {
    const [x, y, z, curl] = s.b, r = R * 1.25, dx = x - ball.position.x, dz = z - ball.position.z, d = Math.hypot(dx, dz);
    if (d > 0.001 && d < 2) {
      axis.set(dz / d, 0, -dx / d);
      B.Quaternion.RotationAxisToRef(axis, d / r, turn);
      turn.multiplyToRef(ball.rotationQuaternion, ball.rotationQuaternion);
    }
    ball.position.set(x, y + r - R, z);
    // Trail: only for fast or bent balls
    const fast = d < 2 ? d / Math.max(dt, 0.001) : 0, show = clamp((fast - 13) / 7, 0, 1);
    const old = track.pop(); old.copyFrom(ball.position); track.unshift(old);
    if (d >= 2 || s.b[4] >= 0) for (const p of track) p.copyFrom(ball.position);
    for (let i = 0; i < TRAIL; i++) { const h = 0.12 * (1 - i / TRAIL); trailPath[0][i].copyFrom(track[i]); trailPath[1][i].copyFrom(track[i]); trailPath[0][i].y += h; trailPath[1][i].y -= h; }
    trail.setEnabled(show > 0.01);
    if (show > 0.01) { trailMat.alpha = show * 0.99; trailMat.emissiveColor.set(Math.abs(curl) > 20 ? 1 : 0.8, Math.abs(curl) > 20 ? 0.86 : 0.92, Math.abs(curl) > 20 ? 0.45 : 1); trail = B.MeshBuilder.CreateRibbon('trail', { pathArray: trailPath, instance: trail }); }
  }
  function drawBlobs(s) {
    const n = s.a.length + 1;
    if (!blobs || blobs.length !== n * 16) { blobs = new Float32Array(n * 16); blob.thinInstanceSetBuffer('matrix', blobs, 16, false); }
    const put = (i, x, z, w, l, f) => { B.Quaternion.RotationYawPitchRollToRef(Math.PI / 2 - f, 0, 0, flatTurn); size.set(w, 1, l); at.set(x, 0.012, z); B.Matrix.ComposeToRef(size, flatTurn, at, matrix); matrix.copyToArray(blobs, i * 16); };
    const k = shadows ? 0.75 : 1.15;
    s.a.forEach(([x, z, f, st], i) => { const lying = st === 'down' || st === 'slide' || st === 'dive'; put(i, x, z, k * 0.85, k * (lying ? 1.7 : 0.95), f); });
    const h = Math.max(0, s.b[1] - R), w = 0.42 / (1 + h * 0.35);
    put(n - 1, s.b[0], s.b[2], w, w, 0);
    blob.thinInstanceBufferUpdated('matrix');
  }
  function drawMarks(s) {
    const each = s.a.length / 2;
    marks.forEach((m, i) => {
      const seat = s.p[i], row = s.a[i * each + seat.ctl], show = !seat.cpu && !!row && (s.ph === 'play' || s.ph === 'ready'), power = show && seat.pw > 0;
      for (const x of [m.ring, m.tip]) x.setEnabled(show);
      for (const x of [m.rail, m.bar]) x.setEnabled(power);
      if (!show) return;
      if (m.color !== seat.c) { m.color = seat.c; m.m.emissiveColor = B.Color3.FromHexString(/^#[0-9a-f]{6}$/i.test(seat.c || '') ? seat.c : '#ffffff'); }
      m.ring.position.set(row[0], 0.03, row[1]);
      m.tip.position.set(row[0], 2.25 + Math.sin(performance.now() / 260) * 0.05, row[1]); m.tip.rotation.y = performance.now() / 700;
      if (!power) return;
      const z = row[1] - 0.75;
      for (const x of [m.rail, m.bar]) x.rotation.x = 0.7;
      m.rail.position.set(row[0], 0.35, z); m.bar.scaling.x = seat.pw; m.bar.position.set(row[0] - 0.61 * (1 - seat.pw), 0.36, z - 0.02);
      m.bm.emissiveColor.set(seat.fin ? 1 : 0.35 + seat.pw * 0.65, seat.fin ? 0.8 : 1 - Math.max(0, seat.pw - 0.55) * 1.7, seat.fin ? 0.25 : 0.3);
    });
  }
  function hud(s) {
    s.p.forEach((p, i) => { set(seats[i].name, 'text', p.n || ''); set(seats[i].chip, 'background', p.c || '#fff'); });
    set(score, 'text', digits(s.p[0].s) + ' - ' + digits(s.p[1].s));
    set(clock, 'text', s.tm === null ? '∞' : digits(s.tm) + "'");
    set(banner, 'text', s.msg || ''); set(small, 'text', s.sub || '');
  }

  let last = 0, scored = false, closed = false;
  function render(s) {
    const t = performance.now(), dt = last ? clamp((t - last) / 1000, 0.004, 0.05) : 1 / 60;
    last = t;
    if (s.ph === 'goal' && !scored) stadium.score(s.b);
    scored = s.ph === 'goal';
    squads.update(s, dt); drawBall(s, dt); drawBlobs(s); drawMarks(s); hud(s); stadium.update(dt); camera(s, dt);
    key.position.set(aim.x - 8.4, 20, aim.z - 10);
    engine.beginFrame();
    scene.render();
    engine.endFrame();
  }

  // Compile every shader before the match, so nobody is missing in the first seconds
  async function warmUp() {
    const a = [];
    for (let i = 0; i < 10; i++) a.push([i - 5, 0, 0, 'run', 0, '', 0, 3, 0]);
    const p = i => ({ n: '', c: '#ffffff', s: 0, ch: i ? 'moj' : 'atash', sk: 0, cpu: 0, ctl: 1, pw: 0.5, fin: 0 });
    const s = { ph: 'play', pt: 0, msg: ' ', sub: '', sk: 0, tm: 0, p: [p(0), p(1)], b: [0, 1, 0, 0, -1], a, sc: -1 };
    for (let i = 0; i < 100 && !stop; i++) {
      s.b[0] = i % 8 * 0.3;
      render(s);
      if (i > 3 && scene.isReady()) break;
      await new Promise(r => setTimeout(r, 40));
    }
    cut = true;
  }
  let stop = false;
  const on = new B.Color4(1, 1, 1, 1), off = new B.Color4(0, 0, 0, 1);
  return {
    render(s) { stop = true; if (!closed) render(s); },
    ready: warmUp().catch(e => console.warn('warm-up', e)),
    drawCode(n) {
      for (const r of frameCodeRects(n, width, height)) { engine.enableScissor(r.x, height - r.y - r.h, r.w, r.h); engine.clear(r.on ? on : off, true, false, false); }
      engine.disableScissor();
    },
    setLayout(o) { width = o.width; height = o.height; phones = !!o.phones; engine.setSize(width, height); layoutHud(); cut = true; },
    quality: () => quality,
    lowerQuality: () => setQuality(quality - 1),
    raiseQuality: () => setQuality(quality + 1),
    stats: () => ({ meshes: scene.getActiveMeshes().length, triangles: Math.round(scene.getActiveIndices() / 3) }),
    destroy() { stop = closed = true; scene.dispose(); engine.dispose(); },
  };
}
