export const PACK_IDS = ['duel', 'ember', 'frost', 'shadow', 'temple'];
export const FIGHTER_PACKS = ['ember', 'frost', 'shadow'];
const MODEL_PACKS = new Map([['azar', 'ember'], ['frost', 'frost'], ['shadow', 'shadow'], ['arena', 'temple']]);

export function packFor(path) {
  if (!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(mp3|glb|bin|json|jpg)$/.test(path)) return;
  if (path.startsWith('audio/') || path === 'models/fighters.json') return 'duel';
  if (!path.startsWith('models/')) return;
  return MODEL_PACKS.get(path.split('/')[1]);
}

export function validCatalog(catalog, previous) {
  const version = value => Number.isSafeInteger(value) && value > 0;
  if (catalog?.format !== 1 || !version(catalog.version) || !/^[a-f0-9]{40}$/.test(catalog.revision) ||
      Object.keys(catalog.packs || {}).length !== PACK_IDS.length ||
      (previous && catalog.version < previous.version)) return false;
  return PACK_IDS.every(id => {
    const pack = catalog.packs[id], old = previous?.packs[id];
    if (!version(pack?.version) || !Array.isArray(pack.files) || !pack.files.length) return false;
    const paths = new Set();
    for (const entry of pack.files) {
      if (!Array.isArray(entry) || entry.length !== 3) return false;
      const [path, bytes, hash] = entry;
      if (typeof path !== 'string' || packFor(path) !== id || paths.has(path) ||
          !version(bytes) || bytes > 64 * 1024 * 1024 || !/^[a-f0-9]{64}$/.test(hash)) return false;
      paths.add(path);
    }
    if (!old) return true;
    if (pack.version < old.version || !old.files.every(([path]) => paths.has(path))) return false;
    if (pack.version === old.version) return JSON.stringify(pack.files) === JSON.stringify(old.files);
    return catalog.version > previous.version;
  });
}
