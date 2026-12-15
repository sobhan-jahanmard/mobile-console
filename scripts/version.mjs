// One version for the iOS and the Android app: "version" in package.json.
// The build number both stores need is derived from it: 0.8.0 -> 800, 1.2.3 -> 10203.
//   node scripts/version.mjs            prints "0.8.0 (800)"
//   node scripts/version.mjs 0.9.0      sets a new version for both apps
//   node scripts/version.mjs --github   writes version= and build= to $GITHUB_OUTPUT
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkgPath = path.join(root, 'package.json');

export function readVersion() {
  const version = JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version;
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version || '');
  if (!m) throw new Error(`package.json version must be x.y.z, not "${version}"`);
  const build = +m[1] * 10000 + +m[2] * 100 + +m[3];
  return { version, build };
}

function setVersion(v) {
  if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error(`version must be x.y.z, not "${v}"`);
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  pkg.version = v;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
  const { build } = readVersion();
  // The iOS default, used when the project is built without the cloud script's overrides
  const yml = path.join(root, 'ios', 'project.yml');
  fs.writeFileSync(yml, fs.readFileSync(yml, 'utf8')
    .replace(/MARKETING_VERSION: "[^"]*"/, `MARKETING_VERSION: "${v}"`)
    .replace(/CURRENT_PROJECT_VERSION: "[^"]*"/, `CURRENT_PROJECT_VERSION: "${build}"`));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2];
  if (arg === '--github') {
    const { version, build } = readVersion();
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\nbuild=${build}\n`);
  } else if (arg) {
    setVersion(arg);
  }
  const { version, build } = readVersion();
  console.log(`${version} (${build})`);
}
