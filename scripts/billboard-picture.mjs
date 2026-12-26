// The picture of Consolak's own ad on the billboard of the arenas: games/duel/assets/billboards/consolak-fa.webp and -en.webp.
// Chrome draws it from this page and the project's own pictures; ffmpeg makes the .webp.
//
//   node scripts/billboard-picture.mjs [folder for a .png of each]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'games/duel/assets/billboards');
const picture = (file) => `data:image/webp;base64,${fs.readFileSync(path.join(ROOT, file)).toString('base64')}`;
const TEXT = {
  fa: { dir: 'rtl', name: 'کنسولک', line: 'بازی‌های چندنفره، با گوشی', play: 'هم‌اکنون بازی کن' },
  en: { dir: 'ltr', name: 'Consolak', line: 'Your phone is the console', play: 'Play now' },
};
// Few and large words: on the TV the billboard is about a quarter of the picture wide
const page$ = ({ dir, name, line, play }) => `<!doctype html><meta charset="utf-8"><style>
  * { box-sizing:border-box; margin:0 } body { width:1280px; height:720px; overflow:hidden; position:relative; color:#fff; font-family:Vazirmatn,"Segoe UI",Tahoma,sans-serif;
    background:radial-gradient(circle at 76% 42%,#1d6fb8 0,#0c3566 34%,#061530 70%,#030a1a 100%) }
  .place { position:absolute; inset:0; background:url(${picture('games/duel/assets/images/persepolis.webp')}) center/cover; mix-blend-mode:luminosity; opacity:.34; filter:contrast(1.2) }
  .shade { position:absolute; inset:0; background:linear-gradient(90deg,#04102af2 0,#04102ad0 38%,#04102a00 70%) }
  .hero { position:absolute; right:-46px; top:-128px; height:1080px; filter:drop-shadow(0 0 34px #22b8ff99) }
  .text { position:absolute; left:56px; top:0; bottom:0; width:700px; display:flex; flex-direction:column; justify-content:center; align-items:center; text-align:center; gap:16px }
  .logo { height:172px } h1 { font-size:${dir === 'rtl' ? 164 : 140}px; line-height:1.08; font-weight:700; text-shadow:0 6px 30px #000a }
  p { font-size:51px; font-weight:600; color:#d4ecff; white-space:nowrap } b { margin-top:20px; padding:16px 54px 22px; border-radius:22px; background:#ffc93c; color:#0a1630; font-size:58px; font-weight:700; display:flex; gap:24px; align-items:center }
  i { border:19px solid transparent; border-inline-start:31px solid #0a1630; border-inline-end:0 }
</style><div class="place"></div><img class="hero" src="${picture('games/duel/assets/images/sohrab.webp')}"><div class="shade"></div>
<div class="text" dir="${dir}"><img class="logo" src="${picture('web/shared/orbit.webp')}"><h1>${name}</h1><p>${line}</p><b><i></i>${play}</b></div>`;

fs.mkdirSync(OUT, { recursive: true });
const keep = process.argv[2], dir = keep ? path.resolve(keep) : fs.mkdtempSync(path.join(os.tmpdir(), 'billboard-'));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, channel: process.env.CHROMIUM_PATH ? undefined : 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  for (const lang in TEXT) {
    const png = path.join(dir, `consolak-${lang}.png`), webp = path.join(OUT, `consolak-${lang}.webp`);
    await page.setContent(page$(TEXT[lang]));
    await page.screenshot({ path: png });
    const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-quality', '86', webp], { stdio: 'inherit' });
    if (made.status) throw new Error('ffmpeg');
    console.log(webp, fs.statSync(webp).size);
  }
} finally { await browser.close(); if (!keep) fs.rmSync(dir, { recursive: true }); }
