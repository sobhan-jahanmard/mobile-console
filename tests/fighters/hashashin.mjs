// hashashin: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/hashashin.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, btn, fight, run, walkIn, UP, near } from './kit.mjs';

test('hashashin: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'elbow']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'trip']],
    [[S(N, 'BP'), S(N, 'FP'), S(N, 'BK')], ['cross', 'fist', 'wheel']],
    [[S(N, 'BP'), S(N, 'BP')], ['cross', 'spring']],
    [[S(N, 'FK'), S(N, 'FK'), S(N, 'BK')], ['kick', 'kick2', 'wheel']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BK')], ['elbow', 'fist', 'trip']],
    [[S(B, 'FK'), S(N, 'BP')], ['shin', 'spring']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'wheel']],
    [[S(F, 'BP'), S(N, 'FP'), S(N, 'FP')], ['axe', 'jab', 'jab2']],
    [[S(N, 'BK'), S(N, 'BK')], ['round', 'trip']],
  ];
  assert.equal(strings.length, CHARS.hashashin.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('hashashin'), 0.95);
    assert.deepEqual(run(sim, presses.flatMap((p, i) => [[p, 2], [N, CHARS.hashashin.moves[want[i]].s + 4]]).concat([[N, 34]])), want);
  }
  const specials = [[[D, DF, F], 'FP', 'fan'], [[B, N, F], 'FP', 'moon'], [[D, DF, F], 'BP', 'eagle'], [[D, DF, F], 'FK', 'under'], [[B, N, F], 'BP', 'vow'], [[D, DB, B], 'FP', 'smoke'], [[D, DB, B], 'BK', 'pounce']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('hashashin'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 100]]), [want]);
  assert.deepEqual(run(fight('hashashin'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['swoop']);
});

test('hashashin: three knives fly over a rival who ducks, the vow cuts three times, the smoke brings him behind the rival', () => {
  const go = (motion, b, x, rival) => {
    const sim = near(fight('hashashin'), x), last = motion.at(-1); let hits = 0, hp = 100, k = 0, most = 0, side = 0;
    for (const [i, n] of [...motion.map((m, j) => [m, j ? 2 : 4]), [btn(last, BTN[b]), 2], [N, 70]]) for (let j = 0; j < n; j++) { sim.step(1 / 60, { a: i, b: k++ > 6 ? rival : N }); const q = sim.snapshot(); most = Math.max(most, q.pr.length); if (q.p[1].hp < hp) { hits++; hp = q.p[1].hp; } side ||= q.p[0].x > q.p[1].x; }
    return { hits, most, side };
  };
  const knives = go([D, DF, F], 'FP', 2.6, N); assert.equal(knives.hits, 3); assert.ok(knives.most >= 2);
  assert.equal(go([D, DF, F], 'FP', 2.6, { ...N, y: 1 }).hits, 0);
  assert.equal(go([B, N, F], 'BP', 1.0, N).hits, 3);
  const smoke = go([D, DB, B], 'FP', 1.6, N); assert.ok(smoke.side, 'he comes out behind the rival'); assert.equal(smoke.hits, 1);
});

test('hashashin: a hand over the mouth, the blade, both feet: 12 in all, and the rival lies on the face', () => {
  const sim = fight('hashashin'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = []; let face = 0;
  for (let i = 0; i < 190; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing' && seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); if (d.st === 'down') face |= d.pn; }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 98.5, 93, 88], JSON.stringify(seen)); assert.ok(face);
});
