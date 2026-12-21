import { FIGHTER_PACKS, PACK_IDS, packFor, validCatalog } from './pack-catalog.js';

const PREFIX = '/games/duel/assets/';
const CATALOG = '/games/duel/packs.json';
const ORIGIN = 'https://raw.githubusercontent.com/sobhan-jahanmard/mobile-console/';
const FEED = ORIGIN + 'consolak-content-v1' + CATALOG;

let database;
function open() {
  return database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('consolak-content', 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('files')) request.result.createObjectStore('files');
      request.result.createObjectStore('state', { keyPath: 'id' });
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => { request.result.close(); database = null; };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  });
}

async function access(mode, run) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['files', 'state'], mode);
    const result = run(tx.objectStore('files'), tx.objectStore('state'));
    tx.oncomplete = () => resolve(result?.());
    tx.onabort = () => reject(tx.error);
  });
}
const activeId = id => 'active:' + id;
const stageId = id => 'stage:' + id;
async function snapshot() {
  return access('readonly', (files, state) => {
    const keys = files.getAllKeys(), items = state.getAll();
    return () => ({ keys: new Set(keys.result), records: new Map(items.result.map(record => [record.id, record])) });
  });
}
async function readCatalog(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error('Content catalog: HTTP ' + response.status);
  return response.json();
}

let bundled;
async function baseline() {
  return bundled ??= readCatalog(CATALOG).then(async catalog => {
    if (!validCatalog(catalog)) throw new Error('Invalid bundled content catalog');
    // Adopt verified files from previous app builds on the same WebView origin.
    const { keys, records } = await snapshot();
    if (!records.has('initialized')) await access('readwrite', (_, state) => {
      const initialized = state.get('initialized');
      initialized.onsuccess = () => {
        if (initialized.result) return;
        for (const [id, pack] of Object.entries(catalog.packs)) {
          if (pack.files.every(([, , hash]) => keys.has(hash))) state.put({ id: activeId(id), ...pack });
        }
        state.put({ id: 'initialized' });
      };
    });
    return catalog;
  });
}

function latest(base, records) {
  const saved = records.get('catalog')?.value;
  return validCatalog(saved, base) ? saved : base;
}

let checking, lastCheck = -Infinity;
export const needsUpdateCheck = () => !!checking || performance.now() - lastCheck >= 20000;
export async function checkForUpdates(local) {
  const base = await baseline();
  if (checking) return checking;
  if (performance.now() - lastCheck < 20000) return;
  checking = (async () => {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), 2500);
    let candidate;
    try {
      candidate = await readCatalog(local ? CATALOG + '?latest=1' : FEED,
        { cache: 'no-store', signal: timeout.signal });
    } catch (error) {
      console.debug('Content update check:', error.message);
      return;
    } finally {
      clearTimeout(timer);
    }
    await access('readwrite', (_, state) => {
      const saved = state.get('catalog');
      saved.onsuccess = () => {
        const current = latest(base, new Map([['catalog', saved.result]]));
        if (validCatalog(candidate, current) && candidate.version > current.version) {
          state.put({ id: 'catalog', value: candidate });
        }
      };
    });
  })().finally(() => { lastCheck = performance.now(); checking = null; });
  return checking;
}

function progressFor(id, target, keys, records) {
  const active = records.get(activeId(id));
  const present = !!active && active.files.every(([, , hash]) => keys.has(hash));
  const installed = present && active.version === target.version;
  const update = !!active && active.version < target.version;
  const full = update && FIGHTER_PACKS.includes(id);
  const stage = records.get(stageId(id));
  const received = new Set(stage?.version === target.version ? stage.paths : []);
  const has = ([path, , hash]) => keys.has(hash) && (!full || received.has(path));
  const total = target.files.reduce((sum, [, bytes]) => sum + bytes, 0);
  const done = installed ? total : target.files.reduce((sum, file) => sum + (has(file) ? file[1] : 0), 0);
  return { installed, present, update, full, received, has, total, done, version: present ? active.version : 0, target: target.version };
}

export async function inventory() {
  const base = await baseline();
  const { keys, records } = await snapshot();
  const { packs } = latest(base, records);
  return Object.fromEntries(PACK_IDS.map(id => {
    const { installed, present, update, total, done, version, target } = progressFor(id, packs[id], keys, records);
    return [id, { installed, present, update, total, done, version, target }];
  }));
}

