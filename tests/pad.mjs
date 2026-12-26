// The pads under real fingers, in Chrome (npm run test:pad). Football: several touches at once, every button at its place on
// every kind of screen, and nothing left hanging when the page loses the finger.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright-core';

const port = process.env.PORT || '18781';
const server = spawn(process.execPath, ['scripts/dev-host.mjs'], { env: { ...process.env, PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });
await once(server.stdout, 'data');
const browser = await chromium.launch({ channel: 'chrome' });

async function open(w, h, { tv = true, inset = [0, 0] } = {}) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/ctrl.js', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.evaluate(async ({ tv, inset }) => {
    for (const i of [0, 1]) document.documentElement.style.setProperty('--side-' + 'ab'[i], inset[i] + 'px');
    const { createController } = await import('/controllers/index.js');
    document.getElementById('overlay').hidden = true;
    window.got = []; window.played = []; window.seen = 0;
    window.pad = createController({ navigate: key => { window.nav = key; }, input: v => { window.got.push(v); for (const g of v.g) if (g[0] > window.seen) { window.seen = g[0]; window.played.push(g[1] + g[2] + g[4]); } } });
    const me = { number: 1, side: 0, character: 0, color: '#ff5a5a' };
    window.state = { screen: 'game', lang: 'en', tv, number: 1, players: [me], game: { id: 'football', columns: true, characters: [{ id: 'anar', name: 'انار', nameEn: 'Anar' }] } };
    window.pad.update(window.state);
  }, { tv, inset });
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

async function fingers(options) {
  const p = await open(844, 390, options);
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

// Without a TV: every control inside its strip, no drawing on the match, not even under a thumb that lands at the edge, and the match takes no touch
async function strips([w, h, inset]) {
  const p = await open(w, h, { tv: false, inset }), name = `${w}x${h} ${inset}`;
  const look = () => p.page.evaluate(() => {
    const px = n => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(n)), W = document.querySelector('.fpad').clientWidth;
    const up = innerHeight > innerWidth, r = s => { const q = document.querySelector(s).getBoundingClientRect(); return up ? [q.top, q.bottom, innerWidth - q.right, innerWidth - q.left] : [q.left, q.right, q.top, q.bottom]; };
    return { a: px('--strip-a'), b: W - px('--strip-b'), W, left: ['.walk .ring', '#pause'].map(r), right: ['.skill .ring', '.key[data-id=s] .shape', '.key[data-id=c] .shape', '.key[data-id=t] .shape', '.key[data-id=p] .shape'].map(r) };
  });
  const inside = v => { for (const [x, X] of v.left) assert.ok(x >= 0 && X <= v.a, `${name}: left ${x}..${X} of ${v.a}`); for (const [x, X] of v.right) assert.ok(x >= v.b && X <= v.W, `${name}: right ${x}..${X} from ${v.b}`); };
  const v = await look(), at = (x, y) => h > w ? [w - y, x] : [x, y], H = Math.min(w, h);
  inside(v);
  for (const [x, X, y, Y] of v.right.slice(1)) assert.ok(Math.min(X - x, Y - y) >= 43.5, `${name}: a button of ${X - x} x ${Y - y}`);
  assert.ok(v.a + v.W - v.b < (inset[0] ? 335 : 320), `${name}: strips ${v.a} + ${v.W - v.b}`);
  // R3 without the ball, a button and a stick: anywhere above the cluster, close to the edges too
  await p.page.evaluate(() => window.pad.hint({ m: 'd', w: '', z: 0 })); await p.wait(60);
  const turn = (x, y) => h > w ? [-y, x] : [x, y], [r3, R3, top, low] = v.right[0], mx = (r3 + R3) / 2, my = (top + low) / 2;
  const spots = [[mx, my], [mx, low], [mx, my - 50], [v.b + 6, my], [v.W - 14, my]];
  for (const [x, y] of spots) {
    await p.touch(2, at(x, y)); await p.wait(420); await p.move(2, ...turn(4, 3)); await p.wait(30); await p.lift(2); await p.wait(30);
    assert.deepEqual((await p.played()).map(g => g.slice(0, 2)), ['kt'], `${name}: a slow press that rolls, at ${x},${y}`);
    await p.wait(200);
    for (let i = 0; i < 8; i++) {
      const X = Math.cos(i * Math.PI / 4) * 13, Y = Math.sin(i * Math.PI / 4) * 13;
      await p.touch(2, at(x, y)); await p.move(2, ...turn(X, Y)); await p.wait(20); await p.lift(2); await p.wait(20);
      const got = (await p.played()).map(g => g.slice(0, 2));
      assert.deepEqual(got, ['kf'], `${name}: a push of 13 px to ${i * 45} degrees at ${x},${y} gave ${got}`);
    }
  }
  // Both thumbs at the inner edge of their strips
  await p.touch(1, at(v.a - 4, H * 0.6)); await p.move(1, ...(h > w ? [0, 40] : [40, 0])); await p.touch(2, at(v.b + 4, 80)); await p.wait(40);
  assert.equal((await p.last()).x, 1, name + ': the stick runs'); inside(await look());
  await p.lift(1); await p.lift(2); await p.played(); await p.wait(40);
  const n = await p.page.evaluate(() => window.got.length);
  await p.touch(1, at((v.a + v.b) / 2, H / 2)); await p.wait(40); await p.lift(1);
  assert.deepEqual([await p.played(), (await p.last()).x], [[], 0]); assert.ok(n > 0);
  assert.deepEqual(p.errors, []);
}

