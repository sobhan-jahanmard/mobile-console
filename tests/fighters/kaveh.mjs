// kaveh: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/kaveh.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, btn, fight, run, walkIn, UP, near, lost, grabRun } from './kit.mjs';

test('kaveh: every string of the move list, and every special', () => {
  const S = (d, b, wait = 12) => [btn(d, BTN[b]), wait];
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'hook']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BP')], ['jab', 'cross', 'hook']],
    [[S(N, 'BP'), S(N, 'FP'), S(N, 'BP')], ['cross', 'crossJab', 'crossEnd']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'FP')], ['tap', 'tap2', 'tapEnd']],
    [[S(F, 'BP', 22), S(N, 'BP')], ['mallet', 'malletEnd']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'stepEnd']],
    [[S(N, 'FK'), S(N, 'BK')], ['kick', 'round']],
    [[S(B, 'FK'), S(N, 'BP')], ['shin', 'hook']],
  ];
  assert.equal(strings.length, CHARS.kaveh.routes.length);
  for (const [presses, want] of strings) assert.deepEqual(run(near(fight('kaveh'), 0.85), presses.flatMap(([p, w]) => [[p, 2], [N, w]]).concat([[N, 30]])), want);
  const specials = [[[D, DF, F], 'FP', 'hurl'], [[B, N, F], 'FP', 'lance'], [[D, DF, F], 'BP', 'quake'], [[B, N, F], 'BP', 'ram'], [[D, DF, F], 'BK', 'mill'], [[D, DB, B], 'BP', 'temper']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('kaveh'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 90]]), [want]);
  assert.deepEqual(run(fight('kaveh'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['dropforge']);
});

test('kaveh: the wave of the hammer trips a standing guard, a low guard stops it', () => {
  const after = (other) => { const sim = near(fight('kaveh'), 2.4); run(sim, [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.BP), 2], [N, 60]], other); return sim; };
  assert.ok(lost(after(btn(N, BTN.BLOCK))) > 4, 'standing guard');
  assert.ok(lost(after(btn(D, BTN.BLOCK))) < 3, 'low guard');
});

test('kaveh: the spear of the Derafsh leaves his hand and flies across the arena', () => {
  const sim = near(fight('kaveh'), 3.4), m = CHARS.kaveh.moves.hurl;
  run(sim, [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FP), 2]]);
  let born = 0, hit = 0;
  for (let i = 0; i < 90 && !hit; i++) { sim.step(1 / 60, {}); const s = sim.snapshot(); if (!born && s.pr.length) { born = s.p[0].t; assert.equal(s.pr[0].k, 'derafsh'); } if (s.p[1].hp < 100) hit = i; }
  assert.ok(Math.abs(born - m.s) <= 1, String(born)); assert.ok(hit);
});

test('kaveh: the spear of the Derafsh reaches with its whole length, further than any other blow of his body, and a guard stops it', () => {
  const thrust = (gap, other) => { const sim = near(fight('kaveh'), gap); run(sim, [[B, 4], [N, 2], [F, 2], [btn(F, BTN.FP), 2], [N, 50]], other); return lost(sim); };
  assert.ok(thrust(2.5) > 5, 'far'); assert.ok(thrust(0.9) > 5, 'near'); assert.equal(thrust(3.1), 0, 'too far'); assert.ok(thrust(2.5, btn(N, BTN.BLOCK)) < 2, 'guard');
});

test('kaveh: a guard raised at the last moment rings, and the haft comes up under the chin', () => {
  const sim = near(fight('kaveh', 'frost'), 0.85), jab = CHARS.frost.moves.jab;
  run(sim, [[N, jab.s - 1]], btn(N, BTN.FP));
  const moves = run(sim, [[btn(N, BTN.BLOCK), 4], [N, 30]]), [a, b] = sim.snapshot().p;
  assert.deepEqual(moves, ['riposte']); assert.equal(a.hp, 100); assert.ok(b.hp <= 92.01, String(b.hp));
});

test('kaveh: laid on the anvil, two light blows and the third sends them off', () => {
  const sim = fight('kaveh'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = []; let end = null;
  for (let i = 0; i < 260; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing') { end = [a.x, d.x]; if (seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); } }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 96, 95, 93, 86], JSON.stringify(seen));
  assert.ok(end[0] - end[1] > 2.4, 'on the other side, and far off');
});

test('kaveh: back + 2 sends them up with the head of the hammer, down + 4 is slower than down + 3 and sweeps them off their feet', () => {
  const up = near(fight('kaveh'), 0.9); run(up, [[btn(B, BTN.BP), 2], [N, 14]]); let top = 0;
  for (let i = 0; i < 40; i++) { up.step(1 / 60, {}); top = Math.max(top, up.snapshot().p[1].y); }
  assert.ok(top > 0.6, String(top));
  const M = { ...CHARS.kaveh.moves }; assert.ok(M.sweep.s >= M.lowkick.s * 2);
  const low = near(fight('kaveh'), 1.2); run(low, [[D, 10], [btn(D, BTN.BK), 2], [D, 34]]);
  assert.equal(low.snapshot().p[1].st, 'down');
});

test('kaveh: the salto goes backwards over him onto the anvil, never jumps, and takes 14', () => {
  for (const index of [0, 1]) for (const wall of [0, 1, -1]) {
    const { shots, end } = grabRun(...(index ? ['rostam', 'kaveh'] : ['kaveh', 'rostam']), { index, wall }), me = index, foe = 1 - index, side = index ? -1 : 1;
    const at = (t) => shots.find((s) => s.p[me].t === t).p, gap = (t) => (at(t)[foe].x - at(t)[me].x) * side;
    assert.ok(gap(14) > 0.4 && gap(52) < -0.8 && Math.abs(gap(52) - gap(130)) < 0.12, `${index} ${wall}: ${gap(14)} ${gap(52)}`);
    for (let i = 1; i < shots.length; i++) for (const k of [0, 1]) assert.ok(Math.abs(shots[i].p[k].x - shots[i - 1].p[k].x) < 0.16 && Math.abs(shots[i].p[k].x) <= 4.6 + 1e-9, `frame ${shots[i].p[me].t}`);
    assert.equal(end.p[foe].hp, 86); assert.equal(end.p[foe].st, 'down');
  }
});
