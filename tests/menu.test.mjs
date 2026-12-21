import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changeScreen, dropPlayer, navigate, resetPlayer, roster, screensChanged, returnFromTransfer } from '../web/host/menu.js';
import { BTN, createSim, ROSTER } from '../games/duel/sim.js';
import { BUTTONS } from '../controllers/duel/buttons.js';
import { hitKeys } from '../controllers/duel/keys.js';
import { hitPattern, PRESS, pressPattern } from '../controllers/duel/haptics.js';
import { forMotor, onOff } from '../controllers/kit.js';
import { FIGHTER_MOVES } from '../controllers/duel/moves.js';
import { installed, menuItems, viewKey, viewOptions } from '../web/shared/labels.js';

const game = JSON.parse(readFileSync(new URL('../games/duel/manifest.json', import.meta.url)));
function room() {
  const players = [1, 2, 3].map(number => resetPlayer({ number, connected: true, local: number === 1 }));
  const packs = Object.fromEntries(['duel', 'ember', 'frost', 'shadow', 'temple'].map(id => [id, { installed: true }]));
  const s = { phase: 0, index: 0, games: [game], players, packs };
  changeScreen(s, 'catalog');
  return [s, ...players.map(p => (key = 'ok') => navigate(s, p, key))];
}

test('guests share catalog navigation, then own only their side and fighter', () => {
  const [s, host, a, b] = room();
  a('down'); host(); b(); host();
  assert.equal(s.screen, 'sides');
  a('right'); b('right');
  assert.equal(s.notice, 'taken');
  a(); b('left'); host('left');
  assert.equal(s.notice, 'full');
  assert.equal(s.screen, 'sides');
  b();
  assert.deepEqual(roster(s).map(p => p.number), [3, 2]);
  host(); host('back');
  assert.equal(s.screen, 'characters');
  a('left'); a(); a('right'); a();
  assert.equal(s.screen, 'characters');
  assert.equal(s.players[1].character, 0);
  b(); host();
  assert.equal(s.screen, 'arenas');
  b('right'); b();
  assert.equal(s.players[2].vote, 0);         // one arena: Fire Temple
  assert.equal(a(), 'start');
  assert.equal(s.arena, 'temple');
  assert.equal(b(), undefined);
  assert.equal(s.screen, 'loading');
});

test('invite closes on TV connection, settings allow a host to change quality and language', () => {
  const [s, host, a] = room();
  s.tv = false;
  a('left');
  assert.equal(s.screen, 'invite');
  s.tv = true;
  screensChanged(s);
  assert.deepEqual([s.screen, s.cursor], ['catalog', 0]);
  a('up'); a(); a('down');
  assert.equal(host(), 'resolution');
  host('up'); host(); host('down');
  assert.equal(host(), 'language');
  assert.equal(s.lang, 'fa');
});

test('graphics setting is host-only, shows its level and rebuilds the game view', () => {
  const [s, host, a] = room();
  s.lang = 'en'; s.res = '720p';
  host('up'); host();
  assert.equal(s.screen, 'settings');
  host('down'); host('down');
  assert.equal(a(), undefined);
  assert.equal(s.notice, 'hostOnly');
  assert.equal(host(), 'graphics');
  assert.match(menuItems(s)[2], /Graphics · Auto/);
  s.gfx = 'high';
  assert.match(menuItems(s)[2], /High/);
  s.game = game;
  assert.equal(viewOptions(s).gfx, 'high');
  const key = viewKey(s);
  s.gfx = 'low';
  assert.notEqual(viewKey(s), key);
});

function seats(a, b) {
  a(); a(); a();
  a('left'); a(); b('right'); b();
}

test('guest add-on prompt preserves the other lock and allows pause and retry by the requester', () => {
  const [s, a, b, watcher] = room();
  s.packs.shadow.installed = false;
  seats(a, b); a(); b('right');
  assert.equal(b(), undefined);
  assert.equal(s.transfer.status, 'confirm');
  assert.equal(watcher(), undefined);
  b('down'); assert.equal(b(), 'close');
  returnFromTransfer(s);
  assert.equal(s.screen, 'characters');
  assert.equal(roster(s)[0].locked, true);
  b(); assert.equal(b(), 'download');
  s.transfer.status = 'progress';
  assert.equal(b(), 'pause');
  s.transfer.status = 'paused';
  assert.equal(b(), 'download');
  s.packs.shadow.installed = true;
  returnFromTransfer(s);
  b();
  assert.equal(s.screen, 'arenas');
});

