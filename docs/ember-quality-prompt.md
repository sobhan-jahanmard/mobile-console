# Prompt for the new session

Everything below the line is the job for a new Claude Code session in `C:\Projects\consolak`.

---

You are raising the quality of the fighters in **Kombat** (`games/duel`, Babylon.js in a phone WebView). Start with one fighter, **Ember** (آتشبان, internal name `azar`), and give **Frost** and **Shadow** new grabs. This is an implementation job: build it, test it, commit it. Stop only at the gates marked **ASK ME**.

## 1. Read first

1. `CLAUDE.md`: the project rules. They win over this prompt. The real folder is `C:\Projects\consolak`; where the file says `D:\projects\consolak`, use the C: path.
2. `docs/fighter-quality-plan.md`: the plan, the ten stages and their gates.
3. `docs/art.md`, `docs/architecture.md`, `docs/development.md`.
4. The code you will touch: `sim.js` (rules, 60 steps a second), `rig.js` (clips and blending), `view.js` (light, camera, effects), `scenes.js` and `cinema.js` (finishers), `azar.js`, `frost.js`, `shadow.js`, all in `games/duel/`.
5. The art sources: `art/azar/`, `art/frost/`, `art/shadow/`. They are **not in git**. Copy a file before you change it, and never overwrite the only copy.

## 2. What I want

- Quality as close as possible to Mortal Kombat 11, Mortal Kombat 1 and God of War: skin, cloth, metal, light, weight, contact, camera.
- **No simple moves.** The grabs of Frost and Shadow are the worst case today: lift, turn, slam. Replace both with rich, multi-step grabs.
- You may redesign Ember completely, both body and movement.
- **The design stays ours.** Those games are the bar for quality only. No copied character, costume, mask, emblem, name, voice line, move or finisher, and no assets taken from them. Mortal Kombat's Scorpion, Sub-Zero and Noob Saibot are not the target design.
- **Free tools only.** Don't buy anything and don't start a trial that needs a card.

## 3. Tools

| Job | Tool | State on this PC |
|---|---|---|
| Sculpt, cloth, retopology, bake, rig, animation, offline render | Blender 5.2 | Installed; a Blender connection may be available |
| Head, skin, hands, face shapes | MetaHuman in Unreal 5.8 | Installed at `D:\Epic Games\UE_5.8` |
| Body motion from a phone video | MetaHuman Animator Markerless Motion Capture, free on Fab, experimental, Windows only | I installed it from Fab for Unreal 5.8 on 2026-12-22. Check that it is there and enable it in the project |
| Extra martial-arts motion | ACCAD Open Motion Project, CC BY 3.0, needs a credit | Free download |
| Tiling cloth, leather and metal textures | Made in Blender, or CC0 libraries | Check the licence of each file |

What is known about the PC:

- The graphics card is an AMD RX 580 with 8 GB. Unreal starts on it with DirectX 12 and SM6. Epic recommends an RX 6800 XT or better for MetaHuman, so **test it before you depend on it**: make one head, assemble it at a moderate texture size, export it, open it in Blender.
- `C:\Projects\NinjaFire` is another Unreal project of mine. You may read `Scripts/export_manny.py` as an example. Don't change that project.
- Make a new Unreal project for this job at `C:\Projects\KombatAssets`, outside the game repository.
- If MetaHuman or the capture plugin does not work here, say so, use Blender and hand animation instead, and go on.

### Licences

On 2026-12-22 I checked the licences of **MetaHuman** and the **markerless capture plugin** and told the previous session they are fine for this job. Don't ask me about those two again: use both, and run the capture and the clean-up yourself where you can.

That approval covers these two only. For everything else:

