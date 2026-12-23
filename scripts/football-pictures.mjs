// The menu's pictures of football, drawn by the game's own models: the team in both kits, a face, the stadium.
// Run it after changing a kit, the body or the stadium:   node scripts/football-pictures.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'games/football/assets/images');
const port = process.env.MC_SHOT_PORT || '18690';
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/dev-host.mjs')], { env: { ...process.env, PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });
await once(server.stdout, 'data');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH, channel: process.env.CHROMIUM_PATH ? undefined : 'chrome',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('page:', e.message));
  await page.route('**/pictures', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><body>' }));
  await page.goto(`http://localhost:${port}/pictures`);
  const pictures = await page.evaluate(async () => {
    const { preload } = await import('/games/football/view.js'), { createPlayers } = await import('/games/football/players.js'), { createMan, move } = await import('/games/football/moves.js');
    const { createStadium } = await import('/games/football/stadium.js'), { squad, TEAMS } = await import('/games/football/teams.js');
    await preload();
    const B = window.BABYLON, V = (x, y, z) => new B.Vector3(x, y, z), out = {};
    function stage(w, h, clear) {
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const engine = new B.Engine(canvas, true, { preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: false }), scene = new B.Scene(engine);
      scene.clearColor = clear;
      const cam = new B.FreeCamera('cam', V(0, 1, -5), scene);
      cam.minZ = 0.1;
      return { canvas, engine, scene, cam };
    }
    const shoot = async (st, name, quality) => {
      for (let i = 0; i < 60 && !st.scene.isReady(); i++) await new Promise(r => setTimeout(r, 50));
      st.scene.render(); st.scene.render();
      out[name] = st.canvas.toDataURL('image/webp', quality);
    };
    // One player with his hands on his hips. The menu mirrors the picture on the right, so he shows as little of his number as possible
    for (const ch of TEAMS) for (const sk of [0, 1]) for (const [suffix, w, h] of sk ? [['2', 760, 912]] : [['', 760, 912], ['-face', 320, 307]]) {
      const st = stage(w, h, new B.Color4(0, 0, 0, 0)), pl = createPlayers(B, st.scene, { lang: 'en' }), face = suffix === '-face', who = squad(ch).players.findIndex(p => p.n === (sk ? 7 : 10));
      pl.quality = 3; pl.dress([{ ch, sk }, { ch, sk }]);
      const spots = Array.from({ length: 26 }, (_, i) => [0, 0, 0, i === who ? 0 : 1]), man = createMan(2), c = { ball: [0, 1.6, -30], tall: pl.men[who].tall, ready: 0, joy: 0, time: 0, sign: 'pose' };
      const eye = face ? V(-0.25, 1.68, -1.7) : V(0, 1.15, -4.9); st.cam.fov = 0.4; st.cam.position = eye; st.cam.setTarget(face ? V(0, 1.66, 0) : V(0, 0.93, 0));
      for (let i = 0; i < 60; i++) { c.time = i / 60; move(man, [0, 0, -Math.PI / 2 - 0.35, 0, i, 0, 0], c, 1 / 60, pl.data, who * pl.WIDTH * 4); }
      for (let i = 0; i < 80 && !(i > 10 && pl.ready() && st.scene.isReady()); i++) { pl.draw({ eye, tall: 9000, count: 22, spots, focus: V(0, 0, 0), wide: 30 }); st.scene.render(); await new Promise(r => setTimeout(r, 30)); }
      await shoot(st, ch + suffix, 0.88);
      st.scene.dispose(); st.engine.dispose();
    }
    const st = stage(1024, 300, new B.Color4(0.03, 0.05, 0.1, 1));
    createStadium(B, st.scene);
    st.cam.fov = 0.5; st.cam.position = V(-22, 7, -26); st.cam.setTarget(V(22, 5.5, 20));
    for (const m of st.scene.materials) if (m.setVector3) { m.setVector3('eye', st.cam.position); m.setFloat('time', 1); }
    await shoot(st, 'park', 0.84);
    return out;
  });
  fs.mkdirSync(OUT, { recursive: true });
  let total = 0;
  for (const [name, url] of Object.entries(pictures)) { const data = Buffer.from(url.split(',')[1], 'base64'); total += data.length; fs.writeFileSync(path.join(OUT, name + '.webp'), data); }
  console.log(Object.keys(pictures).length, 'pictures,', Math.round(total / 1024), 'KB');
} finally { await browser.close(); server.kill(); }
