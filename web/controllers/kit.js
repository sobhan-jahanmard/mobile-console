// ابزارهای کوچک مشترک بین دسته‌ها. ظاهر و چیدمان اینجا نیست؛ هر دسته مال خودش رو داره.
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const icon = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
export const ICONS = {
  arrow: 'm6 14 6-6 6 6',
  edit: 'm4 16 12-12 4 4-12 12-5 1zM13 7l4 4',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  shrink: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  pause: 'M9 6v12m6-12v12',
  stats: 'M4 19h16M6 15l4-5 3 3 5-7',
};

// Vibration. A pattern is a list of [start ms, length ms, strength 0-1, sharpness 0-1]; the apps play it as it is
// (Core Haptics on iOS, VibrationEffect on Android). A browser can only switch the motor on and off, and Safari on
// iPhone cannot vibrate at all. strong: something happened to the player; button ticks don't cut it short.
const TICK = [[0, 12, 0.5, 0.8]];
let strongUntil = 0;
export function haptic(pattern = TICK, strong = false) {
  const now = performance.now();
  if (!strong && now < strongUntil) return;
  if (strong) { const [start, length] = pattern[pattern.length - 1]; strongUntil = now + start + length; }
  if (window.webkit?.messageHandlers?.haptic) { window.webkit.messageHandlers.haptic.postMessage(pattern); return; }
  const felt = strong ? pattern : forMotor(pattern);
  if (window.AndroidBridge) window.AndroidBridge.haptic(JSON.stringify(felt));
  else navigator.vibrate?.(onOff(felt));
}
// Button ticks for Android. Its motors need time to start: 12 ms is not felt at all, 28 ms is. So every part gets
// longer (12 -> 28, 28 -> 56) and no weaker than 0.6, and the pauses between them stay the same.
export function forMotor(pattern) {
  let shift = 0;
  return pattern.map(([start, length, strength, sharpness]) => {
    const long = Math.min(90, Math.round(8 + length * 1.7)), at = start + shift;
    shift += long - length;
    return [at, long, Math.max(0.6, strength), sharpness];
  });
}
// [on, off, on, …] for navigator.vibrate; parts that touch become one
export function onOff(pattern) {
  const out = [];
  let end = 0;
  for (const [start, length] of pattern) {
    if (out.length && start <= end) out[out.length - 1] += start + length - end;
    else { if (out.length) out.push(start - end); out.push(length); }
    end = start + length;
  }
  return out;
}

// Use pointer events on phones even when Safari's synthetic clicks are suppressed.
// onPress(true/false) lets a controller move more than the button itself.
export function tap(el, fn, onPress) {
  const press = on => { el.classList.toggle('pressed', on); onPress?.(on); };
  el.addEventListener('pointerdown', e => {
    el.setPointerCapture(e.pointerId);
    press(true);
  });
  el.addEventListener('lostpointercapture', () => press(false));
  el.addEventListener('pointerup', e => {
    if (el.classList.contains('pressed') && el.contains(document.elementFromPoint(e.clientX, e.clientY))) fn();
    press(false);
  });
  el.addEventListener('click', e => {
    e.preventDefault();
    if (e.detail === 0) fn();
  });
}

// The pad is always landscape; on an upright phone shell.css turns it 90 degrees. These give touch points
// and element boxes in the pad's own left/top directions either way. Only compare them with each other.
const upright = globalThis.matchMedia?.('(orientation:portrait)');
export const point = e => upright.matches ? { x: e.clientY, y: -e.clientX } : { x: e.clientX, y: e.clientY };
export function box(el) {
  const r = el.getBoundingClientRect();
  return upright.matches
    ? { left: r.top, top: -r.right, width: r.height, height: r.width }
    : { left: r.left, top: r.top, width: r.width, height: r.height };
}

// Listeners on window/document outlive the controller's own elements, so each controller drops its own.
export function listeners() {
  const list = [];
  return {
    on(target, type, fn) { target.addEventListener(type, fn); list.push([target, type, fn]); },
    off() { for (const [target, type, fn] of list.splice(0)) target.removeEventListener(type, fn); },
  };
}
