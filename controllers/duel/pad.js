// موتور لمس دسته: جوی‌استیک شناور سمت چپ + دکمه‌ها (جا و ظاهرشون: buttons.js و keys.js).
// b در خروجی یه bitmask ـه: دکمه‌ی i ام (به ترتیب buttons.js) = بیت i.
// انگشت می‌تونه روی دکمه‌ها بکشه (هر دکمه‌ای که زیر انگشته فشرده می‌شه) و
// لمس خط بین دو مثلث هر دو دکمه رو با هم می‌زنه. onPress جای دکمه‌هایی رو می‌ده که همین الان فشرده شدن (لرزش).
// روی دسکتاپ با کیبورد هم کار می‌کنه (WASD / جهت‌ها + U I J K برای ۱ ۲ ۳ ۴، L دفاع، Q قدرت، E گرفتن).
import { box, point } from '../kit.js';
import { BESIDE, drawKeys, hitKeys } from './keys.js';
import { createStick, KNOB } from './stick.js';

const KEYS = {
  left: ['KeyU'], top: ['KeyI'], bottom: ['KeyJ', 'Space'], right: ['KeyK'],
  hub: ['KeyL', 'ShiftLeft', 'ShiftRight'], l1: ['KeyQ'], r1: ['KeyE'],
};

// The stick begins wherever the left thumb lands, also on L1 and beside 1. There a touch that moves is the stick, and one that
// stays is the button. L1 waits a moment to find out (it may cost a full meter); nothing else ever waits.
const DRAG = 12;                // CSS px
const L1_WAIT = 70;             // ms

