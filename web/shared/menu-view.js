import { gameDownloads, installed, label, menuItems, named, title, transferSize, tr } from './labels.js';
import { FIGHTER_MOVES, splitMoves } from '../../controllers/duel/moves.js';
const GUIDE = ['ember', 'frost', 'shadow', 'kratos'];

export function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
const img = (name, cls = '') => `<img class="${cls}" src="/shared/${name}.webp" alt="">`;
const art = (name, cls = '') => `<img class="${cls}" src="/games/duel/assets/images/${name}.webp" alt="">`;
const mb = n => (n / 1048576).toFixed(1) + ' MB';
const mark = (s, i) => s.cursor === i && !(s.category >= 0) ? 'selected' : '';
const choices = (s, items = menuItems(s)) => `<div class="choices">${items.map((t, i) =>
  `<div class="${mark(s, i)}">${t}</div>`).join('')}</div>`;
const seats = s => [0, 1].map(side => s.players.find(p => p.side === side));
const tags = (which, ready) => which.map((p, i) => p ? `<b class="tag p${i}">${p.cpu ? 'CPU' : 'P' + (i + 1)}${ready(p) ? ' ✓' : ''}</b>` : '').join('');
const networkHint = s => tr(s, 'Connect to Wi-Fi or start a hotspot', 'وای‌فای یا هات‌اسپات را روشن کنید');
const qr = s => s.joinUrl ? `<div class="qr"></div><code dir="ltr">${esc(s.joinUrl)}</code>` : `<p>${networkHint(s)}</p>`;
const badge = (s, id) => {
  const { update, total, done } = s.packs[id];
  return `<em>${update ? label(s, 'update') : '⇩'} <bdi dir="ltr">${mb(total - done)}</bdi></em>`;
};
const cover = s => `<div class="coverTile">${art('temple')}${art('frost')}${art('ember')}<strong>${named(s, s.game)}</strong></div>`;

function home(s) {
  const genres = tr(s, ['Fighting', 'Racing', 'Football', 'Adventure'], ['مبارزه‌ای', 'مسابقه‌ای', 'فوتبال', 'ماجراجویی']);
  const names = tr(s, ['Home','Library','Recent','Installed','Downloads','Settings'],
    ['خانه','بازی‌ها','اخیر','نصب‌شده','دانلودها','تنظیمات']);
  const recent = s.recent === s.game.id;
  const clock = new Date().toLocaleTimeString(s.lang, { hour: '2-digit', minute: '2-digit' });
  const connect = !s.joinUrl || s.offline ? `<div class="networkHint">${networkHint(s)}</div>` :
    `<div class="tvLink"><b>${tr(s, 'Connect to TV at:', 'اتصال تلویزیون:')}</b><code dir="ltr">${esc(s.joinUrl)}tv</code></div>
     <div class="joinTile"><div class="qr"></div><span>${tr(s, 'Scan to join <br>as a controller', 'اسکن برای اتصال دسته')}</span></div>`;
  const focus = s.category >= 0 ? s.category : s.cursor === 0 ? 0 : -1;
  return `<div class="dashboard">
    ${img('wordmark','wordmark')}
    <div class="profile">${img('tools')}${img('avatar')}<bdi>${esc(s.players[0].name)}</bdi>⌄<time>${clock}</time>${img('wifi')}</div>
    <div class="rail">${connect}${choices(s, names.map((text, i) => `<i style="--icon:${i}"></i>${text}`))}</div>
    <div class="shelves">
      <div class="genres">${genres.map((text, i) => `<div class="${focus === i ? 'selected' : ''}">
        ${img('genre' + i)}${s.lang === 'fa' ? `<strong>${text}</strong>` : ''}</div>`).join('')}</div>
      <div class="collection">
        <h2>${label(s, recent ? 'recent' : 'library')}<small>${tr(s,'View All','همه بازی‌ها')} ›</small></h2>
        <div class="cards"><div class="${s.category === 4 ? 'selected' : ''}">${cover(s)}</div>
        ${recent ? '' : [1,2,3].map(i => `<div>${img('preview' + i)}<small>${label(s,'soon')}</small></div>`).join('')}</div>
      </div>
    </div>
    <div class="hints"><b>A</b>${label(s, 'play')}<b>B</b>${label(s,'back')}<b>X</b>${tr(s,'Game Info','اطلاعات بازی')}<b>Y</b>${tr(s,'Options','تنظیمات')}</div>
    </div>`;
}

