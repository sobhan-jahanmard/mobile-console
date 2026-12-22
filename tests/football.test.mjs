// Football: the ball's flight, kicks, skills, tackles, the keeper and the match clock
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, BTN } from '../games/football/sim.js';
import { readFileSync } from 'node:fs';
import { BUTTONS } from '../controllers/football/buttons.js';
import { BITS } from '../controllers/football/gestures.js';
import { hitPattern, pressPattern } from '../controllers/football/haptics.js';
import { KITS } from '../games/football/teams.js';
import { changeScreen, navigate, resetPlayer, roster } from '../web/host/menu.js';
import { layout } from '../web/shared/menu-view.js';
import { menuItems, viewKey } from '../web/shared/labels.js';
import { crossing, fly, moveBall, newBall, PITCH, R, reach } from '../games/football/ball.js';

const N = { x: 0, y: 0, b: 0 }, STEP = 1 / 60;
const man = (id, cpu = false) => ({ id, name: id, color: '#fff', ch: 0, cpu });
// Player a attacks to the right. a's first outfield player has the ball, everyone else stands far from the action
function kickabout(seed = 7) {
  const sim = createSim({ lang: 'en', seed, players: [man('a'), man('b')] }), { debug } = sim;
  for (let i = 0; i < 400 && sim.snapshot().ph !== 'play'; i++) sim.step(STEP, {});
  const [me, foe] = [debug.all[4], debug.all[6]];
  debug.all.forEach((p, i) => { if (i % 5) { p.x = i < 5 ? -8 : -2; p.z = i % 5 * 2.4 - 6; p.vx = p.vz = 0; } });
  me.x = 8; me.z = -3; me.f = 0;
  debug.ball.x = 8.5; debug.ball.z = -3;
  debug.take(me);
  return { sim, debug, me, foe };
}
function play(sim, steps, b = N) {
  const events = [];
  for (const [input, frames] of steps) for (let i = 0; i < frames; i++) events.push(...sim.step(STEP, { a: input, b }));
  return events;
}
const kinds = (events, type) => events.filter(e => e.type === type).map(e => e.kind);

test('spin bends the ball, and an aimed kick lands where it was aimed with the same flight', () => {
  const straight = { ...newBall(), y: 1, vx: 20, vy: 4 }, bent = { ...straight, wy: 60 };
  for (let i = 0; i < 40; i++) { fly(straight, STEP); fly(bent, STEP); }
  assert.ok(Math.abs(straight.z) < 1e-9);
  assert.ok(Math.abs(bent.z) > 1);
  const from = { x: 8, y: R, z: -4 }, to = { x: PITCH.L, y: 1.6, z: 2.2 }, w = [0, 60, 0];
  const b = { ...from, ...reach(from, to, 0.8, w), wx: 0, wy: 60, wz: 0 };
  for (let i = 0; i < 48; i++) fly(b, STEP);
  assert.ok(Math.hypot(b.x - to.x, b.y - to.y, b.z - to.z) < 0.05);
});

test('goal, post, bar and boards: only a ball inside the frame counts', () => {
  const at = (y, z) => { const b = { ...newBall(), x: 20, y, z, vx: 20 }; for (let i = 0; i < 30; i++) { const h = moveBall(b, STEP); if (h === 'goal' || h === 'post' || h === 'wall') return h; } };
  assert.equal(at(1, 0), 'goal');
  assert.equal(at(1.2, -2), 'goal');
  // At any speed, also when the line is crossed in two small steps
  for (let v = 2; v < 32; v += 0.37) {
    const b = { ...newBall(), x: 21, y: 1, vx: v, vy: 3 };
    let hits = 0;
    for (let i = 0; i < 90; i++) hits += moveBall(b, STEP) === 'goal';
    assert.equal(hits, 1, 'one goal at ' + v.toFixed(2) + ' m/s');
  }
  assert.equal(at(1, PITCH.GOAL), 'post');
  assert.equal(at(PITCH.BAR + 0.1, 0), 'post');
  assert.equal(at(1, 6), 'wall');
  const c = crossing({ ...newBall(), x: 10, y: 1, vx: 20, vy: 2 }, 20);
  assert.ok(c && c.t > 0.45 && c.t < 0.6);
});

