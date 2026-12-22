# Prompt for the new session: football, 11 against 11

Everything below the line is the job for a new Claude Code session in `C:\Projects\consolak`.

---

You are turning **Football** (`games/football`, Babylon.js in a phone WebView) from a five-a-side prototype into a complete, good-looking, good-feeling **11 against 11** game with a new two-thumb controller. This is an implementation job: plan it, build it in stages, test each stage, commit each stage. Don't stop at a plan or a mock-up. Stop only at the points marked **ASK ME**.

## 1. Read first

1. `CLAUDE.md`: the project rules. They win over this prompt. The real folder is `C:\Projects\consolak`, whatever another path in it says.
2. `docs/football-controls.md`: **the controls, the source of truth.** The two pictures of the pad are `docs/images/football-pad-attack.svg` and `football-pad-defend.svg`. The pad has to look like them.
3. `games/README.md`, `controllers/README.md`, `docs/architecture.md`, `docs/development.md`, `docs/art.md`, `docs/asset-licences.md`.
4. All of `games/football/` and `controllers/football/` (about 1,700 lines), `tests/football.test.mjs`, `scripts/football-phones.mjs`, `scripts/football-pictures.mjs`.
5. The way of the input: `controllers/duel/pad.js`, `keys.js`, `index.js` (`createMount`), `controllers/index.js`, `web/c/ctrl.js`, `web/host/host.js` (`receiveInput`, `onFrom`, `startGame`), `web/host/inputs.js`, `web/host/gamepads.js`, `web/host/online-stage.js`, `web/tv/wired.js`, `Gamepads.java`, `Gamepads.swift`.

## 2. What is there today

- 5 against 5 on a small pitch with boards around it. The ball never goes out. No offside, no fouls, no restarts except the kick-off.
- Passing, through ball, lob, shot, finesse, chip, four skills, keepers, computer team, four invented teams without player ratings.
- Everything made in code: players are simple lofted bodies with 14 bones, sounds are synthesised. About 420 KB. It works and runs, but it looks like a toy.
- It runs on a streamed TV, a cable screen, on phones without a TV, and online. **All four must keep working after every stage.**
- The view already draws as many rows as the snapshot has. 22 players: 43 meshes, 96,000 triangles, fine on the PC. **No phone has been measured yet.**

## 3. The goal

### Match
- 11 against 11 is the only mode; the five-a-side rules go away. One or two people, each with a whole team, or one against the computer. Practice stays.
- A real pitch, start at 105 × 68 m, in one constant: make it a little smaller if play feels slow on a phone. Halves of 3 minutes of play in one constant, ends changed at half-time, added time.
- Real laws: ball out, throw-in, corner, goal kick, offside, fouls with advantage, yellow and red cards, direct free kick with a wall, penalty, keeper holding the ball. A draw is a result.
- Every restart is quick. Nobody waits longer than 6 seconds.

### Play
- Formation as data (4-3-3, 4-4-2, 4-2-3-1), a role for each player, lines that move together, width in attack, compact in defence.
- Team mates: offer short and long options, make runs, hold the offside line, overlap, attack the cross at near post, far post and penalty spot.
- Defence: one presses, one covers, the rest hold shape and mark. An offside line that steps up together. Last man never dives in.
- Keeper: position on the angle, coming out, one against one, crosses, parry or catch by the speed of the shot, quick distribution, no saves that look impossible.
- Players have ratings: pace, acceleration, shot, pass, dribbling, skill stars (1 to 5), defence, strength, stamina, heading, keeping. The four teams differ in character, not in total strength. Invented names.
- The computer plays by the same rules and through the same actions as a person. It uses skills, crosses, one-twos and long shots, and it makes human mistakes.
- Ball: first touch depends on speed, pressure and skill. Rolling, bounce, spin, dip, post, deflection from a body. The ball is never glued to the foot; at speed the touches are long.
- Contact has weight: shoulder against shoulder, stumbling, falling, getting up.

### Controls
- All of `docs/football-controls.md`, end to end, on the phone pad, a guest's phone, online, and Bluetooth gamepads in **both** apps.

