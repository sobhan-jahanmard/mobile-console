// kaveh: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/kaveh.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, btn, fight, run, walkIn, UP, near, lost } from './kit.mjs';

test('kaveh: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'hook']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BP')], ['jab', 'cross', 'hook']],
    [[S(N, 'BP'), S(N, 'FP'), S(N, 'BP')], ['cross', 'crossJab', 'crossEnd']],
    [[S(B, 'FP'), S(N, 'FP')], ['anvil', 'anvilEnd']],
    [[S(F, 'BP'), S(N, 'BP')], ['mallet', 'malletEnd']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'stepEnd']],
  ];
  assert.equal(strings.length, CHARS.kaveh.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('kaveh'), 0.85);
    assert.deepEqual(run(sim, presses.flatMap((p) => [[p, 2], [N, p.x > 0 && p.b === BTN.BP ? 22 : 12]]).concat([[N, 30]])), want);
  }
  const specials = [[[D, DF, F], 'FP', 'bellows'], [[B, N, F], 'FP', 'shears'], [[D, DF, F], 'BP', 'quake'], [[B, N, F], 'BP', 'ram'], [[D, DF, F], 'BK', 'mill'], [[D, DB, B], 'BP', 'temper']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('kaveh'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 90]]), [want]);
  const sim = fight('kaveh');
  assert.deepEqual(run(sim, [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['dropforge']);
});

test('kaveh: the wave of the hammer trips a standing guard, a low guard stops it', () => {
  const after = (other) => { const sim = near(fight('kaveh'), 2.4); run(sim, [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.BP), 2], [N, 60]], other); return sim; };
  assert.ok(lost(after(btn(N, BTN.BLOCK))) > 4, 'standing guard');
  assert.ok(lost(after(btn(D, BTN.BLOCK))) < 3, 'low guard');
});

test('kaveh: the grab hurts at the top and on the floor', () => {
  const sim = fight('kaveh'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = [];
  for (let i = 0; i < 140; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing' && seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 96, 85], JSON.stringify(seen));
  assert.ok(seen[1][0] >= 28 && seen[2][0] >= 54);
});
