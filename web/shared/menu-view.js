// The menu screens as HTML, for every page that shows them: the TV (web/tv/tv.css) and, when there is no TV,
// the phones themselves (controllers/menu/phones.css). s is the host's state; s.tv === false means no TV.
import { menuItems, sides, title } from './labels.js';
export { menuItems };

function choices(s) {
  return '<div class="choices">' + menuItems(s).map((item,i) =>
    `<div class="${i === s.cursor ? 'selected' : ''}">${item}<span>‹</span></div>`).join('') + '</div>';
}

// second: لباس دوم، وقتی هر دو بازیکن یک مبارز رو برداشتن (همون قانون sim.js)
function portrait(ch, mirror, second) {
  return `<div class="art ${mirror ? 'mirror' : ''}" style="--tone:${ch.color}">
    <img src="${second && ch.image2 || ch.image}" alt=""></div>`;
}

function side(s, i) {
  const p = s.players.find(p => p.side === i);
  const picking = s.screen === 'sides';
  const hover = s.players.filter(x => x.side === null && x.aim === i);
  const ch = s.game.characters[p?.character ?? i];
  const other = s.players.find(p => p.side === 0);
  const second = i === 1 && !!other && !!p && s.game.characters[other.character] === ch;
  const fixed = picking ? !!p : s.screen === 'characters' ? p.locked : p.ready;
  const tag = picking ? (p ? 'ثبت شد' : 'جای خالی') : s.screen === 'characters'
    ? (fixed ? 'انتخاب شد' : 'انتخاب مبارز') : fixed ? 'آماده' : 'منتظر تأیید';
  return `<div class="side ${fixed ? 'fixed' : ''}" style="--c:${p?.color || hover[0]?.color || '#8891a3'}">
    ${picking ? '<div class="direction">' + (i ? '→' : '←') + '</div>' : portrait(ch, i, second)}
    <div class="caption">
      <div class="who">${p ? 'P' + p.number + ' · ' + esc(p.name) : hover.map(x => 'P' + x.number).join(' / ') || '—'}</div>
      <h2>${picking ? 'سمت ' + sides[i] : ch.name}</h2>
      ${picking ? '' : '<small>' + ch.skill + '</small>'}
      <strong>${fixed ? '✓ ' : ''}${tag}</strong>
    </div></div>`;
}

export function layout(s) {
  const [left, right] = s.game.characters;
  const heading = '<h1>' + esc(title(s)) + '</h1>';
  switch (s.screen) {
    case 'catalog':
      return `<div class="cover">${portrait(left, false)}${portrait(right, true)}<div class="slash"></div></div>
        <div class="catalog"><small>مبارزه‌ای　 /　 ۲ بازیکن</small>${heading}
          <div class="en">${s.tv === false ? 'روی همین گوشی‌ها · بدون تلویزیون' : esc(s.game.nameEn)}</div>${choices(s)}</div>`;
    case 'guide':
      return `<div class="panel">${heading}
        <div class="guide">
          <b>حرکت</b> جوی‌استیک؛ بالا پرش، پایین نشستن، دو بار جلو یا عقب دَش
          <b>حمله</b> ۱ و ۲ مشت، ۳ و ۴ لگد. انگشت را روی دکمه‌ها بکش یا بین دو دکمه بزن
          <b>دفاع</b> نوار لبه‌ی راست را نگه دار. R1 یا ۱+۳ از نزدیک حریف را می‌گیرد
          <b>کمبو</b> رشته‌هایی مثل ۱·۱·۲ و ۲·۱·۴؛ ویژه‌ها با جهت، مثل ← → ۱
          <b>قدرت</b> L1 + ویژه نسخه‌ی قوی، L1 + R1 ضربه‌ی نهایی. لیست حرکات روی دسته در توقف
        </div></div>`;
    case 'gamepads': {
      const pads = s.players.filter(p => p.pad && p.connected);
      return `<div class="panel">${heading}
        <div class="guide">
          <b>وصل کردن</b> دسته را در تنظیمات بلوتوث گوشی میزبان وصل کن؛ خودش یک بازیکن جدا می‌شود
          <b>ضربه‌ها</b> چهار دکمه‌ی راست، همان جای روی گوشی: ۱ چپ، ۲ بالا، ۳ پایین، ۴ راست
          <b>دفاع</b> R2 را نگه دار. R1 گرفتن، L1 قدرت
          <b>منو</b> دکمه‌ی پایین تأیید، دکمه‌ی راست بازگشت، Start توقف بازی
          <b>وصل‌ها</b> ${pads.map(p => 'P' + p.number + ' · ' + esc(p.name)).join('، ') || 'هنوز دسته‌ای وصل نیست'}
        </div></div>`;
    }
    case 'invite':                 // only without a TV: a TV shows the QR code on every menu
      return `<div class="panel invite"><div class="qr"></div><div>${heading}
        <p>این کد را با دوربین گوشی دوستت اسکن کن</p>
        <code dir="ltr">${esc(s.joinUrl.replace(/^http:\/\/|\/$/g, ''))}</code>
        <p>تلویزیون یا کامپیوتر هم داری؟ این را باز کن</p>
        <code dir="ltr">${esc(s.joinUrl.replace(/^http:\/\//, ''))}tv</code></div></div>`;
    case 'sides': case 'characters': case 'ready': case 'loading':
      return `<div class="stage">${heading}<p>${s.notice || ({
        sides:'جهت را انتخاب کن و دکمه‌ی A را بزن',
        characters:'با چپ و راست مبارزت را عوض کن',
        ready:'برای شروع، هر دو بازیکن دکمه‌ی A را بزنند',
      }[s.screen] || '')}</p></div>
      <div class="match">${side(s,0)}<i>VS</i>${side(s,1)}</div>`;
    case 'paused':
      return `<div class="panel">${heading}
        ${s.players.some(p => !p.connected) ? '<p>برای ادامه، دسته‌ی قطع‌شده را دوباره وصل کن</p>' : ''}
        ${choices(s)}</div>`;
    case 'results':
      return `<div class="panel">${heading}
        <p>${s.results.scores.map(x => esc(x.name) + '　' + x.score.toLocaleString('fa-IR')).join('　 /　 ')}</p>
        ${choices(s)}</div>`;
  }
}
export function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export const players = s => s.players.map(p => `<div class="player ${p.connected ? '' : 'off'}" style="--c:${p.color}">
    <b>P${p.number}</b><span dir="auto">${esc(p.name)}</span></div>`).join('');
