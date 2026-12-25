import { friendOf, gameDownloads, GRAPHICS, HOME, installed, menuKeys, onShelf, rosterColumns, SHELVES, SIZES, TABS } from '../shared/labels.js';

export const roster = s => [0, 1].map(side => side === 1 && s.cpu ? s.cpu : s.players.find(p => p.side === side));
export const inMatch = s => ['game', 'paused'].includes(s.screen);
const wrap = (n, size) => (n + size) % size;
export function resetPlayer(p) {
  return Object.assign(p, { side: null, aim: null, character: 0, skin: 0, vote: 0, locked: false, ready: false });
}
export function changeScreen(s, screen) {
  s.screen = screen;
  s.phase++;
  s.cursor = screen === 'catalog' ? s.index : 0;              // back on the game you came from
  s.notice = '';
  if (screen !== 'results' && screen !== 'transfer') s.results = null;
  if (['catalog', 'video', 'sides', 'setup', 'hub', 'multi'].includes(screen)) {
    s.cpu = null;
    s.practice = false;
    if (screen !== 'sides' && screen !== 'multi') s.game = null;
    s.arena = 'temple';
    s.players.forEach(resetPlayer);
  }
  if (screen === 'characters') {
    for (const p of s.players) { p.locked = false; p.skin = 0; }
    if (s.cpu) {
      const available = s.game.characters.map((_, i) => i).filter(i => installed(s, s.game.characters[i]));
      s.cpu.character = available[Math.floor(Math.random() * available.length)] ?? 0;
      s.cpu.locked = true;
      s.cpu.skin = +(s.game.characters.length === 1);              // only one to pick: the computer takes the second colours
    }
  }
  if (screen === 'arenas') {
    for (const p of s.players) { p.ready = false; p.vote = 0; }
  }
}
export function screensChanged(s) {
  if (s.screen === 'invite' && s.tv) changeScreen(s, 'catalog');
}
export function dropPlayer(s, p) {
  if (p.side === null) return;
  const fallback = s.cpu ? 'hub' : 'sides';
  if (inMatch(s)) changeScreen(s, 'paused');
  else if (s.screen === 'transfer') {
    // Finish the download but don't return to a picker with a missing player.
    if (s.transfer.status === 'confirm') {
      s.transfer = null;
      return changeScreen(s, fallback);
    }
    s.players.forEach(resetPlayer);
    s.transfer.from = fallback;
    s.transfer.cursor = 0;
    s.transfer.continue = false;
  } else if (['characters', 'arenas', 'loading'].includes(s.screen)) changeScreen(s, fallback);
  else if (s.screen === 'sides') resetPlayer(p);
}

// Resume a picker after an add-on download without clearing either player's selection.
export function returnFromTransfer(s) {
  const { from, cursor } = s.transfer;
  s.transfer = null;
  s.notice = '';
  if (s.screen !== 'transfer') return;
  if (from === 'hub' || from === 'sides') return changeScreen(s, from);
  s.screen = from;
  s.cursor = cursor;
  s.phase++;
}

