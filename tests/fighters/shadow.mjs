// shadow: what only this fighter does. Loaded by tests/duel.test.mjs; alone: node --test tests/fighters/shadow.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, moveData } from '../../games/duel/sim.js';
import { N, F, B, D, btn, fight, near, run, P1, P2, UP, GUARD, lost, ORB, L1, darkFight } from './kit.mjs';
import fs from 'node:fs';
import { doubles, shadowKind } from '../../games/duel/shadow.js';

test('portal (down, up): a ghost drags the rival under, brings him out above and drives him down with its heel', () => {
  const sim = fight('shadow'), seen = [];
  assert.deepEqual(run(sim, [[D,3],[UP,2]]), ['portal']);
  for (let i = 0; i < 80; i++) { sim.step(1/60, {}); const s = sim.snapshot(), p = s.p[1]; seen.push({ st: p.st, t: p.t, y: p.y, ghosts: doubles(s).map((d) => d.s.dbl.id) }); }
  const held = seen.filter((c) => c.st === 'portal'), under = held.filter((c) => c.t < 12), above = held.filter((c) => c.t >= 13 && c.t < 36);
  assert.ok(Math.min(...held.map((c) => c.y)) < -1 && Math.max(...held.map((c) => c.y)) > 2.3);
  assert.ok(under.length && under.every((c) => c.ghosts.join() === 'sd_pit'), 'nobody pulls him under');
  assert.ok(above.length > 15 && above.every((c) => c.ghosts.join() === 'sd_sky'), 'nobody is with him above');
  assert.equal(sim.snapshot().p[1].st, 'down');
  assert.equal(lost(sim),7.5);
  // بالا تنها هنوز پرشه
  assert.deepEqual(run(fight('shadow'), [[UP, 3], [N, 50]]), []);
});

test('ghost orb: crosses the arena, one in the air, a guard does not stop it, ducking does', () => {
  let sim = darkFight(3), most = 0;
  for (let i = 0; i < 160; i++) { sim.step(1 / 60, { a: i % 80 < 2 ? B : i % 80 < 4 ? btn(F, BTN.FP) : N }); most = Math.max(most, sim.snapshot().pr.length); }
  assert.equal(most, 1);
  sim = darkFight(3); run(sim, [...ORB, [N, 90]]); assert.equal(lost(sim), 2);
  sim = darkFight(3); run(sim, [...ORB, [N, 90]], GUARD); assert.equal(lost(sim), 2, 'unblockable');
  sim = darkFight(3); run(sim, [...ORB, [N, 90]], D); assert.equal(lost(sim), 0, 'duck it');
});

test('shadow: twin ghosts only inside a string; 1+3 alone is still a grab', () => {
  let sim = darkFight(0.85);
  assert.deepEqual(run(sim, [[btn(B, BTN.FP), 2], [N, 11], [btn(N, BTN.FP | BTN.FK), 2], [N, 14], [P2, 2], [N, 40]]), ['longpoke', 'twin', 'straight']);
  sim = darkFight(0.85);
  assert.deepEqual(run(sim, [[btn(N, BTN.FP | BTN.FK), 2], [N, 10]]), ['throw']);
  sim = darkFight(0.85);
  assert.deepEqual(run(sim, [[btn(B, BTN.FK), 2], [N, 11], [btn(N, BTN.FP | BTN.FK), 2], [N, 30]]), ['lowslice', 'twin']);
});

test('shadow: four-hit string, clone tackle, clone slide is low, air dive', () => {
  let sim = darkFight(0.85);
  assert.deepEqual(run(sim, [[btn(F, BTN.BP), 2], [N, 17], [P2, 2], [N, 12], [P1, 2], [N, 8], [P2, 2], [N, 40]]), ['turnchop', 'straight', 'jab', 'straight']);
  sim = darkFight(3); run(sim, [[B, 3], [btn(F, BTN.BP), 2], [N, 60]]);
  assert.equal(lost(sim), 6);
  sim = darkFight(3); run(sim, [[B, 3], [btn(F, BTN.FK), 2], [N, 60]], GUARD);
  assert.equal(lost(sim), 7, 'a standing guard does not stop the low clone');
  sim = darkFight(2.2);
  assert.deepEqual(run(sim, [[UP, 2], [N, 8], [D, 3], [btn(B, BTN.BK), 2], [N, 60]]), ['dive']);
  assert.ok(lost(sim) > 0);
});

