// Puts the app's web files together in ios/web, which is bundled into the iOS app:
// web/ itself, plus games/ and controllers/. Android does the same in android/app/build.gradle.kts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dst = path.join(root, 'ios', 'web');

fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(path.join(root, 'web'), dst, { recursive: true });
for (const dir of ['games', 'controllers']) fs.cpSync(path.join(root, dir), path.join(dst, dir), {
  recursive: true,
  filter: src => !/^games\/duel\/assets\/(models|audio)$/.test(path.relative(root, src).split(path.sep).join('/')),
});
console.log(`synced web/, games/ and controllers/ -> ${dst}`);
