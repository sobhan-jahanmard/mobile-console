// منطق مبارزه: رشته‌ها، حرکت‌های ویژه، دَش و جدا موندن بدن‌ها
import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createSim, BTN } from '../games/duel/sim.js';
import { CHARS, moveData } from '../games/duel/sim.js';
import { queueInput, nextInputs } from '../web/host/inputs.js';
import { createStick } from '../controllers/duel/stick.js';

const N = { x: 0, y: 0, b: 0 };
const F = { x: 1, y: 0, b: 0 }, B = { x: -1, y: 0, b: 0 }, D = { x: 0, y: 1, b: 0 };
const DF = { x: 0.8, y: 0.8, b: 0 }, DB = { x: -0.8, y: 0.8, b: 0 };
const btn = (dir, b) => ({ ...dir, b });

function fight(chA = 'ember', chB = 'frost') {
  const sim = createSim({ players: [{ id: 'a', ch: chA }, { id: 'b', ch: chB }] });
  for (let i = 0; i < 200 && sim.snapshot().ph !== 'fight'; i++) sim.step(1 / 60, {});
  return sim;
}
// هر قدم: [ورودی بازیکن a ، تعداد فریم]. حرکت‌های a ثبت می‌شن.
function run(sim, steps, bIn = N) {
  const moves = [];
  for (const [inp, n] of steps) for (let i = 0; i < n; i++) {
    sim.step(1 / 60, { a: inp, b: bIn });
    const p = sim.snapshot().p[0];
    if (p.st === 'atk' && moves[moves.length - 1] !== p.mv) moves.push(p.mv);
  }
  return moves;
}
const walkIn = (sim) => {
  for (let i = 0; i < 120; i++) {
    const [a, b] = sim.snapshot().p;
    if (Math.abs(a.x - b.x) < 0.8) break;
    sim.step(1 / 60, { a: F });
  }
  run(sim, [[N, 4]]);
};

test('1,1,2 string', () => {
  const sim = fight(); walkIn(sim);
  const m = run(sim, [[btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.BP), 2], [N, 40]]);
  assert.deepEqual(m, ['jab', 'jab2', 'hook']);
});

// ---------------- کمک‌ها ----------------
const P1 = btn(N, BTN.FP), P2 = btn(N, BTN.BP), K1 = btn(N, BTN.FK), K2 = btn(N, BTN.BK), L1 = BTN.POWER;
const UP = { x: 0, y: -1, b: 0 };
const ICE = [[D, 2], [btn(F, BTN.FP), 2]], SLIDE = [[B, 2], [btn(F, BTN.FK), 2]], GUARD = btn(N, BTN.BLOCK), LOW = btn(D, BTN.BLOCK);
const repeatShot = i => i < 2 ? D : i < 4 ? btn(F, BTN.FP) : N;
const near = (sim, want) => {
  for (let i = 0; i < 300; i++) {
    const [a, b] = sim.snapshot().p, d = b.x - a.x - want;
    if (Math.abs(d) < 0.05) break;
    sim.step(1 / 60, d > 0 ? { a: F, b: B } : { a: B, b: F });
  }
  run(sim, [[N, 6]]);
  return sim;
};
const iceFight = (gap = 0.9) => near(fight('frost', 'ember'), gap);
const lost = (sim) => Math.round((100 - sim.snapshot().p[1].hp) * 10) / 10;
// ورودی هر حرکت ویژه از روی جدول خودش
const specialInput = (sp) => sp.motion === 'DU' ? [[D, 3], [UP, 2]]
  : [[sp.motion === 'BF' ? B : D, 3], [btn(sp.motion === 'DB' ? B : F, sp.btn), 2]];

// 3,3: دو ضربه با یک اسم پشت هم (run فقط یک بار می‌نویسه)
const DMG = { frost: [10, 10.4, 9, 12, 12, 9.8, 11.9, 7.8] };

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

test('kaveh: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'hook']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BP')], ['jab', 'cross', 'hook']],
    [[S(N, 'BP'), S(N, 'FP'), S(N, 'BP')], ['cross', 'crossJab', 'crossEnd']],
    [[S(B, 'FP'), S(N, 'FP')], ['anvil', 'anvilEnd']],
    [[S(F, 'BP'), S(N, 'BP')], ['mallet', 'malletEnd']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'stepEnd']],
  ];
  assert.equal(strings.length, CHARS.kaveh.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('kaveh'), 0.85);
    assert.deepEqual(run(sim, presses.flatMap((p) => [[p, 2], [N, p.x > 0 && p.b === BTN.BP ? 22 : 12]]).concat([[N, 30]])), want);
  }
  const specials = [[[D, DF, F], 'FP', 'bellows'], [[B, N, F], 'FP', 'shears'], [[D, DF, F], 'BP', 'quake'], [[B, N, F], 'BP', 'ram'], [[D, DF, F], 'BK', 'mill'], [[D, DB, B], 'BP', 'temper']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('kaveh'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 90]]), [want]);
  const sim = fight('kaveh');
  assert.deepEqual(run(sim, [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['dropforge']);
});

test('kaveh: the wave of the hammer trips a standing guard, a low guard stops it', () => {
  const after = (other) => { const sim = near(fight('kaveh'), 2.4); run(sim, [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.BP), 2], [N, 60]], other); return sim; };
  assert.ok(lost(after(btn(N, BTN.BLOCK))) > 4, 'standing guard');
  assert.ok(lost(after(btn(D, BTN.BLOCK))) < 3, 'low guard');
});

