// dancer: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/dancer.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, btn, fight, run, walkIn, UP, near, lost, grabRun } from './kit.mjs';

test('dancer: every string of the move list', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'twirl']],
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'hook']],
    [[S(N, 'BP'), S(N, 'FP'), S(N, 'BP')], ['cross', 'crossJab', 'crossEnd']],
    [[S(N, 'BP'), S(N, 'BK'), S(N, 'BK')], ['cross', 'round', 'twirl']],
    [[S(N, 'FK'), S(N, 'FK'), S(N, 'BP')], ['kick', 'kick2', 'lift']],
    [[S(N, 'BK'), S(N, 'BK')], ['round', 'twirl']],
    [[S(B, 'FP'), S(N, 'BK'), S(N, 'FK')], ['arc', 'arcKick', 'arcEnd']],
    [[S(B, 'FP'), S(N, 'BK'), S(N, 'BP')], ['arc', 'arcKick', 'lift']],
    [[S(F, 'BP'), S(N, 'FP'), S(N, 'FP')], ['crown', 'jab', 'jab2']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'stepEnd']],
    [[S(F, 'BK'), S(N, 'BP'), S(N, 'BP')], ['shin', 'shinHand', 'lift']],
    [[S(D, 'BK'), S(N, 'BK')], ['qlow', 'twirl']],
  ];
  assert.equal(strings.length, CHARS.dancer.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('dancer'), 0.85);
    assert.deepEqual(run(sim, presses.flatMap((p) => [[p, 2], [N, p.x > 0 && p.b === BTN.BP ? 18 : 11]]).concat([[N, 30]])), want);
  }
});

test('dancer: the rolling ring trips a standing guard, a low guard stops it, and a jump clears it', () => {
  const roll = [[D, 4], [DB, 2], [B, 2], [btn(B, BTN.FP), 2]];
  const after = (other) => { const sim = near(fight('dancer'), 2.6); run(sim, [...roll, [N, 60]], other); return sim; };
  assert.ok(lost(after(btn(N, BTN.BLOCK))) > 4, 'standing guard');
  assert.ok(lost(after(btn(D, BTN.BLOCK))) < 2, 'low guard');
  const sim = near(fight('dancer'), 2.6);
  run(sim, [...roll, [N, 12]]);
  let hoops = 0;
  for (let i = 0; i < 90; i++) { const s = sim.snapshot(), h = s.pr.find((q) => q.k === 'hoop'); if (h) hoops++; sim.step(1 / 60, { b: h && Math.abs(h.x - s.p[1].x) < 1.5 ? UP : N }); }
  assert.ok(hoops > 5 && lost(sim) === 0, 'jumped over, lost ' + lost(sim));
});

test('dancer: the flying ring can hit on its way out and on its way back', () => {
  const sim = near(fight('dancer'), 2.2);
  run(sim, [[B, 4], [N, 1], [F, 2], [btn(F, BTN.FP), 2]]);
  const drops = []; let hp = 100;
  for (let i = 0; i < 90; i++) { sim.step(1 / 60, {}); const q = sim.snapshot().p[1]; if (q.hp < hp) { drops.push(i); hp = q.hp; } }
  assert.equal(drops.length, 2, 'hits at ' + drops);
});

test('dancer: the flat ring flies across the whole arena and only one is in the air at a time', () => {
  const sim = near(fight('dancer'), 1.2);
  for (let i = 0; i < 400; i++) sim.step(1 / 60, { a: B, b: F });       // both back to the walls
  const hp = sim.snapshot().p[1].hp, throwIt = [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FP), 2]];
  run(sim, throwIt);
  const xs = []; let most = 0;
  for (let i = 0; i < 100; i++) { sim.step(1 / 60, {}); const pr = sim.snapshot().pr; most = Math.max(most, pr.length); if (pr[0]) xs.push(pr[0].x); }
  assert.ok(most === 1 && xs.at(-1) - xs[0] > 6 && sim.snapshot().p[1].hp < hp, `${xs[0]} → ${xs.at(-1)}`);
  assert.ok(CHARS.dancer && xs.every((x, i) => !i || Math.abs(x - xs[i - 1] - 9.2 / 60) < 1e-6 || x === xs[i - 1]), 'a straight, even flight');
});

test('dancer: the waltz hurts in the dip, when the ring closes, at the throw and on the floor, and ends on the other sides', () => {
  const { shots, end } = grabRun('dancer', 'ember'), seen = [], G = CHARS.dancer.grab;
  for (const { p: [a, d] } of shots) if (seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]);
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 98, 94, 91, 86], JSON.stringify(seen));
  assert.ok(seen[1][0] >= 60 && seen.at(-1)[0] > G.release);
  assert.ok(end.p[0].x > end.p[1].x + 1.5 && end.p[0].f === -1 && end.p[1].f === 1, 'the partner lies on the other side');
  // Nobody slides or jumps, in the middle of the arena and next to both walls
  for (const wall of [0, 1, -1]) for (const index of [0, 1]) {
    const S = grabRun(index ? 'frost' : 'dancer', index ? 'dancer' : 'frost', { index, wall }).shots;
    assert.equal(S.at(-1).p[index].t, G.len - 1, 'it lasts as long as its clips');
    S.forEach((s, i) => { for (const k of [0, 1]) { assert.ok(Math.abs(s.p[k].x) <= 4.6 + 1e-9); if (i) assert.ok(Math.hypot(s.p[k].x - S[i - 1].p[k].x, s.p[k].z - S[i - 1].p[k].z) < 0.15, `wall ${wall} frame ${s.p[k].t}`); } });
  }
});

test('dancer: a guard raised at the last moment turns the blow into the ring round the neck', () => {
  let answered = 0;
  for (let wait = 0; wait < 14 && !answered; wait++) {
    const sim = near(fight('dancer', 'ember'), 0.8);
    for (let i = 0; i < 60; i++) { sim.step(1 / 60, { a: i >= wait ? btn(N, BTN.BLOCK) : N, b: i < 2 ? btn(N, BTN.BP) : N }); if (sim.snapshot().p[0].mv === 'riposte' && sim.snapshot().p[0].st === 'atk') answered++; }
    if (answered) { run(sim, [[N, 30]]); assert.ok(lost(sim) >= 6 && sim.snapshot().p[0].hp === 100, 'lost ' + lost(sim)); }
  }
  assert.ok(answered, 'never answered');
});
