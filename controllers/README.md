# Controllers

Each screen of the phone has its own controller. A controller owns its layout, buttons, styles and input code.

| Folder | Used for |
|---|---|
| `menu/` | Every menu screen, from the games to the results. A touch only selects; Enter (A) acts |
| `duel/` | Clash of Elements, while the match is running |
| `football/` | Football: two sticks and five buttons (`pad.js`), whose taps, holds and swipes become gestures (`gestures.js`); the words follow the match (`hint`) |
| `<game id>/` | Any other game. The folder name is the game's `id` in `games/` |

`index.js` is the shell that swaps them, `shell.css` is the shared background, and `kit.js` has small helpers (tap, vibration, icons). Nothing else is shared.

## Always landscape

The pad is landscape however the phone is held. When the screen is upright (not turned, or rotation is locked), `shell.css` turns the whole pad 90 degrees clockwise. So inside a controller:

- Sizes: use `--w1` and `--h1` (1% of the pad's width and height), `--edge`, `--safe-top` and `--safe-bottom`. Don't use `vw`, `vh`, `env()` or orientation media queries.
- Touch: use `point(event)` and `box(element)` from `kit.js` instead of `clientX`/`clientY` and `getBoundingClientRect()`.

## Without a TV

When there is no TV, the game is on the phones, behind the pad: `#console` has the class `phones` and `s.tv` is `false`. Put that look in a `phones.css` next to `style.css` and import it there. Give the pad a transparent background, draw buttons as outlines, and keep the middle and the HUD at the top free. Kombat does this.

A game with `"columns": true` in its manifest gets the match between two strips instead (football). `controllers/columns.js` says how wide the strips are and where the sticks and buttons stand, clear of the notch, the Dynamic Island and the round corners; `#console` and `#stage` then have the class `columns`, the host's canvas takes the shape of the middle, and a guest with another phone sees the whole picture with a dark edge. Someone who only watches gets no strips. The optional `stats(text)` of a controller shows the FPS and latency line.

## Vibration

`haptic(pattern, strong)` in `kit.js` plays a list of `[start ms, length ms, strength 0-1, sharpness 0-1]`. Each game keeps its patterns in its own folder (`duel/haptics.js`).

- Keep button ticks short and weaker than 0.75. Full strength and long vibration mean "you were hit" (`strong`), and button ticks never cut that short.
- Make patterns differ in length or number of taps, not only in strength, with at least 50 ms between taps. Cheap motors and browsers cannot change strength.
- Write lengths for iPhone. `forMotor` in `kit.js` makes button ticks longer on Android, where a motor needs about 28 ms to be felt.
- The apps play the full pattern (`Haptics.java`, `Haptics.swift`). A guest in an Android browser gets on/off only. A guest in Safari on iPhone gets nothing: Safari has no vibration for web pages.

## Adding a controller for a game

Create `controllers/<game id>/` with these files:

**`index.js`**

```js
export function mount(root, { host, navigate, input, rename, toggleStats }) {
  // Draw into root. Call input({ x, y, b }) when the stick or buttons change:
  // x and y from -1 to 1, b is a bitmask of pressed buttons (0 to 255) that the game's sim.js reads.
  // Call navigate('pause') to pause.
  return {
    feel(event) {},         // optional: this player was hit ({ kind: 'hit', power, heavy } or { kind: 'ko' })
    update(state, me) {},   // after each change of the room; me.side is null for spectators
    destroy() {},           // remove listeners on window and document
  };
}
// Optional: HTML shown on this player's phone while the game is paused. Escape names. A `.movePage` in it can be scrolled,
// and an item with `data-tap` reaches `touch()` in web/host/menu.js.
export function pauseHelp(state, me) { return ''; }
```

**`style.css`**: start every rule with `.c-<game id>`, because all loaded styles stay on the page.

**`buttons.js`** and **`haptics.js`**: the host reads them for Bluetooth gamepads. Export `BUTTONS`, in bit order, each with `pad`, the gamepad button that does the same (numbers in `web/host/gamepads.js`), and `hitPattern(event)`, the vibration when this player is hit.

`npm test` checks that every game in `games/index.json` has both files.
