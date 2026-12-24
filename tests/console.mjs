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

async function open(path, width, height, init, context) {
  const page = await (context || await browser.newContext({ viewport: { width, height }, hasTouch: true })).newPage();
  if (context) await page.setViewportSize({ width, height });
  page.on('pageerror', error => errors.push(String(error)));
  page.setDefaultTimeout(15000);
  await page.addInitScript(() => {
    window.__audio = [];
    window.AudioContext = class extends AudioContext { constructor(...a) { super(...a); window.__audio.push(this); } };
  });
  if (init) await page.addInitScript(init);
  await page.goto(new URL(path, base).href);
  if (!path.startsWith('/tv')) await page.waitForSelector('#number:not(:empty)');
  return page;
}

// The app opens /tv?wired on a display connected with a cable: that page draws the game itself.
async function wiredScreen(host, tv, guest, tap) {
  const slow = { timeout: 90000 };       // the software GPU builds the scene slowly
  // Both native WebViews share the host origin and its installed game data.
  const plug = () => open('/tv?wired', 1920, 1080, null, host.context());
  const menu = (page, screen) => page.waitForSelector('#menu.on[data-screen="' + screen + '"]');
  const drawn = page => page.waitForFunction(() => {
    const c = document.querySelector('#wiredBox canvas');
    if (!c || document.body.dataset.view !== 'game' || !document.querySelector('#vidMsg').hidden) return false;
    const t = document.createElement('canvas'); t.width = 64; t.height = 36;
    const g = t.getContext('2d'); g.drawImage(c, 0, 0, 64, 36);
    return new Set(g.getImageData(0, 0, 64, 36).data).size > 20;
  }, null, slow);
  const ticks = () => host.evaluate(() => { const s = window.__mc.sim.snapshot(); return s.ph + s.pt; });

  let screen = await plug();
  await menu(screen, 'catalog');
  await screen.waitForSelector('.dashboard .qr svg');
  await tv.close();
  await host.waitForFunction(() => window.__mc.S.tvs.size === 1 && !window.__mc.view);
  await tap(host, 'ok');
  await menu(screen, 'video');
  await host.waitForFunction(() => window.__mc.S.video && !window.__mc.S.video.checking);
  await tap(host, 'ok');
  await menu(screen, 'hub');
  await tap(host, 'ok');
  await menu(screen, 'multi');
  await host.tap('#view [data-tap="here"]');
  await tap(host, 'ok');
  await menu(screen, 'sides');
  await tap(host, 'left'); await tap(host, 'ok');
  await tap(guest, 'right'); await tap(guest, 'ok');
  await menu(screen, 'characters');
  await tap(host, 'ok'); await tap(guest, 'ok');
  await menu(screen, 'arenas');
  await tap(host, 'ok'); await tap(guest, 'ok');
  await drawn(screen);
  assert.deepEqual(await host.evaluate(() => ({ senders: window.__mc.senders.size, view: !!window.__mc.view })),
    { senders: 0, view: false }, 'the host page must not render or encode for a wired screen');
  assert.equal(await screen.locator('#soundGate').isHidden(), true);
  assert.equal(await screen.locator('#fsBtn').isHidden(), true);

  // Sound: from the wired screen, or from the phone when the app says that the cable has no sound.
  // Counts the sound engines that are running on a page (see the init script in open()).
  const playing = (page, n) => page.waitForFunction(n => window.__audio.filter(c => c.state === 'running').length === n, n);
  const cable = on => host.evaluate(on => { window.__cableSound = on; window.dispatchEvent(new Event('cablesound')); }, on);
  await playing(screen, 1); await playing(host, 0);
  await cable(false);
  await playing(screen, 0); await playing(host, 1);
  await cable(true);
  await playing(screen, 1); await playing(host, 0);
  await cable(false);
  await playing(host, 1);

  await screen.close();                     // cable out: the match pauses
  await host.waitForFunction(() => window.__mc.S.screen === 'paused');
  screen = await plug();                    // and back in: resuming waits until the new page can draw
  await menu(screen, 'paused');
  await tap(host, 'ok');
  await host.waitForFunction(() => window.__mc.S.screen === 'game');
  const before = await ticks();
  if (![...await host.evaluate(() => [...window.__mc.wired.values()].map(w => w.key))].some(Boolean)) {
    await host.waitForTimeout(200);
    if (![...await host.evaluate(() => [...window.__mc.wired.values()].map(w => w.key))].some(Boolean))
      assert.equal(await ticks(), before, 'the match ran while no screen could show it');
  }
  await drawn(screen);

  const wifi = await open('/tv', 1280, 720);       // a Wi-Fi TV can join next to it
  await wifi.waitForFunction(() => document.querySelector('#vid').videoWidth > 0, null, slow);
  await host.waitForFunction(() => !!window.__mc.view, null, slow);
  await wifi.close();
  await host.waitForFunction(() => !window.__mc.view, null, slow);
  assert.equal(await host.evaluate(() => window.__mc.S.screen), 'game', 'the wired screen keeps the match going');
  return screen;
}

