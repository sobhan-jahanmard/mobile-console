// The roster page: small pictures, many in a row, and rows that wait for the fighters to come. A game with a few big
// choices (football's teams) keeps two columns. host/menu.js moves the selection with the same numbers.
export const rosterColumns = game => game.characters.length > 4 ? 5 : 2;
const ROSTER_ROWS = 4;
/** The select page, row by row: { free, pro }, each a list of rows with the places in game.characters, null where nobody is yet.
 *  Pro fighters ("pro": true in the manifest) have the lowest rows for themselves. More of them take the empty rows above, and when
 *  none is left the page gets one more row */
export function rosterRows(game) {
  const cols = rosterColumns(game), all = game.characters.map((c, i) => i);
  const rows = part => Array.from({ length: Math.ceil(part.length / cols) }, (_, r) =>
    Array.from({ length: cols }, (_, c) => { const i = part[r * cols + c]; return i === undefined ? null : i; }));
  const free = rows(all.filter(i => !game.characters[i].pro)), pro = rows(all.filter(i => game.characters[i].pro));
  while (cols > 2 && free.length + pro.length < ROSTER_ROWS) free.push(Array(cols).fill(null));
  return { free, pro };
}
/** Where the stick goes from fighter `at`: left and right through everybody as they stand on the page, up and down to the next row
 *  with somebody in it, to the nearest one there */
export function rosterStep(game, at, key) {
  const { free, pro } = rosterRows(game), rows = free.concat(pro).filter(row => row.some(i => i !== null));
  const step = key === 'left' || key === 'up' ? -1 : 1, wrap = (n, size) => (n + size) % size;
  if (key === 'left' || key === 'right') {
    const all = [].concat(...rows).filter(i => i !== null);
    return all[wrap(all.indexOf(at) + step, all.length)];
  }
  const r = rows.findIndex(row => row.includes(at)), col = rows[r].indexOf(at);
  const next = rows[wrap(r + step, rows.length)].filter(i => i !== null);      // a row is filled from the left
  return next[Math.min(col, next.length - 1)];
}

export const tr = (s, en, fa) => s.lang === 'en' ? en : fa;
export const named = (s, item) => tr(s, item.nameEn, item.name);
// Updates come for the console as a whole and for Kombat as a whole (web/host/updates.js). s.update: the one that waits.
// It is required: nobody plays before it is here. Consolak's is asked for when the app opens and before every game, Kombat's
// only when somebody opens Kombat
export const PARTS = { consolak: ['Consolak', 'کنسولک'], duel: ['Kombat', 'کامبت'] };
export const partOf = game => game.id === 'duel' ? 'duel' : 'consolak';
export const needsUpdate = (s, game) => !!s.update && s.update.parts.some(part => part === 'consolak' || !!game && part === partOf(game));
/** The page of Consolak's update has no way back. Kombat's has one: the console itself works, only Kombat stays closed. One that
 *  takes a newer app has nothing to do on it */
