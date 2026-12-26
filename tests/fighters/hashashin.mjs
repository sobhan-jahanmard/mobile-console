// hashashin: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/hashashin.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BTN, CHARS } from '../../games/duel/sim.js';
import { grab, scene } from '../../games/duel/roster/hashashin.js';
import { N, F, B, D, DF, DB, btn, fight, run, UP, near, apart, specialInput, grabRun } from './kit.mjs';

test('hashashin: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'ribs']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'trip']],
    [[S(N, 'BP'), S(N, 'FP'), S(N, 'BK')], ['cross', 'fist', 'wheel']],
    [[S(N, 'BP'), S(N, 'BP')], ['cross', 'spring']],
    [[S(N, 'FK'), S(N, 'FK'), S(N, 'BK')], ['kick', 'kick2', 'wheel']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BK')], ['ribs', 'fist', 'trip']],
    [[S(B, 'FK'), S(N, 'BP')], ['shin', 'spring']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'wheel']],
    [[S(F, 'BP'), S(N, 'FP'), S(N, 'FP')], ['axe', 'jab', 'jab2']],
    [[S(N, 'BK'), S(N, 'BK')], ['round', 'trip']],
  ];
  assert.equal(strings.length, CHARS.hashashin.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('hashashin'), 0.95);
    assert.deepEqual(run(sim, presses.flatMap((p, i) => [[p, 2], [N, CHARS.hashashin.moves[want[i]].s + 4]]).concat([[N, 34]])), want);
  }
  const specials = [[[D, DF, F], 'FP', 'dagger'], [[B, N, F], 'FP', 'moon'], [[D, DF, F], 'BP', 'eagle'], [[D, DF, F], 'FK', 'under'], [[B, N, F], 'BP', 'vow'], [[D, DB, B], 'FP', 'smoke'], [[D, DB, B], 'BK', 'pounce']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('hashashin'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 100]]), [want]);
  assert.deepEqual(run(fight('hashashin'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['swoop']);
});

test('hashashin: the dagger flies over a rival who ducks, the vow cuts three times, the smoke brings him behind the rival', () => {
  const go = (motion, b, x, rival) => {
    const sim = near(fight('hashashin'), x), last = motion.at(-1); let hits = 0, hp = 100, k = 0, most = 0, side = 0;
    for (const [i, n] of [...motion.map((m, j) => [m, j ? 2 : 4]), [btn(last, BTN[b]), 2], [N, 70]]) for (let j = 0; j < n; j++) { sim.step(1 / 60, { a: i, b: k++ > 6 ? rival : N }); const q = sim.snapshot(); most = Math.max(most, q.pr.length); if (q.p[1].hp < hp) { hits++; hp = q.p[1].hp; } side ||= q.p[0].x > q.p[1].x; }
    return { hits, most, side };
  };
  const dagger = go([D, DF, F], 'FP', 2.6, N); assert.equal(dagger.hits, 1); assert.equal(dagger.most, 1);
  assert.equal(go([D, DF, F], 'FP', 2.6, { ...N, y: 1 }).hits, 0);
  assert.equal(go([B, N, F], 'BP', 1.0, N).hits, 3);
  const smoke = go([D, DB, B], 'FP', 1.6, N); assert.ok(smoke.side, 'he comes out behind the rival'); assert.equal(smoke.hits, 1);
});

test('hashashin: the dagger turns in the air from one end of the arena to the other', () => {
  const sim = fight('hashashin'), throwIt = CHARS.hashashin.specials.find((s) => s.move === 'dagger');
  apart(sim, 8.8); const [a, d] = sim.snapshot().p, gap = d.x - a.x;
  assert.ok(gap > 8.6, `only ${gap.toFixed(2)} m apart`);
  run(sim, [...specialInput(throwIt), [N, 120]]);
  assert.ok(sim.snapshot().p[1].hp < 100, 'it falls short');
});

