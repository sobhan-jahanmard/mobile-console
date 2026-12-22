// The menu's pictures of football, drawn by the game's own models: every team in both kits, a face, the stadium.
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
    const { createSquads } = await import('/games/football/body.js'), { createStadium } = await import('/games/football/stadium.js');
    const { KITS, NUMBERS } = await import('/games/football/teams.js'), { preload } = await import('/games/football/view.js');
    await preload();
    const B = window.BABYLON, V = (x, y, z) => new B.Vector3(x, y, z), out = {};
    function stage(w, h, clear) {
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const engine = new B.Engine(canvas, true, { preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: false }), scene = new B.Scene(engine);
      scene.clearColor = clear;
      const cam = new B.FreeCamera('cam', V(0, 1, -5), scene), sky = new B.HemisphericLight('sky', V(0, 1, -0.4), scene), key = new B.DirectionalLight('key', V(0.55, -0.8, 0.7), scene), back = new B.DirectionalLight('back', V(-0.5, -0.4, -0.8), scene);
      sky.intensity = 0.75; sky.groundColor = new B.Color3(0.3, 0.34, 0.42); key.intensity = 1.35; back.intensity = 1.5; back.diffuse = new B.Color3(0.7, 0.85, 1);
      const ipc = scene.imageProcessingConfiguration;
      ipc.toneMappingEnabled = true; ipc.toneMappingType = 1; ipc.exposure = 1.45; ipc.contrast = 1.12;
      return { canvas, engine, scene, cam };
    }
    const shoot = async (st, name, quality) => {
      for (let i = 0; i < 60 && !st.scene.isReady(); i++) await new Promise(r => setTimeout(r, 50));
      st.scene.render(); st.scene.render();
      out[name] = st.canvas.toDataURL('image/webp', quality);
    };
    // One player in the light, everybody else far behind the camera. He wears 8: the menu mirrors the picture on the right
    const MAN = NUMBERS.indexOf(8);
    for (const ch of Object.keys(KITS)) for (const sk of [0, 1]) {
      const faces = sk ? [['2', 760, 912]] : [['', 760, 912], ['-face', 320, 307]];
      for (const [suffix, w, h] of faces) {
        const st = stage(w, h, new B.Color4(0, 0, 0, 0)), men = createSquads(B, st.scene), face = suffix === '-face';
        const a = Array.from({ length: 22 }, (_, i) => i === MAN ? [0, 0, -1.02, face ? 'run' : 'kick', face ? 0 : 6, face ? '' : 'shot', 0, 0, 0] : [0, -90, 0, 'run', 0, '', 0, 0, 0]);
        for (let i = 0; i < 30; i++) men.update({ p: [{ ch, sk }, { ch, sk }], a, b: [0, 0.1, 0, 0, -1], sc: -1 }, 1 / 60);
        st.cam.fov = 0.4;
        if (face) { st.cam.position = V(0, 1.62, -1.75); st.cam.setTarget(V(0, 1.6, 0)); }
        else { st.cam.position = V(0, 1.15, -4.9); st.cam.setTarget(V(0, 0.93, 0)); }
        await shoot(st, ch + suffix, 0.86);
        st.scene.dispose(); st.engine.dispose();
      }
    }
    const st = stage(1024, 300, new B.Color4(0.03, 0.05, 0.1, 1));
    createStadium(B, st.scene);
    st.cam.fov = 0.42; st.cam.position = V(-9, 5.2, -20); st.cam.setTarget(V(3, 3.6, 8));
    await shoot(st, 'park', 0.84);
    return out;
  });
  fs.mkdirSync(OUT, { recursive: true });
  let total = 0;
  for (const [name, url] of Object.entries(pictures)) { const data = Buffer.from(url.split(',')[1], 'base64'); total += data.length; fs.writeFileSync(path.join(OUT, name + '.webp'), data); }
  console.log(Object.keys(pictures).length, 'pictures,', Math.round(total / 1024), 'KB');
} finally { await browser.close(); server.kill(); }