export const blocked = s => s.screen === 'transfer' && !!s.update && !s.update.app && s.update.parts.includes('consolak');
const labels = {
  home: ['Consolak home', 'خانه‌ی کنسولک'], catalog: ['Games', 'بازی‌ها'], invite: ['Invite players', 'دعوت بازیکنان'],
  settings: ['Settings', 'تنظیمات'], guide: ['How to play', 'راهنمای بازی'],
  language: ['Language', 'زبان'], profile: ['Edit profile', 'ویرایش پروفایل'], video: ['Picture', 'تصویر'], gfx: ['Video quality', 'کیفیت تصویر'], res: ['Resolution', 'وضوح تصویر'],
  low: ['Low', 'پایین'], medium: ['Medium', 'متوسط'], high: ['High', 'بالا'], recommended: ['Recommended', 'پیشنهادی'],
  'about.low': ['Smoothest and coolest', 'روان‌ترین و خنک‌ترین'], 'about.medium': ['Shadows and glow', 'سایه و درخشش'], 'about.high': ['Cinematic light', 'نور سینمایی'],
  'about.480p': ['Fastest', 'سبک‌ترین'], 'about.720p': ['HD', 'اچ‌دی'], 'about.1080p': ['Full HD · sharpest', 'فول اچ‌دی · واضح‌ترین'],
  checkingPhone: ['Checking this phone…', 'در حال بررسی این گوشی…'],
  play: ['Play', 'اجرا'], online: ['Online Multiplayer', 'چندنفره آنلاین'], local: ['Local Multiplayer', 'چندنفره محلی'], solo: ['Single Player', 'تک‌نفره'], practice: ['Practice', 'تمرین'],
  multi: ['Multiplayer', 'چندنفره'], tab0: ['Local', 'محلی'], tab1: ['Friends', 'دوستان'], tab2: ['Random', 'حریف تصادفی'],
  here: ['Play on this console', 'بازی روی همین کنسول'], scanning: ['Looking for players on this Wi-Fi…', 'در جستجوی بازیکنان روی همین وای‌فای…'],
  nearFound: ['On your Wi-Fi. Choose someone to invite.', 'روی وای‌فای شما هستند. یکی را دعوت کنید.'],
  inviteUser: ['Invite by username', 'دعوت با نام کاربری'], shareName: ['Share my username', 'ارسال نام کاربری من'], yourName: ['Your username', 'نام کاربری شما'],
  noUser: ['Nobody with this username is online.', 'کسی با این نام کاربری آنلاین نیست.'], nameTaken: ['Another player who is online has this username.', 'یک بازیکن آنلاین دیگر این نام کاربری را دارد.'],
  codeHow: ['Play with a friend anywhere. You send a code, they send one back.', 'با دوستتان از هر جا بازی کنید. شما یک کد می‌فرستید، او یکی برمی‌گرداند.'],
  codeOnce: ['Each code works for one match. Only send it to people you know.', 'هر کد فقط برای یک بازی است. آن را فقط برای آشنایان بفرستید.'],
  makeInvite: ['Invite a friend', 'دعوت از دوست'], enterCode: ['I got a code', 'کد گرفته‌ام'], enterReply: ['Paste their reply', 'وارد کردن پاسخ'], shareAgain: ['Send again', 'ارسال دوباره'],
  codeMaking: ['Making your code…', 'در حال ساخت کد…'],
  codeSent: ['Send the code to your friend. Then paste the reply they send back.', 'کد را برای دوستتان بفرستید. بعد پاسخی را که می‌فرستد اینجا وارد کنید.'],
  codeReply: ['Send this reply back. The match starts when your friend pastes it.', 'این پاسخ را برایش بفرستید. وقتی آن را وارد کند، بازی شروع می‌شود.'],
  codeStay: ['You can switch apps, but don’t close Consolak.', 'می‌توانید به برنامه‌ی دیگری بروید، ولی کنسولک را نبندید.'],
  codeLocal: ['No internet: works on this Wi-Fi only.', 'بدون اینترنت: فقط روی همین وای‌فای.'],
  codeFailed: ['Could not connect. Try a new code.', 'اتصال برقرار نشد. کد جدید بسازید.'],
  noFriends: ['Enter a friend’s username to invite them, or send them yours.', 'نام کاربری دوستتان را وارد و دعوتش کنید، یا نام خودتان را برایش بفرستید.'],
  'state.online': ['Online', 'آنلاین'], 'state.busy': ['Busy', 'مشغول'], 'state.offline': ['Offline', 'آفلاین'], 'state.asked': ['Waiting for them to accept', 'در انتظار پذیرش'],
  wantsFriend: ['wants to be your friend', 'می‌خواهد دوست شما باشد'], askPlay: ['Ask to play', 'درخواست بازی'], unfriend: ['Remove friend', 'حذف از دوستان'],
  befriend: ['Accept', 'پذیرفتن'], ignore: ['Ignore', 'نادیده گرفتن'],
  soon: ['Coming soon', 'به‌زودی'], soonHint: ['Here you will meet opponents from anywhere.', 'اینجا با حریف‌هایی از همه‌جا بازی خواهید کرد.'],
  findOpponent: ['Find an opponent', 'پیدا کردن حریف'], stopSearch: ['Stop searching', 'توقف جستجو'], searching: ['Looking for an opponent…', 'در جستجوی حریف…'],
  randomHint: ['The first player who is also looking becomes your opponent.', 'اولین بازیکنی که او هم دنبال حریف است، حریف شما می‌شود.'], search: ['Search', 'جستجو'],
  opponentFound: ['Opponent found', 'حریف پیدا شد'], bothAccept: ['The match starts when you both accept.', 'وقتی هر دو بپذیرید، بازی شروع می‌شود.'],
  waitAccept: ['Waiting for your opponent to accept…', 'در انتظار پذیرش حریف…'], opponentLeft: ['Your opponent did not accept. Looking for someone else…', 'حریف نپذیرفت. در جستجوی حریف دیگر…'],
  notAnswered: ['You did not answer, so the search stopped.', 'پاسخ ندادید، پس جستجو متوقف شد.'],
  playerBusy: ['They are busy right now. Try again later.', 'الان مشغول است. بعداً دوباره امتحان کنید.'],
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
  voice: ['Voice chat', 'گفتگوی صوتی'], voiceOn: ['On', 'روشن'], voiceOff: ['Off', 'خاموش'],
  voiceHint: ['You hear each other only if you both turn voice chat on.', 'فقط وقتی هر دو گفتگوی صوتی را روشن کنید، صدای هم را می‌شنوید.'],
  noMic: ['Allow the microphone in the settings of your phone.', 'دسترسی به میکروفون را در تنظیمات گوشی مجاز کنید.'],
  'voice.off': ['Ask for voice chat', 'درخواست گفتگوی صوتی'], 'voice.asking': ['Waiting for your opponent. Press to cancel', 'در انتظار حریف. برای لغو بزنید'],
  'voice.asked': ['Your opponent asks for voice chat. Press to accept', 'حریف گفتگوی صوتی می‌خواهد. برای پذیرفتن بزنید'],
  'voice.on': ['Voice chat is on. Press to silence it', 'گفتگوی صوتی روشن است. برای بی‌صدا کردن بزنید'],
  'voice.quiet': ['Voice chat is silenced. Press to turn it on', 'گفتگوی صوتی بی‌صداست. برای روشن کردن بزنید'],
  'voice.alone': ['Your opponent silenced voice chat', 'حریف گفتگوی صوتی را بی‌صدا کرده'],
  'voice.blocked': ['Allow the microphone in the phone’s settings', 'میکروفون را در تنظیمات گوشی مجاز کنید'],
  yes: ['Yes', 'بله'], no: ['No', 'خیر'],
  sides: ['Choose sides', 'انتخاب سمت'], characters: ['Choose fighters', 'انتخاب مبارز'], arenas: ['Vote for an arena', 'انتخاب میدان'],
  loading: ['Loading…', 'در حال بارگذاری…'], paused: ['Paused', 'توقف بازی'], results: ['Match over', 'پایان بازی'],
  resume: ['Resume', 'ادامه'], rematch: ['Rematch', 'بازی دوباره'], restart: ['Restart match', 'شروع دوباره‌ی بازی'], repick: ['Select new fighter', 'انتخاب مبارز جدید'],
  pause: ['Pause', 'توقف'], retry: ['Retry', 'تلاش دوباره'],
  progress: ['Downloading', 'در حال دانلود'], failed: ['Download failed', 'دانلود ناموفق بود'],
  update: ['Update', 'به‌روزرسانی'], required: ['Update required', 'به‌روزرسانی لازم است'],
  applying: ['Installing…', 'در حال نصب…'], updated: ['Updated. You have the newest version.', 'به‌روز شد. جدیدترین نسخه را دارید.'],
  updatedConsole: ['Consolak is updated.', 'کنسولک به‌روز شد.'],
  newApp: ['This update needs a new version of the app. Install it again, then play.', 'این به‌روزرسانی نسخه‌ی جدید برنامه را لازم دارد. برنامه را دوباره نصب کنید.'],
  checking: ['Checking for updates…', 'در حال بررسی به‌روزرسانی…'],
  netChecking: ['Checking your connection and version…', 'در حال بررسی اینترنت و نسخه…'],
  needsNet: ['You are offline. Connect to the internet to play online.', 'آنلاین نیستید. برای بازی آنلاین به اینترنت وصل شوید.'],
  transfer: ['Downloads', 'دانلودها'], full: ['Two players only. Both sides are taken.', 'فقط دو بازیکن؛ هر دو سمت پر است.'],
  taken: ['That side is taken. Choose the other side.', 'این سمت پر است. سمت دیگر را انتخاب کنید.'],
  choose: ['Choose a side first.', 'اول یک سمت انتخاب کنید.'], error: ['Could not load. Try again.', 'بارگذاری ناموفق بود. دوباره امتحان کنید.'],
  recovered: ['The phone was short of memory. Your match is back.', 'حافظه‌ی گوشی کم آمد. بازی شما برگشت.'],
  recoveredLow: ['Short of memory again: graphics set to Low.', 'حافظه باز هم کم آمد: گرافیک روی پایین رفت.'],
  storage: ['Storage unavailable. Free up space and retry.', 'فضای ذخیره‌سازی را بررسی کنید.'],
  ready: ['Ready', 'آماده'], back: ['Back', 'بازگشت'], ok: ['OK', 'تأیید'],
  spectator: ['Spectator', 'تماشاچی'],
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
// Voice chat is picked while the match is still being agreed on. Not with somebody on the same Wi-Fi (Local): they are in the
// same room. mic: this phone can do it (host.js)
export const voiceKey = o => {
  const who = o.incoming ? o.incoming.from.id : o.outgoing ? o.outgoing.to : null;
  return o.mic && (o.found || o.incoming || o.outgoing) && !/^lan-/.test(who) ? ['voice'] : [];
};
// What the shared cursor goes through on each screen, top to bottom. host/menu.js acts on these names.
export function menuKeys(s) {
  const game = s.game || s.games[s.index], choice = game && game.characters.length > 1;
  switch (s.screen) {
    case 'settings': return ['language', 'profile'];
    case 'language': return ['en', 'fa'];
    case 'hub': return (game.multiplayer ? ['multi'] : ['online', 'local']).concat('solo', 'practice', game.guidePages ? 'guide' : []);
    // The names of rows carry who they are, so a finger never takes the row that slid into its place
    case 'multi': {
      const o = s.online || {}, page = o.page;
      if (o.found) return (o.found.mine ? ['cancelInvite'] : ['accept', 'decline']).concat(voiceKey(o));
      if (o.incoming) return ['accept', 'decline'].concat(voiceKey(o));
      if (o.outgoing) return ['cancelInvite'].concat(voiceKey(o));
      if (o.peer) return ['disconnect'];
      if (o.failed) return /^code-/.test(o.failed.id) ? ['back'] : ['retry', 'back'];
      if (o.swap) return o.swap.making ? [] : o.swap.role === 'host' ? ['enterReply', 'shareAgain'] : ['shareAgain'];
      if (page) return page.kind === 'request' ? ['befriend', 'ignore'] : [].concat((friendOf(s, page.code) || { id: null }).id !== null ? 'askPlay' : [], 'unfriend');
      if (s.tab && s.net) return s.net === 'offline' ? ['retry'] : [];
      if (s.tab === 1 && !s.server) return ['makeInvite', 'enterCode'];
      if (s.tab === 1) return [...(o.requests || []).map(r => 'rq-' + r.code), ...(o.friends || []).map(f => 'fr-' + f.code), 'inviteUser', 'shareName'];
      if (s.tab === 2) return !s.server ? [] : [o.searching ? 'stopSearch' : 'findOpponent'];
      return [...(o.near || []).map(p => p.id), 'here'];
    }
    case 'paused': return ['resume', choice ? 'repick' : 'restart', 'mainMenu', 'home'];
    case 'results': return ['rematch'].concat(choice ? 'repick' : [], 'mainMenu', 'home');
    case 'transfer':
      if (s.transfer.status === 'confirm') return s.update.app ? ['back'] : ['update'];
      if (s.transfer.status === 'applying') return [];
      return [{ progress: 'pause', failed: 'retry', paused: 'resume' }[s.transfer.status]];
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
// Beside the games on the first page. The shared cursor counts the games first. The code for joining stands above Home, and is
// last here because it is only there while the phone is on a Wi-Fi or a hotspot
export const HOME = ['home', 'settings', 'invite'];
export const homeKeys = s => s.joinUrl ? HOME : HOME.slice(0, 2);

export function viewOptions(s) {
  const arena = s.arena || 'temple';
  // A game that loads its fighters one by one (manifest: castView) gets the two of this match, left one first
  const fighters = s.game.castView ? [...s.players, s.cpu].filter(p => p && p.side !== null && p.side !== undefined)
    .sort((a, b) => a.side - b.side).map(p => s.game.characters[p.character]).filter(Boolean).map(c => c.id) : [];
  // adapt: the host's recommendation was taken, so the picture may get simpler by itself when the phone can't keep up
  const gfx = (s.adapt ? 'auto-' : '') + (s.gfx || 'high');
  return { arena, lang: s.lang, gfx, fighters };
}
export function viewKey(s) {
  const { arena, lang, gfx, fighters } = viewOptions(s);
  return `${s.game.id}.${s.res}.${arena}.${lang}.${gfx}.${fighters.join('-')}`;
}
export function readViewKey(key) {
  const [id, res, arena, lang, gfx, fighters] = key.split('.');
  return { id, res, options: { arena, lang, gfx, fighters: fighters ? fighters.split('-') : [] } };
}
/** Only the fighters differ: the view can stay and change its bodies (view.changeFighters) */
export const sameScene = (a, b) => !!a && !!b && a.slice(0, a.lastIndexOf('.')) === b.slice(0, b.lastIndexOf('.'));
