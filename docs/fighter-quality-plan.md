# Fighter quality plan: Ember first, then the others

Written 2026-12-22. Nothing here is built yet.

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

Prices were read on 2026-12-22 from the makers' own pages unless noted. Check them again before paying.

| Job | Tool | Price | Notes |
|---|---|---|---|
| Everything 3D, offline render | Blender 5.2 (installed) | Free | Stays the centre of the pipeline |
| First 3D block-in from our concept | Rodin (Hyper3D) | $30 a month | Quads and PBR on paid plans. A starting point for the sculpt, never the final mesh |
| Head and skin base | MetaHuman (Unreal 5.6 or later) | Free under $1M a year | Epic allows use in any engine since 5.6. Not to be used to train AI models. Not tested on this PC's RX 580 |
| Fine sculpt | ZBrush, or Blender sculpting | 14-day trial; price not found | Pores, folds, dents |
| Cloth | Marvelous Designer | $39 a month, 2-week trial | Real sewn folds instead of sculpted guesses |
| Textures | Adobe Substance 3D | €57.95 a month (Netherlands), 30-day trial | Cloth weave, worn metal, leather |
| Body motion | Move AI, filmed with phones | From $18 a month plus VAT (Move One, one phone) | Exports FBX and Blender files. Two fighters touching needs the multi-camera product; its price was not found |
| Cheap motion test | Rokoko Vision | Free for 30 seconds a month | FBX export |
| Weight, timing, polish | Cascadeur Indie | €19 a month | Commercial use under $100k a year. The free plan is not for commercial use and has no FBX |
| Ready-made paired moves | Packs on Fab | Per pack | Check the licence of each one for use outside Unreal |

AI 3D tools were compared mostly by blogs and by the makers themselves, so step 2 starts with our own test.

### Three ways to do it

| Way | What we use | What to expect |
|---|---|---|
| A. Free | Blender, MetaHuman, free trials | Clearly better than today, still below MK11 |
| **B. Tools (recommended start)** | A plus Rodin, Marvelous, Substance, Move One, Cascadeur: about $170 a month while a fighter is in work | Close-ups that hold up, motion with real weight |
| C. Artist | B plus a senior character artist for the sculpt and textures | The surest way to MK11 level. My rough estimate is $5,000 to $30,000 a fighter; ask for 3 to 5 quotes |

Start with B. If Ember does not pass gate 2 after two rounds, buy only the sculpt (C) and keep the rest of the workflow.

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
| **7. Fighting** | Strikes, strings, reactions, grabs, falls, getting up | Each hit reads without sound or effects; attacker and victim really touch |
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
3. **Test the sculpting route on the bust only.** The same head, hood, mask and shoulder from Rodin plus cleanup, from MetaHuman plus Blender, and by hand in Blender. The best one makes the whole body. This is the cheapest moment to find out whether we need an artist.
4. **Full sculpt and cloth**, then gate 2.
5. **Game model and textures**, split into head, body, legs and gear so each gets its own detail, then gate 3.
6. **Rig, face and cloth**, then gate 4. Old clips are played on the new body to catch problems early.
7. **Shaders and light**, tested on the phones the same day, then gate 5. WebGL stays the base. WebGPU is only an experiment: iOS 26 has it, but I could not confirm it inside an app's WebView, and the app supports iOS 16.
8. **Record movement.** You or a friend perform the basic moves in front of one phone. First only idle, walk, jab and one kick, all the way into the game. If that works, record the rest.
9. **Polish in Cascadeur**, then fit each clip to the hit frames in `sim.js`. The rules and timing of the game do not change because of a new clip.
10. **Paired moves:** grab and finisher, animated together as one scene so hands really hold and hits really land.
11. **Offline cinematics:** intro and victory first, because they do not depend on the opponent. Then test one finisher shot as video against the live version.
12. **Final check and release** as a new content pack, with the old Ember kept until the new one is approved.

## Then the others

- **Frost, then Shadow:** they get their own bodies and outfits instead of sharing Ember's. The rig, review shots, shader set, light and basic movement are reused, so most of the new work is stages 1 to 3 and the special moves.
- **Fourth fighter:** Kratos stays as he is, from your own files. For a store release I recommend an original fourth fighter with his own name and look, made with this workflow.
- **Arena:** after two fighters pass, so the light is judged against the new materials.

## Risks

| Risk | What we do |
|---|---|
| AI meshes look good far away and melt up close | Use them only as a base; the bust test in step 3 decides |
| Phones get hot and slow | Budget from stage 0; three detail levels; frame time checked at gates 3, 5 and 9 |
| Bigger downloads | Compressed textures; each fighter stays a separate pack |
| Phone mocap is noisy in the hands and at contact | Hands and contacts are finished by hand; paired moves are animated as one scene |
| Licences change | Save the licence text of every tool and pack on the day we use it |

## Sources

- MetaHuman in any engine: [CG Channel](https://www.cgchannel.com/2025/06/you-can-now-sell-metahumans-or-use-them-in-unity-or-godot/), [Epic, State of Unreal 2025](https://www.unrealengine.com/news/all-the-big-news-and-announcements-from-the-state-of-unreal-2025). Epic's licence page itself could not be opened; read it before release.
- Prices: [Cascadeur](https://cascadeur.com/plans), [Rodin](https://hyper3d.ai/pricing), [Substance 3D](https://www.adobe.com/products/substance3d/plans.html), [Marvelous Designer](https://www.marvelousdesigner.com/pricing), [Rokoko](https://www.rokoko.com/pricing), [Move One](https://docs.move.ai/knowledge/move-one-pricing), [ZBrush](https://www.maxon.net/en/zbrush)
- Move AI export formats: [Move AI docs](https://docs.move.ai/knowledge/which-file-formats-are-available-for-exporting)
- How NetherRealm works: [weighted props in motion capture](https://www.gamereactor.eu/mortal-kombat-11-preview/), [tiling detail materials, GDC 2020](https://www.gdconf.com/news/learn-painterly-tricks-used-model-mortal-kombat-11-gdc-2020)
- Artist rates used for the estimate: [Jobbers 2026 guide](https://www.jobbers.io/gaming-industry-freelancing-3d-artists-unity-developers-voice-actors-2026/)
- WebGPU support: [gpuweb status page](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
