// Do two fighters move alike? Compares the clips of one fighter with those of all the others, joint by joint.
// node scripts/duel-likeness.mjs rostam [limit]    his blows, most copied first: the closest blow of somebody else and how far away it is
// The number is the mean turn of the main joints in degrees at wind-up, contact and follow-through. Below 18 it is the same blow in other clothes.
import { ROSTER } from '../games/duel/sim.js';
import { SAME, likeness } from './lib/clips.mjs';
const [id, limit = 40] = process.argv.slice(2);
if (!ROSTER.includes(id)) { console.log('node scripts/duel-likeness.mjs <' + ROSTER.join('|') + '> [limit]'); process.exit(1); }
const rows = likeness(id);
for (const r of rows.slice(0, +limit)) console.log(`${r.d < SAME ? '✗' : ' '} ${r.d.toFixed(1).padStart(5)}°  ${r.clip.padEnd(18)} ${r.near}`);
console.log(`${rows.filter((r) => r.d < SAME).length} of ${rows.length} blows are too close to somebody else's (< ${SAME}°)`);
