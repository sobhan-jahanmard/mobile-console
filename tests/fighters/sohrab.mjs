// sohrab: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/sohrab.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS, PROJ, moveData } from '../../games/duel/sim.js';
import { SEEN } from '../../games/duel/roster/seen.js';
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

// the rival strikes, he raises the guard just before it lands
function countered(foe, press, x = 0.95) {
  const sim = near(fight('sohrab', foe), x), seen = [], hit = moveData(foe, 'jab').s;
  for (let i = 0; i < 260; i++) {
    sim.step(1 / 60, { b: i < 2 ? press : N, a: i >= hit - 3 && i < hit + 3 ? btn(N, BTN.BLOCK) : N });
    seen.push(sim.snapshot());
  }
  return seen;
}
test('sohrab: the counter is five thrusts, the fifth lifts the rival off the floor, and they come down on the other side', () => {
  for (const foe of ['kaveh', 'rostam', 'frost', 'ember', 'shadow']) {
    const shots = countered(foe, btn(N, BTN.FP)), hp = [], start = shots[0].p, end = shots.at(-1).p;
    for (const s of shots) if (hp.at(-1) !== s.p[1].hp) hp.push(s.p[1].hp);
    assert.deepEqual(hp, [100, 98.5, 97, 95.5, 94, 91.5, 89], foe);
    assert.ok(shots.some((s) => s.p[0].st === 'throwing' && s.p[0].mv === 'riposte') && !shots.some((s) => s.p[1].st === 'fly'), foe);
    assert.equal(Math.sign(end[1].x - end[0].x), -Math.sign(start[1].x - start[0].x), foe); assert.equal(end[0].hp, 100);
    assert.ok(shots.every((s) => s.p.every((p) => Math.abs(p.x) <= 4.61)), 'nobody leaves the arena');
  }
});

test('sohrab: after the finisher the rival stays where the spear has put him down', () => {
  const sim = near(fight('sohrab', 'ember'), 0.95); sim._debugMeter(0, 200);
  run(sim, [[btn(N, BTN.POWER), 2]]); let scene = false, n = 0, x = null;
  for (let i = 0; i < 520 && n < 25; i++) {
    sim.step(1 / 60, {}); const s = sim.snapshot(); scene ||= !!s.cin;
    if (!scene || s.cin) continue;
    n++; x ??= s.p.map((p) => p.x);
    assert.ok(['down', 'getup'].includes(s.p[1].st) && s.p[1].y === 0, `${s.p[1].st} at ${s.p[1].y}`);
    s.p.forEach((p, k) => assert.ok(Math.abs(p.x - x[k]) < 0.06, 'nobody slides'));
  }
  assert.ok(n >= 25); assert.equal(lost(sim), 30);
});

test('sohrab: back + 1 reaches half as far again as it did (1.85 m), and the string still follows from there', () => {
  const far = Math.max(CHARS.sohrab.moves.poke.reach[1], SEEN.sohrab.poke[0]);
  assert.ok(far >= 1.85 * 1.5 && SEEN.sohrab.poke[0] >= 2.65, `${far} and ${SEEN.sohrab.poke[0]}`);
  for (const [last, b] of [['poke3', 'FP'], ['topple', 'BK']]) {
    const sim = near(fight('sohrab', 'frost'), 2.95), M = CHARS.sohrab.moves, hp = [];
    const step = (k, n) => { for (let i = 0; i < n; i++) { sim.step(1 / 60, { a: k }); const v = sim.snapshot().p[1].hp; if (hp.at(-1) !== v) hp.push(v); } };
    step(btn(B, BTN.FP), 2); step(N, M.poke.s + 4); step(btn(N, BTN.FP), 2); step(N, M.poke2.s + 4); step(btn(N, BTN[b]), 2); step(N, M[last].s + 14);
    assert.equal(hp.length, 4, `${last}: ${hp}`);
  }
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

test('sohrab: nothing that flies gets through the wind wheel, whoever throws it, from the front or from above; and it is a blow itself', () => {
  const flip = (i) => ({ x: -i.x || 0, y: i.y, b: i.b || 0 }), throws = [];
  for (const [ch, C] of Object.entries(CHARS)) for (const q of C.specials) if (!q.air && q.btn && (C.moves[q.move].proj || C.moves[q.move].cast)) throws.push([ch, q]);
  assert.ok(throws.length >= 8);
  const motion = { DF: [[D, 4], [DF, 2], [F, 2]], BF: [[B, 3], [N, 2], [F, 2]], DB: [[D, 4], [DB, 2], [B, 2]] };
  let stopped = 0;
  for (const [ch, q] of throws) for (const x of [2.2, 3.4]) {
    const shot = (from) => {      // he turns the wheel from this frame on; null: he only stands there
      const sim = near(fight('sohrab', ch), x), last = q.motion === 'DB' ? B : F, keys = [...motion[q.motion], [btn(last, q.btn), 2], [N, 150]].flatMap(([i, n]) => Array(n).fill(flip(i)));
      const mine = from === null ? [] : [...Array(from).fill(N), ...[...motion.BF, [btn(F, BTN.BP), 2]].flatMap(([i, n]) => Array(n).fill(i))], out = { at: -1, wheel: [] };
      for (let k = 0; k < 130; k++) {
        const was = sim.snapshot(); sim.step(1 / 60, { a: mine[k] || N, b: keys[k] || N }); const s = sim.snapshot(), me = s.p[0];
        if (me.mv === 'wheel' && me.st === 'atk') out.wheel.push(k);
        if (out.at < 0 && was.pr.some((p) => p.o === 1) && (me.hp < was.p[0].hp || me.st === 'frozen')) { out.at = k; out.t = was.p[0].mv === 'wheel' ? was.p[0].t : null; }
      }
      return out;
    };
    const hit = shot(null).at; if (hit < 0) continue;      // this one does not come here
    for (const early of [10, 25, 45]) {      // the shot arrives early, in the middle and late in the wheel
      const from = hit - early - 9; if (from < 0) continue;
      const r = shot(from); if (!r.wheel.length) continue;
      assert.ok(r.at < 0 || r.t === null, `${ch} ${q.move} from ${x} m got through on frame ${r.t}`); stopped++;
    }
  }
  assert.ok(stopped >= 12, 'only ' + stopped);
  const sim = near(fight('sohrab'), 1); run(sim, [[B, 3], [N, 2], [F, 2], [btn(F, BTN.BP), 2], [N, 70]]); assert.ok(lost(sim) >= CHARS.sohrab.moves.wheel.dmg);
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
