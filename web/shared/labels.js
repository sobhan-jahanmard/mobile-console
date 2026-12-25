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
const labels = {
  home: ['Consolak home', 'خانه‌ی کنسولک'], catalog: ['Games', 'بازی‌ها'], invite: ['Invite players', 'دعوت بازیکنان'],
  library: ['Games', 'بازی‌ها'], recent: ['Recently played', 'بازی‌های اخیر'], installed: ['Installed', 'نصب‌شده'], downloads: ['Downloads', 'دانلودها'],
  empty: ['No games here yet', 'هنوز بازی‌ای اینجا نیست'],
  setup: ['Switch mode', 'تغییر حالت'], settings: ['Settings', 'تنظیمات'], guide: ['How to play', 'راهنمای بازی'],
  language: ['Language', 'زبان'], gamepads: ['Bluetooth controllers', 'دسته‌های بلوتوثی'], video: ['Picture', 'تصویر'], gfx: ['Video quality', 'کیفیت تصویر'], res: ['Resolution', 'وضوح تصویر'],
  low: ['Low', 'پایین'], medium: ['Medium', 'متوسط'], high: ['High', 'بالا'], recommended: ['Recommended', 'پیشنهادی'],
  'about.low': ['Smoothest and coolest', 'روان‌ترین و خنک‌ترین'], 'about.medium': ['Shadows and glow', 'سایه و درخشش'], 'about.high': ['Cinematic light', 'نور سینمایی'],
  'about.480p': ['Fastest', 'سبک‌ترین'], 'about.720p': ['HD', 'اچ‌دی'], 'about.1080p': ['Full HD · sharpest', 'فول اچ‌دی · واضح‌ترین'],
  checkingPhone: ['Checking this phone…', 'در حال بررسی این گوشی…'],
  play: ['Play', 'اجرا'], online: ['Online Multiplayer', 'چندنفره آنلاین'], local: ['Local Multiplayer', 'چندنفره محلی'], solo: ['Single Player', 'تک‌نفره'], practice: ['Practice', 'تمرین'],
  multi: ['Multiplayer', 'چندنفره'], tab0: ['Local', 'محلی'], tab1: ['Friends', 'دوستان'], tab2: ['Random', 'حریف تصادفی'],
  here: ['Play on this console', 'بازی روی همین کنسول'], scanning: ['Looking for players on this Wi-Fi…', 'در جستجوی بازیکنان روی همین وای‌فای…'],
  nearFound: ['On your Wi-Fi. Choose someone to invite.', 'روی وای‌فای شما هستند. یکی را دعوت کنید.'],
  addFriend: ['Add friend', 'افزودن دوست'], shareCode: ['Invite a friend', 'دعوت از دوست'], yourCode: ['Your code', 'کد شما'],
  codeHow: ['Play with a friend anywhere. You send a code, they send one back.', 'با دوستتان از هر جا بازی کنید. شما یک کد می‌فرستید، او یکی برمی‌گرداند.'],
  codeOnce: ['Each code works for one match. Only send it to people you know.', 'هر کد فقط برای یک بازی است. آن را فقط برای آشنایان بفرستید.'],
  makeInvite: ['Invite a friend', 'دعوت از دوست'], enterCode: ['I got a code', 'کد گرفته‌ام'], enterReply: ['Paste their reply', 'وارد کردن پاسخ'], shareAgain: ['Send again', 'ارسال دوباره'],
  codeMaking: ['Making your code…', 'در حال ساخت کد…'],
  codeSent: ['Send the code to your friend. Then paste the reply they send back.', 'کد را برای دوستتان بفرستید. بعد پاسخی را که می‌فرستد اینجا وارد کنید.'],
  codeReply: ['Send this reply back. The match starts when your friend pastes it.', 'این پاسخ را برایش بفرستید. وقتی آن را وارد کند، بازی شروع می‌شود.'],
  codeStay: ['You can switch apps, but don’t close Consolak.', 'می‌توانید به برنامه‌ی دیگری بروید، ولی کنسولک را نبندید.'],
  codeLocal: ['No internet: works on this Wi-Fi only.', 'بدون اینترنت: فقط روی همین وای‌فای.'],
  codeFailed: ['Could not connect. Try a new code.', 'اتصال برقرار نشد. کد جدید بسازید.'],
  noFriends: ['No friends here yet. Send them your code, or add theirs.', 'هنوز دوستی ندارید. کد خود را بفرستید یا کد دوستتان را وارد کنید.'],
  'state.online': ['Online', 'آنلاین'], 'state.busy': ['Busy', 'مشغول'], 'state.offline': ['Offline', 'آفلاین'], 'state.asked': ['Waiting for them to accept', 'در انتظار پذیرش'],
  wantsFriend: ['wants to be your friend', 'می‌خواهد دوست شما باشد'], askPlay: ['Ask to play', 'درخواست بازی'], unfriend: ['Remove friend', 'حذف از دوستان'],
  befriend: ['Accept', 'پذیرفتن'], ignore: ['Ignore', 'نادیده گرفتن'],
  soon: ['Coming soon', 'به‌زودی'], soonHint: ['Here you will meet opponents from anywhere.', 'اینجا با حریف‌هایی از همه‌جا بازی خواهید کرد.'],
  findOpponent: ['Find an opponent', 'پیدا کردن حریف'], stopSearch: ['Stop searching', 'توقف جستجو'], searching: ['Looking for an opponent…', 'در جستجوی حریف…'],
  randomHint: ['The first player who is also looking becomes your opponent.', 'اولین بازیکنی که او هم دنبال حریف است، حریف شما می‌شود.'], search: ['Search', 'جستجو'],
  playerBusy: ['They are busy right now. Try again later.', 'الان مشغول است. بعداً دوباره امتحان کنید.'], friendAsked: ['Saved. You are friends as soon as they accept.', 'ذخیره شد. بعد از پذیرش دوستتان، با هم دوست می‌شوید.'],
  copied: ['Invitation copied. Send it to your friend.', 'متن دعوت کپی شد. آن را برای دوستتان بفرستید.'],
  inviteMatch: ['Invite', 'دعوت'], accept: ['Accept', 'پذیرفتن'], decline: ['Decline', 'رد کردن'], disconnect: ['Disconnect', 'قطع اتصال'],
  cancelInvite: ['Cancel', 'لغو'], connecting: ['Connecting…', 'در حال اتصال…'], onlineOffline: ['Server unreachable. Tap your name to edit the server address.', 'سرور در دسترس نیست. برای تغییر آدرس روی نام خود بزنید.'],
  onlineEmpty: ['No one else is online yet.', 'هنوز کسی آنلاین نیست.'], onlineChoose: ['Choose a player to invite.', 'بازیکنی را برای دعوت انتخاب کنید.'],
  waitingReply: ['Waiting for reply…', 'در انتظار پاسخ…'], connectingPeer: ['Connecting to player…', 'در حال اتصال به بازیکن…'],
  invitedYou: ['invited you to a match.', 'شما را به بازی دعوت کرد.'], connectedWith: ['Connected with', 'متصل به'],
  declined: ['Invitation declined.', 'دعوت رد شد.'], cancelled: ['Invitation cancelled.', 'دعوت لغو شد.'], onlineLost: ['Connection lost.', 'اتصال قطع شد.'],
  noDirect: ['No direct connection to this player:', 'اتصال مستقیم با این بازیکن برقرار نشد:'],
  noDirectShort: ['No direct connection between the two phones.', 'اتصال مستقیم بین دو گوشی برقرار نشد.'],
  noDirectHint: ['The game runs straight from phone to phone, and one of the networks probably blocks that. Join the same Wi-Fi, or switch between Wi-Fi and mobile data.', 'بازی مستقیم بین دو گوشی اجرا می‌شود و احتمالاً یکی از شبکه‌ها جلوی آن را گرفته است. هر دو به یک وای‌فای وصل شوید، یا بین وای‌فای و اینترنت همراه جابه‌جا شوید.'],
  otherVersion: ['The two apps have different versions of this game. Update both, then play.', 'نسخه‌ی این بازی روی دو گوشی فرق دارد. هر دو برنامه را به‌روز کنید.'],
  yes: ['Yes', 'بله'], no: ['No', 'خیر'],
  sides: ['Choose sides', 'انتخاب سمت'], characters: ['Choose fighters', 'انتخاب مبارز'], arenas: ['Vote for an arena', 'انتخاب میدان'],
  loading: ['Loading…', 'در حال بارگذاری…'], paused: ['Paused', 'توقف بازی'], results: ['Match over', 'پایان بازی'],
  resume: ['Resume', 'ادامه'], rematch: ['Rematch', 'بازی دوباره'], restart: ['Restart match', 'شروع دوباره‌ی بازی'], repick: ['Select new fighter', 'انتخاب مبارز جدید'],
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
  ready: ['Ready', 'آماده'], back: ['Back', 'بازگشت'], ok: ['OK', 'تأیید'],
  spectator: ['Spectator', 'تماشاچی'], setupWait: ['Finish setup on the host phone', 'تنظیمات را روی گوشی میزبان کامل کنید'],
  phoneAudio: ['Audio on host phone', 'پخش صدا از گوشی میزبان'],
  hostOnly: ['Confirm on the host phone', 'روی گوشی میزبان تأیید کنید'],
};
// Words of one game only: '<label>.<game>'
const own = {
  'characters.football': ['Choose teams', 'انتخاب تیم'], 'arenas.football': ['Choose a pitch', 'انتخاب زمین'],
  'repick.football': ['Select new team', 'انتخاب تیم جدید'],
};
export const label = (s, key) => { const l = own[key + '.' + (s.game && s.game.id)] || labels[key]; return l ? tr(s, ...l) : ''; };
export const title = s => label(s, s.screen) || (s.game ? named(s, s.game) : 'Consolak');
// The two fighters who stand for the game on the first page and in its menu (manifest: cover)
export const cover = g => (g.cover || []).map(id => g.characters.find(c => c.id === id)).filter(Boolean).concat(g.characters).slice(0, 2);
export const GRAPHICS = ['low', 'medium', 'high'];
export const SIZES = ['480p', '720p', '1080p'];          // the keys of RESOLUTIONS (rtc.js)
// What the shared cursor goes through on each screen, top to bottom. host/menu.js acts on these names.
export function menuKeys(s) {
  const game = s.game || s.games[s.index], choice = game && game.characters.length > 1;
  switch (s.screen) {
    case 'settings': return ['language', 'gamepads', 'setup'];
    case 'language': return ['en', 'fa'];
    case 'hub': return (game.multiplayer ? ['multi'] : ['online', 'local']).concat('solo', 'practice', game.guidePages ? 'guide' : []);
    // The names of rows carry who they are, so a finger never takes the row that slid into its place
    case 'multi': {
      const o = s.online || {}, page = o.page;
      if (o.incoming) return ['accept', 'decline'];
      if (o.outgoing) return ['cancelInvite'];
      if (o.peer) return ['disconnect'];
      if (o.failed) return /^code-/.test(o.failed.id) ? ['back'] : ['retry', 'back'];
      if (o.swap) return o.swap.making ? [] : o.swap.role === 'host' ? ['enterReply', 'shareAgain'] : ['shareAgain'];
      if (page) return page.kind === 'request' ? ['befriend', 'ignore'] : [].concat((friendOf(s, page.code) || { id: null }).id !== null ? 'askPlay' : [], 'unfriend');
      if (s.tab === 1 && !s.server) return ['makeInvite', 'enterCode'];
      if (s.tab === 1) return [...(o.requests || []).map(r => 'rq-' + r.code), ...(o.friends || []).map(f => 'fr-' + f.code), 'addFriend', 'shareCode'];
      if (s.tab === 2) return !s.server ? [] : [o.searching ? 'stopSearch' : 'findOpponent'];
      return [...(o.near || []).map(p => p.id), 'here'];
    }
    case 'paused': return ['resume', choice ? 'repick' : 'restart', 'mainMenu', 'home'];
    case 'results': return ['rematch'].concat(choice ? 'repick' : [], 'mainMenu', 'home');
    case 'transfer':
      if (s.transfer.status === 'confirm') return s.transfer.update ? ['update', 'back'] : ['yes', 'no'];
      return [{ progress: 'pause', failed: 'retry', paused: 'resume' }[s.transfer.status], 'cancel'];
    case 'online':
      if (!s.online) return [];
      return s.online.incoming ? ['accept', 'decline'] : s.online.outgoing ? ['cancelInvite'] : s.online.peer ? ['disconnect'] : [];
  }
  return [];
}
export const TABS = 3;                                   // Multiplayer: local, friends, random
export const friendOf = (s, code) => (s.online && s.online.friends || []).find(f => f.code === code);
export function itemLabel(s, key) {
  if (key === 'en') return 'English';
  if (key === 'fa') return 'فارسی';
  if (key === 'mainMenu') { const name = named(s, s.game || s.games[s.index]); return tr(s, name + ' main menu', 'منوی اصلی ' + name); }
  return label(s, key);
}
// The word on A (Enter): what it does on this screen
export function okLabel(s) {
  const o = s.online;
  if (s.screen === 'multi') {
    const key = menuKeys(s)[s.cursor] || '';
    return label(s, /^lan-/.test(key) ? 'inviteMatch' : key === 'findOpponent' ? 'search' : 'ok');
  }
  if (s.screen === 'online' && o && o.players.length && !o.incoming && !o.outgoing && !o.peer) return label(s, 'inviteMatch');
  return label(s, { sides: 'ready', video: 'play' }[s.screen] || 'ok');
}
export const menuItems = s => menuKeys(s).map(key => itemLabel(s, key));
// Beside the games on the first page: the list on the left, then the code for joining. The shared cursor counts the games first
export const HOME = ['home', 'library', 'recent', 'installed', 'downloads', 'settings', 'invite'];
// Pages of the list that show one game at a time
export const SHELVES = ['library', 'recent', 'installed', 'downloads'];
export function onShelf(s, game) {
  const pack = packOf(s, game);
  return s.screen === 'recent' ? s.recent === game.id : s.screen !== 'installed' || !!(pack.installed || pack.present);
}

export function viewOptions(s) {
  const arena = s.arena || 'temple';
  const shadow = present(s.packs.shadow);
  const content = s.game.builtIn ? s.game.version.replace(/\./g, '-') : [s.game.id, 'ember', 'frost', 'shadow', arena].map(id => s.packs[id] && s.packs[id].version || 0).join('-');
  // A game that loads its fighters one by one (manifest: castView) gets the two of this match, left one first
  const fighters = s.game.castView ? [...s.players, s.cpu].filter(p => p && p.side !== null && p.side !== undefined)
    .sort((a, b) => a.side - b.side).map(p => s.game.characters[p.character]).filter(Boolean).map(c => c.id) : [];
  // adapt: the host's recommendation was taken, so the picture may get simpler by itself when the phone can't keep up
  const gfx = (s.adapt ? 'auto-' : '') + (s.gfx || 'high');
  return { arena, shadow: !!shadow, lang: s.lang, gfx, content, fighters };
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
