# Duel art

Everything is built headless in Blender 5.2 (no GUI). The outputs are committed in `games/duel/assets/`; the sources are only needed to rebuild.

## Arena

- **Arena** (Fire Temple at night, built after the approved concept `art/Fire-Temple-Cinematic/concept-01.png`, since 0.15.0): download the CC0 Poly Haven textures and models listed in `games/duel/assets/models/arena/CREDITS.md` into `<assets>/tex/<name>/{Diffuse,nor_gl,Rough}.jpg` and `<assets>/mod/<name>/*.gltf` (on the main PC: `art/arena2/`), then run:
  - `blender -b --factory-startup -P scripts/blender/build_arena.py -- <assets> <out> preview 96` renders `preview_game/wide/side/high.png` (about 2 min). The flames in these renders use the game's own fire flipbooks and colour formula from `fire.js`.
  - `... -- <assets> <out> bake 128` bakes lightmaps and writes `arena.glb`, `arena.json`, `lm_*.jpg`, `vista.jpg` and `tex/` (the tiled textures at 1024, floor 2048, already desaturated per material). Copy them to `games/duel/assets/models/arena/`, commit, then run `node scripts/game-packs.mjs` and commit `packs.json`.
  - Layout: wet flagstone floor with a bronze sun under the fighters, a cobbled terrace, nine steps up to the stone gate, rearing bronze horses on carved pedestals, carved pillars with red banners, iron-barred doors and low tiled roofs on both sides, two gold braziers in front and torches on every pillar.
  - The view through the gate is the concept's own picture (`vista.jpg`): cut inside the arch, its edges filled, and placed on a card (`meta.vista`) so it fills the opening from the fight camera.
  - At runtime `games/duel/arena.js` shows floor and walls as tiled texture × baked lightmap (UV2), props fully baked and unlit, the coins as live shiny metal, the vista card, mist and moon shafts placed from `meta.gate` (Medium and High only), and the wet-floor mirror. Fires go through `fire.js`: the `bowl` flipbook for the braziers and `torch` for the small ones, the same quality as Ember's fire. Two point lights from the braziers light the fighters.
  - The Fire Temple is the only arena in `manifest.json` for now. The old procedural arena in `view.js` is only a fallback when the temple cannot load.

## Graphics levels

