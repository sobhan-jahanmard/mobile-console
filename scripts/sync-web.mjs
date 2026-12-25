// Puts the app's web files together in one folder that goes into the app: web/ itself, plus games/ and controllers/, and
// content.json, the list of all of them (content.mjs).
//   node scripts/sync-web.mjs ios       ios/web (npm run sync:ios)
//   node scripts/sync-web.mjs android   android/app/src/main/assets/web (Gradle does this in every build)
import fs from 'node:fs';
import path from 'node:path';
import { contentText, ownContent, ROOT, workingFiles } from './content.mjs';

const TARGETS = { ios: 'ios/web', android: 'android/app/src/main/assets/web' };
const target = TARGETS[process.argv[2]];
if (!target) { console.error('usage: node scripts/sync-web.mjs ios|android'); process.exit(1); }
const dst = path.join(ROOT, target), files = [...workingFiles()];

fs.rmSync(dst, { recursive: true, force: true });
for (const [file, data] of files) {
  const to = path.join(dst, file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, data);
}
const content = ownContent(files);
fs.writeFileSync(path.join(dst, 'content.json'), contentText(content));
console.log(`${files.length} files -> ${target} · Consolak ${content.versions.consolak} (${content.parts.consolak}) · Kombat ${content.versions.duel} (${content.parts.duel})`);
