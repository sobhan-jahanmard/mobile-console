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
  const cases = [[[B, N, F], BTN.FP, 'lash'], [[D, DF, F], BTN.FP, 'pillar'], [[D, DF, F], BTN.FK, 'coal'], [[B, N, F], BTN.BP, 'comet'], [[D, DF, F], BTN.BK, 'whirl']];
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

test('the chain wheel hits six times and he never turns round', () => {
  const sim = near(fight(), 0.9), face = sim.snapshot().p[0].f;
  let hits = 0, hp = 100;
  for (const [inp, n] of [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.BK), 2], [N, 130]]) for (let i = 0; i < n; i++) {
    sim.step(1 / 60, { a: inp, b: N });
    const [a, b] = sim.snapshot().p;
    if (b.hp < hp) { hits++; hp = b.hp; }
    assert.equal(a.f, face);
  }
  assert.equal(hits, 6);
  assert.ok(lost(sim) > 8 && lost(sim) <= 15, 'lost ' + lost(sim));
});

test('the thrown fire flies far, and a guard stops most of it', () => {
  const coal = [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FK), 2], [N, 90]];
  let sim = fight(); apart(sim, 5);
  assert.deepEqual(run(sim, coal), ['coal']);
  const open = lost(sim);
  assert.ok(open > 5, 'lost ' + open);
  sim = fight(); apart(sim, 5); run(sim, coal, btn(N, BTN.BLOCK));
  assert.ok(lost(sim) < open / 2, 'guarded, lost ' + lost(sim));
});

