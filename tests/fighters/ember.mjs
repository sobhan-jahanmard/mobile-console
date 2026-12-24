// ember: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/ember.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS, PROJ, moveData } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, UP, btn, fight, run, walkIn, near, lost, LASH, apart } from './kit.mjs';

const motion = ([p, q, r], b, wait = 90) => [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, wait]], QF = [D, DF, F], QB = [D, DB, B], BF = [B, N, F];

test('ember: every string of the move list', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'hook']], [[S(N, 'FP'), S(N, 'FP'), S(N, 'FK')], ['jab', 'jab2', 'drive']], [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'elbow', 'shin2']],
    [[S(N, 'BP'), S(N, 'FP'), S(N, 'BK')], ['elbow', 'jab2', 'shin2']], [[S(N, 'BP'), S(N, 'BP'), S(N, 'FK')], ['elbow', 'hook', 'drive']], [[S(N, 'FK'), S(N, 'FK'), S(N, 'BP')], ['knee', 'knee2', 'horns']],
    [[S(N, 'FK'), S(N, 'BK')], ['knee', 'shin2']], [[S(N, 'BK'), S(N, 'FK')], ['shin', 'drive']], [[S(B, 'FP'), S(N, 'FK')], ['spin', 'drive']],
    [[S(D, 'FP'), S(N, 'BP')], ['dig', 'liver']], [[S(D, 'FK'), S(N, 'BP')], ['chop', 'horns']], [[S(F, 'BK'), S(N, 'BP'), S(N, 'BP')], ['calf', 'elbow', 'hook']],
  ];
  assert.equal(strings.length, CHARS.ember.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight(), 0.85);
    assert.deepEqual(run(sim, presses.flatMap((p, i) => [[p, 2], [N, CHARS.ember.moves[want[i]].s + 3]]).concat([[N, 34]])), want);
  }
});

test('ember: every special has its input, and they are his own', () => {
  const cases = [[QF, 'FP', 'coal'], [BF, 'FP', 'lash'], [BF, 'BP', 'comet'], [QF, 'BP', 'phoenix'], [QF, 'FK', 'pillar'], [QB, 'FP', 'breath'], [QB, 'BK', 'burst']];
  for (const [m, b, want] of cases) {
    assert.deepEqual(run(fight(), motion(m, b)), [want]);
    assert.notDeepEqual(run(fight('frost', 'ember'), motion(m, b)), [want]);
  }
  const sim = near(fight(), 1);
  assert.deepEqual(run(sim, [[UP, 2], [N, 10], ...motion(QB, 'FK', 50)]), ['meteor']);
});

test('ember: horns and the last of three knees lift; the scythe and the leaping knee put him on the floor', () => {
  let sim = near(fight(), 0.85);
  assert.deepEqual(run(sim, [[btn(B, BTN.BP), 2], [N, 14]]), ['horns']); assert.equal(sim.snapshot().p[1].st, 'fly');
  sim = near(fight(), 0.85); run(sim, [[btn(B, BTN.BK), 2], [N, 22]]); assert.equal(sim.snapshot().p[1].st, 'down');
  sim = near(fight(), 0.85); run(sim, [[btn(N, BTN.BK), 2], [N, 17], [btn(N, BTN.FK), 2], [N, 60]]); assert.ok(['fly', 'down', 'getup'].includes(sim.snapshot().p[1].st), sim.snapshot().p[1].st);
});

test('ember: the coal flies from one end of the arena to the other; it is drawn by his own module', () => {
  assert.ok(PROJ.coal.own);
  const sim = fight(); apart(sim, 8.6); run(sim, motion(QF, 'FP', 110));
  assert.ok(sim.snapshot().p[1].hp < 100);
});

test('the chain reaches across most of the arena and pulls the opponent in front of the elbows', () => {
  const sim = fight(); apart(sim, 7); run(sim, [...LASH, [N, 70]]);
  const [a, b] = sim.snapshot().p, gap = Math.abs(a.x - b.x);
  assert.ok(b.hp < 100 && gap > 0.65 && gap < 1.6, `gap=${gap} hp=${b.hp}`);
});

