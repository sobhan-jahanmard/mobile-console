# Controllers

Each screen of the phone has its own controller. A controller owns its layout, buttons, styles and input code.

| Folder | Used for |
|---|---|
| `menu/` | Every menu screen: catalog, guide, sides, characters, ready, paused, results |
| `duel/` | Clash of Elements, while the match is running |
| `<game id>/` | Any other game. The folder name is the game's `id` in `web/games/` |

`index.js` is the shell that swaps them, `shell.css` is the shared background, and `kit.js` has small helpers (tap, vibration, icons). Nothing else is shared.

## Always landscape

The pad is landscape however the phone is held. When the screen is upright (not turned, or rotation is locked), `shell.css` turns the whole pad 90 degrees clockwise. So inside a controller:

- Sizes: use `--w1` and `--h1` (1% of the pad's width and height), `--edge`, `--safe-top` and `--safe-bottom`. Don't use `vw`, `vh`, `env()` or orientation media queries.
- Touch: use `point(event)` and `box(element)` from `kit.js` instead of `clientX`/`clientY` and `getBoundingClientRect()`.

## Adding a controller for a game

Create `web/controllers/<game id>/` with two files:

**`index.js`**

```js
export function mount(root, { host, navigate, input, rename, toggleStats }) {
  // Draw into root. Call input({ x, y, b }) when the stick or buttons change:
  // x and y from -1 to 1, b is a bitmask of pressed buttons (0 to 255) that the game's sim.js reads.
  // Call navigate('pause') to pause.
  return {
    update(state, me) {},   // after each change of the room; me.side is null for spectators
    destroy() {},           // remove listeners on window and document
  };
}
// Optional: HTML shown on this player's phone while the game is paused. Escape names.
export function pauseHelp(state, me) { return ''; }
```

**`style.css`**: start every rule with `.c-<game id>`, because all loaded styles stay on the page.

`npm test` checks that every game in `web/games/index.json` has both files.