test('kaveh: the grab hurts at the top and on the floor', () => {
  const sim = fight('kaveh'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = [];
  for (let i = 0; i < 140; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing' && seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 96, 85], JSON.stringify(seen));
  assert.ok(seen[1][0] >= 28 && seen[2][0] >= 54);
});

test('ember specials have their new inputs, and they are his own', () => {
  const cases = [[[B, N, F], BTN.FP, 'lash'], [[D, DF, F], BTN.FP, 'pillar'], [[D, DF, F], BTN.FK, 'palm'], [[B, N, F], BTN.BP, 'comet'], [[D, DF, F], BTN.BK, 'whirl']];
  for (const [[p, q, r], b, want] of cases) {
    assert.deepEqual(run(fight(), [[p, 4], [q, 2], [r, 2], [btn(r, b), 2], [N, 80]]), [want]);
    assert.notDeepEqual(run(fight('frost', 'ember'), [[p, 4], [q, 2], [r, 2], [btn(r, b), 2], [N, 80]]), [want]);
  }
});

// Touch pad: the thumb stays on the stick while the other hand reaches 1-4
test('a special still comes out while the last direction is held, or just after letting go', () => {
  for (const hold of [2, 20, 35]) {
    assert.deepEqual(run(fight(), [[B, 6], [F, hold], [btn(F, BTN.FP), 2], [N, 60]]), ['lash'], 'held ' + hold);
    assert.deepEqual(run(fight(), [[B, 6], [F, hold], [N, 3], [btn(N, BTN.FP), 2], [N, 60]]), ['lash'], 'let go after ' + hold);
    assert.deepEqual(run(fight(), [[D, 6], [F, hold], [btn(F, BTN.FP), 2], [N, 60]]), ['pillar'], 'down, held forward ' + hold);
  }
  // walking forward for a while is not a motion any more
  assert.notDeepEqual(run(fight(), [[B, 6], [F, 60], [btn(F, BTN.FP), 2], [N, 60]]), ['lash']);
});

// A thumb on the glass, in pixels from where it touched: every point is one frame
const thumb = (...points) => {
  const stick = createStick(), out = [];
  stick.down(0, 0);
  let [px, py] = [0, 0];
  for (const [x, y] of points) {
    for (let i = 1; i <= 5; i++) out.push([{ ...stick.move(px + (x - px) * i / 5, py + (y - py) * i / 5), b: 0 }, 1]);
    [px, py] = [x, y];
  }
  return out;
};
const withPress = (steps, b, hold = 3) => { const last = steps.at(-1)[0]; return [...steps, [last, hold], [btn(last, b), 2], [last, 20]]; };
test('↓ ← 1 without lifting the thumb, however far down it went', () => {
  for (const down of [20, 40, 60, 80, 120]) for (const side of [20, 30, 45, 70]) {
    const at = down + ' down, ' + side + ' aside';
    assert.deepEqual(run(fight('frost'), withPress(thumb([0, down], [-side, down]), BTN.FP)), ['glacier'], at);
    assert.deepEqual(run(fight('frost'), withPress(thumb([0, down], [side, down]), BTN.FP)), ['shot'], at);
  }
  for (const back of [30, 60, 90]) assert.deepEqual(run(fight(), withPress(thumb([-back, 0], [-back + 60, 0]), BTN.FP)), ['lash'], back + ' back');
});

test('a held direction does not drift: the thumb may wander a little', () => {
  const stick = createStick();
  stick.down(0, 0); stick.move(80, 0);
  assert.ok(stick.move(80, -18).y > -0.55, 'no jump');
  assert.deepEqual(stick.move(stick.x + 3, stick.y), { x: 0, y: 0 });
});

test('a slanted ↓ counts when the thumb goes on into a clean ← or →, and only then', () => {
  const a = { x: -0.55, y: 0.83, b: 0 }, z = { x: 0.55, y: 0.83, b: 0 };
  assert.deepEqual(run(fight('frost'), [[a, 5], [B, 4], [btn(B, BTN.FP), 2], [N, 20]]), ['glacier']);
  assert.deepEqual(run(fight('frost'), [[z, 5], [F, 4], [btn(F, BTN.FP), 2], [N, 20]]), ['shot']);
  assert.deepEqual(run(fight('frost'), [[a, 8], [btn(a, BTN.FP), 2], [N, 20]]), ['cjab'], 'a low jab stays a low jab');
  assert.deepEqual(run(fight('frost'), [[a, 5], [B, 45], [btn(B, BTN.FP), 2], [N, 20]]), ['axebash'], 'walking back');
  assert.deepEqual(run(fight(), [[B, 5], [z, 2], [F, 3], [btn(F, BTN.FP), 2], [N, 20]]), ['lash'], '← → through a dip');
});

test('a motion that arrives in one packet is played whole', () => {
  const inputs = Object.create(null), sim = fight('frost');
  for (const v of [D, DB, B, btn(B, BTN.FP)]) queueInput(inputs, 'a', v);
  sim.step(1 / 60, nextInputs(inputs));
  assert.equal(sim.snapshot().p[0].mv, 'glacier');
  assert.deepEqual(nextInputs(inputs).a, btn(B, BTN.FP));
  // the same without the button, which comes a few steps later
  const s2 = fight('frost'), late = Object.create(null);
  for (const v of [D, DB, B]) queueInput(late, 'a', v);
  for (let i = 0; i < 5; i++) s2.step(1 / 60, nextInputs(late));
  queueInput(late, 'a', btn(B, BTN.FP)); s2.step(1 / 60, nextInputs(late));
  assert.equal(s2.snapshot().p[0].mv, 'glacier');
});

test('a special pressed at the end of another blow is not lost while it waits', () => {
  const sim = fight('frost');
  run(sim, [[btn(N, BTN.FP), 2]]);
  const total = CHARS.frost.moves.jab.s + CHARS.frost.moves.jab.a + CHARS.frost.moves.jab.r;
  assert.deepEqual(run(sim, [[N, total - 18], [D, 2], [B, 2], [N, 6], [btn(N, BTN.FP), 2], [N, 14]]).at(-1), 'glacier');
});

const LASH = [[N, 6], [B, 4], [N, 1], [F, 2], [btn(F, BTN.FP), 2]];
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

test('chain whirl hits twice', () => {
  const sim = near(fight(), 0.9);
  assert.deepEqual(run(sim, [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.BK), 2], [N, 80]]), ['whirl']);
  assert.ok(lost(sim) > 6, 'two hits, lost ' + lost(sim));
});

