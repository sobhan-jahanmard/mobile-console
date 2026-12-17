// Builds the Android app on this machine: dist/Consolak-<version>-android.apk.
//   npm run build:android               build only
//   npm run build:android -- --install  also install over USB and start it
// Gradle copies web/, games/ and controllers/ into the app's assets on every build.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readVersion } from './version.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';
const env = { ...process.env };
// This workstation's JDK and SDK, unless the environment names others
const studioJbr = 'C:\\Program Files\\Android\\Android Studio\\jbr';
if (!env.JAVA_HOME && win && fs.existsSync(studioJbr)) env.JAVA_HOME = studioJbr;
const sdk = env.ANDROID_HOME || env.ANDROID_SDK_ROOT || (win ? 'D:\\Android\\sdk' : '');

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', env, shell: win, ...opts });
  if (r.status !== 0) { console.error(`failed: ${cmd} ${args.join(' ')}`); process.exit(r.status || 1); }
}

const { version } = readVersion();
const androidDir = path.join(root, 'android');
run(path.join(androidDir, win ? 'gradlew.bat' : 'gradlew'), ['assembleDebug'], { cwd: androidDir });
const out = path.join(root, 'dist', `Consolak-${version}-android.apk`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.copyFileSync(path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'), out);
console.log(`android: ${path.relative(root, out)}`);

if (process.argv.includes('--install')) {
  const adb = sdk ? path.join(sdk, 'platform-tools', win ? 'adb.exe' : 'adb') : 'adb';
  run(adb, ['install', '-r', out], { shell: false });
  run(adb, ['shell', 'am', 'start', '-n', 'com.mobileconsole.host/.MainActivity'], { shell: false });
}
