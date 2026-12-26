// Multiplayer with real pages: every part has its own two consoles and runs at the same time as the others.
//   node tests/online.mjs            all of them
//   node tests/online.mjs local      one: local, sweep, codes, friends, random (with a whole match), voice, copies, blocked or football
//   LOBBY=wss://… node tests/online.mjs random     against a server that runs somewhere else
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import { networkInterfaces } from 'node:os';
import { chromium } from 'playwright-core';
import WebSocket from 'ws';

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
const lobbyAt = port => run('server/target/debug/consolak-online', [], { ONLINE_ADDR: '127.0.0.1:' + port });
const health = async port => (await (await fetch('http://127.0.0.1:' + port + '/health')).json()).players;
const row = (page, name) => page.locator('.onlineRow', { hasText: name });
const S = (page, fn) => page.evaluate(fn);

// A console on its own port, on the first page. lobby: port of the server · near: ports of the consoles on "this Wi-Fi"
async function player(port, name, { lobby, near = [], game = 0, ip = '127.0.0.1', network, server = true } = {}) {
  await run(process.execPath, ['scripts/dev-host.mjs'], { PORT: String(port), HOST_IP: ip });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(name + ': ' + e));
  await page.addInitScript(n => { if (!localStorage.getItem('mc.username')) localStorage.setItem('mc.username', n); localStorage.setItem('mc.lang', 'en'); }, name);
  await network?.(page);
  const query = [server && 'server', lobby && 'online=' + (typeof lobby === 'string' ? lobby : 'ws://127.0.0.1:' + lobby + '/ws'), near.length && 'lan=' + near.map(p => '127.0.0.1:' + p)].filter(Boolean).join('&');
  await page.goto('http://127.0.0.1:' + port + '/host' + (query ? '?' + query : ''));
  await page.waitForFunction(() => window.__mc?.S.games.length);
  await screen(page, 'catalog');
  if (game) { await page.tap('#view [data-tap="game' + game + '"]'); await page.waitForTimeout(150); }
  await tap(page, 'ok');
  await screen(page, 'video');
  await page.waitForFunction(() => __mc.S.video && !__mc.S.video.checking);
  await tap(page, 'ok');
  await screen(page, 'hub');
  return page;
}
async function open(page, tab) {
  await tap(page, 'ok');
  await screen(page, 'multi');
  await page.tap('#view [data-tap="tab' + tab + '"]');
  await page.waitForFunction(t => __mc.S.tab === t, tab);
}
const pick = async (page, name) => { await row(page, name).tap(); await page.waitForTimeout(100); await tap(page, 'ok'); };
const choose = async (page, id) => { await page.tap('#view [data-tap="' + id + '"]'); await page.waitForTimeout(100); await tap(page, 'ok'); };

