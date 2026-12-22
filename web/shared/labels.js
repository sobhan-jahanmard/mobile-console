// The roster page: small pictures, many in a row, and rows that wait for the fighters to come. A game with a few big
// choices (football's teams) keeps two columns. host/menu.js moves the selection with the same numbers.
export const rosterColumns = game => game.characters.length > 4 ? 5 : 2;
const ROSTER_ROWS = 4;
export const rosterSlots = game => { const n = game.characters.length, c = rosterColumns(game); return c === 2 ? n : Math.max(ROSTER_ROWS, Math.ceil(n / c)) * c; };

export const tr = (s, en, fa) => s.lang === 'en' ? en : fa;
export const named = (s, item) => tr(s, item.nameEn, item.name);
export const installed = (s, item) => !item.pack || !!(s.packs[item.pack] && s.packs[item.pack].installed);
const present = pack => !!pack && (pack.present === undefined ? pack.installed : pack.present);
// A game without download packs is part of the app itself ("builtIn" in its manifest)
export const packOf = (s, game) => game.builtIn ? { installed: true, present: true } : s.packs[game.id];
export function gameDownloads(s, game) {
  if (game.builtIn) return [];
  return [
    ...(!(s.packs[game.id] && s.packs[game.id].installed) ? [game.id] : []),
    ...(game.basePacks || []).filter(id => !present(s.packs[id])),
  ];
}
export function transferSize(s, ids) {
  return ids.reduce((size, id) => {
    const pack = s.packs[id];
    return { total: size.total + pack.total, done: size.done + pack.done };
  }, { total: 0, done: 0 });
}
export const catalogItems = ['home', 'library', 'recent', 'installed', 'downloads', 'settings'];
const labels = {
  home: ['Home', 'خانه'], library: ['Games', 'بازی‌ها'], recent: ['Recently played', 'بازی‌های اخیر'],
  installed: ['Installed', 'نصب‌شده'], downloads: ['Downloads', 'دانلودها'], invite: ['Invite players', 'دعوت بازیکنان'],
  setup: ['Switch mode', 'تغییر حالت'], settings: ['Settings', 'تنظیمات'], guide: ['How to play', 'راهنمای بازی'],
  language: ['Language', 'زبان'], gamepads: ['Bluetooth controllers', 'دسته‌های بلوتوثی'], quality: ['Picture quality', 'کیفیت تصویر'], graphics: ['Graphics', 'گرافیک'],
  auto: ['Auto', 'خودکار'], low: ['Low', 'پایین'], medium: ['Medium', 'متوسط'], high: ['High · cinematic', 'بالا · سینمایی'],
  play: ['Play', 'اجرا'], online: ['Online Multiplayer', 'چندنفره آنلاین'], local: ['Local Multiplayer', 'چندنفره محلی'], solo: ['Single Player', 'تک‌نفره'], practice: ['Practice', 'تمرین'],
  inviteMatch: ['Invite', 'دعوت'], accept: ['Accept', 'پذیرفتن'], decline: ['Decline', 'رد کردن'], disconnect: ['Disconnect', 'قطع اتصال'],
  cancelInvite: ['Cancel', 'لغو'], connecting: ['Connecting…', 'در حال اتصال…'], onlineOffline: ['Server unreachable. Tap your name to edit the server address.', 'سرور در دسترس نیست. برای تغییر آدرس روی نام خود بزنید.'],
  onlineEmpty: ['No one else is online yet.', 'هنوز کسی آنلاین نیست.'], onlineChoose: ['Choose a player to invite.', 'بازیکنی را برای دعوت انتخاب کنید.'],
  waitingReply: ['Waiting for reply…', 'در انتظار پاسخ…'], connectingPeer: ['Connecting to player…', 'در حال اتصال به بازیکن…'],
  invitedYou: ['invited you to a match.', 'شما را به بازی دعوت کرد.'], connectedWith: ['Connected with', 'متصل به'],
  declined: ['Invitation declined.', 'دعوت رد شد.'], cancelled: ['Invitation cancelled.', 'دعوت لغو شد.'], onlineLost: ['Connection lost.', 'اتصال قطع شد.'],
  otherVersion: ['The two apps have different versions of this game. Update both, then play.', 'نسخه‌ی این بازی روی دو گوشی فرق دارد. هر دو برنامه را به‌روز کنید.'],
  yes: ['Yes', 'بله'], no: ['No', 'خیر'],
  sides: ['Choose sides', 'انتخاب سمت'], characters: ['Choose fighters', 'انتخاب مبارز'], arenas: ['Vote for an arena', 'انتخاب میدان'],
  loading: ['Loading…', 'در حال بارگذاری…'], paused: ['Paused', 'توقف بازی'], results: ['Match over', 'پایان بازی'],
  resume: ['Resume', 'ادامه'], rematch: ['Rematch', 'بازی دوباره'], repick: ['Rematch with new fighters', 'بازی دوباره با مبارزان جدید'],
  pause: ['Pause', 'توقف'], cancel: ['Cancel download', 'لغو دانلود'], retry: ['Retry', 'تلاش دوباره'],
  download: ['Download', 'دانلود'], progress: ['Downloading', 'در حال دانلود'], failed: ['Download failed', 'دانلود ناموفق بود'],
  update: ['Update', 'به‌روزرسانی'], required: ['Update required', 'به‌روزرسانی لازم است'],
  checking: ['Checking for updates…', 'در حال بررسی به‌روزرسانی…'],
  transfer: ['Downloads', 'دانلودها'], full: ['Two players only. Both sides are taken.', 'فقط دو بازیکن؛ هر دو سمت پر است.'],
  taken: ['That side is taken. Choose the other side.', 'این سمت پر است. سمت دیگر را انتخاب کنید.'],
  choose: ['Choose a side first.', 'اول یک سمت انتخاب کنید.'], error: ['Could not load. Try again.', 'بارگذاری ناموفق بود. دوباره امتحان کنید.'],
  recovered: ['The phone was short of memory. Your match is back.', 'حافظه‌ی گوشی کم آمد. بازی شما برگشت.'],
  recoveredLow: ['Short of memory again: graphics set to Low.', 'حافظه باز هم کم آمد: گرافیک روی پایین رفت.'],
  storage: ['Storage unavailable. Free up space and retry.', 'فضای ذخیره‌سازی را بررسی کنید.'],
  soon: ['Coming soon', 'به‌زودی'], empty: ['No games here yet', 'هنوز بازی‌ای اینجا نیست'],
  ready: ['Ready', 'آماده'], back: ['Back', 'بازگشت'], ok: ['OK', 'تأیید'],
  spectator: ['Spectator', 'تماشاچی'], setupWait: ['Finish setup on the host phone', 'تنظیمات را روی گوشی میزبان کامل کنید'],
  phoneAudio: ['Audio on host phone', 'پخش صدا از گوشی میزبان'],
  hostOnly: ['Confirm on the host phone', 'روی گوشی میزبان تأیید کنید'],
};
// Words of one game only: '<label>.<game>'
const own = {
  'characters.football': ['Choose teams', 'انتخاب تیم'], 'arenas.football': ['Choose a pitch', 'انتخاب زمین'],
  'repick.football': ['Rematch with new teams', 'بازی دوباره با تیم‌های جدید'],
};
export const label = (s, key) => { const l = own[key + '.' + (s.game && s.game.id)] || labels[key]; return l ? tr(s, ...l) : ''; };
export const title = s => label(s, s.screen) || (s.game ? named(s, s.game) : 'Consolak');
export const settings = ['language', 'quality', 'graphics', 'gamepads', 'setup'];
export const GRAPHICS = ['auto', 'low', 'medium', 'high'];
export function menuItems(s) {
  const keys = {
    catalog: catalogItems, settings, hub: ['online', 'local', 'solo', 'practice', 'guide'],
    paused: ['resume', 'home'], results: ['rematch', 'repick', 'home'],
    transfer: s.transfer && s.transfer.status === 'confirm' ? (s.transfer.update ? ['update', 'back'] : ['yes', 'no']) :
      [{ progress: 'pause', failed: 'retry', paused: 'resume' }[s.transfer && s.transfer.status], 'cancel'],
    online: !s.online ? [] : s.online.incoming ? ['accept', 'decline'] : s.online.outgoing ? ['cancelInvite'] : s.online.peer ? ['disconnect'] : [],
  }[s.screen];
  if (s.screen === 'language') return ['English', 'فارسی'];
  return keys && keys.map(key => label(s, key) + (key === 'quality' ? ' · ' + s.res : key === 'graphics' ? ' · ' + label(s, s.gfx || 'auto') : ''));
}