test('every move has a clip and the clip files are complete', async () => {
  const fs = await import('node:fs');
  const dir = new URL('../games/duel/', import.meta.url);
  const anims = ['azar', 'frost', 'shadow'].map((n) => {
    const anim = JSON.parse(fs.readFileSync(new URL(`assets/models/${n}/${n}_anim.json`, dir), 'utf8'));
    const bytes = anim.tracks.s.offset + anim.frames * anim.tracks.s.nodes.length * 3 * 2;
    assert.equal(fs.statSync(new URL(`assets/models/${n}/${n}_anim.bin`, dir)).size, bytes);
    return anim.clips;
  });
  const smith = JSON.parse(fs.readFileSync(new URL('assets/kaveh/kaveh_anim.json', dir), 'utf8'));
  const own = ['ember', 'frost', 'shadow', 'dancer', 'zahhak', 'rostam', 'sohrab', 'arash', 'hashashin'].map((n) => {
    const anim = JSON.parse(fs.readFileSync(new URL(`assets/moves/${n}.json`, dir), 'utf8')), t = anim.tracks;
    const size = Math.max(...Object.entries(t).map(([k, x]) => x.offset + anim.frames * x.nodes.length * (k === 'r' ? 4 : 3) * 2));
    assert.equal(fs.statSync(new URL(`assets/moves/${n}.bin`, dir)).size, size, n);
    return anim.clips;
  });
  const clips = Object.assign({}, ...anims, smith.clips, ...own);
  const src = ['rig.js', 'azar.js', 'frost.js', 'shadow.js', 'dancer.js', 'kaveh.js', 'zahhak.js', 'rostam.js', 'sohrab.js', 'arash.js', 'hashashin.js', 'scenes.js'].map((f) => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const used = new Set([...src.matchAll(/'((?:mv|df|n|ar|ct|cs|sp|th|rx|ul|fr|sh|kv)\d\d[a-z]?_[a-z_]+)'/g)].map((m) => m[1]).filter((n) => n !== 'sp04_hearth_'));
  assert.ok(used.size > 45);
  for (const n of used) assert.ok(clips[n], `missing clip ${n}`);
  for (const n of Object.keys(smith.clips)) assert.ok(used.has(n), `clip ${n} is never shown`);
  // هر حرکت هر مبارز در جدول انیمیشن خودش هست
  const { KINDS } = await import('../games/duel/rig.js');
  (await import('../games/duel/azar.js')).azarKind(null);
  (await import('../games/duel/frost.js')).frostKind(null);
  (await import('../games/duel/shadow.js')).shadowKind(null);
  (await import('../games/duel/dancer.js')).dancerKind(null);
  (await import('../games/duel/kaveh.js')).kavehKind(null);
  (await import('../games/duel/zahhak.js')).zahhakKind(null, null);
  (await import('../games/duel/rostam.js')).rostamKind(null);
  (await import('../games/duel/sohrab.js')).sohrabKind(null, null);
  (await import('../games/duel/arash.js')).arashKind(null, null, null);
  (await import('../games/duel/hashashin.js')).hashashinKind(null, null, null);
  const { SCENES } = await import('../games/duel/scenes.js');
  for (const [ch, C] of Object.entries(CHARS)) for (const mv of Object.keys(C.moves)) {
    assert.ok(KINDS[ch].atk[mv] || mv === 'ult', `${ch} ${mv} has no animation`);
    assert.ok(clips[(KINDS[ch].atk[mv] || {}).clip] || mv === 'ult', `${ch} ${mv} clip`);
  }
  // The fighters with their own moves: every clip is played by something, lasts as long as its move and hits on the frame of the rules
  ['ember', 'frost', 'shadow', 'dancer', 'zahhak', 'rostam', 'sohrab', 'arash', 'hashashin'].forEach((ch, i) => {
    const K = KINDS[ch], shown = new Set([K.idle, K.intro, K.win, K.throwing, K.thrown, ...[...SCENES[ch].att, ...(SCENES[ch].def || [])].map((q) => q[2]), ...Object.values(K.atk).map((a) => a.clip), ...(K.double || [])]);
    for (const n of ['walkF', 'walkB', 'crouchIn', 'crouch', 'guardIn', 'guard', 'cguard', 'gjolt', 'cgjolt', 'dashF', 'dashB', 'jump', ...(K.flips ? ['flipF', 'flipB'] : [])]) { assert.ok(own[i][K.own + n], `${ch} ${n}`); shown.add(K.own + n); }
    for (const n of Object.keys(own[i])) assert.ok(shown.has(n), `clip ${n} is never shown`);
    for (const [mv, a] of Object.entries(K.atk)) {
      const c = own[i][a.clip], m = CHARS[ch].moves[mv] || moveData(ch, mv);
      if (!c || !m || !m.reach || m.throw || a.map) continue;
      assert.equal(c.ev.hit_on, m.s, `${ch} ${mv} hits on frame ${c.ev.hit_on}, the rules on ${m.s}`);
      if (m.r && !m.air) assert.equal(c.len, m.s + m.a + m.r, `${ch} ${mv} lasts ${c.len}`);
    }
  });
  for (const f of ['frost.glb', 'frost_light.jpg', 'ice.jpg', 'mist.jpg', 'cold.jpg', 'cold.json']) assert.ok(fs.existsSync(new URL('assets/models/frost/' + f, dir)), f);
  for (const f of ['shadow.glb', 'shadow_grey.jpg']) assert.ok(fs.existsSync(new URL('assets/models/shadow/' + f, dir)), f);
  for (const f of ['dancer.glb', 'dancer2.jpg']) assert.ok(fs.existsSync(new URL('assets/dancer/' + f, dir)), f);
  for (const f of ['zahhak.glb', 'zahhak2.jpg']) assert.ok(fs.existsSync(new URL('assets/zahhak/' + f, dir)), f);
  for (const f of ['rostam.glb', 'rostam2.jpg']) assert.ok(fs.existsSync(new URL('assets/rostam/' + f, dir)), f);
  for (const f of ['sohrab.glb', 'sohrab2.jpg']) assert.ok(fs.existsSync(new URL('assets/sohrab/' + f, dir)), f);
  for (const f of ['arash.glb', 'arash2.jpg']) assert.ok(fs.existsSync(new URL('assets/arash/' + f, dir)), f);
  for (const f of ['hashashin.glb', 'hashashin2.jpg']) assert.ok(fs.existsSync(new URL('assets/hashashin/' + f, dir)), f);
  for (const f of ['kaveh.glb', 'kaveh2.jpg', 'kaveh_anim.bin']) assert.ok(fs.existsSync(new URL('assets/kaveh/' + f, dir)), f);
  for (const f of ['azar.glb', 'fire.json', 'fire_torch.jpg', 'fire_line.jpg', 'fire_jet.jpg']) assert.ok(fs.existsSync(new URL('assets/models/azar/' + f, dir)), f);
});

test('every string step has a button, and every move in the tables exists', () => {
  for (const [ch, C] of Object.entries(CHARS)) {
    const has = (n) => C.moves[n] || ['jab', 'cross', 'kick', 'round', 'cjab', 'upper', 'lowkick', 'sweep', 'apunch', 'akick', 'dashatk', 'throw'].includes(n);
    for (const r of C.routes) for (const [i, n] of r.entries()) { assert.ok(has(n), `${ch} ${n}`); if (i) assert.ok(C.key[n], `${ch}: ${r.join(' ')} — ${n} has no button`); }
    for (const row of [...Object.values(C.normals), C.air, C.wake]) for (const n of Object.values(row)) assert.ok(has(n), `${ch} ${n}`);
    for (const sp of C.specials) assert.ok(C.moves[sp.move], `${ch} ${sp.move}`);
    // هر مبارز همون‌قدر حرکت داره (ترازو)
    assert.equal(C.specials.length + C.routes.length > 12, true, ch);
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
  sim = fight(); walkIn(sim);
  assert.deepEqual(run(sim, [[btn(N, BTN.FP), 2], ...lash], btn(N, BTN.BLOCK)), ['jab', 'lash']);
  sim = fight(); walkIn(sim);
  assert.deepEqual(run(sim, [[btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.FP), 2], [N, 20]], btn(N, BTN.BLOCK)), ['jab']);
});

test('forward, forward = dash; POWER + THROW without meter does nothing', () => {
  const sim = fight();
  let seen = false;
  for (const [inp, n] of [[F, 2], [N, 2], [F, 2]]) for (let i = 0; i < n; i++) { sim.step(1 / 60, { a: inp }); if (sim.snapshot().p[0].st === 'dashF') seen = true; }
  assert.ok(seen);
  const s2 = fight();
  assert.deepEqual(run(s2, [[btn(N, BTN.THROW | BTN.POWER), 3], [N, 20]]), []);
});

test('crossing neutral after a diagonal does not turn a strike into a dash', () => {
  for (const [diagonal, horizontal] of [[DB, B], [DF, F]]) {
    for (const b of [BTN.FP, BTN.BP, BTN.FK, BTN.BK]) {
      const sim = fight('frost');
      run(sim, [[D, 2], [diagonal, 2], [N, 1], [horizontal, 1]]);
      assert.equal(sim.snapshot().p[0].st, horizontal === B ? 'walkB' : 'walkF');
      assert.equal(run(sim, [[btn(horizontal, b), 1]]).length, 1);
    }
  }
});

test('a tap early in a real backdash fires once on recovery', () => {
  for (const b of [BTN.FP, BTN.BP, BTN.FK, BTN.BK]) {
    const sim = fight();
    run(sim, [[B, 2], [N, 1], [B, 1]]);
    assert.equal(sim.snapshot().p[0].st, 'dashB');
    assert.deepEqual(run(sim, [[btn(N, b), 1], [N, 17]]), []);
    assert.equal(run(sim, [[N, 1]]).length, 1);
  }
});

test('between ticks a tap retains its direction and a second tap has its own press', () => {
  const inputs = Object.create(null);
  for (const value of [B, btn(D, BTN.BP), F, P2, N]) queueInput(inputs, 'a', value);
  const first = nextInputs(inputs);
  assert.deepEqual(first.a, { ...D, b: BTN.BP, pressed: BTN.BP, path: [{ x: B.x, y: B.y }] });
  const sim = fight();
  sim.step(1 / 60, first);
  assert.equal(sim.snapshot().p[0].mv, 'upper');
  assert.deepEqual(nextInputs(inputs).a, { ...P2, pressed: BTN.BP, path: [{ x: F.x, y: F.y }] });
  assert.equal(nextInputs(inputs).a.b, 0);
});

test('a release and re-press between ticks continues 1,1 but a hold alone does not', () => {
  for (const repeat of [false, true]) {
    const sim = fight(), inputs = Object.create(null);
    walkIn(sim);
    queueInput(inputs, 'a', P1);
    for (let i = 0; i < 10; i++) sim.step(1 / 60, nextInputs(inputs));
    if (repeat) {
      queueInput(inputs, 'a', N);
      queueInput(inputs, 'a', P1);
    }
    let chained = false;
    for (let i = 0; i < 30; i++) {
      sim.step(1 / 60, nextInputs(inputs));
      if (sim.snapshot().p[0].mv === 'jab2') chained = true;
    }
    assert.equal(chained, repeat);
  }
});

test('same-tick chords, held buttons, independent seats and disconnects', () => {
  const inputs = Object.create(null);
  queueInput(inputs, 'a', P1);
  queueInput(inputs, 'a', btn(N, BTN.FP | BTN.FK));
  queueInput(inputs, 'b', K2);
  queueInput(inputs, 'a', N);
  const frame = nextInputs(inputs);
  assert.equal(frame.a.pressed, BTN.FP | BTN.FK);
  assert.equal(frame.b.pressed, BTN.BK);
  assert.equal(queueInput(inputs, 'b', btn(F, BTN.BK)), false);
  assert.equal(nextInputs(inputs).a.b, 0);
  assert.equal(nextInputs(inputs).b.pressed, undefined);
  queueInput(inputs, 'a', P1);
  delete inputs.a;
  assert.equal(nextInputs(inputs).a, undefined);
});

test('THROW throws, bodies never overlap while walking into each other', () => {
  const sim = fight();
  let minGap = 9;
  for (let i = 0; i < 120; i++) {
    sim.step(1 / 60, { a: F, b: B });
    const [a, b] = sim.snapshot().p;
    minGap = Math.min(minGap, Math.abs(a.x - b.x));
  }
  assert.ok(minGap > 0.6, 'gap ' + minGap);
  assert.deepEqual(run(sim, [[btn(N, BTN.THROW), 2], [N, 10]]), ['throw']);
});

test('block button stops mid hits, crouch-block stops sweeps', () => {
  const sim = fight(); walkIn(sim);
  run(sim, [[btn(N, BTN.FK), 2], [N, 30]], btn(N, BTN.BLOCK));
  assert.equal(sim.snapshot().p[1].hp, 100);
  run(sim, [[btn(B, BTN.BK), 2], [D, 40]], btn(D, BTN.BLOCK));
  assert.equal(sim.snapshot().p[1].hp, 100);
});

test('walking into a knocked-down opponent does not pass through them', () => {
  const sim = fight(); walkIn(sim);
  run(sim, [[btn(N, BTN.BP), 2], [N, 10], [btn(N, BTN.FP), 2], [N, 10], [btn(N, BTN.BP | BTN.BK), 2], [N, 10]]);
  let minGap = 9;
  for (let i = 0; i < 150; i++) {
    sim.step(1 / 60, { a: F });
    const [a, b] = sim.snapshot().p;
    minGap = Math.min(minGap, Math.abs(a.x - b.x));
  }
  assert.ok(minGap > 0.55, 'gap ' + minGap);
});

// فاصله رو با عقب رفتن هر دو بازیکن زیاد می‌کنه
const apart = (sim, want) => {
  for (let i = 0; i < 400; i++) {
    const [a, b] = sim.snapshot().p;
    if (Math.abs(a.x - b.x) >= want) return;
    sim.step(1 / 60, { a: B, b: F });
  }
};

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

test('the grab of the fire fighter takes about three seconds, ends face down, and nobody can be hurt twice by it', () => {
  for (const [a, b] of [['ember', 'frost'], ['ember', 'ember']]) {
    const sim = fight(a, b); walkIn(sim);
    run(sim, [[btn(N, BTN.THROW), 2], [N, 8]]);
    assert.equal(sim.snapshot().p[0].st, 'throwing');
    let n = 0;
    while (sim.snapshot().p[0].st === 'throwing' && n < 400) { sim.step(1 / 60, {}); n++; }
    assert.ok(n > 150 && n < 220, n + ' frames');
    const v = sim.snapshot().p[1];
    assert.equal(v.st, 'down');
    assert.ok(v.pn, 'face down');
    assert.ok(v.hp < 90 && v.hp > 75, 'hp ' + v.hp);
  }
});

test('the second player gets the second outfit only when both picked the same fighter', () => {
  assert.deepEqual(fight('ember', 'ember').snapshot().p.map(p => p.sk || 0), [0, 1]);
  assert.deepEqual(fight('frost', 'frost').snapshot().p.map(p => p.sk || 0), [0, 1]);
  assert.deepEqual(fight('shadow', 'shadow').snapshot().p.map(p => p.sk || 0), [0, 1]);
  assert.deepEqual(fight('ember', 'frost').snapshot().p.map(p => p.sk || 0), [0, 0]);
});

test('every fighter has a full-body picture for both outfits', async () => {
  const { readFile, stat } = await import('node:fs/promises');
  const root = new URL('..', import.meta.url);
  const game = JSON.parse(await readFile(new URL('../games/duel/manifest.json', import.meta.url), 'utf8'));
  for (const c of game.characters) for (const src of [c.image, c.image2]) assert.ok((await stat(new URL('.' + src, root))).size > 10000, src);
});

test('all fighters accept their ground specials and a full-meter L1 without R1', () => {
  for (const ch of Object.keys(CHARS)) {
    for (const sp of CHARS[ch].specials.filter((s) => !s.air)) {
      const [name] = run(fight(ch), specialInput(sp));
      assert.equal(name, sp.move, `${ch} ${sp.motion} ${sp.btn}`);
    }
    const sim = near(fight(ch),1);
    assert.deepEqual(run(sim,[[btn(N,L1),1],[N,10]]),[]);
    sim._debugMeter(0,200);
    assert.deepEqual(run(sim,[[btn(N,L1),2]]),['ult']);
    assert.equal(sim.snapshot().p[0].m,0);
    run(sim,[[N,360]]);
    assert.equal(lost(sim),30);
  }
});

test('every fighter has an air special, started with the same motion in a jump', () => {
  for (const ch of Object.keys(CHARS)) {
    const sp = CHARS[ch].specials.find((s) => s.air);
    const sim = near(fight(ch), 2);
    const m = run(sim, [[UP, 2], [N, 8], ...specialInput(sp), [N, 70]]);
    assert.deepEqual(m, [sp.move], ch);
    assert.equal(sim.snapshot().p[0].y, 0, ch + ' lands');
  }
});

test('portal (down, up) drops the opponent through the floor, reappears overhead, then lands once', () => {
  const sim = fight('shadow');
  assert.deepEqual(run(sim, [[D,3],[UP,2]]), ['portal']);
  const heights = [];
  for (let i=0; i<80; i++) { sim.step(1/60,{}); heights.push(sim.snapshot().p[1].y); }
  assert.ok(Math.min(...heights)<-1 && Math.max(...heights)>2.9);
  assert.equal(sim.snapshot().p[1].st, 'down');
  assert.equal(lost(sim),7.5);
  // بالا تنها هنوز پرشه
  assert.deepEqual(run(fight('shadow'), [[UP, 3], [N, 50]]), []);
});

test('grab contacts use one timer and maintain torso clearance in both directions', () => {
  for (const ch of Object.keys(CHARS)) for (const index of [0,1]) {
    const sim = near(fight(ch,ch),.85);
    sim.step(1/60,{[index ? 'b':'a']:btn(N,BTN.THROW)});
    let paired = 0;
    for (let i=0;i<240;i++) {
      sim.step(1/60,{});
      const a=sim.snapshot().p;
      if (a[index].st !== 'throwing') continue;
      paired++;
      assert.equal(a[0].t,a[1].t);
      // They turn around each other, so the clearance is measured in x and depth. In a grab with a recorded path the
      // bodies lean, kneel and fly over each other: there the real torsos were measured (see the test of the paths).
      // While Rostam holds the other over his head (lift), they are above each other instead of side by side.
      const lift = CHARS[ch].grab.lift, over = lift && a[0].t >= lift[0] && a[0].t <= lift[1];
      if (!CHARS[ch].grab.path && !over) assert.ok(Math.hypot(a[1].x-a[0].x, a[1].z-a[0].z) >= .69);
    }
    assert.ok(paired>=66);
  }
});

const buttonCases = (C) => {
  const rows = { 5: N, 2: D, 4: B, 6: F };
  const out = [];
  for (const [row, map] of Object.entries(C.normals)) for (const [b, name] of Object.entries(map)) out.push([btn(rows[row], +b), name]);
  return out.concat([[btn(N, BTN.THROW), 'throw'], [btn(N, L1 | BTN.THROW), null]]);
};
test('every fighter: every button and direction gives its own move, and only those', () => {
  for (const ch of ['ember', 'frost', 'shadow', 'kaveh', 'dancer', 'zahhak', 'rostam', 'sohrab', 'arash', 'hashashin']) for (const [inp, want] of buttonCases(CHARS[ch])) {
    const got = run(near(fight(ch), 3), [[N, 20], [{ ...inp, b: 0 }, 5], [inp, 2], [N, 60]]);
    assert.deepEqual(got, want ? [want] : [], `${ch} ${want || 'nothing'}`);
  }
});

test('ice fighter: dash, meter, motion specials', () => {
  const sim = iceFight(3);
  run(sim, [[F, 2], [N, 2], [F, 2]]);
  assert.equal(sim.snapshot().p[0].st, 'dashF');
  assert.equal(sim.snapshot().p[0].m, 0);
  assert.deepEqual(run(iceFight(3), [[D, 4], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['spire']);
});

test('ice fighter: the combos and their damage', () => {
  const jumpIn = [[{ x: 0, y: -1, b: 0 }, 3], [N, 30], [K2, 2], [N, 18]];
  const BF = (b) => btn(B, b), FF = (b) => btn(F, b);
  const combos = [
    [0.85, [[P1, 2], [N, 7], [P2, 2], [N, 16], [K2, 2], [N, 40]], ['jab', 'straight', 'round'], DMG.frost[0]],
    [0.85, [[P2, 2], [N, 13], [P1, 2], [N, 9], [P2, 2], [N, 40]], ['straight', 'jab', 'straight'], DMG.frost[1]],
    [0.85, [[K1, 2], [N, 12], [K1, 2], [N, 40]], ['fkick'], DMG.frost[2]],
    [0.85, [[BF(BTN.FP), 2], [N, 12], [K2, 2], [N, 16], [K1, 2], [N, 40]], ['axebash', 'round', 'fkick'], DMG.frost[3]],
    [0.85, [[FF(BTN.BP), 2], [N, 18], [K2, 2], [N, 40]], ['hammer', 'round'], DMG.frost[4]],
    [0.85, [[BF(BTN.FK), 2], [N, 11], [P2, 2], [N, 13], [P1, 2], [N, 40]], ['shinshatter', 'straight', 'jab'], DMG.frost[5]],
    [1.1, [...jumpIn, [P1, 2], [N, 10], [P2, 2], [N, 40]], ['akick', 'jab', 'straight'], DMG.frost[6]],
    [1.1, [...ICE, [N, 42], [P2, 2], [N, 13], [P1, 2], [N, 40]], ['shot', 'straight', 'jab'], DMG.frost[7]],
  ];
  for (const [gap, steps, moves, dmg] of combos) {
    const sim = iceFight(gap);
    assert.deepEqual(run(sim, steps), moves);
    assert.equal(lost(sim), dmg, moves.join(' '));
  }
});

test('ice fighter: a blocked hit never continues into the combo', () => {
  const sim = iceFight(0.85);
  assert.deepEqual(run(sim, [[P1, 2], [N, 7], [P2, 2], [N, 10]], GUARD), ['jab']);
  assert.equal(lost(sim), 0);
});

test('ice shot: freezes for 0.9 s, only one in the air, block and crouch beat it', () => {
  let sim = iceFight(3), frozen = 0, most = 0;
  for (let i = 0; i < 200; i++) {
    sim.step(1 / 60, { a: repeatShot(i%46) });
    const s = sim.snapshot();
    if (s.p[1].st === 'frozen') { frozen++; if (frozen === 1) assert.ok(s.p[1].fr > 45 && s.p[1].fr <= 55); }
    most = Math.max(most, s.pr.length);
    if (frozen && s.p[1].st !== 'frozen') break;
  }
  assert.equal(most, 1);
  assert.ok(frozen >= 10 && frozen <= 65, 'frozen ' + frozen);
  sim = iceFight(3); run(sim, [...ICE, [N, 60]], GUARD);
  assert.ok(lost(sim) === 0 && sim.snapshot().p[1].st !== 'frozen');
  sim = iceFight(3); run(sim, [...ICE, [N, 60]], D);
  assert.equal(lost(sim), 0);
});

test('ice shot: one freeze per combo', () => {
  const sim = iceFight(2.5);
  let times = 0, was = false;
  for (let i = 0; i < 170; i++) {
    sim.step(1 / 60, { a: repeatShot(i%46) });
    const now = sim.snapshot().p[1].st === 'frozen';
    if (now && !was) times++;
    was = now;
  }
  assert.equal(times, 1);
});

test('slide: a little over 2 m, low, knocks down; a blocked slide stops in front of the guard', () => {
  let sim = iceFight(4.5); const x0 = sim.snapshot().p[0].x;
  run(sim, [...SLIDE, [N, 70]]);
  const went = sim.snapshot().p[0].x - x0;
  assert.ok(went > 2 && went <= 2.6, 'went ' + went);
  sim = iceFight(2.4); run(sim, [...SLIDE, [N, 28]]);
  assert.equal(sim.snapshot().p[1].st, 'down'); assert.equal(lost(sim), 5.5);
  sim = iceFight(2.4); run(sim, [...SLIDE, [N, 28]], GUARD);
  assert.equal(lost(sim), 5.5, 'a standing guard does not stop it');
  sim = iceFight(2.4); run(sim, [...SLIDE, [N, 24]], LOW);
  const [a, b] = sim.snapshot().p;
  assert.equal(a.st, 'recoil'); assert.equal(lost(sim), 0); assert.ok(b.x - a.x > 0.8);
});

test('ice fighter: icicle barrage fires three, creeping ice is low and launches', () => {
  let sim = iceFight(3), most = 0, seen = 0;
  const shots = new Set();
  for (const [inp, n] of [[D, 3], [btn(B, BTN.BP), 2], [N, 60]]) for (let i = 0; i < n; i++) {
    sim.step(1 / 60, { a: inp });
    for (const p of sim.snapshot().pr) shots.add(p.k + p.a);
    most = Math.max(most, sim.snapshot().pr.length);
  }
  assert.ok(most >= 2 && lost(sim) > 5, `most ${most} lost ${lost(sim)}`);
  sim = iceFight(3); run(sim, [[D, 3], [btn(F, BTN.BK), 2], [N, 40]]);
  assert.equal(sim.snapshot().p[1].st === 'fly' || sim.snapshot().p[1].st === 'down', true);
  sim = iceFight(3); run(sim, [[D, 3], [btn(F, BTN.BK), 2], [N, 60]], LOW);
  assert.equal(lost(sim), 0, 'a low guard stops it');
});

// Runs a grab to its end → every snapshot while it lasted
const grabRun = (a, b, { index = 0, wall = 0, guard = N, gap = 0.85 } = {}) => {
  const sim = near(fight(a, b), gap);
  if (wall) { for (let i = 0; i < 260; i++) sim.step(1 / 60, { a: { x: wall, y: 0, b: 0 }, b: { x: wall, y: 0, b: 0 } }); near(sim, gap); }
  const me = index ? 'b' : 'a', foe = index ? 'a' : 'b', shots = [];
  for (let i = 0; i < 14 && sim.snapshot().p[index].st !== 'throwing'; i++) sim.step(1 / 60, { [me]: i < 2 ? btn(N, BTN.THROW) : N, [foe]: guard });
  while (sim.snapshot().p[index].st === 'throwing') { shots.push(structuredClone(sim.snapshot())); sim.step(1 / 60, {}); }
  return { sim, shots, end: sim.snapshot() };
};

test('grabs of the ice fighter and the shadow: several blows that add up to 10, through every guard', () => {
  for (const [ch, prone] of [['frost', 0], ['shadow', 1]]) {
    const G = CHARS[ch].grab, blows = G.beats.filter(b => b.dmg);
    assert.ok(G.len >= 130 && G.len <= 170, ch + ' ' + G.len);
    assert.ok(G.beats.length >= 4 && blows.length >= 3, ch);
    assert.equal(blows.reduce((n, b) => n + b.dmg, 0), 10, ch);
    assert.deepEqual(G.beats.map(b => b.t), G.beats.map(b => b.t).sort((a, b) => a - b));
    for (const guard of [N, GUARD, LOW]) {
      const { shots, end } = grabRun(ch, 'ember', { guard }), v = end.p[1];
      let hp = 100;
      for (const s of shots) {
        const due = 100 - blows.filter(b => b.t <= s.p[0].t).reduce((n, b) => n + b.dmg, 0);
        assert.equal(s.p[1].hp, due, `${ch} frame ${s.p[0].t}`);
        assert.ok(s.p[1].hp <= hp); hp = s.p[1].hp;
        assert.equal(s.tm, shots[0].tm, 'the clock stands still');
      }
      assert.equal(v.st, 'down'); assert.equal(v.pn, prone); assert.equal(v.hp, 90);
    }
  }
});

test('grabs on a path are a mirror image from the other side, never jump, and stay in the arena next to a wall', () => {
  for (const ch of ['frost', 'shadow']) {
    const right = grabRun(ch, ch).shots, left = grabRun(ch, ch, { index: 1 }).shots;
    assert.equal(right.length, left.length);
    const mid = (r) => (r[0].p[0].x + r[0].p[1].x) / 2, m0 = mid(right), m1 = mid(left);
    right.forEach((s, i) => {
      const o = left[i];
      assert.ok(Math.abs((s.p[0].x - m0) + (o.p[1].x - m1)) < 1e-6 && Math.abs((s.p[1].x - m0) + (o.p[0].x - m1)) < 1e-6, ch + ' frame ' + s.p[0].t);
      assert.equal(s.p[0].z, o.p[1].z);
    });
    for (const index of [0, 1]) for (const wall of [0, 1, -1]) {
      const { shots, end } = grabRun(ch, 'ember', index ? { index, wall } : { wall });
      if (index) continue;
      for (let i = 0; i < shots.length; i++) for (const k of [0, 1]) {
        const p = shots[i].p[k];
        assert.ok(Math.abs(p.x) <= 4.6 + 1e-9, `${ch} ${wall}: ${p.x}`);
        // Nobody slides: a step of the body is never longer than a fast run. Under the floor Shadow may change place.
        if (i && !p.hd && !shots[i - 1].p[k].hd) assert.ok(Math.hypot(p.x - shots[i - 1].p[k].x, p.z - shots[i - 1].p[k].z) < 0.14, `${ch} ${wall} frame ${p.t}`);
      }
      const last = shots.at(-1).p;
      for (const k of [0, 1]) assert.ok(Math.abs(end.p[k].x - last[k].x) < 0.05, 'no jump when it ends');
    }
  }
});

test('the paths of the grabs fit the clips: same length, bodies never inside each other', async () => {
  const { readFile } = await import('node:fs/promises');
  const { PATHS } = await import('../games/duel/grab-paths.js');
  const clips = async (ch) => JSON.parse(await readFile(new URL(`../games/duel/assets/models/${ch}/${ch}_anim.json`, import.meta.url), 'utf8')).clips;
  const names = { frost: ['fr31_winter_lock', 'fr32_locked'], shadow: ['sh31_two_of_me', 'sh32_twinned', 'sh34_twin'] };
  for (const ch in names) {
    const own = await clips(ch), G = CHARS[ch].grab;
    for (const id of names[ch]) assert.equal(own[id].len, G.len, id);
    for (const line of [PATHS[ch].att, PATHS[ch].def]) assert.equal(line.length, G.len / 2 + 1);
    assert.ok(PATHS[ch].torsos > -0.02, ch + ' torsos ' + PATHS[ch].torsos);
    for (const s of G.shots) assert.ok(s.t < G.len);
  }
  // Phones with the app from before download the same pack: the clips they play must stay in it
  assert.ok((await clips('frost')).fr31_throw_pair && (await clips('frost')).fr32_thrown && (await clips('shadow')).sh31_throw_pair);
});

test('ice fighter: jump is 4 frames of take-off, 2 m high, one attack per jump', () => {
  const sim = iceFight(3); let top = 0, air = 0;
  sim.step(1 / 60, { a: { x: 0, y: -1, b: 0 } });
  assert.equal(sim.snapshot().p[0].st, 'prejump');
  const moves = [];
  for (let i = 0; i < 70; i++) {
    sim.step(1 / 60, { a: i % 6 < 2 && i < 34 ? K2 : N });
    const p = sim.snapshot().p[0]; top = Math.max(top, p.y); if (p.y > 0) air++;
    if (p.st === 'atk' && moves[moves.length - 1] !== p.mv) moves.push(p.mv);
  }
  assert.ok(top > 1.85 && top < 2.15, 'top ' + top); assert.ok(air > 42 && air < 50, 'air ' + air);
  assert.equal(moves[0], 'akick');
});

// ---------------- شبگرد ----------------
const ORB = [[B, 2], [btn(F, BTN.FP), 2]];
const darkFight = (gap = 0.9, foe = 'ember') => near(fight('shadow', foe), gap);

test('ghost orb: slow, one in the air, a guard does not stop it, ducking does', () => {
  let sim = darkFight(3), most = 0;
  for (let i = 0; i < 160; i++) { sim.step(1 / 60, { a: i % 80 < 2 ? B : i % 80 < 4 ? btn(F, BTN.FP) : N }); most = Math.max(most, sim.snapshot().pr.length); }
  assert.equal(most, 1);
  sim = darkFight(3); run(sim, [...ORB, [N, 90]]); assert.equal(lost(sim), 2);
  sim = darkFight(3); run(sim, [...ORB, [N, 90]], GUARD); assert.equal(lost(sim), 2, 'unblockable');
  sim = darkFight(3); run(sim, [...ORB, [N, 90]], D); assert.equal(lost(sim), 0, 'duck it');
});

test('shadow: twin shadows only inside a string; 1+3 alone is still a grab', () => {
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
  assert.equal(lost(sim), 5);
  sim = darkFight(3); run(sim, [[B, 3], [btn(F, BTN.FK), 2], [N, 60]], GUARD);
  assert.equal(lost(sim), 7, 'a standing guard does not stop the low clone');
  sim = darkFight(2.2);
  assert.deepEqual(run(sim, [[UP, 2], [N, 8], [D, 3], [btn(B, BTN.BK), 2], [N, 60]]), ['dive']);
  assert.ok(lost(sim) > 0);
});

test('every fighter can get up with an attack (up + 2 or up + 3); getting up takes the same time for all', async () => {
  const { GETUP } = await import('../games/duel/sim.js');
  for (const ch of ['ember', 'frost', 'shadow', 'dancer', 'kaveh', 'zahhak', 'rostam', 'sohrab', 'arash', 'hashashin']) {
    for (const [b, want] of [[BTN.BP, CHARS[ch].wake[BTN.BP]], [BTN.FK, CHARS[ch].wake[BTN.FK]]]) {
      const sim = near(fight('ember', ch), 0.9);
      run(sim, [[btn(B, BTN.BK), 2], [N, 20]]);         // جارو: حریف می‌افته
      assert.equal(sim.snapshot().p[1].st, 'down');
      const moves = [];
      for (let i = 0; i < 90; i++) {
        const p1 = sim.snapshot().p[1];
        sim.step(1 / 60, { b: p1.st === 'getup' && p1.t < 4 ? btn(UP, b) : N });
        const q = sim.snapshot().p[1];
        if (q.st === 'atk' && moves[moves.length - 1] !== q.mv) moves.push(q.mv);
      }
      assert.deepEqual(moves, [want], ch);
    }
    const sim = near(fight('ember', ch), 0.9);
    run(sim, [[btn(B, BTN.BK), 2], [N, 20]]);
    let n = 0;
    while (sim.snapshot().p[1].st !== 'getup' && n < 100) { sim.step(1 / 60, {}); n++; }
    let up = 0;
    while (sim.snapshot().p[1].st === 'getup') { sim.step(1 / 60, {}); up++; }
    assert.equal(up, GETUP, ch);
  }
});

test('practice: the computer stands still, health never runs out and comes back, no clock', () => {
  const sim = createSim({ practice: true, players: [{ id: 'a', ch: 'ember' }, { id: 'b', ch: 'frost', cpu: true }] });
  for (let i = 0; i < 200 && sim.snapshot().ph !== 'fight'; i++) sim.step(1 / 60, {});
  assert.equal(sim.snapshot().tm, null);
  near(sim, 0.85);
  const x = sim.snapshot().p[1].x;
  let low = 100;
  for (let i = 0; i < 60 * 40; i++) {
    sim.step(1 / 60, { a: i % 50 < 2 ? btn(N, BTN.POWER) : i % 50 < 30 ? btn(N, [BTN.FP, BTN.BP, BTN.BK][i % 3]) : F });
    low = Math.min(low, sim.snapshot().p[1].hp);
    assert.notEqual(sim.snapshot().p[1].st, 'atk', 'the computer never attacks');
  }
  const s = sim.snapshot();
  assert.equal(s.ph, 'fight');
  assert.ok(low >= 1 && low < 60, 'lowest ' + low);
  for (let i = 0; i < 300; i++) sim.step(1 / 60, {});
  assert.equal(sim.snapshot().p[1].hp, 100);
  assert.notEqual(sim.snapshot().p[1].st, 'atk');
});

test('random play never throws (landing after an air hit, all fighter pairs)', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dirs = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]];
  const pick = () => { const d = dirs[(rnd() * 9) | 0]; return { x: d[0], y: d[1], b: rnd() < 0.5 ? 1 << ((rnd() * 7) | 0) : 0 }; };
  for (const a of Object.keys(CHARS)) for (const b of Object.keys(CHARS)) for (let r = 0; r < 8; r++) {
    const sim = createSim({ players: [{ id: 'a', ch: a }, { id: 'b', ch: b }] });
    let ia = pick(), ib = pick();
    for (let i = 0; i < 3000; i++) {
      if (rnd() < 0.15) ia = pick();
      if (rnd() < 0.15) ib = pick();
      sim.step(1 / 60, { a: ia, b: ib });
    }
  }
});

