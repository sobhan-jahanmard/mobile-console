# Rules for a new Kombat fighter

Follow this file whenever the owner asks for a new fighter ("character jadid"). How each of the others moves and stands, and the rules against copies, are in [kombat-moves-redesign.md](kombat-moves-redesign.md). The yardstick is the fighters of 2026-12-24: Frost (Ice Hashashin), Ember (Hellbound Hashashin), Shadow (Undead Hashashin), Kaveh, Zahhak, Rostam, Sohrab and Arash (Hashashin came last). A new one must look as good as they do, play as deep, and stay as fair. Fighters with a **finished example** to copy the structure from: `kaveh.js` (heavy, own clips, weapon that moves from back to hand), `hashashin.js` (quick, own clips), `zahhak.js` (long reach, limbs that the game itself moves), `rostam.js` (bigger than the others, in the rules as well) and `sohrab.js` (a long weapon that slides in the hand and can be thrown).

## 1. The idea comes first

Write these down and show them to the owner with two or three quick studio pictures **before** baking:

- **One sentence** that says who it is, and **one element or craft** the moves come from (ice, fire, shadow, smithy, dance).
- **A silhouette nobody else has.** Black it out: it must still be told apart from the others at the size of the fight camera.
- **One emblem, one weapon or tool, one colour** that is not taken: Frost blue `#77dbff`, Ember orange `#ffae54`, Shadow ash `#9aa0aa` (nothing violet on him, the owner's wish), Kaveh copper `#d9825a`, Zahhak red `#ff3b4a`, Rostam lapis `#4f7fe0`, Sohrab turquoise `#35d0c0`, Arash green `#8fd45a`, Hashashin ivory `#ece2c6`.
- **A style of play** that is missing from the roster (see 4).

**The design is ours.** No character, costume, mask, emblem, name, signature move or finisher of another game, film or comic, also not with small changes. A legend or a craft is a good source. A picture somebody else made is a mood at most: don't trace it or rebuild its costume. Ask where a picture comes from when it is not clear. Every outside asset gets its line in `docs/asset-licences.md` first.

## 2. Look: muscular, attractive, cinematic

- **Body:** athletic and strong, with readable shoulders, chest, arms and thighs, wide at the top and narrower at the waist. Heavy fighters are broad and hard, never soft. Quick fighters are lean, still with clear muscle. Clothes follow the muscles and don't hide the shape.
- **Face or mask** that holds up in a close-up: eyes with a catch of light, skin with pores, scars or sweat, hair and beard in strands, never one solid piece.
- **A haircut of his own** when the head is bare: not parted in the middle, and different in length and shape from the others. Use the hair tool and its light (`art/hair2/`, `games/duel/hairlight.js`, see `docs/art.md`).
- **Materials that differ:** at least cloth, leather and metal (or skin), each worn in its own way: seams, folds, scratches, dirt.
- **Something that moves** after the body: scarf, coat, cape, hair, belt cloth (`drape.js`, `mane.js`, `cape.js`, `ribbon.js`).
- **Something that glows** in the colour of the element, small on the body and strong only during blows.
- **Dark clothes need a light edge** (piping, trim, metal), because the arena is dark. Set `edge` in the kind to 0.35–0.7.
- **Two outfits** that are told apart at a glance.
- **Budget:** at most 65,000 triangles with the weapon, two 2K texture sets, a `.glb` below 10 MB, and no more time per frame than Frost against Ember.

## 3. Moves and buttons

The buttons mean the same for everybody; only the blow behind them changes. Never add a button.

| Input | Meaning |
|---|---|
| 1, 2, 3, 4 | front punch, back punch, front kick, back kick |
| ← or → or ↓ + 1–4 | the fighter's own strikes: at least one low, one overhead, one that launches |
| ↓→, ←→, ↓← + 1–4 | specials |
| R2 · R1 (or 1+3) · L1 | guard · grab · finisher |
| R2+L1 | combo breaker |
| →→ · ←← | dash · evade |
| ↑ then 1–4 | air attacks, and getting up |

- **How many:** 26–35 moves, 6–12 strings, 7–8 specials (one of them in the air), 5 groups and 31–38 lines in the move list.
- **Specials cover different jobs:** one from far, one that closes the distance, one against jumps, one low or tricky, one in the air. The two easiest motions (↓→1, ←→1) get the moves that show best who the fighter is.
- **Every move has its own clip**, exactly as long as the move in `sim.js`, with the hit on the same frame: wind-up, contact, follow-through. No blow may look like another fighter's blow in a new colour: `node scripts/duel-likeness.mjs <id>` must show none below 18°.
- **One thing he throws** that flies all the way across at 7.5–13 m/s. **A run of his own** for the finisher and every rush. **A counter** (`riposte`): R2 at the last moment.
- **Effects of his own element only.** Ice and freezing belong to Frost.
- **Own entrance, idle, walk, guard, grab, finisher and victory.** The idle alone must show the character.

## 4. Balance, roughly

Everybody has 100 health and gets up in 30 frames. Pay for every strength with a weakness.

| | Quick | All-round | Heavy |
|---|---|---|---|
| Example | Hashashin | Frost, Shadow, Ember | Kaveh |
| Walk forward / back | 2.55 / 1.95 | 2.4 / 1.8 | 2.2 / 1.65 |
| Jab: start, damage | 6, 3 | 6, 3 | 7, 3.5 |
| Average start of a move | 10.4 | 11 | 12 |
| Average recovery | 20.6 | 20–21 | 23 |
| Average damage | 6.6 | 6.3–7.6 | 7.7 |
| Strongest normal or special | 10 | 11–12 | 14 |

- Grab: 10–16 damage in all. Finisher: 30 damage for the full meter, 170–216 frames.
- What reaches far or hits hard recovers slowly and can be punished when blocked. No string that cannot be escaped.
- **Goal:** 40–60 % wins against each of the others in `scripts/duel-balance.mjs`; 35–65 % is acceptable. Give the bot a fair table for the new fighter first. Run the pairs side by side, each on its own, so it stays about a minute.
- Known on 2026-12-24: all nine are at 46–57 % on average. Still off: Frost–Sohrab 70 %, Shadow–Zahhak 67 %, Rostam–Shadow 66 %. Zahhak since 2026-12-26: 55 % on average (Sohrab 28 %, Kaveh 34 % against him, Ember 61 %).
- Change the new fighter's numbers only. The others change when the owner asks for it.

## 5. Cinema

- **Finisher:** 4 blows or more, each heavier than the last, 3–6 camera shots with cuts, a low angle for the biggest blow, and a last picture worth a poster (`scenes.js`, `cinema.js`).
- **Grab:** 84–180 frames with weight: catch, lift or turn, impact, release. It works to both sides and at the wall (`grabs.js`, `roster/path-<id>.js`).
- **Impact** is felt together: hit stop, shake, sparks or splinters of the element, light on both bodies, sound, vibration.
- **Entrance and victory** show the weapon or the emblem.

## 6. Screens

- **Menu picture** 760×912 and one of the second outfit (`<id>.webp`, `<id>2.webp`): waist up, three-quarter view, the weapon or element in the raised hand, light from the side in the fighter's colour, transparent background, nothing important cut off. **Face card** `<id>-face.webp`, 320 wide: readable in the small roster grid (5 columns, 20 places).
- **Stage of the select page:** `node scripts/duel-stands.mjs <id>` photographs both outfits from all sides and writes `stand` into the manifest. Again after his look or idle pose changed.
- **Holder of the banner:** a light copy of him with `scripts/blender/build_holders.py` ([art.md](art.md#billboard)) and a line in `HOLDERS` (`games/duel/holders.js`), with his size and light if they differ. `tests/ads.test.mjs` fails without it.
- **Manifest:** Persian and English name, one line in Persian about the skill, colour, both pictures, and `"pro": true` if the owner wants him among the Pro fighters (the golden rows at the foot of the select page); bring the number of fighters in `description` up to date.
- **Move list** in Persian and English, short names that belong to one theme (Kaveh: smithy words).
- Check the roster, the pause page on the TV and on the pad in both languages: no text is cut off.

## 7. Files to touch

1. `games/duel/roster/<id>.js` (blows, what he throws, grab, finisher, both names, `remade = true`) and a line in `roster/index.js`. `BURNS` in `sim.js` if the blows are fire.
2. `games/duel/<id>.js`: loader, move table, look. Models and clips in `games/duel/assets/<id>/` (part of the app).
3. `games/duel/view.js`: import, `LOADERS`, `MAKE_KIND`, `LOOK`, `WARM`.
4. `games/duel/cinema.js` (tints), `elements.js`.
5. `games/duel/manifest.json`, `games/duel/assets/images/`.
6. `controllers/duel/moves/<id>.js` (the move list while paused) and its line in `moves.js`.
7. `scripts/duel-balance.mjs`, `tests/fighters/<id>.mjs`.
8. `docs/art.md`, `docs/asset-licences.md`.

Art sources go to `art/<id>/` (not in git). Start from a copy of the scripts of the newest fighter, never from the only copy. Nothing native changes, so both iOS and Android get the fighter from the same files.

## 8. Finished means

- [ ] The owner has seen and liked the design before the bake.
- [ ] `node scripts/duel-reach.mjs <id>` ran after the last change of a clip or a number, so blows hit where they are seen to touch (`roster/seen.js`; a test asks for it).
- [ ] Pictures from the game were looked at: 8 angles, close-ups of face and **hands**, every blow, both outfits, grab on both sides, finisher (`scripts/duel-shots.mjs`). No holes, no floating parts, no cloth through armour, no weapon in the floor.
- [ ] `npm test`, `test:console`, `test:updates` and `test:online` pass; every string and special has a test.
- [ ] The balance table is in the report, also when it is off the goal.
- [ ] Time per frame was measured against Frost and Ember on the same PC.
- [ ] Committed by file name; no push, build or version change. The report says plainly what was not tested, phones above all.
