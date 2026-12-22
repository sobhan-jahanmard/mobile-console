// The phone may end the page's process in the middle of a match (out of memory). The app then opens the page again as
// /host?recovered (HostWebView.swift, MainActivity.java), and the player goes on where they were instead of at the setup.
const KEY = 'mc.match';
const LIFE = 2 * 3600e3;

/** Called when a match starts to load. s: the host's state */
export function remember(s) {
  const seat = p => p && { side: p.side, character: p.character, skin: p.skin };
  const old = read(), again = old && old.tries && Date.now() - old.at < LIFE ? old.tries : 0;
  write({
    at: Date.now(), tries: again, mode: s.mode, game: s.game.id, arena: s.arena, practice: !!s.practice,
    solo: !!s.cpu, me: seat(s.players.find(p => p.local)), cpu: seat(s.cpu),
  });
}
export const forget = () => { try { localStorage.removeItem(KEY); } catch { /* private mode */ } };

/** The match to go back to, once: { mode, game, arena, solo, me, cpu, practice, tries } or null */
export function recovered(search = location.search) {
  if (!new URLSearchParams(search).has('recovered')) return null;
  const m = read();
  if (!m || !(Date.now() - m.at < LIFE)) return null;
  m.tries = (m.tries || 0) + 1;
  write(m);
  return m;
}
function read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
function write(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* full */ } }
