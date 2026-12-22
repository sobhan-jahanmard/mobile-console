// The football pad under real fingers, in Chrome (npm run test:pad): several touches at once, every button at its place on
// every kind of screen, and nothing left hanging when the page loses the finger.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright-core';

const port = process.env.PORT || '18781';
const server = spawn(process.execPath, ['scripts/dev-host.mjs'], { env: { ...process.env, PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });
await once(server.stdout, 'data');
const browser = await chromium.launch({ channel: 'chrome' });

async function open(w, h, { tv = true } = {}) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/ctrl.js', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.evaluate(async tv => {
    const { createController } = await import('/controllers/index.js');
    document.getElementById('overlay').hidden = true;
    window.got = []; window.played = []; window.seen = 0;
    window.pad = createController({ navigate: key => { window.nav = key; }, input: v => { window.got.push(v); for (const g of v.g) if (g[0] > window.seen) { window.seen = g[0]; window.played.push(g[1] + g[2] + g[4]); } } });
    const me = { number: 1, side: 0, character: 0, color: '#ff5a5a' };
    window.state = { screen: 'game', lang: 'en', tv, number: 1, players: [me], game: { id: 'football', characters: [{ id: 'atash', name: 'آتش', nameEn: 'Atash' }] } };
    window.pad.update(window.state);
  }, tv);
  await page.waitForSelector('.keys .word text');
  await page.waitForTimeout(150);
  const cdp = await page.context().newCDPSession(page), down = new Map();
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down].map(([id, [x, y]]) => ({ x, y, id })) });
  const at = id => page.evaluate(id => {
    const el = document.querySelector(id === 'walk' ? '.walk .ring' : id === 'k' ? '.skill .ring' : id === 'r' ? '.hub .shape' : `.key[data-id="${id}"] .word`), r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }, id);
  return {
    page, errors, at,
    async touch(id, p) { down.set(id, p); await send('touchStart'); },
    async move(id, dx, dy) { const p = down.get(id); down.set(id, [p[0] + dx, p[1] + dy]); await send('touchMove'); },
    // touchEnd names the finger that leaves
    async lift(id) { const [x, y] = down.get(id); down.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x, y, id }] }); },
    wait: ms => page.waitForTimeout(ms),
    last: () => page.evaluate(() => window.got[window.got.length - 1]),
    played: () => page.evaluate(() => window.played.splice(0)),
  };
}