test('a blocked chain does not pull', () => {
  const sim = near(fight(), 2.4); run(sim, [...LASH, [N, 48]], btn(N, BTN.BLOCK));
  const [a, b] = sim.snapshot().p;
  assert.ok(Math.abs(a.x - b.x) > 2 && b.hp === 100);
});

test('the burning cut runs in from three metres, stops after the hit and stays on its own side', () => {
  const sim = near(fight(), 3), x = sim.snapshot().p[0].x; run(sim, motion(BF, 'BP', 60));
  const [a, b] = sim.snapshot().p;
  assert.ok(b.hp < 100 && a.x < b.x && a.x - x > 1.2, `a=${a.x} b=${b.x} hp=${b.hp}`);
});

test('the fire from the ground reaches 5.5 m, but not the whole arena; the breath only what stands before him', () => {
  for (const [m, b, dist, hit] of [[QF, 'FK', 5.5, true], [QF, 'FK', 7.5, false], [QB, 'FP', 1.6, true], [QB, 'FP', 3.6, false]]) {
    const sim = dist < 3 ? near(fight(), dist) : fight(); if (dist > 3) apart(sim, dist); run(sim, motion(m, b, 70));
    assert.equal(sim.snapshot().p[1].hp < 100, hit, b + ' ' + dist + ' m');
  }
});

test('a special cancels a string on hit and on block; a blocked hit does not continue the string', () => {
  const lash = [[B, 3], [N, 1], [F, 2], [btn(F, BTN.FP), 2], [N, 40]];
  let sim = fight(); walkIn(sim);
  assert.deepEqual(run(sim, [[btn(N, BTN.FP), 2], ...lash]), ['jab', 'lash']);
  sim = fight(); walkIn(sim); run(sim, [[N, 10]], btn(N, BTN.BLOCK));
  assert.deepEqual(run(sim, [[btn(N, BTN.FP), 2], ...lash], btn(N, BTN.BLOCK)), ['jab', 'lash']);
  sim = fight(); walkIn(sim); run(sim, [[N, 10]], btn(N, BTN.BLOCK));
  assert.deepEqual(run(sim, [[btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.FP), 2], [N, 20]], btn(N, BTN.BLOCK)), ['jab']);
});

test('ember: a guard at the last moment slips under the blow, and the fist that comes up throws the other down', () => {
  const play = (early) => {
    const sim = near(fight('kaveh', 'ember'), 0.9), at = 30 + moveData('kaveh', 'jab').s, seen = new Set();
    for (let i = 0; i < 110; i++) { sim.step(1 / 60, { a: i >= 30 && i < 32 ? btn(N, BTN.FP) : N, b: i >= at - early && i < at + 6 ? btn(N, BTN.BLOCK) : N }); const p = sim.snapshot().p[1]; if (p.st === 'atk') seen.add(p.mv); }
    return { hp: sim.snapshot().p.map((p) => p.hp), seen: [...seen] };
  };
  const good = play(2); assert.deepEqual(good.seen, ['riposte']); assert.ok(good.hp[0] < 100 && good.hp[1] === 100, good.hp.join());
  assert.deepEqual(play(20).seen, []);
});

test('ember: the clinch lasts under three seconds, takes 10 to 16, and both end on the other side', () => {
  for (const [a, b] of [['ember', 'frost'], ['ember', 'ember'], ['ember', 'rostam']]) {
    const sim = fight(a, b); walkIn(sim); const side = Math.sign(sim.snapshot().p[1].x - sim.snapshot().p[0].x);
    run(sim, [[btn(N, BTN.THROW), 2], [N, 8]]); assert.equal(sim.snapshot().p[0].st, 'throwing');
    let n = 0; while (sim.snapshot().p[0].st === 'throwing' && n < 400) { sim.step(1 / 60, {}); n++; }
    const s = sim.snapshot(), v = s.p[1]; assert.ok(n > 90 && n < 215, n + ' frames');
    assert.equal(v.st, 'down'); assert.ok(lost(sim) >= 9 && lost(sim) <= 17, 'lost ' + lost(sim)); assert.equal(Math.sign(v.x - s.p[0].x), -side);
  }
});
