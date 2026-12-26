import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { changeScreen, dropPlayer, navigate, openUpdate, resetPlayer, roster, screensChanged, returnFromTransfer, touch, turnStage } from '../web/host/menu.js';
import { standPicture } from '../web/shared/stage.js';
import { packCode, readInvite } from '../web/host/codes.js';
import { createBook, readCode } from '../web/host/friends.js';
import { dropName, guestName, isPicked, myName, newGuest, pickName, readName, sameName } from '../web/host/username.js';
import { addresses, isPeer } from '../web/host/lan.js';
import { layout } from '../web/shared/menu-view.js';
import { RESOLUTIONS } from '../web/shared/rtc.js';
import { BTN, createSim, ROSTER } from '../games/duel/sim.js';
import { BUTTONS } from '../controllers/duel/buttons.js';
import { hitKeys } from '../controllers/duel/keys.js';
import { hitPattern, PRESS, pressPattern } from '../controllers/duel/haptics.js';
import { forMotor, onOff } from '../controllers/kit.js';
import { FIGHTER_MOVES, MOVE_TABS, movePage } from '../controllers/duel/moves.js';
import { GRAPHICS, HOME, menuItems, menuKeys, okLabel, SIZES, blocked, viewKey, viewOptions } from '../web/shared/labels.js';

const read = id => JSON.parse(readFileSync(new URL(`../games/${id}/manifest.json`, import.meta.url)));
const game = read('duel'), football = read('football');
const waiting = (...parts) => ({ batch: 'cccc55556666', parts, versions: { consolak: '0.27.102', duel: '0.27.103' }, app: false, total: 1048576, done: 0 });
function room() {
  const players = [1, 2, 3].map(number => resetPlayer({ number, connected: true, local: number === 1 }));
  const s = { phase: 0, index: 0, games: [game], players, update: null, gfx: 'medium', res: '720p', joinUrl: 'http://10.0.0.2:8080/' };
  changeScreen(s, 'catalog');
  return [s, ...players.map(p => (key = 'ok') => navigate(s, p, key))];
}

test('guests share catalog navigation, then own only their side and fighter', () => {
  const [s, host, a, b] = room();
  a('down'); a('up'); host(); assert.equal(s.screen, 'video');
  b(); assert.equal(s.screen, 'hub');
  host(); host();                                           // Multiplayer, on this console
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
  assert.equal(s.players[2].vote, 1);         // Fire Temple, Persepolis, Alamut
  a('right'); a('right'); a('right'); assert.equal(s.players[1].vote, 0, 'after the last arena comes the first');
  a('right'); assert.equal(a(), 'start');
  assert.equal(s.arena, 'persepolis');        // both voted for it
  assert.equal(b(), undefined);
  assert.equal(s.screen, 'loading');
});

test('the first page: the games, the list on their left and the code for joining after them', () => {
  const [s, host, a] = room();
  s.games = [game, football];
  host('right'); assert.deepEqual([s.cursor, s.index], [1, 1]);
  const at = () => HOME[s.cursor - s.games.length];
  host('right'); host('down'); assert.deepEqual([s.cursor, s.index], [1, 1], 'the last game');
  host('left'); host('left'); assert.deepEqual([at(), s.index], ['home', 0]);
  host('down'); assert.equal(at(), 'settings'); host('down'); assert.equal(at(), 'invite');
  host('down'); assert.equal(at(), 'home'); host('up'); assert.equal(at(), 'invite');
  host('right'); assert.equal(s.cursor, 0);
  host('back'); assert.deepEqual([s.screen, s.cursor], ['catalog', 0]);
  host('left'); host(); assert.deepEqual([s.screen, s.cursor], ['catalog', 0], 'Home goes back to the games');
  host('right');
  host(); assert.equal(s.screen, 'video');
  host('back'); assert.deepEqual([s.screen, s.cursor], ['catalog', 1]);
  s.tv = false;
  a('left'); a('left'); a('up'); a();
  assert.equal(s.screen, 'invite');
  s.tv = true;
  screensChanged(s);
  assert.deepEqual([s.screen, s.cursor], ['catalog', 0]);
});

test('every menu shows a small version in its corner: the console\'s, or that of the game', () => {
  const [s] = room();
  Object.assign(s, { lang: 'en', games: [game, football], count: 2, versions: { consolak: '0.27.102', duel: '0.27.101' } });
  s.players.forEach(p => Object.assign(p, { name: 'P', color: '#fff' }));
  const shown = (screen, g = game) => /class="version" dir="ltr">v([\d.]+)</.exec(layout({ ...s, screen, game: g }))?.[1];
  for (const screen of ['catalog', 'settings']) assert.equal(shown(screen), '0.27.102', screen);
  for (const screen of ['hub', 'sides', 'guide']) assert.equal(shown(screen), '0.27.101', screen);
  assert.equal(shown('hub', football), '0.27.102', 'football comes with the console');
  s.versions = { consolak: 'aaaa11112222', duel: 'bbbb33334444' };
  assert.equal(shown('catalog'), undefined, 'a hash is not for people');
  s.versions = null; assert.equal(shown('hub'), undefined);
});

test('information is light yellow, a problem is red', () => {
  const [s] = room();
  Object.assign(s, { lang: 'en', games: [game], count: 1 });
  const box = notice => /<div class="(notice[^"]*)">([^<]+)</.exec(layout({ ...s, notice, game }));
  for (const notice of ['checking', 'updated', 'copied', 'recovered']) assert.equal(box(notice)[1], 'notice info', notice);
  for (const notice of ['error', 'storage', 'onlineLost', 'hostOnly']) assert.equal(box(notice)[1], 'notice', notice);
  assert.match(box('updated')[2], /newest version/);
});

test('settings: the language and the username, for the owner of the phone only', () => {
  const [s, host, a] = room();
  s.lang = 'en';
  a('options');
  assert.deepEqual([s.screen, menuItems(s)], ['settings', ['Language', 'Edit profile']]);
  a(); assert.equal(s.notice, 'hostOnly');
  host(); assert.equal(s.screen, 'language');
  host('down'); assert.equal(s.lang, 'en', 'moving to a language does not take it yet');
  assert.equal(host(), 'language');
  assert.equal(s.lang, 'fa');
  assert.equal(s.screen, 'settings');
  s.players[0].name = 'guest_123456789';
  assert.match(layout(s), /guest_123456789/);
  host('down'); assert.equal(host(), 'profile'); assert.equal(s.screen, 'settings');
  assert.equal(a(), undefined); assert.equal(s.notice, 'hostOnly');
  host('back'); assert.equal(s.screen, 'catalog');
});

