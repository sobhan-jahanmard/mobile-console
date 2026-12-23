# Outside assets and tools

One line here **before** an outside asset enters the game: name, link, licence, date, use outside Unreal, credit. Nothing marked UE-Only, no Unreal template animations, no Paragon, no Game Animation Sample. Original Unreal, MetaHuman and Fab files stay out of this public repository; only our own finished, converted model goes in.

| Name | Where from | Licence | Approved | Use outside Unreal | Credit |
|---|---|---|---|---|---|
| MetaHuman (Creator in Unreal 5.8) | https://www.metahuman.com/ | MetaHuman licence | Approved by the owner, 2026-12-22 | Approved by the owner for this game | None noted yet |
| MetaHuman Body Tracker, the markerless capture plugin 1.0.0 | Fab, installed in Unreal 5.8 | Fab licence | Approved by the owner, 2026-12-22 | Approved by the owner: the captured motion | The plugin ships attribution notices (ACCAD Open Motion Project). Read them before its first clip ships |
| Human Base Meshes 1.4.1, the realistic male body, head and hands | https://download.blender.org/demo/asset-bundles/human-base-meshes/ (Blender Studio) | CC0, written on every asset in the file | Approved by the owner, 2026-12-23 | Yes, CC0 | Not required. Dan Ulrich, Blender Studio |

**In the game:** the body of Ember Dancer (`games/duel/assets/dancer/dancer.glb`) started as a MetaHuman body. It is our own converted model: joined to the game's skeleton, reduced, with our own skin colours, clothes, rings and baked textures. The body of Kaveh (`games/duel/assets/kaveh/kaveh.glb`) started the same way; his hair, beard, pelt, clothes, weapons, banner, textures and moves are ours, modelled after the owner's concept sheet. The body of Zahhak (`games/duel/assets/zahhak/zahhak.glb`) started the same way too; his face, muscles, hair, armour, serpents, textures, light and moves are ours, modelled after the owner's concept sheets. The bodies under the armour of Ember, Frost and Shadow (`games/duel/assets/models/`) started the same way since 2026-12-22; everything they wear, their masks, helmets, textures and moves are ours. No original MetaHuman or Unreal file is in the repository. The capture plugin is not used in the game yet.
