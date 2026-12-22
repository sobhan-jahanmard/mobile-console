// موتور لمس دسته: جوی‌استیک شناور سمت چپ + دکمه‌ها (جا و ظاهرشون: buttons.js و keys.js).
// b در خروجی یه bitmask ـه: دکمه‌ی i ام (به ترتیب buttons.js) = بیت i.
// انگشت می‌تونه روی دکمه‌ها بکشه (هر دکمه‌ای که زیر انگشته فشرده می‌شه) و
// لمس خط بین دو مثلث هر دو دکمه رو با هم می‌زنه. onPress جای دکمه‌هایی رو می‌ده که همین الان فشرده شدن (لرزش).
// روی دسکتاپ با کیبورد هم کار می‌کنه (WASD / جهت‌ها + U I J K برای ۱ ۲ ۳ ۴، L دفاع، Q قدرت، E گرفتن).
import { box, point } from '../kit.js';
import { drawKeys, hitKeys } from './keys.js';

const KEYS = {
  left: ['KeyU'], top: ['KeyI'], bottom: ['KeyJ', 'Space'], right: ['KeyK'],
  hub: ['KeyL', 'ShiftLeft', 'ShiftRight'], l1: ['KeyQ'], r1: ['KeyE'],
};

// far: optional place of a button that is also pressed while the stick's finger is FAR beyond the edge
export function mountPad(root, { buttons, onInput, onPress, far }) {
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

  // کل مسیر شست از وسط تا آخر، و جای خنثای وسط (لرزش شست نباید مبارز رو راه ببره). اندازه‌ی ظاهرش: .stick در style.css
  const RADIUS = 30, DEAD = 7, FAR = 62;
  // اگه صفحه زوم شده باشه و دسته خودش رو کوچیک کرده باشه (ctrl.js)، فاصله‌های لمس باید در این ضریب ضرب بشن
  const k = () => window.__uiScale || 1;
  const capture = (el, id) => { try { el.setPointerCapture(id); } catch (e) { /* ignore */ } };
  const state = { x: 0, y: 0, b: 0 };
  let stickId = null, ox = 0, oy = 0, pulled = false;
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
    const full = len;
    if (len > RADIUS) { dx *= RADIUS / len; dy *= RADIUS / len; len = RADIUS; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    let nx = dx / RADIUS, ny = dy / RADIUS;
    if (len < DEAD) { nx = 0; ny = 0; }
    state.x = nx; state.y = ny;
    // A little slack, so a thumb resting on the line does not switch it on and off
    const out = far !== undefined && full > (pulled ? FAR - 12 : FAR);
    if (out !== pulled) { pulled = out; base.classList.toggle('far', out); updateButtons(); }
    emit();
  }

  // ---------- تشخیص دکمه‌ی زیر انگشت ----------
  // جای دکمه‌ها هر بار که لمسی شروع می‌شه دوباره خونده می‌شه (چرخش صفحه، تغییر اندازه)
  let square, l1, r1;
  function measure() {
    [square, l1, r1] = ['.square', '.l1', '.r1'].map((s) => box(root.querySelector(s)));
  }
  const onShoulder = (r, x, y) => y < r.top + r.height + 3 && x > r.left - 8 && x < r.left + r.width + 8;
  function hitMask(x, y) {
    if (onShoulder(l1, x, y)) return 1 << bit.l1;
    if (onShoulder(r1, x, y)) return 1 << bit.r1;
    let m = 0;
    for (const at of hitKeys(x - square.left - square.width / 2, y - square.top - square.height / 2, square.width / 2)) m |= 1 << bit[at];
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
    let b = pulled ? 1 << bit[far] : 0;
    for (const m of touches.values()) b |= m;
    for (const key of keys) if (key.startsWith('btn')) b |= 1 << +key.slice(3);
    const fresh = b & ~state.b;
    showButtons(b, b ^ state.b);
    state.b = b;
    emit();
    if (fresh) onPress?.(buttons.filter((_, i) => fresh & (1 << i)).map((x) => x.at));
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
    updateButtons();
  });
  pad.addEventListener('pointermove', (e) => {
    const at = point(e);
    if (e.pointerId === stickId) { setStick((at.x - ox) * k(), (at.y - oy) * k()); return; }
    if (!touches.has(e.pointerId)) return;
    const m = hitMask(at.x, at.y);
    if (m === touches.get(e.pointerId)) return;
    touches.set(e.pointerId, m);
    updateButtons();
  });
  const end = (e) => {
    if (e.pointerId === stickId) {
      stickId = null;
      base.classList.remove('active');
      base.style.left = base.style.top = '';
      setStick(0, 0);
      return;
    }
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
    touches.clear();
    dimTimers.forEach(id => clearTimeout(id));
    btnEls.forEach(el => el.classList.remove('down'));
    state.b = 0;
    stickId = null;
    base.classList.remove('active');
    base.style.left = base.style.top = '';
    setStick(0, 0);
  }
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);

  return {
    destroy() {
      dimTimers.forEach(id => clearTimeout(id));
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      root.innerHTML = '';
    },
  };
}
