# Project rules

## Current focus: phone host, iOS and Android together

The branch `main` (until 2026-12-25 `mobile-host`) continues **version 1**, where a phone is the console. The games run in a WebView with Babylon.js, a TV browser opens `/tv`, and other phones are the controllers.

- Every change must be ready to ship on **both iOS and Android**. Put it in `games/`, `controllers/` or `web/` whenever possible: both apps load the same files.
- A native change (servers, relay, `/api/info`, permissions, a bridge to the page) goes into **both** `android/` (Java) and `ios/` (Swift) in the same commit. `tests/native-parity.test.mjs` fails when the two hosts drift apart.
- One version for both apps: `version` in `package.json` (`npm run version -- x.y.z`). Don't set it in Gradle or Xcode.
- Build both: `npm run build:mobile` runs the tests, puts `ios/web` together and builds `dist/Consolak-<version>-android.apk`. The iOS `.ipa` (and a cloud `.apk`) come from the GitHub Actions workflow `Mobile build` after a push.
- Before testing on a device, ask the user which one to use first (iPhone or Android), and continue with that one.
- Details: [docs/development.md](docs/development.md) (folders, build, install), [docs/architecture.md](docs/architecture.md), [docs/art.md](docs/art.md).

## Updates without a new app

Installed apps (0.27 and later) take changes as an update, in two whole parts named by a hash: **Consolak** and **Kombat**. Never add a separate download for one fighter or arena. Details: [docs/development.md](docs/development.md#send-an-update-to-the-phones).

- When the user asks to send an update to the phones: gather the changes of all sessions as for a build, test, commit, push once, then `npm run update -- --send` (it records the hashes in the server app, `server/content.json`, and pushes that). No version change and no new `.apk` or `.ipa`.
- Without that request, don't publish: it reaches every phone.
- A change in `android/` or `ios/` needs a new app. If the pages depend on it, count `SHELL` up (`scripts/content.mjs` and both `ContentStore` files).

## Folders

- `games/<game>/`: the game's code, with its sounds, pictures and models in `assets/`. `controllers/<game>/`: its pad. `web/`: only the console's own pages (host, TV, guest).
- The only game is the Babylon.js fighter, `duel`, shown to players as «Kombat» (کامبت) since 2026-12-19. The old Unreal game of the same name and the Windows host were deleted on 2026-12-17; don't bring them back.
- Keep source art in `art/` and finished builds in `dist/` (both not committed). Put temporary files outside the project.

## New Kombat fighters

- When the user asks for a new fighter (“character jadid”), read [docs/new-fighter.md](docs/new-fighter.md) first and follow it: design, buttons and moves, rough balance, cinema, menu pictures, files and checks.

## Several sessions, one build

Since 2026-12-17 the user gives changes to several sessions and later asks one of them for a build. That build must contain the changes of **all** sessions.

When you make a change:

- Work in the main folder `D:\projects\consolak` on the branch `main`. Don't make a worktree or a new branch unless the user asks. If your session is already in a worktree, merge its branch into `main` in the main folder when the change is done.
- When the change is done and the tests pass, **commit it right away** on `main`, without asking. Commit only the files you changed, by name (no `git add -A`): other sessions may be in the middle of their own work.
- **Don't push, build, install or change the version.** A push to `main` starts the iOS and Android build, and puts a changed `server/` live on Vercel.
- Never undo what you didn't make: no `git stash`, `git restore`, `git checkout -- <file>`, `git reset --hard` or `git clean`. If a file you need has someone else's uncommitted edits, build on top of them.

When the user asks for a build or a device test:

1. Run `git status`, `git worktree list` and `git log origin/main..HEAD`, and gather everything: commit finished leftovers from other sessions and merge finished worktree branches. If something looks half done, ask the user before including it.
2. Raise the version, run the tests and commit.
3. Push once (asking for the build is the permission to push), and build Android with `npm run build:mobile`.
4. Download the `.ipa` from the `Mobile build` run and install it on the device the user chose.
5. Once it is installed and starts, publish the version on the GitHub Releases page: `npm run release -- --send` ([details](docs/development.md#release-page)). `npm run update -- --send` adds its changes to that page by itself.
6. Tell the user which changes are in the build, from all sessions.