const parts = {
  // No lobby server at all: the two find each other on the network
  async local() {
    const ports = [18670, 18674];
    const [a, b] = await Promise.all([player(ports[0], 'Ali', { near: ports }), player(ports[1], 'Sam', { near: ports })]);
    await open(a, 0);
    await row(a, 'Sam').waitFor();
    await a.waitForFunction(() => Number.isFinite(__mc.S.online.near[0]?.ping));
    assert.deepEqual(await S(a, () => __mc.S.online.near.map(p => p.name)), ['Sam'], 'one row, and never this phone itself');
    assert.equal(await S(b, () => __mc.S.players.length), 1, 'the other console is not a pad here');
    await pick(a, 'Sam');                                              // Sam is still in the game's own menu
    await b.getByText('Ali invited you').waitFor();
    await choose(b, 'decline');
    await screen(b, 'hub');
    await a.getByText('Invitation declined.').waitFor();
    await tap(b, 'down'); await tap(b, 'ok');                          // choosing a fighter: not now
    await screen(b, 'characters');
    await row(a, 'Sam').getByText('Busy').waitFor();
    await tap(b, 'back');
    await screen(b, 'hub');
    await row(a, 'Sam').getByText('ms').waitFor();
    await pick(a, 'Sam');
    await b.getByText('Ali invited you').waitFor();
    await choose(b, 'accept');
    await Promise.all([screen(a, 'sides'), screen(b, 'sides')]);
    await a.waitForTimeout(500);
    await tap(a, 'back');                                              // the inviter goes back: both can play again
    await screen(a, 'multi');
    await b.waitForFunction(() => !__mc.S.online?.peer);
    await row(a, 'Sam').getByText('ms').waitFor();
    await b.close();
    await a.getByText('Looking for players on this Wi-Fi').waitFor();
  },

  // The scan itself, on a network that only exists here: one phone answers like an iPhone (no /ws on the page's port),
  // a printer answers with something else, and every other address stays silent
  async sweep() {
    const phone = '192.168.77.143', printer = '192.168.77.9', asked = new Set();
    await player(18720, 'Sam');
    const a = await player(18724, 'Ali', { ip: '192.168.77.20', async network(page) {
      await page.route(/^http:\/\/192\.168\.77\./, route => {
        const { hostname } = new URL(route.request().url());
        asked.add(hostname);
        if (hostname === phone) return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' });
        if (hostname === printer) return route.fulfill({ status: 404, body: 'printer' });
      });
      await page.routeWebSocket(/^ws:\/\/192\.168\.77\./, ws => {
        if (ws.url().replace(/\/$/, '') !== `ws://${phone}:8081`) return ws.close();
        const line = new WebSocket('ws://127.0.0.1:18721'), early = [];
        ws.onMessage(m => { if (line.readyState === 1) line.send(m); else early.push(m); });
        line.on('open', () => early.splice(0).forEach(m => line.send(m)));
        line.on('message', m => ws.send(m.toString()));
      });
    } });
    const from = performance.now();
    await open(a, 0);
    await row(a, 'Sam').waitFor();
    console.log(`Sweep: found after ${((performance.now() - from) / 1000).toFixed(1)} s`);
    for (let i = 0; asked.size < 253 && i < 100; i++) await a.waitForTimeout(100);
    assert.equal(asked.size, 253, 'every other address, and not this phone');
    assert.deepEqual(await S(a, () => __mc.S.online.near.map(p => p.name)), ['Sam']);
  },

  // Without a server: an invitation code goes one way and a reply code back.
  // The second pair takes longer than the browser itself waits for an answer.
  async codes() {
    const ip = Object.values(networkInterfaces()).flat().find(i => i.family === 'IPv4' && !i.internal)?.address;
    assert.ok(ip, 'this test needs a network');
    const [a, b, c, d] = await Promise.all([['Ali', 18730], ['Sam', 18734], ['Nik', 18738], ['Mia', 18742]].map(([name, port]) => player(port, name, { ip, server: false })));
    await Promise.all([a, b, c, d].map(p => open(p, 1)));
    const sent = async page => { await page.waitForFunction(() => __mc.S.online.swap?.making === false); return S(page, () => __mc.S.online.swap.text); };
    const paste = async (page, button, text) => { await choose(page, button); await page.fill('#friendCode', text); await page.tap('#friendAdd'); };
    const refused = async (page, text, why) => {
      await page.fill('#friendCode', text); await page.tap('#friendAdd');
      assert.match(await page.locator('#friendCode').evaluate(e => e.validationMessage), why);
      assert.equal(await page.locator('#friend').isVisible(), true);
    };
    const together = async (host, guest) => {
      await Promise.all([screen(host, 'sides'), screen(guest, 'sides')]);
      assert.equal(await S(host, () => __mc.S.players.length), 2);
      assert.deepEqual(await S(host, () => [__mc.S.online.swap, localStorage.getItem('mc.friends')]), [null, null], 'nobody is saved');
    };
    const quick = async () => {
      await choose(a, 'makeInvite');
      const old = await sent(a);
      await tap(a, 'back');                                            // changed their mind: that code is dead
      await a.waitForFunction(() => !__mc.S.online.swap);
      await choose(a, 'makeInvite');
      const invitation = await sent(a);
      assert.notEqual(invitation, old);
      await choose(b, 'enterCode');
      await refused(b, 'hello', /No complete code/);
      await refused(b, invitation.slice(0, -5), /No complete code/);
      await b.fill('#friendCode', old); await b.tap('#friendAdd');     // the wrong message first, then back and the right one
      const wrong = await sent(b);
      await b.getByText('Send this reply back').waitFor();
      await tap(b, 'back');
      await b.waitForFunction(() => !__mc.S.online.swap);
      await paste(b, 'enterCode', invitation);
      const reply = await sent(b);
      await choose(a, 'enterReply');
      await refused(a, invitation, /your own code/);
      await refused(a, wrong, /another invitation/);
      await a.fill('#friendCode', reply); await a.tap('#friendAdd');
      await together(a, b);
      await tap(b, 'back');                                            // the end of a match: both can invite again
      await a.waitForFunction(() => __mc.S.screen === 'multi' && !__mc.S.online.peer);
      await choose(a, 'makeInvite');
      await sent(a);
    };
    const slow = async () => {
      await choose(c, 'makeInvite');
      await paste(d, 'enterCode', await sent(c));
      const reply = await sent(d);
      await c.waitForTimeout(40000);
      assert.deepEqual(await S(d, () => [__mc.S.screen, __mc.S.online.swap?.role]), ['multi', 'guest'], 'still waiting');
      await paste(c, 'enterReply', reply);
      await together(c, d);
    };
    await Promise.all([quick(), slow()]);
  },

  // Invitations by username: whoever is online with that name gets it, on any page of the menus
  async friends() {
    const lobby = 18788;
    await lobbyAt(lobby);
    const [a, b] = await Promise.all([player(18680, 'Ali', { lobby }), player(18684, 'Sam', { lobby })]);
    await open(a, 1);
    await a.getByText('Your username: Ali').waitFor();
    await Promise.all([a, b].map(p => p.waitForFunction(() => __mc.S.online.status === 'ready')));
    const ask = async name => { await choose(a, 'inviteUser'); await a.fill('#friendCode', name); await a.tap('#friendAdd'); };
    for (const [name, why] of [['a b', /3 to 20/], ['ali', /your own/]]) {
      await ask(name);
      assert.match(await a.locator('#friendCode').evaluate(e => e.validationMessage), why);
      assert.equal(await a.locator('#friend').isVisible(), true, 'a wrong name keeps the form open');
      await a.tap('#friendCancel');
    }
    await ask('nobody_here');
    await a.getByText('Nobody with this username is online').waitFor();
    await tap(b, 'back'); await screen(b, 'video'); await tap(b, 'back');
    await screen(b, 'catalog');
    await ask('sam');
    await b.getByText('Ali invited you').waitFor();
    await tap(a, 'back');
    await screen(b, 'catalog');                                        // taken back: Sam is where he was
    await ask('@Sam');
    await b.getByText('Ali invited you').waitFor();
    await choose(b, 'decline');
    await a.getByText('Invitation declined.').waitFor();
    // A username belongs to one player: Sam can't be Ali, and is found by the new name
    const rename = async name => { await b.tap('#identity'); await b.fill('#newName', name); await b.tap('#save'); };
    await rename('ALI');
    await b.getByText('has this username').waitFor();
    assert.equal(await S(b, () => __mc.S.players[0].name), 'Sam');
    await rename('Sam_2');
    await ask('Sam');
    await a.getByText('Nobody with this username is online').waitFor();
    await ask('sam_2');
    await b.getByText('Ali invited you').waitFor();
    await choose(b, 'accept');
    await Promise.all([screen(a, 'sides'), screen(b, 'sides')]);
    await b.reload();                                                  // gone in the middle, and found again afterwards
    await screen(a, 'multi');
    await Promise.all([a, b].map(p => p.waitForFunction(() => window.__mc?.S.online?.status === 'ready')));
    await ask('Sam_2');
    await b.getByText('Ali invited you').waitFor();
    await b.close();
    await a.getByText('Connection lost').waitFor();
  },

  // Three search at once: two of them play, the third goes on searching. Then a whole match, without the server.
  async random() {
    const far = process.env.LOBBY, port = far || 18787, lobby = far ? null : await lobbyAt(port);
    const all = await Promise.all([player(18690, 'Ali', { lobby: port }), player(18694, 'Sam', { lobby: port }), player(18698, 'Nik', { lobby: port })]);
    await Promise.all(all.map(p => open(p, 2)));
    await tap(all[0], 'ok');
    await all[0].getByText('Looking for an opponent').waitFor();
    await tap(all[0], 'back');
    await all[0].getByText('Find an opponent').waitFor();
    await Promise.all(all.map(p => tap(p, 'ok')));
    // Two of them see each other's username. One says no: the third, who goes on searching, gets one of the two
    const found = p => p.waitForSelector('#view .opponent').then(() => p);
    const one = await Promise.race(all.map(found));
    const two = await Promise.race(all.filter(p => p !== one).map(found));
    const three = all.find(p => p !== one && p !== two), name = p => S(p, () => __mc.S.players[0].name), other = p => S(p, () => __mc.S.online.found?.name);
    assert.deepEqual([await other(one), await other(two)], [await name(two), await name(one)]);
    if (process.env.SHOTS) await one.screenshot({ path: process.env.SHOTS + '/found.png' });
    await choose(one, 'decline');
    await found(three);
    const first = await Promise.race([one, two].map(async p => { await p.waitForFunction(n => __mc.S.online.found?.name === n, await name(three)); return p; }));
    const second = three, third = first === one ? two : one;
    await choose(first, 'accept');
    await first.getByText('Waiting for your opponent').waitFor();
    await second.waitForTimeout(500);
    assert.deepEqual(await Promise.all([first, second].map(p => S(p, () => __mc.S.screen))), ['multi', 'multi'], 'nothing starts before both accepted');
    await choose(second, 'accept');
    await Promise.all([first, second].map(p => screen(p, 'sides')));
    await third.waitForTimeout(1500);
    assert.deepEqual(await S(third, () => [__mc.S.screen, __mc.S.online.searching, !!__mc.S.online.peer]), ['multi', true, false]);
    await third.close();
    const host = await S(first, () => __mc.S.players.some(p => p.online));
    const [a, b] = host ? [first, second] : [second, first], both = fn => Promise.all([a, b].map(fn));
    if (lobby) {
      const from = performance.now();
      while (await health(port)) {                                      // all three leave, but the last goodbye takes a moment
        assert(performance.now() - from < 3000, 'someone is still on the server');
        await new Promise(r => setTimeout(r, 50));
      }
      console.log(`Random: the server is empty after ${Math.round(performance.now() - from)} ms`);
      lobby.kill();
    }
    console.log('Random: matched' + (lobby ? ', lobby stopped' : ''));
    await tap(a,'left'); await tap(a,'ok');
    await tap(b,'right'); await tap(b,'ok');
    await both(p => screen(p,'characters'));
    await both(p => tap(p,'ok'));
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
    if (lobby) await lobbyAt(port);
    await a.close();
    await b.waitForFunction(() => __mc.S.online?.status === 'ready' && !__mc.S.online.peer);
    await tap(b, 'back');
    await screen(b, 'hub');
  },

  // Voice chat: the first pair turned it on before the match, the second asks for it in the middle of one. The microphone is the
  // browser's own, which beeps
  async voice() {
    const lobby = 18795;
    await lobbyAt(lobby);
    const [a, b, c, d] = await Promise.all([['Ali', 18760], ['Sam', 18764], ['Nik', 18768], ['Mia', 18772]].map(([name, port]) => player(port, name, { lobby })));
    await Promise.all([a, b, c, d].map(p => open(p, 1)));
    await Promise.all([a, b, c, d].map(p => p.waitForFunction(() => __mc.S.online.status === 'ready')));
    const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/voice-${name}.png` });
    const look = (page, state) => page.waitForSelector(`#voice[data-state="${state}"]`);
    // Sound that arrived in the last moments, as WebRTC itself measured it
    const heard = page => page.evaluate(async () => {
      const at = async () => { let e = 0; for (const r of (await __mc.line.getStats()).values()) if (r.type === 'inbound-rtp' && r.kind === 'audio') e += r.totalAudioEnergy || 0; return e; };
      const before = await at();
      await new Promise(r => setTimeout(r, 1500));
      return await at() - before;
    });
    const live = async pages => { for (const e of await Promise.all(pages.map(heard))) assert.ok(e > 0.0001, 'sound arrives: ' + e); };
    const quiet = async pages => { await pages[0].waitForTimeout(500); for (const e of await Promise.all(pages.map(heard))) assert.ok(e < 0.0001, 'nothing arrives: ' + e); };
    const meet = async (x, y, name, voice) => {
      await choose(x, 'inviteUser'); await x.fill('#friendCode', name); await x.tap('#friendAdd');
      await y.getByText('invited you').waitFor();
      assert.match(await y.locator('#view [data-tap="voice"]').innerText(), /Off/, 'off until somebody turns it on');
      for (const p of voice) { await choose(p, 'voice'); await p.waitForFunction(() => __mc.S.online.voice); }
      await shot(y, 'invited-' + voice.length); await shot(x, 'inviting-' + voice.length);
      await choose(y, 'accept');
      await Promise.all([screen(x, 'sides'), screen(y, 'sides')]);
    };
    const both = async () => {
      await meet(a, b, 'Sam', [a, b]);
      await Promise.all([look(a, 'on'), look(b, 'on')]);
      await a.waitForTimeout(1000);
      await live([a, b]);
      await shot(a, 'sides');
      await b.tap('#voice');
      await Promise.all([look(a, 'alone'), look(b, 'quiet')]);
      await quiet([a, b]);
      await b.tap('#voice');
      await Promise.all([look(a, 'on'), look(b, 'on')]);
      await a.waitForTimeout(500);
      await live([a, b]);
      await tap(a, 'back');                                            // the line ends, and with it the voice
      await b.waitForFunction(() => !__mc.S.online?.peer);
      assert.equal(await b.locator('#voice').isVisible(), false);
    };
    const later = async () => {
      await meet(c, d, 'Mia', [c]);                                    // only one wanted it: off for both, and nobody is asked
      await Promise.all([look(c, 'off'), look(d, 'off')]);
      await tap(c, 'left'); await tap(c, 'ok'); await tap(d, 'right'); await tap(d, 'ok');
      await Promise.all([c, d].map(p => screen(p, 'characters'))); await shot(d, 'characters');
      await Promise.all([c, d].map(p => tap(p, 'ok')));
      await Promise.all([c, d].map(p => screen(p, 'arenas')));
      await Promise.all([c, d].map(p => tap(p, 'ok')));
      await Promise.all([c, d].map(p => p.waitForSelector('.c-duel #voice:not([hidden])', { timeout: 90000 })));
      await d.waitForTimeout(4000);
      await d.tap('#voice');
      await Promise.all([look(d, 'asking'), look(c, 'asked')]);
      await c.waitForTimeout(600);
      await shot(c, 'asked'); await shot(d, 'asking');
      await quiet([c, d]);
      await tap(d, 'pause'); await screen(c, 'paused'); await shot(c, 'paused');
      await tap(c, 'ok');
      await c.waitForSelector('.c-duel #voice[data-state=asked]');
      await c.tap('#voice');
      await Promise.all([look(c, 'on'), look(d, 'on')]);
      await c.waitForTimeout(1000);
      await live([c, d]);
      await shot(c, 'on');
    };
    await Promise.all([both(), later()]);
  },

  // Vercel runs three copies of the server. Ali is on the first and Sam on the second, and both copies only reach the third:
  // the players find each other all the same, and their messages arrive
  async copies() {
    const ports = [18791, 18792, 18794], found = {}, got = {}, lobbies = [], wait = async (what, ok) => {
      for (let i = 0; i < 150; i++) { if (await ok()) return; await new Promise(r => setTimeout(r, 100)); }
      lobbies.forEach(l => l.close());
      front.close();
      throw Error('copies: ' + what);
    };
    let now = ports[0];
    const front = net.createServer(a => { const b = net.connect(now, '127.0.0.1'); a.pipe(b).pipe(a); a.on('error', () => b.destroy()); b.on('error', () => a.destroy()); });
    await new Promise(r => front.listen(18793, '127.0.0.1', r));
    globalThis.WebSocket = WebSocket;
    const { createLobby } = await import('../web/shared/online.js');
    const join = name => createLobby({
      name, urls: ['ws://127.0.0.1:18793/ws'], key: name + '-secret-key-0001',
      onMatch: peer => { found[name] = peer; }, onSignal: (from, data) => { got[name] = [from, data]; },
    });
    const env = { ONLINE_COPIES: 'ws://127.0.0.1:18793/copies', ONLINE_COPIES_KEY: 'only-for-this-test-'.repeat(2) };
    const servers = await Promise.all(ports.map(p => run('server/target/debug/consolak-online', [], { ...env, ONLINE_ADDR: '127.0.0.1:' + p })));
    const ali = join('Ali');
    lobbies.push(ali);
    await wait('Ali is connected', () => ali.status === 'ready');
    now = ports[1];
    const sam = join('Sam');
    lobbies.push(sam);
    await wait('Sam is connected', () => sam.status === 'ready');
    now = ports[2];
    assert.equal((await fetch('http://127.0.0.1:' + now + '/copies')).status >= 400, true, 'not for strangers');
    const from = performance.now();
    ali.find('duel@1'); sam.find('duel@1');
    await wait('matched', () => found.Ali && found.Sam);
    console.log(`Copies: matched after ${((performance.now() - from) / 1000).toFixed(1)} s`);
    assert.deepEqual([found.Ali.name, found.Sam.name, found.Ali.id, found.Sam.id], ['Sam', 'Ali', sam.id, ali.id]);
    ali.signal(sam.id, 'to Sam'); sam.signal(ali.id, 'to Ali');
    await wait('signals', () => got.Ali && got.Sam);
    assert.deepEqual(got, { Ali: [sam.id, 'to Ali'], Sam: [ali.id, 'to Sam'] });
    assert.deepEqual(await Promise.all(ports.map(health)), [2, 2, 2]);
    servers[0].kill();                                                  // Ali's copy dies without a word
    now = ports[1];
    ali.close();
    await wait('Ali is gone', async () => await health(ports[1]) === 1);
    sam.close();
    front.close();
  },

  // The server finds them, but their networks don't let them reach each other: both are told, and can try again
  async blocked() {
    const lobby = 18790;
    await lobbyAt(lobby);
    const network = page => page.addInitScript(() => {
      RTCPeerConnection.prototype.addIceCandidate = async () => {};
      const set = RTCPeerConnection.prototype.setRemoteDescription;
      RTCPeerConnection.prototype.setRemoteDescription = function (d) { return set.call(this, { type: d.type, sdp: d.sdp.replace(/a=candidate:.*\r\n/g, '') }); };
    });
    const both = await Promise.all([player(18750, 'Ali', { lobby, network }), player(18754, 'Sam', { lobby, network })]);
    await Promise.all(both.map(p => open(p, 2)));
    await Promise.all(both.map(p => tap(p, 'ok')));
    await Promise.all(both.map(async p => { await p.waitForSelector('#view .opponent'); await choose(p, 'accept'); }));
    await Promise.all(both.map(p => p.getByText('No direct connection to this player').waitFor({ timeout: 40000 })));
    assert.deepEqual(await Promise.all(both.map(p => S(p, () => __mc.S.online.failed.name))), ['Sam', 'Ali']);
    if (process.env.SHOTS) await both[0].screenshot({ path: process.env.SHOTS + '/blocked.png' });
    const server = await (await fetch('http://127.0.0.1:' + lobby + '/api/health')).json();
    assert.deepEqual([server.rooms, server.searching], [0, 0]);
    await choose(both[0], 'retry');
    await both[0].getByText('Looking for an opponent').waitFor();
    await tap(both[1], 'back');
    await both[1].getByText('Find an opponent').waitFor();
  },

  // Football keeps its own page: a list of everyone who has it open, with pings
  async football() {
    const lobby = 18789;
    await lobbyAt(lobby);
    const [a, b, c] = await Promise.all([player(18710, 'Ali', { lobby, game: 1 }), player(18714, 'Sam', { lobby, game: 1 }), player(18718, 'Nik', { lobby })]);
    await open(c, 2); await tap(c, 'ok');                              // searches in Kombat: not in Football's list
    await Promise.all([a, b].map(async p => { await tap(p, 'ok'); await screen(p, 'online'); }));
    await Promise.all([a, b].map(p => p.waitForFunction(() => Number.isFinite(__mc.S.online.players[0]?.ping))));
    assert.deepEqual(await S(a, () => __mc.S.online.players.map(p => p.name)), ['Sam']);
    await tap(a, 'ok');
    await b.getByText('Accept', { exact: true }).waitFor();
    await tap(a, 'back');
    await b.waitForSelector('.onlineRow');
    await tap(a, 'ok');
    await b.getByText('Decline', { exact: true }).waitFor();
    await tap(b, 'back');
    await a.waitForSelector('.onlineRow');
    await tap(a, 'ok');
    await b.getByText('Accept', { exact: true }).waitFor();
    await tap(b, 'ok');
    await Promise.all([a, b].map(p => screen(p, 'sides')));
    assert.deepEqual(await S(c, () => [__mc.S.screen, __mc.S.online.searching]), ['multi', true]);
  },
};

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(parts);
try {
  browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  const done = await Promise.allSettled(wanted.map(async name => {
    const from = performance.now();
    await parts[name]();
    console.log(`Passed: ${name} (${Math.round((performance.now() - from) / 1000)} s)`);
  }));
  done.forEach((r, i) => { if (r.status === 'rejected') console.error('FAILED: ' + wanted[i] + '\n', r.reason); });
  if (process.env.SHOTS) for (const [i, p] of browser.contexts().flatMap(c => c.pages()).entries()) await p.screenshot({ path: `${process.env.SHOTS}/end-${i}.png` });
  assert.deepEqual(errors, []);
  if (done.some(r => r.status === 'rejected')) process.exitCode = 1;
} finally {
  await browser?.close();
  for (const child of children) if (!child.killed) child.kill();
}