test('the box above Home tells how to connect a TV; the code is there only with a network', () => {
  const [s, host] = room();
  Object.assign(s, { lang: 'en', display: '' });
  s.players.forEach(p => Object.assign(p, { name: 'P', color: '#fff' }));
  const box = () => /<div class="tvLink[^"]*">[\s\S]*?<\/div>/.exec(layout(s))[0];
  assert.match(box(), /HDMI/); assert.match(box(), /http:\/\/10\.0\.0\.2:8080\/tv/); assert.match(layout(s), /joinTile/);
  s.display = 'hdmi'; assert.match(box(), /connected[\s\S]*HDMI/); assert.doesNotMatch(box(), /http/);
  s.display = 'network'; assert.match(box(), /connected[\s\S]*\/tv/); assert.doesNotMatch(box(), /HDMI/);
  Object.assign(s, { display: '', joinUrl: '' });
  assert.match(box(), /HDMI/); assert.doesNotMatch(box(), /http/); assert.doesNotMatch(layout(s), /joinTile/);
  host('left'); host('up'); assert.equal(HOME[s.cursor - 1], 'settings', 'no code to stand on');
});

test('usernames: a new guest at every start, until one is picked', () => {
  const store = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
  const kept = store(), session = store(), first = myName(kept, session);
  assert.match(first, /^guest_\d{9}$/); assert.match(guestName(), /^guest_\d{9}$/);
  assert.equal(myName(kept, session), first, 'the page was only loaded again');
  assert.notEqual(myName(kept, store()), first, 'the app started again');
  assert.notEqual(newGuest(session), first);
  assert.equal(isPicked(kept), false);
  pickName('Ali_7', kept); assert.equal(isPicked(kept), true); assert.equal(myName(kept, store()), 'Ali_7');
  dropName(kept); assert.match(myName(kept, store()), /^guest_/);
  assert.equal(readName(' @Ali_7 '), 'Ali_7'); assert.equal(readName('سارا۷'), 'سارا۷');
  for (const bad of ['', 'ab', 'Ali 7', '<b>x</b>', 'a'.repeat(21)]) assert.equal(readName(bad), '', bad);
  assert.ok(sameName('ALI_7', 'ali_7') && !sameName('ali', 'ali_7'));
});

test('the picture page before a game: two rows, chosen by the host only, and Play waits for the check', () => {
  const [s, host, a] = room();
  s.lang = 'en';
  assert.deepEqual(SIZES, Object.keys(RESOLUTIONS));
  host(); assert.equal(s.screen, 'video');
  assert.equal(okLabel(s), 'Play');
  a('right'); assert.deepEqual([s.gfx, s.notice], ['medium', 'hostOnly']);
  host('right'); host('right'); assert.equal(s.gfx, 'high', 'the row ends at the best one');
  host('down'); host('left'); assert.deepEqual([s.gfx, s.res], ['high', '480p']);
  assert.equal(touch(s, s.players[1], 'gfx0'), null);
  assert.equal(touch(s, s.players[0], 'gfx0'), 'select');
  assert.deepEqual([s.gfx, s.cursor, s.screen], ['low', 0, 'video']);
  s.video = { checking: true };
  host(); assert.equal(s.screen, 'video');
  s.video = { gfx: 'high', res: '720p', name: 'Phone' };
  s.game = game; s.players.forEach(p => Object.assign(p, { name: 'P', color: '#fff' }));
  const page = layout(s);
  assert.equal(page.match(/<em>Recommended<\/em>/g).length, 2);
  assert.match(page, /class="chosen" data-tap="gfx0"/);
  assert.match(page, /data-tap="gfx2"><b[^>]*>High<\/b><small>[^<]*<\/small><em>Recommended/);
  host(); assert.equal(s.screen, 'hub');
});

// A finger on the menu itself: the id is the data-tap of an item, exactly as the host receives it.
const tapper = s => (p, id) => { const key = touch(s, p, id); return key && key !== 'select' ? navigate(s, p, key) : key; };

test('touch only selects, on every page; Enter does it', () => {
  const [s] = room(), [host, a, b] = s.players, tap = tapper(s), ok = p => navigate(s, p, 'ok');
  assert.equal(tap(host, 'settings'), 'select'); assert.deepEqual([s.screen, s.cursor], ['catalog', 1 + HOME.indexOf('settings')]);
  assert.equal(tap(host, 'game0'), 'select'); assert.equal(tap(host, 'game0'), 'select');
  assert.equal(tap(host, 'game5'), null);
  assert.equal(s.screen, 'catalog', 'a second touch opens nothing either');
  ok(host); ok(host); assert.equal(s.screen, 'hub');
  tap(a, '1'); tap(a, '0'); assert.deepEqual([s.screen, s.cursor], ['hub', 0]);
  ok(a); assert.equal(s.screen, 'multi');
  tap(a, 'tab1'); assert.deepEqual([s.screen, s.tab], ['multi', 1]); tap(a, 'tab0');
  assert.equal(tap(a, 'here'), 'select'); assert.equal(s.screen, 'multi');
  ok(a); assert.equal(s.screen, 'sides');
  tap(a, '1'); tap(a, '1'); assert.deepEqual([a.aim, a.side], [1, null]);
  tap(b, '1'); assert.equal(s.notice, 'taken');
  ok(a); assert.equal(a.side, 1);
  tap(b, '0'); ok(b); assert.equal(s.screen, 'characters');
  tap(host, '2'); assert.equal(host.character, 0, 'a spectator picks nothing');
  tap(b, '2'); tap(b, '2'); assert.deepEqual([b.character, b.locked], [2, false]);
  ok(b); assert.equal(b.locked, true);
  assert.equal(tap(b, '0'), null); assert.equal(b.character, 2, 'a locked pick stays');
  tap(a, '99'); tap(a, 'x'); assert.equal(a.character, 1);
  ok(a); assert.equal(s.screen, 'arenas');
  tap(b, '0'); tap(a, '0'); assert.equal(s.screen, 'arenas');
  ok(b); assert.equal(ok(a), 'start');
  changeScreen(s, 'paused');
  const home = String(menuKeys(s).indexOf('home'));
  assert.equal(tap(b, home), 'select'); assert.equal(s.screen, 'paused');
  assert.equal(ok(b), 'stop'); assert.equal(s.screen, 'catalog');
});

