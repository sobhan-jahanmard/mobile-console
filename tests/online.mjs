import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright-core';

const children = [], errors = [];
let browser;
async function run(bin, args, env) {
  const child = spawn(bin, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  children.push(child);
  await Promise.race([once(child.stdout, 'data'), once(child, 'exit').then(() => { throw Error(bin + ' exited'); })]);
  return child;
}
const ARROW = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
const tap = async (page, key) => {
  if (!ARROW[key]) return page.tap('#nav [data-key="' + key + '"],.c-duel [data-key="' + key + '"]');
  await page.waitForTimeout(150);
  await page.keyboard.press(ARROW[key]);
};
const screen = (page, name) => page.waitForSelector('#view .' + name);
const addr = '127.0.0.1:18787';
const server = () => run('server/target/debug/consolak-online', [], { ONLINE_ADDR: addr });
async function player(port, name) {
  await run(process.execPath, ['scripts/dev-host.mjs'], { PORT: String(port), HOST_IP: '127.0.0.1' });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
  page.setDefaultTimeout(25000);
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) console.error(name, m.text().slice(0, 200)); });
  await page.addInitScript(n => { localStorage.setItem('mc.hostName', n); localStorage.setItem('mc.lang', 'en'); }, name);
  await page.goto('http://127.0.0.1:' + port + '/host?online=ws://' + addr + '/ws');
  await page.waitForFunction(() => window.__mc?.S.games.length);
  for (const id of [2, 9, 9]) await page.tap('[data-option="' + id + '"]');
  await screen(page, 'catalog');
  await tap(page, 'ok');
  await screen(page, 'transfer');                         // the game itself is a download: asked first
  await tap(page, 'ok');
  await screen(page, 'video');
  await page.waitForFunction(() => __mc.S.video && !__mc.S.video.checking);
  await tap(page, 'ok');
  await screen(page, 'hub');
  await tap(page, 'ok');
  await screen(page, 'online');
  return page;
}
try {
  const lobby = await server();
  browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  const [a,b] = await Promise.all([player(18670,'Ali'), player(18672,'Sam')]);
  const both = fn => Promise.all([a,b].map(fn));
  await both(p => p.waitForFunction(() => Number.isFinite(__mc.S.online.players[0]?.ping)));
  console.log('Peer ping measured');
  await tap(a,'ok');
  await b.getByText('Accept', { exact:true }).waitFor();
  await tap(a,'back');
  await b.waitForSelector('.onlineRow');
  await tap(a,'ok');
  await b.getByText('Decline', { exact:true }).waitFor();
  await tap(b,'back');
  await a.waitForSelector('.onlineRow');
  await tap(a,'ok');
  await b.getByText('Accept', { exact:true }).waitFor();
  await tap(b,'ok');
  await both(p => screen(p,'sides'));
  assert.equal((await (await fetch('http://' + addr + '/health')).json()).players, 0);
  lobby.kill();
  console.log('Lobby stopped');
  await tap(a,'left'); await tap(a,'ok');
  await tap(b,'right'); await tap(b,'ok');
  await both(p => screen(p,'characters'));
  await both(p => tap(p,'ok'));
  await both(p => screen(p,'arenas'));
  await tap(a,'ok');
  await screen(a,'transfer');
  await tap(a,'ok');
  await both(p => screen(p,'arenas'));
  await both(p => tap(p,'ok'));
  await both(p => p.waitForSelector('#stage:not(.off) canvas', { timeout: 90000 }));
  await both(async p => assert.equal(await p.evaluate(() => __mc.senders.size), 0));
  await b.waitForFunction(() => {
    const canvas = document.querySelector('#stage canvas');
    const sample = document.createElement('canvas');
    sample.width = 64; sample.height = 36;
    const ctx = sample.getContext('2d');
    ctx.drawImage(canvas, 0, 0, 64, 36);
    return new Set(ctx.getImageData(0, 0, 64, 36).data).size > 20;
  }, null, { timeout: 60000 });
  await b.keyboard.down('KeyJ');
  await a.waitForFunction(() => __mc.inputs[__mc.S.players.find(p => p.online).key]?.b > 0);
  await b.keyboard.up('KeyJ');
  await a.waitForFunction(() => __mc.inputs[__mc.S.players.find(p => p.online).key]?.b === 0);
  await tap(b,'pause');
  await both(p => screen(p,'paused'));
  await tap(a,'ok');
  await b.waitForSelector('#pause');
  await server();
  await a.close();
  await b.waitForFunction(() => __mc.S.online.status === 'ready' && !__mc.S.online.peer);
  await tap(b,'back');
  await screen(b,'hub');
  assert.deepEqual(errors, []);
  console.log('Passed invites, direct play, guest pause, resume and lobby recovery');
} finally {
  await browser?.close();
  for (const child of children) if (!child.killed) child.kill();
}