function lobby(s) {
  const device = p => `<div class="device">${img(p.pad ? 'pad' : 'phone')}<bdi>${esc(p.name)}</bdi></div>`;
  const waiting = s.players.filter(p => p.connected && p.aim === null);
  const slot = i => {
    const p = s.players.find(p => p.aim === i);
    return `<div class="slot p${i} ${p?.ready ? 'fixed' : ''}"><strong>P${i + 1}</strong>
      ${p ? device(p) : '<span>＋</span>'}<small>${p ? label(s, p.ready ? 'ready' : 'ok') : tr(s, 'Open', 'خالی')}</small></div>`;
  };
  return `<h1>${title(s)}</h1><p>${tr(s, 'Choose a side with the D-pad, then press A.', 'با جهت‌ها سمت خود را انتخاب کنید، سپس تأیید را بزنید.')}</p>
    <div class="lobby">${slot(0)}<div class="queue">${waiting.map(device).join('')}</div>${slot(1)}</div>`;
}

function fighters(s) {
  const pair = seats(s), list = s.game.characters;
  const model = i => {
    const p = pair[i], c = list[p.character];
    return `<div class="model p${i}"><img src="${p.skin ? c.image2 : c.image}" alt="">
      <strong>${named(s, c)}${p.skin ? ' II' : ''}${p.locked ? ' ✓' : ''}</strong></div>`;
  };
  const grid = list.map((c, i) => {
    const picks = pair.map(p => p.character === i ? p : null);
    return `<div class="portrait ${picks[0] ? 'blue' : ''} ${picks[1] ? 'gold' : ''}">
      ${art(c.id + '-face')}${tags(picks, p => p.locked)}${installed(s, c) ? '' : badge(s, c.pack)}</div>`;
  }).join('');
  return `<h1>${title(s)}</h1><div class="selectGrid">${model(0)}<div class="tiles">${grid}</div>${model(1)}</div>`;
}

function arenas(s) {
  const pair = seats(s);
  const solo = pair[1].cpu;
  return `<h1>${solo ? tr(s, 'Choose an arena', 'انتخاب میدان') : title(s)}</h1>
    ${solo || s.game.arenas.length < 2 ? '' : `<p>${tr(s, 'One vote each. One pick wins at random.', 'هر نفر یک رأی؛ یکی از دو رأی به قید قرعه انتخاب می‌شود.')}</p>`}
    <div class="arenaList">${s.game.arenas.map((a, i) => `<div>${art(a.id)}<strong>${named(s, a)}</strong>
      ${installed(s, a) ? '' : badge(s, a.pack)}
      ${tags(pair.map(p => !p.cpu && p.vote === i ? p : null), p => p.ready)}</div>`).join('')}</div>`;
}

