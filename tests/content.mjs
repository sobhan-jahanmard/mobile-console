import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const root = new URL('../games/duel/', import.meta.url);
const origin = 'http://127.0.0.1:18580';
const prefix = '/games/duel/assets/';
const originals = {
  'audio/hit.mp3': 'hit', 'models/azar/azar.glb': 'ember',
  'models/frost/frost.glb': 'frost-old', 'models/frost/frost_anim.bin': 'same animation',
  'models/shadow/shadow.glb': 'shadow',
  'models/arena/arena.glb': 'temple-old', 'models/arena/stone.jpg': 'same texture',
};
const paths = {
  duel: ['audio/hit.mp3'], ember: ['models/azar/azar.glb'], shadow: ['models/shadow/shadow.glb'],
  frost: ['models/frost/frost.glb', 'models/frost/frost_anim.bin'],
  temple: ['models/arena/arena.glb', 'models/arena/stone.jpg'],
};
const entry = (path, body) => [path, Buffer.byteLength(body), createHash('sha256').update(body).digest('hex')];
function catalog(version, bytes, versions) {
  return {
    format: 1, version, revision: String(version).repeat(40),
    packs: Object.fromEntries(Object.entries(paths).map(([id, files]) => [id, {
      version: versions[id] || 1, files: files.map(path => entry(path, bytes[path])),
    }])),
  };
}
const initial = catalog(1, originals, {});
const replacement = { ...originals, 'models/frost/frost.glb': 'frost-new', 'models/arena/arena.glb': 'temple-new' };
const update = catalog(2, replacement, { frost: 2, temple: 2 });
let feed = update, data = replacement, interrupted = '';
const requests = [];
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' });

try {
  const page = await browser.newPage();
  await page.route(origin + '/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<title>Game content test</title>' });
    if (url.pathname === '/games/duel/packs.json') {
      if (url.search && !feed) return route.abort();
      return route.fulfill({ json: url.search ? feed : initial });
    }
    if (url.pathname.startsWith(prefix)) {
      const path = url.pathname.slice(prefix.length);
      requests.push(path);
      if (path === interrupted) return route.fulfill({ status: 503 });
      return route.fulfill({ body: data[path] });
    }
    const file = new URL(url.pathname.split('/').pop(), root);
    return route.fulfill({ contentType: 'text/javascript', body: readFileSync(file) });
  });
  await page.goto(origin);
  // Seed the store the same way an installed build before 0.17 left it.
  await page.evaluate(entries => new Promise((resolve, reject) => {
    const request = indexedDB.open('consolak-content', 1);
    request.onupgradeneeded = () => {
      const files = request.result.createObjectStore('files');
      for (const [hash, body] of entries) files.put(new TextEncoder().encode(body).buffer, hash);
    };
    request.onsuccess = () => { request.result.close(); resolve(); };
    request.onerror = () => reject(request.error);
  }), Object.entries(originals).map(([path, body]) => [entry(path, body)[2], body]));
  const invoke = (name, arg) => page.evaluate(async ({ name, arg }) => {
    const packs = await import('/games/duel/packs.js');
    if (name === 'download') return packs.download(arg, true, new AbortController().signal, () => {});
    if (name === 'asset') return (await packs.asset('/games/duel/assets/' + arg)).text();
    return packs[name](arg);
  }, { name, arg });
  assert.equal((await invoke('inventory')).frost.installed, true, 'existing files migrate without a download');
  await invoke('checkForUpdates', true);
  const stale = await invoke('inventory');
  assert.equal(stale.frost.present, true);
  assert.equal(stale.frost.version, 1);
  assert.equal(stale.frost.target, 2);
  assert.equal(stale.frost.installed, false);
  assert.equal(stale.frost.done, 0, 'fighter replacement includes its unchanged file');
  assert.equal(stale.ember.installed, true);

  interrupted = paths.frost[1];
  await assert.rejects(invoke('download', 'frost'), /503/);
  assert.deepEqual(requests.splice(0), paths.frost);
  assert.equal(await invoke('asset', paths.frost[0]), originals[paths.frost[0]]);
  assert.equal((await invoke('inventory')).frost.done, Buffer.byteLength(replacement[paths.frost[0]]));

  feed = null;
  await page.reload();
  await invoke('checkForUpdates', true);
  assert.equal((await invoke('inventory')).frost.installed, false, 'known required update survives offline restart');
  interrupted = '';
  await invoke('download', 'frost');
  assert.deepEqual(requests.splice(0), [paths.frost[1]], 'retry resumes the same fighter version');
  assert.equal((await invoke('inventory')).frost.installed, true);
  assert.equal(await invoke('asset', paths.frost[0]), replacement[paths.frost[0]]);

  await invoke('download', 'temple');
  assert.deepEqual(requests.splice(0), [paths.temple[0]], 'arena update reuses unchanged textures');
  assert.equal((await invoke('inventory')).temple.installed, true);
  assert.equal(await invoke('asset', paths.temple[0]), replacement[paths.temple[0]]);

  feed = initial;
  data = originals;
  await page.reload();
  await invoke('checkForUpdates', true);
  assert.equal((await invoke('inventory')).frost.version, 2, 'an older feed cannot roll installed content back');
  assert.equal((await invoke('inventory')).temple.target, 2);
  console.log('Passed: migration, required updates, full fighter refresh, offline retry, arena delta and rollback protection.');
} finally {
  await browser.close();
}