test('every item that can be touched is on the page, and an invitation is never answered by a touch meant for the list', () => {
  const [s] = room(), tap = tapper(s), host = s.players[0];
  Object.assign(s, { lang: 'en', tv: true, joinUrl: 'http://10.0.0.2/', games: [game, football] });
  s.players.forEach((p, i) => Object.assign(p, { name: 'P' + i, color: '#fff' }));
  assert.match(layout(s), /data-tap="invite"[\s\S]*data-tap="home"[\s\S]*data-tap="settings"[\s\S]*data-tap="game0"[\s\S]*data-tap="game1"[\s\S]*Coming soon/);
  assert.doesNotMatch(layout(s), /genre|racing|adventure/i, 'no categories');
  tap(host, 'invite'); assert.deepEqual([s.screen, s.cursor], ['catalog', 2 + HOME.indexOf('invite')]);
  changeScreen(s, 'online'); s.game = game;
  s.online = { status: 'ready', players: [{ id: 71, name: 'Ali' }] };
  assert.match(layout(s), /data-tap="id71"/);
  s.online.incoming = { from: { id: 5, name: 'Sara' } };
  assert.equal(tap(host, 'id71'), null);
  assert.match(layout(s), /data-tap="in0"/);
  assert.equal(tap(host, 'in0'), 'select');
  assert.equal(navigate(s, host, 'ok'), 'online-accept');
});

test('a second player on the same fighter sees the second colours before locking in', () => {
  const [s] = room(), [host, a] = s.players;
  Object.assign(s, { lang: 'en', res: '480p', gfx: 'auto', tv: true, game, screen: 'characters' });
  s.players.forEach((p, i) => Object.assign(p, { name: 'P' + i, color: '#fff', side: i < 2 ? i : null, character: 1 }));
  assert.doesNotMatch(layout(s), / II</);
  host.locked = true;
  assert.match(layout(s), /class="plate p1">.*? II</);
  a.character = 0;
  assert.doesNotMatch(layout(s), / II</);
});

test('every fighter stands whole on a stage beside the list and turns; a new one shows his face first', () => {
  const [s] = room(), [host, a, b] = s.players, tap = tapper(s);
  Object.assign(s, { lang: 'en', tv: true, game, games: [game] });
  s.players.forEach((p, i) => Object.assign(p, { name: 'P' + i, color: '#fff', side: i < 2 ? i : null }));
  changeScreen(s, 'characters'); host.character = 0; a.character = 1;
  assert.match(layout(s), /data-stage="0" data-sheet="[^"]*frost\.webp"[\s\S]*frost-l\.webp[\s\S]*data-stage="1" data-sheet="[^"]*ember\.webp"[\s\S]*ember-r\.webp/);
  assert.ok(turnStage(s, host, 'turn0:16')); assert.equal(host.turn, 16);
  assert.ok(turnStage(s, host, 'turn1:40'), 'the other one too'); assert.equal(a.turn, 8);
  assert.equal(turnStage(s, b, 'turn0:3'), false, 'not somebody who only watches');
  for (const key of ['turn2:1', 'turn0:', 'turn0:-1', 'turn0:999', 'turn']) assert.equal(turnStage(s, host, key), false, key);
  const page = layout(s); host.turn = 5; assert.equal(layout(s), page, 'turning does not draw the page again');
  tap(host, '0'); assert.equal(host.turn, 5); tap(host, '2'); assert.equal(host.turn, 0);
  a.locked = true; assert.ok(turnStage(s, a, 'turn1:9'), 'also after choosing'); assert.equal(a.turn, 9);
  changeScreen(s, 'arenas'); assert.equal(turnStage(s, host, 'turn0:4'), false);
  for (const c of game.characters) {
    assert.ok(c.stand.length === 2 && c.stand.every(n => n > 0.4 && n < 3.5), c.id);
    for (const skin of [0, 1]) for (const side of [undefined, 0, 1]) assert.ok(statSync(new URL('..' + standPicture(game, c, skin, side), import.meta.url)).size > 5000, c.id);
  }
});

test('picture sizes go up from 480p in shapes a video encoder takes, each with a higher bitrate', () => {
  const sizes = Object.values(RESOLUTIONS);
  assert.deepEqual(Object.keys(RESOLUTIONS), ['480p', '720p', '1080p']);
  sizes.forEach((r, i) => { assert.equal(r.w % 16, 0); assert.ok(!i || r.bitrate > sizes[i - 1].bitrate); });
});

test('the picture settings rebuild the game view; only the recommended ones may get simpler by themselves', () => {
  const [s] = room();
  Object.assign(s, { lang: 'en', game, gfx: 'high', adapt: true });
  assert.equal(viewOptions(s).gfx, 'auto-high');
  const key = viewKey(s);
  s.adapt = false;
  assert.equal(viewOptions(s).gfx, 'high');
  assert.notEqual(viewKey(s), key);
  for (const [k, v] of [['gfx', 'low'], ['res', '1080p']]) { const before = viewKey(s); s[k] = v; assert.notEqual(viewKey(s), before); }
  assert.deepEqual(GRAPHICS, ['low', 'medium', 'high']);
});

