import { cover, friendOf, GRAPHICS, HOME, itemLabel, label, menuKeys, named, okLabel, PARTS, partOf, rosterColumns, rosterRows, SIZES, title, tr } from './labels.js';
import { FIGHTER_MOVES, MOVE_TABS, movePage } from '../../controllers/duel/moves.js';
import { stand } from './stage.js';
import { PAGES as FOOTBALL } from '../../controllers/football/moves.js';

export function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
const img = (name, cls = '') => `<img class="${cls}" src="/shared/${name}.webp" alt="">`;
const picture = (g, name) => `<img src="/games/${g.id}/assets/images/${name}.webp" alt="">`;
const art = (s, name) => picture(s.game, name);
const mb = n => (n / 1048576).toFixed(1) + ' MB';
// Small line drawings (24 x 24)
const PATHS = {
  phone: 'M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3ZM11 18h2',
};
const icon = key => `<i class="ico"><svg viewBox="0 0 24 24"><path d="${PATHS[key]}"/></svg></i>`;
// data-tap: what a finger on this item means (touch() in web/host/menu.js) · data-key: the same as that button of the pad
// value(key): a word at the end of the line, what is set now
const choices = (s, tap = '', value = () => '') => `<div class="choices">${menuKeys(s).map((key, i) =>
  `<div class="${s.cursor === i ? 'selected' : ''}" data-tap="${tap}${i}"><span>${itemLabel(s, key)}</span>${value(key) ? `<em>${value(key)}</em>` : ''}</div>`).join('')}</div>`;
const seats = s => [0, 1].map(side => s.players.find(p => p.side === side));
const tags = (which, ready) => which.map((p, i) => p ? `<b class="tag p${i}">${p.cpu ? 'CPU' : 'P' + (i + 1)}${ready(p) ? ' ✓' : ''}</b>` : '').join('');
const networkHint = s => tr(s, 'Connect to Wi-Fi or start a hotspot', 'وای‌فای یا هات‌اسپات را روشن کنید');
const qr = s => s.joinUrl ? `<div class="qr"></div><code dir="ltr">${esc(s.joinUrl)}</code>` : `<p>${networkHint(s)}</p>`;

// A game's place with its first two fighters or teams in front of it
const tile = (s, g) => `<div class="coverTile">${picture(g, g.arenas[0].id)}${(g.characters.length > 1 ? cover(g).map(c => c.id) : [g.characters[0].id, g.characters[0].id + '2'])
  .map(id => picture(g, id)).join('')}<strong>${named(s, g)}</strong></div>`;

