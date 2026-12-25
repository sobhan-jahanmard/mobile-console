# Fighter quality plan: Ember first, then the others

Written 2026-12-22. The prompt that starts the work is in [ember-quality-prompt.md](ember-quality-prompt.md).

**2026-12-25:** Ember Dancer (`dancer`), made in this plan, was taken out of the game because the owner no longer wants him. The notes below are history.

**Status 2026-12-22, evening:**

- Grabs of Frost and Shadow: approved by the owner.
- Phone test: dropped by the owner, everything is tested on the PC. Nothing here has been measured on a phone.
- Design: the owner chose **C, the fire dancer**, as a new fifth fighter named **Ember Dancer** (`dancer`). Ember himself stays as he was.
- Ember Dancer is in the game: about 96,000 triangles with the rings, two 2K texture sets, two outfits, moving cloth and braid, his own strings, seven specials, grab (Round about) and finisher (Last dance). Look: `games/duel/dancer.js` and `ribbon.js`. Rules: `CHARS.dancer` in `sim.js`.
- Frame time on this PC (High, median): 5.8 to 6.6 ms, the same as Kratos.
- Against bots he wins 24% against Ember, 76% against Frost and 64% against Shadow. Ember was already the strongest of the old three.
- The owner tested the build on an iPhone 17 Pro Max and asked for the same treatment for the others, with completely new moves.

**Status 2026-12-22, night:**

