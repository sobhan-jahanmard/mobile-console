# Consolak development handoff

## Current focus: iOS host only

Since 2026-12-14, development and testing target the **iOS host** only. The app and project are named **Consolak** (the Android package ids still use the old `mobileconsole` name). Android is parked. `web/` is shared, so keep the Android project building, but don't test or ship Android builds unless that changes.

- **Build:** every push to `main` that touches `web/` or `ios/` runs the free GitHub Actions workflow `iOS build` (`.github/workflows/ios-build.yml`) on a macOS runner. It runs `npm run sync:ios`, generates an Xcode project from `ios/project.yml` with XcodeGen and builds an unsigned `.ipa`. The artifact is `Consolak-unsigned-ipa`. If the run fails with "job was not acquired", GitHub had no free Mac: rerun it.
- **Install:** on Windows, Impactor (open source, `winget install CLARATION.Impactor.GUI`) signs the `.ipa` with a free Apple ID and installs it over USB. Apple Devices from the Microsoft Store provides the iPhone driver. A free Apple ID's signature expires after 7 days; reinstall the same `.ipa` to renew it.
- **First run on the iPhone:** turn on Developer Mode, trust the Apple ID under VPN & Device Management, and allow local network access.
- **Without a Mac:** debug from the host's on-screen errors, the TV stats overlay and `/api/info` (`"platform":"ios"`).

## Current baseline

Android host 0.5.0, version code 10. The host runs the server and simulation in one app. The WebView opens `/host` automatically. A TV browser opens `/tv`, and the QR code opens `/` on each guest phone. The UI is Persian and right-to-left. Physical left and right, including side selection, remain screen-relative.

The room supports the host plus three guests. Clash of Elements uses two active seats. The host may watch while two guests play. Use the live address displayed by the app. The screenshots below are examples from a Samsung A32 and a Chromium TV client.

![Host menu pad](menu-pad.png)
![TV menu](tv-menu.png)
![Host game pad](game-pad.png)

## Start here

Edit **`web/`**. Gradle mirrors it into `android/app/src/main/assets/web/` on every build. Run `npm run sync:ios` to replace the generated `ios/web/` tree. Historical copies under `art/ninja_fire/game/backup/` are outside the build. Restoring an entire old web tree would overwrite newer work.

| File | Responsibility |
|---|---|
| `web/host/menu.js` | Host-owned navigation, seat locks, ready checks, pause and rematch transitions |
| `web/host/host.js` | Player connections, authoritative state, input validation, fixed 60 Hz simulation, adaptive capture and WebRTC senders |
| `web/shared/console.js`, `console.css`, `labels.js` | Shared host and guest menu pad, player name editor, fullscreen, pause placement and menu text |
| `web/shared/controller.js` | Multitouch stick, six gameplay buttons, keyboard and input release |
| `web/c/ctrl.js` | Automatic guest connection, gesture suppression and input transmission |
| `web/tv/` | Local menu rendering, join QR, status, results and streamed game video |
| `web/shared/net.js`, `rtc.js` | Reconnecting WebSocket transport, WebRTC and video timing |
| `web/games/index.json`, `web/games/duel/` | Active game list, manifest, simulation, Babylon renderer, models and portraits |
| `server/dev-host.mjs` | Development HTTP server and relay. The Android and Swift hosts implement the same envelope |

## State and messages

```text
catalog → sides → characters → ready → loading → game → results
   ↕                                             ↕        │
 guide                                         paused     └→ sides or catalog
                                                 └→ catalog
```