function home(s) {
  const names = tr(s, ['Home', 'Settings'], ['خانه', 'تنظیمات']);
  const clock = new Date().toLocaleTimeString(s.lang, { hour: '2-digit', minute: '2-digit' });
  const on = i => s.cursor === i ? 'selected' : '', count = s.games.length;
  // A TV: with a cable, or its browser on the same network. s.display: the one that is connected now. The code needs the network
  const address = s.joinUrl ? `<code dir="ltr">${esc(s.joinUrl)}tv</code>` : '';
  const connect = `<div class="tvLink ${s.display ? 'on' : ''}"><b>${s.display ? tr(s, 'TV connected ✓', 'تلویزیون وصل است ✓') : tr(s, 'Connect to TV', 'اتصال به تلویزیون')}</b>${
    s.display === 'hdmi' ? '<span dir="ltr">HDMI</span>' : s.display ? address : `<span dir="auto">${address ? tr(s, 'HDMI, or open:', 'با HDMI یا آدرس:') : tr(s, 'with HDMI', 'با کابل HDMI')}</span>${address}`}</div>` +
    (!s.joinUrl ? '' : `<div class="joinTile ${on(count + HOME.indexOf('invite'))}" data-tap="invite"><div class="qr"></div><span>${tr(s, 'Scan to join <br>as a controller', 'اسکن برای اتصال دسته')}</span></div>`);
  // Four cards fit. With more games the row moves along with the selection.
  const first = Math.max(0, Math.min(s.index - 2, count - 4));
  const cards = s.games.map((g, i) => `<div class="gameCard g-${g.id} ${on(i)}" data-tap="game${i}">${tile(s, g)}</div>`)
    .concat([1, 2, 3].map(i => `<div>${img('preview' + i)}<small>${label(s, 'soon')}</small></div>`)).slice(first, first + 4);
  return `<div class="dashboard">
    ${img('wordmark', 'wordmark')}
    <div class="profile">${img('tools')}${img('avatar')}<bdi>${esc(s.players[0].name)}</bdi>⌄<time>${clock}</time>${img('wifi')}</div>
    <div class="rail">${connect}<div class="choices">${names.map((text, i) => `<div class="${on(count + i)}" data-tap="${HOME[i]}"><i style="--icon:${i * 5}"></i>${text}</div>`).join('')}</div></div>
    <div class="shelves"><h2>${label(s, 'catalog')}</h2><div class="cards">${cards.join('')}</div></div>
    <div class="hints"><b>A</b>${label(s, 'play')}<b>B</b>${label(s, 'back')}<b>Y</b>${label(s, 'settings')}</div>
    </div>`;
}
// Before a game: how good its picture should be. host/hardware.js knows what this phone can take.
function video(s) {
  const v = s.video || {}, t = (en, fa) => tr(s, en, fa);
  const row = (id, list, at) => `<div class="pick ${s.cursor === at ? 'selected' : ''}"><h2>${label(s, id)}</h2><div>${list.map((value, i) =>
    `<div class="${s[id] === value && !v.checking ? 'chosen' : ''}" data-tap="${id}${i}"><b dir="auto">${label(s, value) || value}</b><small>${label(s, 'about.' + value)}</small>${
      v[id] === value ? `<em>${label(s, 'recommended')}</em>` : ''}</div>`).join('')}</div></div>`;
  return `<h1>${named(s, s.game)}</h1>
    <p class="phoneName ${v.checking ? 'checking' : ''}">${icon('phone')}${v.checking ? label(s, 'checkingPhone') : `<bdi dir="ltr">${esc(v.name || t('This phone', 'این گوشی'))}</bdi>`}</p>
    ${row('gfx', GRAPHICS, 0)}${row('res', SIZES, 1)}
    <p>${t(`Choose, then press ${okLabel(s)}.`, `انتخاب کنید، سپس «${okLabel(s)}» را بزنید.`)}</p>`;
}

// ---------------- Kombat: the pages between the game's own menu and the fight ----------------
// A fighter as large as the page, fading out at the inner side and at the floor. i: which side of the picture
const hero = (c, i, skin = 0, cls = '') => `<div class="hero p${i} ${cls}" style="--c:${c.color}"><img src="${skin ? c.image2 : c.image}" alt=""></div>`;
const plate = (s, c, p, i) => `<div class="plate p${i}"><b>${p.cpu ? 'CPU' : 'P' + p.number}</b><strong>${named(s, c)}${p.skin ? ' II' : ''}</strong></div>`;

function hub(s) {
  const [a, b] = cover(s.game);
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

// The seal of what is Pro (fighters, and playing online with friends or anyone): a golden star with twelve points and one border
const STAR = Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 39.5 : 46, a = i * Math.PI / 12; return `${(50 + r * Math.sin(a)).toFixed(1)},${(50 - r * Math.cos(a)).toFixed(1)}`; }).join(' ');
const PRO = `<svg class="proSeal" viewBox="0 0 100 100"><defs><linearGradient id="proGold" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff0a6"/><stop offset=".45" stop-color="#f6c63c"/><stop offset="1" stop-color="#c98a12"/></linearGradient></defs>
  <polygon points="${STAR}" fill="url(#proGold)" stroke="#6b3f0a" stroke-width="5" stroke-linejoin="round"/><text x="50" y="62" text-anchor="middle">Pro</text></svg>`;