test('each kick button gives its own kick, and R1 or L1 with shoot changes it', () => {
  const cases = [[BTN.PASS, 'pass'], [BTN.THROUGH, 'through'], [BTN.LOB, 'lob'], [BTN.SHOOT, 'shot'],
    [BTN.SHOOT | BTN.FINESSE, 'finesse'], [BTN.SHOOT | BTN.SKILL, 'chip']];
  for (const [b, kind] of cases) {
    const { sim } = kickabout();
    assert.deepEqual(kinds(play(sim, [[{ x: -0.6, y: 0.4, b }, 14], [N, 20]]), 'kick'), [kind], kind);
  }
});

test('a pass reaches the team mate in the direction of the stick, and control goes with it', () => {
  const { sim, debug } = kickabout();
  debug.all[2].x = 2; debug.all[2].z = 5; debug.all[3].x = 3; debug.all[3].z = -10;
  play(sim, [[{ x: -0.6, y: -0.8, b: BTN.PASS }, 8], [N, 90]]);
  assert.equal(debug.owner, debug.all[2]);
  assert.equal(sim.snapshot().p[0].ctl, 2);
});

test('a finesse shot curves around the straight line and is not faster than a normal shot', () => {
  const shoot = b => {
    const { sim, debug } = kickabout(), path = [];
    debug.all[5].cool = 1e6;                            // no keeper
    play(sim, [[{ x: 1, y: -0.5, b }, 22], [N, 1]]);
    for (let i = 0; i < 60; i++) {
      if (sim.step(STEP, {}).some(e => ['goal', 'post', 'wall', 'bounce'].includes(e.type))) break;
      if (!debug.owner) path.push({ ...debug.ball });
    }
    const a = path[0], z = path[path.length - 1];
    const bend = Math.max(...path.map(p => Math.abs(p.z - (a.z + (z.z - a.z) * (p.x - a.x) / (z.x - a.x)))));
    return { bend, speed: Math.hypot(a.vx, a.vz) };
  };
  const normal = shoot(BTN.SHOOT), finesse = shoot(BTN.SHOOT | BTN.FINESSE);
  assert.ok(finesse.bend > 0.4, 'bend ' + finesse.bend);
  assert.ok(normal.bend < 0.15, 'bend ' + normal.bend);
  assert.ok(finesse.speed < normal.speed);
});

test('L1 gives the skills: still, to the side, back, and with the lob button', () => {
  const cases = [[{ x: 1, y: 0, b: BTN.SKILL }, 'stepover'], [{ x: 0, y: -1, b: BTN.SKILL }, 'elastico'], [{ x: -1, y: 0, b: BTN.SKILL }, 'roulette'],
    [{ x: 1, y: 0, b: BTN.SKILL | BTN.LOB }, 'rainbow']];
  for (const [input, kind] of cases) {
    const { sim, debug, me } = kickabout();
    const events = play(sim, [[input, 13], [N, 45]]);
    assert.deepEqual(kinds(events, 'skill'), [kind]);
    if (kind !== 'rainbow') assert.equal(debug.owner, me, kind + ' keeps the ball');
  }
});

test('a tackle wins the ball in front, not through a shielding skill', () => {
  const setup = shield => {
    const { sim, debug, me, foe } = kickabout();
    foe.x = 9.35; foe.z = -3; foe.f = Math.PI; debug.teams[1].ctl = foe.n; me.shield = shield;
    const events = play(sim, [[N, 20]], { x: 0, y: 0, b: BTN.SHOOT });
    return [debug.owner, foe, me, events];
  };
  const [owner, foe, , events] = setup(0);
  assert.equal(owner, foe);
  assert.ok(events.some(e => e.type === 'hit' && e.ids[0] === 'a'));
  const [kept, , me] = setup(60);
  assert.equal(kept, me);
});

test('the keeper saves some shots and lets some in', () => {
  let saved = 0, goals = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { sim } = kickabout(seed * 131);
    const events = play(sim, [[{ x: 1, y: seed % 2 ? 0.6 : -0.6, b: BTN.SHOOT }, 12 + seed % 24], [N, 90]]);
    saved += events.some(e => e.type === 'save'); goals += events.some(e => e.type === 'goal');
  }
  assert.ok(saved >= 5 && goals >= 5, `saved ${saved}, goals ${goals}`);
});

