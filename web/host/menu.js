import { catalogItems } from '../shared/labels.js';

// The host owns the shared cursor. Only side and fighter choices are per controller.
export const roster = s => [0, 1].map(side => s.players.find(p => p.side === side));
export const inMatch = s => ['game', 'paused'].includes(s.screen);
const wrap = (n, size) => (n + size) % size;

export function changeScreen(s, screen) {
  s.screen = screen;
  s.phase++;
  s.cursor = 0;
  s.notice = '';
  if (screen === 'catalog') s.game = null;
  if (screen !== 'results') s.results = null;
  if (screen === 'catalog' || screen === 'sides') {
    s.players.forEach(resetPlayer);
  }
  if (screen === 'characters') {
    for (const p of s.players) p.locked = p.ready = false;
  }
}

// A TV came or the last one left: the first menu has different items then
export function screensChanged(s) {
  if (s.screen === 'invite' && s.tv) changeScreen(s, 'catalog');
  if (s.screen === 'catalog') s.cursor = 0;
}

export function resetPlayer(p) {
  p.side = null;
  p.aim = null;
  p.character = 0;
  p.locked = p.ready = false;
  return p;
}

export function dropPlayer(s, p) {
  if (p.side === null) return;
  if (inMatch(s)) changeScreen(s, 'paused');
  else if (['characters', 'ready', 'loading'].includes(s.screen)) changeScreen(s, 'sides');
  else if (s.screen === 'sides') resetPlayer(p);
}

// Return an effect only for operations that need the web runtime.
export function navigate(s, p, key) {
  if (!p.connected || !s.games.length) return;
  const delta = key === 'left' || key === 'up' ? -1 : key === 'right' || key === 'down' ? 1 : 0;
  const ok = key === 'ok', back = key === 'back';
  const go = screen => changeScreen(s, screen);
  const seated = p.side !== null;
  switch (s.screen) {
    case 'catalog':
      if (key === 'left' || key === 'right') {
        s.index = wrap(s.index + delta, s.games.length);
        if (s.games.length > 1) break;
      }
      if (delta) s.cursor = wrap(s.cursor + delta, catalogItems(s).length);
      if (ok) {
        const item = catalogItems(s)[s.cursor];
        if (['guide', 'gamepads', 'invite'].includes(item)) return go(item);
        if (item === 'quality') return 'resolution';
        s.game = s.games[s.index];
        go('sides');
        return 'preload';
      }
      if (back) s.cursor = 0;
      break;
    case 'guide': case 'gamepads': case 'invite':
      if (ok || back) go('catalog');
      break;
    case 'sides': {
      if (back) {
        if (seated || p.aim !== null) resetPlayer(p);
        else if (!s.players.some(x => x.side !== null) || p.local) go('catalog');
        break;
      }
      if (seated) break;
      if (delta) p.aim = delta < 0 ? 0 : 1;
      if (!ok) break;
      const slots = roster(s);
      const side = p.aim ?? slots.findIndex(x => !x);
      if (side < 0 || slots[side]) break;
      p.side = p.aim = side;
      p.character = side % s.game.characters.length;
      if (roster(s).every(x => x?.connected)) go('characters');
      break;
    }
    case 'characters':
      if (!seated) break;
      if (back) {
        if (p.locked) p.locked = false;
        else go('sides');
      } else if (!p.locked) {
        if (delta) p.character = wrap(p.character + delta, s.game.characters.length);
        if (ok) p.locked = true;
        if (roster(s).every(x => x.locked)) go('ready');
      }
      break;
    case 'ready':
      if (!seated) break;
      if (back) {
        if (p.ready) p.ready = false;
        else go('characters');
      } else if (ok) {
        p.ready = true;
        if (roster(s).every(x => x.connected && x.ready)) {
          go('loading');
          return 'start';
        }
      }
      break;
    case 'game':
      if (key === 'pause' && (seated || p.local)) go('paused');
      break;
    case 'paused':
      if (!seated && !p.local) break;
      if (delta) s.cursor = wrap(s.cursor + delta, 2);
      if (ok && s.cursor === 1) {
        go('catalog');
        return 'stop';
      }
      if ((ok || back || key === 'pause') && roster(s).every(x => x?.connected)) go('game');
      break;
    case 'results':
      if (delta) s.cursor = wrap(s.cursor + delta, 2);
      if (back || ok && s.cursor === 1) go('catalog');
      else if (ok) go('sides');
      break;
  }
}