### Picture
- The bar is a good modern mobile football game: believable human proportions, faces, hair and hands; cloth folds; clean kits with number and name; real running, turning, striking, tackling, diving, celebrating. No mannequins, no sliding feet, no popping between moves.
- A stadium at night with a living crowd, grass with depth and mowing stripes, nets that move, believable shadows, light with contrast.
- TV-style camera from the side that follows the play and looks ahead of it, close camera for free kicks and penalties, short replay after a goal (skippable), celebrations, line-ups.
- Clean score line, player name and stamina, power bar, offside and card notices. **A small radar**: with 22 players on a big pitch it is needed.
- Without a TV the pad covers both lower corners. Keep the ball, the player and the radar out from under the thumbs.
- Sound: crowd that follows the danger, ball, whistle, stadium speaker feeling. Haptics as in the controls file.

## 4. How to build the players

You choose; measure before you decide, and write the reason in `docs/art.md`. My suggestion:

- One good body made in Blender 5.2 (installed at `C:\Program Files\Blender Foundation`, headless as in `docs/art.md`; there may be a Blender connection), at most about 40 bones, three levels of detail, several heads, hair styles, skin tones and builds, kits as small textures with the pattern drawn in code.
- Moves as baked clips. For 22 bodies compare normal skinning with baked animation textures and instances, which need far fewer draw calls. Blending between two clips has to stay possible.
- `games/duel/rig.js` shows how this project packs clips, blends by inertia and pins a hit to its frame. `art/` has the Blender scripts for it (**not in git**: copy before changing, never overwrite the only copy).
- Foot on the ground, foot at the ball at the moment of the kick, lean into turns, head looking at the ball: these four make it look real. Do them well.

The simple bodies stay as the fallback when a file does not load.

## 5. Limits

- **The design is ours.** No real club, player, league, badge, sponsor, stadium, commentator or likeness. EA Sports FC is the bar for feel only. There is a folder `D:\fc27` on this PC: don't open it, don't take anything from it.
- **Free only.** Nothing to buy, no trials with a card. The repository is public: nothing in it that may not be shared.
- **ASK ME** before you download anything or use an outside asset (body, motion capture, texture, sound): one list with name, link, licence, size and why. Ask once, as early as you can, and go on with your own work meanwhile. If I say no or don't answer, make it yourself. Everything accepted gets its line in `docs/asset-licences.md` **before** it enters the game.
- Size: football at most 25 MB in the app.
- Speed on a phone: 60 frames a second on an iPhone while streaming at 720p. Keep the quality levels and make the lowest one really light. Targets: at most 60 draw calls and 150,000 triangles on High, 60,000 on Low, simulation of one step under 1.5 ms on this PC.
- A snapshot stays plain JSON and small, at most 1.5 KB with 22 players: it goes online 60 times a second.
- The simulation has no graphics and gives the same match for the same seed and inputs.

## 6. Traps found while preparing this

- `host.js` cuts the buttons to `& 0xff` and passes only `x`, `y`, `b`; `inputs.js` keeps presses that came between two steps; `ctrl.js` repeats the last message every 200 ms. A gesture without a number would be played again and again.
- **Neither app sends the right stick** of a Bluetooth gamepad: `Gamepads.java` and `Gamepads.swift` read only the left one. Change both in one commit. `tests/native-parity.test.mjs` must cover it.
- Installed apps may meet online with different versions. A guest whose rules or input differ needs a clear message, not a broken match.
- `body.js`, `view.js` and `sim.js` have the number 5 or 10 in a few places (`side * 5`, `mates()`, `HOME`, `NUMBERS`).
- `controllers/football` reuses Kombat's pad. The new pad has a second stick, gestures and other shapes: build it in `controllers/football/` and share only small helpers. **Kombat's pad must not change its feel.** Afterwards remove the `far` option from `controllers/duel/pad.js` if nobody uses it.
- The guide, the pause page and the menu pictures show football too: `controllers/football/moves.js`, `web/shared/menu-view.js`, `scripts/football-pictures.mjs`. Show swipes and R3 as small drawings, not only text.
- In phones mode `.phones` hides parts of the pad, and the pause button is 12.5% from the top in the middle.

## 7. Working next to other sessions

