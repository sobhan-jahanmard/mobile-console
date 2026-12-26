// arash: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/arash.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS, PROJ, moveData } from '../../games/duel/sim.js';
import { N, F, B, D, DF, DB, btn, fight, lost, run, walkIn, UP, near } from './kit.mjs';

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

test('arash: the straight arrow and the low one fly from one end of the arena to the other, the great one through other shots', () => {
  for (const b of ['FP', 'FK']) {
    const sim = near(fight('arash'), 8.8); run(sim, [[D, 4], [DF, 2], [F, 2], [btn(F, BTN[b]), 2], [N, 110]]);
    assert.ok(sim.snapshot().p[1].hp < 100, b);
  }
  assert.ok(PROJ.dawnarrow.pierce);
});

test('arash: he runs in with the bow and hits from three metres', () => {
  const sim = near(fight('arash'), 3), x = sim.snapshot().p[0].x; run(sim, [[B, 4], [N, 2], [F, 2], [btn(F, BTN.FP), 2], [N, 50]]);
  assert.ok(sim.snapshot().p[1].hp < 100); assert.ok(sim.snapshot().p[0].x - x > 1.2);
});

test('arash: a guard at the last moment catches the arm in the string', () => {
  const play = (early) => {
    const sim = near(fight('ember', 'arash'), 0.9), at = 30 + moveData('ember', 'jab').s, seen = new Set();
    for (let i = 0; i < 110; i++) { sim.step(1 / 60, { a: i >= 30 && i < 32 ? btn(N, BTN.FP) : N, b: i >= at - early && i < at + 6 ? btn(N, BTN.BLOCK) : N }); const p = sim.snapshot().p[1]; if (p.st === 'atk') seen.add(p.mv); }
    return { hp: sim.snapshot().p.map((p) => p.hp), seen: [...seen] };
  };
  const late = play(3), early = play(20);
  assert.deepEqual(late.seen, ['riposte']); assert.equal(late.hp[0], 100 - Math.round(CHARS.arash.moves.riposte.dmg)); assert.equal(late.hp[1], 100);
  assert.deepEqual(early.seen, []); assert.equal(early.hp[0], 100);
});

test('arash: the rival becomes the arrow, 11 in all, flies across the arena and lies on the face', () => {
  const sim = fight('arash'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = [], place = {}; let face = 0;
  for (let i = 0; i < 230; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing') { place[a.t] = [a.x, d.x]; if (seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); } if (d.st === 'down') face |= d.pn; }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 98, 96, 93, 89], JSON.stringify(seen)); assert.ok(face);
  const [a, d] = sim.snapshot().p, fly = Math.abs(place[131][1] - place[112][1]);
  assert.ok(d.x < a.x, 'thrown over to the other side'); assert.ok(a.f === -1, 'he looks after them'); assert.ok(fly > 3, `flew ${fly.toFixed(2)} m`);
});

test('arash: L1 is a kick in the belly, two metres of stagger, three arrows at once, and the rival lands at the end of the arena', () => {
  for (const [foe, side] of [['ember', 0], ['rostam', 0], ['frost', -1], ['frost', 1]]) {
    const sim = near(fight('arash', foe), 0.95);
    if (side) { for (let i = 0; i < 260; i++) sim.step(1 / 60, { a: { x: side, y: 0, b: 0 }, b: { x: side, y: 0, b: 0 } }); near(sim, 0.95); }
    sim._debugMeter(0, 200);
    const gap = {}; let scene = false, down = 0;
    for (let i = 0; i < 420 && down < 20; i++) {
      sim.step(1 / 60, i < 2 ? { a: btn(N, BTN.POWER) } : {});
      const s = sim.snapshot(), [a, d] = s.p; scene ||= !!s.cin;
      if (s.cin) gap[s.cin.t] = Math.abs(d.x - a.x); else if (scene) { down++; assert.equal(d.st, 'down'); }
      assert.ok(s.p.every((p) => Math.abs(p.x) <= 4.61), 'nobody leaves the arena');
    }
    const who = `${foe}, wall ${side}`, [a, d] = sim.snapshot().p, far = gap[60] - gap[12];
    assert.equal(lost(sim), 30, who); assert.ok(far > 1.8 && far < 3, `${who}: staggered ${far.toFixed(2)} m`);
    assert.ok(Math.abs(d.x) > 4.5, `${who}: landed at ${d.x.toFixed(2)}`); assert.equal(Math.sign(d.x - a.x), a.f, who);
  }
});