- **Moves:** every blow, step, guard, special, entrance and victory of Ember, Frost, Shadow and Ember Dancer is new and his own (222 clips). Timing, damage and balance did not change.
- **Bodies:** Ember, Frost and Shadow each have their own new body and outfits, about 60,000 triangles each with two 2K texture sets, and cloth from the belt that swings (`drape.js`). How they are made: [art.md](art.md#bodies-and-moves-since-2026-12-22).
- **Grabs:** Frost leans to the side now, so both bodies can be told apart, and Shadow's fist stops at the belly.
- Still open: hit reactions, falls, grabs and finishers use the older shared clips. No fighter has face shapes, and there is one detail level per model. The frame rate on a phone has not been measured since these bodies went in.

**Goal:** bring one fighter, Ember (آتشبان), as close as we can to the quality of Mortal Kombat 11, Mortal Kombat 1 and God of War, and turn that work into a workflow every other fighter goes through.

**Design rule:** those games set the bar for *quality*: skin, cloth, metal, light, weight, camera. The design stays our own. Ember gets a full redesign with his own silhouette, mask, emblem, weapon, moves and finisher, and does not become a copy of another studio's fighter. This also keeps the app safe in the stores.

## Where Ember is today

| Part | Today | What it costs us |
|---|---|---|
| Mesh | 44,730 triangles | Hood, hands and armour look soft and rounded up close |
| Textures | One 2K set for the whole body, 1K for the sword | Blurry cloth and metal in finisher shots; no weave, pores or scratches |
| Face | No face shapes at all | Eyes and brows never move, not even when he is hit |
| Cloth | Moved by bones | Belt cloth and hood look stiff |
| Light | The main light casts no shadow on the fighters in the temple | Fighters look pasted on, folds look flat |
| Moves | 99 clips, all made by scripts | Correct timing, but little weight, overlap or follow-through |
| Engine | Babylon.js 8.56.2 on WebGL, inside a phone WebView | A real ceiling, see below |

Kratos already runs at 257,973 triangles, so a much heavier Ember is possible. How heavy is measured in step 0, not guessed.

## What is realistic

- **Live fighting on a phone:** a very large step up is possible. Fully matching MK11 on a console is not: the phone draws the game, records it as video and sends it to the TV at the same time.
- **Intro, victory and parts of the finisher:** these can be rendered offline in Blender, where one frame may take minutes instead of 16 ms. Here we can reach that level, and look better than a live-rendered game in single shots.
- **The hardest part is the sculpt.** Scripts do rigging, baking, packing, shaders and tests well. They do not replace a character artist's eye for anatomy and cloth folds. This is where money buys the most quality.

## Tools

Decided on 2026-12-22: **free tools only**. Unreal Engine 5.8 is already installed on this PC, so Epic's free tools are part of the plan.

| Job | Tool | Notes |
|---|---|---|
| Sculpt, cloth, bake, rig, polish, offline render | Blender 5.2 (installed) | The centre of the pipeline |
| Head, skin, hands, face shapes | MetaHuman, inside Unreal 5.8 (installed) | Reported as free under $1M a year and allowed in any engine since 5.6. This PC's RX 580 is below Epic's recommended card, so it is tested first |
| Body motion from one phone video | MetaHuman Animator Markerless Motion Capture | Free on Fab, Windows only, experimental. Installed from Fab on 2026-12-22. We found it shown with one person only, so grabs are filmed in two parts and joined by hand |
| Extra martial-arts motion | ACCAD Open Motion Project | CC BY 3.0: free, with a credit |
| Tiling textures | Made in Blender, or CC0 libraries | Checked file by file |

### Can we use Epic's assets?

| Asset | Answer |
|---|---|
| MetaHuman and the capture plugin | Yes. The owner checked their licences on 2026-12-22 and approved both for this job |
| Fab assets with the Standard License | Yes outside Unreal, says Fab's own summary, but not passed on as standalone files |
| Anything marked UE-Only | No. Our game does not run in Unreal |
| Unreal template animations, Paragon, Game Animation Sample | Not until their terms are confirmed. The Fab page of the Animation Sample names no licence |

- **Our GitHub repository is public**, and the phones download the fighters from it. A converted Fab asset there could count as passing it on. Either we keep such assets out, or the packs move to another host.
- The Fab page of the Animation Sample also says "Allows usage with AI: No", so Claude leaves it out.

### What free means for quality

Movement, light, shading and camera can get much better at no cost. The sculpt is the weak point: free tools and scripts will be clearly better than today, but probably still below MK11. If the bust test in step 3 is not good enough, the one thing worth paying for is an artist's sculpt.

## The workflow

One stage at a time. A stage is finished only when it passes its gate. A failed gate goes back to its own stage, not forward.

| Stage | Work | Gate: approved when |
|---|---|---|
| **0. Baseline** | Fixed review shots of today's Ember. Test meshes and textures of three sizes on your iPhone and Android phone | We have a measured budget: triangles, texture size, frame time |
| **1. Concept** | New design in 3 directions, then one final sheet: front, side, back, face, hands, weapon, both outfits | You pick one. He is recognisable as a black silhouette, and he is clearly ours |
| **2. Sculpt** | Block-in, anatomy, cloth, armour, fine detail | Grey model without textures looks right from 8 angles and in a face close-up |
| **3. Game model** | Clean mesh, three detail levels, bakes, textures with tiling detail for weave, leather, metal and skin | No visible seams or blur in the closest finisher shot; inside the budget of stage 0 |
| **4. Rig** | Same 98 bones so old moves keep working, plus helper bones for shoulders, elbows and knees, face shapes, cloth | 20 test poses without broken shoulders, wrists or cloth through the body |
| **5. Look in the game** | Skin, cloth and metal shaders, a shadow-casting light on fighters, light per camera shot | Game picture beside the Blender picture: same material read, stable frame time |
| **6. Basic movement** | Idle, walk, crouch, jump, dash, turn, block, land | Feet do not slide; every change between two moves is smooth; controls answer as fast as today |
| **7. Fighting** | Strikes, strings, reactions, grabs, falls, getting up | Each hit reads without sound or effects; attacker and victim really touch; every grab has at least four beats |
| **8. Cinematics** | Intro, victory, finisher | Holds up when paused on any frame |
| **9. Final check** | Full matches on both phones and the TV, all tests, download size | You approve it, and it becomes the standard for the next fighter |

### How every gate is checked

1. **Same shots every time:** 8 angles, face, hands, weapon, feet, one finisher shot, and a slow-motion clip for motion. Taken by script, so versions can be compared.
2. **Score from 1 to 5** for silhouette, anatomy, materials, light, weight, transitions, contact and readability from the sofa. Pass is 4 or more in every row that belongs to that stage.
3. **Side by side** with the previous version and with a private board of reference pictures. The board is only for judging quality; it never goes into the project or the app.
4. **Claude checks first** and lists the faults. **You give the final yes or no.**

## Step by step for Ember

1. **Measure.** Build the review-shot script. Try 80k, 120k and 160k triangles, and 2K against 4K textures, on both phones. Write the budget into this file.
2. **Design.** Three original directions, for example a temple guard burned by his own flame, a blacksmith with a cooling-metal arm, a desert fire-dancer with layered cloth. You choose or mix.
3. **Test the sculpting route on the bust only.** The same head, hood, mask and shoulder from MetaHuman plus Blender, and by hand in Blender. The best one makes the whole body. This is the cheapest moment to find out whether we need an artist.
4. **Full sculpt and cloth**, then gate 2.
5. **Game model and textures**, split into head, body, legs and gear so each gets its own detail, then gate 3.
6. **Rig, face and cloth**, then gate 4. Old clips are played on the new body to catch problems early.
7. **Shaders and light**, tested on the phones the same day, then gate 5. WebGL stays the base. WebGPU is only an experiment: iOS 26 has it, but I could not confirm it inside an app's WebView, and the app supports iOS 16.
8. **Record movement.** You or a friend perform the basic moves in front of one phone. First only idle, walk, jab and one kick, all the way into the game. If that works, record the rest.
9. **Polish in Blender**, then fit each clip to the hit frames in `sim.js`. The rules and timing of the game do not change because of a new clip.
10. **Paired moves:** grab and finisher, animated together as one scene so hands really hold and hits really land.
11. **Offline cinematics:** intro and victory first, because they do not depend on the opponent. Then test one finisher shot as video against the live version.
12. **Final check and release** as a new content pack, with the old Ember kept until the new one is approved.

## No simple moves: the grabs of Frost and Shadow

Status 2026-12-22: both are made and in the game ([art.md](art.md#grabs)); the owner still has to approve them.

Before, both shared one 66-frame rule with a single hit, and even the same victim animation: lift, turn, slam. They were replaced first, on the current bodies, because the skeleton stays the same.

- Each gets its own scene of 130 to 170 frames with at least four beats, its own victim animation and its own camera.
- **Frost, "Winter Lock":** ice climbs the caught arm, he turns the opponent by it, a knee folds them, one foot freezes to the floor, a turning elbow breaks the ice and throws them.
- **Shadow, "Two of Me":** his twin catches the opponent from behind, both strike in turn, the twin melts into smoke, Shadow rises from the floor and drives them down.
- Damage stays the same. The same standard then applies to every fighter's grab.
- Quick strikes stay quick. They get richer through hips, follow-through and recovery, not through extra frames.

## Then the others

- **Frost, then Shadow:** done on 2026-12-22, they have their own bodies and outfits instead of sharing Ember's. The rig, review shots, shader set, light and basic movement are reused, so most of the new work is stages 1 to 3 and the special moves.
- **Fourth fighter:** Kratos stays as he is, from your own files. For a store release I recommend an original fourth fighter with his own name and look, made with this workflow.
  - Status 2026-12-22: that original fighter exists, Kaveh the blacksmith (`kaveh`), made with this workflow. 92,607 triangles against 179,193 for Kratos, 4.4 ms a frame against 5.5 on this PC (two of the same fighter, High). On 2026-12-23 the owner decided: Kaveh takes his place. Kratos is out of the game; his files are in the git history up to `bac3191`.
- **Arena:** after two fighters pass, so the light is judged against the new materials.

## Risks

| Risk | What we do |
|---|---|
| Free tools do not reach the sculpt quality we want | The bust test in step 3 decides before the whole body is made |
| Phones get hot and slow | Budget from stage 0; three detail levels; frame time checked at gates 3, 5 and 9 |
| Bigger downloads | Compressed textures; each fighter stays a separate pack |
| Phone mocap is noisy in the hands and at contact | Hands and contacts are finished by hand; paired moves are animated as one scene |
| A free asset turns out to be UE-Only, or may not sit in a public repository | Every outside asset is listed in `docs/asset-licences.md` before it is used |

## Sources

- MetaHuman in any engine: [CG Channel](https://www.cgchannel.com/2025/06/you-can-now-sell-metahumans-or-use-them-in-unity-or-godot/), [Epic, State of Unreal 2025](https://www.unrealengine.com/news/all-the-big-news-and-announcements-from-the-state-of-unreal-2025). Claude could not open Epic's licence page itself; the owner checked it.
- Fab licence summary: [Fab](https://www.fab.com/eula). Only the summary was read, not the full legal text.
- Motion capture plugin: [Fab](https://www.fab.com/listings/4095b8e0-3eff-44f1-acb4-cb40b99228b9), [CG Channel](https://www.cgchannel.com/2026/06/get-the-free-metahuman-animator-markerless-mocap-plugin/), [how it is used](https://anim.works/unreal-engine-5-8-markerless-motion-capture/) (sponsored by Epic)
- MetaHuman hardware: [Epic](https://dev.epicgames.com/documentation/metahuman/metahuman-hardware-requirements-in-unreal-engine)
- Game Animation Sample: [Fab](https://www.fab.com/listings/880e319a-a59e-4ed2-b268-b32dac7fa016)
- Free martial-arts motion: [ACCAD, Ohio State University](https://accad.osu.edu/research/motion-lab/mocap-system-and-data)
- How NetherRealm works: [weighted props in motion capture](https://www.gamereactor.eu/mortal-kombat-11-preview/), [tiling detail materials, GDC 2020](https://www.gdconf.com/news/learn-painterly-tricks-used-model-mortal-kombat-11-gdc-2020)
- WebGPU support: [gpuweb status page](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