test('ash step: behind the opponent even when he stands against the end of the arena', () => {
  for (const wall of [1, -1]) for (const [air, gap] of [[0, 0.8], [0, 2.5], [1, 2]]) {
    const sim = fight();
    // The rival walks back to the wall, on either side of the arena
    if (wall < 0) { near(sim, 1); run(sim, [[D, 4], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 70]]); }
    const to = { x: wall, y: 0, b: 0 }, away = { x: -wall, y: 0, b: 0 };
    for (let i = 0; i < 400 && Math.abs(sim.snapshot().p[1].x) < 4.55; i++) sim.step(1 / 60, { a: N, b: to });
    for (let i = 0; i < 400; i++) {
      const [a, b] = sim.snapshot().p, d = Math.abs(a.x - b.x) - gap;
      if (Math.abs(d) < 0.05) break;
      sim.step(1 / 60, { a: d > 0 ? to : away });
    }
    const s0 = sim.snapshot().p;
    assert.ok(s0[1].x * wall > 4.5 && s0[0].x * wall < s0[1].x * wall, 'the rival is in the corner');
    const back = { x: -wall, y: 0, b: 0 }, low = { x: -0.8 * wall, y: 0.8, b: 0 };
    const jump = air ? [[{ x: 0, y: -1, b: 0 }, 2], [N, 6]] : [];
    let was = s0[1].x, most = 0;
    for (const [inp, n] of [...jump, [D, 3], [low, 2], [back, 2], [btn(back, BTN.FK), 2], [N, 16]]) for (let i = 0; i < n; i++) {
      sim.step(1 / 60, { a: inp });
      const x = sim.snapshot().p[1].x; most = Math.max(most, Math.abs(x - was)); was = x;
    }
    const [a, b] = sim.snapshot().p, where = `wall ${wall}, air ${air}, gap ${gap}: a=${a.x} b=${b.x}`;
    assert.equal(a.mv, air ? 'airtele' : 'tele', where);
    assert.ok(a.x * wall > b.x * wall, where);
    assert.ok(Math.abs(a.x) <= 4.6 + 1e-9 && Math.abs(a.x - b.x) > 0.5, where);
    assert.equal(a.f, -wall, where);
    assert.ok(most < 0.16, `the rival is moved ${most.toFixed(2)} m in one frame`);
  }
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

test('the grab of the fire fighter takes about three seconds, throws the rival face down, and their places are swapped', () => {
  for (const [a, b] of [['ember', 'frost'], ['ember', 'ember']]) {
    const sim = fight(a, b); walkIn(sim);
    run(sim, [[btn(N, BTN.THROW), 2], [N, 8]]);
    assert.equal(sim.snapshot().p[0].st, 'throwing');
    const p0 = sim.snapshot().p, side = Math.sign(p0[1].x - p0[0].x); let n = 0;
    while (sim.snapshot().p[0].st === 'throwing' && n < 400) { sim.step(1 / 60, {}); n++; }
    assert.ok(n > 130 && n < 200, n + ' frames');
    const [me, v] = sim.snapshot().p;
    assert.equal(Math.sign(v.x - me.x), -side, 'the places are swapped');
    assert.equal(v.st, 'down');
    assert.ok(v.pn, 'face down');
    assert.equal(v.hp, 84);
  }
});

test('the chain leaves the rival dizzy for one free blow that throws him down, near and far, and only once in a combo', () => {
  const lash = [[B, 4], [N, 1], [F, 2], [btn(F, BTN.FP), 2]];
  for (const dist of [1.3, 3, 5]) {
    const sim = fight(); apart(sim, dist); run(sim, lash);
    let free = 0, out = 0, dizzy = 0;
    for (let i = 1; i < 150 && !out; i++) { run(sim, [[N, 1]]); const [me, v] = sim.snapshot().p; dizzy += v.dz; if (!free && me.st !== 'atk') free = i; if (dizzy && v.st !== 'hit') out = i; }
    assert.ok(out - free >= 12 && out - free <= 17, `${dist} m: ${out - free} frames`);
  }
  // the free blow lands although he guards as soon as he can, and a second chain in the same combo leaves nobody dizzy
  const sim = fight(); apart(sim, 3); run(sim, lash); run(sim, [[N, 20]]);
  while (sim.snapshot().p[0].st === 'atk') run(sim, [[N, 1]], btn(N, BTN.BLOCK));
  const hp = sim.snapshot().p[1].hp; run(sim, [[btn(N, BTN.BP), 2], [N, 12]], btn(N, BTN.BLOCK));
  assert.ok(sim.snapshot().p[1].hp < hp, 'the blow after the chain'); assert.equal(sim.snapshot().p[1].st, 'fly'); let again = 0;
  run(sim, lash, btn(N, BTN.BLOCK)); for (let i = 0; i < 80; i++) { run(sim, [[N, 1]], btn(N, BTN.BLOCK)); again += sim.snapshot().p[1].dz; }
  assert.equal(again, 0);
});

test('the chain wheel hits what it touches on the screen: six rounds, six blows, near and at its end, and a rival in the air too', () => {
  const wheel = [[D, 3], [btn(F, BTN.BK), 2]], up = { x: 0, y: -1, b: 0 };
  const blows = (sim, foe = () => N) => { let n = 0, hp = sim.snapshot().p[1].hp, k = 0, first = null; for (const [inp, len] of [...wheel, [N, 170]]) for (let i = 0; i < len; i++) { sim.step(1 / 60, { a: inp, b: foe(k++) }); const b = sim.snapshot().p[1]; if (b.hp < hp) { n++; hp = b.hp; first ??= b; } } return { n, first }; };
  for (const who of ['frost', 'rostam']) for (const gap of [0.9, 1.5, 1.95]) assert.equal(blows(near(fight('ember', who), gap)).n, 6, `${who} at ${gap} m`);
  // drawn, the chain ends 2.1 m from him: further away nothing is touched
  assert.equal(blows(near(fight(), 2.5)).n, 0);
  // the rival is above his head when the first round comes: the wheel goes that high
  const { first } = blows(near(fight(), 1.3), (i) => (i >= 5 && i < 8 ? up : N));
  assert.ok(first && first.y > 1.3, `hit in the air at ${first?.y}`);
});

test('the ash step leaves the rival reeling for one free blow, like the smoke of Hashashin, from the ground and out of the air', () => {
  const step = [[D, 4], [DB, 2], [B, 2], [btn(B, BTN.FK), 2]];
  for (const air of [0, 1]) for (const gap of [1, 2.5, 4.5]) {
    const sim = fight(); if (gap < 2) near(sim, gap); else apart(sim, gap);
    if (air) run(sim, [[{ x: 0, y: -1, b: 0 }, 2], [N, 6]]);
    run(sim, step);
    let free = 0, out = 0, dizzy = 0;
    for (let i = 1; i < 160 && !out; i++) { run(sim, [[N, 1]]); const [me, v] = sim.snapshot().p; dizzy += v.dz; if (dizzy && !free && !['atk', 'land'].includes(me.st)) free = i; if (dizzy && v.st !== 'hit') out = i; }
    assert.ok(dizzy > 30 && out - free >= 9 && out - free <= 16, `air ${air}, ${gap} m: dizzy ${dizzy}, free ${out - free}`);
  }
  // the free blow lands although he guards as soon as he can, and throws him down
  const sim = near(fight(), 1); run(sim, step); run(sim, [[N, 24]]);
  while (sim.snapshot().p[0].st === 'atk') run(sim, [[N, 1]], btn(N, BTN.BLOCK));
  const hp = sim.snapshot().p[1].hp;
  run(sim, [[btn(N, BTN.BP), 2], [N, 14]], btn(N, BTN.BLOCK));
  assert.ok(sim.snapshot().p[1].hp < hp); assert.equal(sim.snapshot().p[1].st, 'fly');
});
