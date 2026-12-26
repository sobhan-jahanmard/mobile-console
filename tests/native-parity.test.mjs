// The Android (Java) and iOS (Swift) hosts are two copies of the same small server: files,
// /api/info and the WebSocket relay that web/ talks to. This test fails when a change reaches
// only one of them, so both apps keep working from the same web/.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHELL } from '../scripts/content.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const javaDir = path.join(root, 'android/app/src/main/java/com/mobileconsole/host');
const swiftDir = path.join(root, 'ios/Sources/Consolak');
const readAll = (dir, ext) => fs.readdirSync(dir).filter((f) => f.endsWith(ext))
  .map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const java = readAll(javaDir, '.java');
const swift = readAll(swiftDir, '.swift');
const sorted = (set) => [...set].sort();

function matches(src, re) {
  const out = new Set();
  for (const m of src.matchAll(re)) out.add(m[1]);
  return out;
}

test('both hosts send the same relay messages', () => {
  // Java: .put("t", "join")   Swift: ["t": "join"
  const j = matches(java, /put\("t",\s*"([a-z-]+)"\)/g);
  const s = matches(swift, /"t":\s*"([a-z-]+)"/g);
  assert.ok(j.size > 0 && s.size > 0, 'no relay messages found: did the files move?');
  assert.deepEqual(sorted(s), sorted(j));
});

test('both hosts accept the same messages and roles', () => {
  // Java: t.equals("hello") / role.equals("tv")   Swift: t == "hello" / role == "tv"
  const j = matches(java, /\b(?:t|role|c\.role)\.equals\("([a-z]+)"\)/g);
  const s = matches(swift, /\b(?:t|role|c\.role)\s*==\s*"([a-z]+)"/g);
  assert.deepEqual(sorted(s), sorted(j));
});

