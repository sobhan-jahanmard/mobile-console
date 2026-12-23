# Football, 11 against 11: the plan

The job is in [football-11-prompt.md](football-11-prompt.md), the controls in [football-controls.md](football-controls.md). This file says how it is built and how far it is.

## What overlaps with the five-a-side code

| Controls file | Code before | What happens |
|---|---|---|
| Pass, through, cross, shot, finesse, chip | `sim.js`: one press, one kick, power by holding | Kept as kicks. New: they start on release, later taps change them during the wind-up |
| Low driven shot, low cross, pass and run, knock-on | missing | New |
| 11 skill moves on R3 | 4 skills on L1 and the stick | New input, 7 new moves, stars |
| Press, GK rush, contain, shoulder, player choice | hold to contain, helper press, nearest player | New |
| Sprint on / off | pull the stick far out | The old way goes, with the `far` option of Kombat's pad |
| Input message | `x`, `y`, 8 bits | Adds a second stick and numbered gestures. Kombat's message stays the same |
| Restarts, offside, fouls, cards | none, boards around the pitch | New |
| Bluetooth right stick | read by neither app | `Gamepads.java` and `Gamepads.swift` together |

## Files

| File | Job |
|---|---|
| `controllers/football/gestures.js` | Recogniser: no DOM, no game code, time passed in. Used by the phone pads and by the host for gamepads |
| `controllers/football/pad.js` | The pad from the two pictures, multi-touch |
| `web/host/inputs.js` | Checks every value, queues gestures, plays each number once |
| `games/football/tune.js` | Every timing and speed in one table |
| `games/football/teams.js` | Squads, ratings, kits, formations |
| `games/football/sim.js` | Match: clock, laws, restarts, snapshot |
| `games/football/actions.js` | Kicks, touches, skills, tackles, for people and the computer |
| `games/football/brain.js` | Team mates, defence, keepers, computer team |
| `games/football/view.js`, `stadium.js`, `camera.js`, `hud.js`, `paint.js` | Picture only, from snapshots |
| `games/football/players.js`, `rig.js`, `moves.js`, `squads.js` | The bodies on the graphics card, bones, moves, all 22 with the referees |
| `scripts/football-body.py` | Makes `assets/player.bin` in Blender |
| `scripts/football-matches.mjs` | Plays 40 computer matches and prints goals, shots, passes, offsides, fouls, wins |

## Rules for the work

- Commit after each stage with only this job's files and lines. Nothing is pushed, no build, no version change.
- TV, cable, phones without a TV and online are checked after every stage.
- Nothing is downloaded without the owner's yes. The one yes so far: Blender Studio's Human Base Meshes (CC0) for head, arms and hands, 2026-12-23.

## One team for now

The owner decided on 2026-12-23: one team first, more later. Both sides play as Anar, the second one in the away kit. The stripes are blue and red in the style the owner asked for; club name, badge and players are invented, because the repository is public. A new team is one line in `KITS`, `STYLE` and `PLAYERS` (`teams.js`), one in the manifest, and a run of `scripts/football-pictures.mjs`.

## Stages

| Stage | State |
|---|---|
| 1. Gestures and input on all four ways | done |
| 2. Pad | done |
| 3. Actions | done |
| 4. Eleven players, laws, restarts | done |
| 5. Team mates, defence, keepers, computer | done |
| 6. Player bodies and moves | done |
| 7. Stadium, light, camera, sound, replay, menus | done |
| 8. Polish | done, the owner's test on a phone is open |
