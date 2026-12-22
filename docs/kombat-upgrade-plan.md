# Kombat upgrade plan

Written 2026-12-22 for the branch `mobile-host`. Everything lives in `games/`, `controllers/` and `web/`, so iOS and Android load the same files and no native change is needed.

Modern fighting games are the reference for quality only: pacing, impact, camera work, responsiveness. Moves, finishers, names and menu art are original to Kombat or come from the project's own files.

## What the review found

| Area | Before | Cause |
|---|---|---|
| Finisher | One clip, one slow camera arc, 96 frames | No shots, no phases, few effects |
| Finisher meter | Full after a few exchanges | `gain()` multiplies by 1.35 |
| Jump | 1.2 m high, bodies pass only above 1.05 m | Too little time above the opponent to cross |
| Grab | Both fighters end on the side they started on | `stepGrab` keeps `x` on the same side |
| Animation | Blends start from a frozen pose | The outgoing clip stops the moment a new one starts |
| Moves | About 40 finished clips are never shown | Not in the move tables |
| Fighter "Noob" | Called Shadow (شبگرد) here; second outfit is only a slightly greyer cloth | Too close to the first one to tell apart |
| R2 | Thin strip on the right edge | Far from the attack buttons |
| Menus | D-pad moves a cursor | Nothing on the screen can be touched |

## Order and dependencies

1. **Core rules** (`sim.js`): jump, side switch, meter. Animation, camera and tests depend on them.
2. **Moves and combos** (`sim.js`, fighter files, `moves.js`). Needs 1 for air combos.
3. **Animation blending and impact** (`rig.js`, `view.js`). Needs the final move list of 2.
4. **Finishers** (`sim.js`, new `scenes.js` and `cinema.js`). Needs the blending and effects of 3.
5. **Graphics, outfits, 480p** (`view.js`, `shadow.js`, `rtc.js`).
6. **Pad** (`controllers/duel`): R2 in the centre of 1-4.
7. **Touch menus** (`controllers/menu`, `menu.js`, `menu-view.js`), then the **Kombat menu redesign** on top of the same markup.
8. **Pause sound** (`games/duel/audio.js`). Independent.
9. Tests, a full match in the browser, docs, commit.

## Done means

- **480p**: in the quality setting, with its own bitrate.
- **Pause sound**: its own cue for pause and for resume.
- **R2**: a circle in the middle of 1-4. Sliding between it and an attack works; 1+3 still grabs.
- **Grab**: every fighter's grab ends with the two on opposite sides, also next to a wall.
- **Outfits**: Shadow has two clearly different colour variants, and two players never look the same.
- **Finisher**: several shots, own choreography and effects per fighter; the meter takes twice as long.
- **Jump**: a forward jump from close range lands behind a standing opponent.
- **Combat**: new strings, air combos and a defensive option for every fighter, all in the move list.
- **Menus**: everything can be tapped; only Enter and Back stay as buttons. Keyboard and Bluetooth pads keep working.
- `npm test` passes, and a match runs in the browser without errors.

## Limits

The models and clips are the ones in the project. Better light, materials, effects, blending and camera raise the picture a lot, but matching a current console game also needs new sculpts, 4K textures and motion capture.