// No TV and no cable: the host draws the match on its own screen and the guest gets the same video under its pad.
async function phonesOnly(host, guest, lastScreen, tap) {
  const slow = { timeout: 90000 };
  const onGuest = () => guest.waitForFunction(() => {
    const v = document.querySelector('#stage:not(.off) video');
    return v && v.videoWidth > v.videoHeight * 1.9 && !v.paused;      // wider than a TV picture
  }, null, slow);
  await host.evaluate(() => localStorage.setItem('mc.cap2.phone.720p.duel', '3')); // stream cap: 20 fps
  await lastScreen.close();
  await host.waitForFunction(() => window.__mc.S.screen === 'paused');
  await guest.setViewportSize({ width: 844, height: 390 });
  await guest.waitForSelector('#console.phones #view .choices .selected');
  await onGuest();                                // also while paused
  await tap(guest, 'ok');
  await host.waitForFunction(() => window.__mc.S.screen === 'game');
  const ticks = () => host.evaluate(() => window.__mc.sim.snapshot().pt);
  const before = await ticks();
  await host.waitForFunction(t => window.__mc.sim.snapshot().pt !== t, before, slow);
  assert.deepEqual(await host.evaluate(() => ({
    senders: window.__mc.senders.size, own: !!document.querySelector('#stage:not(.off) canvas'),
  })), { senders: 1, own: true }, 'the picture is on the host phone and goes to the guest');
  const captures = await host.evaluate(() => new Promise((resolve, reject) => {
    const view = window.__mc.view;
    const { render, drawCode } = view;
    let rendered = 0, captured = 0;
    const restore = () => Object.assign(view, { render, drawCode });
    const timeout = setTimeout(() => { restore(); reject(new Error('host did not render nine frames')); }, 15000);
    view.drawCode = function (...args) { captured++; return drawCode.apply(this, args); };
    view.render = function (...args) {
      render.apply(this, args);
      if (++rendered === 9) queueMicrotask(() => {
        clearTimeout(timeout);
        restore();
        resolve(captured);
      });
    };
  }));
  assert.equal(captures, 3, 'capping the guest stream at 20 fps only captures one in three host renders');
  await host.waitForFunction(() => window.__audio.filter(c => c.state === 'running').length === 1);
  assert.equal(await guest.evaluate(() => window.__audio.length), 0, 'guests play no sound');

  // The see-through pad: same buttons, smaller, and nothing painted over the game
  assert.equal(await guest.evaluate(() => getComputedStyle(document.querySelector('.c-duel')).backgroundColor), 'rgba(0, 0, 0, 0)');
  const bits = () => host.evaluate(() => { const { S, inputs } = window.__mc; return inputs[S.players[1].key].b; });
  const middle = sel => guest.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }, sel);
  const press = async (x, y, want) => {
    await guest.mouse.move(x, y); await guest.mouse.down(); await guest.waitForTimeout(200);
    const got = await bits();
    await guest.mouse.up(); await guest.waitForTimeout(80);
    assert.equal(got, want, `touch at ${x},${y} without a TV`);
  };
  const [x, y, size] = await middle('.square');
  await press(x - size * .35, y, 1);
  await press(x, y - size * .35, 2);
  await press(x, y + size * .35, 4);
  await press(x + size * .35, y, 8);
  for (const [sel, want] of [['.hub', 16], ['.r1', 32], ['.l1', 64]]) { const [a, b] = await middle(sel); await press(a, b, want); }

  // Force both edges of each tap into one JS task while another finger moves the stick.
  await host.evaluate(() => {
    const { sim, S } = window.__mc, { step } = sim;
    window.__taps = [];
    sim.step = function (dt, inputs) {
      const sample = inputs[S.players[1].key];
      if (sample?.pressed) window.__taps.push([sample.pressed, sample.x]);
      return step.call(this, dt, inputs);
    };
    window.__restoreStep = () => { sim.step = step; };
  });
  try {
    const lit = await guest.evaluate(([x, y, size]) => {
      const fire = (type, pointerId, clientX, clientY) => document.elementFromPoint(clientX, clientY)
        .dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId, clientX, clientY }));
      fire('pointerdown', 71, 120, 200);
      for (const [dx, dy] of [[-1, 0], [0, -1], [0, 1], [1, 0]]) {
        fire('pointermove', 71, 120 + 36 * dx, 200 + 36 * dy);
        const bx = x + dx * size * .3, by = y + dy * size * .3;
        fire('pointerdown', 72, bx, by);
        fire('pointerup', 72, bx, by);
      }
      fire('pointerup', 71, 120, 200);
      return document.querySelectorAll('.key.down').length;
    }, [x, y, size]);
    assert.equal(lit, 4, 'sub-frame taps should still light up');
    await host.waitForFunction(() => window.__taps.length >= 4);
    assert.deepEqual(await host.evaluate(() => window.__taps), [[1, -1], [2, 0], [4, 0], [8, 1]]);
    await guest.waitForFunction(() => !document.querySelector('.key.down'));
    assert.equal(await bits(), 0);
  } finally {
    await host.evaluate(() => window.__restoreStep());
  }

  // A TV can come and go in the middle of a match: the picture moves there and back
  const tv = await open('/tv', 1280, 720);
  await tv.evaluate(() => document.body.click());
  await tv.waitForFunction(() => document.querySelector('#vid').videoWidth === 1280, null, slow);
  await guest.waitForFunction(() => document.querySelector('#stage').className === 'off' && !document.querySelector('#stage video').srcObject);
  assert.equal(await host.evaluate(() => !!document.querySelector('#stage canvas')), false);
  await tv.close();
  await host.waitForFunction(() => window.__mc.S.screen === 'paused');
  await onGuest();
  await tap(guest, 'up'); await tap(guest, 'ok');               // the last item: Consolak home
  await guest.waitForSelector('#view .dashboard .qr svg');
  await guest.tap('#view [data-tap="invite"]'); await tap(guest, 'ok');
  await guest.waitForSelector('#view .invite .qr svg');
  await tap(guest, 'back');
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
  // The menu pad has only OK and Back; directions still come from a keyboard or a Bluetooth pad
  const ARROW = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
  // A key arrives faster than any finger: let the phone receive the new page first, or its key belongs to the old one
  const tap = async (page, key) => {
    if (!ARROW[key]) return page.tap('#nav [data-key="' + key + '"],.c-duel [data-key="' + key + '"]');
    await page.waitForTimeout(150);
    await page.keyboard.press(ARROW[key]);
  };
  const selected = index => tv.waitForSelector('.choices div.selected:nth-child(' + index + ')');
  if (host) {
    await host.tap('[data-option="1"]');            // a language is only selected, Continue takes it
    await host.waitForSelector('#setup[dir=rtl] [data-option="1"].chosen');
    await host.tap('[data-option="0"]');
    await host.tap('[data-option="9"]');
    // Offline allows a phone-only solo match, no Bluetooth controller required.
    await host.tap('[data-option="5"]');
    await host.waitForSelector('[data-option="1"].chosen');
    await host.waitForSelector('[data-option="6"].chosen');
    await host.tap('[data-option="2"]');
    await host.tap('[data-option="9"]');
    await host.tap('[data-option="9"]');
    await host.waitForSelector('#console.phones .dashboard');
    assert.equal(await host.locator('.dashboard .qr').count(), 0);
    await host.reload();
    await host.waitForSelector('#setup .optionRow');
    await host.tap('[data-option="9"]');
    await host.tap('[data-option="9"]');
    assert.equal(await host.evaluate(() => localStorage.getItem('mc.lang')), 'en');
  }
  await menu('catalog');
  await tv.waitForSelector('.dashboard .qr svg');
  // Browser restrictions route audio to the host instead of blocking controllers.
  const soundOn = async (key = 'ok') => {
    await tv.waitForSelector('#soundGate:not([hidden])');
    for (const page of [a, b]) await page.waitForSelector(`[data-key=${key}]`);
    await tv.keyboard.press('Enter');
    await tv.waitForSelector('#soundGate', { state: 'hidden' });
    for (const page of [a, b]) await page.waitForSelector(`[data-key=${key}]`);
  };
  await soundOn();
  await b.tap('#identity');
  await b.fill('#newName', 'Guest');
  await b.tap('#save');
  await tv.getByText('Guest', { exact: true }).waitFor();
  await tap(b, 'right');                                       // a guest moves the same selection
  await tv.waitForSelector('.gameCard.g-football.selected');
  await b.tap('#view [data-tap="game0"]');                     // a finger selects, and opens nothing
  await tv.waitForSelector('.gameCard.g-duel.selected');
  await menu('catalog');
  await tap(a, 'ok');
  await menu('transfer');                                      // Kombat is not on this phone yet
  if (host) {
    // Interrupt one file and retry with the files already stored.
    await host.route('**/assets/models/azar/azar.glb', route => route.abort(), { times: 1 });
  }
  await tap(a, 'ok');
  if (host) {
    await host.waitForFunction(() => __mc.S.transfer?.status === 'failed');
    assert.ok(await host.evaluate(() => __mc.S.packs.duel.done > 0));
    await tap(a, 'ok');
  }
  await menu('video');
  await tv.waitForFunction(() => document.querySelectorAll('.pick em').length === 2);      // one quality and one resolution are recommended
  if (host) {
    await host.waitForFunction(() => window.__mc.S.video && !window.__mc.S.video.checking);
    await host.tap('#view [data-tap="gfx0"]'); await host.tap('#view [data-tap="res1"]');      // the software GPU here is slow
    assert.deepEqual(await host.evaluate(() => { const { gfx, res, screen } = window.__mc.S; return [gfx, res, screen]; }), ['low', '720p', 'video']);
  }
  await tap(a, 'ok');
  await menu('hub');
  assert.deepEqual(await tv.locator('.hub .choices > div span').allTextContents(), ['Multiplayer','Single Player','Practice']);
  await b.tap('#view .choices > div:nth-child(1)');
  await selected(1);
  await menu('hub');
  await tap(b, 'ok');
  await menu('multi');
  await b.tap('#view [data-tap="here"]');                      // a guest may open the match on this console
  await tap(b, 'ok');
  await menu('sides');
  assert.equal(await tv.locator('.queue .device').count(), 2);
  await tap(a, 'right');
  await tap(a, 'ok');
  await tv.waitForSelector('.slot:last-child.fixed');
  assert.equal(await a.locator('#view .slot').count(), 2, 'the menu itself is on the phone, also with a TV');
  await tap(b, 'left');
  await tap(b, 'ok');
  await menu('characters');
  if (host) {
    await tap(b, 'right');
    await tap(b, 'right');
    await tap(b, 'ok');
    await menu('transfer');
    await tv.getByText('Download Undead Hashashin?').waitFor();
    await tap(b, 'back');
    await menu('characters');
    const others = await host.evaluate(() => window.__mc.S.games[0].characters.length - 2);
    for (let i = 0; i < others; i++) await tap(b, 'right');      // round to the first one again
  }
  await tap(a, 'left');
  await tap(b, 'right');
  await tap(a, 'ok');
  await tap(b, 'ok');
  await menu('arenas');
  // The Fire Temple is a download pack: the first pick asks for it, then the vote goes on.
  await tap(b, 'ok');
  await menu('transfer');
  await tv.getByText('Download Fire Temple?').waitFor();
  await tap(b, 'ok');
  await tv.waitForSelector('#menu.on[data-screen="arenas"]', { timeout: 120000 });
  await tap(b, 'ok');
  await tv.waitForSelector('.arenas .p0:text("✓")');
  await tap(a, 'ok');
  await tv.waitForSelector('#game.on', { timeout: 120000 });     // the software GPU builds the temple slowly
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
      await press(...at(cx, cy), 16);                     // R2 = guard, in the middle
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
  if (host) await host.waitForFunction(() => !!window.__mc.phoneAudio);
  await soundOn('pause');
  if (host) await host.waitForFunction(() => !window.__mc.phoneAudio);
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
  assert.deepEqual(await tv.locator('.pauseMid .choices span').allTextContents(), ['Resume', 'Select new fighter', 'Kombat main menu', 'Consolak home']);
  await b.tap('#view .choices > div:nth-child(4)');
  await selected(4);
  await menu('paused');
  await tap(b, 'ok');
  await menu('catalog');
  if (host) await phonesOnly(host, b, await wiredScreen(host, tv, b, tap), tap);
  assert.deepEqual(errors, []);
  console.log('Passed: sound permission, join, shared navigation, side and fighter picks, ready, live video, pause, reconnect, resume, exit'
    + (host ? ', wired screen, phones without a TV.' : '.'));
} catch (error) {
  const host = browser?.contexts().flatMap(c => c.pages()).find(p => p.url().endsWith('/host'));
  console.error('Host:', await host?.evaluate(() => { const { S } = window.__mc; return JSON.stringify([S.screen, S.notice, S.cursor, S.transfer, S.players]); }).catch(String));
  throw error;
} finally {
  await browser?.close();
  server?.kill();
}
