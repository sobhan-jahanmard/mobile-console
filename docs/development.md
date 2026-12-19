# Development

Consolak turns a phone into the console: the game runs on the host phone, a TV browser shows it, and other phones are the controllers. It ships on **iOS and Android together**. Both apps are thin native shells around the same web files: a small HTTP server, the WebSocket relay and a WebView that opens `/host`.

More: [architecture](architecture.md) (who does what, messages, latency) · [art](art.md) (arena, fighters, fire) · [adding a game](../games/README.md) · [adding a controller](../controllers/README.md)

## Folders

| Folder | What is in it |
|---|---|
| `games/` | One folder per game: code, `manifest.json` and `assets/` (audio, images, models). `index.json` lists the active games |
| `controllers/` | One folder per controller: `menu/`, and one for each game with the game's id |
| `web/` | The console itself: `host/` (host phone), `tv/`, `c/` (guest phone), `shared/`, `vendor/` (Babylon.js, QR) |
| `android/`, `ios/` | The two native apps |
| `scripts/` | Dev server, builds, version, and `blender/` (arena and simple fighter models) |
| `tests/`, `docs/` | Tests and these guides |
| `art/`, `dist/` | Art sources and finished builds. Not committed, only on the main PC |

The browser sees one site: `/games/…` and `/controllers/…` come from the two root folders, everything else from `web/`. Three places put them together, so change all three if a root folder is added: `syncWeb` in `android/app/build.gradle.kts`, `scripts/sync-ios.mjs` and `scripts/dev-host.mjs`. Never edit the generated copies (`android/app/src/main/assets/web/`, `ios/web/`).

## Run and test on the PC

Use Node 20 or later and a Chromium browser with WebGL.

```powershell
npm ci
npm test
npm run test:content
npm run test:console
npm run dev
```

The unit tests exercise menu transitions, disconnects, rematches and character persistence. The console test launches its own development server on ports 18570 and 18571, then opens a host, TV and guest, and later plays on a wired screen and without any TV. It drives touch controls, verifies the video stream, checks that a paused simulation stays frozen and reconnects a guest. Set `MC_TEST_PORT` to change its base port. By default it uses installed Chrome. Set `CHROMIUM_PATH` to a Chromium executable for a different installation.

To try the screen on a cable without one, open `http://localhost:8080/tv?wired` next to `/host`: it is the page both apps open on a connected display.

For manual testing, open `http://localhost:8080/host` on the server machine and use the printed URLs for the TV and guests. Keep the host tab foregrounded when measuring performance. The host's `window.__mc` exposes the session, inputs, simulation, senders and view for diagnostics.

| Action | Keyboard |
|---|---|
| Move or navigate | WASD or arrows |
| Confirm / back | Enter, Space or J / K, Backspace or Escape |
| 1, 2, 3, 4 / guard | U, I, J, K / L or Shift |
| Power (L1) / grab (R1) | Q / E |
| Pause or resume | P |

A gamepad connected to the PC also works on `/host`.

## Build

| Step | Command | What it does |
|---|---|---|
| Version | `npm run version` / `npm run version -- 0.11.0` | Shows or sets `version` in `package.json`. Android's versionName/versionCode and iOS's version/build both come from it (0.8.0 → build 800) |
| Test | `npm test` | Menu logic, plus `tests/native-parity.test.mjs`: the Java and Swift hosts must send and accept the same relay messages and report the same `/api/info` fields |
| Build both | `npm run build:mobile` | Tests, `npm run sync:ios` (puts `ios/web` together), then `npm run build:android` → `dist/Consolak-<version>-android.apk` |
| Android on USB | `npm run build:android -- --install` | Builds, installs with adb and starts the app |
| iOS `.ipa` | push the branch (`main` or `mobile-host`), or `gh workflow run mobile-build.yml --ref <branch>` | GitHub Actions `Mobile build` (`.github/workflows/mobile-build.yml`) runs the tests, then builds the Android `.apk` (Linux runner) and an unsigned iOS `.ipa` (macOS runner) from the same commit. Artifacts: `Consolak-<version>-android` and `Consolak-<version>-ios`. A manual run can build only one of them |