test('random play in practice: nobody loses, the match never ends', () => {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dirs = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]];
  for (const a of Object.keys(CHARS)) for (const b of Object.keys(CHARS)) {
    const sim = createSim({ practice: true, players: [{ id: 'a', ch: a }, { id: 'b', ch: b, cpu: true }] });
    let ia = { x: 0, y: 0, b: 0 };
    for (let i = 0; i < 60 * 60; i++) {
      if (rnd() < 0.15) { const d = dirs[(rnd() * 9) | 0]; ia = { x: d[0], y: d[1], b: rnd() < 0.6 ? 1 << ((rnd() * 7) | 0) : 0 }; }
      sim.step(1 / 60, { a: ia });
      const s = sim.snapshot();
      assert.ok(s.p.every((p) => p.hp >= 1), a + ' vs ' + b + ' frame ' + i);
    }
    assert.equal(sim.over, false);
    assert.ok(['fight', 'intro'].includes(sim.snapshot().ph), sim.snapshot().ph);
  }
});

// ---------------- jump over, side switch, finisher meter ----------------
test('a forward jump from close range lands behind a standing opponent, from either side', () => {
  for (const ch of Object.keys(CHARS)) for (const gap of [0.85, 1.2, 1.6]) for (const who of ['a', 'b']) {
    const sim = near(fight(ch, 'frost' === ch ? 'ember' : 'frost'), gap), i = who === 'a' ? 0 : 1, way = i ? -1 : 1;
    const side = () => { const p = sim.snapshot().p; return Math.sign(p[1 - i].x - p[i].x); };
    const before = side();
    for (let t = 0; t < 80; t++) sim.step(1 / 60, { [who]: t < 3 ? { x: way, y: -1, b: 0 } : N });
    assert.equal(side(), -before, ch + ' ' + gap + ' ' + who);
    const p = sim.snapshot().p;
    assert.equal(p[i].f, Math.sign(p[1 - i].x - p[i].x), 'faces the opponent again');
    assert.ok(Math.abs(p[0].x - p[1].x) > 0.7);
  }
});

