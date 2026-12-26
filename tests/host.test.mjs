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
const { readViewKey, rosterColumns, rosterRows, rosterStep, sameScene, viewKey } = await import('../web/shared/labels.js');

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
  remember({ game: { id: 'duel' }, arena: 'temple', players: [me], cpu });
  assert.equal(recovered(''), null);
  const m = recovered('?recovered');
  assert.deepEqual([m.game, m.solo, m.me.character, m.cpu.character, m.tries], ['duel', true, 2, 4, 1]);
  remember({ game: { id: 'duel' }, arena: 'temple', players: [me], cpu });
  assert.equal(recovered('?recovered').tries, 2, 'a page that is ended again and again is counted');
  forget();
  assert.equal(recovered('?recovered'), null);
});

test('only the fighters differ: the same scene stays', () => {
  const p = (side, character) => ({ side, character, number: side + 1, connected: true });
  const state = (a, b) => ({ game: duel, players: [p(0, a), p(1, b)], arena: 'temple', gfx: 'high', res: 720 });
  const duel = JSON.parse(fs.readFileSync(path.join(root, 'games/duel/manifest.json'), 'utf8'));
  const [a, b] = [viewKey(state(0, 1)), viewKey(state(2, 1))];
  assert.notEqual(a, b);
  assert.ok(sameScene(a, b));
  assert.deepEqual(readViewKey(b).options.fighters, [duel.characters[2].id, duel.characters[1].id]);
});

test('the roster keeps room for more fighters', () => {
  const game = n => ({ characters: Array(n).fill({}) });
  assert.equal(rosterColumns(game(4)), 2);
  const rows = g => { const { free, pro } = rosterRows(g); return [free.length, pro.length]; };
  assert.deepEqual(rows(game(4)), [2, 0]);
  assert.deepEqual([5, 6, 20, 21].map(n => rows(game(n))), [[4, 0], [4, 0], [4, 0], [5, 0]]);
});

test('Pro fighters have the lowest rows: more of them take the empty rows above, then the page grows', () => {
  const game = (free, pro) => ({ characters: Array(free).fill({}).concat(Array(pro).fill({ pro: true })) });
  const rows = (...n) => { const { free, pro } = rosterRows(game(...n)); return [free.length, pro.length]; };
  assert.deepEqual([[7, 2], [7, 5], [7, 6], [7, 10], [7, 11], [15, 5], [15, 6]].map(n => rows(...n)), [[3, 1], [3, 1], [2, 2], [2, 2], [2, 3], [3, 1], [3, 2]]);
  // Somebody in the middle of the list is Pro: 0 1 2 4 5 / 6 7 / (empty) / 3 8
  const g = { characters: Array.from({ length: 9 }, (_, i) => ({ pro: i === 3 || i === 8 })) }, go = (at, ...keys) => keys.reduce((n, key) => rosterStep(g, n, key), at);
  assert.deepEqual(rosterRows(g).free.slice(0, 2), [[0, 1, 2, 4, 5], [6, 7, null, null, null]]);
  assert.deepEqual(rosterRows(g).pro, [[3, 8, null, null, null]]);
  assert.deepEqual([go(2, 'right'), go(7, 'right'), go(8, 'right'), go(0, 'left')], [4, 3, 0, 8]);
  assert.deepEqual([go(0, 'down'), go(0, 'down', 'down'), go(5, 'down'), go(5, 'up'), go(3, 'down'), go(8, 'up')], [6, 3, 7, 8, 0, 7]);
  const seen = new Set(); for (let i = 0, at = 0; i < 9; i++) seen.add(at = go(at, 'right'));
  assert.equal(seen.size, 9, 'everybody can be reached');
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
