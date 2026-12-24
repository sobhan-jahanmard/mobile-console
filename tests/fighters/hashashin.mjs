// hashashin: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/hashashin.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, btn, fight, run, UP, near, apart, specialInput, grabRun } from './kit.mjs';

test('hashashin: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'wing']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'trip']],
    [[S(N, 'BP'), S(N, 'FP'), S(N, 'BK')], ['cross', 'fist', 'wheel']],
    [[S(N, 'BP'), S(N, 'BP')], ['cross', 'spring']],
    [[S(N, 'FK'), S(N, 'FK'), S(N, 'BK')], ['kick', 'kick2', 'wheel']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BK')], ['wing', 'fist', 'trip']],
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
  const specials = [[[D, DF, F], 'FP', 'dagger'], [[B, N, F], 'FP', 'moon'], [[D, DF, F], 'BP', 'eagle'], [[D, DF, F], 'FK', 'under'], [[B, N, F], 'BP', 'vow'], [[D, DB, B], 'FP', 'smoke'], [[D, DB, B], 'BK', 'pounce']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('hashashin'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 100]]), [want]);
  assert.deepEqual(run(fight('hashashin'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['swoop']);
});

test('hashashin: the dagger flies over a rival who ducks, the vow cuts three times, the smoke brings him behind the rival', () => {
  const go = (motion, b, x, rival) => {
    const sim = near(fight('hashashin'), x), last = motion.at(-1); let hits = 0, hp = 100, k = 0, most = 0, side = 0;
    for (const [i, n] of [...motion.map((m, j) => [m, j ? 2 : 4]), [btn(last, BTN[b]), 2], [N, 70]]) for (let j = 0; j < n; j++) { sim.step(1 / 60, { a: i, b: k++ > 6 ? rival : N }); const q = sim.snapshot(); most = Math.max(most, q.pr.length); if (q.p[1].hp < hp) { hits++; hp = q.p[1].hp; } side ||= q.p[0].x > q.p[1].x; }
    return { hits, most, side };
  };
  const dagger = go([D, DF, F], 'FP', 2.6, N); assert.equal(dagger.hits, 1); assert.equal(dagger.most, 1);
  assert.equal(go([D, DF, F], 'FP', 2.6, { ...N, y: 1 }).hits, 0);
  assert.equal(go([B, N, F], 'BP', 1.0, N).hits, 3);
  const smoke = go([D, DB, B], 'FP', 1.6, N); assert.ok(smoke.side, 'he comes out behind the rival'); assert.equal(smoke.hits, 1);
});

test('hashashin: the dagger turns in the air from one end of the arena to the other', () => {
  const sim = fight('hashashin'), throwIt = CHARS.hashashin.specials.find((s) => s.move === 'dagger');
  apart(sim, 8.8); const [a, d] = sim.snapshot().p, gap = d.x - a.x;
  assert.ok(gap > 8.6, `only ${gap.toFixed(2)} m apart`);
  run(sim, [...specialInput(throwIt), [N, 120]]);
  assert.ok(sim.snapshot().p[1].hp < 100, 'it falls short');
});

test('hashashin: he has no block, he leads the arm past him, and both feet come up under the chin', () => {
  const jab = CHARS.hashashin.moves.jab.s, play = (early) => {
    const sim = near(fight('hashashin', 'hashashin'), 0.9), seen = new Set();
    for (let i = 0; i < 110; i++) {
      sim.step(1 / 60, { a: i >= 30 && i < 32 ? btn(N, BTN.FP) : N, b: i >= 30 + jab - early && i < 36 + jab ? btn(N, BTN.BLOCK) : N });
      const p = sim.snapshot().p[1]; if (p.st === 'atk') seen.add(p.mv);
    }
    return { hp: sim.snapshot().p.map((p) => p.hp), seen: [...seen] };
  };
  const late = play(3), early = play(20);
  assert.deepEqual(late.seen, ['riposte']); assert.equal(late.hp[0], 100 - CHARS.hashashin.moves.riposte.dmg); assert.equal(late.hp[1], 100);
  assert.deepEqual(early.seen, []);
});

test('hashashin: the noose, 12 in all: two turns round the neck, over to the other side, face down, from both sides and at both walls', () => {
  for (const o of [{}, { index: 1 }, { wall: 1 }, { wall: -1 }]) {
    const i = o.index || 0, { sim, shots, end } = i ? grabRun('rostam', 'hashashin', o) : grabRun('hashashin', 'rostam', o), all = shots.concat(end);
    assert.deepEqual([...new Set(all.map((s) => s.p[1 - i].hp))], [100, 99, 97, 93, 88], JSON.stringify(o));
    const side = (s) => Math.sign(s.p[1 - i].x - s.p[i].x);
    assert.equal(side(end), -side(shots[0]), 'the rival comes down on the other side');
    assert.ok(all.every((s) => s.p.every((p) => Math.abs(p.x) <= 4.61)), 'nobody goes through the wall');
    let face = 0; for (let k = 0; k < 30; k++) { sim.step(1 / 60, {}); const d = sim.snapshot().p[1 - i]; if (d.st === 'down') face |= d.pn; }
    assert.ok(face, 'face down');
  }
});