test('every grab ends with the fighters on opposite sides, next to a wall too', () => {
  for (const ch of Object.keys(CHARS)) for (const wall of [0, 1, -1]) {
    const sim = near(fight(ch, ch), 0.85);
    if (wall) for (let i = 0; i < 260; i++) sim.step(1 / 60, { a: { x: wall, y: 0, b: 0 }, b: { x: wall, y: 0, b: 0 } });
    near(sim, 0.85);
    const [a0, b0] = sim.snapshot().p, before = Math.sign(b0.x - a0.x);
    run(sim, [[btn(N, BTN.THROW), 2], [N, 14]]);
    assert.equal(sim.snapshot().p[0].st, 'throwing', ch + ' ' + wall);
    while (sim.snapshot().p[0].st === 'throwing') sim.step(1 / 60, {});
    run(sim, [[N, 2]]);
    const [a, b] = sim.snapshot().p;
    assert.equal(Math.sign(b.x - a.x), -before, ch + ' ' + wall);
    assert.equal(a.tw + a.z + b.tw + b.z, 0);
    assert.ok(Math.abs(a.x) <= 4.6 && Math.abs(b.x) <= 4.6);
  }
});

test('the finisher meter needs about twice the hits it used to', () => {
  const sim = near(fight('ember'), 0.85);
  run(sim, [[P1, 2], [N, 30]]);
  const m = sim.snapshot().p[0].m;                 // one jab: (8 + 3 * 1.1) * rate
  assert.ok(m > 7 && m < 8, 'meter ' + m);
});

