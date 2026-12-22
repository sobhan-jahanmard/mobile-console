// The host page's own parts: the match clock, coming back after the page was ended, and what old TV browsers can read
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const { createTicker } = await import('../web/host/ticker.js');
const { forget, recovered, remember } = await import('../web/host/recover.js');
const { readViewKey, rosterColumns, rosterSlots, sameScene, viewKey } = await import('../web/shared/labels.js');

// How many frames get one step, on a screen of `hz` whose clock is rounded to whole milliseconds and jitters
function play(hz, jitter, seconds = 60) {
  const ticker = createTicker(), counts = [0, 0, 0, 0];
  let seed = 7, last = 0, steps = 0;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 1; i <= hz * seconds; i++) {
    const now = Math.round(i * 1000 / hz + (random() - 0.5) * jitter), n = ticker.steps((now - last) / 1000);
    last = now;
    steps += n;
    if (i > hz) counts[Math.min(3, n)]++;
  }
  return { counts, rate: steps / seconds };
}

test('on a 60 Hz screen every frame is a new picture, though the clock is rounded and jitters', () => {
  for (const hz of [60, 59.94]) {
    const { counts, rate } = play(hz, 3);
    assert.ok(counts[0] + counts[2] + counts[3] <= hz * 60 * 0.005, `${hz} Hz: ${counts}`);
    assert.ok(Math.abs(rate - 60) < 0.5, `${rate} steps a second`);
  }
});

test('the match runs at the same speed on slower and faster screens', () => {
  for (const hz of [30, 45, 90, 120]) assert.ok(Math.abs(play(hz, 2).rate - 60) < 1, `${hz} Hz: ${play(hz, 2).rate}`);
});

test('a match is remembered, given back only to a page that was ended, and forgotten after it', () => {
  const me = { local: true, side: 0, character: 2, skin: 0 }, cpu = { cpu: true, side: 1, character: 4, skin: 1 };
  remember({ mode: [2, 2, 0], game: { id: 'duel' }, arena: 'temple', players: [me], cpu });
  assert.equal(recovered(''), null);
  const m = recovered('?recovered');
  assert.deepEqual([m.game, m.solo, m.me.character, m.cpu.character, m.tries], ['duel', true, 2, 4, 1]);
  remember({ mode: [2, 2, 0], game: { id: 'duel' }, arena: 'temple', players: [me], cpu });
  assert.equal(recovered('?recovered').tries, 2, 'a page that is ended again and again is counted');
  forget();
  assert.equal(recovered('?recovered'), null);
});

test('only the fighters differ: the same scene stays', () => {
  const p = (side, character) => ({ side, character, number: side + 1, connected: true });
  const state = (a, b) => ({ game: duel, players: [p(0, a), p(1, b)], packs: {}, arena: 'temple', gfx: 'high', res: 720 });
  const duel = JSON.parse(fs.readFileSync(path.join(root, 'games/duel/manifest.json'), 'utf8'));
  const [a, b] = [viewKey(state(0, 1)), viewKey(state(2, 1))];
  assert.notEqual(a, b);
  assert.ok(sameScene(a, b));
  assert.deepEqual(readViewKey(b).options.fighters, [duel.characters[2].id, duel.characters[1].id]);
});

test('the roster keeps room for more fighters', () => {
  const game = n => ({ characters: Array(n).fill({}) });
  assert.equal(rosterColumns(game(4)), 2);
  assert.equal(rosterSlots(game(4)), 4);
  assert.deepEqual([5, 6, 20, 21].map(n => rosterSlots(game(n))), [20, 20, 20, 25]);
});

test('the TV page and what it loads use no syntax newer than Chrome 73', () => {
  const seen = new Set();
  (function walk(file) {
    if (seen.has(file)) return;
    seen.add(file);
    const source = fs.readFileSync(file, 'utf8'), code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
    const bad = code.match(/\?\.[a-zA-Z_$[(]|\?\?|\|\|=|&&=|\.replaceAll\(|\.at\(|Object\.fromEntries|structuredClone|^\s*static |#\w+\s*[=;(]/m);
    assert.ok(!bad, `${path.relative(root, file)}: ${bad && code.slice(bad.index - 40, bad.index + 40)}`);
    for (const [, url] of code.matchAll(/(?:import|export)[^'"()]*?from\s*'([^']+)'|^import '([^']+)'/gm)) {
      if (url) walk(url.startsWith('/') ? path.join(root, 'web', url) : path.resolve(path.dirname(file), url));
    }
  })(path.join(root, 'web/tv/tv.js'));
  assert.ok(seen.size > 4 && ![...seen].some(f => f.endsWith('wired.js')));
});