- The host receives relay joins and sends `state` to TVs and a personalized `ui` to each guest. The local controller calls the same navigation function directly. Player names are untrusted text. Use textContent or escape them.
- Menu commands use `{t:'nav', key, phase}`. The shared cursor controls the catalog, guide, quality, pause menu and results. Side aim and fighter selection belong to individual players. The first confirmation claims a side. A neutral confirmation takes the first free side.
- The two occupied seats lock characters individually, then confirm readiness separately. Back unlocks or moves to the prior step. A new screen increments `phase`, invalidating delayed commands and asynchronous starts from a prior screen.
- `roster()` returns left then right. Controller numbers are independent of seats. The host passes each character ID as `ch` to `createSim`. Both players may choose the same fighter. The current setup, TV guide and layout assume two seats and the duel controls. Extend those deliberately when adding another game type.
- Gameplay messages use `{t:'in', x, y, b, phase}`. The button bits from low to high are punch, kick, guard, special, L1 and R1. Pause is a menu command, separate from the combat bitmask.
- Players and the host may pause or resume. Pause stops simulation advancement and clears inputs. Losing a fighter or the last TV during a match pauses play. A returning guest uses the same tab's session ID. A disconnected fighter keeps their seat until reconnect or exit. Losing a seated controller during setup returns both players to side selection.
- The TV renders menus locally. Only gameplay uses the WebRTC video track. The visible frame excludes the bottom timing strip. The latency sampler still reads it from the original stream. Press D or open `/tv?stats` for diagnostics. F toggles TV fullscreen.

## Live FPS and latency overlay

The host pad has an **ms** button (host only, next to Pause). It toggles `S.stats`, which is saved in `localStorage` and sent in `state`. While it is on, the TV shows an overlay at the bottom with these rows:

| Row | Meaning |
|---|---|
| `FPS TV · phone · sim` | Video frames the TV displayed in the last second · frames the host rendered and the capture cap · simulation steps |
| `VIDEO phone→TV` | Time from the host finishing a frame until the TV displays it (capture, encode, Wi-Fi, decode and compositor). Average and maximum over the last second |
| `Pn ping` | Host to guest WebSocket round trip, every two seconds |
| `Pn btn→phone` | Guest sends an input until the host receives it (one way) |
| `Pn btn→TV` | Guest or host button press until the first frame that contains it is displayed on the TV. The last value and the average of the last 20 presses |

How it works:

- `web/shared/clock.js` syncs each guest and TV to the host's `performance.now()`, NTP-style, with `{t:'sync', c}` and the reply `{t:'sync', c, h}`. Of the last 12 samples it keeps the one with the lowest round trip. The error is at most half of that RTT; the overlay shows it as `clock sync ±n ms`.
- Guests add `ts` (send time) and `at` (time of the latest input change) to `{t:'in'}`, both on the host clock. Old hosts ignore them.
- The host records new button bits (presses, not holds) and attaches them to the next rendered frame's `{t:'vf', n, h, p}`. `h` is the render time and `p` is `[{n: player, at}]`.
- The TV reads the frame number from the video's code strip in `requestVideoFrameCallback`, converts `expectedDisplayTime` to host time and subtracts. Presses from frames the TV skipped are counted on the next displayed frame.
- Not included: the touchscreen's own delay before the browser gets the event, and the TV panel's processing after the browser composites the frame. To measure true glass-to-glass latency, film the phone and TV together with a slow-motion camera.

## Local build and tests

Use Node 20 or later and a Chromium browser with WebGL. From the project root run the following in PowerShell.

```powershell
npm ci
npm test
npm run test:console
npm run dev
```

The unit tests exercise menu transitions, disconnects, rematches and character persistence. The console test launches its own development server on ports 18570 and 18571, then opens a host, TV and guest. It drives touch controls, verifies the video stream, checks that a paused simulation stays frozen and reconnects a guest. Set `MC_TEST_PORT` to change its base port. By default it uses installed Chrome. Set `CHROMIUM_PATH` to a Chromium executable for a different installation.

For manual testing, open `http://localhost:8080/host` on the server machine and use the printed URLs for the TV and guests. Keep the host tab foregrounded when measuring performance. The host's `window.__mc` exposes the session, inputs, simulation, senders and view for diagnostics.