test('a launcher can be followed into the air, and the third air hit slams the opponent down', () => {
  const launch = { frost: btn(B, BTN.BP), shadow: btn(D, BTN.BP), ember: btn(B, BTN.BP), dancer: btn(B, BTN.BP), kaveh: btn(B, BTN.BP), zahhak: btn(B, BTN.BP), rostam: btn(B, BTN.BP), sohrab: btn(B, BTN.BP), arash: btn(B, BTN.BP), hashashin: btn(B, BTN.BP) };
  for (const ch of Object.keys(CHARS)) {
    const sim = near(fight(ch, 'ember'), 0.85);
    const m = run(sim, [[launch[ch], 2]]);
    for (let i = 0; i < 40 && sim.snapshot().p[1].st !== 'fly'; i++) run(sim, [[N, 1]]);
    assert.equal(sim.snapshot().p[1].st, 'fly', `${ch}: ${m[0]} launches`);
    run(sim, [[UP, 22]]);
    assert.ok(sim.snapshot().p[0].y > 0.4, `${ch} follows`);
    const air = [], downAt = sim.snapshot().p[1].y;
    let hard = 0;
    for (let i = 0; i < 60; i++) {
      const p = sim.snapshot().p[0], key = [BTN.FP, BTN.BP, BTN.FK][air.length];
      air.push(...run(sim, [[btn(N, i % 2 ? 0 : key || 0), 1]]).filter((n) => !air.includes(n)));
      hard = Math.max(hard, sim.snapshot().p[0].cb);
      if (p.y === 0 && i > 20) break;
    }
    assert.deepEqual(air, [BTN.FP, BTN.BP, BTN.FK].map((k) => CHARS[ch].air[k]), ch);
    assert.ok(hard >= 4, `${ch}: ${hard} hits, opponent was at ${downAt}`);
    assert.ok(lost(sim) < 40, `${ch} deals ${lost(sim)}`);
  }
});