test('both hosts report the same /api/info fields', () => {
  const j = matches(java, /o\.put\("([a-zA-Z]+)",/g);
  const s = matches(swift.slice(swift.indexOf('infoJSON')), /"([a-zA-Z]+)":\s*[^,\n]+,/g);
  for (const key of ['ip', 'httpPort', 'wsPort', 'platform', 'batch']) {
    assert.ok(j.has(key), `Android /api/info lacks ${key}`);
    assert.ok(s.has(key), `iOS /api/info lacks ${key}`);
  }
  assert.ok(/"platform", "android"/.test(java) && /"platform": "ios"/.test(swift));
});

test('both hosts keep updates of the pages in the same way', () => {
  const j = fs.readFileSync(path.join(javaDir, 'ContentStore.java'), 'utf8'), s = fs.readFileSync(path.join(swiftDir, 'ContentStore.swift'), 'utf8');
  const dev = fs.readFileSync(path.join(root, 'scripts/dev-content.mjs'), 'utf8');
  for (const src of [java, swift]) assert.match(src, /"\/api\/content"/);
  for (const [src, re] of [[j, /SHELL = (\d+)/], [s, /shell = (\d+)/]]) assert.equal(+re.exec(src)[1], SHELL, 'SHELL in scripts/content.mjs');
  // What the page says to the app, what it reads back, and what is remembered between two starts
  assert.deepEqual(sorted(matches(j, /case "([a-z]+)":/g)), ['fetch', 'ready', 'use']);
  assert.deepEqual(sorted(matches(s, /case "([a-z]+)":/g)), ['fetch', 'ready', 'use']);
  assert.deepEqual(sorted(matches(dev, /m\.do === '([a-z]+)'/g)), ['fetch', 'ready', 'use']);
  for (const key of ['shell', 'base', 'using', 'failed', 'have', 'job', 'busy', 'errors', 'old', 'sure', 'batch', 'times', 'files', 'storage']) {
    assert.ok(j.includes(`"${key}"`), 'Android: ' + key);
    assert.ok(s.includes(`"${key}"`), 'iOS: ' + key);
  }
  assert.match(j, /startsWith\("https:\/\/"\)/); assert.match(s, /scheme == "https"/);
  assert.match(j, /SHA-256/); assert.match(s, /SHA256\.hash/);
  assert.match(java, /@JavascriptInterface\s+public void content\(String/); assert.match(swift, /name: "content"/);
  const page = fs.readFileSync(path.join(root, 'web/host/updates.js'), 'utf8');
  assert.match(page, /AndroidBridge\.content\(/); assert.match(page, /messageHandlers\.content\.postMessage\(/);
  // Both apps are put together by the same script
  assert.match(fs.readFileSync(path.join(root, 'android/app/build.gradle.kts'), 'utf8'), /"scripts\/sync-web\.mjs", "android"/);
  assert.match(fs.readFileSync(path.join(root, '.github/workflows/mobile-build.yml'), 'utf8'), /sync-web\.mjs ios/);
});

test('both hosts serve /api/info', () => {
  assert.match(java, /"\/api\/info"/);
  assert.match(swift, /"\/api\/info"/);
});

test('both hosts open the same TV page on a display connected with a cable', () => {
  const page = '/tv?wired';
  assert.ok(java.includes(`PAGE = "${page}"`) && swift.includes(`page = "${page}"`));
  assert.match(java, /externalDisplay\.start\(\)/);
  assert.match(java, /externalDisplay\.stop\(\)/);
  // Swift: named in code and, by its fixed Objective-C name, in Info.plist
  const plist = fs.readFileSync(path.join(root, 'ios/Info.plist'), 'utf8');
  assert.match(swift, /@objc\(ExternalDisplaySceneDelegate\)/);
  assert.match(plist, /<string>ExternalDisplaySceneDelegate<\/string>/);
  assert.match(fs.readFileSync(path.join(root, 'web/tv/tv.js'), 'utf8'), /has\('wired'\)/);
});

test('both hosts open the page again after its process ended, and the page knows', () => {
  assert.match(java, /onRenderProcessGone\([\s\S]{0,400}"recovered"/);
  assert.match(swift, /webViewWebContentProcessDidTerminate\([\s\S]{0,200}recovery/);
  assert.ok(java.includes('/host?recovered') && swift.includes('"?recovered"'));
  assert.match(fs.readFileSync(path.join(root, 'web/host/recover.js'), 'utf8'), /has\('recovered'\)/);
});

test('both hosts tell the page if the cable carries sound', () => {
  for (const src of [java, swift]) {
    assert.match(src, /window\.__cableSound=/);
    assert.match(src, /dispatchEvent\(new Event\('cablesound'\)\)/);
  }
  assert.match(fs.readFileSync(path.join(root, 'web/host/host.js'), 'utf8'), /addEventListener\('cablesound'/);
});

test('both hosts play the same vibration patterns from the page', () => {
  assert.match(java, /@JavascriptInterface\s+public void haptic\(String/);
  assert.match(swift, /name: "haptic"/);
  assert.match(swift, /as\? \[\[Double\]\]/);
});

test('both hosts open the share sheet for an invitation', () => {
  assert.match(java, /@JavascriptInterface\s+public void share\(String/);
  assert.match(swift, /name: "share"/);
  const page = fs.readFileSync(path.join(root, 'web/host/host.js'), 'utf8');
  assert.match(page, /AndroidBridge\.share\(/);
  assert.match(page, /messageHandlers\.share\.postMessage\(/);
});

test('the Wi-Fi scan knocks on the first port of both hosts', () => {
  const lan = fs.readFileSync(path.join(root, 'web/host/lan.js'), 'utf8'), [first] = /PORTS = \[(\d+)/.exec(lan).slice(1);
  assert.ok(java.includes(`HTTP_PORTS = {${first},`) && swift.includes(`httpPort: UInt16 = ${first}`));
  assert.ok(java.includes(`WS_PORTS = {${+first + 1},`) && swift.includes(`wsPort: UInt16 = ${+first + 1}`));
});

test('both hosts pass gamepads to the page in the same form', () => {
  for (const src of [java, swift]) {
    assert.match(src, /window\.__gamepads=/);
    assert.match(src, /dispatchEvent\(new Event\('gamepads'\)\)/);
  }
  const j = matches(java.slice(java.indexOf('class Gamepads')), /\.put\("([a-z]+)",/g);
  const s = matches(swift.match(/return \["id": pad\.id.*\]/)[0], /"([a-z]+)":/g);
  for (const key of ['id', 'uid', 'name', 'x', 'y', 'u', 'v', 'b']) assert.ok(j.has(key) && s.has(key), key);
  // u and v are the right stick, down is positive like on the left one
  assert.match(java, /p\.u = e\.getAxisValue\([^;]*AXIS_Z/); assert.match(java, /p\.v = e\.getAxisValue\([^;]*AXIS_RZ/);
  assert.match(swift, /u = Self\.step\(g\.rightThumbstick\.xAxis/); assert.match(swift, /v = -Self\.step\(g\.rightThumbstick\.yAxis/);
  assert.match(java, /@JavascriptInterface\s+public void rumble\(int id, String/);
  assert.match(swift, /name: "rumble"/);
});

test('both hosts tell the page which phone it is, for the recommended picture', () => {
  for (const src of [java, swift]) {
    assert.match(src, /window\.__device=/);
    assert.match(src, /dispatchEvent\(new Event\('device'\)\)/);
  }
  const j = fs.readFileSync(path.join(javaDir, 'DeviceInfo.java'), 'utf8'), s = fs.readFileSync(path.join(swiftDir, 'DeviceInfo.swift'), 'utf8');
  for (const key of ['model', 'memory', 'hot', 'saver']) {
    assert.ok(j.includes(`"${key}"`), 'Android: ' + key);
    assert.ok(s.includes(`"${key}"`), 'iOS: ' + key);
  }
  // Other phones on the network read /api/info: the model of this one is not their business
  assert.doesNotMatch(java.slice(java.indexOf('"/api/info"'), java.indexOf('"/api/info"') + 900), /__device|DeviceInfo/);
  assert.match(fs.readFileSync(path.join(root, 'web/host/host.js'), 'utf8'), /__device/);
});

test('both apps give the microphone to their own page only, for voice chat', () => {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  for (const src of [java, swift]) assert.match(src, /"mic"/);
  assert.match(java, /RESOURCE_AUDIO_CAPTURE[\s\S]*"127\.0\.0\.1"\.equals\(request\.getOrigin\(\)\.getHost\(\)\)/);
  assert.match(swift, /requestMediaCapturePermissionFor[\s\S]*type == \.microphone && origin\.host == "127\.0\.0\.1" \? \.grant : \.deny/);
  assert.match(swift, /webView\.uiDelegate = context\.coordinator/);
  assert.match(read('android/app/src/main/AndroidManifest.xml'), /android\.permission\.RECORD_AUDIO[\s\S]*android\.permission\.MODIFY_AUDIO_SETTINGS/);
  assert.match(read('ios/Info.plist'), /<key>NSMicrophoneUsageDescription<\/key>/);
  assert.match(read('web/host/host.js'), /__device\?\.mic/);
});

test('both apps are called Consolak and carry the same mark', () => {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  assert.match(read('android/app/src/main/AndroidManifest.xml'), /android:label="Consolak"/);
  assert.match(read('android/app/src/main/AndroidManifest.xml'), /android:icon="@mipmap\/ic_launcher"/);
  assert.match(read('ios/Info.plist'), /<key>CFBundleDisplayName<\/key>\s*<string>Consolak<\/string>/);
  assert.match(read('ios/project.yml'), /ASSETCATALOG_COMPILER_APPICON_NAME: AppIcon/);
  // scripts/app-icons.mjs makes all of them from web/shared/orbit.webp. Size, and the kind of PNG: 2 without transparency, 6 with
  const png = file => { const d = fs.readFileSync(path.join(root, file)); return [d.readUInt32BE(16), d.readUInt32BE(20), d[25]]; };
  assert.deepEqual(png('ios/Assets.xcassets/AppIcon.appiconset/icon-1024.png'), [1024, 1024, 2], 'the App Store takes 1024 x 1024 without transparency');
  const icon = read('android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml');
  for (const [layer, name] of [['foreground', 'ic_mark'], ['monochrome', 'ic_mono']]) {
    assert.match(icon, new RegExp(`<${layer} android:drawable="@drawable/${name}"`));
    assert.deepEqual(png(`android/app/src/main/res/drawable-xxxhdpi/${name}.png`), [432, 432, 6]);
  }
});
