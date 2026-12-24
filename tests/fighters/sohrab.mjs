// sohrab: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/sohrab.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS, PROJ } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, btn, fight, run, walkIn, UP, near, lost, grabRun } from './kit.mjs';

test('sohrab: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'butt']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'topple']],
    [[S(N, 'BP'), S(N, 'BP')], ['cross', 'crossEnd']],
    [[S(N, 'FK'), S(N, 'BK')], ['kick', 'round']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'FP')], ['poke', 'poke2', 'poke3']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BK')], ['poke', 'poke2', 'topple']],
    [[S(F, 'BP'), S(N, 'BP')], ['chop', 'chopEnd']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'stepEnd']],
    [[S(B, 'FK'), S(N, 'BP')], ['shin', 'butt']],
    [[S(F, 'BK'), S(N, 'FP'), S(N, 'FP')], ['heel', 'poke2', 'poke3']],
  ];
  assert.equal(strings.length, CHARS.sohrab.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('sohrab'), 0.95);
    assert.deepEqual(run(sim, presses.flatMap((p) => { const m = CHARS.sohrab.moves[want[presses.indexOf(p)]]; return [[p, 2], [N, m.s + 4]]; }).concat([[N, 34]])), want);
  }
  const specials = [[[D, DF, F], 'FP', 'javelin'], [[B, N, F], 'FP', 'gallop'], [[D, DF, F], 'BP', 'rearup'], [[D, DF, F], 'FK', 'hooves'], [[B, N, F], 'BP', 'wheel'], [[D, DB, B], 'FP', 'vault']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('sohrab'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 90]]), [want]);
  assert.deepEqual(run(fight('sohrab'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['falcon']);
});

test('sohrab: the spear flies across the whole arena, once, and is back before he throws again', () => {
  const throwIt = [[D, 3], [DF, 2], [F, 2], [btn(F, BTN.FP), 2]];
  for (const x of [0.85, 2.4, 6]) { const sim = near(fight('sohrab'), x); run(sim, [...throwIt, [N, 100]]); assert.equal(lost(sim), PROJ.lance.dmg, 'from ' + x); }
  const sim = near(fight('sohrab'), 6); let most = 0;
  for (const [i, n] of [...throwIt, [N, 20], ...throwIt, ...throwIt, [N, 60]]) for (let k = 0; k < n; k++) { sim.step(1 / 60, { a: i }); most = Math.max(most, sim.snapshot().pr.length); }
  assert.equal(most, 1, 'he has one spear');
});

test('sohrab: the counter is a knee and then the shaft, and only the shaft lifts the rival off the floor', () => {
  const sim = near(fight('sohrab', 'kaveh'), 0.95), seen = [], hit = CHARS.kaveh.moves.jab.s, R = CHARS.sohrab.moves.riposte;
  for (let i = 0; i < 90; i++) {
    sim.step(1 / 60, { b: i < 2 ? btn(N, BTN.FP) : N, a: i >= hit - 3 && i < hit + 3 ? btn(N, BTN.BLOCK) : N });
    const [a, b] = sim.snapshot().p; if (a.mv === 'riposte' && seen.at(-1)?.[0] !== b.hp) seen.push([b.hp, b.st]);
  }
  assert.deepEqual(seen.map(([, st]) => st), ['recoil', 'hit', 'fly']);
  assert.ok(Math.abs(seen[1][0] - (100 - R.dmg)) < 0.2 && lost(sim) >= R.dmg + 4, JSON.stringify(seen)); assert.equal(sim.snapshot().p[0].hp, 100);
});

test('sohrab: he swings over the rival and strikes from the other side, wherever they stand', () => {
  for (const x of [0.85, 1.3, 1.7]) {
    const sim = near(fight('sohrab'), x), side = () => { const [a, b] = sim.snapshot().p; return Math.sign(b.x - a.x); }, was = side();
    run(sim, [[D, 4], [DB, 2], [B, 2], [btn(B, BTN.FP), 2]]);
    assert.equal(sim.snapshot().p[0].mv, 'vault');
    run(sim, [[N, 60]]);
    assert.equal(side(), -was, 'from ' + x); assert.ok(lost(sim) > 5, 'hits from ' + x);
    run(sim, [[N, 40]]);
    const [a, b] = sim.snapshot().p; assert.equal(a.f, Math.sign(b.x - a.x)); assert.ok(Math.abs(a.x) <= 4.6);
  }
});

test('sohrab: nothing that flies gets through the wind wheel', () => {
  const shot = (wheel) => {
    const sim = near(fight('sohrab', 'frost'), 3.4), keys = wheel ? [[N, 14], [B, 3], [N, 2], [F, 2], [btn(F, BTN.BP), 2], [N, 70]] : [[N, 93]];
    let hit = 0, flew = false, k = 0;
    const ice = [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FP), 2], [N, 200]].flatMap(([i, n]) => Array(n).fill({ x: -i.x || 0, y: i.y, b: i.b || 0 }));
    for (const [i, n] of keys) for (let j = 0; j < n; j++) { sim.step(1 / 60, { a: i, b: ice[k++] }); const q = sim.snapshot(); flew ||= q.pr.length > 0; if (q.p[0].st === 'frozen') hit++; }
    return { hit, flew };
  };
  const without = shot(false), withIt = shot(true);
  assert.ok(without.flew && without.hit > 0); assert.ok(withIt.flew); assert.equal(withIt.hit, 0);
});

test('sohrab: up on the spear like a banner, once and a half round, flung off the shaft; 13 in all, with the rival on the other side', () => {
  for (const o of [{}, { index: 1 }, { wall: 1 }, { wall: -1 }]) {
    const { shots, end } = o.index ? grabRun('ember', 'sohrab', o) : grabRun('sohrab', 'ember', o), me = o.index || 0, hp = [];
    for (const s of shots) if (hp.at(-1) !== s.p[1 - me].hp) hp.push(s.p[1 - me].hp);
    assert.deepEqual(hp, [100, 98, 87], JSON.stringify(o));
    const first = Math.sign(shots[0].p[1 - me].x - shots[0].p[me].x), last = Math.sign(end.p[1 - me].x - end.p[me].x);
    assert.equal(last, -first, JSON.stringify(o));
    assert.ok(shots.every((s) => s.p.every((p) => Math.abs(p.x) <= 4.61)), 'nobody leaves the arena ' + JSON.stringify(o));
  }
});
