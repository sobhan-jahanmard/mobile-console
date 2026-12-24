// Every picture of the app's icon from one drawing, web/shared/brand.svg (the C of the wordmark), on a dark background:
//   node scripts/app-icons.mjs
// iOS: Assets.xcassets (one 1024 px picture, no transparency). Guests' home screens: touch-icon.png and icon-512.png.
// Android draws the same shapes itself: res/drawable/ic_mark.xml. tests/native-parity.test.mjs compares the two.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mark = fs.readFileSync(path.join(root, 'web/shared/brand.svg'), 'utf8');
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' });
for (const [file, size, scale] of [
  ['ios/Assets.xcassets/AppIcon.appiconset/icon-1024.png', 1024, 0.78],
  ['web/shared/touch-icon.png', 180, 0.78],
  ['web/shared/icon-512.png', 512, 0.66],          // Android may cut it to a circle ("maskable")
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0;height:100vh;display:grid;place-items:center;
    background:radial-gradient(circle at 50% 42%,#0b3a66,#041a35 52%,#020b1c)}svg{width:${scale * 100}vw;transform:translateX(-.2%)}</style>${mark}`);
  await page.screenshot({ path: path.join(root, file) });
  await page.close();
  console.log(file);
}
await browser.close();