- Settings → Graphics: Auto (default, follows the phone's speed), Low, Medium, High. Saved as `mc.gfx` on the host and passed to every view (`viewOptions` in `web/shared/labels.js`).
- Fight cinema: `games/duel/scenes.js` holds each finisher as plain data (length, hits, clips, positions, shots); `sim.js` plays its rules and `rig.js` its clips. `cinema.js` draws what goes with it: camera shots, scene light and effects, and for the whole match the edge light on the fighters, swing trails, impact rings and contact shadows.
- Clip changes blend by inertia (`startBlend()` in `rig.js`): the new clip plays at once at full speed, and the distance to the old pose fades out on top of it.
- `view.js` levels: 1 Low (FXAA, no bloom, no floor mirror), 2 Medium (bloom, blurred mirror, mist), 3 High = cinematic (MSAA, full mirror, colour grade, film grain, sharpen, and a lens kick of colour split and push-in on heavy hits and the finisher). A fixed level never changes during a match; Auto can drop to 0 (no post-processing).

## Bodies and moves since 2026-12-22

- **Ember, Frost and Shadow each have their own body** (before, all three were Azar's). They are made in `art/heroes/` (not committed, only on the main PC) with `sh art/heroes/make.sh ember|frost|shadow [from step 1-4]`, about 4 minutes each (Frost since 2026-12-23 in `art/ninja_frost/`, see "Ice fighter"):
  1. `ember.py`, `frost.py`, `shadow.py` are the designs: every piece of armour and cloth is a distance field over the body (`wear.py`). `g1.py` fits it to the shared 98-bone skeleton.
  2. `g2.py` makes the light mesh (about 60,000 triangles, budget per piece in `cfg.py`), removes what nobody can see, keeps the layers a few millimetres apart and lays out the texture.
  3. `g3.py` bakes two 2K pictures: skin with the head, and gear.
  4. `g4.py` writes `games/duel/assets/models/<azar|frost|shadow>/*.glb` and the second outfit's `.jpg`. The old models are in `art/heroes/old/`.
- `sh look.sh <name> hero,face,back` draws quick studio pictures; `sh menu.sh <name>` the menu pictures (`hero.py`, `pack_hero.py`).
- **Cloth from the belt** has no clips. `games/duel/drape.js` swings the bone chains `skirt_f` and `skirt_b` and keeps them off the legs; `drape: { f, b }` in the fighter's kind says how far they lie from the bone. The sides follow the thighs.
- **Moves:** every blow, step, guard, entrance and victory of Ember, Frost, Shadow and the Ember Dancer is his own clip in `games/duel/assets/moves/<fighter>.bin` + `.json`, written by `sh art/moves11/bake.sh` from the key poses in `art/moves11/<fighter>.py`. `games/duel/moves.js` loads them, `kind.own` is the prefix of the names. A clip is as long as the move in `sim.js` and hits on the same frame, so rules and balance do not depend on it. Hit reactions, falls, grabs and finishers still use the shared clips.
- Frost's ice axe and Shadow's sickle are drawn by `games/duel/props.js`; they appear for the blow and break up afterwards.
- **The wet floor** shows a light copy of each fighter with a fifth of the triangles (`games/duel/coarse.js`, made while the model loads). The camera never sees it. What changes on a body (material, visibility, overlay) must also change on its copy: use `both` in `rig.js`.
- After new models: commit them, run `node scripts/game-packs.mjs`, commit `games/duel/packs.json`.

The sections below describe the older pipeline. The shared clips, the effects and the grabs still come from it.

## Azar (fire fighter)

- **Azar** (the fire fighter `ember`, since 0.9.0): model, 98-bone skeleton, 99 moves and simulated fire made in `art/azar/` (not committed, only on the main PC). Steps: `build8.py` on `azar4_hoodie.blend` (model) → `build_anims8.py` (moves from `moves8.py`; the scene must run at 60 fps) → `build_phone8.py` + `pack_glb.py` (`phone/azar.glb` and both cloth textures) → `fire8.sh` (about 25 min, writes `fire/v8/`) + `fire_book8.py` (fire flipbooks); then `<blender>/5.2/python/bin/python art/azar/pack_game.py` writes `games/duel/assets/models/azar/`:
  - `azar.glb` (textures, no animation), `azar_red.jpg` (second outfit, same layout as the body texture), `azar_anim.bin` + `.json` (every move as int16 frames, 30 per second) and the fire flipbooks `fire_*.jpg` + `fire.json`.
  - `games/duel/rig.js` (both fighters) picks a clip for each `sim.js` state, stretches it so the clip's hit frame falls on the move's active frames, drops the clip's root motion (the simulation moves the fighters) and blends between clips. `azar.js` has his move-to-clip map (`ATK`) and his fire.
  - `games/duel/fire.js` draws all flames of the scene, one draw call per flipbook (torch, blade, ball, bowl, jet, pillar, burst), and drives two point lights and the embers.
  - `createView().ready` resolves after both fighters and every shader are warmed up; the host waits for it on the loading screen (20 s at most).
  - Strikes at point-blank range: both fighters are drawn slightly further back so hands and feet stop on the opponent instead of inside them (`shift` in `rig.js` and `view.js`). The simulation does not change.
  - After changing only poses in `mv_*.py`: run `audit8.py` on `azar8.blend` (lists legs twisted the wrong way and arms going through the sword on the back), then `rebake8.py` on `azar8_phone.blend` and `pack_game.py`. Run `build_anims8.py` too, so `azar8.blend` stays the same.
  - The grab is timed by `GRABS.ember` in `grabs.js`; both fighters follow the same frame counter.
  - Menu pictures (`games/duel/assets/images/`, waist up, transparent): `art/menu/render.sh` renders every fighter and outfit with `hero.py` / `hero_kratos.py`, which reuse the approved full-body scenes (`portrait8.py`, `portrait_frost.py`, `portrait_shadow.py`, `portrait_kratos.py`) with a closer camera and stronger back light. `art/menu/pack.py` writes the `.webp` files and the card faces.
  - Ember Dancer (`art/ember2/`, not in git): `sh art/ember2/game.sh [1-4]` goes from the design to `games/duel/assets/dancer/` in about 5 minutes. 1 fits the design to the shared skeleton, 2 makes the light model and UVs, 3 bakes the textures, 4 writes `dancer.glb` and the second outfit `dancer2.jpg`. `sh art/ember2/hero.sh <folder>` renders his menu pictures. The tails and the braid are not in the model: `games/duel/ribbon.js` hangs them on the nodes `tail_l`, `tail_r`, `tail_n` and `braid`.
  - Kaveh the smith (`art/kaveh/`, not in git): an original heavy fighter after the old legend, with his own id `kaveh`. `kaveh.py` is the design and `arms.py` his hammer and blades. `game1.py` fits him to the shared skeleton, `sh rebuild.sh` makes the light model, bakes and writes `games/duel/assets/kaveh/kaveh.glb` and `kaveh2.jpg` in about 6 minutes. `paint_skin.py` paints soot, burns, hair, eyebrows and scars on the baked skin. His 23 own clips are key poses in `moves_kaveh.py`; `pack_moves.py` writes them to `kaveh_anim.bin` + `.json` in 15 seconds. `hero.py` and `pack_kaveh.py` make the menu pictures.
  - His weapons are separate rigid meshes (`K_Axe`, `K_Left`, `K_Right`). `games/duel/kaveh.js` moves them between where they hang (`sling`, `hip_l`, `hip_r`) and the hand (`grip_l`, `grip_r`); the sets `HAMMER` and `BLADES` say which move needs which. A move with a weapon needs its `reach` written in `ATK`: the number in the clip only counts hands and feet.

## Ice fighter

- The ice fighter `frost` is Azar's body and skeleton without sword and chain, made in `art/frost/` (not committed, only on the main PC). It reads `art/azar/azar8.blend` and never changes it. Steps: `build_frost.py` (model, both outfits) → `build_moves.py -- pack` (17 clips from `moves_frost.py`, one clip frame = one `sim.js` frame) → `ice_tex.py` (`ice.jpg`: cracks, clouds and height in R, G, B; `mist.jpg`) → `vapour.py` (a looping gas simulation: `cold.jpg` with cover in R and light in G, `cold.json`) → `pack_frost.py` with Blender's python, which writes `games/duel/assets/models/frost/`. `sheet_frost.py` draws a pose sheet, `concept3.py` the approved picture.
- Look since 2026-12-23 (`art/ninja_frost/frost.py`), after his first design: a deep blue hood with a corded edge that dips over the brow and a point that hangs down the back, a plain dark half mask, a fringe over pale eyes, a short mantle, his snowflake on the chest, a layered steel guard on the right shoulder with thorns and ice growing out of it, banded forearms, clawed gloves, a round buckle with a pale stone, thigh plates, and a long coat split at the back with a frozen hem. Frost lies on the shoulder guard, gloves, mask and boots. The second outfit turns the blue cloth silver.
  - Build: `sh art/ninja_frost/make.sh frost [from step 1-4]` (a copy of the `art/heroes` pipeline with its own `frostkit.py`: cloth that settles over the body, frost, seams, snowflake). Quick studio looks: `look.sh`. Menu pictures: `menu.sh`. About 61,000 triangles, two 2K texture sets.
  - Moves: `sh art/ninja_frost/moves/bake.sh frost` (a copy of `art/moves11` in which `Set.atk` holds the wind-up, runs on past the contact and stays in the blow). The ice shot is drawn like a bow: a lance of ice grows between his hands and the rear palm drives it out. Splinters off the axe, ice standing up where it meets the floor, and the bow wave of the slide are in `games/duel/frost.js`.
- He has no ice on his hands. Cold vapour rises from the left palm like the fire fighter's flame and falls from the right fist; it is the `cold` flipbook in `games/duel/fire.js`, placed by `frost.js`. It grows at the start of a round, on victory, on punches and while the ice shot gathers.
- He has clips only for his own moves (`fr..`). Walking, guarding, reactions and falls come from Azar's clips: `clipLibrary` in `rig.js` joins both files.
- `games/duel/ice.js` draws all ice with one shader: the arena's env probe refracted through and reflected on flat facets, cracks read at three depths, and no tone mapping on the lowest quality level (`lin`). It covers the projectile, the shell and crystals of a frozen opponent (`encase`), splinters and ground spikes (one draw call), ice on the floor, mist and snow dust.
- His grab is `fr31_winter_lock` with `fr32_locked` for the opponent (see [Grabs](#grabs)).
- Getting up (`getUp()` in `rig.js`, `GETUP` = 30 frames for everyone as in `sim.js`): the fire fighter does a back flip inside a turning ring of fire, the ice fighter kips up off a burst of ice spikes, the shadow fighter rises lying flat on black smoke and turns upright in the air (effects in `elements.js`). The body turns around the hips with `pitch`.
- Balance: `node scripts/duel-balance.mjs` lets two equal bots play both fighters; keep the ice fighter near 50%.

## Shadow fighter

- The shadow ninja `shadow` is Azar's body and skeleton without sword, chain and hair, made in `art/shadow/` (not committed). Steps: `build_shadow.py` (model, both outfits) → `build_moves.py -- pack` (15 clips from `moves_shadow.py`) → `pack_shadow.py` with Blender's python, which writes `games/duel/assets/models/shadow/`. `sheet_shadow.py` draws a pose sheet, `concept1.py` the approved picture, `portrait_shadow.py` the menu pictures.
- Look (`art/heroes/shadow.py`): a cowl, a blank black mask with a waning moon, raven feathers, wound limbs and silver claws. Violet is the accent, red in the second outfit. Only the eyes and the moon glow.
- The cape has no bones and no clips. `games/duel/cape.js` simulates a 9 × 13 cloth at 60 steps a second, sewn to `spine_03` (`SEAM`, measured by `cape_anchor.py`), kept out of the body by capsules (`ARMOUR`) and drawn as a smooth 25 × 37 surface. A teleport or a long jump hangs it up again; a frozen fighter freezes it.
- His smoke has no pictures of its own: the books `shade`, `shadeBall` and `shadeBurst` in `fire.js` draw the vapour and fire flipbooks with a dark shader. Keep it black; violet is only a thin edge.
- His grab is `sh31_two_of_me`, with `sh32_twinned` for the opponent and `sh34_twin` for his second body (see [Grabs](#grabs)).

## Grabs

- `games/duel/grabs.js` holds every grab as data: length, beats (damage, hit stop, shake, effect, sound), camera shots and where the bodies stand. `sim.js`, `rig.js`, `view.js`, `cinema.js` and `audio.js` read it; no length is written anywhere else.
- The grabs of Frost ("Winter Lock") and Shadow ("Two of Me") are made as one scene for all bodies in `art/grabs/` (not committed). `lock.py` and `twin.py` hold the keys, `pairlib.py` the tools: planted feet, hands fixed to the other body, checks for bodies inside each other. All fighters share the skeleton, so one victim clip fits everyone.
  - `sh pv.sh lock <picture.jpg> game 0 160 5` draws a sheet and prints the checks. `torsos.py` shows where the trunks come closest.
  - `sh bake.sh` writes the clips into `frost_anim` and `shadow_anim` and the walked lines into `games/duel/grab-paths.js`. Always bake both together, and again after `pack_frost.py` or `pack_shadow.py`, because those write the files without the grabs.
- The clips turn the bodies themselves. The last frame of each is the mirrored first frame of the next clip, so `rig.js` doesn't blend there.
- `fr31_throw_pair`, `fr32_thrown` and `sh31_throw_pair` are the short grabs from before. Keep them in the files: installed apps up to 0.20.0 download the same content pack and play them. The new app also uses them when its content pack is old or when an online host runs other rules (`gl` in the snapshot is the length of the host's grab).
- Pictures and films: `node scripts/duel-shots.mjs grab frost ember left --video 1`.

## Simple parts

- If the files of either fighter fail to load, both are drawn from simple parts.
- `scripts/blender/build_fighters.py` writes `games/duel/assets/models/fighters.json`: simple versions of both fighters, used only then.

## Football bodies and moves

- **One script makes the body.** `scripts/football-body.py` writes `games/football/assets/player.bin` (380 KB) with three levels of detail (13,000, 3,000 and 700 triangles). Shirt, shorts, socks, boots, legs and hair are our own formulas: rounded cones and ellipsoids melted together. Head, arms and hands start from the realistic male body of Blender Studio's Human Base Meshes (CC0, [asset-licences.md](asset-licences.md)), since 2026-12-23: moved onto our joints, the neck joined to ours, the fingers bent, the face kept finer than the rest. The base mesh stays outside the repository (`HUMAN_BASE` in the script). Jaw, face length and nose differ for every man (`players.js`), and eyes, brows, beard and lips are drawn on by our shader.
- **One draw call per level of detail.** Bones of all men are in one float texture. The shader paints kit, number, name, crest, face and creases from the place on the body at rest, so there are no picture files. If `player.bin` doesn't load, `players.js` builds a simple body out of tubes.
- **Moves are written, not recorded.** Recorded clips slide: the match decides speed and direction 60 times a second. `moves.js` plants each foot on its spot in the world until it leaves the ground, and a kick places the foot at the ball at the moment of the kick. Each move is a few numbers in time for hips, back, arms and feet; the other leg is the mirror.
- **Four things to check after a change:** foot stays on the ground, foot at the ball when it is kicked, body leans into turns, head looks at the ball.
- After changing the body or a kit: run the script in Blender (`blender -b --factory-startup -P scripts/football-body.py`), then `node scripts/football-pictures.mjs`.
