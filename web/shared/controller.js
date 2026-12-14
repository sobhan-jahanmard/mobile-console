// دسته‌ی لمسی: جوی‌استیک شناور سمت چپ + یک یا چند دکمه سمت راست.
// b در خروجی یه bitmask ـه: دکمه‌ی i ام = بیت i (با یک دکمه همون 0/1 قبلی).
// دکمه‌هایی که shoulder: 'l' یا 'r' دارن، مثل L1/R1 بالای صفحه (گوشه‌ها) قرار می‌گیرن.
// روی دسکتاپ با کیبورد هم کار می‌کنه (WASD / جهت‌ها + Space/J، K، L، I، و U/O برای L1/R1).

const BTN_KEYS = [['Space', 'KeyJ', 'Enter'], ['KeyK'], ['KeyL'], ['KeyI'], ['KeyU', 'KeyQ'], ['KeyO', 'KeyE']];

export function mountController(root, { buttonLabel = 'A', buttons, color = '#4cc9f0', onInput }) {
  const list = (buttons && buttons.length ? buttons : [{ label: buttonLabel }]).slice(0, 6);
  const face = list.map((b, i) => [b, i]).filter(([b]) => !b.shoulder);
  const shoulders = list.map((b, i) => [b, i]).filter(([b]) => b.shoulder);
  const multi = face.length > 1;
  root.innerHTML = `
    <div class="pad" dir="ltr">
      <div class="pad-stick-zone">
        <div class="pad-base"><div class="pad-knob"></div></div>
      </div>
      <div class="pad-btn-zone ${multi ? 'multi n' + face.length : ''}${shoulders.length ? ' has-sh' : ''}">
        ${face.map(([b, i], k) => `<button class="pad-btn${multi ? ' small' : ''}" data-i="${i}" data-k="${k}" type="button"${b.color ? ` style="--bc:${b.color}"` : ''}>${b.label}</button>`).join('')}
      </div>
      ${shoulders.map(([b, i]) => `<button class="pad-btn pad-shoulder ${b.shoulder === 'l' ? 'sl' : 'sr'}" data-i="${i}" type="button"${b.color ? ` style="--bc:${b.color}"` : ''}>${b.label}</button>`).join('')}
    </div>`;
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
  const btnPointers = btnEls.map(() => new Set());
  const keys = new Set();
  let last = '';

  function emit() {
    const q = (v) => Math.round(v * 100) / 100;
    const s = { x: q(state.x), y: q(state.y), b: state.b };
    const k = `${s.x},${s.y},${s.b}`;
    if (k === last) return;
    last = k;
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

  zone.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return;
    stickId = e.pointerId;
    const r = zone.getBoundingClientRect();
    ox = e.clientX; oy = e.clientY;
    capture(zone, e.pointerId);
    base.style.left = `${(ox - r.left) * k()}px`;
    base.style.top = `${(oy - r.top) * k()}px`;
    base.classList.add('active');

    setStick(0, 0);
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    setStick((e.clientX - ox) * k(), (e.clientY - oy) * k());
  });
  const endStick = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    base.classList.remove('active');
    base.style.left = base.style.top = '';
    setStick(0, 0);
  };
  zone.addEventListener('pointerup', endStick);
  zone.addEventListener('pointercancel', endStick);
  zone.addEventListener('lostpointercapture', endStick);

  function updateButtons() {
    let b = 0;
    btnEls.forEach((el, i) => {
      const on = btnPointers[i].size > 0 || keys.has('btn' + i);
      if (on) b |= 1 << i;
      el.classList.toggle('down', on);
    });
    state.b = b;
  }
  btnEls.forEach((el, i) => {
    el.addEventListener('pointerdown', (e) => { btnPointers[i].add(e.pointerId); capture(el, e.pointerId); updateButtons(); emit(); });
    const up = (e) => { btnPointers[i].delete(e.pointerId); updateButtons(); emit(); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
  });

  // کیبورد برای تست روی کامپیوتر
  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  };
  BTN_KEYS.forEach((codes, i) => { if (i < btnEls.length) codes.forEach((c) => { KEYMAP[c] = 'btn' + i; }); });
  function applyKeys() {
    const x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    const y = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
    const len = Math.hypot(x, y) || 1;
    if (stickId === null) { state.x = x / len; state.y = y / len; }
    updateButtons();
    emit();
  }
  const onKey = (e) => {
    const k = KEYMAP[e.code];
    if (!k || e.repeat) return;
    e.preventDefault();
    if (e.type === 'keydown') keys.add(k); else keys.delete(k);
    applyKeys();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);

  function release() {
    keys.clear();
    btnPointers.forEach(set => set.clear());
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
