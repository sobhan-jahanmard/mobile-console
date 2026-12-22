// How many steps of 1/60 s the match moves on this refresh of the screen.
// A plain "add the time, take whole steps" clock sits right on the edge at 60 Hz: with a millisecond or two of jitter
// one refresh gets no step (nothing new to draw) and the next one gets two. That showed 45 frames per second on a phone
// that could draw 60. Here a step is taken a quarter early, and at 60 or 120 Hz the clock is pulled to the middle.
export const STEP = 1 / 60;

export function createTicker() {
  let left = 0;                 // time not played yet, in steps
  return {
    /** dt: seconds since the last call → steps to take now */
    steps(dt) {
      const d = Math.min(0.25, Math.max(0, dt)) / STEP;
      left += d;
      const n = Math.max(0, Math.floor(left + 0.25));
      left -= n;
      if (n && (Math.abs(d - 1) < 0.3 || Math.abs(d - 0.5) < 0.15)) left *= 0.8;
      return n;
    },
    reset() { left = 0; },
  };
}