// Kombat: wherever the left thumb lands, ↓ ← and then 4 arrive as they were made, and nothing else is pressed
async function kombat([w, h, tv]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/ctrl.js', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.evaluate(async tv => {
    const { createController } = await import('/controllers/index.js');
    document.getElementById('overlay').hidden = true; window.got = [];
    createController({ navigate() {}, input: v => window.got.push({ ...v }) }).update({ screen: 'game', lang: 'en', tv, number: 1, players: [{ number: 1, side: 0, character: 0, color: '#ff5a5a' }], game: { id: 'duel', characters: [{ id: 'frost', name: 'x', nameEn: 'x' }] } });
  }, tv);
  await page.waitForSelector('.square .keys'); await page.waitForTimeout(200);
  const cdp = await page.context().newCDPSession(page), up = h > w, down = new Map(), name = `Kombat ${w}x${h} ${tv ? 'with' : 'without'} a TV`;
  const spot = (id, [x, y]) => up ? { x: w - y, y: x, id } : { x, y, id };
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down].map(([id, p]) => spot(id, p)) });
  const touch = (id, p) => { down.set(id, p); return send('touchStart'); };
  const move = (id, dx, dy) => { const p = down.get(id); down.set(id, [p[0] + dx, p[1] + dy]); return send('touchMove'); };
  const lift = id => { const p = spot(id, down.get(id)); down.delete(id); return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [p] }); };
  const got = () => page.evaluate(() => window.got.splice(0));
  const box = sel => page.evaluate(([sel, up]) => { const r = document.querySelector(sel).getBoundingClientRect(); return up ? { l: r.top, r: r.bottom, t: innerWidth - r.right, b: innerWidth - r.left } : { l: r.left, r: r.right, t: r.top, b: r.bottom }; }, [sel, up]);
  const q = await box('.square'), p = await box('#pause'), l1 = await box('.l1'), size = q.r - q.l, four = [q.r - size * 0.14, (q.t + q.b) / 2], H = Math.min(w, h);
  const beside = q.l - size * 28 / 344 - 4;             // closer than this it is button 1
  for (let y = 12; y < H - 50; y += 44) for (let x = 45; x <= beside; x += Math.min(44, Math.max(1, beside - x))) {
    if (x > p.l - 24 && x < p.r + 24 && y < p.b + 24) continue;          // pause: Chrome gives it a touch close by too
    const at = `${name}, thumb at ${Math.round(x)},${y}`;
    await touch(1, [x, y]); for (const [dx, dy] of [[0, 20], [0, 20], [-15, 0], [-20, -15], [-20, -20]]) await move(1, dx, dy);
    await touch(2, four); await lift(2); await lift(1);
    const all = await got(), on = all.findIndex(v => v.b);
    assert.ok(all.slice(0, on).some(v => v.y > 0.55 && Math.abs(v.x) < 0.42), at + ': down');
    assert.ok(all[on].x < -0.42, at + ': back');
    assert.deepEqual([...new Set(all.map(v => v.b))], [0, 8], at + ': only 4');
    if (x === beside) break;
  }
  // L1 is still a button: a short tap, a long press, and at once while the stick or R2 is held
  const power = [(l1.l + l1.r) / 2, (l1.t + l1.b) / 2], bits = async () => [...new Set((await got()).map(v => v.b))];
  await touch(1, power); await lift(1); assert.deepEqual(await bits(), [64, 0], name + ': a tap on L1');
  await touch(1, power); await page.waitForTimeout(120); assert.deepEqual(await bits(), [64], name + ': L1 held'); await lift(1); await got();
  await touch(1, [60, H - 80]); await touch(2, power); assert.ok((await bits()).includes(64), name + ': L1 beside the stick'); await lift(2); await lift(1); await got();
  await touch(1, [(q.l + q.r) / 2, (q.t + q.b) / 2]); await touch(2, power); assert.ok((await bits()).includes(80), name + ': R2 + L1'); await lift(2); await lift(1); await got();
  // 1 with a thumb that lands a little beside it
  await touch(1, [q.l - 8, (q.t + q.b) / 2]); assert.deepEqual(await bits(), [1], name + ': beside 1'); await lift(1);
  assert.equal((await got()).at(-1).b, 0);
  assert.deepEqual(errors, []);
}

try {
  const jobs = [...[[844, 390, true], [844, 390, false], [667, 375, true], [740, 360, false], [932, 430, true], [390, 844, true], [390, 844, false]].map(kombat), fingers(), fingers({ tv: false }), ...[[844, 390, [0, 0]], [844, 390, [47, 47]], [852, 393, [59, 59]], [932, 430, [59, 59]], [667, 375, [0, 0]], [915, 412, [30, 0]], [915, 412, [0, 30]], [1024, 768, [0, 0]], [390, 844, [47, 34]]].map(strips), ...[[844, 390], [667, 375], [932, 430, { tv: false }], [740, 360, { tv: false }], [1180, 820], [390, 844]].map(places)];
  const failed = (await Promise.allSettled(jobs)).filter(r => r.status === 'rejected');
  for (const f of failed) console.error(f.reason);
  assert.equal(failed.length, 0);
  console.log('PASS: football and Kombat pads, touches and places');
} finally { await browser.close(); server.kill(); }
