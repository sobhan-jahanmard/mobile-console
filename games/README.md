# Games

One folder per game. `index.json` lists the ids of the games in the menu; only these are active.

```text
games/
  index.json            {"games":["duel"]}
  duel/                 Clash of Elements
    manifest.json       name, players, colors, fighters and their menu pictures
    sim.js              rules and moves: 60 steps a second, no graphics, runs in tests
    view.js             Babylon.js scene, camera, HUD, effects
    rig.js              body shared by all fighters: skeleton, clips, outfits, frozen shell
    azar.js  fire.js    the fire fighter and all flames
    frost.js  ice.js    the ice fighter and all ice
    shadow.js  cape.js  the shadow fighter (his smoke is in fire.js) and his floating cape
    arena.js            the temple courtyard
    audio.js            sound effects, announcer, music
    assets/
      audio/            mp3 files and CREDITS.md
      images/           full-body menu pictures
      models/           arena/, azar/, frost/, shadow/, fighters.json
```

## Adding a game

1. Create `games/<id>/` with `manifest.json`, `sim.js`, `view.js` and `assets/`.
2. Create `controllers/<id>/` ([guide](../controllers/README.md)).
3. Add the id to `games/index.json`.
4. Load files by their full address, such as `/games/<id>/assets/audio/hit.mp3`.

The host (`web/host/host.js`) loads `sim.js` and `view.js` by the game's id. On a screen connected with a cable, `web/tv/wired.js` loads `view.js` instead and gets each `snapshot()` and the events as JSON, so keep them plain data. `createView(canvas, {width, height, phones})` gets `phones: true` when the game is shown on the phones under the pad instead of on a TV. An optional `setLayout({width, height, phones})` on the view switches between the two; without it the host loads the view again. The menu, the TV guide and the two seats are still made for a two-player game ([architecture](../docs/architecture.md)).

How the duel models are made: [docs/art.md](../docs/art.md).
