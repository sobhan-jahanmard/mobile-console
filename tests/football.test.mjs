// Football: the ball's flight, the goal, whole matches of the computer, menus.
// What a thumb does is in football-controls.test.mjs, the laws are in football-laws.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../games/football/sim.js';
import { readFileSync } from 'node:fs';
import { BUTTONS } from '../controllers/football/buttons.js';
import { BITS } from '../controllers/football/gestures.js';
import { hitPattern, pressPattern } from '../controllers/football/haptics.js';
import { KITS } from '../games/football/teams.js';
import { changeScreen, navigate, resetPlayer, roster } from '../web/host/menu.js';
import { layout } from '../web/shared/menu-view.js';
import { menuItems, viewKey } from '../web/shared/labels.js';
import { crossing, fly, moveBall, newBall, PITCH, R, reach } from '../games/football/ball.js';
import { man, STEP } from './football-stage.mjs';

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
  const at = (y, z) => { const b = { ...newBall(), x: PITCH.L - 2, y, z, vx: 20 }; for (let i = 0; i < 30; i++) { const h = moveBall(b, STEP); if (h === 'goal' || h === 'post' || h === 'wall') return h; } };
  assert.equal(at(1, 0), 'goal');
  assert.equal(at(1.2, -3), 'goal');
  // At any speed, also when the line is crossed in two small steps
  for (let v = 2; v < 32; v += 0.37) {
    const b = { ...newBall(), x: PITCH.L - 1, y: 1, vx: v, vy: 3 };
    let hits = 0;
    for (let i = 0; i < 90; i++) hits += moveBall(b, STEP) === 'goal';
    assert.equal(hits, 1, 'one goal at ' + v.toFixed(2) + ' m/s');
  }
  assert.equal(at(1, PITCH.GOAL), 'post');
  assert.equal(at(PITCH.BAR + 0.1, 0), 'post');
  assert.equal(at(1, 6), 'wall', 'past the post it rolls on to the boards');
  const c = crossing({ ...newBall(), x: 10, y: 1, vx: 20, vy: 2 }, 20);
  assert.ok(c && c.t > 0.45 && c.t < 0.6);
});

test('two computer teams finish a match with sane numbers, and snapshots are plain data', () => {
  let goals = 0;
  for (const seed of [11, 222, 3333, 44444]) {
    const sim = createSim({ lang: 'en', seed, players: [man('a', true), man('b', true)] });
    let n = 0;
    for (; !sim.over && n < 60 * 600; n++) {
      sim.step(STEP, {});
      if (n % 30) continue;
      const s = sim.snapshot();
      assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
      for (const [x, z] of s.a) assert.ok(Math.abs(x) <= PITCH.L + 3 && Math.abs(z) <= PITCH.W + 3);
      assert.ok(Math.abs(s.b[0]) <= PITCH.L + 5 && Math.abs(s.b[2]) <= PITCH.W + 5);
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
  host('right');
  assert.equal(s.screen, 'catalog');
  assert.equal(s.games[s.index].id, 'football');
  assert.match(page(), /football\/assets\/images\/park\.webp/);
  host();
  assert.equal(s.screen, 'video', 'Football is part of the app: nothing to download');
  assert.doesNotMatch(page(), /games\/duel/);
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
  assert.deepEqual(roster(s).map(p => p.skin), [0, 1], 'one team for both: the computer plays in the away kit');
  assert.equal(host(), 'start');
  assert.equal(s.arena, 'park');
  assert.match(page(), /VS/);
  assert.equal(viewKey(s).split('.').length, 8);
  changeScreen(s, 'results');
  s.results = { winner: null, scores: [{ score: 1 }, { score: 1 }] };
  assert.deepEqual(menuItems(s), ['Rematch', 'Football main menu', 'Consolak home']);
  assert.doesNotMatch(page(), /games\/duel/);
  assert.equal(host(), 'start');
  for (const c of games[1].characters) assert.ok(KITS[c.id], c.id + ' has a kit');
});