test('the way out of a match: resume first, then another fighter, the game’s menu, and the home page last', () => {
  const [s, a, b] = room();
  s.lang = 'en';
  const pausedAt = item => { changeScreen(s, 'paused'); s.cursor = menuKeys(s).indexOf(item); return a(); };
  seats(a, b);
  changeScreen(s, 'paused');
  assert.deepEqual(menuItems(s), ['Resume', 'Select new fighter', 'Kombat main menu', 'Consolak home']);
  assert.equal(pausedAt('repick'), 'stop'); assert.equal(s.screen, 'characters');
  assert.deepEqual(roster(s).map(p => p.locked), [false, false]);
  assert.equal(pausedAt('mainMenu'), 'stop'); assert.equal(s.screen, 'hub');
  assert.equal(pausedAt('home'), 'stop'); assert.equal(s.screen, 'catalog');
  // Practice keeps its dummy when another fighter is chosen
  a(); a(); s.cursor = 2; a(); assert.equal(s.practice, true);
  assert.equal(pausedAt('repick'), 'stop');
  assert.deepEqual([s.screen, s.practice, !!s.cpu], ['characters', true, true]);
  // A game with one team has nothing to choose again: it can start over
  s.games = [football]; changeScreen(s, 'hub'); s.cursor = 2; a();
  changeScreen(s, 'paused');
  assert.deepEqual(menuItems(s), football.characters.length > 1 ? ['Resume', 'Select new team', 'Football main menu', 'Consolak home'] :
    ['Resume', 'Restart match', 'Football main menu', 'Consolak home']);
  if (football.characters.length === 1) { assert.equal(pausedAt('restart'), 'restart'); assert.equal(s.screen, 'loading'); }
  changeScreen(s, 'results');
  assert.equal(menuKeys(s)[0], 'rematch'); assert.equal(menuKeys(s).at(-1), 'home');
});

function seats(a, b) {
  a(); a(); a(); a();
  a('left'); a(); b('right'); b();
}

test('an update of Consolak is required, has no way back, and belongs to whoever asked for it', () => {
  const [s, host, a, b] = room();
  Object.assign(s, { lang: 'en', games: [game, football], count: 2, update: waiting('consolak') });
  s.players.forEach(p => Object.assign(p, { name: 'P', color: '#fff' }));
  const page = () => layout({ ...s, game: s.games[s.index] });
  a();
  assert.deepEqual([s.screen, s.transfer.status, menuItems(s)], ['transfer', 'confirm', ['Update']]);
  assert.match(page(), /Update required/); assert.match(page(), /<h2>Consolak <bdi dir="ltr">0\.27\.102</); assert.match(page(), />1\.0 MB</);
  assert.equal(b(), undefined, 'another guest has no say in it');
  for (const status of ['confirm', 'progress', 'paused', 'failed', 'applying']) {
    s.transfer.status = status;
    for (const p of [a, host]) for (const key of ['back', 'down', 'up', 'left', 'right', 'options', 'info']) assert.equal(p(key), undefined, status + ' ' + key);
    assert.ok(menuItems(s).length < 2 && !/Not now|Cancel/.test(page()), status);
    assert.equal(s.screen, 'transfer');
  }
  s.transfer.status = 'confirm'; assert.equal(a(), 'download');
  s.transfer.status = 'progress'; assert.equal(a(), 'pause'); assert.match(page(), /<progress/);
  s.transfer.status = 'paused'; assert.equal(host(), 'download', 'the host phone may always work it');
  s.transfer.status = 'failed'; assert.equal(a(), 'download');
  s.transfer.status = 'applying'; assert.equal(a(), undefined); assert.equal(a('back'), undefined); assert.match(page(), /Installing/);
  returnFromTransfer(s);
  host('right'); host(); assert.equal(s.screen, 'transfer', 'football waits for it too');
});

test('an update of Kombat alone is asked for only in Kombat, and can be left', () => {
  const [s, host, a] = room();
  Object.assign(s, { lang: 'en', games: [game, football], count: 2, update: waiting('duel') });
  host('right'); host(); assert.equal(s.screen, 'video', 'football does not need it'); host('back');
  host('left'); a();
  assert.deepEqual([s.screen, s.transfer.game, blocked({ ...s })], ['transfer', 'duel', false]);
  assert.equal(host('back'), 'close');
  s.transfer.status = 'progress'; assert.equal(a('back'), 'close');
  s.transfer.status = 'applying'; assert.equal(a('back'), undefined);
  returnFromTransfer(s); assert.equal(s.screen, 'catalog');
});

test('both parts in one update, and one for a newer app says so and can be closed', () => {
  const [s, host] = room();
  Object.assign(s, { lang: 'en', games: [game, football], count: 2, update: waiting('consolak', 'duel') });
  s.players.forEach(p => Object.assign(p, { name: 'P', color: '#fff' }));
  const page = () => layout({ ...s, game: s.games[s.index] });
  openUpdate(s, s.players[0]);
  assert.match(page(), /Consolak <bdi dir="ltr">0\.27\.102<\/bdi> \+ Kombat <bdi dir="ltr">0\.27\.103</);
  assert.equal(host('back'), undefined); returnFromTransfer(s);
  host('right'); host(); assert.equal(s.screen, 'transfer'); returnFromTransfer(s);
  assert.deepEqual([s.screen, s.cursor], ['catalog', 1], 'back on the same game');
  s.update.app = true;
  host(); assert.deepEqual(menuItems(s), ['Back']); assert.match(page(), /new version of the app/);
  assert.equal(host(), 'close');
});

test('a hub that was open when the update appeared asks too, and gives the hub back', () => {
  const [s, host] = room();
  host(); host(); assert.equal(s.screen, 'hub');
  s.update = waiting('duel');
  host('down'); host(); assert.equal(s.screen, 'transfer');
  returnFromTransfer(s);
  assert.deepEqual([s.screen, s.cursor], ['hub', 1]);
});

test('single player uses one controller and any opponent, with direct arena choice', () => {
  const [s, host, guest] = room();
  host(); host(); host('down'); host();
  assert.equal(s.screen, 'characters');
  assert.ok(game.characters[s.cpu.character]);
  guest('right'); guest();
  assert.equal(s.screen, 'characters');
  host();
  assert.equal(s.screen, 'arenas');
  host('right'); assert.equal(host(), 'start');
  assert.equal(s.arena, 'persepolis');
  changeScreen(s, 'results');
  host('down'); host(); host('back');
  assert.equal(s.screen, 'hub');
  assert.equal(s.cpu, null);
  assert.deepEqual(roster(s), [undefined, undefined]);
});

