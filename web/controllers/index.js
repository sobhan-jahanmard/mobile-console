// پوسته‌ی دسته: فقط تصمیم می‌گیره الان کدوم دسته روی صفحه باشه.
//   منوها            → controllers/menu/
//   وسط بازی «x»     → controllers/x/   (اسم پوشه = id بازی)
// هر پوشه index.js و style.css خودش رو داره. قرارداد: controllers/README.md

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
  const loaded = Object.create(null), loading = Object.create(null);
  let ui = null, face = null, faceId = null;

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
    root.replaceChildren();
    face = faceId = null;
  }
  function reset() {
    ui = null;
    unmount();
  }
  function update(s) {
    ui = s;
    const game = s.game?.id;
    load('menu');
    if (game) load(game);               // از همون منو آماده می‌شه تا شروع بازی معطل نمونه
    const id = s.screen === 'game' ? game : 'menu';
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
  }
  load('menu');
  return { update, reset, feel(e) { face?.feel?.(e); } };
}