test('hashashin: a guard at the last moment leads the arm past him, and both feet come up under the chin', () => {
  const jab = CHARS.hashashin.moves.jab.s, play = (early) => {
    const sim = near(fight('hashashin', 'hashashin'), 0.9), seen = new Set();
    for (let i = 0; i < 110; i++) {
      sim.step(1 / 60, { a: i >= 30 && i < 32 ? btn(N, BTN.FP) : N, b: i >= 30 + jab - early && i < 36 + jab ? btn(N, BTN.BLOCK) : N });
      const p = sim.snapshot().p[1]; if (p.st === 'atk') seen.add(p.mv);
    }
    return { hp: sim.snapshot().p.map((p) => p.hp), seen: [...seen] };
  };
  const late = play(3), early = play(20);
  assert.deepEqual(late.seen, ['riposte']); assert.equal(late.hp[0], 100 - CHARS.hashashin.moves.riposte.dmg); assert.equal(late.hp[1], 100);
  assert.deepEqual(early.seen, []);
});

test('hashashin: the noose, 12 in all: two turns round the neck, over to the other side, face down, from both sides and at both walls', () => {
  for (const o of [{}, { index: 1 }, { wall: 1 }, { wall: -1 }]) {
    const i = o.index || 0, { sim, shots, end } = i ? grabRun('rostam', 'hashashin', o) : grabRun('hashashin', 'rostam', o), all = shots.concat(end);
    assert.deepEqual([...new Set(all.map((s) => s.p[1 - i].hp))], [100, 99, 97, 93, 88], JSON.stringify(o));
    const side = (s) => Math.sign(s.p[1 - i].x - s.p[i].x);
    assert.equal(side(end), -side(shots[0]), 'the rival comes down on the other side');
    assert.ok(all.every((s) => s.p.every((p) => Math.abs(p.x) <= 4.61)), 'nobody goes through the wall');
    let face = 0; for (let k = 0; k < 30; k++) { sim.step(1 / 60, {}); const d = sim.snapshot().p[1 - i]; if (d.st === 'down') face |= d.pn; }
    assert.ok(face, 'face down');
  }
});

// A match with him on either side. keys: [what he holds, frames], x counted toward the rival at the start
const asSide = (i, foe) => {
  const sim = i ? fight(foe, 'hashashin') : fight('hashashin', foe), me = 'ab'[i], other = 'ba'[i], s = i ? -1 : 1, turn = (v) => ({ ...v, x: v.x * s });
  return { sim, p: () => { const p = sim.snapshot().p; return [p[i], p[1 - i]]; }, go: (n, mine = N, his = N) => { for (let k = 0; k < n; k++) sim.step(1 / 60, { [me]: turn(mine), [other]: turn(his) }); }, s };
};
const press = (m, sp, b) => { for (const [v, n] of sp) m.go(n, v); m.go(2, btn(sp.at(-1)[0], b)); };
const BACK = [[D, 3], [DB, 2], [B, 2]];

test('hashashin: the smoke reaches him across the whole arena, and he comes out on the other side, also of a rival at the wall', () => {
  for (const i of [0, 1]) for (const [place, mine, his] of [['far apart', B, F], ['rival at his wall', N, F], ['both in the corner', F, F], ['his own back to the wall', B, B]]) {
    const m = asSide(i, 'rostam'); m.go(300, mine, his); m.go(4);
    const [a, d] = m.p(), was = Math.sign(a.x - d.x);
    press(m, BACK, BTN.FP);
    let hit = null; for (let k = 0; k < 60 && !hit; k++) { m.go(1); const [p, q] = m.p(); if (q.hp < 100) hit = [p.x, q.x]; }
    assert.ok(hit, `${place}: he hits`); assert.equal(Math.sign(hit[0] - hit[1]), -was, `${place}: from the other side`);
  }
});

test('hashashin: the eagle: both daggers in the chest, he sits on it and rolls over to the other side; a guard stops all of it', () => {
  for (const i of [0, 1]) for (const wall of [0, 1, -1]) for (const foe of ['frost', 'rostam']) {
    const m = asSide(i, foe); if (wall) m.go(260, wall > 0 ? F : B, wall > 0 ? F : B);
    for (let k = 0; k < 200; k++) { const [a, d] = m.p(), gap = Math.abs(a.x - d.x) - 1.5; if (Math.abs(gap) < 0.06) break; wall > 0 ? m.go(1, gap > 0 ? F : B) : m.go(1, N, gap > 0 ? B : F); }
    m.go(6);
    const [a, d] = m.p(), was = Math.sign(a.x - d.x); let sat = 0, far = 0;
    press(m, BACK, BTN.BK);
    for (let k = 0; k < 190; k++) { m.go(1); const [p, q] = m.p(); if (p.st === 'throwing') sat++; far = Math.max(far, Math.abs(p.x), Math.abs(q.x)); if (sat && p.st !== 'throwing') break; }
    const [p, q] = m.p(), where = `${foe}, side ${i}, wall ${wall}`;
    assert.ok(sat > 100, where); assert.ok(Math.abs(q.hp - 91.5) < 1e-6, `${where}: ${q.hp}`); assert.equal(Math.sign(p.x - q.x), -was, `${where}: the sides are changed`);
    assert.ok(far <= 4.61, `${where}: inside the walls`);
  }
  for (const gap of [1.1, 1.3, 1.5, 1.8, 2.1]) {      // also from right above his head
    const m = asSide(0, 'frost'); near(m.sim, gap); press(m, BACK, BTN.BK);
    for (let k = 0; k < 90; k++) { m.go(1, N, btn(N, BTN.BLOCK)); assert.notEqual(m.p()[0].st, 'throwing', `guarded from ${gap} m`); }
    assert.ok(m.p()[1].hp > 95);
  }
});