export async function discard(id) {
  const base = await baseline();
  const { records } = await snapshot();
  const { packs } = latest(base, records);
  const keep = new Set(PACK_IDS.flatMap(other => {
    const files = records.get(activeId(other))?.files || [];
    return (other === id ? files : files.concat(packs[other].files)).map(([, , hash]) => hash);
  }));
  await access('readwrite', (files, state) => {
    state.delete(stageId(id));
    for (const [, , hash] of packs[id].files) if (!keep.has(hash)) files.delete(hash);
  });
}

export async function download(id, local, signal, progress) {
  const base = await baseline();
  const { keys, records } = await snapshot();
  const { packs, revision } = latest(base, records);
  const target = packs[id];
  const { installed, full, received, has, total } = progressFor(id, target, keys, records);
  if (installed) { progress(total); return; }
  // An offline IPA can include every file pinned to its baseline revision.
  const fromBundle = local || (base.embedded === true && revision === base.revision);
  const suffix = fromBundle ? PREFIX : ORIGIN + revision + PREFIX;
  let done = 0;
  for (const file of target.files) {
    if (signal.aborted) return;
    const [path, size, hash] = file;
    if (!has(file)) {
      const response = await fetch(suffix + path, { signal, cache: 'no-store' });
      if (!response.ok) throw new Error(`${response.status}: ${path}`);
      let data = await response.arrayBuffer();
      if (fromBundle && path.endsWith('.json') && data.byteLength !== size) {
        data = new TextEncoder().encode(new TextDecoder().decode(data).replace(/\r\n/g, '\n')).buffer;
      }
      const digest = await crypto.subtle.digest('SHA-256', data);
      const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      if (actual !== hash || data.byteLength !== size) throw new Error(`Invalid download: ${path}`);
      if (signal.aborted) return;
      received.add(path);
      await access('readwrite', (files, state) => {
        files.put(data, hash);
        if (full) state.put({ id: stageId(id), version: target.version, paths: [...received] });
      });
    }
    done += size;
    progress(done);
  }
  if (signal.aborted) return;
  // The old pack stays readable until the complete replacement is verified.
  await access('readwrite', (files, state) => {
    const pending = files.getAllKeys(), current = state.getAll();
    let remaining = 2;
    const activate = () => {
      if (--remaining || signal.aborted) return;
      const records = new Map(current.result.map(record => [record.id, record]));
      const active = records.get(activeId(id));
      const keys = new Set(pending.result);
      if (active?.version > target.version || !target.files.every(([, , hash]) => keys.has(hash))) return;
      state.put({ id: activeId(id), ...target });
      state.delete(stageId(id));
      const catalog = latest(base, records);
      const keep = new Set(PACK_IDS.flatMap(other => (
        (other === id ? target : records.get(activeId(other)))?.files || []
      ).concat(catalog.packs[other].files).map(([, , hash]) => hash)));
      for (const [, , hash] of active?.files || []) if (!keep.has(hash)) files.delete(hash);
    };
    pending.onsuccess = current.onsuccess = activate;
  });
}

export async function asset(path) {
  const file = path.slice(PREFIX.length), id = packFor(file);
  if (!path.startsWith(PREFIX) || !id) throw new Error(`Unknown asset: ${path}`);
  const data = await access('readonly', (files, state) => {
    const active = state.get(activeId(id));
    let request;
    active.onsuccess = () => {
      const entry = active.result?.files.find(([name]) => name === file);
      if (entry) request = files.get(entry[2]);
    };
    return () => request?.result;
  });
  if (!data) throw new Error(`Missing asset: ${path}`);
  return new Response(data);
}

let textures = new Map();
export const texture = path => textures.get(path);
export async function prepareTextures(ids) {
  const { records } = await snapshot();
  const next = new Map();
  const paths = ids.flatMap(id => records.get(activeId(id))?.files || [])
    .map(([file]) => PREFIX + file).filter(path => path.endsWith('.jpg'));
  const images = await Promise.all(paths.map(async path => [path, await (await asset(path)).arrayBuffer()]));
  for (const [path, bytes] of images) next.set(path, URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })));
  for (const url of textures.values()) URL.revokeObjectURL(url);
  textures = next;
}
