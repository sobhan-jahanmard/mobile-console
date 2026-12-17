import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changeScreen, dropPlayer, navigate, resetPlayer, roster, screensChanged } from '../web/host/menu.js';
import { BTN, createSim, ROSTER } from '../games/duel/sim.js';
import { BUTTONS } from '../controllers/duel/buttons.js';
import { hitKeys } from '../controllers/duel/keys.js';
import { hitPattern, PRESS, pressPattern } from '../controllers/duel/haptics.js';
import { forMotor, onOff } from '../controllers/kit.js';
import { COMMON_MOVES, FIGHTER_MOVES } from '../controllers/duel/moves.js';

const game = JSON.parse(readFileSync(new URL('../games/duel/manifest.json', import.meta.url)));
function room() {
  const players = [1, 2, 3].map(number => resetPlayer({ number, connected: true, local: number === 1 }));
  const s = { phase: 0, index: 0, games: [game], players };
  changeScreen(s, 'catalog');
  return [s, ...players.map(p => (key = 'ok') => navigate(s, p, key))];
}

test('guests share catalog navigation, then own only their side and fighter', () => {
  const [s, host, a, b] = room();
  a('down'); host();
  assert.equal(s.screen, 'guide');
  b('back'); b();
  a('right'); a(); b('right'); b();
  assert.equal(s.screen, 'sides');
  b('left'); b();
  assert.deepEqual(roster(s).map(p => p.number), [3, 2]);
  host(); host('back');
  assert.equal(s.screen, 'characters');
  a('left'); a(); a('right'); a();
  assert.equal(s.screen, 'characters');
  assert.equal(s.players[1].character, 0);
  b(); a(); host(); a();
  assert.equal(s.screen, 'ready');
  a('back'); b();
  assert.equal(s.screen, 'ready');
  assert.equal(a(), 'start');
  assert.equal(b(), undefined);
  assert.equal(s.screen, 'loading');
});

test('without a TV the first menu also has the QR code, and a TV that joins closes it', () => {
  const [s, host, a] = room();
  s.tv = false;
  a('up'); a('up');
  assert.equal(s.cursor, 2);
  a();
  assert.equal(s.screen, 'invite');
  a('back');
  a('up');
  assert.equal(host(), 'resolution');
  a('up'); a();
  assert.equal(s.screen, 'invite');
  s.tv = true;
  screensChanged(s);
  assert.deepEqual([s.screen, s.cursor], ['catalog', 0]);
  a('up');
  assert.equal(host(), 'resolution');
});

test('disconnect during setup cancels pending starts and removes ready flags', () => {
  const [s, a, b] = room();
  a(); a(); b(); a(); b(); a(); b();
  assert.equal(s.screen, 'loading');
  const phase = s.phase;
  dropPlayer(s, s.players[1]);
  assert.ok(s.phase > phase);
  assert.equal(s.screen, 'sides');
  assert.ok(s.players.every(p => !p.ready && !p.locked && p.side === null));
});

test('pause, reconnect, resume and exit preserve control of the match', () => {
  const [s, a, b, watcher] = room();
  a(); a(); b();
  changeScreen(s, 'game');
  watcher('pause');
  assert.equal(s.screen, 'game');
  b('pause'); watcher('down'); watcher();
  assert.equal(s.screen, 'paused');
  a();
  assert.equal(s.screen, 'game');
  s.players[1].connected = false;
  dropPlayer(s, s.players[1]);
  a();
  assert.equal(s.screen, 'paused');
  s.players[1].connected = true;
  b('back');
  assert.equal(s.screen, 'game');
  a('pause'); b('down');
  assert.equal(a(), 'stop');
  assert.equal(s.screen, 'catalog');
});

test('selected characters persist across rounds, including mirror matches', () => {
  assert.deepEqual(game.characters.map(c => c.id), ROSTER);
  for (const picks of [['ember', 'frost'], ['ember', 'ember'], ['frost', 'frost']]) {
    const sim = createSim({ players: picks.map((ch, id) => ({ id, ch })) });
    for (let i = 0; i < 6000; i++) sim.step(1 / 60, {});
    assert.equal(sim.snapshot().rd, 2);
    assert.deepEqual(sim.snapshot().p.map(p => p.ch), picks);
  }
});

