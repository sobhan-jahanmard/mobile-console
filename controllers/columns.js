// Without a TV a game can be drawn between two strips instead of behind the pad ("columns": true in its manifest): the left
// strip holds pause and the move stick, the right one the second stick above the four buttons, and no thumb lies on the match.
// The strips are as narrow as the controls allow; the picture gets every other pixel. All numbers are CSS px of the pad, which
// is always landscape (shell.css turns it on an upright phone). The pad (football/pad.js) and the picture (index.js) both ask here.

/** Of the picture's height, what is seen: the last 2.9% are the frame numbers of the video (shared/rtc.js) */
export const SEEN = 1 / 1.03;
const KEYS = { x: 65, y: 68, unit: 0.884 };          // half of the cluster, and px per unit of its drawing
const STICK = 57.5, SKILL = 26.5, RISE = 103.5;      // radius of the two sticks, and how far the second one is above the cluster's middle
const OUT = 6, IN = 5, CLEAR = 5;                    // free px at the edge of the phone, beside the match, around a notch

// What sits in the middle of a short edge, from the safe inset there. An iPhone reports the same inset on both sides and does
// not say on which one the camera is, so both strips keep clear of it: turning the phone round changes nothing.
function camera(inset, other, h) {
  if (inset >= 55 && other) return { deep: inset - 11, half: 63 };             // Dynamic Island: a pill that floats 11 px from the edge
  if (inset >= 44 && other) return { deep: 33, half: h * 0.28 };               // notch
  return { deep: inset, half: inset ? h / 2 : 0 };                             // a hole somewhere along this edge
}
/** How far from the edge a round control's middle has to be */
function past(cam, h, y, r) {
  const dy = Math.max(0, Math.abs(y - h / 2) - cam.half), all = r + CLEAR;
  return cam.deep && dy < all ? cam.deep + Math.sqrt(all * all - dy * dy) : 0;
}

/** w, h: the whole pad, a, b: safe insets left and right, bottom: the lower one
    -> {left, right, w, h: strips and picture, walk, keys, skill: [x, y, px per unit]} */
export function columns(w, h, { a = 0, b = 0, bottom = 0 } = {}) {
  const k = h >= 600 ? 1.2 : 1, A = camera(a, b, h), B = camera(b, a, h);       // a tablet has room for bigger ones
  const y = h - Math.max(OUT, bottom > 21 ? bottom : 0, (h - 430) * 0.22) - KEYS.y * k, top = y - RISE * k;
  const x = Math.max(OUT + STICK * k, past(A, h, y, STICK * k)), left = Math.ceil(x + STICK * k + IN);
  const beside = B.deep && y - 57 * k < h / 2 + B.half ? B.deep + CLEAR : OUT;
  const z = Math.max(beside + KEYS.x * k, past(B, h, top, SKILL * k)), right = Math.ceil(z + KEYS.x * k + IN);
  return { left, right, w: w - left - right, h, walk: [x, y, STICK / 58 * k], keys: [w - z, y, KEYS.unit * k], skill: [w - z, top, KEYS.unit * k] };
}

/** The safe insets of the pad's own left and right side (shell.css) */
export function insets() {
  const s = getComputedStyle(document.documentElement), px = name => parseFloat(s.getPropertyValue(name)) || 0;
  return { a: px('--side-a'), b: px('--side-b'), bottom: px('--safe-bottom') };
}

/** Where a picture of this shape (width / seen height) goes inside the middle column: whole, never stretched */
export function fitPicture(c, shape) {
  const own = c.w / c.h;
  if (!shape || Math.abs(shape / own - 1) < 0.03) return { x: c.left, y: 0, w: c.w, h: c.h };     // made for this phone, rounded to 16 px
  const w = Math.min(c.w, c.h * shape), h = w / shape;
  return { x: c.left + (c.w - w) / 2, y: (c.h - h) / 2, w, h };
}

/** Canvas for that column: as many pixels as the resolution has, so the same work, in the column's shape */
export function canvasFor({ w, h }, box) {
  const shape = box.w / box.h * SEEN, even = n => Math.floor(n / 16) * 16, height = even(Math.sqrt(w * h / shape));
  return { w: even(height * shape), h: height };
}
