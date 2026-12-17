// Builds both apps from the same web/, games/, controllers/ and native code, as one step.
//   npm run build:mobile
// 1. Tests (menus, and that the Java and Swift hosts still speak the same protocol)
// 2. Android: built here (dist/Consolak-<version>-android.apk)
// 3. iOS: ios/web is refreshed so it matches, but the .ipa can only be built on a Mac, so it
//    comes from GitHub Actions ("Mobile build") after a push, together with a cloud Android build.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readVersion } from './version.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';
function step(title, args) {
  console.log(`\n== ${title}`);
  const r = spawnSync('npm', args, { cwd: root, stdio: 'inherit', shell: win });
  if (r.status !== 0) { console.error(`${title} failed`); process.exit(r.status || 1); }
}

const { version, build } = readVersion();
console.log(`Consolak ${version} (${build}) for iOS and Android`);
step('tests', ['test']);
step('iOS web files', ['run', 'sync:ios']);
step('Android', ['run', 'build:android', '--', ...process.argv.slice(2)]);
console.log(`
iOS .ipa: push this branch, then GitHub Actions "Mobile build" builds both apps
(or start it by hand: gh workflow run mobile-build.yml --ref <branch>).
Download the artifacts Consolak-${version}-ios and Consolak-${version}-android.`);
