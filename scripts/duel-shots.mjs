// Review pictures of the fighters: the same shots every time, so two versions can be compared side by side.
// The game's own renderer draws them in Chrome, from the files in this folder (not from the installed content packs).
//
//   node scripts/duel-shots.mjs fighter ember [outfit 0|1]      8 angles, face, hands, weapon, feet, a finisher close-up
//   node scripts/duel-shots.mjs clip ember n01_straight [every]  slow-motion strip of one clip, side view
//   node scripts/duel-shots.mjs moves ember em_jab,em_cross [name]   one row per clip: anticipation, contact, follow-through, recovery
//   node scripts/duel-shots.mjs grab frost [ember] [left|right|wall_left|wall_right]   strip and silhouettes of a grab;
//                                                               add --video 1 for a film at full speed and at a third of it
//   node scripts/duel-shots.mjs play ember "6:F 2:FP 30:"        strip of any input: frames:keys (F B U D FP BP FK BK BL TH PW),
//                                                               and after a slash what the rival presses: 6:BL/FP
//
// Options: --out <folder> (default C:/Projects/KombatReview/now, never inside the repository) · --gfx low|medium|high · --every n
//          --at 12,60,120 only these frames of a grab or of `play`, large
//          --pack <folder> files with the same name are taken from here: a new app with an older content pack
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), opts = { out: 'C:/Projects/KombatReview/now', gfx: 'high', every: '', video: '' };
for (let i = 0; i < args.length;) if (args[i].startsWith('--')) { opts[args[i].slice(2)] = args[i + 1]; args.splice(i, 2); } else i++;
const [mode, ch, extra, more] = args;
if (!['fighter', 'clip', 'moves', 'grab', 'play'].includes(mode) || !ch) { console.log('See the top of scripts/duel-shots.mjs'); process.exit(1); }
const OUT = path.resolve(opts.out);
if (!path.relative(ROOT, OUT).startsWith('..') && !path.isAbsolute(path.relative(ROOT, OUT))) throw new Error('Keep review pictures outside the repository');
fs.mkdirSync(OUT, { recursive: true });