1. Write one line in `docs/asset-licences.md` before an outside asset enters the game: name, link, licence, date, whether use outside Unreal is allowed, what credit is needed. List MetaHuman and the plugin there as "approved by the owner, 2026-12-22".
2. **Never use anything marked UE-Only.** The game does not run in Unreal. Leave out the Unreal template animations, Paragon and the Game Animation Sample: their terms are not confirmed.
3. The GitHub repository is **public**, so every file we push can be downloaded on its own. Never commit original Unreal, MetaHuman or Fab files (`.uasset`, source meshes, source textures). Only our own finished, converted game model goes in. For any other Fab asset, **ASK ME** before committing even a converted copy.
4. Signing in, accepting terms and adding items on Fab are my steps. Tell me exactly what to click.

## 4. How the game works today

- Ember: 44,730 triangles, 3 meshes, 98 bones, 2K textures for the body and 1K for the sword, no face shapes, 99 clips stored at 30 frames a second in `azar_anim.json`. In the temple arena the main light casts no shadow on the fighters.
- Kratos already runs at 257,973 triangles, so a heavier Ember is possible. Measure the budget, don't guess it.
- Ember's grab is `GRAB` in `sim.js` (180 frames, 16 damage). Frost and Shadow **share** `SLAM` (66 frames, one hit, 10 damage).
- Their clips are `fr31_throw_pair` for Frost and `sh31_throw_pair` for Shadow, with **the same** victim clip `fr32_thrown`. Sources: `art/frost/moves_frost.py` and `art/shadow/moves_shadow.py`.
- `stepGrab` in `sim.js` can only do one hit for a fighter's own grab. `rig.js` has the grab lengths 90 and 66 written in by hand. The close grab camera in `view.js` exists only for Ember.
- Models and clips reach the phones as content packs, listed with checksums in `games/duel/packs.json` and made by `scripts/game-packs.mjs`.

## 5. The work

Do the phases in order. While you wait for my answer at a gate, continue with any work that does not depend on it.

### Phase 0: baseline and tool test

1. Write a script that takes the same review pictures every time: 8 angles, face, hands, weapon, feet, a finisher close-up, and a slow-motion strip of any clip. Save the pictures outside the repository.
2. Save today's Ember, and today's grabs of Frost and Shadow, as the "before" set.
3. Test the tools of section 3 and report what works on this PC:
   - MetaHuman: one head from Unreal into Blender.
   - Capture plugin: enable it in the new project and check that it loads. A real test needs a short video, so tell me how to film 10 seconds of idle, walk, one jab and one kick with a phone, and where to put the file. Don't wait for it; go on with phase 1.
4. Prepare Ember-sized test meshes of 80k, 120k and 160k triangles with 2K and 4K textures. **ASK ME** which phone to use first, iPhone or Android, then measure frame time and heat there. Write the budget into the plan.

### Phase 1: new grabs for Frost and Shadow

They use today's bodies and skeleton, so they do not wait for the new Ember.

**Code**

1. Replace the single hit with a list of beats for each grab: frame, damage, effect, sound, hit stop, shake. Give Frost and Shadow their own data and their own victim clip. Take every length from that data, also in `rig.js`.
2. Give each grab its own short camera, described as data like the shots in `scenes.js`. It must work in both directions and beside a wall, and return smoothly.
3. Keep the rules: total damage stays 10 for each, the clock stands still during a grab, both fighters share one timer, they end on opposite sides, and nobody leaves the arena.

**Animation:** animate attacker and victim together as one scene, 130 to 170 frames, at least four clear beats. Starting ideas; improve them, but keep them original:

- **Frost, "Winter Lock":** he catches the opponent's wrist and ice climbs the arm; he steps outside and pulls the frozen arm across to turn the opponent; a knee to the ribs folds them; he passes behind and freezes one foot to the floor; a turning elbow breaks the ice and throws them down on the other side.
- **Shadow, "Two of Me":** a palm to the chest pushes the opponent back into Shadow's own twin, who locks both arms from behind; Shadow strikes low, then high, as the twin twists the body the other way; the twin melts into smoke while Shadow sinks into the floor; he rises behind the falling opponent and drives them down with a knee.