function fighters(s) {
  const pair = seats(s), list = s.game.characters;
  const card = i => {
    if (i === null) return '<div class="portrait empty"></div>';
    const c = list[i];
    const picks = pair.map(p => p.character === i ? p : null);
    return `<div class="portrait ${picks[0] ? 'blue' : ''} ${picks[1] ? 'gold' : ''}" style="--c:${c.color}" data-tap="${i}">
      ${art(s, c.id + '-face')}<strong>${named(s, c)}</strong>${tags(picks, p => p.locked)}</div>`;
  };
  const cols = rosterColumns(s.game), { free, pro } = rosterRows(s.game);
  const cards = rows => [].concat(...rows).filter(i => i !== null || cols > 2).map(card).join('');
  // The second colours show while still choosing: whoever locks a fighter first keeps the first outfit
  const look = pair.map((p, i) => { const o = pair[1 - i]; return { ...p, skin: p.locked ? p.skin : list.length === 1 && !p.cpu && o && !o.cpu ? i : +!!(o && o.locked && o.character === p.character && !o.skin) }; });
  // Whole on a stage, to be turned around (stage.js), where the game has such pictures
  return look.map((p, i) => { const c = list[p.character], name = plate(s, c, p, i), cls = p.locked ? 'locked' : '';
    return c.stand ? stand(s.game, c, i, p.skin, cls, name) : hero(c, i, p.skin, cls) + name; }).join('') +
    `<div class="middle"><h1>${title(s)}</h1><div class="tiles ${cols > 2 ? 'roster' : ''}" style="--cols:${cols};--rows:${free.length + pro.length}">${cards(free)}${pro.length ? `<div class="proRows">${cards(pro)}${PRO}</div>` : ''}</div></div>`;
}

function arenas(s) {
  const pair = seats(s), list = s.game.characters;
  const solo = pair[1].cpu;
  return pair.map((p, i) => hero(list[p.character], i, p.skin, 'far')).join('') + `<div class="middle"><h1>${solo && s.game.id === 'duel' ? tr(s, 'Choose an arena', 'انتخاب میدان') : title(s)}</h1>
    ${solo || s.game.arenas.length < 2 ? '' : `<p>${tr(s, 'One vote each. One pick wins at random.', 'هر نفر یک رأی؛ یکی از دو رأی به قید قرعه انتخاب می‌شود.')}</p>`}
    <div class="arenaList">${s.game.arenas.map((a, i) => `<div data-tap="${i}" class="${pair.some(p => !p.cpu && p.vote === i) ? 'selected' : ''}">${art(s, a.id)}<strong>${named(s, a)}</strong>
      ${tags(pair.map(p => !p.cpu && p.vote === i ? p : null), p => p.ready)}</div>`).join('')}</div></div>`;
}

// ---------------- Kombat's Multiplayer: this Wi-Fi, friends, or anyone ----------------
const dashed = code => String(code || '').replace(/(.{4})(?=.)/g, '$1-');
const button = (s, key, more = '') => `<div class="${menuKeys(s)[s.cursor] === key ? 'selected' : ''}" data-tap="${esc(key)}"><span>${label(s, key)}</span>${more ? `<em>${more}</em>` : ''}</div>`;
// Voice chat says what this player picked, and under the list what it takes
const buttons = s => { const keys = menuKeys(s), voice = keys.includes('voice'); return `<div class="choices">${keys.map(key =>
  button(s, key, key === 'voice' ? `<span class="switch ${s.online.voice ? 'on' : ''}">${label(s, s.online.voice ? 'voiceOn' : 'voiceOff')}</span>` : '')).join('')}</div>${voice ? `<p class="voiceHint">${label(s, 'voiceHint')}</p>` : ''}`; };
