// منطق مبارزه: رشته‌ها، حرکت‌های ویژه، دَش و جدا موندن بدن‌ها
import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createSim, BTN, CHARS, ROSTER, moveData } from '../games/duel/sim.js';
import { SEEN } from '../games/duel/roster/seen.js';
import { queueInput, nextInputs } from '../web/host/inputs.js';
import { createStick } from '../controllers/duel/stick.js';
import { N, F, B, D, DF, DB, btn, fight, run, walkIn, P1, P2, K2, L1, UP, GUARD, LOW, near, lost, specialInput, thumb, withPress, buttonCases, grabRun } from './fighters/kit.mjs';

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

test('↓ ← 1 without lifting the thumb, however far down it went', () => {
  for (const down of [20, 40, 60, 80, 120]) for (const side of [20, 30, 45, 70]) {
    const at = down + ' down, ' + side + ' aside';
    assert.deepEqual(run(fight('frost'), withPress(thumb([0, down], [-side, down]), BTN.FP)), ['glacier'], at);
    assert.deepEqual(run(fight('frost'), withPress(thumb([0, down], [side, down]), BTN.FP)), ['shot'], at);
  }
  for (const back of [30, 60, 90]) assert.deepEqual(run(fight(), withPress(thumb([-back, 0], [-back + 60, 0]), BTN.FP)), ['lash'], back + ' back');
});

test('↓ ← and ↓ → out of a walk, slanted, and with the thumb resting before the button, for every fighter', () => {
  const rest = (steps, n) => [...steps, [steps.at(-1)[0], n]];
  for (const [ch, C] of Object.entries(CHARS)) for (const q of C.specials.filter((q) => !q.air && q.btn && /^D[BF]$/.test(q.motion))) {
    const s = q.motion === 'DB' ? -1 : 1, name = `${ch} ${q.motion} ${q.btn}`;
    const last = (steps) => run(near(fight(ch), 3), withPress(steps, q.btn)).at(-1);
    for (const down of [35, 60]) for (const slant of [0, 0.4, 0.75]) {
      const at = [s * down * slant, down], to = [s * (down * slant + 40), down];
      assert.equal(last(thumb(at, to)), q.move, name + ' from rest, ' + slant);
      assert.equal(last(rest(thumb(at, to), 40)), q.move, name + ' and the thumb rests there, ' + slant);
      // it was walking the same way before: 40 px aside for a second
      const walk = thumb([s * 40, 0], ...Array(12).fill([s * 40, 0]), [s * 40 + at[0], down], [s * 40 + to[0], down]);
      if (down > 40 || slant < 0.5) assert.equal(last(walk), q.move, name + ' out of a walk, ' + slant);
    }
  }
});