// A finger on the menu itself only moves the selection to what was touched: Enter (or A) does it. Returns the key that
// finishes the move for navigate(), 'select' when nothing is left to do, or null when there is nothing for this player.
// id: the data-tap of the item (web/shared/menu-view.js).
export function touch(s, p, id) {
  if (!p.connected || !s.games.length) return null;
  const n = /^\d$/.test(id) ? +id : -1, seated = p.side !== null, host = p.local || p.pad;
  const pick = size => { if (n < 0 || n >= size) return null; s.cursor = n; return 'select'; };
  switch (s.screen) {
    case 'catalog': {
      const at = HOME.indexOf(id), game = /^game(\d+)$/.exec(id);
      if (at >= 0) s.cursor = s.games.length + at;
      else if (game && s.games[game[1]]) s.cursor = s.index = +game[1];
      else return null;
      return 'select';
    }
    case 'library': case 'recent': case 'installed': case 'downloads': return pick(1);
    case 'video': {
      const [, row, i] = /^(gfx|res)([0-2])$/.exec(id) || [];
      if (!row || !host) return null;
      s.cursor = +(row === 'res');
      s[row] = (row === 'gfx' ? GRAPHICS : SIZES)[i];
      return 'select';
    }
    case 'transfer': return host || s.transfer.requester === p.number ? pick(2) : null;
    case 'hub': case 'settings': return pick(menuKeys(s).length);
    case 'language': return host ? pick(2) : null;
    case 'multi': {
      const on = s.online || {}, tab = /^tab([0-2])$/.exec(id), at = menuKeys(s).indexOf(id);
      if (!host && (on.incoming || on.outgoing || on.peer || on.failed)) return null;
      if (tab && !on.incoming && !on.outgoing && !on.peer && !on.failed && !on.swap && (host || !on.searching)) { openTab(s, +tab[1]); return 'select'; }
      if (at < 0) return null;
      s.cursor = at;
      return 'select';
    }
    case 'online': {
      // The names carry what was on the screen: a finger meant for the list never selects in an invitation that pops up
      const on = s.online, [, kind, value] = /^(in|out|peer|id)(\d+)$/.exec(id) || [];
      if (!on || !p.local || !kind) return null;
      const now = on.incoming ? 'in' : on.outgoing ? 'out' : on.peer ? 'peer' : 'id';
      if (kind !== now) return null;
      const at = kind === 'id' ? (on.players || []).findIndex(x => x.id === +value) : +value;
      if (at < 0 || kind === 'in' && at > 1) return null;
      s.cursor = at;
      return 'select';
    }
    case 'sides': return seated || n < 0 || n > 1 ? null : p.aim === n ? 'select' : ['left', 'right'][n];
    case 'characters': case 'arenas': {
      const fighter = s.screen === 'characters';
      const list = s.games[s.index][fighter ? 'characters' : 'arenas'];
      if (!seated || n < 0 || n >= list.length || p[fighter ? 'locked' : 'ready']) return null;
      p[fighter ? 'character' : 'vote'] = n;
      return 'select';
    }
    case 'paused': case 'results': return seated || p.local ? pick(menuKeys(s).length) : null;
  }
  return null;
}

// Local, friends or random. A search does not go on behind another tab.
function openTab(s, tab) {
  s.tab = tab;
  s.cursor = 0;
  if (s.online) { s.online.page = null; s.online.searching = false; }
}