test('rematch returns to side selection with clean slots', () => {
  const [s, a, b] = room();
  a(); a(); b();
  changeScreen(s, 'results');
  b();
  assert.equal(s.screen, 'sides');
  assert.deepEqual(roster(s), [undefined, undefined]);
});

test('the menu and every game have their own controller folder with scoped styles', () => {
  const { games } = JSON.parse(readFileSync(new URL('../games/index.json', import.meta.url)));
  for (const id of ['menu', ...games]) {
    const read = file => readFileSync(new URL('../controllers/' + id + '/' + file, import.meta.url), 'utf8');
    assert.match(read('index.js'), /export function mount\(/);
    const css = read('style.css').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, selectors] of css.matchAll(/([^{}]+)\{/g)) {
      if (selectors.trim().startsWith('@')) continue;
      for (const s of selectors.split(',')) assert.match(s.trim(), new RegExp('^\\.(c-)?' + id + '\\b'), id + ': ' + s.trim());
    }
  }
});

test('duel buttons match the bits the simulation reads, and every fighter has a move list', () => {
  const bits = Object.fromEntries(BUTTONS.map((b, i) => [b.at, 1 << i]));
  assert.deepEqual(bits, { left: BTN.FP, top: BTN.BP, bottom: BTN.FK, right: BTN.BK, edge: BTN.BLOCK, l1: BTN.POWER, r1: BTN.THROW });
  for (const c of game.characters) assert.ok(FIGHTER_MOVES[c.id]?.length, c.id);
  assert.ok(COMMON_MOVES.length);
});

test('the split square gives one button, and two on a shared edge', () => {
  const hit = (x, y) => hitKeys(x, y, 172).sort();
  assert.deepEqual(hit(-120, 0), ['left']);
  assert.deepEqual(hit(0, -120), ['top']);
  assert.deepEqual(hit(0, 120), ['bottom']);
  assert.deepEqual(hit(120, 0), ['right']);
  assert.deepEqual(hit(-110, 110), ['bottom', 'left']);   // 1+3 = throw
  assert.equal(hit(-5, 4).length, 1);                     // near the centre: never two by accident
  assert.deepEqual(hit(-200, 0), []);
});

test('each button has its own vibration, also on motors that are only on or off', () => {
  const ids = BUTTONS.map(b => b.at);
  const felt = ids.map(at => onOff(forMotor(PRESS[at])));
  assert.equal(new Set(felt.map(String)).size, ids.length);
  for (const f of felt) f.forEach((ms, i) => assert.ok(i % 2 ? ms >= 50 : ms >= 28, 'too short for an Android motor: ' + f));
  const [punch, , kick] = felt;
  assert.ok(kick[0] >= punch[0] * 1.8);
  for (const at of ids) {
    const p = PRESS[at];
    assert.ok(p.every(([, , strength]) => strength <= 0.75), at + ' is as strong as a hit');
    for (let i = 1; i < p.length; i++) assert.ok(p[i][0] - p[i - 1][0] - p[i - 1][1] >= 50, at + ' gap');
  }
  assert.equal(pressPattern(['left', 'bottom']), PRESS.r1);
});

test('a hit is stronger and longer than any button, and grows with its power', () => {
  const length = p => p.at(-1)[0] + p.at(-1)[1];
  const light = hitPattern({ kind: 'hit', power: 0.3 }), strong = hitPattern({ kind: 'hit', power: 1, heavy: true }), ko = hitPattern({ kind: 'ko' });
  assert.ok(length(light) < length(strong) && length(strong) < length(ko));
  for (const p of [light, strong, ko]) {
    assert.equal(p[0][2], 1);
    assert.equal(onOff(p).length, 1);       // one solid shake, no gaps
  }
  for (const p of Object.values(PRESS)) assert.ok(onOff(forMotor(p))[0] < onOff(light)[0]);
});
