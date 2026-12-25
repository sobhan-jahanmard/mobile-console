// The pictures of the select page: every fighter whole, standing on his stage, from all sides.
// The game's own renderer draws them in Chrome, so they always show the fighter as he is in the game.
//
//   node scripts/duel-stands.mjs [ids, or nothing for all] [--out folder]
//
// Writes games/duel/assets/stands/: <id>[2].webp, a sheet of 32 views (8 in a row, the first one from the front, then to his
// left), and <id>[2]-l.webp and -r.webp, the first view on the left and on the right stage in full size. FRAMES, COLS and
// START are the same numbers as in web/shared/stage.js. The picture is as large as he needs with his weapon while he turns: its
// height in metres and its width for a height of 1 go into the manifest (`stand`), so on the page everybody keeps his real size.
// Run it again after a fighter's look or his idle pose changed.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { COLS, FOOT, FRAMES, START } from '../web/shared/stage.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), at = args.indexOf('--out');
const OUT = at >= 0 ? path.resolve(args.splice(at, 2)[1]) : path.join(ROOT, 'games/duel/assets/stands');
const MANIFEST = path.join(ROOT, 'games/duel/manifest.json');
const all = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')).characters.map(c => c.id);
const ids = args.length ? args.flatMap(a => a.split(',')) : all;
if (ids.some(id => !all.includes(id))) { console.error('Fighters: ' + all.join(', ')); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });

const PACK = "import sys; from PIL import Image; f, q = sys.argv[1:]; im = Image.open(f).convert('RGBA'); im.save(f, 'webp', quality=int(q), alpha_quality=40, method=6)";
const port = process.env.MC_SHOT_PORT || '18720';
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/dev-host.mjs')], { env: { ...process.env, PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });
await once(server.stdout, 'data');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH, channel: process.env.CHROMIUM_PATH ? undefined : 'chrome',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'],
});
try {
  for (const id of ids) {
    const page = await browser.newPage();
    page.setDefaultTimeout(90000);
    page.on('pageerror', e => { console.error('page: ' + e); process.exitCode = 1; });
    await page.route('**/stands', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas id="c"></canvas>' }));
    // From disk: a download manager on the PC can grab .bin files off the network
    await page.route('**/games/duel/assets/**', r => r.fulfill({ path: path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)) }));
    await page.addInitScript(() => {
      let seed = 1;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    });
    await page.goto(`http://127.0.0.1:${port}/stands`);
    const { files, stand } = await page.evaluate(draw, { id, COLS, FRAMES, START, FOOT });
    for (const [name, url] of Object.entries(files)) {
      const file = path.join(OUT, name + '.webp');
      fs.writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
      // Chrome keeps the outline without any loss; Pillow makes it a good third smaller, and nobody sees the difference
      const pack = spawnSync('py', ['-3.12', '-c', PACK, file, /-[lr]$/.test(name) ? '82' : '60'], { stdio: 'inherit' });
      if (pack.status) throw new Error('Needs Python 3.12 with Pillow (py -3.12 -m pip install pillow)');
      console.log(name + '.webp', Math.round(fs.statSync(file).size / 1024) + ' KB');
    }
    await page.close();
    console.log(id + ': ' + stand);
    if (at < 0) {
      const text = fs.readFileSync(MANIFEST, 'utf8');
      fs.writeFileSync(MANIFEST, text.replace(new RegExp(`("id": "${id}",.*?)(, "stand": \\[.*?\\])?( \\})`), `$1, "stand": [${stand.join(', ')}]$3`));
    }
  }
} finally {
  await browser.close();
  server.kill();
}