test('shadow, counter: the blow goes through him, he stands behind the attacker and tears him down', () => {
  const sim = near(fight('ember', 'shadow'), 0.9), jab = moveData('ember', 'jab').s, side = Math.sign(sim.snapshot().p[1].x - sim.snapshot().p[0].x);
  let behind = false;
  for (let i = 0; i < 90; i++) {
    sim.step(1 / 60, { a: i >= 30 && i < 32 ? P1 : N, b: i >= 27 + jab && i < 36 + jab ? GUARD : N });
    const [a, b] = sim.snapshot().p; if (b.st === 'atk' && b.mv === 'riposte' && Math.sign(b.x - a.x) === -side) behind = true;
  }
  const [a, b] = sim.snapshot().p;
  assert.ok(behind, 'never behind him'); assert.ok(a.hp < 95 && b.hp === 100, `${a.hp} ${b.hp}`);
});

test('shadow: the black spike hauls the rival in', () => {
  const sim = darkFight(3), gap = () => { const [a, b] = sim.snapshot().p; return Math.abs(a.x - b.x); }, far = gap();
  assert.deepEqual(run(sim, [[D, 3], [B, 3], [P1, 2], [N, 80]]), ['tether']);
  assert.ok(gap() < far - 0.8, `${far} to ${gap()}`); assert.equal(lost(sim), 4);
});

// What the ghosts do from the moment the move starts: clip, frame, place before the rival and how whole they are
const sent = (sim, key, bIn = () => N) => {
  const list = []; run(sim, [[B, 3], [btn(F, BTN[key]), 1]]);
  for (let i = 0; i < 130; i++) { const s = sim.snapshot(), d = doubles(s); if (d.length) list.push({ ...d[0].s.dbl, n: d.length, k: d[0].s.ghost, gap: (s.p[1].x - d[0].s.x) * d[0].s.f, hp: s.p[1].hp }); sim.step(1 / 60, { b: bIn(i) }); }
  return list;
};

const CLIPS = JSON.parse(fs.readFileSync(new URL('../../games/duel/assets/moves/shadow.json', import.meta.url))).clips, RUN_LEN = CLIPS.sd_run.len;
test('shadow: the ghosts he sends out run, near and far, and their blow is ready when they reach the rival', () => {
  for (const [key, blow, ready] of [['BP', 'sd_shadeRam', 8], ['FK', 'sd_shadeSlide', 9]]) for (const d of [0.8, 1.6, 3, 5.5]) {
    const all = sent(darkFight(d), key), legs = all.filter((c) => c.id === 'sd_run'), at = all.findIndex((c) => c.id === blow), hit = all.find((c) => c.hp < 100), name = `${key} ${d}`;
    assert.ok(legs.length >= 6, `${name}: hardly runs, ${legs.length}`);
    assert.ok(legs.every((c, i) => c.f >= 0 && c.f <= RUN_LEN && (!i || ((c.f - legs[i - 1].f + RUN_LEN) % RUN_LEN) > 0.4)), `${name}: the legs stand still, ${legs.map((c) => c.f.toFixed(1))}`);      // a frame past the end is drawn as the last one
    assert.ok(legs[0].gap - legs.at(-1).gap > 0.6, `${name}: runs on the spot`);
    assert.ok(at > 0 && all.slice(at).every((c) => c.id === blow), `${name}: one run, then one blow`);
    assert.ok(hit && Math.abs(hit.f - ready) <= 2, `${name}: the blow is at ${hit?.f} when it hits`);
    assert.ok(all.every((c) => c.n === 1));
  }
});

