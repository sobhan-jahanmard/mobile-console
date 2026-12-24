// ember: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/ember.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, btn, fight, run, walkIn, near, lost, LASH, apart } from './kit.mjs';

test('1,1,2 string', () => {
  const sim = fight(); walkIn(sim);
  const m = run(sim, [[btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.BP), 2], [N, 40]]);
  assert.deepEqual(m, ['jab', 'jab2', 'hook']);
});

test('ember: 2,1,2 and 2,1,2+4 — the sword blow knocks down', () => {
  let sim = fight(); walkIn(sim);
  assert.deepEqual(run(sim, [[btn(N, BTN.BP), 2], [N, 10], [btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.BP), 2], [N, 30]]), ['cross', 'crossJab', 'emberFist']);
  sim = fight(); walkIn(sim);
  assert.deepEqual(run(sim, [[btn(N, BTN.BP), 2], [N, 10], [btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.BP | BTN.BK), 2], [N, 20]]), ['cross', 'crossJab', 'wrath']);
  assert.equal(sim.snapshot().p[1].st, 'fly');
  // دکمه‌ی دوم یک فریم دیرتر هم قبوله
  sim = fight(); walkIn(sim);
  assert.deepEqual(run(sim, [[btn(N, BTN.BP), 2], [N, 10], [btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.BP), 1], [btn(N, BTN.BP | BTN.BK), 2], [N, 20]]), ['cross', 'crossJab', 'wrath']);
});

test('ember: every string of the move list', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(B, 'FP'), S(N, 'BK'), S(N, 'FP')], ['gutcut', 'cutkick', 'cutjab']],
    [[S(B, 'FP'), S(N, 'BK'), S(N, 'FK')], ['gutcut', 'cutkick', 'cutkick2']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'cinder']],
    [[S(F, 'FK'), S(N, 'BP')], ['stepkick', 'slash']],
    [[S(F, 'BK'), S(N, 'BP'), S(N, 'FK')], ['shin', 'shinFist', 'shinKick']],
  ];
  for (const [presses, want] of strings) {
    const sim = near(fight(), 0.85);
    assert.deepEqual(run(sim, presses.flatMap((p) => [[p, 2], [N, 11]]).concat([[N, 30]])), want);
  }
});

test('ember specials have their new inputs, and they are his own', () => {
  const cases = [[[B, N, F], BTN.FP, 'lash'], [[D, DF, F], BTN.FP, 'pillar'], [[D, DF, F], BTN.FK, 'palm'], [[B, N, F], BTN.BP, 'comet'], [[D, DF, F], BTN.BK, 'whirl']];
  for (const [[p, q, r], b, want] of cases) {
    assert.deepEqual(run(fight(), [[p, 4], [q, 2], [r, 2], [btn(r, b), 2], [N, 80]]), [want]);
    assert.notDeepEqual(run(fight('frost', 'ember'), [[p, 4], [q, 2], [r, 2], [btn(r, b), 2], [N, 80]]), [want]);
  }
});

test('the chain pulls the opponent in front of the fist', () => {
  const sim = fight();
  for (let i = 0; i < 60 && Math.abs(sim.snapshot().p[0].x - sim.snapshot().p[1].x) > 2.4; i++) sim.step(1 / 60, { a: F });
  run(sim, [...LASH, [N, 48]]);
  const [a, b] = sim.snapshot().p;
  const gap = Math.abs(a.x - b.x);
  assert.equal(b.st, 'hit');
  assert.ok(b.hp < 100 && gap > 0.65 && gap < 1.0, `gap=${gap} hp=${b.hp}`);
});

test('a blocked chain does not pull', () => {
  const sim = fight();
  for (let i = 0; i < 60 && Math.abs(sim.snapshot().p[0].x - sim.snapshot().p[1].x) > 2.4; i++) sim.step(1 / 60, { a: F });
  run(sim, [...LASH, [N, 48]], btn(N, BTN.BLOCK));
  const [a, b] = sim.snapshot().p;
  assert.ok(Math.abs(a.x - b.x) > 2 && b.hp === 100);
});

