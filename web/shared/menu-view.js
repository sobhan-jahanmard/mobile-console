import { gameDownloads, installed, label, menuItems, named, packOf, rosterColumns, rosterSlots, title, transferSize, tr } from './labels.js';
import { FIGHTER_MOVES, splitMoves } from '../../controllers/duel/moves.js';
import { PAGES as FOOTBALL } from '../../controllers/football/moves.js';
const GUIDE = ['ember', 'frost', 'shadow', 'kaveh', 'dancer', 'zahhak', 'rostam'];

export function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
const img = (name, cls = '') => `<img class="${cls}" src="/shared/${name}.webp" alt="">`;
const art = (s, name, cls = '') => `<img class="${cls}" src="/games/${s.game.id}/assets/images/${name}.webp" alt="">`;
const mb = n => (n / 1048576).toFixed(1) + ' MB';
const mark = (s, i) => s.cursor === i && !(s.category >= 0) ? 'selected' : '';
// data-tap: what a finger on this item means (touch() in web/host/menu.js) · data-key: the same as that button of the pad
const choices = (s, items = menuItems(s), tap = '') => `<div class="choices">${items.map((t, i) =>
  `<div class="${mark(s, i)}" data-tap="${tap}${i}">${t}</div>`).join('')}</div>`;
const seats = s => [0, 1].map(side => s.players.find(p => p.side === side));
const tags = (which, ready) => which.map((p, i) => p ? `<b class="tag p${i}">${p.cpu ? 'CPU' : 'P' + (i + 1)}${ready(p) ? ' ✓' : ''}</b>` : '').join('');
const networkHint = s => tr(s, 'Connect to Wi-Fi or start a hotspot', 'وای‌فای یا هات‌اسپات را روشن کنید');
const qr = s => s.joinUrl ? `<div class="qr"></div><code dir="ltr">${esc(s.joinUrl)}</code>` : `<p>${networkHint(s)}</p>`;
const badge = (s, id) => {
  const { update, total, done } = s.packs[id];
  return `<em>${update ? label(s, 'update') : '⇩'} <bdi dir="ltr">${mb(total - done)}</bdi></em>`;
};
// The arena with the first two fighters or teams in front of it
const cover = s => `<div class="coverTile">${art(s, s.game.arenas[0].id)}${s.game.characters.slice(0, 2).map(c => art(s, c.id)).join('')}<strong>${named(s, s.game)}</strong></div>`;

function home(s) {
  const genres = tr(s, ['Fighting', 'Racing', 'Football', 'Adventure'], ['مبارزه‌ای', 'مسابقه‌ای', 'فوتبال', 'ماجراجویی']);
  const names = tr(s, ['Home','Library','Recent','Installed','Downloads','Settings'],
    ['خانه','بازی‌ها','اخیر','نصب‌شده','دانلودها','تنظیمات']);
  const recent = s.recent === s.game.id;
  const clock = new Date().toLocaleTimeString(s.lang, { hour: '2-digit', minute: '2-digit' });
  const connect = !s.joinUrl || s.offline ? `<div class="networkHint">${networkHint(s)}</div>` :
    `<div class="tvLink"><b>${tr(s, 'Connect to TV at:', 'اتصال تلویزیون:')}</b><code dir="ltr">${esc(s.joinUrl)}tv</code></div>
     <div class="joinTile" data-tap="invite"><div class="qr"></div><span>${tr(s, 'Scan to join <br>as a controller', 'اسکن برای اتصال دسته')}</span></div>`;
  const focus = s.category >= 0 ? s.category : s.cursor === 0 ? 0 : -1;
  return `<div class="dashboard">
    ${img('wordmark','wordmark')}
    <div class="profile">${img('tools')}${img('avatar')}<bdi>${esc(s.players[0].name)}</bdi>⌄<time>${clock}</time>${img('wifi')}</div>
    <div class="rail">${connect}${choices(s, names.map((text, i) => `<i style="--icon:${i}"></i>${text}`))}</div>
    <div class="shelves">
      <div class="genres">${genres.map((text, i) => `<div class="${focus === i ? 'selected' : ''}" data-tap="genre${i}">
        ${img('genre' + i)}${s.lang === 'fa' ? `<strong>${text}</strong>` : ''}</div>`).join('')}</div>
      <div class="collection">
        <h2>${label(s, recent ? 'recent' : 'library')}<small>${tr(s,'View All','همه بازی‌ها')} ›</small></h2>
        <div class="cards"><div class="${s.category === 4 ? 'selected' : ''}" data-tap="game">${cover(s)}</div>
        ${recent ? '' : [1,2,3].map(i => `<div>${img('preview' + i)}<small>${label(s,'soon')}</small></div>`).join('')}</div>
      </div>
    </div>
    <div class="hints"><b>A</b>${label(s, 'play')}<b>B</b>${label(s,'back')}<b>X</b>${tr(s,'Game Info','اطلاعات بازی')}<b>Y</b>${tr(s,'Options','تنظیمات')}</div>
    </div>`;
}

