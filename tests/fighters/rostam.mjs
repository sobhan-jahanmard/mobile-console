// rostam: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/rostam.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, CHARS, PROJ, moveData } from '../../games/duel/sim.js';
import { SCENES } from '../../games/duel/scenes.js';
import { N, F, B, D, DF, DB, btn, fight, run, walkIn, UP, near, lost } from './kit.mjs';

test('rostam: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'hook']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'topple']],
    [[S(N, 'BP'), S(N, 'FP')], ['cross', 'crossEnd']],
    [[S(N, 'FK'), S(N, 'BK')], ['kick', 'round']],
    [[S(B, 'FP'), S(N, 'FP')], ['backhand', 'backhand2']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BK')], ['backhand', 'backhand2', 'topple']],
    [[S(F, 'BP'), S(N, 'BP')], ['crusher', 'crusherEnd']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'stepEnd']],
    [[S(B, 'FK'), S(N, 'BP')], ['shin', 'hook']],
  ];
  assert.equal(strings.length, CHARS.rostam.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('rostam'), 0.95);
    assert.deepEqual(run(sim, presses.flatMap((p) => { const m = CHARS.rostam.moves[want[presses.indexOf(p)]]; return [[p, 2], [N, m.s + 4]]; }).concat([[N, 34]])), want);
  }
  const specials = [[[D, DF, F], 'FP', 'boulder'], [[B, N, F], 'FP', 'lion'], [[D, DF, F], 'BP', 'skybreak'], [[D, DF, F], 'FK', 'stamp'], [[B, N, F], 'BP', 'circle'], [[D, DB, B], 'FP', 'roar'], [[D, DB, B], 'BP', 'quake']];
  assert.equal(CHARS.rostam.specials.length, specials.length + 2);
  assert.deepEqual(run(fight('rostam'), [[D, 3], [UP, 2], [N, 110]]), ['skyfall']);
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('rostam'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 90]]), [want]);
  assert.deepEqual(run(fight('rostam'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['mountain']);
});

test('rostam: a bigger body is hit from further away, and high blows still pass over him when he ducks', () => {
  const jab = (d, x, other = N) => { const sim = near(fight('kaveh', d), x), [a, b] = sim.snapshot().p; run(sim, [[btn(N, BTN.FP), 2], [N, 14]], other); return lost(sim) ? b.x - a.x : 0; };
  // the furthest distance at which a jab still lands
  const far = (d) => Math.max(...Array.from({ length: 40 }, (_, i) => jab(d, 1.15 + i * 0.02)));
  assert.ok(far('rostam') > far('frost') + 0.03, far('rostam') + ' ' + far('frost'));
  assert.equal(jab('rostam', 1.0, D), 0);
  const sim = near(fight('rostam', 'rostam'), 0.5); run(sim, [[N, 4]]);
  const [a, b] = sim.snapshot().p; assert.ok(Math.abs(a.x - b.x) > 0.95, String(Math.abs(a.x - b.x)));
});

test('rostam: every blow that bursts into gold is a move he has, and his kicks carry none', async () => {
  const { GOLDEN } = await import('../../games/duel/rostam.js'), moves = CHARS.rostam.moves;
  for (const mv of GOLDEN) assert.ok(moves[mv] || mv === 'throw', mv);
  for (const mv of ['kick', 'round', 'lowkick', 'shin', 'tread', 'akick']) assert.ok(!GOLDEN.has(mv), mv);
});

test('rostam: nothing that flies gets through his roar', () => {
  const shot = (roar) => {
    const sim = near(fight('rostam', 'frost'), 3.4), keys = roar ? [[N, 14], [D, 4], [DB, 2], [B, 2], [btn(B, BTN.FP), 2], [N, 70]] : [[N, 94]];
    let hit = 0, flew = false, k = 0;
    const ice = [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FP), 2], [N, 200]].flatMap(([i, n]) => Array(n).fill({ x: -i.x || 0, y: i.y, b: i.b || 0 }));
    for (const [i, n] of keys) for (let j = 0; j < n; j++) { sim.step(1 / 60, { a: i, b: ice[k++] }); const q = sim.snapshot(); flew ||= q.pr.length > 0; if (q.p[0].st === 'frozen') hit++; }
    return { hit, flew };
  };
  const without = shot(false), withIt = shot(true);
  assert.ok(without.flew && without.hit > 0); assert.ok(withIt.flew); assert.equal(withIt.hit, 0);
});

