// Run against a separate local dev host by default. MC_URL points at an idle Android room.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright-core';

const remote = process.env.MC_URL;
const port = process.env.MC_TEST_PORT || '18570';
const base = remote || 'http://127.0.0.1:' + port;
const errors = [];
let server, browser;

async function open(path, width, height, init) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  page.on('pageerror', error => errors.push(String(error)));
  page.setDefaultTimeout(15000);
  if (init) await page.addInitScript(init);
  await page.goto(new URL(path, base).href);
  if (path !== '/tv') await page.waitForSelector('#number:not(:empty)');
  return page;
}

try {
  if (!remote) {
    server = spawn(process.execPath, ['scripts/dev-host.mjs'], {
      env: { ...process.env, PORT: port, HOST_IP: '127.0.0.1' }, stdio: ['ignore','pipe','inherit'],
    });
    await once(server.stdout, 'data');
  }
  browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  const host = remote ? null : await open('/host', 800, 360);
  // A TV browser that allows no sound until someone presses a key on this page (Playwright's own calls count as
  // a user gesture, so the real policy cannot be tested from here).
  const tv = await open('/tv', 1280, 720, () => {
    const play = HTMLMediaElement.prototype.play;
    let allowed = false;
    window.addEventListener('keydown', () => { allowed = true; }, true);
    window.__forbid = () => { allowed = false; document.querySelector('audio').pause(); };
    HTMLMediaElement.prototype.play = function () {
      return allowed || this.muted ? play.call(this) : Promise.reject(new DOMException('no gesture', 'NotAllowedError'));
    };
  });
  const a = host || await open('/', 800, 360);
  const b = await open('/', 844, 390);
  const menu = screen => tv.waitForSelector('#menu.on[data-screen="' + screen + '"]');
  const tap = (page, key) => page.tap('[data-key="' + key + '"]');
  const selected = index => tv.waitForSelector('.choices div.selected:nth-child(' + index + ')');
  await menu('catalog');
  await tv.waitForSelector('#qr svg');
  // No sound, no play: the TV asks, and the phones have no buttons until it is allowed.
  const soundOn = async () => {
    await tv.waitForSelector('#soundGate:not([hidden])');
    for (const page of [a, b]) await page.waitForSelector('[data-key=ok]', { state: 'hidden' });
    await tv.keyboard.press('Enter');
    await tv.waitForSelector('#soundGate', { state: 'hidden' });
    for (const page of [a, b]) await page.waitForSelector('[data-key=ok]');
  };
  await soundOn();
  await b.tap('#identity');
  await b.fill('#newName', 'Guest');
  await b.tap('#save');
  await tv.getByText('Guest', { exact: true }).waitFor();
  await tap(b, 'down');
  await selected(2);
  await tap(a, 'ok');
  await menu('guide');
  await tap(b, 'back');
  await menu('catalog');
  await tap(b, 'ok');
  await menu('sides');
  await tap(a, 'right');
  await tap(a, 'ok');
  await tv.waitForSelector('.side:last-child.fixed');
  await tap(b, 'left');
  await tap(b, 'ok');
  await menu('characters');
  await tap(a, 'left');
  await tap(b, 'right');
  await tap(a, 'ok');
  await tap(b, 'ok');
  await menu('ready');
  await tap(b, 'ok');
  await tv.waitForSelector('.side:first-child.fixed');
  assert.equal(await tv.locator('.side.fixed').count(), 1);
  await tap(a, 'ok');
  await tv.waitForSelector('#game.on');
  await tv.waitForFunction(() => document.querySelector('video').videoWidth > 0 && document.querySelector('video').currentTime > 0.3);
  if (host) {
    const players = await host.evaluate(() => window.__mc.sim.snapshot().p);
    assert.deepEqual(players.map(p => p.ch), ['ember', 'frost']);
    assert.equal(players[0].n, 'Guest');
  }
  if (host) {
    // Vibration: the guest's phone ticks on its own buttons, and shakes when the host's game says it was hit.
    const feels = [];
    await b.exposeFunction('felt', p => { feels.push(JSON.stringify(p)); });
    await b.evaluate(() => { navigator.vibrate = p => { window.felt(p); return true; }; });
    // The guest holds the phone upright: the pad is turned, and touches must land on the same buttons.
    const bits = () => host.evaluate(() => { const { S, inputs } = window.__mc; return inputs[S.players[1].key]; });
    const press = async (x, y, want) => {
      await b.mouse.move(x, y); await b.mouse.down(); await b.waitForTimeout(150);
      const got = await bits();
      await b.mouse.up(); await b.waitForTimeout(80);
      assert.equal(got.b, want, `touch at ${x},${y}`);
    };
    for (const [w, h] of [[844, 390], [390, 844]]) {
      await b.setViewportSize({ width: w, height: h });
      await b.waitForTimeout(200);
      const at = (x, y) => w > h ? [x, y] : [w - y, x];      // position on the landscape pad -> on the screen
      const q = await b.evaluate(() => { const r = document.querySelector('.square').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, s: r.width }; });
      const [cx, cy] = w > h ? [q.x, q.y] : [q.y, w - q.x];
      await press(...at(cx - q.s * .35, cy), 1);
      await press(...at(cx, cy - q.s * .35), 2);
      await press(...at(150, 25), 64);                    // L1 = power
      await press(...at(cx, 25), 32);                     // R1 = throw
      await press(...at(cx - q.s * .33, cy + q.s * .33), 5);
      await press(...at(840, 195), 16);
      await b.mouse.move(...at(120, 200)); await b.mouse.down(); await b.mouse.move(...at(125, 200)); await b.waitForTimeout(150);
      assert.equal((await bits()).x, 0, 'a small shake of the thumb moves nothing');
      await b.mouse.move(...at(150, 200)); await b.waitForTimeout(150);
      const stick = await bits();
      await b.mouse.up();
      assert.ok(stick.x > 0.95 && Math.abs(stick.y) < 0.1, 'stick right: ' + JSON.stringify(stick));
    }
    for (const want of [[28], [28, 52, 28], [90], [28, 50, 28, 50, 28], [39]])
      assert.ok(feels.includes(JSON.stringify(want)), 'no button vibration ' + want + ' in ' + feels);
    // The host walks up and punches the guest, who does nothing: one long shake on the guest's phone.
    // The host's own phone only ticks for the button: landing a hit gives the attacker nothing.
    const attacker = [];
    await host.exposeFunction('felt', p => { attacker.push(JSON.stringify(p)); });
    await host.evaluate(() => { navigator.vibrate = p => { window.felt(p); return true; }; });
    feels.length = 0;
    await host.keyboard.down('KeyA');
    await host.waitForTimeout(2500);
    await host.keyboard.up('KeyA');
    for (let i = 0; i < 8 && !feels.length; i++) { await host.keyboard.press('KeyU', { delay: 60 }); await host.waitForTimeout(500); }
    assert.ok(feels.length && JSON.parse(feels[0]).length === 1 && JSON.parse(feels[0])[0] >= 100, 'hit vibration: ' + feels);
    assert.ok(attacker.length && attacker.every(p => p === '[28]'), 'the attacker felt more than the button: ' + attacker);
  }
  await tv.waitForFunction(() => { const el = document.querySelector('audio'); return el.srcObject && !el.paused && el.currentTime > 0; });
  await tv.evaluate(() => window.__forbid());      // sound lost in the middle of a match
  await menu('paused');
  await soundOn();
  await tap(a, 'ok');
  await tv.waitForSelector('#game.on');
  await tap(b, 'pause');
  await menu('paused');
  if (host) {
    const snapshot = () => host.evaluate(() => window.__mc.sim.snapshot());
    const before = await snapshot();
    await host.waitForTimeout(250);
    assert.deepEqual(await snapshot(), before);
  }
  await tap(a, 'ok');
  await tv.waitForSelector('#game.on');
  await b.reload();
  await menu('paused');
  await b.waitForSelector('#number:not(:empty)');
  await tap(b, 'ok');
  await tv.waitForSelector('#game.on');
  await tap(a, 'pause');
  await menu('paused');
  await tap(a, 'down');
  await selected(2);
  await tap(b, 'ok');
  await menu('catalog');
  assert.deepEqual(errors, []);
  console.log('Passed: sound permission, join, shared navigation, side and fighter picks, ready, live video, pause, reconnect, resume, exit.');
} finally {
  await browser?.close();
  server?.kill();
}
