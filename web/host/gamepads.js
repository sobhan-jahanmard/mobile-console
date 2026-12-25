// Bluetooth (or USB) gamepads connected to the host phone. Each one is a player of its own, like a guest's phone.
//
// The apps read them natively (Gamepads.java, Gamepads.swift), because a WebView does not pass them on reliably,
// and set window.__gamepads = [{id, uid, name, x, y, u, v, b}] with a 'gamepads' event on every change:
//   id   this connection · uid   the same again after a reconnect · x, y   left stick, down is positive · u, v   right stick
//   b    bit i is button i of the web's "standard" gamepad: 0-3 bottom, right, left, top · 4-7 L1 R1 L2 R2 ·
//        8 select, 9 start · 12-15 d-pad up, down, left, right
// In a desktop browser (npm run dev) the browser's own gamepads are used in the same form.
const START = 1 << 9, DPAD = { up: 12, down: 13, left: 14, right: 15 };
const MENU = { 0: 'ok', 1: 'back', 3: 'options', 9: 'ok', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const DEAD = 0.3;

// buttons: the BUTTONS of the game's pad (controllers/<game>/buttons.js). pad = the gamepad button, or a list
export function gameButtons(buttons, b) {
  let out = 0;
  buttons.forEach((x, i) => { if ([x.pad ?? []].flat().some(n => b & 1 << n)) out |= 1 << i; });
  return out;
}

export function direction({ x, y, b }) {
  const on = dir => b >> DPAD[dir] & 1;
  const px = on('right') - on('left'), py = on('down') - on('up');
  const len = Math.hypot(x, y);
  if (px || py) { const l = Math.hypot(px, py); return { x: px / l, y: py / l }; }
  return len < DEAD ? { x: 0, y: 0 } : { x: x / Math.max(1, len), y: y / Math.max(1, len) };
}

// The stick as a menu key: one step per push, and it has to come back before the next one
function stickKey({ x, y }, was) {
  const far = Math.max(Math.abs(x), Math.abs(y));
  if (far < (was ? 0.35 : 0.6)) return '';
  if (was) return was;
  return Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down';
}

/**
 * join(pad) -> player or null when the room is full · leave(player) · navigate(player, key)
 * input(player, {x, y, b}) with b = the pad's own buttons · playing() = a match is running
 */
export function createGamepads({ join, leave, navigate, input, playing }) {
  const known = new Map();                          // id -> {pad, player, b, held, stick, sent}
  function send(r) {
    const d = direction(r.pad), q = v => Math.round(v * 100) / 100;
    const value = { x: q(d.x), y: q(d.y), b: r.b & ~r.held, u: r.pad.u || 0, v: r.pad.v || 0 }, key = `${value.x},${value.y},${value.b},${value.u},${value.v}`;
    if (key === r.sent) return;
    r.sent = key;
    input(r.player, value);
  }
  function change(r, pad) {
    const fresh = pad.b & ~r.b;
    r.pad = pad; r.b = pad.b; r.held &= pad.b;
    if (!r.player) {
      // The room was full: a button asks again
      if (fresh) { r.player = join(pad); r.held = r.b; }
      return;
    }
    const stick = stickKey(pad, r.stick), moved = stick && stick !== r.stick;
    r.stick = stick;
    if (playing()) {
      if (fresh & START) navigate(r.player, 'pause'); else send(r);
      return;
    }
    if (moved) navigate(r.player, stick);
    for (const i in MENU) if (fresh & 1 << i) navigate(r.player, MENU[i]);
  }
  return {
    update(list) {
      for (const [id, r] of known) if (!list.some(p => p.id === id)) { known.delete(id); if (r.player) leave(r.player); }
      for (const pad of list) {
        const r = known.get(pad.id);
        if (r) change(r, pad);
        else known.set(pad.id, { pad, player: join(pad), b: pad.b, held: pad.b, stick: stickKey(pad, ''), sent: '' });
      }
    },
    // Another screen: what is still held down belongs to the last one, until it is released. The stick counts at once.
    screenChanged() {
      for (const r of known.values()) {
        r.held = r.b; r.sent = '';
        if (r.player && playing()) send(r);
      }
    },
    /** Who holds the right stick, L1 or R1 to a side in a menu: [[player, -1 left | 1 right]] */
    turning() {
      const list = [];
      for (const { player, pad: { b, u } } of known.values()) {
        const way = (b >> 5 & 1) - (b >> 4 & 1) || (Math.abs(u || 0) > 0.5 ? Math.sign(u) : 0);
        if (player && way) list.push([player, way]);
      }
      return list;
    },
    idOf(player) { for (const [id, r] of known) if (r.player === player) return id; return null; },
  };
}

const native = () => window.AndroidBridge || window.webkit?.messageHandlers?.rumble;
// Calls fn(list) on every change, from the app or from the browser
export function watchGamepads(fn) {
  if (native()) {
    const tell = () => fn(window.__gamepads || []);
    window.addEventListener('gamepads', tell);
    tell();
    return;
  }
  let last = '[]';
  const read = () => {
    const list = [...navigator.getGamepads?.() || []].filter(g => g?.connected && g.mapping === 'standard').map(g => ({
      id: g.index, uid: g.id, name: g.id, x: +g.axes[0].toFixed(1), y: +g.axes[1].toFixed(1), u: +(g.axes[2] || 0).toFixed(1), v: +(g.axes[3] || 0).toFixed(1),
      b: g.buttons.reduce((b, x, i) => i < 16 && (x.pressed || x.value > 0.4) ? b | 1 << i : b, 0),
    }));
    const key = JSON.stringify(list);
    if (key !== last) { last = key; fn(list); }
  };
  setInterval(read, 8);
}

// A game whose pad recognises gestures (createGamepadInput in its buttons.js) gets them from a gamepad too: one recogniser
// for each player, with a clock of its own, because a hold is only time that passes.
export function createGestureInputs(play) {
  const all = new Map();
  const of = (player, create) => { if (!all.has(player)) all.set(player, create({ first: 1, onInput: value => play(player, value) })); return all.get(player); };
  return {
    read(player, value, create, t) { of(player, create).read(value, t); },
    hint(player, v, create) { const g = of(player, create).gestures; g.setMode(v.m); if (g.stop !== v.z) { g.stop = v.z; g.calm(); } },
    tick(t) { for (const one of all.values()) one.tick(t); },
    /** Another screen: nothing that is held goes on, and the match counts from the first gesture again */
    clear() { all.clear(); },
  };
}

// pattern: see haptic() in controllers/kit.js
export function rumble(id, pattern) {
  if (window.webkit?.messageHandlers?.rumble) window.webkit.messageHandlers.rumble.postMessage({ id, pattern });
  else if (window.AndroidBridge) window.AndroidBridge.rumble?.(id, JSON.stringify(pattern));
  else {
    const [start, length] = pattern[pattern.length - 1];
    navigator.getGamepads?.()[id]?.vibrationActuator?.playEffect?.('dual-rumble', { duration: start + length, strongMagnitude: 0.9, weakMagnitude: 0.7 }).catch(() => {});
  }
}
