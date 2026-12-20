// Keep the live stick and held buttons, plus each press the simulation has yet to see.
// Deleting a player's entry on pause or disconnect also drops any unplayed taps.
export function queueInput(inputs, id, { x, y, b }) {
  const previous = inputs[id];
  const pressed = b & ~previous?.b;
  const pending = previous?.pending ?? [];
  inputs[id] = { x, y, b, pending };
  if (!pressed) return false;

  // Two fingers building a chord in one tick (e.g. 1+3) count together. A release
  // and re-press, even of the same button, always starts a separate sample.
  const last = pending[pending.length - 1];
  if (last && (last.b & b) === last.b && !(last.b & pressed)) {
    last.b = b;
    last.pressed |= pressed;
  } else {
    if (pending.length >= 8) pending.shift(); // bound a stalled or flooding connection
    pending.push({ x, y, b, pressed });
  }
  return true;
}

export function nextInputs(inputs) {
  const frame = Object.create(null);
  for (const id in inputs) {
    const live = inputs[id];
    frame[id] = live.pending.shift() ?? live;
  }
  return frame;
}
