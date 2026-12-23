// What the buttons do, for the guide and the pause page (docs/football-controls.md is the long version).
// Old TV browsers read this file too: no ?. and no ?? here.
const cut = text => text.split('|');
const G = text => { const t = cut(text); return { g: true, en: t[0], fa: t[1] }; };
const M = (keys, text, pic) => { const k = cut(keys), t = cut(text); return { i: k[0], ifa: k[1] || k[0], en: t[0], fa: t[1], pic: pic ? sketch(pic) : '' }; };

// ---------- Small drawings: the way the thumb goes ----------
// Round: the stick R3, forward is up. Square: a button. Two dots: two taps, a ring around the dot: hold
const WAYS = {
  side: [[16, 16], [27, 16]], back: [[16, 16], [16, 27]], ahead: [[16, 16], [16, 5]], feint: [[16, 16], [24, 8]], over: [[16, 16], [24, 24]],
  half: [[16, 26], [24, 23], [27, 16], [24, 9], [16, 6]], elastico: [[16, 14], [26, 14], [26, 19], [6, 19]], rainbow: [[13, 16], [13, 26], [19, 26], [19, 5]], circle: [[16, 6], [24, 9], [26, 16], [23, 24], [16, 26], [9, 24], [6, 16], [10, 8]],
  up: [[16, 23], [16, 7]], down: [[16, 9], [16, 25]],
};
function sketch(name) {
  const button = /^(up|down|tap2|keep)$/.test(name), way = WAYS[name];
  let ink = '';
  if (way) {
    const n = way.length, a = way[n - 2], b = way[n - 1], t = Math.atan2(b[1] - a[1], b[0] - a[0]), wing = d => (b[0] - Math.cos(t + d) * 6).toFixed(1) + ' ' + (b[1] - Math.sin(t + d) * 6).toFixed(1);
    ink = '<path d="M' + way.map(q => q.join(' ')).join('L') + 'M' + wing(0.6) + 'L' + b.join(' ') + 'L' + wing(-0.6) + '"/><circle class="dot" cx="' + way[0][0] + '" cy="' + way[0][1] + '" r="2.6"/>';
  } else if (name === 'tap2') ink = '<circle class="dot" cx="11" cy="16" r="3.4"/><circle class="dot" cx="21" cy="16" r="3.4"/>';
  else ink = '<circle class="dot" cx="16" cy="16" r="4"/>' + (name === 'hold' || name === 'keep' ? '<circle class="ring" cx="16" cy="16" r="8"/>' : '');
  return '<svg class="way" viewBox="0 0 32 32" aria-hidden="true">' + (button ? '<rect class="edge" x="2" y="2" width="28" height="28" rx="7"/>' : '<circle class="edge" cx="16" cy="16" r="14"/>') + ink + '</svg>';
}


