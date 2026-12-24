// The baked moves as numbers, for scripts/duel-likeness.mjs and tests/roster.test.mjs
import fs from 'node:fs';
import { ROSTER } from '../../games/duel/sim.js';

export const SAME = 18;          // degrees: two blows closer than this look the same
const DIR = new URL('../../games/duel/assets/moves/', import.meta.url);
const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r'];

export function readMoves(id) {
  const file = new URL(id + '.json', DIR);
  if (!fs.existsSync(file)) return null;
  const J = JSON.parse(fs.readFileSync(file, 'utf8')), raw = fs.readFileSync(new URL(id + '.bin', DIR)), T = J.tracks.r, n = T.nodes.length;
  const at = BONES.map((b) => T.nodes.indexOf(b));
  const pose = (c, f) => { const row = c.o + Math.max(0, Math.min(c.n - 1, Math.round(f / (c.st || J.step)))); return at.map((b) => [0, 1, 2, 3].map((k) => raw.readInt16LE(T.offset + ((row * n + b) * 4 + k) * 2) / T.scale)); };
  return { clips: J.clips, pose };
}
const turn = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180 / Math.PI;

/** The blows of a fighter: [{ clip, near, d }], the ones closest to somebody else's first */
export function likeness(id) {
  const blows = (who) => {
    const M = readMoves(who); if (!M) return [];
    return Object.entries(M.clips).filter(([, c]) => c.ev?.hit_on).map(([clip, c]) => { const { hit_on: s, hit_off: e } = c.ev; return { clip, p: [s * 0.6, s, e, e + (c.len - e) * 0.3].map((f) => M.pose(c, f)) }; });
  };
  const others = ROSTER.filter((o) => o !== id).flatMap(blows);
  return blows(id).map((a) => {
    let d = 1e9, near = '';
    for (const b of others) { let sum = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < BONES.length; j++) sum += turn(a.p[i][j], b.p[i][j]); sum /= 4 * BONES.length; if (sum < d) { d = sum; near = b.clip; } }
    return { clip: a.clip, near, d };
  }).sort((a, b) => a.d - b.d);
}
