// What stands on the billboard of an arena. Before every match the page asks the server two things: which billboards there are
// (GET /api/billboards) and which ad this one shows (GET /api/ads). Both answers come from server/src/ads.rs; there is no database
// yet. The game draws it (games/duel/billboard.js). Nobody is told who plays: only the arena and the language go along.
const SERVER = 'https://consolak.vercel.app', WAIT = 2500, KEEP = 10 * 60000, REST = 60000;

// Files of the app itself, or a safe address elsewhere. A film never comes from the app: its little server can't send parts of a file
const own = src => /^\/games\/[\w-]+\/assets\/(?!.*\.\.)[\w./-]+$/.test(src);
const away = src => { try { const u = new URL(src); return u.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(u.hostname) && u.protocol === 'http:'; } catch { return false; } };
const usable = src => typeof src === 'string' && src.length < 1000 && (own(src) || away(src));
const named = x => typeof x?.id === 'string' && x.id.length > 0 && x.id.length < 65;
/** Only what the game needs, and only if it is right. null: not usable. Exported for the tests */
export const cleanBoard = b => named(b) && usable(b.model) ? { id: b.id, model: b.model } : null;
export function cleanAd(a) {
  if (!named(a) || !['image', 'video'].includes(a.kind) || !usable(a.src) || a.kind === 'video' && own(a.src)) return null;
  return { id: a.id, kind: a.kind, src: a.src, ...usable(a.poster) && { poster: a.poster } };
}

async function read(url, signal) {
  const response = await fetch(url, { cache: 'no-store', signal });
  if (!response.ok) throw Error('HTTP ' + response.status + ' ' + url);
  return response.json();
}
/** Who holds the banner: two of the game's fighters, by chance, who are not in this match */
export function twoOthers(ids, fighting) {
  const rest = ids.filter(id => !fighting.includes(id)), two = [];
  while (two.length < 2 && rest.length) two.push(...rest.splice(Math.floor(Math.random() * rest.length), 1));
  return two;
}
let boards = [], listed = -Infinity, failed = -Infinity;
/** { board, ad } for the next match. ad: null when there is none for this billboard; null: nobody answered. Then the game shows
 *  its own. dev: the dev host answers itself */
export async function nextBillboard({ dev, arena, lang }) {
  // Without internet a rematch must not wait for nothing every time
  if (performance.now() - failed < REST) return null;
  const base = dev ? '' : SERVER, abort = new AbortController(), timer = setTimeout(() => abort.abort(), WAIT);
  try {
    if (performance.now() - listed > KEEP) {
      const list = (await read(base + '/api/billboards', abort.signal)).billboards.map(cleanBoard).filter(Boolean);
      boards = list; listed = performance.now();
    }
    if (!boards.length) return null;
    const board = boards[Math.floor(Math.random() * boards.length)];
    const { ad } = await read(base + '/api/ads?' + new URLSearchParams({ billboard: board.id, arena, lang }), abort.signal);
    return { board, ad: cleanAd(ad) };
  } catch (e) {
    console.debug('billboard:', e.message);
    failed = performance.now();
    return null;
  } finally { clearTimeout(timer); }
}