test('a mandatory fighter update blocks selection and leaves the other fighter locked', () => {
  const [s, a, b] = room();
  seats(a, b); a();
  Object.assign(s.packs.ember, { installed: false, present: true, update: true });
  b();
  assert.equal(s.screen, 'transfer');
  assert.deepEqual(s.transfer.ids, ['ember']);
  assert.equal(s.transfer.update, true);
  assert.equal(s.transfer.continue, true);
  returnFromTransfer(s);                   // Back from the update prompt
  assert.equal(roster(s)[0].locked, true);
  b();
  assert.equal(s.screen, 'transfer');      // The old copy cannot be selected
  s.packs.ember.installed = true;
  returnFromTransfer(s);
  b();
  assert.equal(s.screen, 'arenas');
});

test('a rematch still gates an arena update and keeps its results if the prompt closes', () => {
  const [s, a, b] = room();
  seats(a, b); a(); b(); a(); b();
  changeScreen(s, 'results');
  const results = s.results = { scores: [2, 0] };
  Object.assign(s.packs.temple, { installed: false, present: true, update: true });
  a();
  assert.equal(s.screen, 'transfer');
  assert.equal(s.transfer.id, 'temple');
  returnFromTransfer(s);
  assert.equal(s.results, results);
  assert.equal(s.screen, 'results');
});

test('single player uses one controller and an installed opponent, with direct arena choice', () => {
  const [s, host, guest] = room();
  s.packs.shadow.installed = false;
  host(); host(); host('down'); host();
  assert.equal(s.screen, 'characters');
  assert.ok(installed(s, game.characters[s.cpu.character]));
  assert.notEqual(game.characters[s.cpu.character].id, 'shadow');
  guest('right'); guest();
  assert.equal(s.screen, 'characters');
  host();
  assert.equal(s.screen, 'arenas');
  host('right'); assert.equal(host(), 'start');
  assert.equal(s.arena, 'temple');
  changeScreen(s, 'results');
  host('down'); host(); host('back');
  assert.equal(s.screen, 'hub');
  assert.equal(s.cpu, null);
  assert.deepEqual(roster(s), [undefined, undefined]);
});

test('practice: the third hub item seats the computer as a dummy; leaving the hub clears it', () => {
  const [s, host] = room();
  host(); host(); host('down'); host('down'); host();
  assert.equal(s.screen, 'characters');
  assert.equal(s.practice, true);
  assert.ok(s.cpu);
  host('back');
  assert.equal(s.practice, false);
  const [t, h2] = room();
  h2(); h2(); h2('down'); h2();
  assert.equal(t.practice, false, 'single player is not practice');
  const [u, h3] = room();
  h3(); h3(); h3('down'); h3('down'); h3('down'); h3();
  assert.equal(u.screen, 'guide');
});

test('CPU approaches and damages an idle human using standard fight inputs', () => {
  for (const ch of ROSTER) {
    const sim = createSim({ players: [{ id: 'host', ch: 'frost' }, { id: 'cpu', ch, cpu: true }] });
    for (let i = 0; i < 1800; i++) sim.step(1/60, {});
    const { p } = sim.snapshot();
    assert.ok(p[0].hp < 100 || p[1].s > 0, ch);
  }
});

test('outfit two goes to whoever locks second, including the left player', () => {
  const [s, a, b] = room();
  seats(a, b);
  b('left'); b(); a();
  assert.equal(s.screen, 'arenas');
  assert.deepEqual(roster(s).map(p => p.skin), [1, 0]);
  a('back'); a(); b();
  assert.deepEqual(roster(s).map(p => p.skin), [0, 1]);
});

test('disconnect during setup cancels pending starts and removes ready flags', () => {
  const [s, a, b] = room();
  seats(a, b); a(); b(); a(); b();
  assert.equal(s.screen, 'loading');
  const phase = s.phase;
  dropPlayer(s, s.players[1]);
  assert.ok(s.phase > phase);
  assert.equal(s.screen, 'sides');
  assert.ok(s.players.every(p => !p.ready && !p.locked && p.side === null));
});

test('pause, reconnect, resume and exit preserve control of the match', () => {
  const [s, a, b, watcher] = room();
  seats(a, b);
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
  for (const picks of [['ember', 'frost'], ['ember', 'ember'], ['frost', 'frost'], ['shadow', 'frost'], ['shadow', 'shadow']]) {
    const sim = createSim({ players: picks.map((ch, id) => ({ id, ch })) });
    for (let i = 0; i < 6000; i++) sim.step(1 / 60, {});
    assert.equal(sim.snapshot().rd, 2);
    assert.deepEqual(sim.snapshot().p.map(p => p.ch), picks);
  }
});

test('rematch preserves slots, repick unlocks fighters, Home clears slots', () => {
  const [s, a, b] = room();
  seats(a, b); a(); b(); a(); b();
  changeScreen(s, 'results');
  assert.equal(b(), 'start');
  assert.equal(s.screen, 'loading');
  changeScreen(s, 'results');
  b('down'); b();
  assert.equal(s.screen, 'characters');
  assert.ok(roster(s).every(p => !p.locked));
  changeScreen(s, 'results');
  b('up'); b();
  assert.equal(s.screen, 'catalog');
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
