// Each fighter's own moves: stance, steps, guard and every blow, in one file per fighter (art/moves11/<fighter>.py → bake.sh).
// A clip has the length of its move in fight frames, so contact falls on the frame the rules hit on. The common library
// (azar_anim, frost_anim, shadow_anim) stays for being hit, lying, the grabs and the finisher scenes. Shipped with the app.
const DIR = '/games/duel/assets/moves/';

export async function loadMoves(id) {
  const [bin, anim] = await Promise.all(['.bin', '.json'].map(async (ext) => {
    const r = await fetch(DIR + id + ext);
    if (!r.ok) throw new Error('moves/' + id + ext + ' ' + r.status);
    return ext === '.json' ? r.json() : r.arrayBuffer();
  }));
  return { bin, anim };
}

/** { move: details } → the ATK table of rig.js, where the clip of a move is named after it unless `clip` says otherwise */
export const ownTable = (pre, names, more = {}) => ({ ...Object.fromEntries(names.split(/\s+/).map((n) => [n, { clip: pre + n }])), ...more });