// ---------------- Kombat: the pages between the game's own menu and the fight ----------------
const colorOf = (s, p) => s.game.characters[p && p.character || 0].color;
// A fighter as large as the page, fading out at the inner side and at the floor. i: which side of the picture
const hero = (c, i, skin = 0, cls = '') => `<div class="hero p${i} ${cls}" style="--c:${c.color}"><img src="${skin ? c.image2 : c.image}" alt=""></div>`;
const plate = (s, c, p, i) => `<div class="plate p${i}"><b>${p.cpu ? 'CPU' : 'P' + p.number}</b><strong>${named(s, c)}${p.skin ? ' II' : ''}</strong></div>`;

function hub(s) {
  const [a, b] = s.game.characters;
  return `${hero(a, 0)}${hero(b || a, 1, b ? 0 : 1)}<div class="middle"><h1 class="logo">${named(s, s.game)}</h1>${choices(s)}</div>`;
}

function lobby(s) {
  const device = p => `<div class="device">${img(p.pad ? 'pad' : 'phone')}<bdi>${esc(p.name)}</bdi></div>`;
  const waiting = s.players.filter(p => p.connected && p.aim === null);
  const slot = i => {
    const p = s.players.find(p => p.aim === i);
    return `<div class="slot p${i} ${p && p.ready ? 'fixed' : ''}" data-tap="${i}"><strong>P${i + 1}</strong>
      ${p ? device(p) : '<span>＋</span>'}<small>${p ? label(s, p.ready ? 'ready' : 'ok') : tr(s, 'Open', 'خالی')}</small></div>`;
  };
  return `<h1>${title(s)}</h1><p>${tr(s, 'Choose a side, then press Ready.', 'سمت خود را انتخاب کنید، سپس آماده را بزنید.')}</p>
    <div class="lobby">${slot(0)}<div class="queue">${waiting.map(device).join('')}</div>${slot(1)}</div>`;
}

function fighters(s) {
  const pair = seats(s), list = s.game.characters;
  const cards = list.map((c, i) => {
    const picks = pair.map(p => p.character === i ? p : null);
    return `<div class="portrait ${picks[0] ? 'blue' : ''} ${picks[1] ? 'gold' : ''} ${installed(s, c) ? '' : 'away'}" style="--c:${c.color}" data-tap="${i}">
      ${art(s, c.id + '-face')}<strong>${named(s, c)}</strong>${tags(picks, p => p.locked)}${installed(s, c) ? '' : badge(s, c.pack)}</div>`;
  }).join('') + '<div class="portrait empty"></div>'.repeat(rosterSlots(s.game) - list.length);
  const cols = rosterColumns(s.game);
  // The second colours show while still choosing: whoever locks a fighter first keeps the first outfit
  const look = pair.map((p, i) => { const o = pair[1 - i]; return { ...p, skin: p.locked ? p.skin : list.length === 1 && !p.cpu && o && !o.cpu ? i : +!!(o && o.locked && o.character === p.character && !o.skin) }; });
  return look.map((p, i) => hero(list[p.character], i, p.skin, p.locked ? 'locked' : '') + plate(s, list[p.character], p, i)).join('') +
    `<div class="middle"><h1>${title(s)}</h1><div class="tiles ${cols > 2 ? 'roster' : ''}" style="--cols:${cols}">${cards}</div></div>`;
}

function arenas(s) {
  const pair = seats(s), list = s.game.characters;
  const solo = pair[1].cpu;
  return pair.map((p, i) => hero(list[p.character], i, p.skin, 'far')).join('') + `<div class="middle"><h1>${solo && s.game.id === 'duel' ? tr(s, 'Choose an arena', 'انتخاب میدان') : title(s)}</h1>
    ${solo || s.game.arenas.length < 2 ? '' : `<p>${tr(s, 'One vote each. One pick wins at random.', 'هر نفر یک رأی؛ یکی از دو رأی به قید قرعه انتخاب می‌شود.')}</p>`}
    <div class="arenaList">${s.game.arenas.map((a, i) => `<div data-tap="${i}" class="${pair.some(p => !p.cpu && p.vote === i) ? 'selected' : ''}">${art(s, a.id)}<strong>${named(s, a)}</strong>
      ${installed(s, a) ? '' : badge(s, a.pack)}
      ${tags(pair.map(p => !p.cpu && p.vote === i ? p : null), p => p.ready)}</div>`).join('')}</div></div>`;
}