test('breaker: R2 + L1 while being hit costs one bar and ends the combo', () => {
  const hitOnce = (meter) => {
    const sim = near(fight('ember', 'frost'), 0.85);
    sim._debugMeter(1, meter);
    run(sim, [[P1, 2], [N, 10], [P1, 2], [N, 9]]);
    assert.equal(sim.snapshot().p[1].st, 'hit');
    run(sim, [[N, 6]], btn(N, BTN.BLOCK | BTN.POWER));
    return sim.snapshot();
  };
  const s = hitOnce(150);
  assert.equal(s.p[0].st, 'fly');
  assert.ok(s.p[1].m < 60);
  assert.equal(hitOnce(60).p[0].st === 'fly', false);
});

test('zahhak: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'hook']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'bothfangs']],
    [[S(N, 'BP'), S(N, 'FP')], ['cross', 'crossEnd']],
    [[S(N, 'FK'), S(N, 'BK')], ['kick', 'round']],
    [[S(B, 'FP'), S(N, 'FP')], ['fang', 'fang2']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BK')], ['fang', 'fang2', 'bothfangs']],
    [[S(F, 'BP'), S(N, 'BP')], ['verdict', 'verdictEnd']],
    [[S(F, 'FK'), S(N, 'BK')], ['stepkick', 'stepEnd']],
    [[S(B, 'FK'), S(N, 'FP')], ['shin', 'crossEnd']],
  ];
  assert.equal(strings.length, CHARS.zahhak.routes.length);
  for (const [presses, want] of strings) {
    const sim = near(fight('zahhak'), 0.85);
    assert.deepEqual(run(sim, presses.flatMap((p) => [[p, 2], [N, p.x > 0 && p.b === BTN.BP || p.x < 0 && p.b === BTN.FP ? 20 : 13]]).concat([[N, 34]])), want);
  }
  const specials = [[[D, DF, F], 'FP', 'strike'], [[B, N, F], 'FP', 'charge'], [[D, DF, F], 'BP', 'fountain'], [[D, DF, F], 'FK', 'crawl'], [[B, N, F], 'BP', 'crescent'], [[D, DB, B], 'BP', 'wrath']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('zahhak'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 90]]), [want]);
  assert.deepEqual(run(fight('zahhak'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['plunge']);
});

test('zahhak: a serpent bites where no fist reaches, and the crawling light must be guarded low', () => {
  const at = (x, keys, other) => { const sim = near(fight('zahhak'), x); run(sim, [...keys, [N, 60]], other); return sim; };
  const spear = [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FP), 2]], crawl = [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FK), 2]];
  assert.ok(lost(at(2.4, spear)) > 2, 'spear from 2.4 m');
  assert.equal(lost(at(3.6, spear)), 0, 'spear out of reach');
  assert.ok(lost(at(2.5, crawl, btn(N, BTN.BLOCK))) > 3, 'standing guard');
  assert.ok(lost(at(2.5, crawl, btn(D, BTN.BLOCK))) < 2, 'low guard');
});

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
  const specials = [[[D, DF, F], 'FP', 'quake'], [[B, N, F], 'FP', 'lion'], [[D, DF, F], 'BP', 'skybreak'], [[D, DF, F], 'FK', 'stamp'], [[B, N, F], 'BP', 'circle'], [[D, DB, B], 'FP', 'roar']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('rostam'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 90]]), [want]);
  assert.deepEqual(run(fight('rostam'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['mountain']);
});

test('rostam: a bigger body is hit from further away, and high blows still pass over him when he ducks', () => {
  const jab = (d, x, other = N) => { const sim = near(fight('kaveh', d), x), [a, b] = sim.snapshot().p; run(sim, [[btn(N, BTN.FP), 2], [N, 14]], other); return lost(sim) ? b.x - a.x : 0; };
  // the furthest distance at which a jab still lands
  const far = (d) => Math.max(...Array.from({ length: 24 }, (_, i) => jab(d, 1.15 + i * 0.02)));
  assert.ok(far('rostam') > far('frost') + 0.03, far('rostam') + ' ' + far('frost'));
  assert.equal(jab('rostam', 1.0, D), 0);
  const sim = near(fight('rostam', 'rostam'), 0.5); run(sim, [[N, 4]]);
  const [a, b] = sim.snapshot().p; assert.ok(Math.abs(a.x - b.x) > 0.95, String(Math.abs(a.x - b.x)));
});