test('rostam: lifted over his head and thrown down, 14 in all', () => {
  const sim = fight('rostam'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = [];
  for (let i = 0; i < 190; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing' && seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 97, 86], JSON.stringify(seen));
});

test('rostam: the boulder crosses the whole arena, and it can be stepped over by a jump', () => {
  const m = CHARS.rostam.moves.boulder, { speed, life } = PROJ.boulder;
  assert.ok(speed * life / 60 >= 9.4, String(speed * life / 60));
  const throwIt = (foe) => {
    const sim = near(fight('rostam', 'frost'), 5.5), keys = [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FP), 2], [N, 100]]; let k = 0, seen = 0, stunned = false;
    for (const [i, n] of keys) for (let j = 0; j < n; j++) { sim.step(1 / 60, { a: i, b: foe(k++) }); const q = sim.snapshot(); seen += q.pr.some((p) => p.k === 'boulder'); stunned ||= ['hit', 'fly', 'down'].includes(q.p[1].st); }
    return { seen, stunned, lost: lost(sim) };
  };
  const stood = throwIt(() => N), jumped = throwIt((k) => (k >= 10 + m.s + 12 && k < 10 + m.s + 15 ? UP : N));
  assert.ok(stood.seen > 15 && stood.stunned && stood.lost >= 8, JSON.stringify(stood)); assert.equal(jumped.lost, 0, JSON.stringify(jumped));
});

test('rostam: a guard raised at the last moment catches the blow and answers with the forehead', () => {
  const sim = near(fight('rostam', 'frost'), 0.95), s = moveData('frost', 'jab').s, seen = new Set();
  for (let i = 0; i < 80; i++) { sim.step(1 / 60, { a: i >= s - 2 ? btn(N, BTN.BLOCK) : N, b: i < 2 ? btn(N, BTN.FP) : N }); seen.add(sim.snapshot().p[0].mv); }
  const [a, b] = sim.snapshot().p; assert.ok(seen.has('riposte'), [...seen].join()); assert.equal(a.hp, 100); assert.equal(b.hp, 100 - CHARS.rostam.moves.riposte.dmg);
});

test('rostam: he turns in one place under the rival, and the rival comes down on the other side', () => {
  const sim = fight('rostam'); walkIn(sim); run(sim, [[btn(N, BTN.THROW), 2]]);
  const at = []; let side = 0, end = 0;
  for (let i = 0; i < 190; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st !== 'throwing') continue; if (!side) side = Math.sign(d.x - a.x); if (a.t > 46 && a.t < 112) at.push(a.x); end = d.x - a.x; }
  assert.ok(Math.max(...at) - Math.min(...at) < 0.12, String(Math.max(...at) - Math.min(...at))); assert.ok(end * side < -1.8, String(end));
});

