// Updates without a new app. Everything the app shows comes in two parts, each updated as a whole: Consolak (the console and
// football) and Kombat (its code, moves, fighters, arenas and sounds). The server knows the newest version, a list of all
// files with their hashes (scripts/publish-update.mjs); this module compares it with what the phone has and lets the app download the rest.
// Consolak is updated when the app opens, Kombat when somebody opens Kombat. So for a while a new Consolak runs beside the Kombat
// from before, but never a match: Kombat stays closed until its own update is here. The other way round never happens. The app
// (ContentStore.java, ContentStore.swift) checks every file against its hash, serves the new ones after use(), and goes back
// to the old ones if this page then never says ready().
const POLL = 250, FRESH = 60000, TRIES = 3, PARTS = ['consolak', 'duel'];

const read = async (url, options) => {
  const response = await fetch(url, { cache: 'no-store', ...options });
  if (!response.ok) throw Error('HTTP ' + response.status + ' ' + url);
  return response.json();
};
const isKombat = file => /^(games|controllers)\/duel\//.test(file);      // partOf() in scripts/content.mjs
const status = () => read('/api/content');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** To the app: over its bridge, or to the dev host */
function tell(message) {
  const json = JSON.stringify(message);
  if (window.AndroidBridge?.content) window.AndroidBridge.content(json);
  else if (window.webkit?.messageHandlers?.content) window.webkit.messageHandlers.content.postMessage(json);
  else return fetch('/api/content', { method: 'POST', body: json });
}

// The names of the parts people see, like 0.27.101, by hash. The server's come last: what an app came with may have been published since
const names = new Map();
function learn(content) { for (const part of PARTS) if (content?.versions?.[part]) names.set(content.parts[part], content.versions[part]); }
/** What runs here, by the names people see: { consolak: '0.27.101', duel: '0.27.0' }. Without a name: the hash */
export const versions = () => now && Object.fromEntries(PARTS.map(part => [part, names.get(now.parts[part]) || now.parts[part]]));

let base, now, checking, checked = -Infinity;
/** What this phone runs: { batch, time, parts, games } */
export async function current() {
  const [own, state] = await Promise.all([base || read('/content.json'), status()]);
  base = own;
  learn(own); learn(state.using);
  return now = state.using || own;
}
export const ready = () => tell({ do: 'ready' });

/** A published list this page can trust to be complete, and that this phone should take. With both parts waiting, `first` is the
 *  same for Consolak alone: Kombat stays as it is, and the list is kept (`using.later`), so that Kombat's update is known without
 *  internet too. Exported for the tests */
