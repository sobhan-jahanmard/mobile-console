// Host and cable WebViews share the loopback origin. TV browsers and guests only need the previews.
let database;
function open() {
  return database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('consolak-content', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function access(write, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', write ? 'readwrite' : 'readonly');
    const request = action(tx.objectStore('files'));
    tx.oncomplete = () => resolve(request?.result);
    tx.onabort = () => reject(tx.error);
  });
}

const prefix = '/games/duel/assets/';
let index;
async function manifest() {
  return index ??= (await fetch('/games/duel/packs.json')).json();
}

// Resume on verified file boundaries, including after an app restart.
export async function inventory() {
  const { packs } = await manifest();
  const keys = new Set(await access(false, store => store.getAllKeys()));
  const result = {};
  for (const [id, files] of Object.entries(packs)) {
    let total = 0, done = 0;
    for (const [, bytes, hash] of files) {
      total += bytes;
      if (keys.has(hash)) done += bytes;
    }
    result[id] = { total, done, installed: total === done };
  }
  return result;
}

export async function discard(id) {
  const { packs } = await manifest();
  await access(true, store => {
    for (const [,, hash] of packs[id]) store.delete(hash);
  });
}

export async function download(id, local, signal, progress) {
  const { packs, revision } = await manifest();
  const keys = new Set(await access(false, store => store.getAllKeys()));
  const base = local ? prefix : `https://raw.githubusercontent.com/sobhan-jahanmard/mobile-console/${revision}${prefix}`;
  let done = 0;
  for (const [path, size, hash] of packs[id]) {
    if (signal.aborted) return;
    if (!keys.has(hash)) {
      const response = await fetch(base + path, { signal });
      if (!response.ok) throw new Error(`${response.status}: ${path}`);
      let data = await response.arrayBuffer();
      if (local && path.endsWith('.json') && data.byteLength !== size) {
        data = new TextEncoder().encode(new TextDecoder().decode(data).replace(/\r\n/g, '\n')).buffer;
      }
      const digest = await crypto.subtle.digest('SHA-256', data);
      const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      if (actual !== hash || data.byteLength !== size) throw new Error(`Invalid download: ${path}`);
      if (signal.aborted) return;
      await access(true, store => store.put(data, hash));
    }
    done += size;
    progress(done);
  }
}

const hashes = new Map(), textures = new Map();
export async function asset(path) {
  if (!hashes.size) {
    const { packs } = await manifest();
    for (const [file,, hash] of Object.values(packs).flat()) hashes.set(prefix + file, hash);
  }
  const hash = hashes.get(path);
  const data = hash && await access(false, store => store.get(hash));
  if (!data) throw new Error(`Missing asset: ${path}`);
  return new Response(data);
}

export const texture = path => textures.get(path);
export async function prepareTextures(ids) {
  const { packs } = await manifest();
  await Promise.all(ids.flatMap(id => packs[id]).map(async ([file]) => {
    const path = prefix + file;
    if (!file.endsWith('.jpg') || textures.has(path)) return;
    const data = await (await asset(path)).arrayBuffer();
    textures.set(path, URL.createObjectURL(new Blob([data], { type: 'image/jpeg' })));
  }));
}