async function fingers() {
  const p = await open(844, 390);
  // Running and shooting at the same time: the stick stays where it is
  await p.touch(1, await p.at('walk')); await p.move(1, 40, 0);
  await p.touch(2, await p.at('s')); await p.wait(320);
  let v = await p.last();
  assert.equal(v.x, 1); assert.equal(v.b & 2, 2, 'the shot is held while running');
  assert.ok(await p.page.evaluate(() => +document.querySelector('.key[data-id=s] .fill').getAttribute('width')) > 5, 'its power bar grows');
  await p.lift(2); await p.wait(60);
  assert.equal((await p.last()).x, 1);
  assert.deepEqual(await p.played(), ['sd1', 'sh1', 'se1']);
  // Sprint is switched on and stays on during a pass
  await p.touch(2, await p.at('r')); await p.wait(60); await p.lift(2); await p.wait(60);
  await p.touch(2, await p.at('p')); await p.wait(60); await p.lift(2); await p.wait(60);
  assert.equal((await p.last()).b & 16, 16);
  assert.deepEqual(await p.played(), ['rd1', 'rt1', 'pd1', 'pt1']);
  // A thumb that slides over the gap to the neighbour still belongs to where it began
  const [px, py] = await p.at('p'), [cx, cy] = await p.at('c');
  await p.touch(2, [px, py]);
  for (let i = 0; i < 8; i++) { await p.move(2, (cx - px) / 8, (cy - py) / 8); await p.wait(40); }
  await p.lift(2); await p.wait(60);
  assert.ok((await p.played()).every(g => g[0] === 'p'), 'only the pass button');
  // A swipe, and a hold with a swipe at its end
  await p.touch(2, await p.at('s')); await p.wait(30); await p.move(2, 0, -14); await p.wait(16); await p.move(2, 0, -14); await p.lift(2);
  await p.wait(260);
  await p.touch(2, await p.at('s')); await p.wait(400); await p.move(2, 0, 14); await p.wait(16); await p.move(2, 0, 14); await p.lift(2);
  await p.wait(60);
  assert.deepEqual(await p.played(), ['sd1', 'su1', 'sd1', 'sh1', 'sn1']);
  // R3 begins where the thumb lands: a flick, then back in the middle
  const [kx, ky] = await p.at('k');
  await p.touch(2, [kx + 12, ky + 6]); await p.move(2, 15, 0); await p.move(2, 15, 0); await p.wait(30); await p.lift(2); await p.wait(60);
  assert.ok((await p.played()).includes('kf1'));
  // The words change with the mode, but not under a finger
  const word = id => p.page.evaluate(id => document.querySelector(`.key[data-id="${id}"] .word`).textContent, id);
  await p.touch(2, await p.at('s')); await p.page.evaluate(() => window.pad.hint({ m: 'd', w: '', z: 0 })); await p.wait(60);
  assert.equal(await word('s'), 'SHOOTFINESSE'); assert.equal(await word('p'), 'PRESS');
  await p.lift(2); await p.wait(60);
  assert.equal(await word('s'), 'STANDTACKLE');
  await p.played();
  // The page goes away while the thumbs are down: everything is cancelled, nothing is kicked
  await p.touch(2, await p.at('p')); await p.wait(60);
  await p.page.evaluate(() => window.dispatchEvent(new Event('blur'))); await p.wait(60);
  v = await p.last();
  assert.deepEqual([v.x, v.y, v.b], [0, 0, 0]);
  assert.deepEqual(await p.played(), ['pd1', 'px1']);
  await p.lift(2); await p.lift(1);
  assert.deepEqual(await p.played(), []);
  // Pause and back: the numbers go on, so the host does not take new gestures for old ones
  const before = await p.page.evaluate(() => { const n = window.seen; window.pad.update({ ...window.state, screen: 'paused' }); return n; });
  await p.wait(200); await p.page.evaluate(() => window.pad.update(window.state)); await p.wait(200);
  await p.touch(2, await p.at('p')); await p.lift(2); await p.wait(60);
  assert.ok(await p.page.evaluate(() => window.seen) > before);
  assert.deepEqual(p.errors, []);
}

// Every button is under its own drawing, and between two of them at least 8 px belong to nobody
async function places([w, h, options]) {
  const p = await open(w, h, options), name = `${w}x${h}`;
  for (const id of ['p', 's', 't', 'c', 'r']) {
    await p.touch(3, await p.at(id)); await p.wait(20); await p.lift(3); await p.wait(20);
    const got = await p.played();
    assert.ok(got.length && got.every(g => g[0] === id), `${name}: ${id} gave ${got}`);
  }
  const around = await p.page.evaluate(async () => {
    const { hit } = await import('/controllers/football/pad.js'), box = document.querySelector('.fpad .keys').getBoundingClientRect(), up = innerHeight > innerWidth;
    const scale = (up ? box.height : box.width) / 152, out = [];
    // Around the middle at several distances: walk along the circle and measure what is nobody's between two names
    for (const r of [45, 60, 72]) {
      let last = null, gap = 0, step = 0.5 / scale / r;
      for (let a = 0; a < Math.PI * 2 + 1; a += step) {
        const id = hit(300 + Math.cos(a) * r, 144 + Math.sin(a) * r, scale);
        if (!id) { gap += 0.5; continue; }
        if (last && id !== last) out.push(gap);
        last = id; gap = 0;
      }
    }
    let run = 0; for (let y = 20; y < 90; y += 0.5 / scale) { const id = hit(300, y, scale); if (!id) run += 0.5; else if (run) { out.push(run); run = 0; } }
    return out;
  });
  assert.ok(around.length > 6 && Math.min(...around) >= 7.4, `${name}: gaps ${around.map(g => g.toFixed(1))}`);
  assert.deepEqual(p.errors, []);
}

try {
  const jobs = [fingers(), ...[[844, 390], [667, 375], [932, 430, { tv: false }], [740, 360, { tv: false }], [1180, 820], [390, 844]].map(places)];
  const failed = (await Promise.allSettled(jobs)).filter(r => r.status === 'rejected');
  for (const f of failed) console.error(f.reason);
  assert.equal(failed.length, 0);
  console.log('PASS: football pad, touches and places');
} finally { await browser.close(); server.kill(); }