- A native change goes into `android/app/src/main/java/com/mobileconsole/host/` and `ios/Sources/Consolak/` in the same commit. The Android package id still uses the old `mobileconsole` name.
- On this workstation Gradle uses the `maven.myket.ir` mirror (Google Maven is blocked from Iran). On GitHub's runners (`CI` is set) it uses Google directly.

## Install on iPhone

- On Windows, Impactor (open source, `winget install CLARATION.Impactor.GUI`) signs the `.ipa` with a free Apple ID and installs it over USB. Apple Devices from the Microsoft Store provides the iPhone driver.
- A free Apple ID's signature expires after 7 days; reinstall the same `.ipa` to renew it.
- First run: turn on Developer Mode, trust the Apple ID under VPN & Device Management, and allow local network access.
- If the macOS job fails with "job was not acquired", GitHub had no free Mac: rerun it.
- Without a Mac, debug iOS from the host's on-screen errors, the TV stats overlay and `/api/info` (`"platform":"ios"`).

## Release Kombat content

The app bundles a baseline catalog in `games/duel/packs.json`. Installed apps check the same path on the GitHub branch `consolak-content-v1`. The catalog versions Kombat's shared files, each fighter, and the Fire Temple independently. It points to immutable asset files at a Git commit. Models, textures, animation data and audio can ship this way. Changes to JavaScript, including move rules in `sim.js`, require an app build.

1. Commit the asset changes. Run `node scripts/game-packs.mjs` from the repo root. It advances the catalog and only the pack versions whose files changed.
2. Verify the catalog and test the affected picks. Commit the generated `packs.json`. To publish, advance `consolak-content-v1` to a commit containing the new catalog. Keep that branch fast-forward and keep asset commits reachable. Existing apps use the published catalog without a new app build.

Only publish asset changes the installed engine can already load. Keep the existing paths and formats for this feed. A client that has seen a required update keeps that requirement offline. A client that has never seen the update can use its installed content offline. On first install Kombat downloads its shared files and both starter fighters, which share clips and effects. Later fighter updates are checked when that fighter is picked, and replace the whole fighter pack. Arena and core updates reuse verified unchanged files.

## Install on Android

On this Windows workstation the SDK is in `D:\Android\sdk`. The app is `com.mobileconsole.host`. Check the device list before installing. The debug build replaces the same signed package and preserves app data.

```powershell
npm run build:android -- --install
```

To install a build that already exists, run `D:\Android\sdk\platform-tools\adb.exe install -r dist\Consolak-<version>-android.apk`. On a fresh machine configure `android/local.properties` first.

For a phone-hosted test, connect the computer and phone to the same Wi-Fi. Read the current URL from the phone and omit the trailing `/tv`. The Android server tries several ports independently for HTTP and WebSocket. `/api/info` reports the active pair. Run the following against an idle app at the main menu. This test joins two guest controllers and plays a short match while the host watches.

```powershell
$env:MC_URL = Read-Host "Phone URL including http and port"
try { npm run test:console } finally { Remove-Item Env:MC_URL }
```

## Check every change for crashes

A crash on the phone shows as "JS error: …" over the host page. One came from a state reset (landing clears `f.mv`) that later code still read. When you change anything:

- Look at every place that reads what you changed. A value can be `null` after `setState`, after a hit, or in another state (`land`, `hit`, `down` …). Guard it or pick a fallback.
- Game logic (`games/duel/sim.js`, a fighter's moves or states): run `npm test`. The test "random play never throws" in `tests/duel.test.mjs` plays every fighter pair with random input; it must pass.
- Graphics, rig or effects: start a match in the browser and watch the console for page errors.
- Fix what you find in the same change.

## Before handing off

1. Test a host playing against a guest as well as two guests. Check that the QR stays at the upper right and the pad appears without a join form.
2. Reverse seats and switch fighters. Verify the names and picks in the match HUD. Confirm that one Ready press cannot start the match.
3. Test simultaneous stick and action buttons. Tap the small top-center Pause button, reconnect a guest in the same tab, resume and exit.
4. Run `npm run test:console` and `npm run build:mobile`. The native iOS host and physical TV browser require separate hardware checks.