test('two computer teams finish a match with sane numbers, and snapshots are plain data', () => {
  let goals = 0;
  for (const seed of [11, 222, 3333, 44444]) {
    const sim = createSim({ lang: 'en', seed, players: [man('a', true), man('b', true)] });
    let n = 0;
    for (; !sim.over && n < 60 * 420; n++) {
      sim.step(STEP, {});
      if (n % 30) continue;
      const s = sim.snapshot();
      assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
      for (const [x, z] of s.a) assert.ok(Math.abs(x) <= PITCH.L && Math.abs(z) <= PITCH.W);
      assert.ok(Math.abs(s.b[0]) <= PITCH.L + PITCH.DEPTH && Math.abs(s.b[2]) <= PITCH.W);
    }
    assert.ok(sim.over, 'full time');
    const { p } = sim.snapshot();
    goals += p[0].s + p[1].s;
    assert.equal(sim.winner?.id ?? null, p[0].s === p[1].s ? null : p[0].s > p[1].s ? 'a' : 'b');
  }
  assert.ok(goals >= 3 && goals <= 40, goals + ' goals');
});

test('practice has no clock and the other team gives the ball back', () => {
  const sim = createSim({ lang: 'en', practice: true, seed: 5, players: [man('a'), man('cpu', true)] });
  for (let i = 0; i < 60 * 300; i++) sim.step(STEP, {});
  assert.equal(sim.over, false);
  assert.equal(sim.snapshot().tm, null);
});

test('the pad sends the bits the match reads, and every button has its own feel', () => {
  assert.deepEqual(BUTTONS.map(b => 1 << BUTTONS.indexOf(b)), BUTTONS.map(b => BITS[b.id]));
  const patterns = BUTTONS.map(b => JSON.stringify(pressPattern([b.at])));
  assert.equal(new Set(patterns).size, BUTTONS.length);
  assert.ok(hitPattern({ power: 1, heavy: true }).length);
});

test('menus: the Football tile opens the game without a download, from the hub to the kick-off', () => {
  const read = id => JSON.parse(readFileSync(new URL(`../games/${id}/manifest.json`, import.meta.url)));
  const games = [read('duel'), read('football')], players = [1, 2].map(number => resetPlayer({ number, name: 'P' + number, color: '#fff', connected: true, local: number === 1 }));
  // Kombat is not downloaded: football must not ask for any of its packs
  const packs = Object.fromEntries(['duel', 'ember', 'frost', 'shadow', 'temple'].map(id => [id, { installed: false, total: 1, done: 0 }]));
  const s = { phase: 0, index: 0, games, count: 2, players, packs, lang: 'en', res: '720p' };
  changeScreen(s, 'catalog');
  const host = (key = 'ok') => navigate(s, players[0], key);
  // What every page looks like for the pads and the TV
  const page = () => layout({ ...s, players: players.concat(s.cpu || []), game: s.game || s.games[s.index] });
  host('right'); host('right'); host('right'); host();
  assert.equal(s.screen, 'library');
  assert.equal(s.games[s.index].id, 'football');
  assert.match(page(), /football\/assets\/images\/park\.webp/);
  host();
  assert.equal(s.screen, 'hub');
  assert.doesNotMatch(page(), /games\/duel/);
  host('up'); host();
  assert.equal(s.screen, 'guide');
  assert.match(page(), /Finesse shot/); host(); assert.match(page(), /Rainbow flick/); host(); assert.match(page(), /Slide tackle/); host(); assert.match(page(), /Penalty/); host();
  assert.equal(s.screen, 'hub');
  host('down'); host('down'); host();
  assert.equal(s.screen, 'characters');
  assert.match(page(), /Choose teams/);
  s.cpu.character = 0;
  host();
  assert.equal(s.screen, 'arenas');
  assert.deepEqual(roster(s).map(p => p.skin), [1, 0], 'the same team twice: one plays in the away kit');
  assert.equal(host(), 'start');
  assert.equal(s.arena, 'park');
  assert.match(page(), /VS/);
  assert.equal(viewKey(s).split('.').length, 7);
  changeScreen(s, 'results');
  s.results = { winner: null, scores: [{ score: 1 }, { score: 1 }] };
  assert.ok(menuItems(s).includes('Rematch with new teams'));
  assert.doesNotMatch(page(), /games\/duel/);
  assert.equal(host(), 'start');
  for (const c of games[1].characters) assert.ok(KITS[c.id], c.id + ' has a kit');
});
