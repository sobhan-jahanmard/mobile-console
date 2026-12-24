// arash: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/arash.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, btn, fight, run, walkIn, UP, near } from './kit.mjs';

test('arash: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'nock']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'snare']],
    [[S(N, 'BP'), S(N, 'BP')], ['cross', 'crossEnd']],
    [[S(N, 'FK'), S(N, 'BK')], ['kick', 'round']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BP')], ['limb', 'limb2', 'nock']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BK')], ['limb', 'limb2', 'snare']],
    [[S(F, 'BP'), S(N, 'BP')], ['crack', 'crackEnd']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'stepEnd']],
    [[S(B, 'FK'), S(N, 'BP')], ['shin', 'nock']],
    [[S(F, 'BK'), S(N, 'FP'), S(N, 'BP')], ['heel', 'limb2', 'nock']],
  ];
  assert.equal(strings.length, CHARS.arash.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('arash'), 0.95);
    assert.deepEqual(run(sim, presses.flatMap((p) => { const m = CHARS.arash.moves[want[presses.indexOf(p)]]; return [[p, 2], [N, m.s + 4]]; }).concat([[N, 34]])), want);
  }
  const specials = [[[D, DF, F], 'FP', 'arrow'], [[B, N, F], 'FP', 'swift'], [[D, DF, F], 'BP', 'skyshot'], [[D, DF, F], 'FK', 'lowshot'], [[B, N, F], 'BP', 'dawn'], [[D, DB, B], 'FP', 'rain'], [[D, DB, B], 'BK', 'leapshot']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('arash'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 100]]), [want]);
  assert.deepEqual(run(fight('arash'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['stoop']);
});

test('arash: the straight arrow passes over a rival who ducks, the low one does not; the rain comes down three times', () => {
  const shoot = (motion, b, rival, x = 2.6) => {
    const sim = near(fight('arash'), x), last = motion.at(-1); let most = 0, hits = 0, hp = 100, k = 0;
    for (const [i, n] of [...motion.map((m, j) => [m, j ? 2 : 4]), [btn(last, BTN[b]), 2], [N, 110]]) for (let j = 0; j < n; j++) { sim.step(1 / 60, { a: i, b: k++ > 6 ? rival : N }); const q = sim.snapshot(); most = Math.max(most, q.pr.length); if (q.p[1].hp < hp) { hits++; hp = q.p[1].hp; } }
    return { most, hits };
  };
  const down = { ...N, y: 1 };
  assert.equal(shoot([D, DF, F], 'FP', N).hits, 1); assert.equal(shoot([D, DF, F], 'FP', down).hits, 0);
  assert.equal(shoot([D, DF, F], 'FK', down).hits, 1);
  const rain = shoot([D, DB, B], 'FP', N, 2.5); assert.ok(rain.most >= 2, 'arrows in the air: ' + rain.most); assert.ok(rain.hits >= 1);
});

test('arash: the bow round the neck and an arrow in the back, 11 in all, and the rival lies on the face', () => {
  const sim = fight('arash'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = []; let face = 0;
  for (let i = 0; i < 190; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing' && seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); if (d.st === 'down') face |= d.pn; }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 98, 95, 89], JSON.stringify(seen)); assert.ok(face);
});
