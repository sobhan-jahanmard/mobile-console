# Kombat: every fighter moves like nobody else

Started on 2026-12-24 because the owner found the movements bad and too much alike. This page has the shared rules and one design per fighter. One session works on each fighter; the design below is a direction, not a cage: make it better, but don't take an idea that stands under somebody else's name.

## What the owner asked for

1. Every fighter is unique. No replicated kicks, punches or other moves, not even the basic ones.
2. Ice and frozen effects belong to Ice Hashashin only.
3. Everybody has at least one move that throws something, and it flies **all the way** across, at a balanced speed (Shadow's orb was far too slow).
4. Whoever charges (L1 or another rush, also the shadows that are sent out) really **runs**, with a good animation.
5. R2 and R1 are very unique and very cinematic for each one.
6. Movements and collisions are smooth.
7. Shadow does not bend over any more. Some fighters stand tall and proud, Rostam first of all.
8. Ember, Frost and Shadow get the stature and the look of Hashashin, and are called **Hellbound Hashashin** (Fire Hashashin until 2026-12-25), **Ice Hashashin** and **Ghost Hashashin** (Undead Hashashin until 2026-12-25). The ids `ember`, `frost` and `shadow` stay.

## Rules for all

- **Numbers live in** `games/duel/roster/<id>.js` (blows, strings, what is thrown, grab, finisher). Clips are key poses in `art/moves11/<id>.py`. Write every pose yourself; `art/moves11/kicks.py` is where the sameness came from, so stop using it.
- **Not a copy:** `node scripts/duel-likeness.mjs <id>` compares each blow with those of everybody else, joint by joint. Goal: 0 blows below 18°. Another colour or speed is no difference; another limb, line, rhythm or use of the body is.
- **Weight:** load, wait, snap, stay in the contact, sink, come back. The hips lead, then the back, then the limb. Feet that carry weight don't slide. No clip starts or ends with a jump to the stance.
- **Thrown thing:** a ground special in `proj` that flies straight at 7.5–13 m/s, with `life` × speed / 60 of at least 9.4 m. Nothing thrown straight is slower than 5.5 m/s. Draw it in your own module and set `own: true`.
- **Running:** make the clip with `s.run(...)` in `art/moves11/common.py` (own numbers and arms), and say in the module when he runs: `ult: { clip: …, run: [from, to] }`. The same for every other special that covers ground on foot. The floor speed of the clip and the speed in the rules must match.
- **R2:** a guard nobody else has (`guardIn`, `guard`, `cguard`, `gjolt`), and a counter: a guard raised 7 frames or less before the blow lands turns it away and plays the move `riposte` (the attacker is open for 40 frames, so `s` ≤ 20). It is the cinematic side of R2: give it its own light, sound and effect, 6–9 damage.
- **R1:** 84–180 frames, 10–16 damage, own clips for both bodies, camera shots, several beats, and it ends with the opponent thrown or down. In `grab`: `swap` for the change of sides, `turns` for whole turns on top of it, `path` for free lines, `shots` for the camera. It must work to both sides and at the wall. Hands really hold the body.
- **Stance:** see the table. A stance is told apart in black at the size of the fight camera.
- **Balance:** 40–60 % against each other fighter (`ONLY='<id>,<other>' node scripts/duel-balance.mjs`). The others are changing at the same time, so aim for the middle and don't chase single percents.
- **Buttons:** only the known ones. The move list (`controllers/duel/moves/<id>.js`) fits the new moves, in Persian and English.
- When it is done, `export const remade = true` in the roster file; from then on `tests/roster.test.mjs` holds the fighter to these rules.

## Who stands how

| Fighter | Stance | Fights with |
|---|---|---|
| Rostam | tallest, chest out, chin up, feet planted, mace on the shoulder | wrestling, open palms, mace |
| Zahhak | tall and still like a king, hands low and open, looks down on you | his whole weight in open hands, and the serpents bite along; a throne whenever he sits |
| Ghost Hashashin | stands and walks like Hashashin, guards like Hellbound Hashashin | sickles, black ghosts of himself, a black spike |
| Ice Hashashin | upright and calm, stands and guards with the hands of Hellbound Hashashin | straight lines: knife hands, long straight kicks |
| Arash | upright archer, side on, bow in the front hand | the bow as a staff, kicks that make room, arrows |
| Kaveh | upright, broad, hammer hanging from a straight arm | work at the anvil: hammer rhythm, shoulders, boots |
| Sohrab | tall and springy, spear low in front, always a little on the move | spear fencing, a rider's legs |
| Hellbound Hashashin | his old stance: left fist burning in front, the big sword on his back | his old moves: sword, chain, thrown fire |
| Hashashin | upright and light on his feet, one open hand low, one before the breast (the owner does not want him to crouch, 2026-12-24) | acrobatics: hands on the floor, scissors, rolls |

## Fighter by fighter

**Ice Hashashin** (`frost`)
- 1 spear hand, 2 straight palm from the hip, 3 side thrust kick held out for a moment, 4 axe kick that falls with a stiff leg. Low: heel-of-hand to the knee, a long skating sweep on one leg.
- Throws: a spinning shard as long as an arm (the only thing in the game that freezes).
- R2: a sheet of ice grows between his palms. Counter: the blow gets stuck in it, he breaks it into the attacker's face with a palm.
- R1: palm on the chest, the feet freeze to the floor, he skates one full circle around and draws a ring, a pillar lifts the victim up, and he fells the pillar with an axe kick.
- L1: runs, and the floor freezes under each step.

**Hellbound Hashashin** (`ember`)
- **Not used**, except the thrown lump of coal (back since 2026-12-25). The owner kept his new look and took his old moves, sword and chain back (2026-12-24). What follows was tried in commit 83b8c36.
- 1 short back-fist flick, 2 rising elbow, 3 knee that steps in, 4 low-to-high shin kick from the hip, burning along the shin. Low: hook to the liver, chopping calf kick.
- Throws: a lump of blazing coal, hurled overarm like a stone, which bursts.
- R2: tight high guard between burning forearms. Counter: slips under the blow and answers with an uppercut and a burst of fire.
- R1: clinch at the neck, three knees in a quickening rhythm, each with more fire, then both palms on the belly and an explosion that blows the victim across.
- L1: a low, hungry sprint with flames at the heels.

**Ghost Hashashin** (`shadow`)
- **Not used** (written for the undead one; what he is now: [art.md](art.md)). The owner kept his new look and took his old moves back, upright and with a faster orb (2026-12-24). Of what follows only the counter, the running shadows and the run of L1 stayed. The rest was tried in commit bc81e2c.
- 1 dead arm thrown from the shoulder like a whip, 2 claw torn downwards, 3 leg that swings like a hanged man's and snaps at the end, 4 a turn of the body with the head staying behind. Low: hand out of the floor's shadow, sickle at the ankles. Holds, then impossibly quick.
- Throws: a wailing spirit at 8–9 m/s (the old orb crept at 3.4). The shadows he sends out **run** like he does.
- R2: he does not guard; his cloak turns to smoke around crossed sickles. Counter: the blow goes through him and he stands behind the attacker.
- R1: sinks into the victim's shadow, hands come out of the floor and drag the victim in to the waist; he rises behind, pulls the victim out by the neck and throws.
- L1: he runs with a shadow on each side.

**Kaveh** (`kaveh`)
- 1 a long straight left, 1·1 a left hook, 2 a big right hook with the fist round the haft, 2·1 a left one to the ribs (since 2026-12-25; before, forearms and shoulder), 3 the front heel into the belly, 4 the rear shin into the ribs, → 4 kicks the gate in. ← 2: the head of the hammer from below under the chin. Low: 3 the hammer head pushed along the floor, 4 the hammer round over the floor, slow. New kicks since 2026-12-25: the weight goes over the standing leg, the hips push the foot through, the knee comes back, and the hammer hangs behind him as a counterweight.
- Throws: the spear of the Derafsh Kaviani, drawn from his back (since 2026-12-25; before, a white-hot horseshoe). ← → 1 is a stab with the same spear, held by its end: 2.4 m.
- R2: behind the head of the hammer and the leather apron. Counter: the blow rings on the hammer like a bell, the ring staggers the attacker, the haft comes up under the chin.
- R1: the wrestlers' salto (since 2026-12-26; before, he swung the victim round with the tongs). Both arms round the waist with the haft as the lock, he lifts the victim, arches back over his heels, turns over in the air and lands on top: the victim's back meets an anvil of glowing iron that rose behind him. Then the tongs hold the victim there, three blows in the rhythm of a smith, the third sends the victim off.
- L1: a heavy run with the hammer trailing sparks behind him.
- He needs his own move file first: `art/moves11/kaveh.py`, `kind.own`, and his id in `PARTS` and `OWN_MOVES` of `view.js`.

**Zahhak** (`zahhak`)
- Since 2026-12-26 he strikes with his whole body (the owner found him pretty but weak): 1 the heel of the hand with a step and the left serpent bites along, 2 the back of the hand from the other shoulder, 3 the flat sole put on the chest like on a stair, 4 a turn of the cape that hides the serpents' strike. Low: from his throne, a serpent along the floor, the heel. 17 strings.
- Throws: a serpent of red light that flies straight, winding.
- R2: his arms stay down, the serpents cross in front of him. Counter: one serpent holds the wrist, the other strikes the face.
- R1: the serpents take a wrist and an ankle, slam the victim on the floor five times, on the back and on the belly in turn, and throw them over his head in a true arc to the other side; he turns round.
- L1: he does not run. The throne comes down behind him, he sits and lifts whom his hand can reach (3 m); arms and legs apart like a cross; the serpents leave his shoulders and become a dragon that winds round the rival and eats the head; then they grow on his shoulders again.

**Rostam** (`rostam`)
- 1 open palm like a door, 2 mace out of the hips, 3 the whole sole pushed out, 4 stamp from the height of the knee. Low: grip at the ankle, mace rolled along the floor. Also a headbutt and a shoulder.
- Throws: a boulder, torn out of the floor and hurled with both hands.
- R2: bare forearm in front, mace across the back, he does not step back. Counter: catches the blow in his hand, pulls the attacker in, headbutt.
- R1, as the owner wants it: picks the opponent up, holds them **over his head with both hands**, turns once to the other side and stands still. Only the opponent spins up there; the gold is **on his hands**, never at his feet. Then he throws. The mace hangs on his back meanwhile.
- ↓ ↑, as the owner wants it: leaps **out of the picture** and comes down with the fist **on the head of the opponent, wherever they are** (`skyfall`, `sky` in the rules).
- L1, as the owner wants it: he **stands still** and calls. **Rakhsh**, his white horse, comes from behind the opponent and strikes with both forelegs; the opponent falls in front of Rostam. Mace twice on the back, the last time on the head, and golden light spreads. Golden saddle, and a golden headband like Rostam's own.

**Sohrab** (`sohrab`)
- 1 short thrust, 2 long lunge on a deep front leg, 3 kick while he leans on the planted spear, 4 butt of the spear out of a turn over the shoulder. Low: shaft drawn through both ankles, thrust from one knee.
- Throws: the spear itself, wrapped in wind; it comes back to his hand.
- R2: the spear turns like a wheel. Counter: the wheel catches the weapon arm, knee, shaft to the jaw.
- ← 1, as the owner wants it: half as far again as his other thrusts. He holds the spear **near its end**, and the string (← 1 · 1 · 1) follows from there.
- ← → 2, as the owner wants it: a blow that is a shield too. Nothing that flies gets through while the spear turns (`ward`, `wardAt` in the rules).
- R1 (since 2026-12-26, the owner's wish): a shove with the shaft, then **five thrusts at five places** (thigh, shoulder, ribs, the other shoulder out of a turn, belly). The fifth stays in: he lifts the rival off the floor on the spear and throws them **over his head to the other side**. The ride with the victim as a banner is gone.
- L1: lance under the arm, a rider's charge on foot. The spear nails the rival to the floor and **that is the end**: they stay down, no last flight (since 2026-12-26).

**Arash** (`arash`)
- 1 tip of the bow as a jab, 2 arrow stabbed by hand, 3 back kick that pushes him away, 4 bow swung like a staff with both hands. Low: string at the ankle, sliding shot.
- Throws: arrows; make sure that the straight one gets all the way.
- R2: the bow held aslant. Counter: the string catches the arm, he draws and lets it snap, a blow of light at no distance.
- R1: he hooks the victim into the string, walks back, draws the bow with the **victim as the arrow** and shoots them across the arena.
- L1 (since 2026-12-26, the owner's wish): a kick in the belly, the victim reels two metres back; three arrows at once on the string, drawn until they are golden light; they burst on him and throw him to the end of the arena.

**Hashashin** (`hashashin`)
- Bare hands and somersaults, daggers only in specials: 1 two fingers to the throat, 2 a long step and the rear fist into the belly (since 2026-12-26; the palm out of a whole turn could not be read), 3 kick with both hands on the floor, 4 scissors in the air. Low: rolling heel, spider sweep.
- Throws: one dagger that turns in the air, all the way (the fan of three stops after 2.75 m).
- R2: the guard of Hellbound Hashashin (since 2026-12-25, the owner's wish). Counter: back into a bridge, both feet to the chin out of a handstand.
- R1: runs up the victim's body, legs around the neck, whirls round twice and pulls them over to the other side, kneels on the back, draws the dagger from his belt in plain sight, then the throat.
- L1: up the chest, a leap back off both feet, two throwing stars, out of the dust behind the rival, the blade at the throat.
- ↓ ← 1 reaches across the whole arena and always comes out on the other side; the pommel on the head leaves the rival dizzy for one free blow; ↓ ← 4 ends sitting on the chest and a roll of about 1.9 m. No kung fu poses: he is an old Persian assassin.

## Several sessions in one folder

- All sessions work in the same folder on `mobile-host`: no worktree, no other branch, no push, no version, no build.
- **Yours:** `roster/<id>.js` (and `path-<id>.js`), `<id>.js` (Fire: `azar.js`), `controllers/duel/moves/<id>.js`, `assets/moves/<id>.*`, the fighter's own models and pictures, `art/moves11/<id>.py`, `tests/fighters/<id>.mjs`, your row in `scripts/duel-balance.mjs` and in `manifest.json`.
- **Everybody's** (`sim.js`, `rig.js`, `view.js`, `cinema.js`, `elements.js`, `audio.js`, `roster/common.js`, `tests/duel.test.mjs`, `docs/art.md`, `art/moves11/common.py` and `engine.py`): only small additions that change nothing for the others, made and committed within minutes. Look at `git diff <file>` first; if somebody else's edit is in it, wait until it is committed.
- Commit early and often, by file name. Never leave a file that does not load: a broken file stops all ten.
- A test that fails because of somebody else's half-done fighter is not yours to fix. Your own: `FIGHTER=<id> node --test tests/roster.test.mjs tests/fighters/<id>.mjs`, and `npm test` before the last commit.
- Heavy jobs (Blender, `duel-shots`, balance) go through `sh art/turn.sh <command>`: three at a time on this computer. Every session has its own `MC_SHOT_PORT`.
- `games/duel/packs.json` is written once at the end, for all of them.
