import { box, point } from '../kit.js';

export const drawCross = () => ['up','right','down','left'].map((dir, i) =>
  `<button class="${dir}" aria-label="${dir}" data-key="${dir}" style="--angle:${i * 90}deg">
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 21L16 11L26 21"/></svg>
  </button>`).join('');

// One continuous thumb area. Hysteresis prevents diagonal jitter.
export function mountCross(el, send) {
  let pointer = null, rect, last = '';
  function move(e) {
    if (pointer !== e.pointerId) return;
    const p = point(e);
    const x = (p.x - rect.left) / rect.width - .5, y = (p.y - rect.top) / rect.height - .5;
    if (Math.hypot(x, y) < .1) { last = ''; delete el.dataset.down; return; }
    if (last && Math.abs(Math.abs(x) - Math.abs(y)) < .055) return;
    const dir = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
    if (dir === last) return;
    last = el.dataset.down = dir;
    send(dir);
  }
  el.onpointerdown = e => {
    if (pointer !== null) return;
    pointer = e.pointerId;
    rect = box(el);
    el.setPointerCapture(pointer);
    move(e);
  };
  el.onpointermove = move;
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = e => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    last = '';
    delete el.dataset.down;
  };
}