// One move of his from a distance, while the rival does something: what became of both
function play(keys, { gap = 1, foe = 'frost', wall = 0, rival = () => N, frames = 150 } = {}) {
  const sim = near(fight('rostam', foe), gap), list = keys.flatMap(([i, n]) => Array(n).fill(i)), out = { high: 0, far: 0, seen: new Set(), cin: [] };
  if (wall) for (let i = 0; i < 300; i++) sim.step(1 / 60, { a: { x: wall, y: 0, b: 0 }, b: { x: wall, y: 0, b: 0 } });
  const [p] = sim.snapshot().p;
  if (keys.some(([i]) => i.b === BTN.POWER)) sim._debugMeter(0, 200);
  for (let i = 0; i < frames; i++) {
    sim.step(1 / 60, { a: list[i] || N, b: rival(i, out.at || 0) }); const s = sim.snapshot(), [a, b] = s.p;
    out.high = Math.max(out.high, a.y); out.seen.add(b.st); out.at = a.st === 'atk' ? a.t : 0; if (!s.cin && !out.cin.length) out.far = Math.max(out.far, Math.abs(a.x - p.x));
    if (s.cin) out.cin.push(structuredClone(s)); else if (out.cin.length && !out.end) out.end = structuredClone(s);
  }
  out.lost = lost(sim); out.sim = sim; return out;
}
const FALL = [[D, 3], [UP, 2]], CALL = [[btn(N, BTN.POWER), 2]];

test('rostam: he leaps out of the picture and comes down on the head of the rival, wherever that one is', () => {
  const { dmg, s } = CHARS.rostam.moves.skyfall;
  for (const gap of [0.9, 2.5, 5]) for (const foe of ['frost', 'zahhak']) { const r = play(FALL, { gap, foe }); assert.equal(r.lost, dmg, `${foe} at ${gap}`); assert.ok(r.high > 5, String(r.high)); }
  for (const wall of [1, -1]) assert.equal(play(FALL, { wall }).lost, dmg, 'at the wall ' + wall);
  assert.equal(play(FALL, { gap: 1.5, rival: () => B }).lost, dmg, 'who only walks is found');
  assert.equal(play(FALL, { gap: 1.5, rival: () => D }).lost, dmg, 'ducking does not help');
  assert.ok(play(FALL, { gap: 1.5, rival: () => btn(N, BTN.BLOCK) }).lost <= 3, 'a guard holds');
  const dash = play(FALL, { gap: 1.5, rival: (i, at) => (at >= s - 12 && at < s - 9 || at >= s - 6 && at < s - 3 ? F : N) }); assert.equal(dash.lost, 0, 'a dash at the last moment gets away');
});

test('rostam: Rakhsh comes to the one he is called on, near and far, and Rostam does not take a step', () => {
  const S = SCENES.rostam, G = S.from[0], M = CHARS.rostam.moves.ult;
  for (const o of [{ gap: 1 }, { gap: 3 }, { gap: 6 }, { wall: 1 }, { wall: -1 }, { gap: 1, foe: 'zahhak' }]) {
    const r = play(CALL, { ...o, frames: 420 }), name = JSON.stringify(o), first = r.cin[0], last = r.cin.at(-1), f = first?.cin.f;
    assert.ok(first, name + ': no scene'); assert.ok(r.far < 0.05, `${name}: he walked ${r.far} m`); assert.equal(r.lost, S.blow.dmg, name);
    assert.ok(first.cin.d >= G - 1e-6, name); assert.ok(Math.abs(first.p[1].x - first.p[0].x) >= G - 0.02, name);
    for (const s of r.cin) { assert.ok(Math.abs(s.p[0].x) <= 4.61 && Math.abs(s.p[1].x) <= 4.61, name); assert.ok(Math.abs(s.p[0].x - first.p[0].x) < 1e-6, name + ': he moves in the scene'); }
    assert.ok(Math.abs((last.p[1].x - last.p[0].x) * f - 1.9) < 0.02, `${name}: lies ${(last.p[1].x - last.p[0].x) * f} m away`);
    assert.equal(r.end.p[1].pn, 2, name + ': the head towards Rostam'); assert.equal(r.end.p[1].f, -f, name);
  }
  const held = play(CALL, { gap: 2, rival: () => btn(N, BTN.BLOCK) }); assert.equal(held.cin.length, 0); assert.equal(held.lost, 8, 'a guard stops the horse');
  const over = play(CALL, { gap: 2, rival: (i, at) => (at >= M.s - 20 && at < M.s - 17 ? UP : N) }); assert.equal(over.cin.length, 0); assert.equal(over.lost, 0, 'and a jump clears him');
});
