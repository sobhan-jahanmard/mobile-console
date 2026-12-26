# Games

One folder per game. `index.json` lists the ids of the games in the menu; only these are active.

```text
games/
  index.json            {"games":["duel","football"]}
  duel/                 Clash of Elements
    manifest.json       name, players, colors, fighters and their menu pictures
    sim.js              rules and moves: 60 steps a second, no graphics, runs in tests
    view.js             Babylon.js scene, camera, HUD, effects
    rig.js              body shared by all fighters: skeleton, clips, outfits, frozen shell
    azar.js  fire.js    the fire fighter and all flames
    frost.js  ice.js    the ice fighter and all ice
    shadow.js  cape.js  the shadow fighter (his smoke is in fire.js) and his floating cape
    arena.js            the arenas: Fire Temple, Persepolis and Alamut Castle
    billboard.js        the banner with the ad behind the fighters: its model, and the picture or film on it (docs/architecture.md)
    holders.js          the two fighters who are not in the match and hold it
    audio.js            sound effects, announcer, music
    assets/
      audio/            mp3 files and CREDITS.md
      images/           full-body menu pictures
      models/           arena/ (the temple), persepolis/, alamut/, azar/, frost/, shadow/, fighters.json
  football/             eleven against eleven
    manifest.json       name, teams and pitch
    sim.js  ball.js     rules, players and computer; the ball's flight, curl and the goal frame
    view.js             scene, camera, score, quality levels
    body.js  moves.js   the players' shape and kits; their poses
    teams.js            kits, numbers, skin and hair
    stadium.js          pitch, goals, boards, stands
    audio.js            every sound is made in code
    assets/images/      menu pictures, made by scripts/football-pictures.mjs
```

## Adding a game

1. Create `games/<id>/` with `manifest.json`, `sim.js`, `view.js` and `assets/`.
2. Create `controllers/<id>/` ([guide](../controllers/README.md)).
3. Add the id to `games/index.json`.
4. Optional in the manifest: `"guidePages"` (adds "How to play" to its menu), `"multiplayer"` (one Multiplayer with local, friends and random instead of Online and Local), `"cover"` (fighters who stand for the game on the first page and in its menu; the first two that exist). Menu pictures are `assets/images/<character id>.webp`, `<id>2.webp` (second outfit), `<id>-face.webp` and `<arena id>.webp`.
5. Load files by their full address, such as `/games/<id>/assets/audio/hit.mp3`.

The host (`web/host/host.js`) loads `sim.js` and `view.js` by the game's id. On a screen connected with a cable, `web/tv/wired.js` loads `view.js` instead and gets each `snapshot()` and the events as JSON, so keep them plain data. `createView(canvas, {width, height, phones})` gets `phones: true` when the game is shown on the phones under the pad instead of on a TV. An optional `setLayout({width, height, phones})` on the view switches between the two; without it the host loads the view again. The menu, the TV guide and the two seats are still made for a two-player game ([architecture](../docs/architecture.md)).

How the duel models are made: [docs/art.md](../docs/art.md).

## Football

- Eleven against eleven, two halves of three minutes, with offside, fouls, cards, penalties and every restart. The controls: [docs/football-controls.md](../docs/football-controls.md). The plan and the list of files: [docs/football-plan.md](../docs/football-plan.md).
- `sim.js` is the match and its laws, `actions.js` what a player can do, `brain.js` who runs where (team mates, keepers, computer team), `tune.js` every timing and speed, `teams.js` the squad, `ball.js` the flight. It is deterministic: same seed and same input, same match.
- Input is a stick, a second stick and gestures (`controllers/football/gestures.js`), checked in `web/host/inputs.js`. A pad that disappears lets go of everything.
- A snapshot is plain JSON of about 1.1 KB. A row in `a` is one player: x, z, facing, move (± for the side), time in the move (kicks count from the moment of the kick), speed, direction. Row = team × 11 + number in the team list.
- The view only reads snapshots: `squads.js` gives each row to `moves.js`, which poses the bones of `rig.js`; `players.js` draws them. The referee and his assistants, the line-up before the match and the replay exist only in the view.
- One team for now. Another one: a line in `KITS`, `STYLE` and `PLAYERS` (`teams.js`), one in `manifest.json`, then `node scripts/football-pictures.mjs`.
- After changing the game's numbers: `node scripts/football-matches.mjs` plays 40 computer matches and shows the balance. After changing how much is drawn: `node scripts/football-phones.mjs` measures a real phone while it streams.
- One outside asset: head, arms and hands start from a CC0 base mesh ([docs/asset-licences.md](../docs/asset-licences.md)). Clothes, hair, moves, sounds and pictures are made by our own scripts and code ([docs/art.md](../docs/art.md)).

## Duel moves

- Each fighter in `CHARS` (`sim.js`) has its own table: `normals` (rows 5, 2, 4, 6 = no direction, down, back, forward; button bits 1 2 3 4), `air`, `wake` (↑ + button while getting up), `routes` (strings) and `specials` (`sp(motion, button, move, air)`). Motions are `BF` (← →), `DF` (↓ →), `DB` (↓ ←) and `DU` (↓ ↑, no button). When two motions match, the one that started last wins. A steep diagonal also counts as the ↓ when the stick goes on into a clean ← or →, and the motion counts as it was when the button went down.
- A string goes on only when the hit before it landed. A blocked or landed hit can be cancelled into a special. A step pressed with two buttons (`k: BP|BK`) is a chord; the sim waits up to 3 frames for the second button.
- Every move needs a clip in the fighter's `ATK` table (`azar.js`, `frost.js`, `shadow.js`); `tests/duel.test.mjs` checks this. Any fighter can play any fighter's clip.
- The move list players see is `controllers/duel/moves.js`: the TV guide shows one fighter per page and the pad shows the player's own fighter while paused. Change it with the tables.
- Getting up takes `GETUP` frames (30) for everyone, so no fighter is weaker on the ground; only the look differs (`getUp()` in `rig.js`, effects in `elements.js`).
- Practice (`createSim({ practice: true })`, the third hub item): the computer stands still, there is no timer, health never goes below 1 and fills up again 45 frames after a combo, and the meter is always full. The match ends only from the pause menu.
