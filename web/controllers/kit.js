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

export function haptic(ms = 12) {
  if (window.AndroidBridge) window.AndroidBridge.vibrate(ms);
  else if (window.webkit?.messageHandlers?.haptic) window.webkit.messageHandlers.haptic.postMessage(ms);
  else navigator.vibrate?.(ms);
}

// Use pointer events on phones even when Safari's synthetic clicks are suppressed.
export function tap(el, fn) {
  el.addEventListener('pointerdown', e => {
    el.setPointerCapture(e.pointerId);
    el.classList.add('pressed');
  });
  el.addEventListener('lostpointercapture', () => el.classList.remove('pressed'));
  el.addEventListener('pointerup', e => {
    if (el.classList.contains('pressed') && el.contains(document.elementFromPoint(e.clientX, e.clientY))) fn();
    el.classList.remove('pressed');
  });
  el.addEventListener('click', e => {
    e.preventDefault();
    if (e.detail === 0) fn();
  });
}

// Listeners on window/document outlive the controller's own elements, so each controller drops its own.
export function listeners() {
  const list = [];
  return {
    on(target, type, fn) { target.addEventListener(type, fn); list.push([target, type, fn]); },
    off() { for (const [target, type, fn] of list.splice(0)) target.removeEventListener(type, fn); },
  };
}
