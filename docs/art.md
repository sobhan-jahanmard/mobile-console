# Duel art

Everything is built headless in Blender 5.2 (no GUI). The outputs are committed in `games/duel/assets/`; the sources are only needed to rebuild.

## Arena

- **Arena** (fire-temple courtyard): download the CC0 Poly Haven textures and models listed in `games/duel/assets/models/arena/CREDITS.md` into `<assets>/tex/<name>/{Diffuse,nor_gl,Rough}.jpg` and `<assets>/mod/<name>/*.gltf`, then run:
  - `blender -b --factory-startup -P scripts/blender/build_arena.py -- <assets> <out> preview 32` renders `preview.png` from the game camera.
  - `... -- <assets> <out> bake 128` bakes lightmaps (about 6 min on CPU) and writes `arena.glb`, `arena.json` and `lm_*.jpg`. Copy them to `games/duel/assets/models/arena/`. The tiled textures in `tex/` are the Poly Haven maps resized to 1024 (floor 2048).
  - At runtime `games/duel/arena.js` shows floor and walls as tiled texture × baked lightmap (UV2), and props and background fully baked and unlit. It adds a wet-floor mirror, fire particles, two point lights for the fighters and an env probe for PBR metal.

## Azar (fire fighter)

- **Azar** (the fire fighter `ember`, since 0.9.0): model, 98-bone skeleton, 99 moves and simulated fire made in `art/azar/` (not committed, only on the main PC). Steps: `build8.py` on `azar4_hoodie.blend` (model) → `build_anims8.py` (moves from `moves8.py`; the scene must run at 60 fps) → `build_phone8.py` + `pack_glb.py` (`phone/azar.glb` and both cloth textures) → `fire8.sh` (about 25 min, writes `fire/v8/`) + `fire_book8.py` (fire flipbooks); then `<blender>/5.2/python/bin/python art/azar/pack_game.py` writes `games/duel/assets/models/azar/`:
  - `azar.glb` (textures, no animation), `azar_red.jpg` (second outfit, same layout as the body texture), `azar_anim.bin` + `.json` (every move as int16 frames, 30 per second) and the fire flipbooks `fire_*.jpg` + `fire.json`.
  - `games/duel/azar.js` picks a clip for each `sim.js` state (`ATK` maps moves to clips), stretches it so the clip's hit frame falls on the move's active frames, drops the clip's root motion (the simulation moves the fighters) and blends between clips.
  - `games/duel/fire.js` draws all flames of the scene, one draw call per flipbook (torch, blade, ball, bowl, jet, pillar, burst), and drives two point lights and the embers.
  - `createView().ready` resolves after both fighters and every shader are warmed up; the host waits for it on the loading screen (20 s at most).
  - Strikes at point-blank range: both fighters are drawn slightly further back so hands and feet stop on the opponent instead of inside them (`shift` in `azar.js` and `view.js`). The simulation does not change.
  - After changing only poses in `mv_*.py`: run `audit8.py` on `azar8.blend` (lists legs twisted the wrong way and arms going through the sword on the back), then `rebake8.py` on `azar8_phone.blend` and `pack_game.py`. Run `build_anims8.py` too, so `azar8.blend` stays the same.
  - The grab is timed by `GRAB` in `sim.js`; both fighters follow the same frame counter.
  - Menu pictures (`games/duel/assets/images/`, full body, transparent): `portrait8.py` for Azar, `frost_portrait.js` for the ice fighter, both in `art/azar/`.
  - If the files fail to load, the fighter is drawn from simple parts (`fighters.json`), like the ice fighter.

## Ice fighter and simple parts

- `scripts/blender/build_fighters.py` writes `games/duel/assets/models/fighters.json`: the body parts of the ice fighter, and a simple fire fighter used only when Azar cannot load.