- **Another session is working on Kombat in this same folder now.** At the time of writing it has uncommitted changes in `web/host/host.js`, `tests/football.test.mjs`, `games/duel/*` and more. Work in this folder on `mobile-host`, no worktree, no new branch.
- Never undo what you did not make: no `git stash`, `restore`, `checkout -- file`, `reset --hard`, `clean`.
- The git index is shared. A plain `git commit` once took another session's staged files along. Commit with `git commit --only <your files>`, read `git diff --cached --stat` and `git show --stat HEAD` before and after. If a shared file has someone else's lines in it, commit only your own lines.
- **Don't push, don't build an `.ipa` or `.apk`, don't change the version.** I don't need a build from this job. A push would start one.
- Temporary files go outside the repository. Useful test tools from the prototype are in `C:\Projects\FootballReview\tools`: `match.mjs` (numbers of computer matches), `shots.mjs` (which shots go in), `shot.mjs` (pictures of the view), `e2e.mjs` (host, TV and second phone), `wired.mjs` (cable screen), `online-football.mjs`, `phone22.mjs`. Move what stays useful into `scripts/` or `tests/`. Put review pictures in `C:\Projects\FootballReview`.

## 8. Stages

Write the plan first, short, in `docs/football-plan.md`, with what overlaps between the controls file and today's code. Then:

1. **Gestures.** The recogniser as its own module with tests on an artificial clock, then the second stick, the sprint state, the mode state, the input messages on all four ways, both native apps.
2. **Pad.** Looks like the two pictures, with and without a TV, English and Persian, 667 × 375 up to 932 × 430 and a tablet, safe areas on both sides.
3. **Actions.** Every row of the controls file does its thing in the match, still five a side if that is easier.
4. **Eleven.** Pitch, formations, ratings, laws, restarts, stamina, camera, radar.
5. **Mind.** Team mates, defence, keepers, computer team, balance.
6. **Players and moves.** Bodies, clips, contact with the ball and the ground.
7. **Stadium, light, camera work, sound, replay, menus, guide.**
8. **Polish.** Play, look, compare, repair. Speed on every quality level. Docs.

After each stage: tests, a real match in the browser, look at your own pictures critically, commit, tell me in two or three lines what can be played now. Don't wait for my answer.

## 9. Tests

- `npm test` passes after every stage, and `npm run test:console` and `npm run test:online` whenever input, host or menus changed. Kombat must stay as it is.
- **Recogniser:** single, double, triple, hold, eight swipes, hold and swipe, every R3 row, half and full circles in both directions, cancelled touch, two fingers at once, a change of mode in the middle, repeated and late messages. A double tap never plays two singles; a triple tap never plays a single or a double as well; letting go of a hold never taps.
- **Match:** one test for every row in the tables of the controls file, from the input to what the ball or the player does. Every law and restart. Random input for thousands of steps with all teams never throws and never gives `NaN`.
- **Browser:** real multi-touch on the pad (Chrome's `Input.dispatchTouchEvent`): running and shooting at once, sprint kept on during a pass, a thumb sliding over the gap, a lost connection while a button is held.
- **Balance,** over at least 40 computer matches: 2 to 4 goals, 10 to 24 shots, 70 to 88% of passes arrive, 1 to 5 offsides, 2 to 10 fouls, neither side wins more than 58%.
- **Delay:** a tap changes the player in the next step. The ball leaves within 110 ms for a pass and 220 ms for a shot.
- Keep test runs short: run independent parts at the same time.

## 10. Done means

- All rows of `docs/football-controls.md` work on all four ways, and the file matches the code.
- A full match of 11 against 11 from the Football tile to the rematch, on a TV, on a cable, without a TV and online, without an error on the page.
- Pictures of the match, a close-up of a player, a shot, a tackle, a save, a corner and both pads in `C:\Projects\FootballReview`.
- `scripts/football-phones.mjs` measures the new game. Tell me how to run it on my iPhone; that number is the one thing you cannot find out alone.
- Everything committed on `mobile-host`, nothing pushed. `games/README.md`, `controllers/README.md`, `docs/architecture.md`, `docs/art.md` and `docs/football-plan.md` are up to date.
- A last message with what works, what does not, and what you would do next. Be honest about what still looks or feels weak.
