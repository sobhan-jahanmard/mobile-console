// What the buttons do, for the guide and the pause page. Same form as controllers/duel/moves.js
const G = text => { const [en, fa] = text.split('|'); return { g: true, en, fa }; };
const M = (i, text) => { const [en, fa] = text.split('|'); return { i, en, fa }; };

export const ATTACK = [
  G('Kicks: hold longer for more power|ضربه‌ها: نگه داشتن = قدرت بیشتر'),
  M('A', 'Pass|پاس'), M('Y', 'Through ball|پاس عمقی'), M('X', 'Lob, cross|ارسال هوایی'),
  M('B', 'Shot|شوت'), M('R1 + B', 'Finesse shot|شوت کات‌دار'), M('L1 + B', 'Chip|شوت چیپ'),
  G('Skills|تکنیک‌ها'),
  M('L1', 'Step-over|پا دوتا'), M('L1 + ↕', 'Elastico (stick to the side)|الاستیکو (دسته به پهلو)'),
  M('L1 + ↺', 'Roulette (stick back)|رولت (دسته به عقب)'), M('L1 + X', 'Rainbow flick|رنگین‌کمان'),
  G('Running|دویدن'),
  M('R2', 'Sprint, or pull the stick far out|سرعت، یا دسته را تا بیرون بکشید'),
];
export const DEFEND = [
  G('Without the ball|بدون توپ'),
  M('A', 'Hold: stay in front of him|نگه دارید: جلوی حریف بمانید'), M('B', 'Tackle|تکل ایستاده'), M('X', 'Slide tackle|تکل سُر خوردنی'),
  M('Y / R1', 'Hold: a team mate presses|نگه دارید: فشار هم‌تیمی'), M('L1', 'Switch player|تعویض بازیکن'), M('R2', 'Sprint|سرعت'),
  G('When the ball is coming to you|وقتی توپ در راه است'),
  M('A / B', 'Press early: first-time pass or shot|زودتر بزنید: پاس یا شوت تک‌ضرب'), M('B', 'High ball: header|توپ بلند: ضربه‌ی سر'),
  G('Keeper with the ball|توپ در دست دروازه‌بان'), M('A', 'Throw to a team mate|پرتاب برای هم‌تیمی'),
];
export const PAGES = [{ en: 'Attack', fa: 'حمله', list: ATTACK }, { en: 'Defence', fa: 'دفاع', list: DEFEND }];