**A grab is good enough when**

- hands really hold: no gap and no hand inside a body at any frame;
- every beat has wind-up, contact and a reaction that starts at the contact and travels through the body;
- weight moves through feet and hips, and the feet do not slide;
- height or direction changes at least twice, and no pose freezes by accident;
- the two grabs cannot be mistaken for each other as black silhouettes;
- it reads without sound or effects.

Update the tests that describe the old grabs: they fix the short length, the single hit and the pose at the end. Add tests for the beats, the total damage, both directions and the walls. Don't loosen a test just to make it pass.

**ASK ME** to approve both grabs from a video or picture strip.

### Phase 2: Ember's new design

Make three original directions and show them as pictures: front, side, back, face, weapon and black silhouette. **ASK ME** to choose. Then make one final sheet with both outfits.

### Phase 3: sculpt

1. Bust only first: head, mask, hood, one shoulder. Try MetaHuman plus Blender, and Blender alone. Compare them honestly.
2. **ASK ME** to approve the bust. If neither route is good enough, say so plainly and tell me what an artist would have to deliver.
3. Then the full body, cloth and armour. Check the grey model from 8 angles.

### Phase 4: game model, rig and look

1. Clean mesh with three detail levels inside the measured budget; separate texture sets for head, body, legs and gear; tiling detail for weave, leather and metal.
2. Keep the 98 bones and their names so that all clips keep working. Add helper bones, face shapes and moving cloth. Test 20 hard poses.
3. Skin, cloth and metal shading, and a light that casts shadows on the fighters. WebGL stays the base. Keep Low, Medium and High working.
4. **ASK ME** to approve the look on the phone.

### Phase 5: movement and fighting

1. Prove the route with four clips all the way into the game: idle, walk, jab, one kick. Use my test video from phase 0 if it is good enough. Otherwise tell me what to film again: camera place, light, clothes, frame rate, and each move. The plugin was only shown with one person, so film the two sides of a paired move separately and join them by hand.
2. Then the rest: movement first, strikes second, reactions third. A quick jab stays quick: richness comes from hips, shoulders, follow-through and recovery, not from extra frames.
3. Hit frames and control speed in `sim.js` stay as they are. Fit the clip to the rule, not the rule to the clip.
4. Remake Ember's own grab to the standard of phase 1.
5. **ASK ME** to approve movement, then fighting.

### Phase 6: intro, victory, finisher and final check

1. Make the intro and victory first. Try one finisher shot rendered offline in Blender against the live version, and keep the better one.
2. Play full matches with every pair of fighters, on both phones and on the TV.
3. **ASK ME** for the final approval. Only then remove the old Ember, and update the plan with what we learned for the next fighter.

## 6. Checks for every change

- `npm test`, `npm run test:console`, `npm run test:content` and `npm run test:online` pass.
- Run random fights with every pair of fighters: no stuck state, no invalid number, nobody outside the arena.
- After a change in grabs or damage, run `scripts/duel-balance.mjs` and compare with before.
- Online play: find out what happens when two phones have different versions of the rules or clips, and handle it.
- Compare frame time before and after on High and Low.
- **Look at the pictures yourself** before you show me anything. Score silhouette, anatomy, materials, light, weight, transitions, contact and readability from 1 to 5. Below 4 goes back to work. List the faults you still see.

## 7. How to work

- Work on `mobile-host` in the main folder. Commit each finished part by file name when its tests pass. **Don't push, build, install or change the version** until I ask for a build.
- Every change must work on both iOS and Android.
- Other sessions may be working in the same folder. Never undo or commit changes you did not make.
- Keep temporary files outside the project. Before a download, tell me the file, source and size, and wait for my yes.
- Tell me the truth about quality. If something is below the bar, say so and show it. Never call something tested on a phone when it was not.
- Write to me in Finglish, in short bullet points. At a gate, show the pictures and ask one clear question.

Begin with section 1, then phase 0.
