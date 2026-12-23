import { catalogItems, gameDownloads, installed, menuItems, packOf, rosterColumns, settings } from '../shared/labels.js';

export const roster = s => [0, 1].map(side => side === 1 && s.cpu ? s.cpu : s.players.find(p => p.side === side));
export const inMatch = s => ['game', 'paused'].includes(s.screen);
const wrap = (n, size) => (n + size) % size;
export function resetPlayer(p) {
  return Object.assign(p, { side: null, aim: null, character: 0, skin: 0, vote: 0, locked: false, ready: false });
}
export function changeScreen(s, screen) {
  s.screen = screen;
  s.phase++;
  s.cursor = 0;
  s.notice = '';
  s.category = -1;
  if (screen !== 'results' && screen !== 'transfer') s.results = null;
  if (['catalog', 'sides', 'setup', 'hub'].includes(screen)) {
    s.cpu = null;
    s.practice = false;
    if (screen !== 'sides') s.game = null;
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
  if (s.screen === 'catalog') { s.cursor = 0; s.category = -1; }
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

// A finger on the menu itself. Moves the selection to what was touched and returns the key that finishes the job:
// 'ok' to open it, 'select' when only the selection moved (a fighter is confirmed with Enter or a second touch).
// id: the data-tap of the item (web/shared/menu-view.js). Null: nothing there for this player.
export function touch(s, p, id) {
  if (!p.connected || !s.games.length) return null;
  const n = /^\d$/.test(id) ? +id : -1, seated = p.side !== null;
  const pick = size => { if (n < 0 || n >= size) return null; s.cursor = n; return 'ok'; };
  switch (s.screen) {
    case 'catalog': {
      if (id === 'invite') { s.category = -1; return 'left'; }
      if (id === 'game') { s.category = 4; return 'ok'; }
      if (/^genre[0-3]$/.test(id)) { s.category = +id.slice(5); return 'ok'; }
      if (n >= 0 && n < catalogItems.length) s.category = -1;
      return pick(catalogItems.length);
    }
    case 'library': case 'installed': case 'recent': case 'downloads': return n === 0 ? 'ok' : null;
    case 'transfer': return p.local || p.pad || s.transfer.requester === p.number ? pick(2) : null;
    case 'hub': return pick(menuItems(s).length);
    case 'settings': return pick(settings.length);
    case 'language': return p.local || p.pad ? pick(2) : null;
    case 'online': {
      // The names carry what was on the screen: an invitation that pops up under the finger is never answered by it
      const on = s.online, [, kind, value] = /^(in|out|peer|id)(\d+)$/.exec(id) || [];
      if (!on || !p.local || !kind) return null;
      const now = on.incoming ? 'in' : on.outgoing ? 'out' : on.peer ? 'peer' : 'id';
      if (kind !== now) return null;
      const at = kind === 'id' ? (on.players || []).findIndex(x => x.id === +value) : +value;
      if (at < 0 || kind === 'in' && at > 1) return null;
      s.cursor = at;
      return 'ok';
    }
    case 'sides': return seated || n < 0 || n > 1 ? null : p.aim === n ? 'ok' : ['left', 'right'][n];
    case 'characters': case 'arenas': {
      const fighter = s.screen === 'characters', field = fighter ? 'character' : 'vote';
      const list = s.games[s.index][fighter ? 'characters' : 'arenas'];
      if (!seated || n < 0 || n >= list.length || p[fighter ? 'locked' : 'ready']) return null;
      if (p[field] === n) return 'ok';
      p[field] = n;
      return 'select';
    }
    case 'paused': return seated || p.local ? pick(2) : null;
    case 'results': return seated || p.local ? pick(menuItems(s).length) : null;
  }
  return null;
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
    const confirm = update || ['characters', 'arenas', 'results'].includes(s.screen);
    s.transfer = { id, ids, update, continue: update || continueAfter, from: s.screen,
      cursor: s.cursor, requester: p.number, status: confirm ? 'confirm' : 'progress' };
    go('transfer');
    if (!confirm) return 'download';
  }
  const gamePacks = () => gameDownloads(s, game);
  const fighterUpdate = () => roster(s).filter(Boolean).map(player => game.characters[player.character])
    .find(item => !installed(s, item));
  s.notice = '';
  switch (s.screen) {
    case 'catalog': {
      if (key === 'info') return go('library');
      if (key === 'options') return go('settings');
      if (s.category >= 0) {
        if (back || key === 'left' && !s.category) s.category = -1;
        else if (key === 'down') s.category = 4;
        else if (key === 'up') s.category = s.category === 4 ? 0 : -1;
        else if (delta) s.category = s.category === 4 ? -1 : wrap(s.category + delta, 4);
        else if (ok && s.category === 4) go('library');
        else if (ok && s.games.some(g => (g.genre ?? 0) === s.category)) {
          s.index = s.games.findIndex(g => (g.genre ?? 0) === s.category);
          go('library');
        }
        else if (ok) s.notice = 'soon';
        break;
      }
      if (key === 'left') return go('invite');
      if (key === 'right') { s.category = 0; break; }
      move(catalogItems.length);
      if (back) s.cursor = 0;
      if (ok) {
        const item = catalogItems[s.cursor];
        go(item === 'home' ? 'library' : item);
      }
      break;
    }
    case 'library': case 'installed': case 'recent':
      if (back) return go('catalog');
      if (delta) s.index = wrap(s.index + delta, s.games.length);
      if (ok && (s.screen !== 'recent' || s.recent === game.id) &&
          (s.screen !== 'installed' || packOf(s, game).installed || packOf(s, game).present)) {
        if (gamePacks().length) return get(game.id, gamePacks(), true);
        go('hub');
      }
      break;
    case 'downloads': {
      if (back) return go('catalog');
      if (ok && gamePacks().length) return get(game.id, gamePacks(), true);
      if (ok) go('hub');
      break;
    }
    case 'transfer':
      if (!p.local && !p.pad && s.transfer.requester !== p.number) return;
      move(2);
      if (back) return 'close';
      if (ok && s.transfer.status === 'confirm') return s.cursor ? 'close' : 'download';
      if (ok) return s.cursor ? 'cancel' : s.transfer.status === 'progress' ? 'pause' : 'download';
      break;
    case 'hub':
      move(menuItems(s).length);
      if (back) return go('library');
      if (ok && s.cursor === 4) return go('guide');
      if (ok && s.cursor === 0 && !p.local) { s.notice = 'hostOnly'; break; }
      if (ok && gamePacks().length) return get(game.id, gamePacks(), true);
      if (ok && s.cursor === 0) {
        s.game = game;
        go('online');
        return 'online';
      }
      // تک‌نفره و تمرین: نفر دوم کامپیوتره؛ در تمرین هیچ کاری نمی‌کنه و جان‌ها تموم نمی‌شن
      if (ok && (s.cursor === 2 || s.cursor === 3)) {
        const practice = s.cursor === 3;
        s.game = game;
        p.side = p.aim = 0;
        s.cpu = { ...resetPlayer({ key: 'cpu', name: 'CPU', number: 0, connected: true }), side: 1, cpu: true };
        go('characters');
        s.practice = practice;
        return;
      }
      if (ok) { s.game = game; go('sides'); }
      break;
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
      move(settings.length);
      if (back) return go('catalog');
      if (ok) {
        const item = settings[s.cursor];
        if (!p.local && !p.pad && item !== 'gamepads') { s.notice = 'hostOnly'; break; }
        if (item === 'quality') return 'resolution';
        if (item === 'graphics') return 'graphics';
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
      move(game.guidePages ?? game.characters.length);
      if (back || ok && s.cursor === (game.guidePages ?? game.characters.length) - 1) go('hub');
      else if (ok) s.cursor++;
      break;
    case 'gamepads': case 'invite':
      if (ok || back) go(s.screen === 'gamepads' ? 'settings' : 'catalog');
      break;
    case 'sides': {
      if (back) {
        if (seated || p.aim !== null) resetPlayer(p);
        else if (!s.players.some(x => x.side !== null) || p.local) {
          s.game = null;
          go('hub');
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
    case 'paused':
      if (!seated && !p.local) break;
      move(2);
      if (ok && s.cursor === 1) { go('catalog'); return 'stop'; }
      if ((ok || back || key === 'pause') && roster(s).every(x => x?.connected)) go('game');
      break;
    case 'results':
      if (!seated && !p.local) break;
      move(menuItems(s).length);
      if (back || ok && s.cursor === 2) go('catalog');
      else if (ok && !roster(s).every(x => x?.connected)) go(s.cpu ? 'hub' : 'sides');
      else if (ok && s.cursor === 1) go('characters');
      else if (ok) {
        if (gamePacks().length) return get(game.id, gamePacks(), true);
        const arena = game.arenas.find(item => item.id === s.arena);
        const outdated = fighterUpdate() || (!installed(s, arena) ? arena : null);
        if (outdated) return get(outdated.pack, [outdated.pack], true);
        go('loading');
        return 'start';
      }
      break;
  }
}
