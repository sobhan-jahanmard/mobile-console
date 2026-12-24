// Keep the live stick and held buttons, plus each press the simulation has yet to see.
// Deleting a player's entry on pause or disconnect also drops any unplayed taps.
//
// `path` is where the stick has been since the last step: Wi-Fi often delivers ↓ and ← together, and a motion needs both.
//
// A game may send more than x, y and b: a second stick (u, v) and gestures the pad already recognised (g, football's are in
// controllers/football/gestures.js). A gesture is [number, button, kind, mode, count, value]. The pad repeats the latest ones
// in every message; a number is played once, and all that arrived before a step are played in that step.
const KEYS = 'ptscrk', KINDS = ['d', 't', 'h', 'e', 'x', 'u', 'n', 'l', 'r', 'ul', 'ur', 'nl', 'nr', 'f', 'o', 'q', 'w'];
const unit = v => Math.max(-1, Math.min(1, Number.isFinite(+v) ? +v : 0));
const whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
const real = g => Array.isArray(g) && g.length === 6 && whole(g[0], 1e12) && typeof g[1] === 'string' && g[1].length === 1 && KEYS.includes(g[1])
  && KINDS.includes(g[2]) && (g[3] === 'a' || g[3] === 'd') && whole(g[4], 3) && whole(g[5], 60000);

/** What a pad sent, checked. A message without gestures is what it always was: x, y and eight buttons */
export function cleanInput(m) {
  const b = (+m.b || 0) & 0xff;
  if (!Array.isArray(m.g)) return { x: +m.x || 0, y: +m.y || 0, b };
  return { x: unit(m.x), y: unit(m.y), b, u: unit(m.u), v: unit(m.v), g: m.g.slice(-32).filter(real).slice(-8) };
}

export function queueInput(inputs, id, { x, y, b, u, v, g }) {
  const previous = inputs[id];
  if (g) {
    let seen = previous?.seen ?? 0;
    const fresh = previous?.fresh ?? [], before = fresh.length;
    for (const one of g) if (one[0] > seen) { seen = one[0]; if (fresh.length < 32) fresh.push(one); }
    inputs[id] = { x, y, b, u, v, seen, fresh };
    return fresh.slice(before).some(one => one[2] === 'd');
  }
  const pressed = b & ~previous?.b;
  const pending = previous?.pending ?? [];
  // The last place of the stick was not played yet: keep it on the way to this one
  const path = previous?.path ?? [];
  if (previous?.unseen && (previous.x !== x || previous.y !== y)) {
    if (path.length >= 8) path.shift();
    path.push({ x: previous.x, y: previous.y });
  }
  const live = inputs[id] = { x, y, b, pending, path, unseen: true };
  if (!pressed) return false;

  // Two fingers building a chord in one tick (e.g. 1+3) count together. A release
  // and re-press, even of the same button, always starts a separate sample.
  const last = pending[pending.length - 1];
  if (last && (last.b & b) === last.b && !(last.b & pressed)) {
    last.b = b;
    last.pressed |= pressed;
  } else {
    if (pending.length >= 8) pending.shift(); // bound a stalled or flooding connection
    pending.push({ x, y, b, pressed, ...(path.length && { path }) });
    live.path = []; live.unseen = false;            // this step brings the stick here
  }
  return true;
}

export function nextInputs(inputs) {
  const frame = Object.create(null);
  for (const id in inputs) {
    const live = inputs[id];
    if (live.fresh) { frame[id] = { x: live.x, y: live.y, b: live.b, u: live.u, v: live.v, g: live.fresh.splice(0) }; continue; }
    const press = live.pending.shift();
    if (press) { frame[id] = press; continue; }
    frame[id] = { x: live.x, y: live.y, b: live.b, ...(live.path.length && { path: live.path }) };
    live.path = []; live.unseen = false;
  }
  return frame;
}
