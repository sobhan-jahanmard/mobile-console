// دسته‌ی منو: خود منو (همون HTML تلویزیون) روی گوشیه و با لمس انتخاب می‌شه؛ کنارش فقط تأیید و بازگشت.
// با تلویزیون و بی تلویزیون یکیه. ظاهر: style.css و /shared/menu.css
import { haptic, icon, ICONS, listeners, tap } from '../kit.js';
import { voiceButton, voiceHtml } from '../voice.js';
import { blocked, label, okLabel, tr } from '/shared/labels.js';
import { layout, players } from '/shared/menu-view.js';
import { qrSvg } from '/shared/qr.js';
import { createStages } from '/shared/stage.js';

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyY: 'options',
  Enter: 'ok', Space: 'ok', KeyJ: 'ok', KeyK: 'back', Backspace: 'back', Escape: 'back', KeyP: 'pause',
};

export function mount(root, { host = false, navigate, rename, setLobbyAddress, addFriend, toggleStats, voice }) {
  root.innerHTML = `
    <div id="view" hidden></div>
    <div id="nav" dir="ltr">
      <button class="round a" data-key="ok"><span class="cap"><b>A</b><span id="action">تأیید</span></span></button>
      <button class="round b" data-key="back"><span class="cap"><b>B</b><span>بازگشت</span></span></button>
    </div>
    <header>
      <button id="identity" aria-label="تغییر نام" dir="ltr"><strong id="number"></strong><span id="name" dir="auto"></span>${icon(ICONS.edit)}</button>
      <div id="tools">
        ${voiceHtml}
        <button id="statsBtn" aria-label="نمایش FPS و تأخیر روی تلویزیون" hidden>${icon(ICONS.stats)}<span>ms</span></button>
        <button id="fs" aria-label="تمام‌صفحه"></button>
      </div>
    </header>
    <div id="address"></div>
    <div id="help" hidden></div>
    <div id="homeTip" hidden><div><p id="homeText"></p><button type="button" id="homeOk"></button></div></div>
    <div id="edit" hidden>
      <form><label for="newName">نام بازیکن</label>
        <input id="newName" dir="auto" maxlength="${host ? 20 : 12}" autocomplete="off" autocapitalize="none" spellcheck="false">
        <label id="lobbyField" hidden><span></span>
          <input id="lobbyAddress" dir="ltr" inputmode="url" autocapitalize="none" spellcheck="false" autocomplete="off" maxlength="256">
        </label>
        <div><button id="save">ذخیره</button><button type="button" id="cancel">انصراف</button></div>
      </form>
    </div>
    <div id="friend" hidden>
      <form><label for="friendCode"></label>
        <input id="friendCode" dir="ltr" autocapitalize="none" spellcheck="false" autocomplete="off" maxlength="2000">
        <div><button id="friendAdd"></button><button type="button" id="friendCancel"></button></div>
      </form>
    </div>`;
  const $ = id => root.querySelector('#' + id);
  const { on, off } = listeners();
  let screenName = '', shownHelp = '', shownView = '';

  function send(key) {
    if (!$('edit').hidden || !$('friend').hidden) return;
    if (key === 'pause' ? screenName !== 'paused' : $('nav').hidden) return;
    haptic();
    navigate(key);
  }

  // ---------- لمس خود منو ----------
  // هر چیز قابل لمس data-tap (یا data-key) داره. موقع لمس ممکنه منو دوباره کشیده بشه، پس خود مقدار مقایسه می‌شه نه عنصر.
  const target = el => { const at = el?.closest?.('#view [data-tap],#view [data-key],#help [data-tap]'); return at && { at, key: at.dataset.key || 'tap:' + at.dataset.tap }; };
  let held = null;
  const lift = () => { root.querySelector('#view .pressed,#help .pressed')?.classList.remove('pressed'); held = null; };
  for (const part of [$('view'), $('help')]) on(part, 'pointerdown', e => {
    const hit = !held && target(e.target);
    if (!hit) return;
    held = { id: e.pointerId, key: hit.key };
    hit.at.classList.add('pressed');
  });
  on(window, 'pointerup', e => {
    if (held?.id !== e.pointerId) return;
    const { key } = held, same = target(document.elementFromPoint(e.clientX, e.clientY))?.key === key;
    lift();
    if (same) send(key);
  });
  on(window, 'pointercancel', e => { if (held?.id === e.pointerId) lift(); });
  // ---------- The fighters on their stages turn under the finger ----------
  // The host gets every new view as 'turn<side>:<view>' and tells the other screens. Somebody who only watches turns them here alone
  const stages = createStages($('view'));
  let spin = null, turnSent = 0, turnTimer = 0;
  function tellTurn() {
    clearTimeout(turnTimer);
    if (!spin || spin.turn === null || $('nav').hidden) return;
    const wait = turnSent + 50 - performance.now();
    if (wait > 0) { turnTimer = setTimeout(tellTurn, wait); return; }
    turnSent = performance.now();
    navigate(`turn${spin.side}:${spin.turn}`);
    spin.turn = null;
  }
  on($('view'), 'pointerdown', e => {
    const el = !spin && e.target.closest('[data-stage]');
    if (!el) return;
    const turned = innerHeight > innerWidth, box = el.getBoundingClientRect();
    spin = { id: e.pointerId, side: +el.dataset.stage, turned, from: turned ? e.clientY : e.clientX, wide: turned ? box.height : box.width, turn: null };
    stages.hold(spin.side);
  });
  on(window, 'pointermove', e => {
    if (spin?.id !== e.pointerId) return;
    const turn = stages.drag(spin.side, ((spin.turned ? e.clientY : e.clientX) - spin.from) / spin.wide);
    if (turn !== null) { spin.turn = turn; tellTurn(); }
  });
  for (const type of ['pointerup', 'pointercancel']) on(window, type, e => {
    if (spin?.id !== e.pointerId) return;
    turnSent = 0; tellTurn();                                  // the last view at once
    if (!$('nav').hidden) stages.release(spin.side);
    spin = null;
  });

  // ---------- A long list in the help of a game (.movePage) ----------
  // Moved by hand: the pages of the console switch off the browser's own touches (web/c/ctrl.js, shell.css)
  let drag = null, glide = 0;
  const page = () => $('help').querySelector('.movePage');
  const showMore = () => { const el = page(); el?.classList.toggle('more', el.scrollTop + el.clientHeight < el.scrollHeight - 4); };
  on($('help'), 'pointerdown', e => {
    const el = !drag && e.target.closest('.movePage');
    if (!el) return;
    cancelAnimationFrame(glide);
    drag = { id: e.pointerId, el, y: e.clientY, x: e.clientX, at: performance.now(), speed: 0 };
  });
  on(window, 'pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    // A phone held upright: the page is turned a quarter (layout() in controllers/index.js), and so is the finger's way
    const turned = innerHeight > innerWidth, by = turned ? e.clientX - drag.x : drag.y - e.clientY, now = performance.now();
    drag.el.scrollTop += by;
    drag.speed = drag.speed * .6 + by / Math.max(1, now - drag.at) * .4;
    Object.assign(drag, { x: e.clientX, y: e.clientY, at: now });
    showMore();
  });
  for (const type of ['pointerup', 'pointercancel']) on(window, type, e => {
    if (drag?.id !== e.pointerId) return;
    let { el, speed, at } = drag, last = performance.now();
    drag = null;
    if (last - at > 80) return;
    const run = now => {                                      // goes on a little, like every list on a phone
      el.scrollTop += speed * (now - last);
      speed *= .994 ** (now - last);
      last = now;
      showMore();
      if (Math.abs(speed) > .03) glide = requestAnimationFrame(run);
    };
    glide = requestAnimationFrame(run);
  });
  root.querySelectorAll('.round').forEach(el => tap(el, () => send(el.dataset.key)));
  on(window, 'keydown', e => {
    if (!$('edit').hidden) {
      if (e.code === 'Escape') closeEdit();
      return;
    }
    if (!$('friend').hidden) {
      if (e.code === 'Escape') closeFriend();
      return;
    }
    const key = KEYS[e.code];
    if (!key) return;
    e.preventDefault();
    if (!e.repeat) send(key);
  });

  // ---------- اسم بازیکن ----------
  function closeEdit() {
    $('lobbyAddress').blur();
    $('newName').blur();
    $('edit').hidden = true;
  }
  function save() {
    const address = $('lobbyAddress');
    if (!$('lobbyField').hidden && !setLobbyAddress(address.value.trim())) {
      address.setCustomValidity(root.dir === 'rtl' ? 'آدرس سرور را بررسی کنید' : 'Check the server address');
      address.reportValidity();
      return;
    }
    const input = $('newName'), name = input.value.trim(), wrong = name && rename(name);      // what is wrong with it, on the host phone
    if (wrong) { input.setCustomValidity(wrong); input.reportValidity(); return; }
    closeEdit();
  }
  function editName() {
    const field = $('lobbyField');
    field.hidden = !setLobbyAddress || !['online', 'multi'].includes(screenName) || new URLSearchParams(location.search).has('online');
    if (!field.hidden) {
      field.querySelector('span').textContent = root.dir === 'rtl' ? 'سرور بازی (اختیاری)' : 'Lobby server (optional)';
      $('lobbyAddress').value = localStorage.getItem('mc.onlineUrl') || '';
      $('lobbyAddress').placeholder = root.dir === 'rtl' ? 'خودکار' : 'Automatic';
    }
    $('edit').hidden = false;
    $('newName').value = $('name').textContent;
    $('newName').setCustomValidity('');
    $('newName').focus();
    $('newName').select();
  }
  tap($('identity'), editName);
  on($('newName'), 'input', () => $('newName').setCustomValidity(''));
  on($('lobbyAddress'), 'input', () => $('lobbyAddress').setCustomValidity(''));
  tap($('cancel'), closeEdit);
  tap($('save'), save);
  root.querySelector('form').onsubmit = e => { e.preventDefault(); save(); };

  // ---------- A friend's username, or a code without a server (Multiplayer, only on the host phone) ----------
  // addFriend returns what is wrong with it, or ''
  function closeFriend() { $('friendCode').blur(); $('friend').hidden = true; }
  function askFriend() {
    $('friend').hidden = false;
    $('friendCode').value = '';
    $('friendCode').setCustomValidity('');
    $('friendCode').focus();
  }
  function saveFriend() {
    const wrong = addFriend($('friendCode').value);
    if (!wrong) return closeFriend();
    $('friendCode').setCustomValidity(wrong);
    $('friendCode').reportValidity();
  }
  on($('friendCode'), 'input', () => $('friendCode').setCustomValidity(''));
  tap($('friendCancel'), closeFriend);
  tap($('friendAdd'), saveFriend);
  root.querySelector('#friend form').onsubmit = e => { e.preventDefault(); saveFriend(); };

  // ---------- ابزارها ----------
  const showVoice = voiceButton($('voice'), voice);
  if (host && toggleStats) {
    $('statsBtn').hidden = false;
    tap($('statsBtn'), toggleStats);
  }
  const doc = document.documentElement;
  const fullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;
  const updateFs = () => { $('fs').innerHTML = icon(fullscreen() ? ICONS.shrink : ICONS.expand); };
  // No browser on iPhone can show a page full screen: Apple makes them all use Safari's engine, which allows it only for
  // videos (some even have the method, which then does nothing). A page opened from the home screen runs without any
  // browser bars (manifest.json and apple-mobile-web-app-capable in /c/index.html), so there the button explains that.
  const iphone = /iPhone|iPod/.test(navigator.userAgent);
  const native = !iphone && !!(doc.requestFullscreen || doc.webkitRequestFullscreen) &&
    (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
  $('fs').hidden = !!window.AndroidBridge || standalone || !(native || iphone && !host);
  tap($('homeOk'), () => { $('homeTip').hidden = true; });
  tap($('fs'), async () => {
    if (!native) { $('homeTip').hidden = false; return; }
    try {
      if (fullscreen()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else {
        await (doc.requestFullscreen || doc.webkitRequestFullscreen).call(doc);
        await screen.orientation?.lock?.('landscape');
      }
    } catch { /* Some browsers disallow orientation lock. */ }
  });
  // Where the Share button is: Safari's bottom bar, Chrome's address bar, or the menu in other browsers
  function homeSteps(t) {
    const ua = navigator.userAgent, share = '<b>' + t('Share', 'اشتراک‌گذاری') + '</b> <span dir="ltr">⬆︎</span>';
    const where = /CriOS/.test(ua) ? t(`tap ${share} at the right of the address bar`, `در Chrome دکمه‌ی ${share} کنار نوار آدرس را بزنید`)
      : /FxiOS|EdgiOS|OPiOS/.test(ua) ? t(`open the browser menu and tap ${share}`, `منوی مرورگر را باز کنید و ${share} را بزنید`)
      : t(`tap ${share} in Safari's bottom bar`, `در Safari دکمه‌ی ${share} پایین صفحه را بزنید`);
    return t(`iPhone does not let any browser show a page full screen. To play without the browser bars, ${where}, choose <b>Add to Home Screen</b>, then open Consolak from the home screen.`,
      `آیفون به هیچ مرورگری اجازه‌ی تمام‌صفحه نمی‌دهد. برای بازی بدون نوارهای مرورگر، ${where}، <b>افزودن به صفحه اصلی</b> (Add to Home Screen) را انتخاب کنید و کنسولک را از صفحه اصلی باز کنید.`);
  }
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) on(document, type, updateFs);
  updateFs();

  function showView(s) {
    const on = !!s.game && s.screen !== 'boot';
    $('view').hidden = !on;
    if (!on) return;
    const html = layout(s) + '<div class="players">' + players(s) + '</div>';
    root.dataset.screen = s.screen;
    if (html === shownView) return stages.show(s.players);
    $('view').innerHTML = shownView = html;
    stages.show(s.players);
    const qr = root.querySelector('#view .qr');
    if (qr && s.joinUrl) qrSvg(s.joinUrl).then(svg => { qr.innerHTML = svg; }).catch(console.error);
  }

  function update(s, me, help) {
    screenName = s.screen;
    const seated = me.side !== null, paused = s.screen === 'paused';
    const watching = !seated && (['characters', 'arenas', 'loading'].includes(s.screen) || paused && !host);
    const busy = watching || s.screen === 'loading';
    const t = (en, fa) => tr(s, en, fa);
    root.dir = s.lang === 'en' ? 'ltr' : 'rtl';
    root.dataset.screen = s.screen;
    showView(s);
    showVoice(s);
    $('nav').hidden = busy;
    root.classList.toggle('with-help', !!help);
    $('help').hidden = !help;
    if (help !== shownHelp) { $('help').innerHTML = shownHelp = help; cancelAnimationFrame(glide); showMore(); }
    $('statsBtn').classList.toggle('on', !!s.stats);
    $('identity').disabled = paused;
    if (paused) closeEdit();
    if (s.screen !== 'multi') closeFriend();
    $('name').textContent = me.name;
    $('number').textContent = 'P' + me.number;
    $('address').textContent = watching && !host ? label(s, 'spectator') : '';
    $('action').textContent = okLabel(s);
    root.querySelector('.b .cap span').textContent = label(s, 'back');
    root.querySelector('.round.b').style.visibility = blocked(s) ? 'hidden' : '';
    $('identity').ariaLabel = t('Rename', 'تغییر نام');
    $('fs').ariaLabel = t('Fullscreen', 'تمام‌صفحه');
    $('statsBtn').ariaLabel = t('Show FPS and latency', 'نمایش نرخ فریم و تأخیر');
    $('save').textContent = t('Save', 'ذخیره');
    $('cancel').textContent = t('Cancel', 'انصراف');
    $('homeText').innerHTML = homeSteps(t);
    $('homeOk').textContent = t('OK', 'باشه');
    root.querySelector('label').textContent = host ? t('Username', 'نام کاربری') : t('Player name', 'نام بازیکن');
    root.querySelector('#friend label').textContent = s.server ? t('Your friend’s username', 'نام کاربری دوستتان') : t('Paste your friend’s whole message here', 'کل پیام دوستتان را اینجا بچسبانید');
    $('friendAdd').textContent = s.server ? t('Invite', 'دعوت') : t('Continue', 'ادامه');
    $('friendCancel').textContent = t('Cancel', 'انصراف');
  }
  return { update, askFriend, editName, destroy: off };
}