| Action | Keyboard |
|---|---|
| Move or navigate | WASD or arrows |
| Confirm / back | Enter, Space or J / K, Backspace or Escape |
| Punch, kick, guard, special | J, K, L, I |
| L1 / R1 | U or Q / O or E |
| Pause or resume | P |

## Android over USB

On this Windows workstation the SDK is in `D:\Android\sdk`. The app is `com.mobileconsole.host`. Check the device list before installing. The debug build replaces the same signed package and preserves app data.

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$adb = "D:\Android\sdk\platform-tools\adb.exe"
& $adb devices -l
Push-Location android
try {
    .\gradlew.bat --offline assembleDebug
    if ($LASTEXITCODE -ne 0) { throw "Gradle build failed" }
    Copy-Item -LiteralPath app\build\outputs\apk\debug\app-debug.apk -Destination ..\dist\mobile-console-host.apk
} finally {
    Pop-Location
}
& $adb install -r dist\mobile-console-host.apk
& $adb shell am start -W -n com.mobileconsole.host/.MainActivity
```

The offline build uses the existing Gradle cache. On a fresh machine configure `android/local.properties` and remove `--offline` for the first dependency download. Use `-s SERIAL` after adb when multiple devices are attached.

For a phone-hosted test, connect the computer and phone to the same Wi-Fi. Read the current URL from the phone and omit the trailing `/tv`. The Android server tries several ports independently for HTTP and WebSocket. `/api/info` reports the active pair. Run the following against an idle app at the main menu. This test joins two guest controllers and plays a short match while the host watches.

```powershell
$env:MC_URL = Read-Host "Phone URL including http and port"
try { npm run test:console } finally { Remove-Item Env:MC_URL }
```

## Duel art: arena and Ember model

Both are built headless in Blender 5.2 (no GUI). Outputs are committed; the sources are only needed to rebuild.

- **Arena** (fire-temple courtyard): download the CC0 Poly Haven textures and models listed in `web/games/duel/models/arena/CREDITS.md` into `<assets>/tex/<name>/{Diffuse,nor_gl,Rough}.jpg` and `<assets>/mod/<name>/*.gltf`, then run:
  - `blender -b --factory-startup -P tools/blender/build_arena.py -- <assets> <out> preview 32` renders `preview.png` from the game camera.
  - `... -- <assets> <out> bake 128` bakes lightmaps (about 6 min on CPU) and writes `arena.glb`, `arena.json` and `lm_*.jpg`. Copy them to `web/games/duel/models/arena/`. The tiled textures in `tex/` are the Poly Haven maps resized to 1024 (floor 2048).
  - At runtime `web/games/duel/arena.js` shows floor and walls as tiled texture × baked lightmap (UV2), and props and background fully baked and unlit. It adds a wet-floor mirror, fire particles, two point lights for the fighters and an env probe for PBR metal.
- **Ember** (yellow fire ninja): `art/ninja_fire/v2/build_ninja_fire_v2.py -- <out> --ember2` builds the hair, yellow tunic, silver armour and gold trim variant. Then run `art/ninja_fire/game/make_game_ready.py -- <out> 24000 2048` on its `ninja_fire_v2_apose.blend` and `fit_to_duel.py` on the low-poly blend. The last step writes `ninja.json`, `ninja.bin` and the basecolor, emissive, normal and ORM maps, which go to `web/games/duel/models/ninja/`. `art/` is not committed.

## Before handing off

1. Test a host playing against a guest as well as two guests. Check that the QR stays at the upper right and the pad appears without a join form.
2. Reverse seats and switch fighters. Verify the names and picks in the match HUD. Confirm that one Ready press cannot start the match.
3. Test simultaneous stick and action buttons. Tap the small top-center Pause button, reconnect a guest in the same tab, resume and exit.
4. Run the tests, sync the iOS web copy, rebuild the APK and verify its assets match `web/`. The native iOS host and physical TV browser require separate hardware checks.
