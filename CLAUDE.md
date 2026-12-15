# Project rules

## Current focus: phone host, iOS and Android together

Since 2026-12-15 this branch (`mobile-host`) continues **version 1**, where a phone is the console. The games run in a WebView with Babylon.js, a TV browser opens `/tv`, and other phones are the controllers.

- Every change must be ready to ship on **both iOS and Android**. Put it in `web/` whenever possible: both apps load the same `web/`.
- A native change (servers, relay, `/api/info`, permissions, a bridge to the page) goes into **both** `android/` (Java) and `ios/` (Swift) in the same commit. `tests/native-parity.test.mjs` fails when the two hosts drift apart.
- One version for both apps: `version` in `package.json` (`npm run version -- x.y.z`). Don't set it in Gradle or Xcode.
- Build both: `npm run build:mobile` runs the tests, refreshes `ios/web` and builds `dist/Consolak-<version>-android.apk`. The iOS `.ipa` (and a cloud `.apk`) come from the GitHub Actions workflow `Mobile build` after a push.
- Before testing on a device, ask the user which one to use first (iPhone or Android), and continue with that one.
- Other work is kept in tags and branches: `v0.6.0-windows-host` (Windows host) and `v0.7.0-android-kombat` (Android host running Kombat on UE 5.8, branch `kombat-ue`). Don't bring them in unless the user asks.
- Details: [docs/development.md](docs/development.md) → "Current focus: iOS and Android together".