export function viewOptions(s) {
  const arena = s.arena || 'temple';
  const shadow = present(s.packs.shadow);
  const content = s.game.builtIn ? s.game.version.replace(/\./g, '-') : [s.game.id, 'ember', 'frost', 'shadow', arena].map(id => s.packs[id] && s.packs[id].version || 0).join('-');
  // A game that loads its fighters one by one (manifest: castView) gets the two of this match, left one first
  const fighters = s.game.castView ? [...s.players, s.cpu].filter(p => p && p.side !== null && p.side !== undefined)
    .sort((a, b) => a.side - b.side).map(p => s.game.characters[p.character]).filter(Boolean).map(c => c.id) : [];
  return { arena, shadow: !!shadow, lang: s.lang, gfx: s.gfx || 'auto', content, fighters };
}
export function viewKey(s) {
  const { arena, shadow, lang, gfx, content, fighters } = viewOptions(s);
  return `${s.game.id}.${s.res}.${arena}.${+shadow}.${lang}.${gfx}.${content}.${fighters.join('-')}`;
}
export function readViewKey(key) {
  const [id, res, arena, shadow, lang, gfx, content, fighters] = key.split('.');
  return { id, res, options: { arena, shadow: shadow === '1', lang, gfx, content, fighters: fighters ? fighters.split('-') : [] } };
}
/** Only the fighters differ: the view can stay and change its bodies (view.changeFighters) */
export const sameScene = (a, b) => !!a && !!b && a.slice(0, a.lastIndexOf('.')) === b.slice(0, b.lastIndexOf('.'));
