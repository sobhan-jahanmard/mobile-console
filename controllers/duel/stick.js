// The floating stick's numbers, without the page (pad.js draws it; tests/duel.test.mjs plays with it).
// The centre comes along behind the thumb. A thumb that went far down used to need a long way to the side before that counted
// as a direction, so ↓ ← 1 only worked for players who lifted the thumb in between.
// All distances are CSS pixels; k is the pad's own zoom (window.__uiScale).
export const RADIUS = 30;       // the whole way of the thumb, from the centre to full
export const KNOB = 45;         // how far the drawn knob goes for that: the picture is large, the way of the thumb stays short, so motions stay quick
export const DEAD = 7;          // a trembling thumb must not walk the fighter
export const LEASH = 36;        // further than this from the thumb, the centre follows. A little over RADIUS: a held direction stays calm

export function createStick() {
  let ox = 0, oy = 0;
  return {
    get x() { return ox; },
    get y() { return oy; },
    down(x, y) { ox = x; oy = y; },
    /** The thumb is at x, y → the stick from -1 to 1. Moves the centre when the thumb pulls on it */
    move(x, y, k = 1) {
      const dx = (x - ox) * k, dy = (y - oy) * k, len = Math.hypot(dx, dy);
      if (len > LEASH) {
        const over = (1 - LEASH / len) / k;
        ox += dx * over; oy += dy * over;
      }
      if (len < DEAD) return { x: 0, y: 0 };
      const full = Math.max(len, RADIUS);
      return { x: dx / full, y: dy / full };
    },
  };
}
