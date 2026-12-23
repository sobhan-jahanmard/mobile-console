// The football pad: two sticks that begin where the thumb lands, four kicks and the sprint button between them. The drawing is
// the owner's (docs/images/football-pad-*.svg) with the same numbers: a screen of 400 x 230 units. The left group keeps its
// distance to the left edge and the right group to the right one; on a wider phone only the middle grows.
// Without a TV the two groups stand in strips beside the match, smaller; those places come from ../columns.js.
// What a touch means is decided in gestures.js; here is only which finger is on what.
import { columns, insets } from '../columns.js';
import { box, listeners, point } from '../kit.js';
import { BUTTONS, wordOf } from './buttons.js';
import { createInput, powerAt } from './gestures.js';

const SCREEN = { w: 400, h: 230 }, CLUSTER = { x: 300, y: 144, hub: 25, w: 73.5, h: 76.5 }, SKILL = { x: 300, y: 33, r: 30 }, WALK = { x: 75, y: 128, r: 58 };
const GAP = 8;                                       // CSS px that belong to nobody between two buttons
const SLOP = 12;                                     // CSS px of the match beside a strip where a thumb still counts
const TRAVEL = { walk: 34, skill: 26 };              // CSS px from the middle of a stick to full
const SHAPE = {                                      // around the middle of the cluster
  top: 'M-59 -69 Q-66 -77 -54 -77 H55 Q67 -77 58 -67 L15 -26 Q1 -36 -13 -26 Z',
  left: 'M-66 -62 Q-74 -70 -74 -57 V56 Q-74 68 -64 59 L-22 16 Q-32 0 -22 -15 Z',
  right: 'M65 -62 Q73 -70 73 -57 V56 Q73 68 63 59 L21 16 Q31 0 21 -15 Z',
  bottom: 'M-59 67 Q-66 76 -54 76 H55 Q67 76 58 67 L15 25 Q1 35 -13 25 Z',
};
const WORD = { top: [0, -57], left: [-51, 0], right: [49, 0], bottom: [0, 57] };
const arrows = (r, size) => [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M0 ${-r}l${-size} ${size * 1.75}h${size * 2}Z" transform="rotate(${a})"/>`).join('');

/** Which button is under a point of the screen's 400 x 230 units. scale: CSS px per unit, reach: units left of the cluster that still count. '' is a gap */
export function hit(x, y, scale, reach = 6) {
  const gap = GAP / scale, dx = x - CLUSTER.x, dy = y - CLUSTER.y, roof = CLUSTER.y - CLUSTER.h - 0.5;
  if (y < roof) return y < roof - gap && x > SKILL.x - 76 ? 'k' : '';
  if (dx < -CLUSTER.w - reach) return '';                                       // the right and the lower edge reach to the end of the screen
  const r = Math.hypot(dx, dy);
  if (r <= CLUSTER.hub + 0.5) return 'r';
  if (r < CLUSTER.hub + 0.5 + gap) return '';
  if (Math.abs(Math.abs(dx) - Math.abs(dy)) / Math.SQRT2 < gap / 2) return '';
  return Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 's' : 'c' : dy < 0 ? 't' : 'p';
}

let first = 1;                       // the numbers of the gestures go on after a pause: the host plays each number once
export function mountPad(root, { onInput, onGesture, lang }) {
  const button = b => `<g class="key" data-id="${b.id}" style="--fill:${b.fill};--line:${b.line}"><path class="shape" d="${SHAPE[b.at]}"/>
    <g class="word" transform="translate(${WORD[b.at]})"></g><g class="power" transform="translate(${WORD[b.at][0]} ${WORD[b.at][1] + 15})"><rect class="bar" x="-17" y="-2" width="34" height="4" rx="2"/><rect class="fill" x="-17" y="-2" width="0" height="4" rx="2"/></g></g>`;
  root.innerHTML = `<div class="fpad" dir="ltr">
    <svg class="walk" viewBox="-60 -60 120 120"><circle class="ring" r="58"/><g class="arrows">${arrows(53, 4)}</g><g class="knob"><circle r="29"/><text class="small" y="4"></text></g></svg>
    <svg class="skill" viewBox="-32 -32 64 64"><circle class="ring" r="30"/><g class="arrows">${arrows(27, 3)}</g><g class="knob"><circle r="17"/><text y="4">R3</text></g></svg>
    <svg class="about" viewBox="-60 -20 60 40"></svg>
    <svg class="keys" viewBox="-76 -79 152 158">${BUTTONS.slice(0, 4).map(button).join('')}
      <g class="key hub" data-id="r"><circle class="glow" r="29"/><circle class="shape" r="25"/><path class="bolt" d="M2 -20L-9 -2H0L-4 9L10 -8H1Z"/><text class="tiny" y="17"></text></g></svg>
  </div>`;
  const pad = root.querySelector('.fpad'), $ = s => root.querySelector(s), { on, off } = listeners();
  const els = Object.fromEntries([...root.querySelectorAll('.key')].map(el => [el.dataset.id, el]));
  const svgs = { walk: $('.walk'), skill: $('.skill'), about: $('.about'), keys: $('.keys') };
  const knob = { walk: $('.walk .knob'), skill: $('.skill .knob') }, bars = Object.fromEntries(BUTTONS.slice(0, 4).map(b => [b.id, els[b.id].querySelector('.fill')]));
  const clock = () => performance.now(), zoom = () => window.__uiScale || 1;
  const fingers = new Map(), keys = new Set(), lit = {}, words = {};
  let mode = 'a', restart = '', restarts = 0, sprint = false, place = null, frame = 0;

  const input = createInput({ onInput, onGesture, first });

  // ---------- Size and place ----------
  // Everything in CSS px of the pad itself, which may be turned 90 degrees (kit.js)
  function measure() {
    const r = box(pad), st = getComputedStyle(pad), px = name => parseFloat(st.getPropertyValue(name)) || 0;
    const w = pad.clientWidth, h = pad.clientHeight;
    if (!w || !h) return;
    const left = parseFloat(st.paddingLeft) || 0, right = parseFloat(st.paddingRight) || 0, top = parseFloat(st.paddingTop) || 0, bottom = parseFloat(st.paddingBottom) || 0;
    const c = pad.closest('.columns') && columns(w, h, insets());
    if (c) {
      place = { ...c, r, w, h, scale: c.keys[2], half: c.left + SLOP, reach: 6 + SLOP / c.keys[2], cols: c };
      return settle();
    }
    const size = px('--size') || 1, max = px('--max') || 2.1;
    const scale = Math.min((h - top - bottom) / SCREEN.h, (w - left - right) / SCREEN.w, max) * size;
    const y0 = h - bottom - SCREEN.h * scale - (size < 1 ? 0 : Math.max(0, (h - top - bottom - SCREEN.h * scale) * 0.25));
    const x0 = w - right - SCREEN.w * scale, at = (p, from) => [from + p.x * scale, y0 + p.y * scale, scale];
    place = { r, w, h, scale, half: Math.min(w * 0.5, w - right - (SCREEN.w - CLUSTER.x + 90) * scale - GAP), walk: at(WALK, left), skill: at(SKILL, x0), keys: at(CLUSTER, x0) };
    settle();
  }
  const put = (el, cx, cy, scale, vw, vh) => { Object.assign(el.style, { left: cx - vw * scale / 2 + 'px', top: cy - vh * scale / 2 + 'px', width: vw * scale + 'px', height: vh * scale + 'px' }); };
  const VIEW = { walk: [120, 120], skill: [64, 64] };
  function settle() {
    const [x, y, scale] = place.skill;
    for (const id of ['walk', 'skill']) if (!stickOf(id)) put(svgs[id], ...place[id], ...VIEW[id]);
    if (place.cols) put(svgs.about, x, y - 45 * scale, scale, 60, 40); else put(svgs.about, x - 69 * scale, y, scale, 60, 40);
    put(svgs.keys, ...place.keys, 152, 158);
    input.gestures.setHeight(place.h);
  }
  /** A stick jumps to the thumb. In a strip its drawing stays inside, so that it never covers the match; the thumb's own middle counts all the same */
  function under(id, x, y) {
    const [, , scale] = place[id], r = (id === 'walk' ? 58 : 30) * scale + 3, c = place.cols;
    if (c) { const [from, to] = id === 'walk' ? [0, c.left] : [place.w - c.right, place.w]; x = Math.max(from + r, Math.min(to - r, x)); y = Math.max(r, Math.min(place.h - r, y)); }
    put(svgs[id], x, y, scale, ...VIEW[id]);
  }
  const stickOf = name => [...fingers.values()].find(f => f.on === name);

  // ---------- Words ----------
  function say(el, [first, second = ''], size = 10) {
    el.innerHTML = second ? `<text y="0" font-size="${size}">${first}</text><text y="12" font-size="${size * 0.8}">${second}</text>` : `<text y="4" font-size="${size}">${first}</text>`;
  }
  function label(id) {
    const w = wordOf(id, mode, restart)[lang], key = w.join('|');
    if (words[id] === key) return;
    words[id] = key;
    if (id === 'k') { svgs.about.innerHTML = w[0] ? `<text x="0" y="-3">${w[0]}</text><text x="0" y="9">${w[1] || ''}</text>` : ''; svgs.skill.classList.toggle('off', !w[0]); return; }
    say(els[id].querySelector('.word'), w, lang === 'fa' ? 12 : 10);
    els[id].classList.toggle('off', !w[0]);
  }
  // A button that is being pressed keeps its word until it is let go
  const labels = () => { for (const id of ['p', 's', 't', 'c', 'k']) if (!input.gestures.holds(id)) label(id); };

  // ---------- Light ----------
  function press(id, down) {
    const el = els[id];
    clearTimeout(lit[id]?.timer);
    if (down) { lit[id] = { until: clock() + 70 }; el.classList.add('down'); return; }
    const rest = (lit[id]?.until || 0) - clock();                           // a very short tap is still seen
    if (rest > 0) lit[id].timer = setTimeout(() => el.classList.remove('down'), rest); else el.classList.remove('down');
  }
  function draw() {
    const t = clock();
    input.tick(t);
    for (const [id, bar] of Object.entries(bars)) {
      const s = input.gestures.state(id, t), power = s && s.ms > 90 && s.mode === 'a' && mode === 'a' ? powerAt(s.ms) : 0;
      const width = Math.round(power * 34 * 2) / 2;
      if (bar.value !== width) { bar.value = width; bar.setAttribute('width', width); els[id].classList.toggle('loading', width > 0); bar.classList.toggle('over', power > 0.86); }
    }
    if (input.gestures.sprint !== sprint) { sprint = input.gestures.sprint; els.r.classList.toggle('on', sprint); }
    labels();
  }
  const loop = () => { frame = requestAnimationFrame(loop); draw(); };

  // ---------- Fingers ----------
  function moveStick(f, at) {
    const full = TRAVEL[f.on];
    let x = (at.x - f.x) * zoom() / full, y = (at.y - f.y) * zoom() / full;
    const r = Math.hypot(x, y);
    if (r > 1) { x /= r; y /= r; }
    // The knob goes to the ring of the picture while the thumb needs less
    const out = f.on === 'walk' ? 27 : 12;
    knob[f.on].setAttribute('transform', `translate(${(x * out).toFixed(1)} ${(y * out).toFixed(1)})`);
    if (f.on === 'walk') { const d = Math.hypot(x, y) < 0.15 ? 0 : 1; input.walk(x * d, y * d, clock()); }
    else input.stick(x, y, clock());
  }
  on(pad, 'pointerdown', e => {
    if (!place) measure();
    if (!place) return;
    place.r = box(pad);
    const at = point(e), z = zoom(), x = (at.x - place.r.left) * z, y = (at.y - place.r.top) * z, t = clock();
    let id = x < place.half ? 'walk' : hit((x - place.keys[0]) / place.scale + CLUSTER.x, (y - place.keys[1]) / place.scale + CLUSTER.y, place.scale, place.reach);
    if (id === 'k') id = 'skill';
    if (!id || [...fingers.values()].some(f => f.on === id)) return;
    fingers.set(e.pointerId, { on: id, x: at.x, y: at.y });
    try { pad.setPointerCapture(e.pointerId); } catch { /* a finger that is already gone */ }
    if (id === 'walk' || id === 'skill') {
      under(id, x, y);
      svgs[id].classList.add('active');
      if (id === 'skill') input.act(t, () => input.gestures.press(t));
      return;
    }
    press(id, true);
    input.act(t, () => input.gestures.down(id, t));
  });
  on(pad, 'pointermove', e => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    // Every point between two pictures: a fast swipe or a circle is seen whole
    const all = e.getCoalescedEvents?.() || [];
    for (const p of all.length ? all : [e]) {
      const at = point(p), t = clock();
      if (f.on === 'walk' || f.on === 'skill') moveStick(f, at);
      else input.act(t, () => input.gestures.move(f.on, (at.x - f.x) * zoom(), (at.y - f.y) * zoom(), t));
    }
  });
  function lift(e, lost) {
    const f = fingers.get(e.pointerId), t = clock();
    if (!f) return;
    fingers.delete(e.pointerId);
    if (f.on === 'walk' || f.on === 'skill') {
      svgs[f.on].classList.remove('active');
      knob[f.on].removeAttribute('transform');
      put(svgs[f.on], ...place[f.on], ...VIEW[f.on]);
      if (f.on === 'walk') input.walk(0, 0, t);
      else input.act(t, () => { if (lost) input.gestures.cancel('k'); input.live.u = input.live.v = 0; input.gestures.release(t); });
      return;
    }
    press(f.on, false);
    input.act(t, () => lost ? input.gestures.cancel(f.on) : input.gestures.up(f.on, t));
  }
  on(pad, 'pointerup', e => lift(e));
  on(pad, 'pointercancel', e => lift(e, true));
  on(pad, 'lostpointercapture', e => { if (e.target === pad) lift(e, true); });

  // ---------- Keyboard, for a computer ----------
  // WASD runs, the arrows are R3 (O its middle), J pass, U shoot, I through, K cross, L sprint, E and Q with a button are the swipes
  const KEYS = { KeyJ: 'p', Space: 'p', KeyU: 's', KeyI: 't', KeyK: 'c', KeyL: 'r', ShiftLeft: 'r', ShiftRight: 'r' };
  const axis = (a, b) => (keys.has(b) ? 1 : 0) - (keys.has(a) ? 1 : 0);
  const round = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  function key(e) {
    if (e.target.closest?.('input, textarea')) return;
    const c = e.code, down = e.type === 'keydown', t = clock();
    if (!/^(Key[WASDJUIKLOEQ]|Space|Shift(Left|Right)|Arrow(Up|Down|Left|Right))$/.test(c) || e.repeat || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (down === keys.has(c)) return;
    if (down) keys.add(c); else keys.delete(c);
    if (/^Key[WASD]$/.test(c)) return input.walk(...round(axis('KeyA', 'KeyD'), axis('KeyW', 'KeyS')), t);
    if (c.startsWith('Arrow')) return input.stick(...round(axis('ArrowLeft', 'ArrowRight'), axis('ArrowUp', 'ArrowDown')), t);
    if (c === 'KeyO') return input.act(t, () => down ? input.gestures.press(t) : input.gestures.release(t));
    if (c === 'KeyE' || c === 'KeyQ') { if (down) for (const id of ['p', 's', 't', 'c']) input.gestures.swipe(id, c === 'KeyE' ? 'u' : 'n'); return; }
    const id = KEYS[c];
    press(id, down);
    input.act(t, () => { if (down) { input.gestures.down(id, t); if (id !== 'r' && (keys.has('KeyE') || keys.has('KeyQ'))) input.gestures.swipe(id, keys.has('KeyE') ? 'u' : 'n'); } else input.gestures.up(id, t); });
  }
  on(window, 'keydown', key);
  on(window, 'keyup', key);

  // Lost focus, hidden page, turned phone: nothing is kicked and nothing stays pressed
  function release() {
    fingers.clear(); keys.clear();
    for (const [id, el] of Object.entries(els)) { clearTimeout(lit[id]?.timer); el.classList.remove('down'); }
    for (const s of ['walk', 'skill']) { svgs[s].classList.remove('active'); knob[s].removeAttribute('transform'); }
    input.reset(clock());
    measure();
  }
  on(window, 'blur', release);
  on(document, 'visibilitychange', release);
  on(window, 'orientationchange', () => setTimeout(release, 320));          // turned round: the same size, but the camera may be on the other side now
  const watch = new ResizeObserver(release);
  watch.observe(pad);
  $('.walk .small').textContent = lang === 'en' ? 'MOVE' : 'حرکت';
  $('.hub .tiny').textContent = lang === 'en' ? 'SPRINT' : 'سرعت';
  measure(); labels(); loop();

  return {
    /** From the match: {m: mode, w: restart, z: number of restarts} */
    hint(v) {
      if (v.m !== mode) { mode = v.m; input.gestures.setMode(mode); }
      restart = v.w || '';
      if (v.z !== undefined && v.z !== restarts) { restarts = v.z; input.act(clock(), () => input.gestures.calm()); }
      pad.dataset.mode = mode;
      labels();
    },
    destroy() { first = input.gestures.next; cancelAnimationFrame(frame); watch.disconnect(); off(); for (const l of Object.values(lit)) clearTimeout(l.timer); root.innerHTML = ''; },
  };
}