export function mountPad(root, { buttons, onInput, onPress }) {
  const bit = Object.fromEntries(buttons.map((b, i) => [b.at, i]));
  const button = (at) => buttons[bit[at]];
  const shoulder = (at) => `<div class="shoulder ${at}" data-i="${bit[at]}" style="--bc:${button(at).color}"><div class="cap"><b>${button(at).label}</b><span>${button(at).sub}</span></div></div>`;
  root.innerHTML = `
    <div class="pad" dir="ltr">
      <div class="stick-zone"><div class="stick"><div class="knob"></div></div></div>
      ${shoulder('l1')}${shoulder('r1')}
      <div class="square">${drawKeys(['left', 'top', 'right', 'bottom'].map((at) => [button(at), bit[at]]), [button('hub'), bit.hub])}</div>
    </div>`;
  const pad = root.querySelector('.pad');
  const zone = root.querySelector('.stick-zone');
  const base = root.querySelector('.stick');
  const knob = root.querySelector('.knob');
  const btnEls = [];
  root.querySelectorAll('[data-i]').forEach((el) => { btnEls[+el.dataset.i] = el; });

  // مسیر شست، جای خنثای وسط و دنبال شست اومدن مرکز: stick.js. اندازه‌ی ظاهرش: .stick در style.css
  const stick = createStick();
  // اگه صفحه زوم شده باشه و دسته خودش رو کوچیک کرده باشه (ctrl.js)، فاصله‌های لمس باید در این ضریب ضرب بشن
  const k = () => window.__uiScale || 1;
  const capture = (el, id) => { try { el.setPointerCapture(id); } catch (e) { /* ignore */ } };
  const state = { x: 0, y: 0, b: 0 };
  let stickId = null, zoneBox = null;
  const touches = new Map();   // pointerId → bitmask دکمه‌های زیر انگشت
  const maybe = new Map();     // pointerId → where a touch landed that may still turn out to be the stick, and L1's timer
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

  function setStick({ x, y }) {
    knob.style.transform = `translate(${x * KNOB}px, ${y * KNOB}px)`;
    state.x = x; state.y = y;
    emit();
  }
  function placeBase() {
    base.style.left = `${(stick.x - zoneBox.left) * k()}px`;
    base.style.top = `${(stick.y - zoneBox.top) * k()}px`;
  }
  const REST = { x: 0, y: 0 };

  // ---------- تشخیص دکمه‌ی زیر انگشت ----------
  // جای دکمه‌ها هر بار که لمسی شروع می‌شه دوباره خونده می‌شه (چرخش صفحه، تغییر اندازه)
  let square, l1, r1;
  function measure() {
    [square, l1, r1] = ['.square', '.l1', '.r1'].map((s) => box(root.querySelector(s)));
  }
  const onShoulder = (r, x, y) => y < r.top + r.height + 3 && x > r.left - 8 && x < r.left + r.width + 8;
  function hitMask(x, y, left) {
    if (onShoulder(l1, x, y)) return 1 << bit.l1;
    if (onShoulder(r1, x, y)) return 1 << bit.r1;
    let m = 0;
    for (const at of hitKeys(x - square.left - square.width / 2, y - square.top - square.height / 2, square.width / 2, left)) m |= 1 << bit[at];
    return m;
  }

  // A down/up pair can finish before the browser paints. Extend only the highlight,
  // never the actual input. A new press takes ownership of its own release timer.
  const litUntil = [], dimTimers = [];
  function showButtons(b, changed) {
    const now = performance.now();
    btnEls.forEach((el, i) => {
      const mask = 1 << i;
      if (!(changed & mask)) return;
      clearTimeout(dimTimers[i]);
      if (b & mask) {
        litUntil[i] = now + 70;
        el.classList.add('down');
      } else if (litUntil[i] > now) {
        dimTimers[i] = setTimeout(() => el.classList.remove('down'), litUntil[i] - now);
      } else el.classList.remove('down');
    });
  }

  function updateButtons() {
    let b = 0;
    for (const m of touches.values()) b |= m;
    for (const key of keys) if (key.startsWith('btn')) b |= 1 << +key.slice(3);
    const fresh = b & ~state.b;
    showButtons(b, b ^ state.b);
    state.b = b;
    emit();
    if (fresh) onPress?.(buttons.filter((_, i) => fresh & (1 << i)).map((x) => x.at));
  }

  function startStick(id, at) {
    stickId = id;
    zoneBox = box(zone);
    stick.down(at.x, at.y);
    placeBase();
    base.classList.add('active');
    setStick(REST);
  }
  function settle(id) {
    clearTimeout(maybe.get(id)?.timer);
    maybe.delete(id);
  }

  pad.addEventListener('pointerdown', (e) => {
    measure();
    const free = stickId === null;
    const at = point(e), m = hitMask(at.x, at.y, free ? BESIDE : undefined);
    const inStick = zone.contains(e.target);
    if (!m && inStick) {
      // جوی‌استیک (فقط یک انگشت)
      if (!free) return;
      capture(pad, e.pointerId);
      startStick(e.pointerId, at);
      return;
    }
    const id = e.pointerId, power = m === 1 << bit.l1;
    capture(pad, id);
    if (free && (power || inStick)) maybe.set(id, at);
    // R2 + L1 breaks out of a combo: with R2 down it is surely L1
    if (free && power && !(state.b & 1 << bit.hub)) {
      touches.set(id, 0);
      at.timer = setTimeout(() => { at.timer = 0; touches.set(id, m); updateButtons(); }, L1_WAIT);
      return;
    }
    touches.set(id, m);
    updateButtons();
  });
  pad.addEventListener('pointermove', (e) => {
    const at = point(e), from = maybe.get(e.pointerId);
    if (from) {
      if (stickId !== null || at.x >= square.left) { if (!from.timer) settle(e.pointerId); }
      else if (Math.hypot(at.x - from.x, at.y - from.y) * k() > DRAG) {
        settle(e.pointerId);
        touches.delete(e.pointerId);
        updateButtons();
        startStick(e.pointerId, from);
      }
      if (from.timer && maybe.has(e.pointerId)) return;
    }
    if (e.pointerId === stickId) {
      // While the phone is busy with the picture, one event stands for several places: a quick ↓ on the way must not get lost
      for (const one of e.getCoalescedEvents?.() || []) { const p = point(one); setStick(stick.move(p.x, p.y, k())); }
      setStick(stick.move(at.x, at.y, k()));
      placeBase();
      return;
    }
    if (!touches.has(e.pointerId)) return;
    const m = hitMask(at.x, at.y), was = touches.get(e.pointerId);
    // A thumb that rolls onto the line between two buttons keeps the one it pressed: 1 must not turn into 1+3 (a grab)
    if (m === was || was && (m & was) === was) return;
    touches.set(e.pointerId, m);
    updateButtons();
  });
  const end = (e) => {
    if (e.pointerId === stickId) {
      stickId = null;
      base.classList.remove('active');
      base.style.left = base.style.top = '';
      setStick(REST);
      return;
    }
    // A tap on L1 that was shorter than its wait
    if (maybe.get(e.pointerId)?.timer && e.type === 'pointerup') { touches.set(e.pointerId, 1 << bit.l1); updateButtons(); }
    settle(e.pointerId);
    if (touches.delete(e.pointerId)) updateButtons();
  };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
  // A child can lose implicit capture when the pad takes it over.
  pad.addEventListener('lostpointercapture', e => { if (e.target === pad) end(e); });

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
    for (const id of [...maybe.keys()]) settle(id);
    touches.clear();
    dimTimers.forEach(id => clearTimeout(id));
    btnEls.forEach(el => el.classList.remove('down'));
    state.b = 0;
    stickId = null;
    base.classList.remove('active');
    base.style.left = base.style.top = '';
    setStick(REST);
  }
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);

  return {
    destroy() {
      for (const id of [...maybe.keys()]) settle(id);
      dimTimers.forEach(id => clearTimeout(id));
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      root.innerHTML = '';
    },
  };
}