export function plan(feed, base, state) {
  const using = state.using || base;
  if (feed?.format !== 1 || !(feed.time > using.time || feed.batch === using.later?.batch) || feed.batch === using.batch || !PARTS.every(part => feed.parts?.[part])) return null;
  const parts = PARTS.filter(part => feed.parts[part] !== using.parts[part]);
  if (!parts.length) return null;
  const whole = take(feed, base, state, using, parts);
  if (!whole || parts.length < 2) return whole;
  // Consolak alone failed twice: Kombat does not come without it
  const first = take(feed, base, state, using, ['consolak']);
  return first && { ...whole, first };
}
function take(feed, base, state, using, parts) {
  const alone = !parts.includes('duel') && feed.parts.duel !== using.parts.duel;
  const batch = alone ? feed.batch + '.' + using.parts.duel : feed.batch;
  // It was tried twice and the page did not start with it
  if (state.failed?.batch === batch && state.failed.times > 1) return null;
  if (feed.shell > state.shell) return { batch, parts, versions: feed.versions, app: true, total: 0, done: 0, need: [] };
  const files = {}, need = new Map(), have = new Set(state.have);
  let done = 0;
  if (alone) for (const [file, sha] of Object.entries(state.using?.files || {})) if (isKombat(file)) files[file] = sha;
  for (const [file, [size, sha]] of Object.entries(feed.files)) {
    if (!/^[\w.-]+(\/[\w.-]+)*$/.test(file) || file.includes('..') || !(size >= 0) || !/^[0-9a-f]{64}$/.test(sha)) return null;
    if (alone && isKombat(file) || base.files[file]?.[1] === sha) continue;
    files[file] = sha;
    if (Object.values(state.using?.files || {}).includes(sha) || need.has(sha)) continue;
    if (have.has(sha)) done += size;
    need.set(sha, [feed.from + (/^(games|controllers)\//.test(file) ? '' : 'web/') + file, sha, size]);
  }
  const list = [...need.values()];
  const mix = (now, next) => alone ? { ...next, duel: now?.duel } : next;
  return { batch, parts, versions: feed.versions, app: false, total: list.reduce((n, f) => n + f[2], 0), done, need: list,
    using: { batch, time: feed.time, parts: mix(using.parts, feed.parts), versions: mix(using.versions, feed.versions), games: mix(using.games, feed.games), files, ...alone && { later: feed } } };
}

export const needsCheck = (age = FRESH) => !!checking || performance.now() - checked >= age;
/** The next check asks again, however short ago the last one was */
export const checkAgain = () => { checked = -Infinity; };
let found = null, answered = false;
/** Did a place answer the last check? Then this phone is on the internet and knows the newest version. The dev host has none to ask */
export const connected = () => answered;
/** The newest published list. A place answers with the list, or only with its hash and where the list is (server/src/main.rs).
 *  Nothing is asked twice: with the hash this phone has, the short answer is enough. null: nobody answered */
async function newest(state) {
  const later = state.using?.later;
  for (const place of base.feed) {
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 4000), options = { signal: abort.signal };
    try {
      const head = await read(place, options);
      if (head.files || head.batch === (state.using || base).batch) return head;
      if (head.batch === later?.batch) return later;
      const list = await read(new URL(head.list, place).href, options);
      if (list.batch === head.batch) return list;
    } catch (e) { console.debug('update check:', place, e.message); } finally { clearTimeout(timer); }
  }
  return null;
}
/** The waiting update or null. Without a connection: what is known from before */
export function check() {
  return checking ??= (async () => {
    if (!base) await current();
    const state = await status(), feed = await newest(state);
    answered = !!feed || !base.feed.length;
    const known = feed || state.using?.later;
    if (known) { learn(known); found = plan(known, base, state); }
    checked = performance.now();
    return found;
  })().finally(() => { checking = null; });
}

/** Downloads what is missing. Files that arrived stay, so it can be stopped and go on later */
export async function download(update, signal, progress) {
  let missing = update.need;
  for (let left = TRIES; ;) {
    const job = Date.now(), problems = {};
    await tell({ do: 'fetch', job, files: missing });
    for (let lost = 0; ;) {
      await wait(POLL);
      if (signal.aborted) { await tell({ do: 'fetch', job: job + 1, files: [] }); return false; }
      let state;
      try { state = await status(); lost = 0; } catch (e) { if (++lost > 20) throw e; continue; }
      if (state.job !== job) continue;
      const have = new Set(state.have);
      missing = update.need.filter(f => !have.has(f[1]));
      progress(update.need.reduce((n, [, sha, size]) => n + (have.has(sha) ? size : Math.min(size, state.busy[sha] || 0)), 0));
      if (!missing.length) return true;
      Object.assign(problems, state.errors);
      if (missing.every(f => state.errors[f[1]])) break;
    }
    const why = Object.values(problems);
    console.warn('update:', why[0]);
    if (why.includes('storage')) throw Object.assign(Error('storage'), { storage: true });
    if (!--left) throw Error(why[0]);
    await wait(1000);
  }
}

/** From now on the app serves the new files. The page has to be loaded again after this */
export async function use(update) {
  await tell({ do: 'use', using: update.using });
  for (let i = 0; i < 40; i++) {
    if ((await status()).using?.batch === update.batch) return;
    await wait(POLL);
  }
  throw Error('the app did not take the update');
}