test('rostam: every blow that bursts into gold is a move he has, and his kicks carry none', async () => {
  const { GOLDEN } = await import('../games/duel/rostam.js'), moves = CHARS.rostam.moves;
  for (const mv of GOLDEN) assert.ok(moves[mv] || mv === 'throw', mv);
  for (const mv of ['kick', 'round', 'lowkick', 'shin', 'stepkick', 'tread', 'akick']) assert.ok(!GOLDEN.has(mv), mv);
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

test('zahhak: the serpents tighten twice and strike down once, 14 in all', () => {
  const sim = fight('zahhak'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = [];
  for (let i = 0; i < 190; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing' && seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 97, 93, 86], JSON.stringify(seen));
});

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

test('sohrab: the spear hits on its way out and on its way back', () => {
  const at = (x) => { const sim = near(fight('sohrab'), x), seen = []; for (const [i, n] of [[D, 4], [DF, 2], [F, 2], [btn(F, BTN.FP), 2], [N, 70]]) for (let j = 0; j < n; j++) { sim.step(1 / 60, { a: i }); const { hp } = sim.snapshot().p[1]; if (seen.at(-1) !== hp) seen.push(hp); } return seen.length - 1; };
  assert.equal(at(2.4), 2); assert.equal(at(4.4), 0);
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

test('sohrab: down on the back and pinned with the spear, 14 in all', () => {
  const sim = fight('sohrab'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = [];
  for (let i = 0; i < 190; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing' && seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 95, 86], JSON.stringify(seen));
});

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

test('arash: the bow round the neck and an arrow in the back, 11 in all, and the rival lies on the face', () => {
  const sim = fight('arash'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = []; let face = 0;
  for (let i = 0; i < 190; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing' && seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); if (d.st === 'down') face |= d.pn; }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 98, 95, 89], JSON.stringify(seen)); assert.ok(face);
});

test('hashashin: every string of the move list, and every special', () => {
  const S = (d, b) => btn(d, BTN[b]);
  const strings = [
    [[S(N, 'FP'), S(N, 'FP'), S(N, 'BP')], ['jab', 'jab2', 'elbow']],
    [[S(N, 'FP'), S(N, 'BP'), S(N, 'BK')], ['jab', 'cross', 'trip']],
    [[S(N, 'BP'), S(N, 'FP'), S(N, 'BK')], ['cross', 'fist', 'wheel']],
    [[S(N, 'BP'), S(N, 'BP')], ['cross', 'spring']],
    [[S(N, 'FK'), S(N, 'FK'), S(N, 'BK')], ['kick', 'kick2', 'wheel']],
    [[S(B, 'FP'), S(N, 'FP'), S(N, 'BK')], ['elbow', 'fist', 'trip']],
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
  const specials = [[[D, DF, F], 'FP', 'fan'], [[B, N, F], 'FP', 'moon'], [[D, DF, F], 'BP', 'eagle'], [[D, DF, F], 'FK', 'under'], [[B, N, F], 'BP', 'vow'], [[D, DB, B], 'FP', 'smoke'], [[D, DB, B], 'BK', 'pounce']];
  for (const [[p, q, r], b, want] of specials) assert.deepEqual(run(fight('hashashin'), [[p, 4], [q, 2], [r, 2], [btn(r, BTN[b]), 2], [N, 100]]), [want]);
  assert.deepEqual(run(fight('hashashin'), [[UP, 2], [N, 10], [D, 3], [DB, 2], [B, 2], [btn(B, BTN.FK), 2], [N, 50]]), ['swoop']);
});

test('hashashin: three knives fly over a rival who ducks, the vow cuts three times, the smoke brings him behind the rival', () => {
  const go = (motion, b, x, rival) => {
    const sim = near(fight('hashashin'), x), last = motion.at(-1); let hits = 0, hp = 100, k = 0, most = 0, side = 0;
    for (const [i, n] of [...motion.map((m, j) => [m, j ? 2 : 4]), [btn(last, BTN[b]), 2], [N, 70]]) for (let j = 0; j < n; j++) { sim.step(1 / 60, { a: i, b: k++ > 6 ? rival : N }); const q = sim.snapshot(); most = Math.max(most, q.pr.length); if (q.p[1].hp < hp) { hits++; hp = q.p[1].hp; } side ||= q.p[0].x > q.p[1].x; }
    return { hits, most, side };
  };
  const knives = go([D, DF, F], 'FP', 2.6, N); assert.equal(knives.hits, 3); assert.ok(knives.most >= 2);
  assert.equal(go([D, DF, F], 'FP', 2.6, { ...N, y: 1 }).hits, 0);
  assert.equal(go([B, N, F], 'BP', 1.0, N).hits, 3);
  const smoke = go([D, DB, B], 'FP', 1.6, N); assert.ok(smoke.side, 'he comes out behind the rival'); assert.equal(smoke.hits, 1);
});

test('hashashin: a hand over the mouth, the blade, both feet: 12 in all, and the rival lies on the face', () => {
  const sim = fight('hashashin'); walkIn(sim);
  run(sim, [[btn(N, BTN.THROW), 2]]);
  const seen = []; let face = 0;
  for (let i = 0; i < 190; i++) { sim.step(1 / 60, {}); const [a, d] = sim.snapshot().p; if (a.st === 'throwing' && seen.at(-1)?.[1] !== d.hp) seen.push([a.t, d.hp]); if (d.st === 'down') face |= d.pn; }
  assert.deepEqual(seen.map(([, hp]) => hp), [100, 98.5, 93, 88], JSON.stringify(seen)); assert.ok(face);
});

test('dash strikes: each kick has its own', () => {
  for (const ch of ['ember', 'frost', 'shadow', 'dancer', 'zahhak', 'rostam', 'sohrab', 'arash', 'hashashin']) for (const [k, name] of [[BTN.FP, 'dashatk'], [BTN.BP, 'dashatk'], ...Object.entries(CHARS[ch].dash)]) {
    const m = run(fight(ch), [[F, 3], [N, 3], [F, 1], [N, 6], [btn(N, +k), 2], [N, 4]]);
    assert.deepEqual(m, [name], ch);
  }
});

test('finisher scenes: every clip exists, the bodies keep their sides and stay in the arena', async () => {
  const { SCENES } = await import('../games/duel/scenes.js');
  const clips = {};
  for (const ch of ['azar', 'frost', 'shadow']) Object.assign(clips, JSON.parse(fs.readFileSync(new URL(`../games/duel/assets/models/${ch}/${ch}_anim.json`, import.meta.url))).clips);
  Object.assign(clips, JSON.parse(fs.readFileSync(new URL('../games/duel/assets/kaveh/kaveh_anim.json', import.meta.url))).clips);
  Object.assign(clips, JSON.parse(fs.readFileSync(new URL('../games/duel/assets/moves/zahhak.json', import.meta.url))).clips);
  Object.assign(clips, JSON.parse(fs.readFileSync(new URL('../games/duel/assets/moves/rostam.json', import.meta.url))).clips);
  Object.assign(clips, JSON.parse(fs.readFileSync(new URL('../games/duel/assets/moves/sohrab.json', import.meta.url))).clips);
  Object.assign(clips, JSON.parse(fs.readFileSync(new URL('../games/duel/assets/moves/arash.json', import.meta.url))).clips);
  Object.assign(clips, JSON.parse(fs.readFileSync(new URL('../games/duel/assets/moves/hashashin.json', import.meta.url))).clips);
  for (const ch of Object.keys(CHARS)) {
    const S = SCENES[ch];
    for (const list of [S.att, S.def]) {
      if (!list) continue;
      assert.equal(list[0][0], 0); assert.equal(list[list.length - 1][1], S.len);
      list.forEach(([a, b, id, f0, f1], i) => {
        assert.ok(clips[id], `${ch} ${id}`);
        assert.ok(b > a && f0 <= clips[id].len && (f1 === 'loop' || f1 <= clips[id].len), `${ch} ${id} ${a}`);
        if (i) assert.equal(a, list[i - 1][1], `${ch} gap before ${id}`);
      });
    }
    assert.ok(S.hits.every(([t]) => t > 0 && t < S.len) && S.shots[0].t === 0 && S.shots[0].cut);
    for (const wall of [0, 1]) {
      const sim = near(fight(ch, 'frost'), 1);
      if (wall) { for (let i = 0; i < 260; i++) sim.step(1 / 60, { a: F, b: F }); near(sim, 1); }
      sim._debugMeter(0, 200);
      run(sim, [[btn(N, L1), 2]]);
      let seen = 0;
      for (let i = 0; i < 420; i++) {
        run(sim, [[N, 1]]);
        const s = sim.snapshot();
        if (s.cin) { seen = s.cin.t; for (const p of s.p) assert.ok(Math.abs(p.x) <= 4.6 && p.y > -2 && Number.isFinite(p.z)); }
        else if (seen) break;
      }
      assert.ok(seen >= S.len - 1, `${ch} scene ran`);
      const [a, b] = sim.snapshot().p;
      assert.ok(a.x < b.x && a.f === 1 && !a.hd && !b.hd && a.y === 0 && a.z === 0, `${ch} after the scene`);
    }
  }
});