// Three rows fit. With more the list moves along with the selection, and the arrows say so
function rows(s, list) {
  const at = list.findIndex(r => menuKeys(s)[s.cursor] === r.key), first = at < 0 ? Math.max(0, list.length - 3) : Math.max(0, Math.min(at - 1, list.length - 3));
  const sel = key => menuKeys(s)[s.cursor] === key ? 'selected' : '';
  return `<div class="onlineList ${first > 0 ? 'up' : ''} ${list.length > first + 3 ? 'down' : ''}">${list.slice(first, first + 3).map(r =>
    `<div class="onlineRow ${sel(r.key)} is-${r.state}" data-tap="${esc(r.key)}"><b dir="auto">${esc(r.name)}</b><em dir="auto">${r.note}</em></div>`).join('')}</div>`;
}
function multi(s) {
  const o = s.online || {}, tab = s.tab || 0, heading = `<h1>${title(s)}</h1>`, say = (key, cls = '') => `<p class="onlineStatus ${cls}">${label(s, key)}</p>`;
  if (o.found) return heading + `<p>${label(s, 'opponentFound')}</p><h2 class="opponent"><bdi>${esc(o.found.name)}</bdi></h2>${say(o.found.mine ? 'waitAccept' : 'bothAccept')}${buttons(s)}`;
  if (o.incoming) return heading + `<p><b>${esc(o.incoming.from.name)}</b> ${label(s, 'invitedYou')}</p>${buttons(s)}`;
  if (o.outgoing) return heading + `<p>${label(s, 'waitingReply')} <b>${esc(o.outgoing.name)}</b></p>${buttons(s)}`;
  if (o.peer) return heading + `<p>${label(s, o.peer.state === 'connected' ? 'connectedWith' : 'connectingPeer')} <b>${esc(o.peer.name)}</b></p>${buttons(s)}`;
  if (o.failed) return heading + `<p>${label(s, 'noDirect')} <b>${esc(o.failed.name)}</b></p>${say('noDirectHint')}${buttons(s)}`;
  if (o.page) {
    const who = o.page.kind === 'request' ? o.requests.find(r => r.code === o.page.code) : friendOf(s, o.page.code);
    return heading + `<p><b>${esc(who && who.name || dashed(o.page.code))}</b> ${label(s, o.page.kind === 'request' ? 'wantsFriend' : 'state.' + (who ? who.state : 'offline'))}</p>${buttons(s)}`;
  }
  if (o.swap) return heading + (o.swap.making ? `<div class="radar on"><i></i><i></i><i></i></div>` + say('codeMaking') :
    `${o.swap.name ? `<h2>${esc(o.swap.name)}</h2>` : ''}<p>${label(s, o.swap.role === 'host' ? 'codeSent' : 'codeReply')}</p>${say('codeStay')}${buttons(s)}`);
  const tabs = `<div class="tabs">${[0, 1, 2].map(i => `<div class="${i === tab ? 'open' : ''}" data-tap="tab${i}">${label(s, 'tab' + i)}${i ? PRO : ''}</div>`).join('')}</div>`;
  const server = o.status === 'ready' ? '' : say(o.status === 'connecting' ? 'connecting' : 'onlineOffline');
  let body;
  if (tab && s.net) {
    body = `<div class="radar ${s.net === 'checking' ? 'on' : ''}"><i></i><i></i><i></i></div>` + (s.net === 'checking' ? say('netChecking') : `<p>${label(s, 'needsNet')}</p><div class="pair">${button(s, 'retry')}</div>`);
  } else if (tab === 1 && !s.server) {
    body = `<p class="how">${label(s, 'codeHow')}</p>` + say('codeOnce') + `<div class="pair">${button(s, 'makeInvite')}${button(s, 'enterCode')}</div>`;
  } else if (tab === 1) {
    const list = (o.requests || []).map(r => ({ key: 'rq-' + r.code, name: r.name, state: 'request', note: label(s, 'wantsFriend') }))
      .concat((o.friends || []).map(f => ({ key: 'fr-' + f.code, name: f.name || dashed(f.code), state: f.state, note: label(s, 'state.' + f.state) })));
    body = (server || `<p class="onlineStatus">${label(s, 'yourName')}: <code dir="auto">${esc((s.players.find(p => p.local) || {}).name || '')}</code></p>`) + (list.length ? rows(s, list) : say('noFriends', 'empty')) +
      `<div class="pair">${button(s, 'inviteUser')}${button(s, 'shareName')}</div>`;
  } else if (tab === 2 && !s.server) {
    body = `<div class="radar"><i></i><i></i><i></i></div><h2 class="soon">${label(s, 'soon')}</h2>` + say('soonHint');
  } else if (tab === 2) {
    body = `<div class="radar ${o.searching && !server ? 'on' : ''}"><i></i><i></i><i></i></div>` + (server || say(o.searching ? 'searching' : 'randomHint')) + `<div class="pair">${menuKeys(s).map(key => button(s, key)).join('')}</div>`;
  } else {
    const near = o.near || [], pads = s.players.filter(p => p.connected && !p.cpu).length;
    body = (near.length ? say('nearFound') + rows(s, near.map(p => ({ key: p.id, name: p.name, state: p.busy ? 'busy' : 'online', note: p.busy ? label(s, 'state.busy') : p.ping === null ? label(s, 'state.online') : `<bdi dir="ltr">${Number(p.ping)} ms</bdi>` })))
      : `<div class="radar ${s.joinUrl ? 'on' : ''}"><i></i><i></i><i></i></div>` + (s.joinUrl ? say('scanning') : `<p>${networkHint(s)}</p>`)) +
      `<div class="pair">${button(s, 'here', pads > 1 ? `${pads.toLocaleString(s.lang === 'en' ? 'en' : 'fa')} ${tr(s, 'players', 'نفر')}` : '')}</div>`;
  }
  return heading + tabs + body;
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

// Behind those pages: the arena in the dark (its light: menu.css)
const KOMBAT = ['video', 'hub', 'multi', 'online', 'sides', 'characters', 'arenas', 'loading', 'results', 'guide'];
function backdrop(s) {
  if (!KOMBAT.includes(s.screen) || !(s.game && s.game.characters)) return '';
  return `<div class="backdrop">${art(s, s.game.arenas[0].id)}</div>`;
}

function content(s) {
  const t = (en, fa) => tr(s, en, fa);
  const heading = `<h1>${esc(title(s))}</h1>`;
  const g = s.game;
  switch (s.screen) {
    case 'hub': return hub(s);
    case 'catalog': return home(s);
    case 'video': return video(s);
    case 'settings': return heading + choices(s, '', key => key === 'language' ? tr(s, 'English', 'فارسی') : key === 'profile' ? `<bdi>${esc((s.players.find(p => p.local) || {}).name || '')}</bdi>` : '');
    case 'transfer': {
      const { status } = s.transfer, { parts, total, done, app, versions } = s.update, name = parts.map(part => tr(s, ...PARTS[part]) + (versions ? ` <bdi dir="ltr">${esc(versions[part])}</bdi>` : '')).join(' + ');
      if (status === 'confirm') return `<h1>${label(s, 'required')}</h1><h2>${name}</h2>
        <p>${app ? label(s, 'newApp') : `<bdi dir="ltr">${mb(total - done)}</bdi>`}</p>${choices(s)}`;
      if (status === 'applying') return `<h1>${name}</h1><p>${label(s, 'applying')}</p>`;
      return `${heading}<h2>${name} · ${label(s, status)}</h2><progress dir="ltr" value="${done}" max="${total}"></progress>
        <p dir="ltr">${Math.floor(done * 100 / (total || 1))}%　${mb(done)} / ${mb(total)}</p>${choices(s)}`;
    }
    case 'guide': {
      // Football's controls: two columns of the same length, every row with its small drawing
      const page = FOOTBALL[s.cursor], list = page.list, half = Math.ceil(list.length / 2), cut = list[half - 1].g ? half - 1 : half;
      const row = m => m.g ? `<dt class="g">${m[s.lang]}</dt>` : `<dt>${m[s.lang]}</dt><dd dir="ltr">${s.lang === 'fa' && m.ifa || m.i}</dd><i>${m.pic}</i>`;
      return `<h1>${page[s.lang]}</h1><p>${t('Two halves. The stick aims every pass and shot.', 'دو نیمه. جهت دسته، جهت پاس و شوت است.')}</p>
        <div class="moveCols ways">${[list.slice(0, cut), list.slice(cut)].map(part => `<dl>${part.map(row).join('')}</dl>`).join('')}</div>
        <b class="pages" dir="ltr"><i data-key="left">‹</i>${s.cursor + 1} / ${FOOTBALL.length}<i data-key="right">›</i></b>`;
    }
    case 'invite': return heading + qr(s);
    case 'multi': return multi(s);
    case 'online': {
      const o = s.online || {};
      if (o.incoming) return heading + `<p><b>${esc(o.incoming.from.name)}</b> ${label(s, 'invitedYou')}</p>${choices(s, 'in')}`;
      if (o.outgoing) return heading + `<p>${label(s, 'waitingReply')} <b>${esc(o.outgoing.name)}</b></p>${choices(s, 'out')}`;
      if (o.peer) return heading + `<p>${label(s, o.peer.state === 'connected' ? 'connectedWith' : 'connectingPeer')} <b>${esc(o.peer.name)}</b></p>${choices(s, 'peer')}`;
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
const moveRows = (s, list, right) => '<dl>' + list.map(m => m.g ? `<dt class="g">${m[s.lang] || m.en}</dt>` :
  `<dt>${m[s.lang] || m.en}</dt><dd dir="ltr">${s.lang === 'fa' && m.ifa || facing(m.i, right)}</dd>`).join('') + '</dl>';
/** Kombat: one page of the list, and the tabs to the others. Every player turns their own; the computer's follows the human */
export function moveTabs(s, p, right) {
  const human = p.cpu ? s.players.find(x => !x.cpu && x.side !== null) : p, tab = human && human.moves || 0;
  return `<div class="tabs moveTabs">${MOVE_TABS.map((t, i) => `<div class="${i === tab ? 'open' : ''}" data-tap="moves${i}">${t[s.lang] || t.en}</div>`).join('')}</div>
    <div class="movePage">${moveRows(s, movePage(FIGHTER_MOVES[s.game.characters[p.character].id] || [], tab), right)}</div>`;
}
function pauseMoves(s, p, right) {
  const c = p && s.game.characters[p.character];
  if (!c) return '<div class="side"></div>';
  const tag = p.cpu ? 'CPU' : 'P' + p.number;
  return `<div class="side ${right ? 'right' : 'left'}" style="--c:${p.color}"><h3><b>${tag}</b>${esc(named(s, c))}${p.skin ? ' II' : ''}</h3>
    ${s.game.id === 'football' ? moveRows(s, FOOTBALL[right ? 2 : 0].list, right) : moveTabs(s, p, right)}</div>`;
}

// The version, very small in the corner of every menu: the console's own on its pages, the game's on the pages of a game.
// Football comes with the console and has its version
const CONSOLE = ['catalog', 'settings', 'language', 'transfer', 'video'];
function version(s) {
  const own = CONSOLE.includes(s.screen), text = s.versions && s.versions[own || !s.game ? 'consolak' : partOf(s.game)];
  // Without a name it is a hash (updates.js), and nobody reads that here
  return /^\d+\.\d+\.\d+$/.test(text || '') && !['boot', 'loading', 'results'].includes(s.screen) ? `<small class="version" dir="ltr">v${text}</small>` : '';
}

// Messages that only tell something wear light yellow; red is for what went wrong or cannot be done
const INFO = ['checking', 'updated', 'copied', 'codeLocal', 'cancelled', 'opponentLeft', 'recovered', 'recoveredLow'];

export function layout(s) {
  return `${backdrop(s)}<section class="scene ${s.screen} ${s.game ? 'g-' + s.game.id : ''}" dir="${s.lang === 'en' ? 'ltr' : 'rtl'}">${content(s)}
    ${s.notice ? `<div class="notice${INFO.includes(s.notice) ? ' info' : ''}">${label(s, s.notice)}</div>` : ''}</section>${version(s)}`;
}
export const players = s => s.screen === 'sides' ? '' : s.players.filter(p => !p.cpu).map(p =>
  `<div class="player ${p.connected ? '' : 'off'}" style="--c:${p.color}"><b>P${p.number}</b><span dir="auto">${esc(p.name)}</span></div>`).join('');
