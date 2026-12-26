# Development

Consolak turns a phone into the console: the game runs on the host phone, a TV browser shows it, and other phones are the controllers. It ships on **iOS and Android together**. Both apps are thin native shells around the same web files: a small HTTP server, the WebSocket relay and a WebView that opens `/host`.

More: [architecture](architecture.md) (who does what, messages, latency) · [art](art.md) (arena, fighters, fire) · [adding a game](../games/README.md) · [adding a controller](../controllers/README.md)

## Online multiplayer

Install Rust with Cargo and run `npm run server` from the repository root. This starts the Axum server: the website (`server/site/`: the state of the server on `/`, the newest apps on `/download`) and the lobby. The default bind address is `0.0.0.0:8787`. Set `ONLINE_ADDR` or `PORT` to change it. The lobby is in memory and has no accounts: a username belongs to whoever is online with it first. For players outside your network it runs on Vercel ([below](#the-server-on-vercel)); its address is `PUBLIC_URLS` in `web/shared/online.js`.

For two players on one PC, leave the server running and use two separate PowerShell terminals. Each game needs its own local host process because a local room allows one host.

| Terminal | Command | Open in Chrome |
| --- | --- | --- |
| Player 1 | `npm run dev` | http://127.0.0.1:8080/host |
| Player 2 | `$env:PORT='8090'; npm run dev` | http://127.0.0.1:8090/host |

Without a TV the match shows on these pages. Enter Kombat and select **Multiplayer**. How the three tabs work: [architecture](architecture.md#multiplayer).

- **Local** needs no server. Two hosts on one PC share an address, so name them: `/host?lan=127.0.0.1:8080,127.0.0.1:8090` on both.
- **Friends** without a server, as on the dev host: **Invite a friend** copies a message, paste it in **I got a code** of the other, and paste its reply back. On one PC, start both hosts with `HOST_IP` set to the PC's LAN address; Chrome hides it otherwise.
- Invitations by username and **Random** need a server. The apps use the public one. Add `server` to the address of both hosts (`/host?server`) to try them with the local one.
- Football still has **Online Multiplayer** with the list of everyone who has that page open.

Each host defaults to its own hostname on port 8787 with path `/ws`. For separate devices, point both hosts to the same reachable lobby. For example, append `?online=ws://192.168.1.20:8787/ws` to the host URL, replacing the address with the development PC's LAN address. On the phone, open Football's Online Multiplayer, tap your player name and enter the PC address in **Lobby server**. A bare IP uses port 8787 and path `/ws`. Save to reconnect, or clear the field to restore automatic selection. A query setting takes priority. If the server is unreachable, open `http://<PC-IP>:8787/health` from the phone to check LAN access. HTTPS hosts need a secure WebSocket endpoint.

- `GET /health` (also `/api/health`) returns the state of the server: players connected, searching, rooms, how many `copies` of the server know each other, and `instance`, the name of the one that answers. `GET /api/players` lists the players who look for a match.
- `GET /api/billboards` and `GET /api/ads` say what stands on the [billboard](architecture.md#billboard) of an arena.
- `/ws` handles presence, invitations and WebRTC setup. The protocol is documented in `server/src/main.rs`. The lobby retries dropped connections. Football's list initiates direct ping probes to other participants, which can expose network addresses to peers. A dash means there is no measured round trip yet.
- Once the match channel opens, both players leave the lobby and close their probes. The inviter runs the simulation. Inputs, menu changes, game snapshots and events use the WebRTC data channel. Each device uses its own game assets and downloads missing selected packs via the normal content system. Both displays must be ready before play starts.
- Use matching game builds. Public STUN assists discovery. There is no TURN fallback, so some networks cannot connect. After at most 20 seconds of setup both phones say that no direct connection was possible, and offer another try. A disconnected fight cannot be resumed.
- `npm run test:online` runs its parts at the same time, each with its own game hosts in Chrome: Local without a server, the scan on a simulated network, invitation codes (one pair takes 40 s to reply; needs a network), invitations by username, Random (both accept) with a whole match after the lobby stopped, voice chat between two phones (Chrome beeps instead of a microphone), two phones that can't reach each other, three copies of the server that act as one, and Football's list. `LOBBY=wss://…/ws node tests/online.mjs random` plays the match over a server that runs somewhere else. `node tests/online.mjs codes` runs one part. Set `CHROMIUM_PATH` to use a different Chromium executable. Run `cargo test --manifest-path server/Cargo.toml` for the server tests.

### The server on Vercel

The Vercel project `consolak` (personal account `sjahanmards-projects`, https://consolak.vercel.app) runs `server/` as a container (`Dockerfile`, `vercel.json`). Vercel's own Rust runtime can't be used: its `vercel_runtime` crate has no WebSockets.

- **A push to `main` deploys it**, but only when something in `server/` changed since the last deployment (`ignoreCommand` in `server/vercel.json`). Other branches are not deployed. The project is connected to the GitHub repository with Root Directory `server`.
- To go back to an older version: `npx vercel@latest rollback` in `server/`, or **Instant Rollback** in the Vercel panel.
- Check `/api/health`, then run the `random` test above against it.
- **Memory only.** Everything is lost when Vercel stops or replaces the instance, and the apps connect again by themselves.
- **Several copies act as one**, see [architecture.md](architecture.md). They need `ONLINE_COPIES` (`wss://consolak.vercel.app/copies`) and `ONLINE_COPIES_KEY` (any secret of 32 characters or more) in the project's environment variables. Without them every copy stays alone, as on the dev host.
- An open connection keeps the instance running and counts as memory time (the free plan has 360 GB-hours a month, about 180 hours of one 2 GB instance).

## Folders

| Folder | What is in it |
|---|---|
| `games/` | One folder per game: code, `manifest.json` and `assets/` (audio, images, models). `index.json` lists the active games |
| `controllers/` | One folder per controller: `menu/`, and one for each game with the game's id |
| `web/` | The console itself: `host/` (host phone), `tv/`, `c/` (guest phone), `shared/`, `vendor/` (Babylon.js, QR) |
| `android/`, `ios/` | The two native apps |
| `server/` | The website and online server (Rust, Axum) |
| `scripts/` | Dev server, builds, version, `duel-shots.mjs` (review pictures and films of the fighters, usage at its top), `duel-stands.mjs` (the turning fighters of the select page), `duel-reach.mjs` (measures on the screen how far every blow touches and how far its owner leans in, and writes `games/duel/roster/seen.js` for the rules; run it after a clip, a weapon or a move changed), `phone-budget.mjs` (how heavy a fighter may be: open the printed address in a phone's browser), `football-phones.mjs` (the same for football: 10 and 22 players while streaming), `football-pictures.mjs` (football's menu pictures), `app-icons.mjs` (every PNG of the app icon on both phones, from `web/shared/orbit.webp`), and `blender/` (arena and simple fighter models) |
| `tests/`, `docs/` | Tests and these guides |
| `art/`, `dist/` | Art sources and finished builds. Not committed, only on the main PC |

The browser sees one site: `/games/…` and `/controllers/…` come from the two root folders, everything else from `web/`. Two places put them together, so change both if a root folder is added: `scripts/content.mjs` (both apps and the updates) and `scripts/dev-host.mjs`. Never edit the generated copies (`android/app/src/main/assets/web/`, `ios/web/`).

## Run and test on the PC

Use Node 20 or later and a Chromium browser with WebGL.

```powershell
npm ci
npm test
npm run test:updates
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
| iOS `.ipa` | push `main`, or `gh workflow run mobile-build.yml --ref <branch>` | GitHub Actions `Mobile build` (`.github/workflows/mobile-build.yml`) runs the tests, then builds the Android `.apk` (Linux runner) and an unsigned iOS `.ipa` (macOS runner) from the same commit. Artifacts: `Consolak-<version>-android` and `Consolak-<version>-ios`. A manual run can build only one of them |

- A native change goes into `android/app/src/main/java/com/mobileconsole/host/` and `ios/Sources/Consolak/` in the same commit. The Android package id still uses the old `mobileconsole` name.
- On this workstation Gradle uses the `maven.myket.ir` mirror (Google Maven is blocked from Iran). On GitHub's runners (`CI` is set) it uses Google directly.

## Release page

Every version of the app has a page under [Releases](https://github.com/sobhan-jahanmard/mobile-console/releases) with the `.apk`, the `.ipa` and what is new. Anyone can download from there without an account; `/releases/latest` always opens the newest.

1. Build as above, wait for the `Mobile build` run and try the app on a phone.
2. `npm run release` shows the page: the files, the commit and the list of changes (the commit titles since the last release).
3. `npm run release -- --send` publishes it as `v<version>`.

- The `.apk` has to be the one from this PC (`dist/`). Each GitHub Actions run signs with a new key, and Android doesn't install such a file over the app people have. Keep a copy of `%USERPROFILE%\.android\debug.keystore`: without it nobody can update without uninstalling first.
- **Download page:** https://consolak.vercel.app/download (`server/site/download.html`). Its buttons lead straight to the files of the newest release on GitHub, so nothing passes through our server and the page needs no change for a new version. It shows the newest version, updates included: the version of the last update from `/api/version` when that belongs to the released app, and says that the app takes it by itself after the install. The files are not built again for an update (two builds, about 15 minutes and 215 MB to upload each time, for something every phone does by itself). That is why the files have the same names in every release, `Consolak-android.apk` and `Consolak-ios.ipa`.
- **Size:** GitHub allows 2 GB for each file of a release and has no limit on the total or on downloads. The files are not part of the git repository.
- An update without a new app gets no release of its own: `npm run update -- --send` adds its changes to the page of the current version.

## Install on iPhone

- On Windows, Impactor (open source, `winget install CLARATION.Impactor.GUI`) signs the `.ipa` with a free Apple ID and installs it over USB. Apple Devices from the Microsoft Store provides the iPhone driver.
- A free Apple ID's signature expires after 7 days; reinstall the same `.ipa` to renew it.
- First run: turn on Developer Mode, trust the Apple ID under VPN & Device Management, and allow local network access.
- If the macOS job fails with "job was not acquired", GitHub had no free Mac: rerun it.
- Without a Mac, debug iOS from the host's on-screen errors, the TV stats overlay and `/api/info` (`"platform":"ios"`).

## Send an update to the phones

Since 0.27 a change reaches installed apps without a new install: pages, menus, games, rules, moves, fighters, arenas, pictures and sounds. There are two parts, each updated as a whole and named by a hash: **Consolak** (`web/`, `controllers/`, football) and **Kombat** (`games/duel/`, `controllers/duel/`). How it works: [architecture.md](architecture.md#updates).

1. Commit, run the tests and push to `main`. The phones download the files from that commit on GitHub, so it has to be there.
2. `npm run update` shows what the phones would get: the parts that changed, their new versions, how many files and how many MB.
3. `npm run update -- --send` publishes it: it writes the hashes and the list of files to `server/content.json`, commits and pushes that, and waits until the server on Vercel says the new version (`/api/version`, a few minutes). A copy of the list goes to the branch `consolak-updates`, for when the server is down. An ordinary push never reaches the phones.

- **Versions people see:** an app brings its own version (0.28.0). Every update of a part counts on from 001 in that line, always with three digits: Consolak 0.28.002, Kombat 0.28.001. (Until 2026-12-26 the count began at 101; 0.28.002 follows 0.28.101.) The part that did not change keeps its number, and `scripts/publish-update.mjs` counts by itself. Every menu has one very small in its corner: the console's own, or Kombat's on the pages of Kombat. Whether something is new is decided by the hashes and the commit time, never by these numbers.
- **Take one back:** revert the commit, push, and publish again. Phones only take a list whose commit is later than theirs.
- **When phones ask for it:** Consolak when the app opens, Kombat when Kombat is opened.
- **Only a new app brings** changes in `android/` and `ios/`. When the pages need such a change, count `SHELL` up in `scripts/content.mjs`, `ContentStore.java` and `ContentStore.swift`. Phones with an older app then say that a new version of the app is needed. Publish only after the new apps can be installed.
- The server's own code is separate: a push to `main` updates it. Never edit `server/content.json` by hand.
- Apps before 0.27 can't take these updates. They still use the old Kombat packs on the branch `consolak-content-v1`: leave that branch as it is.
- `npm run test:updates` goes the whole way in Chrome with a small server in the place of GitHub: a broken download, TV and guest pages, a restart, an update that doesn't start, and a newer app.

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
