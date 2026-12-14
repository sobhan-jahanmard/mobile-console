// دسته‌ی لمسی: جوی‌استیک شناور سمت چپ + دکمه‌ها سمت راست.
// b در خروجی یه bitmask ـه: دکمه‌ی i ام (به ترتیب manifest) = بیت i.
// انواع دکمه در manifest:
//   (عادی)          دکمه‌های گرد صورت (تا ۴ تا، چیدمان لوزی: چپ، بالا، پایین، راست)
//   block: true     دکمه‌ی بلند جدا، لبه‌ی راست صفحه
//   shoulder: l|r   مثل L1/R1 بالای صفحه
// انگشت می‌تونه روی دکمه‌ها بکشه (هر دکمه‌ای که زیر انگشته فشرده می‌شه) و
// لمس بین دو دکمه‌ی گرد کنار هم، هر دو رو با هم می‌زنه.
// روی دسکتاپ با کیبورد هم کار می‌کنه (WASD / جهت‌ها + U I J K برای ۱ ۲ ۳ ۴، L دفاع، Q/E برای L1/R1).

const KEYS_FACE = [['KeyU'], ['KeyI'], ['KeyJ', 'Space'], ['KeyK']];
const KEYS_BLOCK = ['KeyL', 'ShiftLeft', 'ShiftRight'];
const KEYS_SHOULDER = { l: ['KeyQ'], r: ['KeyE'] };
const MAX_BUTTONS = 8;

export function mountController(root, { buttonLabel = 'A', buttons, color = '#4cc9f0', onInput }) {
  const list = (buttons && buttons.length ? buttons : [{ label: buttonLabel }]).slice(0, MAX_BUTTONS);
  const face = list.map((b, i) => [b, i]).filter(([b]) => !b.shoulder && !b.block);
  const blockBtn = list.map((b, i) => [b, i]).filter(([b]) => b.block);
  const shoulders = list.map((b, i) => [b, i]).filter(([b]) => b.shoulder);
  const multi = face.length > 1;
  const style = (b) => (b.color ? ` style="--bc:${b.color}"` : '');
  const inner = (b) => (b.sub ? `<b>${b.label}</b><small>${b.sub}</small>` : b.label);
  root.innerHTML = `
    <div class="pad${blockBtn.length ? ' has-block' : ''}" dir="ltr">
      <div class="pad-stick-zone">
        <div class="pad-base"><div class="pad-knob"></div></div>
      </div>
      <div class="pad-btn-zone ${multi ? 'multi n' + face.length : ''}${shoulders.length ? ' has-sh' : ''}">
        ${face.map(([b, i], k) => `<div class="pad-btn${multi ? ' small' : ''}" data-i="${i}" data-k="${k}"${style(b)}>${inner(b)}</div>`).join('')}
      </div>
      ${blockBtn.map(([b, i]) => `<div class="pad-btn pad-block" data-i="${i}"${style(b)}>${inner(b)}</div>`).join('')}
      ${shoulders.map(([b, i]) => `<div class="pad-btn pad-shoulder ${b.shoulder === 'l' ? 'sl' : 'sr'}" data-i="${i}"${style(b)}>${inner(b)}</div>`).join('')}
    </div>`;
  const pad = root.querySelector('.pad');
  const zone = root.querySelector('.pad-stick-zone');
  const base = root.querySelector('.pad-base');
  const knob = root.querySelector('.pad-knob');
  const btnEls = [];
  root.querySelectorAll('.pad-btn').forEach((el) => { btnEls[+el.dataset.i] = el; });
  root.style.setProperty('--pc', color);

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
  let shapes = [];
  function measure() {
    shapes = btnEls.map((el, i) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const round = !el.classList.contains('pad-block') && !el.classList.contains('pad-shoulder');
      return { i, round, cx: r.left + r.width / 2, cy: r.top + r.height / 2, rad: Math.min(r.width, r.height) / 2, r };
    }).filter(Boolean);
  }
  function hitMask(x, y) {
    let m = 0;
    for (const s of shapes) {
      if (s.round) {
        if (Math.hypot(x - s.cx, y - s.cy) <= s.rad * 1.04) m |= 1 << s.i;
      } else {
        const pad = 6;
        if (x >= s.r.left - pad && x <= s.r.right + pad && y >= s.r.top - pad && y <= s.r.bottom + pad) m |= 1 << s.i;
      }
    }
    if (m) return m;
    // بین دو دکمه‌ی گرد: هر دکمه‌ای که انگشت به‌اندازه‌ی کافی نزدیکشه (معمولاً دو تا) با هم
    const near = shapes.filter((s) => s.round && Math.hypot(x - s.cx, y - s.cy) <= s.rad * 1.42)
      .sort((a, b) => Math.hypot(x - a.cx, y - a.cy) / a.rad - Math.hypot(x - b.cx, y - b.cy) / b.rad);
    for (const s of near.slice(0, 2)) m |= 1 << s.i;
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
    const m = hitMask(e.clientX, e.clientY);
    const inStick = zone.contains(e.target) || e.target === zone;
    if (!m && inStick) {
      // جوی‌استیک (فقط یک انگشت)
      if (stickId !== null) return;
      stickId = e.pointerId;
      const r = zone.getBoundingClientRect();
      ox = e.clientX; oy = e.clientY;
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
    if (e.pointerId === stickId) { setStick((e.clientX - ox) * k(), (e.clientY - oy) * k()); return; }
    if (!touches.has(e.pointerId)) return;
    const m = hitMask(e.clientX, e.clientY);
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
  face.forEach(([, i], n) => (KEYS_FACE[n] || []).forEach((c) => { KEYMAP[c] = 'btn' + i; }));
  blockBtn.forEach(([, i]) => KEYS_BLOCK.forEach((c) => { KEYMAP[c] = 'btn' + i; }));
  shoulders.forEach(([b, i]) => (KEYS_SHOULDER[b.shoulder] || []).forEach((c) => { KEYMAP[c] = 'btn' + i; }));
  if (face.length === 1) ['Space', 'Enter', 'KeyJ'].forEach((c) => { KEYMAP[c] = 'btn' + face[0][1]; });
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
    setColor(c) { root.style.setProperty('--pc', c); },
    destroy() {
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      root.innerHTML = '';
    },
  };
}