test('practice: the third hub item seats the computer as a dummy; leaving the hub clears it', () => {
  const [s, host, guest] = room();
  host(); host(); host('down'); host('down'); host();
  assert.equal(s.screen, 'characters');
  assert.equal(s.practice, true);
  assert.ok(s.cpu);
  // How he stands is changed during the match, by who plays or on the host phone
  assert.deepEqual(s.dummy, { low: false, guard: false });
  const { dummy } = s, before = s.phase;
  s.screen = 'game';
  host('stance'); assert.deepEqual(dummy, { low: true, guard: false });
  host('guard'); assert.deepEqual(dummy, { low: true, guard: true });
  host('stance'); assert.deepEqual(dummy, { low: false, guard: true });
  guest('guard'); assert.deepEqual(dummy, { low: false, guard: true }, 'a guest who only watches changes nothing');
  assert.deepEqual([s.screen, s.phase], ['game', before]);
  s.screen = 'characters';
  host('back');
  assert.equal(s.practice, false);
  const [t, h2] = room();
  h2(); h2(); h2('down'); h2();
  assert.equal(t.practice, false, 'single player is not practice');
  const [u, h3] = room();
  h3(); h3(); h3('down'); h3('down'); h3('down'); h3();
  assert.equal(u.screen, 'multi', 'after the third comes the first again, Kombat has no page about itself');
});

// Kombat: one Multiplayer with three tabs
function multiplayer() {
  const [s, host, guest] = room();
  Object.assign(s, { lang: 'en', tv: true, joinUrl: 'http://10.0.0.2/' });
  s.players.forEach((p, i) => Object.assign(p, { name: 'P' + i, color: '#fff' }));
  host(); host();
  assert.deepEqual(menuItems(s), ['Multiplayer', 'Single Player', 'Practice']);
  host();
  assert.equal(s.screen, 'multi');
  s.online = { status: 'ready', near: [], friends: [], requests: [], players: [] };
  return [s, host, guest, tapper(s)];
}

test('Friends and Random wait for the check of connection and version, Local does not', () => {
  const [s, host, a] = room();
  Object.assign(s, { lang: 'en', game, server: true, online: { near: [], friends: [], requests: [], status: 'ready' } }); changeScreen(s, 'multi');
  s.game = game;
  for (const net of ['checking', 'offline']) {
    s.net = net; s.tab = 0;
    assert.deepEqual(menuKeys(s), ['here'], net);
    for (const tab of [1, 2]) {
      s.tab = tab; s.cursor = 0;
      assert.deepEqual(menuKeys(s), net === 'offline' ? ['retry'] : []);
      assert.match(layout(s), net === 'offline' ? /You are offline/ : /Checking your connection/);
      assert.doesNotMatch(layout(s), /findOpponent|inviteUser/);
      assert.equal(host('ok'), net === 'offline' ? 'net-check' : undefined);
      assert.equal(s.online.searching, undefined);
    }
  }
  s.net = 'offline'; a('ok'); assert.equal(s.notice, 'hostOnly');
  s.net = ''; assert.deepEqual(menuKeys(s), ['findOpponent']);
});

