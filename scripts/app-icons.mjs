// Every picture of the app's icon from one, web/shared/orbit.webp (the phone with the gamepad and the blue ring), on a dark background:
//   node scripts/app-icons.mjs
// iOS: Assets.xcassets (one 1024 px picture, no transparency). Guests' home screens: touch-icon.png and icon-512.png.
// Android: ic_mark.png without the background (res/drawable/ic_back.xml has the same one), and ic_mono.png, its light parts alone, for
// the launchers that colour the icons themselves. tests/native-parity.test.mjs checks them.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mark = 'data:image/webp;base64,' + fs.readFileSync(path.join(root, 'web/shared/orbit.webp')).toString('base64');
const android = 'android/app/src/main/res/drawable-xxxhdpi/';
fs.mkdirSync(path.join(root, android), { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' });
// scale: how much of the width the mark takes. Launchers cut an Android icon to the middle two thirds, often a circle
for (const [file, size, scale, kind] of [
  ['ios/Assets.xcassets/AppIcon.appiconset/icon-1024.png', 1024, 0.88],
  ['web/shared/touch-icon.png', 180, 0.88],
  ['web/shared/icon-512.png', 512, 0.78],          // Android may cut it to a circle ("maskable")
  [android + 'ic_mark.png', 432, 0.62, 'clear'],
  [android + 'ic_mono.png', 432, 0.62, 'mono'],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0;height:100vh;display:grid;place-items:center;
    ${kind ? '' : 'background:radial-gradient(circle at 50% 42%,#0b3a66,#041a35 52%,#020b1c)'}}img,canvas{width:${scale * 100}vw}</style><img src="${mark}">`);
  await page.evaluate(async mono => {
    const img = document.querySelector('img');
    await img.decode();
    if (!mono) return;
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const light = Math.max(p[i], p[i + 1], p[i + 2]);
      p[i + 3] *= Math.min(1, Math.max(0, (light - 110) / 90));
      p[i] = p[i + 1] = p[i + 2] = 255;
    }
    g.putImageData(d, 0, 0);
    img.replaceWith(c);
  }, kind === 'mono');
  await page.screenshot({ path: path.join(root, file), omitBackground: !!kind });
  await page.close();
  console.log(file);
}
await browser.close();
