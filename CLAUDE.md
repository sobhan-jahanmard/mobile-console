# Project rules

## Current focus: iOS host only

- Work on, test and ship the **iOS host** (app name **Consolak**) only.
- **Do no extra work on Android:** no Android-only features or fixes, no APK builds, and no Android testing unless the user asks again.
- `web/` is shared by both hosts. Changes there are fine, but don't edit `android/` except to keep it compiling.
- Build: push to `main` → the GitHub Actions workflow `iOS build` → download the `.ipa`. Install it on the iPhone with Impactor over USB.
- Build and install steps: [docs/development.md](docs/development.md) → "Current focus: iOS host only".