// The two fighters face each other while the match loads
function versus(s) {
  const pair = seats(s), list = s.game.characters, arena = s.game.arenas.find(a => a.id === s.arena);
  return pair.map((p, i) => p ? hero(list[p.character], i, p.skin) + plate(s, list[p.character], p, i) : '').join('') +
    `<div class="middle"><b class="vs" dir="ltr">VS</b><h2>${named(s, arena)}</h2><p>${title(s)}</p></div>`;
}

function winner(s) {
  const w = s.results.winner, p = s.players.find(p => w && p.number === w.number);
  const ch = p && s.game.characters[p.character];
  return `${ch ? hero(ch, 0, p.skin) : ''}<div class="middle"><h1>${w ? esc(w.name) + tr(s, ' wins!', ' برنده شد!') : tr(s, 'Draw', 'مساوی')}</h1>
    ${ch ? `<p>${named(s, ch)}${p.skin ? ' II' : ''}</p>` : ''}
    <h2 class="score" dir="ltr">${s.results.scores.map(x => esc(x.score)).join('　:　')}</h2>${choices(s)}</div>`;
}

// Behind those pages: the arena in the dark, lit by the two fighters' colours
const KOMBAT = ['hub', 'online', 'sides', 'characters', 'arenas', 'loading', 'results', 'guide'];
function backdrop(s) {
  if (!KOMBAT.includes(s.screen) || !(s.game && s.game.characters)) return '';
  const pair = ['characters', 'arenas', 'loading'].includes(s.screen) ? seats(s) : [];
  const w = s.screen === 'results' && s.results && s.results.winner && s.players.find(p => p.number === s.results.winner.number);
  const [a, b] = w ? [colorOf(s, w), '#1a2130'] : pair[0] && pair[1] ? pair.map(p => colorOf(s, p)) : s.game.characters.slice(0, 2).map(c => c.color);
  return `<div class="backdrop" style="--a:${a};--b:${b}">${art(s, s.game.arenas[0].id)}</div>`;
}