export const KICKS = [
  G('Hold longer for more power|نگه داشتن = قدرت بیشتر'),
  M('PASS|پاس', 'Pass|پاس'), M('PASS ↑ / ×2|پاس ↑ / ×2', 'Pass and run|پاس و فرار', 'up'),
  M('THROUGH|عمقی', 'Through ball|پاس عمقی'), M('THROUGH ↑ / ×2|عمقی ↑ / ×2', 'Lofted through ball|پاس عمقی هوایی', 'up'),
  M('SHOOT|شوت', 'Shot|شوت'), M('SHOOT ↑ / ×3|شوت ↑ / ×3', 'Finesse shot|شوت کات‌دار', 'up'),
  M('SHOOT ×2|شوت ×2', 'Low driven shot|شوت زمینی محکم', 'tap2'), M('SHOOT ↓|شوت ↓', 'Chip|چیپ', 'down'),
  M('CROSS|سانتر', 'Cross|سانتر'), M('CROSS ↑|سانتر ↑', 'High cross|سانتر بلند', 'up'), M('CROSS ↓ / ×2|سانتر ↓ / ×2', 'Low cross|سانتر زمینی', 'down'),
  G('↑ ↓ swipe on the button, also after holding|↑ ↓ یعنی کشیدن روی دکمه، حتی بعد از نگه داشتن'),
];
export const SKILLS = [
  G('Running|دویدن'),
  M('SPRINT|سرعت', 'Sprint on or off; hold: while held|روشن یا خاموش؛ نگه داشتن: تا وقتی نگه دارید'), M('SPRINT ×2|سرعت ×2', 'Knock the ball ahead|توپ را جلو انداختن', 'tap2'),
  G('R3, seen from the player|R3، از دید بازیکن'),
  M('side|پهلو', 'Ball roll|غلتاندن توپ', 'side'), M('press|ضربه وسط', 'Fake shot|شوت دروغین', 'press'), M('hold|نگه داشتن', 'Close control|کنترل نزدیک', 'hold'),
  M('back|عقب', 'Drag back|کشیدن به عقب', 'back'), M('forward + side|جلو + پهلو', 'Body feint|فریب بدن', 'feint'), M('back + side|عقب + پهلو', 'Step-over|پا دوتا', 'over'),
  M('forward|جلو', 'Heel to heel|پاشنه به پاشنه', 'ahead'), M('half circle|نیم‌دایره', 'Roulette|رولت', 'half'), M('side, other side|پهلو، پهلوی دیگر', 'Elastico|الاستیکو', 'elastico'),
  M('back, forward|عقب، جلو', 'Rainbow flick|رنگین‌کمان', 'rainbow'), M('circle|دایره', 'Spin|چرخش کامل', 'circle'),
];
export const DEFEND = [
  G('Without the ball|بدون توپ'),
  M('PRESS|پرس', 'Press the man on the ball|پرس روی صاحب توپ'), M('PRESS ×2|پرس ×2', 'A second man too|نفر دوم هم پرس کند', 'tap2'),
  M('STAND|ایستاده', 'Tackle|تکل ایستاده'), M('STAND ×2|ایستاده ×2', 'Shoulder challenge|تنه', 'tap2'), M('STAND, hold|ایستاده، نگه دارید', 'Stay in front of him|ماندن جلوی حریف', 'keep'),
  M('SLIDE|سُر', 'Slide tackle|تکل سُر خوردنی'), M('GK RUSH|خروج', 'The keeper comes out|خروج دروازه‌بان'),
  M('R3', 'Change to the player that way|انتخاب بازیکن آن طرف', 'side'), M('R3 press|ضربه وسط R3', 'Best defender|بهترین مدافع', 'press'),
  G('In the air|توپ هوایی'), M('SHOOT|شوت', 'Header or volley|ضربه‌ی سر یا والی'), M('PASS|پاس', 'Headed pass|پاس با سر'),
];
export const RESTARTS = [
  G('Throw-in, corner, free kick, goal kick|اوت، کرنر، ضربه‌ی آزاد، ضربه‌ی دروازه'),
  M('stick|دسته', 'Aim|نشانه‌گیری'), M('PASS|پاس', 'Short|کوتاه'), M('CROSS|سانتر', 'Long|بلند'),
  M('SHOOT|شوت', 'Direct free kick|شوت مستقیم'), M('R3 side|R3 پهلو', 'Bend the ball|کات دادن', 'side'),
  G('Penalty|پنالتی'), M('SHOOT|شوت', 'Shoot, the stick aims|شوت؛ دسته جهت می‌دهد'), M('stick + SHOOT|دسته + شوت', 'Keeper: dive|دروازه‌بان: شیرجه'),
  G('Keeper with the ball|توپ در دست دروازه‌بان'), M('PASS|پاس', 'Roll or throw|پرتاب دستی'), M('THROUGH|عمقی', 'Fast long throw|پرتاب سریع بلند'), M('CROSS|سانتر', 'Long kick|شوت بلند'),
];
export const PAGES = [
  { en: 'With the ball', fa: 'با توپ', list: KICKS }, { en: 'Running and skills', fa: 'دویدن و تکنیک', list: SKILLS },
  { en: 'Without the ball', fa: 'بدون توپ', list: DEFEND }, { en: 'Restarts', fa: 'شروع دوباره', list: RESTARTS },
];