export function navigate(s, p, key) {
  if (!p.connected || !s.games.length || s.screen === 'setup') return;
  const delta = key === 'left' || key === 'up' ? -1 : key === 'right' || key === 'down' ? 1 : 0;
  const ok = key === 'ok', back = key === 'back';
  const go = screen => changeScreen(s, screen);
  const seated = p.side !== null;
  const game = s.games[s.index];
  const move = size => { if (delta) s.cursor = wrap(s.cursor + delta, size); };
  function get(id, ids = [id], continueAfter = false) {
    if (!p.local && !p.pad && !seated) { s.notice = 'hostOnly'; return; }
    const update = ids.some(pack => s.packs[pack].update);
    const confirm = update || !['hub', ...SHELVES].includes(s.screen);       // the button there says Download already
    s.transfer = { id, ids, update, continue: update || continueAfter, from: s.screen,
      cursor: s.cursor, requester: p.number, status: confirm ? 'confirm' : 'progress' };
    go('transfer');
    if (!confirm) return 'download';
  }
  const gamePacks = () => gameDownloads(s, game);
  const fighterUpdate = () => roster(s).filter(Boolean).map(player => game.characters[player.character])
    .find(item => !installed(s, item));
  // The ways out of a match, the same while paused and after it. 'stop' ends the match that may still be there.
  function leave(item) {
    if (item === 'home') go('catalog');
    else if (item === 'mainMenu') go('hub');
    else go(roster(s).every(x => x?.connected) ? 'characters' : s.cpu ? 'hub' : 'sides');
    return 'stop';
  }
  s.notice = '';
  switch (s.screen) {
    case 'catalog': {
      // Left to right: the list, the games, and the code for joining after (and under) them
      const count = s.games.length, list = HOME.length - 1, at = s.cursor - count, invite = count + list;
      if (key === 'options') return go('settings');
      if (key === 'info') return go('library');
      if (back) s.cursor = s.index;
      else if (at < 0) {
        if (key === 'left') s.cursor = s.cursor ? s.cursor - 1 : count;
        else if (key === 'right') s.cursor = s.cursor < count - 1 ? s.cursor + 1 : invite;
        else if (key === 'down') s.cursor = invite;
      } else if (key === 'right') s.cursor = at < list ? s.index : count;
      else if (key === 'left') s.cursor = at < list ? invite : s.index;
      else if (delta) s.cursor = at < list ? count + wrap(at + delta, list) : s.index;
      if (s.cursor < count) s.index = s.cursor;
      if (!ok) break;
      if (s.cursor === count) { s.cursor = s.index; break; }                   // Home: this page, back to the games
      if (s.cursor > count) return go(HOME[at]);
      if (gamePacks().length) return get(game.id, gamePacks(), true);
      go('video');
      break;
    }
    case 'library': case 'recent': case 'installed': case 'downloads':
      if (back) return go('catalog');
      if (delta) s.index = wrap(s.index + delta, s.games.length);
      if (!ok || !onShelf(s, game)) break;
      if (gamePacks().length) return get(game.id, gamePacks(), true);
      go('video');
      break;
    // The picture: one row for the quality, one for the resolution. host.js marks what suits this phone (s.video).
    case 'video': {
      if (back) return go('catalog');
      if (key === 'up' || key === 'down') move(2);
      else if (delta) {
        if (!p.local && !p.pad) { s.notice = 'hostOnly'; break; }
        const [row, list] = s.cursor ? ['res', SIZES] : ['gfx', GRAPHICS];
        s[row] = list[Math.min(list.length - 1, Math.max(0, list.indexOf(s[row]) + delta))];
      }
      if (ok && !s.video?.checking) go('hub');
      break;
    }
    case 'transfer':
      if (!p.local && !p.pad && s.transfer.requester !== p.number) return;
      move(2);
      if (back) return 'close';
      if (ok && s.transfer.status === 'confirm') return s.cursor ? 'close' : 'download';
      if (ok) return s.cursor ? 'cancel' : s.transfer.status === 'progress' ? 'pause' : 'download';
      break;
    case 'hub': {
      const keys = menuKeys(s);
      move(keys.length);
      const item = keys[s.cursor];
      if (back) return go('video');
      if (ok && item === 'guide') return go('guide');
      if (ok && item === 'online' && !p.local) { s.notice = 'hostOnly'; break; }
      if (ok && gamePacks().length) return get(game.id, gamePacks(), true);
      if (ok && item === 'multi') { s.game = game; go('multi'); break; }
      if (ok && item === 'online') {
        s.game = game;
        go('online');
        return 'online';
      }
      // تک‌نفره و تمرین: نفر دوم کامپیوتره؛ در تمرین هیچ کاری نمی‌کنه و جان‌ها تموم نمی‌شن
      if (ok && (item === 'solo' || item === 'practice')) {
        const practice = item === 'practice';
        s.game = game;
        p.side = p.aim = 0;
        s.cpu = { ...resetPlayer({ key: 'cpu', name: 'CPU', number: 0, connected: true }), side: 1, cpu: true };
        go('characters');
        s.practice = practice;
        return;
      }
      if (ok) { s.game = game; go('sides'); }
      break;
    }
    // Kombat's Multiplayer: three tabs (←/→) and the rows of one of them. host.js looks for players as long as it is open.
    case 'multi': {
      const on = s.online || {}, host = p.local || p.pad, keys = menuKeys(s), item = keys[s.cursor] || '';
      if (on.incoming || on.outgoing || on.peer) {
        if (!host) break;
        move(keys.length);
        if (on.incoming) { if (ok || back) return ok && item === 'accept' ? 'online-accept' : 'online-decline'; }
        else if (ok || back) return on.outgoing ? 'online-cancel' : 'online-leave';
        break;
      }
      if (on.failed) {                                       // the two phones could not reach each other
        if (!host) break;
        move(keys.length);
        if (!ok && !back) break;
        const { id, name, search } = on.failed;
        on.failed = null;
        s.cursor = 0;
        if (back || item === 'back') break;
        if (search) { on.searching = true; break; }
        on.outgoing = { to: id, name };
        return 'online-invite';
      }
      if (on.swap) {                                         // an invitation code is on its way
        if (!host) break;
        if (keys.length) move(keys.length);
        if (back) return 'code-cancel';
        if (ok && item) return item === 'shareAgain' ? 'code-share' : 'code-ask';
        break;
      }
      if (on.searching) { if (host && (ok || back)) on.searching = false; break; }
      if (on.page) {
        if (!host) break;
        move(keys.length);
        const { code } = on.page;
        if (back || ok) on.page = null;
        if (back) { s.cursor = Math.max(0, menuKeys(s).findIndex(k => k.slice(3) === code)); break; }
        if (!ok) break;
        s.cursor = 0;
        on.act = code;
        if (item === 'askPlay') {
          const f = friendOf(s, code);
          if (f.state === 'busy') { s.notice = 'playerBusy'; break; }
          on.outgoing = { to: f.id, name: f.name };
          return 'online-invite';
        }
        return { unfriend: 'friend-remove', befriend: 'friend-accept', ignore: 'friend-ignore' }[item];
      }
      if (key === 'left' || key === 'right') {               // the tabs stand in reading direction
        openTab(s, wrap((s.tab || 0) + ((key === 'right') === (s.lang === 'en') ? 1 : -1), TABS));
        break;
      }
      if (keys.length) move(keys.length);                    // Random has nothing to choose until it opens
      if (back) return go('hub');
      if (!ok || !item) break;
      if (item === 'here') { go('sides'); break; }           // friends with a pad of this console: TV, QR code or Bluetooth
      if (!host) { s.notice = 'hostOnly'; break; }
      if (item === 'makeInvite') return 'code-make';
      if (item === 'enterCode') return 'code-ask';
      if (item === 'addFriend') return 'friend-ask';
      if (item === 'shareCode') return 'friend-share';
      if (item === 'findOpponent') { on.searching = true; break; }
      if (item.startsWith('lan-')) {
        const near = on.near.find(x => x.id === item);
        if (near.busy) { s.notice = 'playerBusy'; break; }
        on.outgoing = { to: near.id, name: near.name };
        s.cursor = 0;
        return 'online-invite';
      }
      on.page = { kind: item.startsWith('rq-') ? 'request' : 'friend', code: item.slice(3) };
      s.cursor = 0;
      break;
    }
    case 'online': {
      const on = s.online;
      if (!on || !p.local) break;
      if (on.incoming) {
        if (delta) s.cursor = wrap(s.cursor + delta, 2);
        if (ok) return s.cursor ? 'online-decline' : 'online-accept';
        if (back) return 'online-decline';
        break;
      }
      if (on.outgoing) {
        if (ok || back) return 'online-cancel';
        break;
      }
      if (on.peer) {
        if (ok || back) return 'online-leave';
        break;
      }
      const list = on.players || [];
      if (delta) s.cursor = wrap(s.cursor + delta, Math.max(1, list.length));
      if (back) { go('hub'); return 'online-close'; }
      if (ok && list[s.cursor]) {
        on.outgoing = { to: list[s.cursor].id, name: list[s.cursor].name };
        s.cursor = 0;
        return 'online-invite';
      }
      break;
    }
    case 'settings':
      move(menuKeys(s).length);
      if (back) return go('catalog');
      if (ok) {
        const item = menuKeys(s)[s.cursor];
        if (!p.local && !p.pad && item !== 'gamepads') { s.notice = 'hostOnly'; break; }
        go(item);
        if (item === 'language') s.cursor = +(s.lang === 'fa');
      }
      break;
    case 'language':
      move(2);
      if (back) return go('settings');
      if (ok && (p.local || p.pad)) { s.lang = s.cursor ? 'fa' : 'en'; go('settings'); return 'language'; }
      break;
    case 'guide':
      move(game.guidePages);
      if (back || ok && s.cursor === game.guidePages - 1) go('hub');
      else if (ok) s.cursor++;
      break;
    case 'gamepads': case 'invite':
      if (ok || back) go(s.screen === 'gamepads' ? 'settings' : 'catalog');
      break;
    case 'sides': {
      if (back) {
        if (seated || p.aim !== null) resetPlayer(p);
        else if (!s.players.some(x => x.side !== null) || p.local) {
          if (s.game.multiplayer) go('multi');
          else { s.game = null; go('hub'); }
        }
        break;
      }
      if (seated) break;
      if (key !== 'left' && key !== 'right' && !ok) break;
      const side = ok ? p.aim : +(key === 'right');
      const taken = s.players.filter(x => x !== p && x.aim !== null);
      if (taken.length === 2) { s.notice = 'full'; break; }
      if (side === null) { s.notice = 'choose'; break; }
      if (taken.some(x => x.aim === side)) { s.notice = 'taken'; break; }
      p.aim = side;
      if (ok) {
        p.ready = true;
        p.side = side; p.character = Math.min(side, s.game.characters.length - 1);
        if (roster(s).every(x => x?.connected)) go('characters');
      }
      break;
    }
    case 'characters': case 'arenas': {
      if (!seated) break;
      const fighter = s.screen === 'characters';
      const list = fighter ? game.characters : game.arenas;
      const field = fighter ? 'character' : 'vote', lock = fighter ? 'locked' : 'ready';
      if (back) {
        if (p[lock]) { p[lock] = false; if (fighter) p.skin = 0; }
        else go(fighter ? (s.cpu ? 'hub' : 'sides') : 'characters');
      } else if (!p[lock]) {
        const cols = fighter && ['up', 'down'].includes(key) ? rosterColumns(game) : 0;
        if (cols) {                                    // same column, next row; the last row may be short
          const rows = Math.ceil(list.length / cols), col = p[field] % cols;
          for (let row = Math.floor(p[field] / cols), i = 0; i < rows; i++) {
            row = wrap(row + delta, rows);
            if (row * cols + col < list.length) { p[field] = row * cols + col; break; }
          }
        } else if (delta) p[field] = wrap(p[field] + delta, list.length);
        if (!ok) break;
        const item = list[p[field]];
        if (!installed(s, item)) return get(item.pack);
        const other = roster(s)[1 - p.side];
        if (!fighter && (s.cpu || other.ready)) {
          if (gamePacks().length) return get(game.id, gamePacks(), true);
          const outdated = fighterUpdate() || (!s.cpu && !installed(s, list[other.vote]) ? list[other.vote] : null);
          if (outdated) return get(outdated.pack, [outdated.pack], true);
        }
        if (fighter) p.skin = game.characters.length === 1 && !s.cpu ? p.side : +(other.locked && other.character === p.character && !other.skin);
        p[lock] = true;
        if (!s.cpu && !other[lock]) break;
        if (fighter) go('arenas');
        else {
          s.arena = list[s.cpu || Math.random() < .5 ? p.vote : other.vote].id;
          go('loading');
          return 'start';
        }
      }
      break;
    }
    case 'game':
      if (key === 'pause' && (seated || p.local)) go('paused');
      break;
    case 'paused': {
      if (!seated && !p.local) break;
      const keys = menuKeys(s);
      move(keys.length);
      const item = ok ? keys[s.cursor] : back || key === 'pause' ? 'resume' : '';
      if (!item) break;
      if (item !== 'resume' && item !== 'restart') return leave(item);
      if (!roster(s).every(x => x?.connected)) break;
      if (item === 'resume') { go('game'); break; }
      go('loading');
      return 'restart';
    }
    case 'results': {
      if (!seated && !p.local) break;
      const keys = menuKeys(s);
      move(keys.length);
      const item = ok ? keys[s.cursor] : back ? 'mainMenu' : '';
      if (!item) break;
      if (item !== 'rematch' || !roster(s).every(x => x?.connected)) return leave(item);
      if (gamePacks().length) return get(game.id, gamePacks(), true);
      const arena = game.arenas.find(item => item.id === s.arena);
      const outdated = fighterUpdate() || (!installed(s, arena) ? arena : null);
      if (outdated) return get(outdated.pack, [outdated.pack], true);
      go('loading');
      return 'start';
    }
  }
}