function content(s) {
  const t = (en, fa) => tr(s, en, fa);
  const heading = `<h1>${esc(title(s))}</h1>`;
  const g = s.game;
  const packName = id => named(s, [g, ...g.characters, ...g.arenas].find(x => x.id === id));
  switch (s.screen) {
    case 'setup': return '';
    case 'hub': return hub(s);
    case 'catalog': return home(s);
    case 'library': case 'installed': case 'recent': {
      const pack = packOf(s, g);
      if (s.screen === 'installed' && !pack.installed && !pack.present || s.screen === 'recent' && !s.recent) return heading + `<p>${label(s, 'empty')}</p>`;
      const ids = gameDownloads(s, g), { total, done } = transferSize(s, ids);
      const more = s.count > 1 ? `<b class="pages" dir="ltr"><i data-key="left">‹</i>${named(s, g)}<i data-key="right">›</i></b>` : '';
      return `${heading}${cover(s)}${more}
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
      const football = g.id === 'football' && FOOTBALL[s.cursor], pages = football ? FOOTBALL.length : GUIDE.length;
      const id = GUIDE[s.cursor], list = football ? football.list : FIGHTER_MOVES[id];
      const col = (part) => `<dl>${part.map(m => m.g ? `<dt class="g">${m[s.lang]}</dt>` : `<dt>${m[s.lang]}</dt><dd dir="ltr">${s.lang === 'fa' && m.ifa || m.i}</dd>`).join('')}</dl>`;
      // Football: two columns of the same length, every row with its small drawing
      const row = m => m.g ? `<dt class="g">${m[s.lang]}</dt>` : `<dt>${m[s.lang]}</dt><dd dir="ltr">${s.lang === 'fa' && m.ifa || m.i}</dd><i>${m.pic}</i>`;
      const half = football ? Math.ceil(list.length / 2) : 0, cut = football && list[half - 1].g ? half - 1 : half;
      const columns = football ? [list.slice(0, cut), list.slice(cut)].map(part => `<dl>${part.map(row).join('')}</dl>`).join('') : splitMoves(list).map(col).join('');
      return `<h1>${football ? football[s.lang] : named(s, g.characters.find(c => c.id === id))}</h1><p>${football ? t('Two halves. The stick aims every pass and shot.', 'دو نیمه. جهت دسته، جهت پاس و شوت است.') : t('Win two rounds. Arrows flip when facing left. L1 needs a full meter. Strings go on only when they hit.', 'دو راند ببرید. رو به چپ، جهت‌ها برعکس می‌شوند. برای L1 نوار باید پر باشد. رشته‌ها فقط با برخورد ادامه پیدا می‌کنند.')}</p>
        <div class="moveCols ${football ? 'ways' : ''}">${columns}</div><b class="pages" dir="ltr"><i data-key="left">‹</i>${s.cursor + 1} / ${pages}<i data-key="right">›</i></b>`;
    }
    case 'gamepads': return heading + img('pad', 'smallPad') + `<p>${t('Pair in the host’s Bluetooth settings. Press a button to join.', 'دسته را در تنظیمات بلوتوث میزبان وصل کنید و یک دکمه بزنید.')}</p>
      <p>${t('Bottom: OK · Right: Back · Start: Pause', 'پایین: تأیید · راست: بازگشت · شروع: توقف')}</p>
      <b>${s.players.filter(p => p.pad && p.connected).map(p => esc(p.name)).join(' · ') || t('No controllers found', 'دسته‌ای پیدا نشد')}</b>`;
    case 'invite': return heading + (s.offline ? `<p>${t('Switch to Wi-Fi or hotspot to invite phones.', 'برای دعوت، حالت وای‌فای یا هات‌اسپات را انتخاب کنید.')}</p>` : qr(s));
    case 'online': {
      const o = s.online || {};
      if (o.incoming) return heading + `<p><b>${esc(o.incoming.from.name)}</b> ${label(s, 'invitedYou')}</p>${choices(s, undefined, 'in')}`;
      if (o.outgoing) return heading + `<p>${label(s, 'waitingReply')} <b>${esc(o.outgoing.name)}</b></p>${choices(s, undefined, 'out')}`;
      if (o.peer) return heading + `<p>${label(s, o.peer.state === 'connected' ? 'connectedWith' : 'connectingPeer')} <b>${esc(o.peer.name)}</b></p>${choices(s, undefined, 'peer')}`;
      if (o.status !== 'ready') {
        const offline = o.status === 'offline' || o.status === 'error';
        return heading + `<p class="onlineStatus">${label(s, offline ? 'onlineOffline' : 'connecting')}</p>`;
      }
      const list = o.players || [];
      if (!list.length) return heading + `<p class="onlineStatus">${label(s, 'onlineEmpty')}</p>`;
      const start = Math.max(0, Math.min(s.cursor - 1, list.length - 3));
      const position = list.length > 3 ? ` · <b class="pages" dir="ltr"><i data-key="up">‹</i>${s.cursor + 1} / ${list.length}<i data-key="down">›</i></b>` : '';
      return heading + `<p>${label(s, 'onlineChoose')}${position}</p><div class="onlineList">${list.slice(start, start + 3).map(p =>
        `<div class="onlineRow ${list[s.cursor] === p ? 'selected' : ''}" data-tap="id${Number(p.id)}"><b dir="auto">${esc(p.name)} <small dir="ltr">#${Number(p.id)}</small></b><em dir="ltr">${p.ping != null ? Math.round(p.ping) + ' ms' : '—'}</em></div>`).join('')}</div>`;
    }
    case 'sides': return lobby(s);
    case 'characters': return fighters(s);
    case 'arenas': return arenas(s);
    case 'loading': return versus(s);
    case 'paused': {
      const middle = heading + (seats(s).some(p => !(p && p.connected)) ? `<p>${t('Reconnect the missing controller to resume.', 'برای ادامه، دسته قطع‌شده را وصل کنید.')}</p>` : '') + choices(s);
      const pair = seats(s), order = s.flip ? [1, 0] : [0, 1];
      return `<div class="pauseGuide">${pauseMoves(s, pair[order[0]], false)}<div class="pauseMid">${middle}</div>${pauseMoves(s, pair[order[1]], true)}</div>`;
    }
    case 'results': return winner(s);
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
    `<dt>${m[s.lang] || m.en}</dt><dd dir="ltr">${s.lang === 'fa' && m.ifa || facing(m.i, right)}</dd>`).join('') + '</dl>';
  return `<div class="side ${right ? 'right' : 'left'}" style="--c:${p.color}"><h3><b>${tag}</b>${esc(named(s, c))}${p.skin ? ' II' : ''}</h3>
    <div class="cols">${(s.game.id === 'football' ? [FOOTBALL[right ? 2 : 0].list] : splitMoves(FIGHTER_MOVES[c.id] || [])).map(col).join('')}</div></div>`;
}

export function layout(s) {
  return `${backdrop(s)}<section class="scene ${s.screen} ${s.game ? 'g-' + s.game.id : ''}" dir="${s.lang === 'en' ? 'ltr' : 'rtl'}">${content(s)}
    ${s.notice ? `<div class="notice">${label(s, s.notice)}</div>` : ''}</section>`;
}
export const players = s => s.screen === 'sides' ? '' : s.players.filter(p => !p.cpu).map(p =>
  `<div class="player ${p.connected ? '' : 'off'}" style="--c:${p.color}"><b>P${p.number}</b><span dir="auto">${esc(p.name)}</span></div>`).join('');