test('hashashin: his guard on R2 is that of Hellbound Hashashin, bone by bone', () => {
  const load = (ch) => { const f = (x) => fs.readFileSync(new URL(`../../games/duel/assets/moves/${ch}.${x}`, import.meta.url)); return { j: JSON.parse(f('json')), b: f('bin') }; }, a = load('hashashin'), h = load('ember');
  for (const id of ['guard', 'cguard']) for (const [k, w] of [['r', 4], ['t', 3], ['s', 3]]) {
    const [mine, his] = [[a, 'ha_'], [h, 'em_']].map(([x, pre]) => { const c = x.j.clips[pre + id], n = x.j.tracks[k].nodes.length * w * 2; return x.b.subarray(x.j.tracks[k].offset + c.o * n, x.j.tracks[k].offset + (c.o + c.n) * n); });
    let far = mine.length === his.length ? 0 : Infinity; for (let i = 0; i < mine.length && far < 9; i += 2) far = Math.max(far, Math.abs(mine.readInt16LE(i) - his.readInt16LE(i)));
    assert.ok(far <= 2, `${id} ${k}: ${far}`);
  }
});

test('hashashin: the pommel from behind leaves the rival reeling for one free blow, once in a combo', () => {
  const sim = near(fight('hashashin'), 1.6), throwBall = [[D, 2], [DB, 2], [B, 2], [btn(B, BTN.FP), 2]];
  run(sim, throwBall);
  let free = 0, out = 0, dizzy = 0;
  for (let i = 1; i < 150 && !out; i++) { run(sim, [[N, 1]]); const [me, v] = sim.snapshot().p; dizzy += v.dz; if (dizzy && !free && me.st !== 'atk') free = i; if (dizzy && v.st !== 'hit') out = i; }
  assert.ok(dizzy > 30, `he sways for a while: ${dizzy}`); assert.ok(out - free >= 10 && out - free <= 24, `one free blow, not more: ${out - free}`);
});

test('hashashin: steel sounds like steel: no fire in the throw, the smoke ball or the stars', () => {
  const src = fs.readFileSync(new URL('../../games/duel/audio.js', import.meta.url), 'utf8');
  for (const n of ['blade_throw', 'blade_draw', 'blade_hit', 'smoke_ball']) { assert.ok(src.includes(`'${n}'`), n); assert.ok(fs.existsSync(new URL(`../../games/duel/assets/audio/${n}.mp3`, import.meta.url)), n); }
  assert.equal(scene.say.filter(([, k]) => k === 'bladeThrow').length, 2);
});

test('hashashin: after the eagle he rolls over the floor, not on the spot, and in the noose the dagger is drawn before it cuts', () => {
  const { path, len } = grab.after.pounce, x = (t) => path.att[t >> 1][0], roll = x(90) - x(62);
  assert.ok(roll > 1.6 && roll < 2.3, `the roll covers ${roll.toFixed(2)} m`); assert.ok(Math.abs(x(len) - x(92)) < 0.05, 'then he stands');
  for (let t = 64; t < 90; t += 2) assert.ok(x(t + 2) >= x(t), 'always onwards');
  const draw = grab.beats.find((b) => b.say?.some(([k]) => k === 'bladeDraw')).t, cut = grab.beats.findLast((b) => b.dmg).t;
  assert.ok(cut - draw >= 20, `everybody sees the draw: ${cut - draw} frames`);
});