test('Kombat has one Multiplayer: local, friends and random, in reading direction', () => {
  const [s, host, guest, tap] = multiplayer();
  assert.match(layout(s), /tab0">Local<[\s\S]*tab1">Friends<[\s\S]*tab2">Random</);
  assert.match(layout(s), /Local<\/div>[\s\S]*Friends<svg class="proSeal"[\s\S]*Random<svg class="proSeal"/, 'online is Pro, this Wi-Fi is not');
  host('right'); assert.equal(s.tab, 1);
  host('right'); assert.equal(s.tab, 2);
  host('right'); assert.equal(s.tab, 0);
  s.lang = 'fa'; host('left'); assert.equal(s.tab, 1, 'the next tab is on the left in Persian');
  assert.equal(tap(s.players[0], 'tab0'), 'select'); assert.equal(s.tab, 0);
  guest('left'); assert.equal(s.tab, 1); guest('down'); guest(); assert.equal(s.notice, 'hostOnly', 'friends belong to the owner of the phone');
  guest('back'); assert.equal(s.screen, 'hub');
});

test('Local lists the phones on the Wi-Fi and invites one; a busy one is not asked', () => {
  const [s, host, guest, tap] = multiplayer();
  assert.deepEqual(menuKeys(s), ['here']);
  s.online.near = [{ id: 'lan-a', name: 'Ali <b>', busy: false, ping: 12 }, { id: 'lan-b', name: 'Sara', busy: true, ping: null }];
  const page = layout(s);
  assert.match(page, /data-tap="lan-a"[\s\S]*Ali &lt;b&gt;[\s\S]*12 ms[\s\S]*data-tap="lan-b"[\s\S]*Busy[\s\S]*data-tap="here"/);
  s.cursor = 0; assert.equal(okLabel(s), 'Invite');
  guest(); assert.equal(s.notice, 'hostOnly'); assert.equal(s.online.outgoing, undefined);
  host('down'); assert.equal(host(), undefined); assert.equal(s.notice, 'playerBusy');
  tap(s.players[0], 'lan-a'); assert.equal(host(), 'online-invite');
  assert.deepEqual(s.online.outgoing, { to: 'lan-a', name: 'Ali <b>' });
  assert.equal(tap(s.players[0], 'lan-b'), null, 'the list is gone while waiting');
  assert.equal(tap(s.players[0], 'tab1'), null);
  assert.equal(host('back'), 'online-cancel');
  s.online.outgoing = null; s.online.incoming = { from: { id: 'lan-b', name: 'Sara' } }; s.cursor = 0;
  assert.match(layout(s), /Sara<\/b> invited you/);
  assert.equal(guest(), undefined); assert.equal(host(), 'online-accept');
  host('down'); assert.equal(host(), 'online-decline'); assert.equal(host('back'), 'online-decline');
  s.online.incoming = null; s.online.peer = { id: 'lan-b', name: 'Sara', state: 'connecting' };
  assert.equal(host(), 'online-leave');
});

test('When the two phones can not reach each other, the page says so and offers another try', () => {
  const [s, host, guest, tap] = multiplayer();
  s.online.failed = { id: 'lan-b', name: 'Sara <b>', search: false };
  assert.match(layout(s), /No direct connection to this player:[\s\S]*Sara &lt;b&gt;[\s\S]*same Wi-Fi/);
  assert.deepEqual(menuItems(s), ['Retry', 'Back']);
  assert.equal(tap(s.players[0], 'tab1'), null);
  guest(); assert.ok(s.online.failed, 'only the owner of the phone answers it');
  assert.equal(host(), 'online-invite');
  assert.deepEqual([s.online.outgoing, s.online.failed], [{ to: 'lan-b', name: 'Sara <b>' }, null]);
  s.online.outgoing = null; s.online.failed = { id: 7, name: 'Ali', search: true };
  host(); assert.deepEqual([s.online.searching, s.online.failed], [true, null]);
  s.online.searching = false; s.online.failed = { id: 7, name: 'Ali', search: true };
  assert.equal(host('back'), undefined); assert.deepEqual([s.online.searching, s.online.failed, s.screen], [false, null, 'multi']);
  s.online.failed = { id: 'code-5', name: 'Nik', search: false };
  assert.deepEqual(menuItems(s), ['Back'], 'a used code can not be tried again');
});

test('Friends: requests first, a page for each friend, and the two buttons', () => {
  const [s, host] = multiplayer();
  s.server = true;
  host('right');
  assert.match(layout(s), /Your username: <code dir="auto">P0</); assert.match(layout(s), /Enter a friend’s username/);
  assert.equal(host(), 'user-ask'); host('down'); assert.equal(host(), 'user-share');
  Object.assign(s.online, { requests: [{ code: 'RRRRRRRRRRRR', name: 'Reza' }], friends: [
    { code: 'AAAAAAAAAAAA', name: 'Ali', id: 7, state: 'online' }, { code: 'BBBBBBBBBBBB', name: 'Sara', id: 8, state: 'busy' }, { code: 'CCCCCCCCCCCC', name: '', id: null, state: 'asked' }] });
  s.cursor = 0;
  host(); assert.deepEqual(menuItems(s), ['Accept', 'Ignore']); assert.equal(host(), 'friend-accept'); assert.equal(s.online.act, 'RRRRRRRRRRRR');
  host(); host('down'); assert.equal(host(), 'friend-ignore');
  s.cursor = 1; host(); assert.deepEqual(menuItems(s), ['Ask to play', 'Remove friend']);
  host('back'); assert.equal(menuKeys(s)[s.cursor], 'fr-AAAAAAAAAAAA', 'back on the same row');
  host(); assert.equal(host(), 'online-invite'); assert.deepEqual(s.online.outgoing, { to: 7, name: 'Ali' });
  s.online.outgoing = null; s.cursor = 2; host(); assert.equal(host(), undefined); assert.equal(s.notice, 'playerBusy');
  s.cursor = 3; assert.match(layout(s), /CCCC-CCCC-CCCC[\s\S]*Waiting for them/);
  host(); assert.deepEqual(menuItems(s), ['Remove friend']); assert.equal(host(), 'friend-remove');
});

test('Random says "Coming soon" until it is opened, and leaves nothing to press', () => {
  const [s, host] = multiplayer();
  host('left'); assert.equal(s.tab, 2);
  assert.match(layout(s), /Coming soon/); assert.deepEqual(menuKeys(s), []);
  host('down'); host('up'); assert.equal(host(), undefined);
  assert.deepEqual([s.cursor, s.screen, s.notice, okLabel(s)], [0, 'multi', '', 'OK']);
  host('right'); assert.deepEqual([s.tab, menuKeys(s)], [0, ['here']]);
  host('back'); assert.equal(s.screen, 'hub');
});

test('Random searches until it is stopped, and stops behind another tab', () => {
  const [s, host, guest, tap] = multiplayer(), on = s.online;
  s.server = true;
  host('left'); assert.equal(s.tab, 2);
  assert.equal(okLabel(s), 'Search');
  host(); assert.equal(on.searching, true); assert.deepEqual(menuItems(s), ['Stop searching']);
  host('right'); assert.equal(s.tab, 2, 'the stick does not end a search by accident');
  guest(); assert.equal(on.searching, true);
  host('back'); assert.deepEqual([on.searching, s.screen], [false, 'multi']);
  host(); tap(s.players[0], 'tab0'); assert.deepEqual([on.searching, s.tab], [false, 0]);
  host('back'); assert.equal(s.screen, 'hub');
});

test('Friends without a server: swap two codes, and nobody is saved', () => {
  const [s, host, guest, tap] = multiplayer(), on = s.online, me = s.players[0];
  s.tab = 1; s.cursor = 0;
  assert.deepEqual(menuItems(s), ['Invite a friend', 'I got a code']);
  assert.match(layout(s), /data-tap="makeInvite"[\s\S]*data-tap="enterCode"/); assert.doesNotMatch(layout(s), /onlineRow/);
  guest(); assert.equal(s.notice, 'hostOnly');
  assert.equal(host(), 'code-make'); tap(me, 'enterCode'); assert.equal(host(), 'code-ask');
  on.swap = { role: 'host', making: true, name: '' }; s.cursor = 0;
  assert.match(layout(s), /Making your code/); assert.equal(host('down'), undefined); assert.equal(host(), undefined);
  on.swap.making = false;
  assert.deepEqual(menuItems(s), ['Paste their reply', 'Send again']);
  assert.equal(tap(me, 'tab0'), null, 'a finger on a tab does not throw the invitation away');
  host('right'); assert.equal(s.tab, 1); s.cursor = 0;
  assert.equal(host(), 'code-ask'); host('down'); assert.equal(host(), 'code-share'); assert.equal(host('back'), 'code-cancel');
  assert.equal(guest('back'), undefined);
  on.swap = { role: 'guest', making: false, name: 'Ali <b>' }; s.cursor = 0;
  assert.match(layout(s), /Ali &lt;b&gt;[\s\S]*Send this reply back/); assert.equal(host(), 'code-share');
});

test('invitation codes: short, found in any message, and refused when damaged', () => {
  const print = Array.from({ length: 32 }, (_, i) => (i * 7 + 3).toString(16).padStart(2, '0').toUpperCase()).join(':');
  const sdp = `v=0\r\na=ice-ufrag:aB+/\r\na=ice-pwd:abcdefghijklmnopqrstuv+/\r\na=fingerprint:sha-256 ${print}\r\n`;
  const candidates = ['candidate:1 1 udp 2122260223 192.168.1.4 50000 typ host generation 0', 'candidate:2 1 udp 1 0b1c.local 50001 typ host',
    'candidate:3 1 tcp 1 192.168.1.4 9 typ host tcptype active', 'candidate:4 1 udp 1686052607 5.6.7.8 61000 typ srflx raddr 0.0.0.0 rport 0',
    'candidate:4 1 udp 1686052607 5.6.7.8 61000 typ srflx raddr 0.0.0.0 rport 0', 'candidate:5 1 udp 1 2a01:4f8::1f 443 typ srflx raddr :: rport 0'];
  const { code, far } = packCode({ type: 'offer', rules: 3, number: 51234, name: 'علی', sdp, candidates });
  assert.equal(far, true); assert.ok(code.length < 220, 'length ' + code.length);
  for (const text of [code, `Play with me!\n${code}\n`, `[24.12, 18:20] Ali: بیا: ${code}[24.12, 18:21] Ali: hi`, code.replace(/(.{40})/g, '$1\n')]) {
    const r = readInvite(text);
    assert.deepEqual([r.type, r.rules, r.number, r.name], ['offer', 3, 51234, 'علی']);
    assert.ok(r.sdp.includes('a=ice-ufrag:aB+/\r\n') && r.sdp.includes(print) && r.sdp.includes('a=setup:actpass'));
    assert.deepEqual(r.candidates.map(c => c.split(' ').slice(4, 8).join(' ')), ['5.6.7.8 61000 typ srflx', '2a01:4f8:0:0:0:0:0:1f 443 typ srflx', '192.168.1.4 50000 typ host']);
  }
  assert.equal(readInvite(code.slice(0, -3)), null); assert.equal(readInvite(code.replace(/.(?=.{9}$)/, c => c === 'A' ? 'B' : 'A')), null);
  assert.equal(readInvite('hello'), null); assert.equal(readInvite('KI1.AAAA'), null); assert.equal(readInvite(''), null);
  const reply = packCode({ type: 'answer', rules: 3, number: 51234, name: 'S', sdp, candidates: candidates.slice(0, 2) });
  assert.equal(reply.far, false); assert.match(readInvite(reply.code).sdp, /a=setup:active/);
  const evil = packCode({ type: 'offer', number: 1, name: 'x', sdp: sdp.replace('aB+/', 'aB\u0085a=x'), candidates });
  assert.equal(readInvite(evil.code), null, 'nothing but the known characters gets into the SDP');
});

test('Random: both see the username of the other one and have to accept', () => {
  const [s, host, guest, tap] = multiplayer();
  Object.assign(s, { server: true, tab: 2 });
  Object.assign(s.online, { searching: true, found: { name: 'Sara <b>', mine: false } });
  s.cursor = 0;
  assert.match(layout(s), /class="opponent"><bdi>Sara &lt;b&gt;</);
  assert.deepEqual(menuKeys(s), ['accept', 'decline']);
  assert.equal(guest(), undefined); assert.equal(tap(s.players[0], 'tab0'), null);
  assert.equal(host(), 'match-accept');
  host('down'); assert.equal(host(), 'match-decline'); assert.equal(host('back'), 'match-decline');
  s.online.found.mine = true; s.cursor = 0;
  assert.equal(menuKeys(s).length, 1); assert.equal(host(), 'match-decline', 'taken back while the other one still thinks');
});

test('friend codes: typed, pasted with the invitation around them, and kept in the book', () => {
  assert.equal(readCode(' abcd-2345-efgh '), 'ABCD2345EFGH');
  assert.equal(readCode('abcd 2345 efgh'), 'ABCD2345EFGH');
  assert.equal(readCode('Play Kombat with me on Consolak! enter my code: 0BCD-2345-EFGH'), '0BCD2345EFGH');
  assert.equal(readCode('OBCD-2345-EFGI'), '0BCD2345EFG1', 'letters that look like numbers');
  assert.equal(readCode('ABCD-2345'), ''); assert.equal(readCode('Play Kombat with me'), ''); assert.equal(readCode(''), '');
  const kept = new Map(), storage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  let book = createBook(storage);
  assert.equal(book.add('ABCD2345EFGH'), true); assert.equal(book.add('ABCD2345EFGH'), false);
  assert.equal(book.friends()[0].state, 'asked');
  book.seen([{ code: 'ABCD2345EFGH', id: 4, name: 'Ali', busy: false }], [{ code: 'RRRRRRRRRRRR', name: 'Reza' }, { code: '<img>', name: 'x' }]);
  assert.deepEqual(book.friends(), [{ code: 'ABCD2345EFGH', name: 'Ali', id: 4, state: 'online' }]);
  assert.deepEqual(book.requests(), [{ code: 'RRRRRRRRRRRR', name: 'Reza' }]);
  book.ignore('RRRRRRRRRRRR'); assert.deepEqual(book.requests(), []);
  book = createBook(storage);
  assert.deepEqual([book.friends()[0].name, book.friends()[0].state], ['Ali', 'offline']);
  book.remove('ABCD2345EFGH'); assert.deepEqual(book.codes(), []);
  kept.set('mc.friends', '{broken'); assert.deepEqual(createBook(storage).codes(), []);
});

test('the Wi-Fi scan covers the whole network without this phone, the closest addresses first', () => {
  const all = addresses('192.168.1.20');
  assert.equal(all.length, 253); assert.equal(new Set(all).size, 253);
  assert.ok(!all.includes('192.168.1.20'));
  assert.deepEqual(all.slice(0, 2).sort(), ['192.168.1.19', '192.168.1.21']);
  assert.deepEqual(addresses('127.0.0.1'), []); assert.deepEqual(addresses(undefined), []);
  assert.equal(isPeer('peer-00'), true); assert.equal(isPeer('ab12'), false); assert.equal(isPeer(undefined), false);
});

test('Football keeps its own list of online players', () => {
  const [s, host, guest] = room();
  s.games = [{ ...football, id: 'football' }];
  s.lang = 'en';
  host(); host();
  assert.equal(s.screen, 'hub');
  assert.deepEqual(menuItems(s).slice(0, 4), ['Online Multiplayer', 'Local Multiplayer', 'Single Player', 'Practice']);
  assert.equal(host(), 'online');
  assert.equal(s.screen, 'online');
  s.online = { status: 'ready', id: 1, players: [{ id: 2, name: 'Ali', ping: null }, { id: 3, name: 'Sara', ping: 24 }],
    cursor: 0, incoming: null, outgoing: null, peer: null };
  assert.equal(guest(), undefined, 'only the local host drives online menus');
  assert.equal(host(), 'online-invite');
  assert.deepEqual(s.online.outgoing, { to: 2, name: 'Ali' });
  assert.equal(host('ok'), 'online-cancel');
  s.online.outgoing = null;
  s.online.incoming = { from: { id: 2, name: 'Ali' } };
  s.cursor = 0;
  assert.deepEqual(menuItems(s), ['Accept', 'Decline']);
  assert.equal(host('down'), undefined);
  assert.equal(s.cursor, 1);
  assert.equal(host(), 'online-decline');
  s.online.incoming = null;
  s.cursor = 0;
  assert.equal(host('down'), undefined);
  assert.equal(s.cursor, 1);
  assert.equal(host(), 'online-invite');
  assert.deepEqual(s.online.outgoing, { to: 3, name: 'Sara' });
  s.online.outgoing = null;
  s.online.peer = { id: 2, name: 'Ali', state: 'connected' };
  assert.deepEqual(menuItems(s), ['Disconnect']);
  assert.equal(host(), 'online-leave');
  s.online.peer = null;
  assert.equal(host('back'), 'online-close');
  assert.equal(s.screen, 'hub');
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
  a('pause'); b('up');                      // the last item: home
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

test('the menus are navy and cyan: no orange, gold or brown in their styles', () => {
  for (const file of ['web/shared/base.css', 'web/shared/menu.css', 'controllers/menu/style.css', 'controllers/menu/phones.css']) {
    // Two yellow things, as the user asked: the box of messages that are only information, and the frame and seal of the Pro fighters
    const css = readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/^\.(scene \.notice\.info|pro(Rows|Seal)\b.*) \{.*\}$/gm, '');
    for (const [hex, long, short] of css.matchAll(/#(?:([0-9a-f]{6})(?:[0-9a-f]{2})?|([0-9a-f]{3})[0-9a-f]?)\b/gi)) {
      const [r, g, b] = (long || [...short].map(c => c + c).join('')).match(/../g).map(x => parseInt(x, 16));
      assert.ok(!(r > g && g > b && r - b > 40), `${file}: ${hex}`);
    }
  }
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
  assert.deepEqual(bits, { left: BTN.FP, top: BTN.BP, bottom: BTN.FK, right: BTN.BK, hub: BTN.BLOCK, l1: BTN.POWER, r1: BTN.THROW });
  for (const c of game.characters) assert.ok(FIGHTER_MOVES[c.id]?.length, c.id);
});

test('the move list while paused: tabs from easy to hard, each player turns their own', () => {
  for (const c of game.characters) {
    const list = FIGHTER_MOVES[c.id], shown = MOVE_TABS.flatMap((t, i) => movePage(list, i)).filter(m => !m.g);
    assert.deepEqual(new Set(shown), new Set(list.filter(m => !m.g)), c.id + ': every move is on a page');
    assert.equal(shown.length, new Set(shown).size, c.id + ': and only once');
    MOVE_TABS.forEach((t, i) => assert.ok(movePage(list, i).length > 1 && movePage(list, i).length <= 14, c.id + ' ' + t.en));
    assert.equal(movePage(list, 0)[0].i, 'R2');
  }
  assert.deepEqual(MOVE_TABS.map(t => t.en), ['Basics', 'Strikes', 'Strings', 'Specials']);
  const [s, host, a, b] = room(), [p, q, r] = s.players;
  Object.assign(s, { lang: 'en', game }); changeScreen(s, 'characters'); changeScreen(s, 'paused');
  s.players.forEach(x => Object.assign(x, { name: 'P', color: '#fff' })); p.side = 0; q.side = 1; q.character = 1;
  const open = () => [...layout(s).matchAll(/class="open" data-tap="moves(\d)"/g)].map(m => +m[1]);
  assert.deepEqual(open(), [0, 0]);
  host('right'); assert.deepEqual([open(), s.cursor], [[1, 0], 0]);
  a('left'); assert.deepEqual(open(), [1, 3]);
  assert.equal(touch(s, q, 'moves2'), 'select'); assert.deepEqual(open(), [1, 2]);
  assert.equal(touch(s, r, 'moves1'), null, 'who only watches has no list'); assert.equal(touch(s, q, 'moves7'), null);
  host('down'); assert.equal(s.cursor, 1); host('up');
  s.lang = 'fa'; host('left'); assert.deepEqual(open(), [2, 2], 'the next tab is on the left in Persian');
  q.side = null; s.cpu = { ...resetPlayer({ number: 0, connected: true }), cpu: true, side: 1, color: '#fff' }; s.players = [p, q, r, s.cpu];
  assert.deepEqual(open(), [2, 2], 'the list of the computer follows the player');
  s.players = [p, q, r]; changeScreen(s, 'characters'); assert.equal(p.moves, 0, 'a new fighter starts with the basics');
});

test('the split square gives one button, and two on a shared edge', () => {
  const hit = (x, y) => hitKeys(x, y, 172).sort();
  assert.deepEqual(hit(-120, 0), ['left']);
  assert.deepEqual(hit(0, -120), ['top']);
  assert.deepEqual(hit(0, 120), ['bottom']);
  assert.deepEqual(hit(120, 0), ['right']);
  assert.deepEqual(hit(-110, 110), ['bottom', 'left']);   // 1+3 = throw
  assert.deepEqual(hit(-5, 4), ['hub']);                  // R2 (guard) fills the middle, and never fires a strike with it
  assert.deepEqual(hit(40, 40), ['hub']);
  assert.deepEqual(hit(0, -72), ['top']);
  assert.deepEqual(hit(-230, 20), ['left']);              // beside the square: still the nearest one
  assert.deepEqual(hit(-260, 0), []);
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
