// Updates the whole way, with real pages: a console (scripts/dev-host.mjs, which keeps updates like the two apps do), a TV and
// a guest, and a small server in the place of GitHub. What the apps themselves do is in ContentStore.java and .swift.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { commitTime, contentOf, versionsOf, workingFiles } from '../scripts/content.mjs';

const PORT = 18580, FEED = 18590, base = 'http://127.0.0.1:' + PORT;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'consolak-updates-'));
const app = new Map(workingFiles());
const first = contentOf(app, { time: 0 });
let feed = null, published = app, broken = 0, serverUp = true, lists = 0, asked = [], time = commitTime();

/** changes: { path as it is served: new content }. They add up, like commits do */
function publish(changes, more = {}) {
  published = new Map([...published, ...Object.entries(changes).map(([file, text]) => [file, Buffer.from(text)])]);
  const next = contentOf(published, { time: ++time, from: `http://127.0.0.1:${FEED}/files/`, app: '9.9.0' });
  feed = { ...next, versions: versionsOf(next.parts, feed || { ...first, app: '9.9.0' }, '9.9.0', true), ...more };
  return feed;
}
const github = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url), headers = { 'access-control-allow-origin': '*' };
  // The server (server/src/main.rs) and the copy of the list on GitHub
  if (url.startsWith('/api/') && !serverUp) { res.writeHead(503, headers); res.end(); return; }
  if (url === '/api/version' && feed) { const { files, from, games, ...head } = feed; res.writeHead(200, headers); res.end(JSON.stringify({ ...head, list: '/api/content' })); return; }
  if (url === '/api/content') lists++;
  if (url === '/content.json' || url.startsWith('/api/')) { res.writeHead(feed ? 200 : 404, headers); res.end(feed ? JSON.stringify(feed) : ''); return; }
  const file = url.replace(/^\/files\/(web\/)?/, '');
  if (url.startsWith('/files/')) asked.push(file);                               // a program on the PC may look what is on this port
  if (broken > 0 && /big/.test(file)) { broken--; res.writeHead(503); res.end(); return; }
  if (!published.has(file)) { res.writeHead(404); res.end(); return; }
  res.end(published.get(file));
}).listen(FEED);

