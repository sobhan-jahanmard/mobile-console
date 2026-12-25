// پوسته‌ی دسته: فقط تصمیم می‌گیره الان کدوم دسته روی صفحه باشه.
//   منوها            → controllers/menu/
//   وسط بازی «x»     → controllers/x/   (اسم پوشه = id بازی)
// هر پوشه index.js و style.css خودش رو داره. قرارداد: controllers/README.md

//
// بدون تلویزیون (s.tv === false) خود بازی پشت دسته، یا برای بازی‌ای که columns داره بین دو نوار دسته (columns.js)، دیده می‌شه: #stage زیر همه‌ست (بوم میزبان یا ویدیوی مهمان) و
// کلاس phones روی #console ظاهر شفاف دسته‌ها رو روشن می‌کنه (phones.css هر پوشه).

import { columns, fitPicture, insets, SEEN } from './columns.js';

const styled = Object.create(null);
function loadStyle(id) {
  return styled[id] ??= new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/controllers/' + id + '/style.css';
    link.onload = resolve;
    link.onerror = () => { link.remove(); delete styled[id]; reject(new Error('style of controller ' + id)); };
    document.head.append(link);
  });
}

export function createController(actions) {
  const root = document.getElementById('console');
  const stage = document.createElement('div');
  stage.id = 'stage';
  stage.className = 'off';
  root.before(stage);
  const loaded = Object.create(null), loading = Object.create(null);
  let ui = null, face = null, faceId = null, hint = null;

  // ---------- The picture between two strips, for games that ask for it (columns.js) ----------
  const between = game => game?.columns ? columns(stage.clientWidth, stage.clientHeight, insets()) : null;
  let size = '', told = 0;
  function layout() {
    let c = ui?.tv === false && between(ui.game);
    const media = stage.querySelector('canvas,video');
    // Who only watches needs no strips. The host keeps his: he has pause, and his phone draws the picture for the others
    if (c && !actions.host && ui.players.find(p => p.number === ui.number)?.side === null) c = { left: 0, right: 0, w: stage.clientWidth, h: stage.clientHeight };
    for (const el of [stage, root]) el.classList.toggle('columns', !!c);
    if (!c) { size = ''; return; }
    const w = media?.videoWidth || (media?.tagName === 'CANVAS' ? media.width : 0), h = media?.videoHeight || media?.height || 1, p = fitPicture(c, w / (h * SEEN));
    stage.classList.toggle('short', p.h < c.h - 1);
    for (const [name, v] of [['strip-a', c.left], ['strip-b', c.right], ['pic-x', p.x], ['pic-y', p.y], ['pic-w', p.w], ['pic-h', p.h]]) document.documentElement.style.setProperty('--' + name, v + 'px');
    const now = c.w + 'x' + c.h;
    if (size && size !== now) { clearTimeout(told); told = setTimeout(() => actions.resized?.(), 250); }
    size = now;
  }
  new ResizeObserver(layout).observe(stage);
  new MutationObserver(layout).observe(stage, { childList: true, subtree: true, attributes: true, attributeFilter: ['width', 'height'] });
  stage.addEventListener('resize', layout, true);                    // the video of a guest got another shape
  addEventListener('orientationchange', () => setTimeout(layout, 300));

  function load(id) {
    if (loaded[id] || loading[id]) return;
    loading[id] = Promise.all([import('/controllers/' + id + '/index.js'), loadStyle(id)])
      .then(([module]) => { loaded[id] = module; delete loading[id]; if (ui) update(ui); })
      .catch(error => {
        console.error(error);
        setTimeout(() => { delete loading[id]; if (ui) update(ui); }, 1000);
      });
  }
  function unmount() {
    face?.destroy();
    root.querySelector('.face')?.remove();
    face = faceId = null;
  }
  function reset() {
    ui = hint = null;
    stage.className = 'off';
    unmount();
  }
  function update(s) {
    ui = s;
    const game = s.game?.id, phones = s.tv === false;
    if (s.screen !== 'game') hint = null;
    stage.classList.toggle('off', !(phones && ['game', 'paused', 'results'].includes(s.screen)));
    load('menu');
    if (game) load(game);               // از همون منو آماده می‌شه تا شروع بازی معطل نمونه
    layout();
    const id = s.screen === 'game' ? game : 'menu';
    root.classList.toggle('phones', phones || id === 'menu');       // the menu looks the same with and without a TV
    if (!loaded[id]) return;
    const me = s.players.find(p => p.number === s.number);
    if (faceId !== id) {
      unmount();
      const el = document.createElement('section');
      el.className = 'face c-' + id;
      root.append(el);
      face = loaded[id].mount(el, actions);
      faceId = id;
    }
    root.style.setProperty('--player', me.color);
    // در توقف، دسته‌ی بازی می‌تونه یه صفحه‌ی راهنما به دسته‌ی منو بده
    const help = s.screen === 'paused' && me.side !== null && loaded[game]?.pauseHelp?.(s, me) || '';
    face.update(s, me, help);
    if (hint) face.hint?.(hint);        // it may have come before the pad was there
  }
  load('menu');
  return { update, reset, stage, picture: between, finisher(on) { face?.finisher?.(on); }, hint(v) { hint = v; if (ui?.screen === 'game') face?.hint?.(v); }, feel(e) { face?.feel?.(e); }, askFriend() { face?.askFriend?.(); }, editName() { face?.editName?.(); }, stats(text) { face?.stats?.(text); } };
}