test('who only walks back with a restless thumb gets the plain blow', () => {
  for (const wave of [6, 11]) for (let turn = 6; turn < 12; turn++) {
    const walk = thumb([-40, 0], ...Array.from({ length: turn }, (_, i) => [-40, i % 2 ? wave : -wave]));
    assert.deepEqual(run(near(fight('frost'), 3), withPress(walk, BTN.FP)), ['axebash'], wave + ' px, ' + turn);
  }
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
  assert.deepEqual(run(fight('frost'), [[a, 5], [B, 60], [btn(B, BTN.FP), 2], [N, 20]]), ['axebash'], 'walking back');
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

test('an L1 without a full meter does not swallow the button after it', () => {
  for (const ch of Object.keys(CHARS)) for (const wait of [1, 2, 6, 9]) {
    const held = btn(N, BTN.POWER);
    assert.equal(run(near(fight(ch), 1), [[held, wait], [btn(N, BTN.POWER | BTN.BK), 3], [N, 30]])[0], CHARS[ch].normals[5][BTN.BK], `${ch}, 4 after ${wait} frames`);
  }
});

test('a string typed quickly comes out whole, for every fighter', () => {
  const rows = { 5: N, 2: D, 4: B, 6: F };
  for (const [ch, C] of Object.entries(CHARS)) for (const r of C.routes) for (const every of [9, 14]) {
    const [row, b] = Object.entries(C.normals).flatMap(([d, m]) => Object.entries(m).filter(([, n]) => n === r[0]).map(([b]) => [rows[d], +b]))[0] || [];
    if (!row) continue;
    const steps = [[{ ...row, b: 0 }, 3], ...r.flatMap((n, i) => [[i ? btn(N, C.key[n]) : btn(row, b), 2], [N, every - 2]]), [N, 60]];
    assert.deepEqual(run(near(fight(ch), 1), steps), r.filter((n, i) => n !== r[i - 1]), `${ch} ${r.join(' ')}, a press every ${every} frames`);
  }
});

test('a button that is a moment earlier than the end of its motion still gives the special', () => {
  for (const [ch, C] of Object.entries(CHARS)) for (const q of C.specials.filter((q) => q.btn && !q.air)) {
    const from = q.motion === 'BF' ? B : D, to = q.motion === 'DB' ? B : F;
    assert.equal(run(near(fight(ch), 2), [[from, 3], [btn(from, q.btn), 2], [btn(to, q.btn), 2], [N, 30]]).at(-1), q.move, `${ch} ${q.motion} ${q.btn}`);
  }
  assert.deepEqual(run(fight('frost'), [[D, 3], [btn(D, BTN.FP), 2], [N, 8], [B, 20]]), ['cjab'], 'walking away after a low jab');
});

test('while his shot is in the air the button is not dead: it gives the plain blow', () => {
  const shot = [[D, 3], [F, 2], [btn(F, BTN.FP), 2]], sim = near(fight('frost'), 7);
  assert.deepEqual(run(sim, [...shot, [N, CHARS.frost.moves.shot.s + CHARS.frost.moves.shot.a + CHARS.frost.moves.shot.r - 6]]), ['shot']);
  assert.ok(sim.snapshot().pr.length, 'still flying');
  assert.equal(run(sim, [...shot, [N, 12]]).at(-1), 'jab');
});

// What is seen counts (roster/seen.js, made by scripts/duel-reach.mjs)
test('every blow was measured on the screen, and the rules reach at least as far', () => {
  for (const [ch, C] of Object.entries(CHARS)) {
    for (const [mv, m] of Object.entries(C.moves)) if (!m.ult && !m.throw) assert.ok(SEEN[ch]?.[mv], `${ch} ${mv}: run scripts/duel-reach.mjs ${ch}`);
    const far = SEEN[ch].jab[0], at = Math.max(far, moveData(ch, 'jab').reach[1]) + 0.3;
    const sim = near(fight(ch, 'frost'), at - 0.08);
    run(sim, [[btn(N, BTN.FP), 2], [N, 20]]);
    assert.ok(sim.snapshot().p[1].hp < 100, `${ch}: his jab touches at ${at.toFixed(2)}`);
  }
});

test('two who strike at each other meet where their bodies are, and nobody wins by his seat', () => {
  for (const ch of Object.keys(CHARS)) {
    const both = (gap, b) => { const sim = near(fight(ch, ch), gap); run(sim, [[btn(N, b), 2], [N, 30]], btn(N, b)); return sim.snapshot().p.map((p) => p.hp); };
    const [x, y] = both(1.1, BTN.FP);
    assert.ok(x < 100 && x === y, `${ch}: the same jab at the same moment, ${x} and ${y}`);
    // further than either of them reaches when the other one stands still
    const m = moveData(ch, 'cross'), lean = parseInt(SEEN[ch].cross[1][m.s >> 2], 36) * 0.05;
    if (lean > 0.4 && CHARS[ch].normals[5][BTN.BP] === 'cross') assert.ok(both(Math.max(m.reach[1], SEEN[ch].cross[0]) + 0.36, BTN.BP)[0] < 100, ch + ': both lean in');
  }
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
  const movers = ROSTER.filter((n) => fs.existsSync(new URL(`assets/moves/${n}.json`, dir)));      // fighters with a move file of their own
  assert.ok(movers.length >= 9);
  const own = movers.map((n) => {
    const anim = JSON.parse(fs.readFileSync(new URL(`assets/moves/${n}.json`, dir), 'utf8')), t = anim.tracks;
    const size = Math.max(...Object.entries(t).map(([k, x]) => x.offset + anim.frames * x.nodes.length * (k === 'r' ? 4 : 3) * 2));
    assert.equal(fs.statSync(new URL(`assets/moves/${n}.bin`, dir)).size, size, n);
    return anim.clips;
  });
  const clips = Object.assign({}, ...anims, ...own);
  const src = ['rig.js', 'azar.js', 'frost.js', 'shadow.js', 'kaveh.js', 'zahhak.js', 'rostam.js', 'sohrab.js', 'arash.js', 'hashashin.js', ...ROSTER.map((id) => `roster/${id}.js`), 'roster/common.js'].map((f) => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const used = new Set([...src.matchAll(/'((?:mv|df|n|ar|ct|cs|sp|th|rx|ul|fr|sh)\d\d[a-z]?_[a-z_]+)'/g)].map((m) => m[1]).filter((n) => n !== 'sp04_hearth_'));
  assert.ok(used.size > 20);      // the shared clips that are still named somewhere: fewer with every fighter who has his own
  for (const n of used) assert.ok(clips[n], `missing clip ${n}`);
  // هر حرکت هر مبارز در جدول انیمیشن خودش هست
  const { KINDS } = await import('../games/duel/rig.js');
  (await import('../games/duel/azar.js')).azarKind(null);
  (await import('../games/duel/frost.js')).frostKind(null);
  (await import('../games/duel/shadow.js')).shadowKind(null);
  (await import('../games/duel/kaveh.js')).kavehKind(null);
  (await import('../games/duel/zahhak.js')).zahhakKind(null, null);
  (await import('../games/duel/rostam.js')).rostamKind(null);
  (await import('../games/duel/sohrab.js')).sohrabKind(null, null);
  (await import('../games/duel/arash.js')).arashKind(null, null, null);
  (await import('../games/duel/hashashin.js')).hashashinKind(null, null, null);
  const { SCENES } = await import('../games/duel/scenes.js'), { GRABS } = await import('../games/duel/grabs.js');
  for (const [ch, C] of Object.entries(CHARS)) for (const mv of Object.keys(C.moves)) {
    assert.ok(KINDS[ch].atk[mv] || mv === 'ult', `${ch} ${mv} has no animation`);
    assert.ok(clips[(KINDS[ch].atk[mv] || {}).clip] || mv === 'ult', `${ch} ${mv} clip`);
  }
  // The fighters with their own moves: every clip is played by something, lasts as long as its move and hits on the frame of the rules
  movers.forEach((ch, i) => {
    const K = KINDS[ch], shown = new Set([K.idle, K.intro, K.win, K.rise, K.throwing, K.thrown, ...[...SCENES[ch].att, ...(SCENES[ch].def || [])].map((q) => q[2]), ...Object.values(K.atk).map((a) => a.clip), ...Object.values(GRABS[ch].after || {}).flatMap((g) => Object.values(g.clips)), ...(K.double || [])]);
    for (const n of ['walkF', 'walkB', 'crouchIn', 'crouch', 'guardIn', 'guard', 'cguard', 'gjolt', 'cgjolt', 'dashF', 'dashB', 'jump', ...(K.flips ? ['flipF', 'flipB'] : [])]) { assert.ok(own[i][K.own + n], `${ch} ${n}`); shown.add(K.own + n); }
    if (Object.values(K.atk).some((a) => a.run)) { assert.ok(own[i][K.own + 'run'], `${ch} run`); shown.add(K.own + 'run'); }
    for (const n of Object.keys(own[i])) assert.ok(shown.has(n), `clip ${n} is never shown`);
    for (const n of K.double || []) assert.ok(own[i][n], `clip ${n} of his double is missing`);
    for (const [mv, a] of Object.entries(K.atk)) {
      const c = own[i][a.clip], m = CHARS[ch].moves[mv] || moveData(ch, mv);
      if (!c || !m || !m.reach || m.throw || a.map) continue;
      assert.equal(c.ev.hit_on, m.s, `${ch} ${mv} hits on frame ${c.ev.hit_on}, the rules on ${m.s}`);
      if (m.r && !m.air) assert.equal(c.len, m.s + m.a + m.r, `${ch} ${mv} lasts ${c.len}`);
    }
  });
  for (const f of ['frost.glb', 'frost_light.jpg', 'ice.jpg', 'mist.jpg', 'cold.jpg', 'cold.json']) assert.ok(fs.existsSync(new URL('assets/models/frost/' + f, dir)), f);
  for (const f of ['shadow.glb', 'shadow_grey.jpg']) assert.ok(fs.existsSync(new URL('assets/models/shadow/' + f, dir)), f);
  for (const f of ['zahhak.glb', 'zahhak2.jpg', 'court.glb']) assert.ok(fs.existsSync(new URL('assets/zahhak/' + f, dir)), f);
  for (const f of ['rostam.glb', 'rostam2.jpg', 'rakhsh.glb']) assert.ok(fs.existsSync(new URL('assets/rostam/' + f, dir)), f);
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

test('every fighter: every button and direction gives its own move, and only those', () => {
  for (const ch of ['ember', 'frost', 'shadow', 'kaveh', 'zahhak', 'rostam', 'sohrab', 'arash', 'hashashin']) for (const [inp, want] of buttonCases(CHARS[ch])) {
    const got = run(near(fight(ch), 3), [[N, 20], [{ ...inp, b: 0 }, 5], [inp, 2], [N, 60]]);
    assert.deepEqual(got, want ? [want] : [], `${ch} ${want || 'nothing'}`);
  }
});

test('grabs of the shadow: several blows that add up to 10, through every guard', () => {
  for (const [ch, prone] of [['shadow', 1]]) {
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
  for (const ch of ['frost', 'shadow', 'ember']) {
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
  const PATHS = {};
  for (const id of ['frost', 'shadow', 'ember']) PATHS[id] = (await import(`../games/duel/roster/path-${id}.js`)).PATH;
  const clips = async (ch) => JSON.parse(await readFile(new URL(`../games/duel/assets/models/${ch === 'ember' ? 'azar' : ch}/${ch === 'ember' ? 'azar' : ch}_anim.json`, import.meta.url), 'utf8')).clips;
  const names = { frost: ['fr31_winter_lock', 'fr32_locked'], shadow: ['sd_two', 'sd_twinned'], ember: ['em_grab', 'em_held'] };
  for (const ch in names) {
    const moves = new URL(`../games/duel/assets/moves/${ch}.json`, import.meta.url), G = CHARS[ch].grab;
    const own = { ...await clips(ch), ...(fs.existsSync(moves) ? JSON.parse(fs.readFileSync(moves)).clips : {}) };
    for (const id of names[ch]) assert.equal(own[id].len, G.len, id);
    for (const line of [PATHS[ch].att, PATHS[ch].def]) assert.equal(line.length, G.len / 2 + 1);
    if ('torsos' in PATHS[ch]) assert.ok(PATHS[ch].torsos > -0.02, ch + ' torsos ' + PATHS[ch].torsos);
    for (const s of G.shots) assert.ok(s.t < G.len);
  }
  // Phones with the app from before download the same pack: the clips they play must stay in it
  assert.ok((await clips('frost')).fr31_throw_pair && (await clips('frost')).fr32_thrown && (await clips('shadow')).sh31_throw_pair);
});

test('every fighter can get up with an attack (up + 2 or up + 3); getting up takes the same time for all', async () => {
  const { GETUP } = await import('../games/duel/sim.js');
  for (const ch of ['ember', 'frost', 'shadow', 'kaveh', 'zahhak', 'rostam', 'sohrab', 'arash', 'hashashin']) {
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
    sim.step(1 / 60, { a: i % 400 < 2 ? btn(N, BTN.POWER) : i % 50 < 30 ? btn(N, [BTN.FP, BTN.BP, BTN.BK][i % 3]) : F });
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

test('practice: the dummy crouches and guards as it is told during the match, and never answers', () => {
  const dummy = { low: false, guard: false };
  const sim = createSim({ practice: true, dummy, players: [{ id: 'a', ch: 'ember' }, { id: 'b', ch: 'rostam', cpu: true }] });
  const wait = n => { for (let i = 0; i < n; i++) sim.step(1 / 60, {}); return sim.snapshot().p[1]; };
  for (let i = 0; i < 200 && sim.snapshot().ph !== 'fight'; i++) wait(1);
  for (const [low, guard, st] of [[false, false, 'idle'], [true, false, 'crouch'], [true, true, 'cblock'], [false, true, 'block']]) {
    Object.assign(dummy, { low, guard });
    assert.equal(wait(3).st, st);
  }
  // The guard holds against a whole string of high and middle blows; Rostam's counter stays away
  near(sim, 0.85);
  let blocked = 0;
  for (let i = 0; i < 600; i++) {
    sim.step(1 / 60, { a: i % 12 < 2 ? btn(N, [BTN.FP, BTN.BP][(i / 12 | 0) % 2]) : N });
    const p = sim.snapshot().p[1];
    assert.ok(['block', 'bstun', 'idle'].includes(p.st), p.st);      // idle: the one frame between the two
    assert.equal(p.hp, 100);
    blocked += p.st === 'bstun';
  }
  assert.ok(blocked > 20);
  dummy.guard = false;
  assert.equal(wait(60).st, 'idle');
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
    const dummy = {}, sim = createSim({ practice: true, dummy, players: [{ id: 'a', ch: a }, { id: 'b', ch: b, cpu: true }] });
    let ia = { x: 0, y: 0, b: 0 };
    for (let i = 0; i < 60 * 60; i++) {
      if (i % 300 === 0) Object.assign(dummy, { low: rnd() < 0.5, guard: rnd() < 0.5 });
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
  const launch = { frost: btn(B, BTN.BP), shadow: btn(D, BTN.BP), ember: btn(B, BTN.BP), kaveh: btn(B, BTN.BP), zahhak: btn(B, BTN.BP), rostam: btn(B, BTN.BP), sohrab: btn(B, BTN.BP), arash: btn(B, BTN.BP), hashashin: btn(B, BTN.BP) };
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

test('dash strikes: each kick has its own', () => {
  for (const ch of ['ember', 'frost', 'shadow', 'zahhak', 'rostam', 'sohrab', 'arash', 'hashashin']) for (const [k, name] of [[BTN.FP, 'dashatk'], [BTN.BP, 'dashatk'], ...Object.entries(CHARS[ch].dash)]) {
    const m = run(fight(ch), [[F, 3], [N, 3], [F, 1], [N, 6], [btn(N, +k), 2], [N, 4]]);
    assert.deepEqual(m, [name], ch);
  }
});

test('finisher scenes: every clip exists, the bodies keep their sides and stay in the arena', async () => {
  const { SCENES } = await import('../games/duel/scenes.js');
  const clips = {};
  for (const ch of ['azar', 'frost', 'shadow']) Object.assign(clips, JSON.parse(fs.readFileSync(new URL(`../games/duel/assets/models/${ch === 'ember' ? 'azar' : ch}/${ch === 'ember' ? 'azar' : ch}_anim.json`, import.meta.url))).clips);
  for (const id of ROSTER) { const own = new URL(`../games/duel/assets/moves/${id}.json`, import.meta.url); if (fs.existsSync(own)) Object.assign(clips, JSON.parse(fs.readFileSync(own)).clips); }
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
      const [a, b] = sim.snapshot().p, over = S.turn && S.turn[1] > S.len ? -1 : 1;      // Hashashin ends behind his rival
      assert.ok((b.x - a.x) * over > 0 && a.f === over && !a.hd && !b.hd && a.y === 0 && a.z === 0, `${ch} after the scene`);
    }
  }
});

// Every fighter's own tests
for (const id of ROSTER) await import(`./fighters/${id}.mjs`);
