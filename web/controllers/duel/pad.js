// موتور لمس دسته: جوی‌استیک شناور سمت چپ + دکمه‌ها (جا و ظاهرشون: buttons.js و keys.js).
// b در خروجی یه bitmask ـه: دکمه‌ی i ام (به ترتیب buttons.js) = بیت i.
// انگشت می‌تونه روی دکمه‌ها بکشه (هر دکمه‌ای که زیر انگشته فشرده می‌شه) و
// لمس خط بین دو مثلث، یا لبه‌ی دایره‌ی وسط، هر دو دکمه رو با هم می‌زنه.
// روی دسکتاپ با کیبورد هم کار می‌کنه (WASD / جهت‌ها + U I J K برای ۱ ۲ ۳ ۴، L دفاع، Q پرتاب، E قدرت).
import { box, point } from '../kit.js';
import { drawKeys, hitKeys } from './keys.js';

const KEYS = {
  left: ['KeyU'], top: ['KeyI'], bottom: ['KeyJ', 'Space'], right: ['KeyK'],
  edge: ['KeyL', 'ShiftLeft', 'ShiftRight'], side: ['KeyQ'], hub: ['KeyE'],
};

export function mountPad(root, { buttons, onInput }) {
  const bit = Object.fromEntries(buttons.map((b, i) => [b.at, i]));
  const button = (at) => buttons[bit[at]];
  const round = (at) => `<div class="round ${at}" data-i="${bit[at]}" style="--bc:${button(at).color}"><div class="cap"><span>${button(at).label}</span></div></div>`;
  root.innerHTML = `
    <div class="pad" dir="ltr">
      <div class="stick-zone"><div class="stick"><div class="knob"></div></div></div>
      ${round('side')}
      <div class="square">${drawKeys(['left', 'top', 'right', 'bottom'].map((at) => [button(at), bit[at]]))}${round('hub')}</div>
      <div class="edge" data-i="${bit.edge}" style="--bc:${button('edge').color}"><div class="cap"><span>${button('edge').label}</span></div></div>
    </div>`;
  const pad = root.querySelector('.pad');
  const zone = root.querySelector('.stick-zone');
  const base = root.querySelector('.stick');
  const knob = root.querySelector('.knob');
  const btnEls = [];
  root.querySelectorAll('[data-i]').forEach((el) => { btnEls[+el.dataset.i] = el; });

  const RADIUS = 60;
  // اگه صفحه زوم شده باشه و دسته خودش رو کوچیک کرده باشه (ctrl.js)، فاصله‌های لمس باید در این ضریب ضرب بشن
  const k = () => window.__uiScale || 1;
  const capture = (el, id) => { try { el.setPointerCapture(id); } catch (e) { /* ignore */ } };
  const state = { x: 0, y: 0, b: 0 };
  let stickId = null, ox = 0, oy = 0;
  const touches = new Map();   // pointerId → bitmask دکمه‌های زیر انگشت
  const keys = new Set();
  let last = '';

  function emit() {
    const q = (v) => Math.round(v * 100) / 100;
    const s = { x: q(state.x), y: q(state.y), b: state.b };
    const key = `${s.x},${s.y},${s.b}`;
    if (key === last) return;
    last = key;
    onInput && onInput(s);
  }

  function setStick(dx, dy) {
    let len = Math.hypot(dx, dy);
    if (len > RADIUS) { dx *= RADIUS / len; dy *= RADIUS / len; len = RADIUS; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    let nx = dx / RADIUS, ny = dy / RADIUS;
    if (len / RADIUS < 0.12) { nx = 0; ny = 0; }
    state.x = nx; state.y = ny;
    emit();
  }

  // ---------- تشخیص دکمه‌ی زیر انگشت ----------
  // جای دکمه‌ها هر بار که لمسی شروع می‌شه دوباره خونده می‌شه (چرخش صفحه، تغییر اندازه)
  let square, side, edge;
  function measure() {
    [square, side, edge] = ['.square', '.side', '.edge'].map((s) => box(root.querySelector(s)));
  }
  function hitMask(x, y) {
    if (x >= edge.left - 4) return 1 << bit.edge;
    let m = 0;
    for (const at of hitKeys(x - square.left - square.width / 2, y - square.top - square.height / 2, square.width / 2)) m |= 1 << bit[at];
    if (!m && Math.hypot(x - side.left - side.width / 2, y - side.top - side.height / 2) <= side.width * 0.58) m = 1 << bit.side;
    return m;
  }

  function updateButtons() {
    let b = 0;
    for (const m of touches.values()) b |= m;
    for (const key of keys) if (key.startsWith('btn')) b |= 1 << +key.slice(3);
    btnEls.forEach((el, i) => { if (el) el.classList.toggle('down', !!(b & (1 << i))); });
    state.b = b;
  }

  pad.addEventListener('pointerdown', (e) => {
    measure();
    const at = point(e), m = hitMask(at.x, at.y);
    const inStick = zone.contains(e.target) || e.target === zone;
    if (!m && inStick) {
      // جوی‌استیک (فقط یک انگشت)
      if (stickId !== null) return;
      stickId = e.pointerId;
      const r = box(zone);
      ox = at.x; oy = at.y;
      capture(pad, e.pointerId);
      base.style.left = `${(ox - r.left) * k()}px`;
      base.style.top = `${(oy - r.top) * k()}px`;
      base.classList.add('active');
      setStick(0, 0);
      return;
    }
    touches.set(e.pointerId, m);
    capture(pad, e.pointerId);
    updateButtons(); emit();
  });
  pad.addEventListener('pointermove', (e) => {
    const at = point(e);
    if (e.pointerId === stickId) { setStick((at.x - ox) * k(), (at.y - oy) * k()); return; }
    if (!touches.has(e.pointerId)) return;
    const m = hitMask(at.x, at.y);
    if (m === touches.get(e.pointerId)) return;
    touches.set(e.pointerId, m);
    updateButtons(); emit();
  });
  const end = (e) => {
    if (e.pointerId === stickId) {
      stickId = null;
      base.classList.remove('active');
      base.style.left = base.style.top = '';
      setStick(0, 0);
      return;
    }
    if (touches.delete(e.pointerId)) { updateButtons(); emit(); }
  };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
  pad.addEventListener('lostpointercapture', end);

  // کیبورد برای تست روی کامپیوتر
  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  };
  for (const [at, codes] of Object.entries(KEYS)) for (const c of codes) KEYMAP[c] = 'btn' + bit[at];
  function applyKeys() {
    const x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    const y = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
    const len = Math.hypot(x, y) || 1;
    if (stickId === null) { state.x = x / len; state.y = y / len; }
    updateButtons();
    emit();
  }
  const onKey = (e) => {
    const key = KEYMAP[e.code];
    if (!key || e.repeat) return;
    e.preventDefault();
    if (e.type === 'keydown') keys.add(key); else keys.delete(key);
    applyKeys();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);

  function release() {
    keys.clear();
    touches.clear();
    updateButtons();
    stickId = null;
    base.classList.remove('active');
    base.style.left = base.style.top = '';
    setStick(0, 0);
  }
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);

  return {
    destroy() {
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      root.innerHTML = '';
    },
  };
}