test('the blade rush stops after the hit and stays on its own side', () => {
  const sim = fight();
  run(sim, [[B, 4], [N, 1], [F, 3], [btn(F, BTN.BP), 2], [N, 60]]);
  const [a, b] = sim.snapshot().p;
  assert.ok(b.hp < 100 && a.x < b.x, `a=${a.x} b=${b.x} hp=${b.hp}`);
});

test('chain whirl hits twice', () => {
  const sim = near(fight(), 0.9);
  assert.deepEqual(run(sim, [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.BK), 2], [N, 80]]), ['whirl']);
  assert.ok(lost(sim) > 6, 'two hits, lost ' + lost(sim));
});

test('ember: back + 2 = rising sword that lifts, down + 2 alone = uppercut', () => {
  let sim = near(fight(), 0.9);
  assert.deepEqual(run(sim, [[B, 3], [btn(B, BTN.BP), 2], [N, 12]]), ['risesword']);
  assert.equal(sim.snapshot().p[1].st, 'fly');
  sim = fight();
  assert.deepEqual(run(sim, [[D, 6], [btn(D, BTN.BP), 2], [N, 50]]), ['upper']);
});

test('down, back + 3 = teleport behind the opponent; in the air too', () => {
  const sim = fight();
  const x0 = sim.snapshot().p[0].x;
  const m = run(sim, [[D, 4], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 16]]);
  assert.deepEqual(m, ['tele']);
  const [a, b] = sim.snapshot().p;
  assert.ok(x0 < b.x && a.x > b.x, `ember should end up behind: a=${a.x} b=${b.x}`);
  const s2 = near(fight(), 2.5);
  const m2 = run(s2, [[{ x: 0, y: -1, b: 0 }, 2], [N, 6], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]);
  assert.deepEqual(m2, ['airtele']);
  const [a2, b2] = s2.snapshot().p;
  assert.ok(a2.x > b2.x && lost(s2) > 0, `air: a=${a2.x} b=${b2.x} lost ${lost(s2)}`);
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

test('the chain reaches across most of the arena and pulls the opponent in', () => {
  const sim = fight(); apart(sim, 7);
  const gap = () => Math.abs(sim.snapshot().p[0].x - sim.snapshot().p[1].x);
  const before = gap();
  assert.ok(before >= 6.9, 'started ' + before);
  run(sim, [[B, 4], [N, 1], [F, 2], [btn(F, BTN.FP), 2], [N, 70]]);
  assert.ok(sim.snapshot().p[1].hp < 100);
  assert.ok(gap() < 1.6, 'still ' + gap() + ' m away');
});

test('the fire from the ground reaches 5.5 m, but not the whole arena', () => {
  for (const [dist, hit] of [[5.5, true], [7.5, false]]) {
    const sim = fight(); apart(sim, dist);
    run(sim, [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FP), 2], [N, 70]]);
    assert.equal(sim.snapshot().p[1].hp < 100, hit, dist + ' m');
  }
});

test('the grab of the fire fighter takes about three seconds, ends face down, and nobody can be hurt twice by it', () => {
  for (const [a, b] of [['ember', 'frost'], ['ember', 'ember']]) {
    const sim = fight(a, b); walkIn(sim);
    run(sim, [[btn(N, BTN.THROW), 2], [N, 8]]);
    assert.equal(sim.snapshot().p[0].st, 'throwing');
    let n = 0;
    while (sim.snapshot().p[0].st === 'throwing' && n < 400) { sim.step(1 / 60, {}); n++; }
    assert.ok(n > 150 && n < 220, n + ' frames');
    const v = sim.snapshot().p[1];
    assert.equal(v.st, 'down');
    assert.ok(v.pn, 'face down');
    assert.ok(v.hp < 90 && v.hp > 75, 'hp ' + v.hp);
  }
});
