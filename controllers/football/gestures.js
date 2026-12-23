// Football's gestures: taps, holds, swipes, the sprint switch and the skill stick. docs/football-controls.md, chapters 2 and 11.
// No page and no game code. Every call gets the time in milliseconds, so tests play it on their own clock. The phone pads use
// it, and the host uses it for Bluetooth gamepads.
//
// A gesture is [number, button, kind, mode, count, value]:
//   button  p pass · t through · s shoot · c cross · r sprint · k the R3 stick
//   kind    d touched · t tapped · h held long enough to be a hold · e a hold was let go · x cancelled
//           u swiped up · n swiped down · l r ul ur nl nr the other six (nothing uses them yet)
//           R3: f a flick · o a flick and then the opposite one · q half a circle · w a whole circle
//   mode    a with the ball, d without it: what it was when the finger landed
//   count   1, 2 or 3 taps in a row
//   value   buttons: ms the finger was down, 0 for less than a hold
//           R3: degrees on the screen, 0 right, 90 down; o: of the first flick; q and w: where it began, + 1000 turning left
export const SETTINGS = {
  multi: 180,                    // from release to the next touch, still the same row of taps
  hold: 250,
  button: 600,                   // R3 without the ball is also a button: holding means nothing there, so a slow press still counts
  swipe: 20, swipeMin: 16, swipeMax: 34, swipeAt: 390,        // CSS px on a pad this high
  flick: 220,                    // a swipe is this distance within this time; slower is a thumb that drifts
  dead: 0.15, push: 0.35, back: 0.25,
  sequence: 400, rest: 80, still: 15,                         // still: degrees a resting thumb may move
  half: 150, full: 300,
  calm: 400,                     // sprint ends when the move stick was in the middle this long
};
// The power of a held kick, 0 to 1. The pad's bar, the bar over the player and the ball itself all use this one curve.
export const FULL_POWER = 850;                                // ms
export const powerAt = ms => Math.min(1, Math.max(0, ms) / FULL_POWER) ** 0.9;