function content(s) {
  const t = (en, fa) => tr(s, en, fa);
  const heading = `<h1>${esc(title(s))}</h1>`;
  const g = s.game;
  const packName = id => named(s, [g, ...g.characters, ...g.arenas].find(x => x.id === id));
  switch (s.screen) {
    case 'setup': return '';
    case 'catalog': return home(s);
    case 'library': case 'installed': case 'recent': {
      const pack = s.packs[g.id];
      if (s.screen === 'installed' && !pack.installed && !pack.present || s.screen === 'recent' && !s.recent) return heading + `<p>${label(s, 'empty')}</p>`;
      const ids = gameDownloads(s, g), { total, done } = transferSize(s, ids);
      return `${heading}${cover(s)}
        ${choices(s, [ids.length ? `${label(s, pack.update ? 'update' : done ? 'resume' : 'download')} · ${mb(total - done)}` : label(s, 'play')])}`;
    }
    case 'downloads': {
      const ids = gameDownloads(s, g), { total, done } = transferSize(s, ids);
      return heading + choices(s, [`${named(s, g)}　${ids.length ? '⇩ ' + mb(total - done) : '✓'}`]);
    }
    case 'transfer': {
      const { id, ids, status, update } = s.transfer, { done, total } = transferSize(s, ids);
      if (status === 'confirm') {
        if (update) {
          const { version, target } = s.packs[id];
          return `<h1>${label(s, 'required')}</h1><h2>${packName(id)}</h2>
            <p dir="ltr">${version} → ${target} · ${mb(total - done)}</p>${choices(s)}`;
        }
        const action = label(s, done ? 'resume' : 'download');
        return `<h1>${t(`${action} ${packName(id)}?`, `${action} ${packName(id)}؟`)}</h1>
          <p dir="ltr">${done ? `${mb(done)} / ` : ''}${mb(total)}</p>${choices(s)}`;
      }
      return `${heading}<h2>${packName(id)} · ${label(s, status)}</h2><progress dir="ltr" value="${done}" max="${total}"></progress>
        <p dir="ltr">${Math.floor(done * 100 / total)}%　${mb(done)} / ${mb(total)}</p>${choices(s)}`;
    }
    case 'guide': {
      // هر صفحه حرکات یک مبارز، در دو ستون (هر گروه کامل در یک ستون)
      const id = GUIDE[s.cursor], list = FIGHTER_MOVES[id];
      const col = (part) => `<dl>${part.map(m => m.g ? `<dt class="g">${m[s.lang]}</dt>` : `<dt>${m[s.lang]}</dt><dd dir="ltr">${m.i}</dd>`).join('')}</dl>`;
      return `<h1>${named(s, g.characters.find(c => c.id === id))}</h1><p>${t('Win two rounds. Arrows flip when facing left. L1 needs a full meter. Strings go on only when they hit.', 'دو راند ببرید. رو به چپ، جهت‌ها برعکس می‌شوند. برای L1 نوار باید پر باشد. رشته‌ها فقط با برخورد ادامه پیدا می‌کنند.')}</p>
        <div class="moveCols">${splitMoves(list).map(col).join('')}</div><b dir="ltr">‹　${s.cursor + 1} / ${GUIDE.length}　›</b>`;
    }
    case 'gamepads': return heading + img('pad', 'smallPad') + `<p>${t('Pair in the host’s Bluetooth settings. Press a button to join.', 'دسته را در تنظیمات بلوتوث میزبان وصل کنید و یک دکمه بزنید.')}</p>
      <p>${t('Bottom: OK · Right: Back · Start: Pause', 'پایین: تأیید · راست: بازگشت · شروع: توقف')}</p>
      <b>${s.players.filter(p => p.pad && p.connected).map(p => esc(p.name)).join(' · ') || t('No controllers found', 'دسته‌ای پیدا نشد')}</b>`;
    case 'invite': return heading + (s.offline ? `<p>${t('Switch to Wi-Fi or hotspot to invite phones.', 'برای دعوت، حالت وای‌فای یا هات‌اسپات را انتخاب کنید.')}</p>` : qr(s));
    case 'sides': return lobby(s);
    case 'characters': return fighters(s);
    case 'arenas': return arenas(s);
    case 'loading': return `<div class="arenaSplash">${art(s.arena)}</div><h1>${named(s, g.arenas.find(a => a.id === s.arena))}</h1><p>${title(s)}</p>`;
    case 'paused': {
      const middle = heading + (seats(s).some(p => !p?.connected) ? `<p>${t('Reconnect the missing controller to resume.', 'برای ادامه، دسته قطع‌شده را وصل کنید.')}</p>` : '') + choices(s);
      const pair = seats(s), order = s.flip ? [1, 0] : [0, 1];
      return `<div class="pauseGuide">${pauseMoves(s, pair[order[0]], false)}<div class="pauseMid">${middle}</div>${pauseMoves(s, pair[order[1]], true)}</div>`;
    }
    case 'results': {
      const w = s.results.winner, p = s.players.find(p => p.number === w?.number);
      const ch = p && g.characters[p.character];
      return `<div class="end">${ch ? `<img src="${p.skin ? ch.image2 : ch.image}" alt="">` : ''}
        <div><h1>${w ? esc(w.name) + t(' wins!', ' برنده شد!') : t('Draw', 'مساوی')}</h1>
        <h2 dir="ltr">${s.results.scores.map(x => x.score).join('　:　')}</h2>${choices(s)}</div></div>`;
    }
    default: return heading + choices(s);
  }
}

// The move list of the fighter on one side of the picture while paused. The one on the right faces left, so its
// arrows are turned around: they show the way to push the stick right now.
export const facing = (text, right) => right ? text.replace(/[←→]/g, c => c === '←' ? '→' : '←') : text;
function pauseMoves(s, p, right) {
  const c = p && s.game.characters[p.character];
  if (!c) return '<div class="side"></div>';
  const tag = p.cpu ? 'CPU' : 'P' + p.number;
  const col = part => '<dl>' + part.map(m => m.g ? `<dt class="g">${m[s.lang] || m.en}</dt>` :
    `<dt>${m[s.lang] || m.en}</dt><dd dir="ltr">${facing(m.i, right)}</dd>`).join('') + '</dl>';
  return `<div class="side ${right ? 'right' : 'left'}" style="--c:${p.color}"><h3><b>${tag}</b>${esc(named(s, c))}${p.skin ? ' II' : ''}</h3>
    <div class="cols">${splitMoves(FIGHTER_MOVES[c.id] || []).map(col).join('')}</div></div>`;
}

export function layout(s) {
  return `<section class="scene ${s.screen}" dir="${s.lang === 'en' ? 'ltr' : 'rtl'}">${content(s)}
    ${s.notice ? `<div class="notice">${label(s, s.notice)}</div>` : ''}</section>`;
}
export const players = s => s.screen === 'sides' ? '' : s.players.filter(p => !p.cpu).map(p =>
  `<div class="player ${p.connected ? '' : 'off'}" style="--c:${p.color}"><b>P${p.number}</b><span dir="auto">${esc(p.name)}</span></div>`).join('');
