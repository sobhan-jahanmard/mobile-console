// dancer: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/dancer.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS } from '../../games/duel/sim.js';
import { N, F, B, D, DF, btn, fight, run, walkIn, UP, near, lost } from './kit.mjs';

test('dancer: every string of the move list', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'twirl']],
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'hook']],
    [[S(N, 'BP'), S(N, 'FP'), S(N, 'BP')], ['cross', 'crossJab', 'crossEnd']],
    [[S(N, 'BP'), S(N, 'BK'), S(N, 'BK')], ['cross', 'round', 'twirl']],
    [[S(N, 'FK'), S(N, 'FK'), S(N, 'BP')], ['kick', 'kick2', 'shinRise']],
    [[S(N, 'BK'), S(N, 'BK')], ['round', 'twirl']],
    [[S(B, 'FP'), S(N, 'BK'), S(N, 'FK')], ['arc', 'arcKick', 'arcEnd']],
    [[S(B, 'FP'), S(N, 'BK'), S(N, 'BP')], ['arc', 'arcKick', 'shinRise']],
    [[S(F, 'BP'), S(N, 'FP'), S(N, 'FP')], ['crown', 'jab', 'jab2']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'stepEnd']],
    [[S(F, 'BK'), S(N, 'BP'), S(N, 'BP')], ['shin', 'shinHand', 'shinRise']],
    [[S(D, 'BK'), S(N, 'BK')], ['qlow', 'twirl']],
  ];
  assert.equal(strings.length, CHARS.dancer.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('dancer'), 0.85);
    assert.deepEqual(run(sim, presses.flatMap((p) => [[p, 2], [N, p.x > 0 && p.b === BTN.BP ? 18 : 11]]).concat([[N, 30]])), want);
  }
});

test('dancer: the rolling ring trips a standing guard, a low guard stops it, and a jump clears it', () => {
  const roll = [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FP), 2]];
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

test('dancer: the grab hurts on the spin and on the floor, never before', () => {
  const sim = fight('dancer'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = [];
  for (let i = 0; i < 140; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing' && seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 91, 86], JSON.stringify(seen));
  assert.ok(seen[1][0] >= 40 && seen[2][0] >= 60);
});