test('shadow: a ghost fades out little by little, whether it has hit or not', () => {
  const fades = (all, name) => {
    const end = all.slice(-16).map((c) => c.k);
    assert.ok(end.at(-1) < 0.15, `${name}: gone at once, ${end.at(-1)}`); assert.ok(end.every((k, i) => !i || k <= end[i - 1] && end[i - 1] - k < 0.2), `${name}: ${end}`);
  };
  for (const key of ['BP', 'FK']) {
    fades(sent(darkFight(2), key), key);
    // the rival jumps over it: it goes on to the end of its way
    const missed = Array.from({ length: 30 }, (_, t) => sent(darkFight(2), key, (i) => (i >= t && i < t + 3 ? UP : N))).filter((all) => all.every((c) => c.hp === 100));
    assert.ok(missed.length, `${key}: nobody can jump over it`); for (const all of missed) fades(all, key + ' missed');
  }
});

test('shadow: the low one slides on through the legs of the rival', () => {
  for (const d of [0.8, 1.6, 3]) {
    const slide = sent(darkFight(d), 'FK').filter((c) => c.id === 'sd_shadeSlide'), hit = slide.findIndex((c) => c.hp < 100);
    assert.ok(hit >= 0 && slide.length - hit >= 20, `${d}: gone after ${slide.length - hit}`);
    assert.ok(slide[hit].gap - slide.at(-1).gap > 1.2, `${d}: slides ${slide[hit].gap - slide.at(-1).gap}`);
  }
  // One that has hit does no more harm, and then it is gone
  const sim = darkFight(3); run(sim, [[B, 3], [btn(F, BTN.FK), 2], [N, 110]]); assert.equal(lost(sim), 7); assert.equal(sim.snapshot().pr.length, 0);
});

test('shadow: he runs alone into the finisher, then he and one ghost strike, and the rival stays on the floor', () => {
  const sim = darkFight(1.2); let last = '';
  for (let round = 0; round < 6 && last !== 'ko'; round++) {
    let most = 0, ran = 0, scene = 0; const after = [];
    near(sim, 1.2); sim._debugMeter(0, 200); assert.deepEqual(run(sim, [[btn(N, L1), 2]]), ['ult'], 'round ' + round);
    for (let i = 0; i < 420 && after.length < 40; i++) {
      const s = sim.snapshot(), n = doubles(s).length;
      if (s.cin) { scene++; most = Math.max(most, n); } else if (!scene) { ran++; assert.equal(n, 0, 'a ghost runs with him'); } else after.push(s.p[1]);
      sim.step(1 / 60, {});
    }
    assert.ok(ran > 5 && scene > 150, `${ran} ${scene}`); assert.equal(most, 1, 'he and one ghost');
    last = after[0].hp > 0 ? 'down' : 'ko'; assert.ok(after.every((p) => p.y === 0 && p.st === last), after.map((p) => p.st + p.y).join(' '));
    run(sim, [[N, 90]]);
  }
  assert.equal(last, 'ko', 'never beaten by it');
});

test('shadow: every clip his ghosts use is in his file', () => {
  const { clips } = JSON.parse(fs.readFileSync(new URL('../../games/duel/assets/moves/shadow.json', import.meta.url)));
  for (const id of shadowKind(null, null).double) assert.ok(clips[id], id + ' is missing');
});

test('shadow: his guard on R2 is that of Hellbound Hashashin, bone by bone', () => {
  const load = (ch) => { const f = (x) => fs.readFileSync(new URL(`../../games/duel/assets/moves/${ch}.${x}`, import.meta.url)); return { j: JSON.parse(f('json')), b: f('bin') }; }, a = load('shadow'), h = load('ember');
  for (const id of ['guardIn', 'guard', 'cguard', 'gjolt', 'cgjolt']) for (const [k, w] of [['r', 4], ['t', 3], ['s', 3]]) {
    const [mine, his] = [[a, 'sd_'], [h, 'em_']].map(([x, pre]) => { const c = x.j.clips[pre + id], n = x.j.tracks[k].nodes.length * w * 2; return x.b.subarray(x.j.tracks[k].offset + c.o * n, x.j.tracks[k].offset + (c.o + c.n) * n); });
    let far = mine.length === his.length ? 0 : Infinity; for (let i = 0; i < mine.length && far < 9; i += 2) far = Math.max(far, Math.abs(mine.readInt16LE(i) - his.readInt16LE(i)));
    assert.ok(far <= 2, `${id} ${k}: ${far}`);
  }
});