// ---------------------------------------------------------------- runs in the page
async function draw({ id, COLS, FRAMES, START, FOOT }) {
  const TAU = Math.PI * 2, CELL = 245760;           // points of one view in the sheet: all 32 take as much memory as a 4K picture
  let W = 1280, H = 1600, FW, FH, stand;
  const FAR = 9, PITCH = .12;                       // metres to the camera, and how far it looks down
  let tall = 3.6;                                   // metres from the top of the picture to its foot
  const view$ = await import('/games/duel/view.js');
  const pack = { arena: 'temple' }, canvas = document.getElementById('c');
  await view$.preload(pack);
  const view = view$.createView(canvas, { width: W, height: H, lang: 'en', gfx: 'high', ...pack });
  await view.ready;
  const B = window.BABYLON, scene = B.EngineStore.LastCreatedScene, engine = scene.getEngine(), cam = scene.activeCamera;
  const foe = id === 'frost' ? 'ember' : 'frost', files = {};
  const man = (o) => ({ n: '', c: '#fff', y: 0, hp: 100, st: 'idle', mv: null, ex: false, s: 0, cb: 0, fl: 0, m: 0, fr: 0, hh: false, hd: 0, tw: 0, z: 0, j: 0, pn: 0, sk: 0, ...o });
  const isBody = (m) => { for (let n = m; n; n = n.parent) if (n.name === 'fighter') return true; return /cape/i.test(m.name); };
  const pp = scene.postProcessRenderPipelineManager.supportedPipelines[0], ip = pp.imageProcessing;
  const lights = scene.lights.filter(l => l.direction).map(l => ({ l, d: l.direction.clone() }));
  const shot = document.createElement('canvas'), g = shot.getContext('2d', { willReadFrequently: true });
  const size = (w, h) => { shot.width = W = w; shot.height = H = h; engine.setSize(w, h); };
  size(W, H);

  for (const skin of [0, 1]) {
    const pose = (t) => ({ ph: 'fight', pt: 0, rd: 1, msg: '', sub: '', tm: 90, sk: 0, zm: 0, sl: 0, fz: 0, cin: null, pr: [], fx: [],
      p: [man({ id: 'a', ch: id, sk: skin, x: 0, f: 1, t }), man({ id: 'b', ch: foe, x: 4.4, f: -1, hd: 1, t })] });
    for (let i = 0; i < 90; i++) { view.render(pose(i)); await new Promise(r => setTimeout(r, 16)); }   // cloth and hair come to rest
    for (const l of scene.layers) l.isEnabled = false;
    const seen = scene.meshes.map(m => [m, m.isVisible]), sky = scene.clearColor, fog = scene.fogMode;
    for (const m of scene.meshes) if (!isBody(m)) m.isVisible = false;
    scene.autoClear = true; scene.fogMode = 0; scene.particlesEnabled = false; ip.vignetteEnabled = false;
    const read = (white, bloom) => {
      scene.clearColor = white ? new B.Color4(9, 9, 9, 1) : new B.Color4(0, 0, 0, 1);
      pp.bloomEnabled = bloom;
      engine.beginFrame(); scene.render(); engine.endFrame();
      g.drawImage(canvas, 0, 0);
      return g.getImageData(0, 0, W, H).data;
    };
    // One view with a clear background: what the white behind him changes is what can be seen through
    const cut = (turn) => {
      const a = Math.PI / 2 + turn * TAU;                          // he faces +x
      const up = (.5 - FOOT) * tall / Math.cos(PITCH);            // so the middle of his stage is at FOOT
      cam.position.set(Math.sin(a) * FAR * Math.cos(PITCH), up + FAR * Math.sin(PITCH), -Math.cos(a) * FAR * Math.cos(PITCH)); cam.setTarget(new B.Vector3(0, up, 0));
      cam.fov = 2 * Math.atan(tall / 2 / FAR);
      // The lights go around with the camera, as if he turned on the spot
      for (const { l, d } of lights) { l.direction.x = d.x * Math.cos(a) - d.z * Math.sin(a); l.direction.z = d.x * Math.sin(a) + d.z * Math.cos(a); l.direction.y = d.y; }
      for (let i = 0; i < 2; i++) read(false, true);
      const lit = read(false, true), dark = read(false, false), bright = read(true, false), clear = [0, 1, 2].map(k => bright[k] - dark[k]), out = g.createImageData(W, H), o = out.data;
      for (let i = 0; i < o.length; i += 4) {
        const through = Math.min((bright[i] - dark[i]) / clear[0], (bright[i + 1] - dark[i + 1]) / clear[1], (bright[i + 2] - dark[i + 2]) / clear[2]);
        const glow = Math.max(lit[i], lit[i + 1], lit[i + 2]) / 255;
        let alpha = Math.max(1 - through, glow);
        if (alpha < .04) continue;
        if (alpha > .97) alpha = 1;
        for (let k = 0; k < 3; k++) o[i + k] = Math.min(255, lit[i + k] / alpha);
        o[i + 3] = alpha * 255;
      }
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(out, 0, 0);
      return c;
    };
    const small = (c, w, h) => { const s = document.createElement('canvas'); s.width = w; s.height = h; const x = s.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); return s; };
    const name = id + (skin ? '2' : '');
    if (!skin) {                                    // how much room he takes on all sides of the middle of his stage
      let side = 0, top = 0;
      for (let i = 0; i < FRAMES; i += 2) {
        const d = cut(i / FRAMES).getContext('2d').getImageData(0, 0, W, H).data;
        for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 40) { side = Math.max(side, Math.abs(x - W / 2)); top = Math.max(top, H * (1 - FOOT) - y); }
      }
      const metre = H / tall, wide = 2 * side / metre * 1.03;
      tall = Math.ceil(top / metre / (1 - FOOT) * 1.03 * 100) / 100;
      FW = Math.min(4096 / COLS, Math.round(Math.sqrt(CELL * wide / tall))); FH = Math.round(FW * tall / wide);
      stand = [tall, +(FW / FH).toFixed(3)];
      size(FW * 2, FH * 2);
    }
    const sheet = document.createElement('canvas'); sheet.width = COLS * FW; sheet.height = FRAMES / COLS * FH;
    for (let i = 0; i < FRAMES; i++) {
      const c = cut(i / FRAMES);
      sheet.getContext('2d').drawImage(small(c, FW, FH), i % COLS * FW, Math.floor(i / COLS) * FH);
      START.forEach((s, side) => { if (s === i) files[`${name}-${side ? 'r' : 'l'}`] = small(c, Math.round(FW * 1.5), Math.round(FH * 1.5)).toDataURL('image/webp', .95); });
    }
    files[name] = sheet.toDataURL('image/webp', .95);
    for (const [m, v] of seen) m.isVisible = v;
    for (const { l, d } of lights) l.direction.copyFrom(d);
    scene.clearColor = sky; scene.fogMode = fog; scene.particlesEnabled = true; pp.bloomEnabled = ip.vignetteEnabled = true;
  }
  return { files, stand };
}
