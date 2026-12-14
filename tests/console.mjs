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

async function open(path, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  page.on('pageerror', error => errors.push(String(error)));
  page.setDefaultTimeout(15000);
  await page.goto(new URL(path, base).href);
  if (path !== '/tv') await page.waitForSelector('#number:not(:empty)');
  return page;
}

try {
  if (!remote) {
    server = spawn(process.execPath, ['server/dev-host.mjs'], {
      env: { ...process.env, PORT: port, HOST_IP: '127.0.0.1' }, stdio: ['ignore','pipe','inherit'],
    });
    await once(server.stdout, 'data');
  }
  browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  const host = remote ? null : await open('/host', 800, 360);
  const tv = await open('/tv', 1280, 720);
  const a = host || await open('/', 800, 360);
  const b = await open('/', 844, 390);
  const menu = screen => tv.waitForSelector('#menu.on[data-screen="' + screen + '"]');
  const tap = (page, key) => page.tap('[data-key="' + key + '"]');
  const selected = index => tv.waitForSelector('.choices div.selected:nth-child(' + index + ')');
  await menu('catalog');
  await tv.waitForSelector('#qr svg');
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
  console.log('Passed: join, shared navigation, side and fighter picks, ready, live video, pause, reconnect, resume, exit.');
} finally {
  await browser?.close();
  server?.kill();
}