let host, browser;
async function start() {
  host = spawn(process.execPath, ['scripts/dev-host.mjs'], { env: { ...process.env, PORT, HOST_IP: '127.0.0.1', FEED: `http://127.0.0.1:${FEED}/api/version,http://127.0.0.1:${FEED}/content.json`, CONTENT_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
  await once(host.stdout, 'data');
  for (let i = 0; i < 100; i++) { try { await fetch(base + '/api/info'); return; } catch { await new Promise(r => setTimeout(r, 50)); } }
  throw Error('the console did not start');
}
async function stop() { const gone = once(host, 'exit'); host.kill(); await gone; }
const json = async url => (await fetch(base + url)).json();
const text = async url => (await fetch(base + url)).text();
const tap = (page, key) => page.tap(`#nav [data-key="${key}"]`);
const screen = (page, name) => page.waitForSelector('#view .' + name);
const state = (page, fn) => page.evaluate(fn);
async function console_(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.addInitScript(() => localStorage.setItem('mc.lang', 'en'));
  await page.goto(base + '/host');
  return page;
}
async function started(page) {
  await page.waitForFunction(() => window.__mc?.S.games.length && __mc.S.screen !== 'boot');
}
/** As if the last check was more than a minute ago: the next OK on a game asks again before it does anything */
const later = page => state(page, async () => (await import('/host/updates.js')).checkAgain());
/** There is no way around an update of Consolak: no second button, and Back is gone and does nothing */
async function stuck(page) {
  assert.equal(await page.locator('#view .choices [data-tap]').count(), 1);
  assert.equal(await page.locator('#nav [data-key="back"]').isVisible(), false);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  assert.equal(await state(page, () => __mc.S.screen), 'transfer');
}
/** From the page with the picture settings, which looks at the phone first */
async function multiplayer(page) {
  await page.waitForFunction(() => __mc.S.video && !__mc.S.video.checking);
  await tap(page, 'ok'); await screen(page, 'hub'); await tap(page, 'ok'); await screen(page, 'multi');
}
const known = (page, batch) => page.waitForFunction(b => window.__mc.S.update?.batch === b, batch);

try {
  await start();
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, channel: process.env.CHROMIUM_PATH ? undefined : 'chrome' });
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true });

  // ---- Kombat changed: rules, and a new big file as a new arena would be
  const sim = app.get('games/duel/sim.js').toString();
  const kombat = publish({ 'games/duel/sim.js': sim + '\n// new rules\n', 'games/duel/assets/big.glb': 'x'.repeat(4e6) });
  let page = await console_(context);
  const tv = await context.newPage(), guest = await context.newPage();
  await tv.goto(base + '/tv'); await guest.goto(base + '/');
  await tv.evaluate(() => { window.__old = true; }); await guest.evaluate(() => { window.__old = true; });
  await started(page);
  await known(page, kombat.batch);
  await page.waitForTimeout(300); await screen(page, 'catalog');                 // the first page says nothing about Kombat
  await page.tap('#view [data-tap="game1"]'); await tap(page, 'ok'); await screen(page, 'video');      // football opens
  await tap(page, 'back'); await screen(page, 'catalog');
  await page.tap('#view [data-tap="game0"]'); await tap(page, 'ok'); await screen(page, 'transfer');   // Kombat asks
  await tap(page, 'back'); await screen(page, 'catalog'); await tap(page, 'ok'); await screen(page, 'transfer');
  await page.getByText('Update required').waitFor();
  assert.match(await page.locator('#view .transfer').innerText(), /Kombat 9\.9\.101[\s\S]*MB/);
  broken = 3;                                                                    // the connection breaks for good after three tries
  await tap(page, 'ok');
  await page.waitForFunction(() => __mc.S.transfer?.status === 'failed');
  assert.equal(await text('/games/duel/sim.js').then(t => t.endsWith('// new rules\n')), false, 'nothing changes before everything is here');
  asked = [];
  await tap(page, 'ok');
  await page.waitForFunction(() => window.__mc?.S.notice === 'updated');
  assert.deepEqual(asked, ['games/duel/assets/big.glb'], 'only what was missing');
  assert.equal(await state(page, () => __mc.S.screen), 'catalog');
  assert.ok((await text('/games/duel/sim.js')).endsWith('// new rules\n'));
  assert.equal((await json('/api/info')).batch, kombat.batch);
  assert.deepEqual(await state(page, async () => [(await import('/host/updates.js')).versions(), __mc.S.games.map(g => g.rules)]), [{ consolak: '9.9.0', duel: '9.9.101' }, [kombat.games.duel, kombat.games.football]]);
  lists = 0;
  await page.reload(); await started(page); await screen(page, 'catalog'); await page.waitForTimeout(500);
  assert.deepEqual([lists, await state(page, () => __mc.S.update)], [0, null], 'the same hash: the list is not asked for');
  await later(page); await tap(page, 'ok'); await screen(page, 'video');           // nothing new: the game opens
  assert.deepEqual([lists, await state(page, () => __mc.S.notice)], [0, '']);
  await tap(page, 'back'); await screen(page, 'catalog');
  for (const other of [tv, guest]) await other.waitForFunction(() => !window.__old);
  await page.waitForFunction(() => __mc.S.tvs.size === 1 && __mc.S.players.filter(p => p.connected).length === 2);
  await tap(page, 'ok');
  await screen(page, 'video');
  console.log('Kombat: broken download, retry, new rules, TV and guest loaded again');

  // ---- The app was closed and opened again, without a connection
  const online = feed; feed = null;
  await page.close(); await stop(); await start();
  assert.equal((await json('/api/info')).batch, kombat.batch, 'an update stays');
  assert.equal((await json('/api/content')).failed, undefined);
  page = await console_(context);
  await started(page); await screen(page, 'catalog');
  await tap(page, 'ok'); await screen(page, 'video');
  // Multiplayer still opens for Local. Friends and Random only with internet
  await multiplayer(page);
  assert.equal(await page.locator('#view [data-tap="here"]').count(), 1);
  for (const tab of [1, 2]) {
    await page.tap(`#view [data-tap="tab${tab}"]`);
    await page.getByText('You are offline').waitFor();
    assert.deepEqual(await page.locator('#view .pair [data-tap]').evaluateAll(all => all.map(e => e.dataset.tap)), ['retry']);
  }
  await page.tap('#view [data-tap="tab1"]'); await page.getByText('You are offline').waitFor();
  feed = online;
  await tap(page, 'ok'); await page.locator('#view [data-tap="makeInvite"]').waitFor();
  await tap(page, 'back'); await screen(page, 'hub'); await tap(page, 'back'); await screen(page, 'video'); await tap(page, 'back'); await screen(page, 'catalog');
  console.log('After a restart, offline: plays what is here, but not online');

  // ---- Consolak changed while the page was open: the next game asks. The server is down, the list on GitHub does
  serverUp = false;
  publish({ 'shared/labels.js': app.get('shared/labels.js') + '\n// new console\n' });
  await page.tap('#view [data-tap="game1"]'); await page.waitForTimeout(150);
  await later(page);
  await tap(page, 'ok'); await screen(page, 'transfer');                        // football too comes with the new console
  assert.match(await page.locator('#view .transfer').innerText(), /Consolak/);
  await stuck(page);
  await tap(page, 'ok');
  await page.waitForFunction(() => window.__mc?.S.notice === 'updated');
  assert.ok((await text('/shared/labels.js')).endsWith('// new console\n') && (await text('/games/duel/sim.js')).endsWith('// new rules\n'));
  assert.equal(await state(page, () => __mc.S.games[__mc.S.index].id), 'football');
  assert.equal((await json('/api/content')).have.length, 3, 'only files in use are kept');
  serverUp = true;
  console.log('Consolak: asked for before a game, no way around it');

  // ---- Both changed: Consolak when the app opens, Kombat when Kombat is opened, also after a start without a connection
  const both = publish({ 'shared/labels.js': app.get('shared/labels.js') + '\n// newer console\n', 'games/duel/sim.js': sim + '\n// newer rules\n' });
  const seen = await context.newPage(); await seen.goto(base + '/'); await seen.evaluate(() => { window.__old = true; });
  await page.close(); page = await console_(context);
  await started(page); await screen(page, 'transfer');                          // by itself
  assert.match(await page.locator('#view .transfer').innerText(), /Consolak/);
  assert.doesNotMatch(await page.locator('#view .transfer').innerText(), /Kombat/);
  await stuck(page);
  asked = [];
  await tap(page, 'ok');
  await page.waitForFunction(() => window.__mc?.S.notice === 'updatedConsole');
  assert.deepEqual(asked, ['shared/labels.js']);
  assert.ok((await text('/shared/labels.js')).endsWith('// newer console\n') && (await text('/games/duel/sim.js')).endsWith('// new rules\n'));
  await seen.waitForFunction(() => !window.__old); await seen.close();
  await known(page, both.batch); await page.waitForTimeout(300); await screen(page, 'catalog');
  feed = null;
  await page.close(); await stop(); await start(); page = await console_(context);
  await started(page); await known(page, both.batch); await screen(page, 'catalog');
  await page.tap('#view [data-tap="game1"]'); await tap(page, 'ok'); await screen(page, 'video'); await tap(page, 'back'); await screen(page, 'catalog');
  await page.tap('#view [data-tap="game0"]'); await tap(page, 'ok'); await screen(page, 'transfer');
  assert.match(await page.locator('#view .transfer').innerText(), /Kombat/);
  await tap(page, 'back'); await screen(page, 'catalog');
  feed = both; asked = []; lists = 0;
  await later(page); await tap(page, 'ok'); await screen(page, 'transfer'); await tap(page, 'ok');
  await page.waitForFunction(() => window.__mc?.S.notice === 'updated');
  assert.deepEqual([asked, lists], [['games/duel/sim.js'], 0], 'the list was kept');
  assert.equal((await json('/api/info')).batch, both.batch);
  assert.ok((await text('/games/duel/sim.js')).endsWith('// newer rules\n'));
  await tap(page, 'ok'); await screen(page, 'video');
  console.log('Both: Consolak at the start, Kombat when it is opened');

  // ---- An update whose page does not start
  for (const times of [1, 2]) {
    const bad = times === 1 ? publish({ 'host/host.js': 'throw Error("does not start")' }) : feed;
    await page.close(); page = await console_(context);
    await started(page); await screen(page, 'transfer');
    await tap(page, 'ok');
    await page.waitForFunction(() => !window.__mc && document.readyState === 'complete');
    assert.equal((await json('/api/info')).batch, bad.batch);
    await stop(); await start();
    assert.equal((await json('/api/info')).batch, both.batch, 'the next start has the version from before');
    assert.deepEqual((await json('/api/content')).failed, { batch: bad.batch, times });
  }
  await page.close(); page = await console_(context);
  await started(page); await screen(page, 'catalog');
  await tap(page, 'ok'); await screen(page, 'video');
  assert.equal(await state(page, () => __mc.S.update), null, 'not a third time');
  console.log('An update that does not start: back to the one before, twice at most');

  // ---- One that needs a newer app, and a newer app
  await multiplayer(page);
  publish({ 'host/host.js': app.get('host/host.js') + '\n// needs more from the app\n' }, { shell: 99 });
  for (let i = 0; i < 2; i++) {                                                  // it came out while Multiplayer was open
    await later(page); await page.tap('#view [data-tap="tab1"]'); await screen(page, 'transfer');
    await tap(page, 'back'); await screen(page, 'multi');
    assert.equal(await state(page, () => __mc.S.tab), 0, 'back is Local, and Friends stays closed');
  }
  await page.close(); page = await console_(context);
  await started(page); await screen(page, 'transfer');
  await page.getByText('new version of the app').waitFor();
  await stop();
  const saved = path.join(dir, 'state.json');
  fs.writeFileSync(saved, JSON.stringify({ ...JSON.parse(fs.readFileSync(saved)), base: 'another app' }));
  await start();
  assert.equal((await json('/api/info')).batch, first.batch, 'a new app starts with its own files');
  assert.deepEqual((await json('/api/content')).have, []);
  console.log('A newer app: its own files, the old downloads are gone');
} catch (error) {
  for (const p of browser?.contexts()[0]?.pages() || []) console.error(p.url(), await p.evaluate(() => { const S = window.__mc?.S; return S && JSON.stringify([S.screen, S.notice, S.transfer, S.update && { ...S.update, need: 0, using: 0 }]); }).catch(String));
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  host?.kill();
  github.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
