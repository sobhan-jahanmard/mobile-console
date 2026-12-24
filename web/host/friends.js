// The friend book of this phone. It is the only copy: the lobby server just compares the lists of those who are there now
// (server/src/main.rs). A friend is a code; two players are friends when each has the code of the other.
const BOOK = 'mc.friends', KEY = 'mc.friendKey', MAX = 100;

const random = bytes => [...crypto.getRandomValues(new Uint8Array(bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
/** A secret or a name of this phone that stays the same */
export function own(name, bytes, storage = localStorage) {
  let value = storage.getItem(name);
  if (!value) storage.setItem(name, value = random(bytes));
  return value;
}

const clean = text => text.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[\s-]/g, '');
/** A code as people type or paste it, also the whole invitation around it. '' when there is none */
export function readCode(text) {
  const all = String(text).trim();
  for (const part of [/[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}/i.exec(all)?.[0], all]) {
    const code = part && clean(part);
    if (code && /^[0-9A-HJKMNP-TV-Z]{12}$/.test(code)) return code;
  }
  return '';
}
export const showCode = code => String(code || '').replace(/(.{4})(?=.)/g, '$1-');

export function createBook(storage = localStorage) {
  let list = [], ignored = [];
  try {
    const saved = JSON.parse(storage.getItem(BOOK)) || {};
    list = (saved.list || []).filter(f => readCode(f.code) === f.code).map(f => ({ code: f.code, name: String(f.name || '').slice(0, 20) }));
    ignored = (saved.ignored || []).filter(c => readCode(c) === c);
  } catch { /* a new book */ }
  const save = () => storage.setItem(BOOK, JSON.stringify({ list, ignored }));
  let online = new Map(), asking = [];
  return {
    codes: () => list.map(f => f.code),
    add(code, name = '') {
      if (list.some(f => f.code === code) || list.length >= MAX) return false;
      ignored = ignored.filter(c => c !== code);
      list.push({ code, name: name.slice(0, 20) });
      save();
      return true;
    },
    remove(code) { list = list.filter(f => f.code !== code); online.delete(code); save(); },
    ignore(code) { if (!ignored.includes(code)) ignored = [...ignored, code].slice(-MAX); save(); },
    /** What the server says about those who are there now */
    seen(friends, requests) {
      online = new Map(friends.map(f => [f.code, f]));
      asking = requests.filter(r => readCode(r.code) === r.code).map(r => ({ code: r.code, name: String(r.name).slice(0, 20) }));
      let changed = false;
      for (const f of list) {
        const name = String(online.get(f.code)?.name || '').slice(0, 20);
        if (name && name !== f.name) { f.name = name; changed = true; }
      }
      if (changed) save();
    },
    offline() { online = new Map(); asking = []; },
    /** Who is there first. A friend without a name has not accepted yet */
    friends: () => list.map(f => {
      const o = online.get(f.code);
      return { ...f, id: o ? o.id : null, state: o ? (o.busy ? 'busy' : 'online') : f.name ? 'offline' : 'asked' };
    }).sort((a, b) => (a.id === null) - (b.id === null)),
    requests: () => asking.filter(r => !ignored.includes(r.code) && !list.some(f => f.code === r.code)),
  };
}