const port = process.env.MC_SHOT_PORT || '18670';
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/dev-host.mjs')], { env: { ...process.env, PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });
await once(server.stdout, 'data');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH, channel: process.env.CHROMIUM_PATH ? undefined : 'chrome',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1300, height: 760 } });
  page.setDefaultTimeout(60000);
  const guard = setTimeout(() => { console.error('Took too long'); browser.close(); server.kill(); process.exit(1); }, 170000);
  guard.unref();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || process.env.VERBOSE) console.log('page:', m.text()); });
  await page.route('**/shots', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#222"><canvas id="c"></canvas>' }));
  // Straight from the working folder, so a change shows before it is packed
  await page.route('**/games/duel/packs.js', (r) => r.fulfill({ contentType: 'text/javascript', body:
    'export const asset = (p) => fetch(p, { cache: "no-store" }); export const texture = (p) => p; export async function prepareTextures() {}' }));
  // Read assets from disk: a download manager on the PC can grab .bin files off the network and leave the page an empty one
  await page.route('**/games/duel/assets/**', (r) => {
    const name = decodeURIComponent(new URL(r.request().url()).pathname), old = opts.pack && path.join(opts.pack, path.basename(name));
    return r.fulfill({ path: old && fs.existsSync(old) ? old : path.join(ROOT, name) });
  });
  await page.addInitScript(() => {
    let clock = -1, seed = 1;
    const real = performance.now.bind(performance);
    // Real time while loading (the warm-up waits by the clock); from the first tick every drawn frame is one fight frame
    window.__tick = (ms) => { clock = (clock < 0 ? real() : clock) + ms; };
    performance.now = () => (clock < 0 ? real() : clock);
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    window.__seed = () => { seed = 1; };
  });
  await page.goto(`http://127.0.0.1:${port}/shots`);
  await page.evaluate(boot, { gfx: opts.gfx });
  console.log('GPU:', await page.evaluate(() => window.shots.gpu));

  const save = (name, url) => { const f = path.join(OUT, name); fs.writeFileSync(f, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')); console.log(f); return f; };
  if (mode === 'fighter') {
    for (const [name, url] of Object.entries(await page.evaluate((o) => window.shots.fighter(o), { ch, skin: +(extra || 0) }))) save(`${ch}${+extra ? '_2' : ''}_${name}.jpg`, url);
  } else if (mode === 'clip') {
    save(`${ch}_${extra}.jpg`, await page.evaluate((o) => window.shots.clip(o), { ch, id: extra, every: +(opts.every || more || 3) }));
  } else if (mode === 'moves') {
    save(`${ch}_moves${more ? '_' + more : ''}.jpg`, await page.evaluate((o) => window.shots.moves(o), { ch, ids: extra.split(','), cells: +(opts.every || 9) }));
  } else if (mode === 'play') {
    const r = await page.evaluate((o) => window.shots.play(o), { ch, foe: more || 'frost', script: extra || '30:', every: +(opts.every || 4), at: opts.at ? opts.at.split(',').map(Number) : null });
    save(`${ch}_play${opts.name ? '_' + opts.name : ''}.jpg`, r.sheet);
  } else {
    const foe = extra || (ch === 'ember' ? 'frost' : 'ember');
    for (const [tag, o] of [['left', {}], ['right', { index: 1 }], ['wall_left', { wall: -1 }], ['wall_right', { wall: 1 }]].filter(([t]) => !more || t === more)) {
      const every = +(opts.every || 6), main = tag === 'left';
      const r = await page.evaluate((o) => window.shots.grab(o), { ch, foe, every, at: opts.at ? opts.at.split(',').map(Number) : null, silhouette: main && !opts.at, frames: !!opts.video, ...o });
      const base = `${ch}_grab_${foe}_${tag}`;
      save(base + '.jpg', r.sheet);
      if (r.black) save(base + '_black.jpg', r.black);
      if (r.frames.length) {
        const dir = fs.mkdtempSync(path.join(OUT, 'f_'));
        r.frames.forEach((u, i) => fs.writeFileSync(path.join(dir, String(i).padStart(4, '0') + '.jpg'), Buffer.from(u.slice(u.indexOf(',') + 1), 'base64')));
        for (const [suffix, fps] of [['', 60], ['_slow', 20]]) {
          const mp4 = path.join(OUT, base + suffix + '.mp4');
          spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', path.join(dir, '%04d.jpg'), '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
          console.log(mp4);
        }
        fs.rmSync(dir, { recursive: true });
      }
    }
  }
  if (errors.length) { console.error('Page errors:\n' + errors.join('\n')); process.exitCode = 1; }
} finally {
  await browser.close();
  server.kill();
}

// ---------------------------------------------------------------- runs in the page
async function boot({ gfx }) {
  const W = 1280, H = 720, PI = Math.PI;
  const [view$, sim$, scenes$] = await Promise.all([import('/games/duel/view.js'), import('/games/duel/sim.js'), import('/games/duel/scenes.js')]);
  const canvas = document.getElementById('c');
  const pack = { arena: 'temple', shadow: true, content: 1 };
  await view$.preload(pack);
  const view = view$.createView(canvas, { width: W, height: H, lang: 'en', gfx, ...pack });
  await view.ready;
  const B = window.BABYLON, scene = B.EngineStore.LastCreatedScene, engine = scene.getEngine(), cam = scene.activeCamera;
  const gl = engine._gl, dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const hud = scene.layers.slice();
  const showHud = (on) => { for (const l of hud) l.isEnabled = on; };
  const draw = (s) => { window.__tick(1000 / 60); view.render(s); };
  const redraw = () => { engine.beginFrame(); scene.render(); engine.endFrame(); };

  // ---- sheets
  function sheet(cols, w, h) {
    const cells = [];
    return {
      add(label, crop) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'), [x, y, cw, chh] = crop || [0, 0, W, H];
        g.drawImage(canvas, x, y, cw, chh, 0, 0, w, h);
        g.font = '600 15px system-ui'; g.fillStyle = '#000a'; g.fillRect(0, 0, g.measureText(label).width + 12, 22); g.fillStyle = '#fff'; g.fillText(label, 6, 16);
        cells.push(c);
      },
      url(q = 0.9) {
        const n = Math.min(cols, cells.length) || 1, rows = Math.ceil(cells.length / cols), o = document.createElement('canvas');
        o.width = n * w; o.height = rows * h;
        cells.forEach((c, i) => o.getContext('2d').drawImage(c, (i % cols) * w, Math.floor(i / cols) * h));
        return o.toDataURL('image/jpeg', q);
      },
    };
  }

  // ---- black silhouettes on white: only the two bodies and what is sewn to them
  const ink = new B.StandardMaterial('ink', scene);
  ink.disableLighting = true; ink.emissiveColor = B.Color3.Black(); ink.diffuseColor = B.Color3.Black(); ink.specularColor = B.Color3.Black(); ink.backFaceCulling = false; ink.fogEnabled = false;
  const isBody = (m) => { for (let n = m; n; n = n.parent) if (n.name === 'fighter') return true; return /cape/i.test(m.name); };
  // The plain material has to be compiled for every body first, or nothing is drawn
  const inked = () => Promise.all(scene.meshes.filter((m) => isBody(m) && m.getTotalVertices() > 0).map((m) => ink.forceCompilationAsync(m, { clipPlane: false }).catch(() => {})));
  function black(run) {
    const keep = [], sky = scene.clearColor, pipes = scene.postProcessRenderPipelineManager, parts = scene.particlesEnabled;
    for (const m of scene.meshes) { keep.push([m, m.material, m.isVisible, m.visibility, m.renderOverlay]); if (isBody(m) && m.isVisible && !/shell|ice/i.test(m.name)) { m.material = ink; m.renderOverlay = false; } else m.isVisible = false; }
    const cleared = scene.autoClear;
    scene.autoClear = true; scene.clearColor = new B.Color4(1, 1, 1, 1); scene.particlesEnabled = false; pipes.detachCamerasFromRenderPipeline('pp', cam);
    for (let i = 0; i < 3; i++) redraw();
    run();
    pipes.attachCamerasToRenderPipeline('pp', cam);
    scene.autoClear = cleared; scene.clearColor = sky; scene.particlesEnabled = parts;
    for (const [m, mat, v, a, o] of keep) { m.material = mat; m.isVisible = v; m.visibility = a; m.renderOverlay = o; }
  }

  // ---- fights
  const BTN = { FP: 1, BP: 2, FK: 4, BK: 8, BL: 16, TH: 32, PW: 64 };
  function fight(a, b) {
    const sim = sim$.createSim({ lang: 'en', players: [{ id: 'a', name: 'P1', color: '#ffae54', ch: a }, { id: 'b', name: 'P2', color: '#7fd0ff', ch: b }] });
    for (let i = 0; i < 110; i++) sim.step(1 / 60, {});
    return sim;
  }
  const move = (x) => ({ x, y: 0, b: 0 });
  function approach(sim, gap) { for (let i = 0; i < 200; i++) { const [a, b] = sim.snapshot().p; if (Math.abs(b.x - a.x) <= gap) break; sim.step(1 / 60, { a: move(1), b: move(-1) }); } }

  window.shots = {
    gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown',

    // One fighter alone in the arena, his own idle pose
    async fighter({ ch, skin }) {
      const out = {}, solo = (st, t, more) => ({ ph: 'fight', pt: 0, rd: 1, msg: '', sub: '', tm: 90, sk: 0, zm: 0, sl: 0, fz: 0, cin: null, pr: [], fx: [],
        p: [{ id: 'a', n: '', c: '#fff', ch, sk: skin, x: 0, y: 0, f: 1, hp: 100, st, mv: null, t, ex: false, s: 0, cb: 0, fl: 0, m: 0, fr: 0, hh: false, hd: 0, tw: 0, z: 0, j: 0, pn: 0, ...more },
          { id: 'b', n: '', c: '#fff', ch: ch === 'frost' ? 'ember' : 'frost', sk: 0, x: 4.4, y: 0, f: -1, hp: 100, st: 'idle', mv: null, t: 0, ex: false, s: 0, cb: 0, fl: 0, m: 0, fr: 0, hh: false, hd: 1, tw: 0, z: 0, j: 0, pn: 0 }] });
      showHud(false);
      const look = (at, ang, r, h, fov) => { cam.position.set(at[0] + Math.sin(ang) * r, h, at[2] - Math.cos(ang) * r); cam.setTarget(new B.Vector3(...at)); cam.fov = fov || 0.55; redraw(); };
      const node = (n) => scene.transformNodes.concat(scene.bones || []).filter((x) => x.name === n && x.isEnabled(true)).map((x) => x.getAbsolutePosition())[0];
      for (let i = 0; i < 40; i++) draw(solo('idle', i));
      await inked();
      const angles = sheet(4, 480, 720), grey = sheet(4, 320, 480);
      for (let i = 0; i < 8; i++) {
        const a = PI / 2 + i * PI / 4;
        look([0, 0.95, 0], a, 3.9, 1.25); angles.add(['front', 'front right', 'right', 'back right', 'back', 'back left', 'left', 'front left'][i], [400, 0, 480, 720]);
        black(() => { look([0, 0.95, 0], a, 3.9, 1.25); grey.add('', [400, 0, 480, 720]); });
      }
      out.angles = angles.url(); out.black = grey.url();
      const close = sheet(3, 853, 480), at = (n, d) => { const p = node(n) || { x: 0, y: 1.6, z: 0 }; return [p.x + (d?.[0] || 0), p.y + (d?.[1] || 0), p.z + (d?.[2] || 0)]; };
      const near = (label, p, ang, r, up = 0.05, fov = 0.42) => { look(p, ang, r, p[1] + up, fov); close.add(label); };
      near('face, front', at('head', [0, 0.1, 0]), PI / 2, 1.0);
      near('face, 3/4', at('head', [0, 0.1, 0]), PI / 4, 1.0);
      near('face, side', at('head', [0, 0.1, 0]), 0, 1.0);
      near('front hand', at('hand_l'), PI / 3, 0.75, 0.15);
      near('rear hand', at('hand_r'), -PI / 5, 0.75, 0.1);
      near('back and weapon', at('spine_03'), -PI / 2.6, 1.6, 0.25);
      near('chest', at('spine_03'), PI / 3, 1.3, 0.1);
      near('feet', at('ball_l', [-0.25, 0.08, 0]), PI / 5, 1.5, 0.35);
      near('hips', at('pelvis'), PI / 4, 1.3, 0.05);
      near('back of the head', at('head', [0, 0.05, 0]), -PI / 2.4, 1.1);
      near('knees', at('calf_l', [-0.15, 0.05, 0]), PI / 3, 1.5, 0.1);
      near('calves', at('calf_r', [0.1, -0.05, 0]), -PI / 2.6, 1.5, 0.1);
      out.close = close.url();
      // The closest camera of his own finisher
      const S = scenes$.SCENES[ch], shots = sheet(3, 853, 480), [p0, p1] = solo('atk', 0).p;
      const list = S.shots.flatMap((q, i) => { const end = S.shots[i + 1]?.t ?? S.len; return [q.t + (end - q.t) * 0.35, q.t + (end - q.t) * 0.85].map(Math.round); });
      for (let t = 0; t <= S.len; t++) {
        const place = (k) => { const [x, y, z] = scenes$.placeAt(S.move[k], t); return { x, y, z, hd: scenes$.within(S.hide[k], t) ? 1 : 0 }; };
        draw({ ...solo('atk', 0), cin: { a: 0, t, len: S.len, k: ch, x: 0, f: 1 }, p: [{ ...p0, mv: 'ult', st: 'atk', t: 20, ...place('att'), f: scenes$.within(S.turn, t) ? -1 : 1 }, { ...p1, st: 'cin', t, ...place('def'), hd: place('def').hd }] });
        if (list.includes(t)) shots.add('finisher ' + t);
      }
      out.finisher = shots.url();
      return out;
    },

    // Any clip by name, through a made-up scene
    clip({ ch, id, every }) {
      const S = scenes$.SCENES[ch], own = { ...S, att: [[0, 9999, id, 0, 'loop', 0]], def: null, hits: [], hide: {}, turn: [], ice: null, move: { att: [[0, 0, 0, 0]], def: [[0, 3, 0, 0]] } };
      scenes$.SCENES.review = own;
      const body = (o) => ({ id: 'a', n: '', c: '#fff', ch, sk: 0, x: 0, y: 0, f: 1, hp: 100, st: 'cin', mv: null, t: 1, ex: false, s: 0, cb: 0, fl: 0, m: 0, fr: 0, hh: false, hd: 0, tw: 0, z: 0, j: 0, pn: 0, ...o });
      const strip = sheet(8, 240, 300);
      showHud(false);
      const len = 240;
      let last = -1;
      for (let t = 0; t < len; t++) {
        draw({ ph: 'fight', pt: 0, rd: 1, msg: '', sub: '', tm: 90, sk: 0, zm: 0, sl: 0, fz: 0, pr: [], fx: [], cin: { a: 0, t, len, k: 'review', x: 0, f: 1 }, p: [body(), body({ id: 'b', ch: 'frost', x: 4, hd: 1 })] });
        const f = scenes$.clipAt(own.att, t, () => 1e9).f;
        if (t > 4 && f < last) break;
        last = f;
        if (t % every) continue;
        cam.position.set(0, 1.15, -4.2); cam.setTarget(new B.Vector3(0, 0.95, 0)); cam.fov = 0.55; redraw();
        strip.add(String(t), [352, 0, 576, 720]);
      }
      return strip.url();
    },

    // Many clips on one sheet, one row each: evenly spread frames, and always the moment of contact
    async moves({ ch, ids, cells }) {
      const S = scenes$.SCENES[ch], strip = sheet(cells, 230, 250), bank = await (await fetch(`/games/duel/assets/moves/${ch}.json`)).json();
      const body = (o) => ({ id: 'a', n: '', c: '#fff', ch, sk: 0, x: 0, y: 0, f: 1, hp: 100, st: 'cin', mv: null, t: 1, ex: false, s: 0, cb: 0, fl: 0, m: 0, fr: 0, hh: false, hd: 0, tw: 0, z: 0, j: 0, pn: 0, ...o });
      showHud(false);
      for (const id of ids) {
        const c = bank.clips[id], e = c.ev, on = e.hit_on, list = on ? [0, on * 0.45, on * 0.75, on, e.hit_off] : [0];
        for (let n = cells - list.length, i = 1, from = list[list.length - 1]; i <= n; i++) list.push(from + (c.len - from) * i / (n + 1));
        for (const at of list.map(Math.round)) {
          scenes$.SCENES.review = { ...S, att: [[0, 9999, id, at, at + 0.001, 0]], def: null, hits: [], hide: {}, turn: [], ice: null, move: { att: [[0, 0, 0, 0]], def: [[0, 3, 0, 0]] } };
          for (let k = 0; k < 9; k++) draw({ ph: 'fight', pt: 0, rd: 1, msg: '', sub: '', tm: 90, sk: 0, zm: 0, sl: 0, fz: 0, pr: [], fx: [], cin: { a: 0, t: k, len: 240, k: 'review', x: 0, f: 1 }, p: [body(), body({ id: 'b', ch: 'frost', x: 4, hd: 1 })] });
          cam.position.set(0.25, 1.15, -4.3); cam.setTarget(new B.Vector3(0.25, 0.92, 0)); cam.fov = 0.55; redraw();
          strip.add((at === list[0] ? id + ' ' : '') + at + (at === on ? ' HIT' : ''), [310, 10, 644, 700]);
        }
      }
      return strip.url();
    },

    async grab({ ch, foe, every, at, index = 0, wall = 0, silhouette, frames }) {
      window.__seed();
      const sim = index ? fight(foe, ch) : fight(ch, foe), me = index ? 'b' : 'a';
      if (wall) for (let i = 0; i < 260; i++) sim.step(1 / 60, { a: move(wall), b: move(wall) });
      approach(sim, 0.86);
      showHud(false);
      for (let i = 0; i < 40; i++) { sim.step(1 / 60, {}); draw(sim.snapshot()); }
      const strip = at ? sheet(3, 853, 480) : sheet(6, 426, 240), dark = sheet(8, 320, 180), film = [];
      if (silhouette) await inked();
      let input = { [me]: { x: 0, y: 0, b: BTN.TH } }, shown = -1, after = 0;
      for (let i = 0; i < 420 && after < 50; i++) {
        sim.step(1 / 60, input); if (i > 1) input = {};
        const s = sim.snapshot(), p = s.p[index];
        draw(s);
        if (frames) film.push(canvas.toDataURL('image/jpeg', 0.86));
        if (p.st === 'throwing') { if ((at ? at.includes(p.t) : p.t % every === 0) && p.t !== shown) { shown = p.t; strip.add(String(p.t)); if (silhouette) black(() => dark.add(String(p.t))); } } else if (shown >= 0) { if (at) break; if (after === 0 || after === 20 || after === 45) strip.add('after ' + after); after++; }
      }
      return { sheet: strip.url(), black: silhouette ? dark.url() : null, frames: film };
    },

    play({ ch, foe, script, every, at }) {
      window.__seed();
      const sim = fight(ch, foe), strip = at ? sheet(2, 1100, 620) : sheet(6, 426, 240);
      approach(sim, 1.1); showHud(false);
      let n = 0;
      for (const part of script.trim().split(/\s+/)) {
        const [len, all] = part.split(':'), [k, r] = [0, 1].map((n) => ((all || '').split('/')[n] || '').split('+').filter(Boolean));
        const pad = (k, f) => ({ x: k.includes('F') ? f : k.includes('B') ? -f : 0, y: k.includes('U') ? -1 : k.includes('D') ? 1 : 0, b: k.reduce((s, q) => s | (BTN[q] || 0), 0) });
        for (let i = 0; i < +len; i++) { sim.step(1 / 60, { a: pad(k, 1), b: pad(r, -1) }); const s = sim.snapshot(); draw(s); n++; if (at ? at.includes(n) : (n - 1) % every === 0) strip.add(n + ' ' + (s.p[0].mv || s.p[0].st)); }
      }
      return { sheet: strip.url() };
    },
  };
}