// The longest row of taps that means something. One more starts a new row.
const ROWS = { a: { p: 2, t: 2, s: 3, c: 2, r: 2, k: 2 }, d: { p: 2, t: 1, s: 2, c: 1, r: 2, k: 2 } };
const SWIPES = ['r', 'nr', 'n', 'nl', 'l', 'ul', 'u', 'ur'];
const deg = (x, y) => (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
const between = (a, b) => ((a - b) % 360 + 540) % 360 - 180;              // from b to a, -180 to 180
export const swipeDistance = (height, s = SETTINGS) => Math.max(s.swipeMin, Math.min(s.swipeMax, s.swipe * height / s.swipeAt));

export function createGestures({ settings = {}, emit, first = 1, mode: startMode = 'a' }) {
  const S = { ...SETTINGS, ...settings }, touches = new Map(), rows = new Map();
  let n = first, mode = startMode, swipe = S.swipe, sprint = false, walked = -Infinity, walking = false, last = -Infinity;
  const say = (key, kind, m, count = 1, value = 0) => emit([n++, key, kind, m, count, Math.round(value)]);

  // ---------- Buttons ----------
  function down(key, t) {
    advance(t);
    if (touches.has(key)) return;
    const row = rows.get(key);
    const count = row && row.mode === mode && t - row.at <= S.multi && row.count < ROWS[mode][key] ? row.count + 1 : 1;
    rows.delete(key);
    touches.set(key, { key, mode, count, at: t, held: false, dir: '', path: [[t, 0, 0]], x: 0, y: 0, was: sprint });
    if (key === 'r') sprint = true;
    say(key, 'd', mode, count);
  }
  function move(key, x, y, t) {
    advance(t);
    const f = touches.get(key);
    if (!f) return;
    // A thumb at rest sends nothing: until this moment it was where it was, so a swipe out of a hold counts from there
    if (t - f.path[f.path.length - 1][0] > 30) f.path.push([t - 1, f.x, f.y]);
    f.x = x; f.y = y;
    f.path.push([t, x, y]);
    while (f.path.length > 1 && t - f.path[0][0] > S.flick) f.path.shift();
    // The farthest point of the last moments: a swipe may stop for an instant before the finger leaves
    let far = null, d = swipe;
    for (const p of f.path) { const e = Math.hypot(x - p[1], y - p[2]); if (e >= d) { d = e; far = p; } }
    if (far) f.dir = SWIPES[Math.round(deg(x - far[1], y - far[2]) / 45) % 8];
    // Back where it began: changed his mind
    if (f.dir && Math.hypot(x, y) < swipe * 0.5) { f.dir = ''; f.path = [[t, x, y]]; }
  }
  function up(key, t) {
    advance(t);
    const f = touches.get(key);
    if (!f) return;
    touches.delete(key);
    const ms = t - f.at;
    if (key === 'r') {
      sprint = f.held ? false : f.count > 1 || !f.was;
      if (f.held) say(key, 'e', f.mode, f.count, ms);
      else { say(key, 't', f.mode, f.count); rows.set(key, { at: t, count: f.count, mode: f.mode }); }
      if (sprint) walked = walking ? walked : t;
      return;
    }
    if (f.dir) say(key, f.dir, f.mode, f.count, f.held ? ms : 0);
    else if (f.held) say(key, 'e', f.mode, f.count, ms);
    else { say(key, 't', f.mode, f.count); rows.set(key, { at: t, count: f.count, mode: f.mode }); }
  }
  function cancel(key) {
    const f = touches.get(key);
    if (!f) return;
    touches.delete(key);
    if (key === 'r') sprint = false;
    say(key, 'x', f.mode, f.count);
  }

  // ---------- The R3 stick ----------
  const k = { pushed: false, angle: 0, peak: 0, best: 0, start: 0, turn: 0, restAngle: 0, restAt: 0, sent: '', mode, blocked: false, before: null, half: false, full: false, x: 0, y: 0 };
  function flick(angle, t) {
    k.sent = 'f';
    if (k.mode === 'a') k.before = { angle, at: t };
    say('k', 'f', k.mode, 1, angle);
  }
  function push(a, r, t) {
    Object.assign(k, { pushed: true, angle: a, start: a, best: a, peak: r, turn: 0, restAngle: a, restAt: t, sent: '', half: false, full: false });
    const mid = touches.get('k');
    k.mode = mid ? mid.mode : mode;
    if (k.mode !== mode) { k.blocked = true; return; }
    const b = k.before;
    k.before = null;
    if (k.mode === 'a' && b && t - b.at <= S.sequence && Math.abs(between(a, b.angle)) >= 135) { k.sent = 'o'; say('k', 'o', 'a', 1, b.angle); }
  }
  function middle(t) {
    if (!k.pushed) return;
    k.pushed = false;
    if (!k.sent && !k.blocked) flick(k.best, t);
    k.blocked = false;
  }
  // The stick's place, -1 to 1, down is positive
  function stick(x, y, t) {
    advance(t);
    const r = Math.hypot(x, y), a = deg(x, y), mid = touches.get('k');
    k.x = x; k.y = y;
    // Without the ball a thumb that rolls a little is still pressing: up to where a direction starts
    if (r >= (mid?.mode === 'd' ? S.push : S.back) && mid && !mid.left) { mid.left = true; if (mid.held) say('k', 'e', mid.mode, mid.count, t - mid.at); }
    if (r < S.back) { middle(t); k.blocked = false; if (mid?.left) mid.mode = mode; return; }
    if (!k.pushed) { if (r >= S.push && !k.blocked) push(a, r, t); return; }
    const d = between(a, k.angle);
    // Fast through the middle, between two messages of the screen
    if (Math.abs(d) > 120) { middle(t); if (r >= S.push) push(a, r, t); return; }
    k.angle = a; k.turn += d;
    if (r > k.peak) { k.peak = r; k.best = a; }
    if (Math.abs(between(a, k.restAngle)) > S.still) { k.restAngle = a; k.restAt = t; }
    if (k.blocked || k.mode !== 'a' || k.sent === 'o') return;
    const value = Math.round(k.start) % 360 + (k.turn < 0 ? 1000 : 0);
    if (!k.half && Math.abs(k.turn) >= S.half) { k.half = true; k.sent = 'q'; k.before = null; say('k', 'q', 'a', 1, value); }
    if (!k.full && Math.abs(k.turn) >= S.full) { k.full = true; say('k', 'w', 'a', 1, value); }
  }
  // A thumb on the stick, or a gamepad's stick pressed in
  function press(t) {
    advance(t);
    if (touches.has('k')) return;
    const row = rows.get('k'), count = row && row.mode === mode && t - row.at <= S.multi && row.count < 2 ? row.count + 1 : 1;
    rows.delete('k');
    touches.set('k', { key: 'k', mode, count, at: t, held: false, left: false });
  }
  function release(t) {
    advance(t);
    middle(t);
    k.blocked = false;
    const f = touches.get('k');
    if (!f) return;
    touches.delete('k');
    if (f.left || f.mode === 'd' && t - f.at > S.button) return;
    if (f.held) say('k', 'e', f.mode, f.count, t - f.at);
    else { say('k', 't', f.mode, f.count); rows.set('k', { at: t, count: f.count, mode: f.mode }); }
  }

  // ---------- The move stick, only for the sprint switch ----------
  function walk(x, y, t) {
    advance(t);
    const on = Math.hypot(x, y) > S.dead;
    if (on || walking) walked = t;
    walking = on;
  }

  // Everything that happens by waiting. Call it often (every picture); the other calls do it too.
  function advance(t) {
    if (t < last) return;
    last = t;
    for (const f of touches.values()) {
      if (f.held || f.left || t - f.at < S.hold || f.key === 'k' && f.mode === 'd') continue;
      f.held = true;
      say(f.key, 'h', f.mode, f.count);
    }
    if (k.pushed && !k.sent && !k.blocked && t - k.restAt >= S.rest) flick(k.restAngle, k.restAt + S.rest);
    if (sprint && !walking && !touches.has('r') && t - walked >= S.calm) sprint = false;
  }

  return {
    down, move, up, cancel, stick, press, release, walk, tick: advance,
    /** a gamepad has no swipe: R1 or L1 with the button */
    swipe(key, dir) { const f = touches.get(key); if (f) f.dir = dir; },
    /** 'a' my team has the ball, 'd' it does not. What is pressed now keeps the mode it began in */
    setMode(m) {
      if (m === mode) return;
      mode = m;
      k.before = null;
      if (k.pushed) k.blocked = true;
    },
    setHeight(h) { swipe = swipeDistance(h, S); },
    /** The match stopped for a restart */
    calm() { if (!touches.has('r')) sprint = false; },
    /** Lost touch, hidden page, pause: nothing is played and nothing stays on */
    reset() {
      for (const key of [...touches.keys()]) cancel(key);
      rows.clear();
      sprint = false; walking = false;
      Object.assign(k, { pushed: false, blocked: false, before: null, sent: '' });
    },
    get sprint() { return sprint; },
    get mode() { return mode; },
    get next() { return n; },
    /** what a button is doing now, for the pad's own light: {ms, held, dir} */
    state(key, t) { const f = touches.get(key); return f ? { ms: t - f.at, held: f.held, dir: f.dir || '', mode: f.mode } : null; },
    holds: key => touches.has(key),
  };
}

// ---------- The message ----------
// b, the buttons that are down now: the bit order of BUTTONS in buttons.js
export const BITS = { p: 1, s: 2, t: 4, c: 8, r: 16, k: 32 };
const KEEP = 1000;               // a gesture is repeated in every message for this long: a lost message loses nothing

/** Recogniser + what is sent to the host. onInput({x, y, b, u, v, g}); g: the latest gestures, oldest first */
export function createInput({ onInput, onGesture, first, mode }) {
  let recent = [], list = [], now = 0, key = '';
  const live = { x: 0, y: 0, u: 0, v: 0 };
  const gestures = createGestures({ first, mode, emit(g) { recent.push([now, g]); list = recent.slice(-8).map(r => r[1]); onGesture?.(g); } });
  const q = v => Math.round(v * 100) / 100;
  function send() {
    let b = gestures.sprint ? BITS.r : 0;
    for (const id of ['p', 's', 't', 'c', 'k']) if (gestures.holds(id)) b |= BITS[id];
    const value = { x: q(live.x), y: q(live.y), b, u: q(live.u), v: q(live.v), g: list };
    const next = [value.x, value.y, b, value.u, value.v, gestures.next].join();
    if (next === key) return;
    key = next;
    onInput(value);
  }
  function act(t, fn) {
    now = t;
    const old = recent.length;
    recent = recent.filter(r => t - r[0] < KEEP);
    if (recent.length !== old) list = recent.slice(-8).map(r => r[1]);
    fn?.();
    send();
  }
  return {
    gestures, act, live,
    walk(x, y, t) { live.x = x; live.y = y; act(t, () => gestures.walk(x, y, t)); },
    stick(x, y, t) { live.u = x; live.v = y; act(t, () => gestures.stick(x, y, t)); },
    tick(t) { act(t, () => gestures.tick(t)); },
    reset(t) { Object.assign(live, { x: 0, y: 0, u: 0, v: 0 }); act(t, () => gestures.reset()); },
  };
}

// ---------- Bluetooth gamepads ----------
// The buttons of the web's "standard" gamepad: 0 bottom, 1 right, 2 left, 3 top, 4 L1, 5 R1, 7 R2, 11 the right stick
const PAD = { p: 0, c: 1, s: 2, t: 3, r: 7 };
/** One gamepad: raw values in, the same message as a phone's pad out */
export function createGamepadInput({ onInput, first, mode }) {
  const input = createInput({ onInput, first, mode }), { gestures } = input;
  let was = 0;
  return {
    read({ x, y, u = 0, v = 0, b }, t) {
      input.live.x = x; input.live.y = y; input.live.u = u; input.live.v = v;
      input.act(t, () => {
        for (const [key, i] of Object.entries(PAD)) {
          const on = b >> i & 1;
          if (on && !(was >> i & 1)) gestures.down(key, t);
          if (on && key !== 'r') { if (b >> 5 & 1) gestures.swipe(key, 'u'); else if (b >> 4 & 1) gestures.swipe(key, 'n'); }
          if (!on && was >> i & 1) gestures.up(key, t);
        }
        if (b >> 11 & 1 && !(was >> 11 & 1)) gestures.press(t);
        gestures.walk(x, y, t); gestures.stick(u, v, t);
        if (!(b >> 11 & 1) && was >> 11 & 1) gestures.release(t);
      });
      was = b;
    },
    tick: t => input.tick(t),
    reset(t) { was = 0; input.reset(t); },
    gestures,
  };
}
