import { tr } from '../shared/labels.js';

const rows = [
  [['Display', 'نمایشگر'], ['TV browser', 'مرورگر تلویزیون'], ['TV + HDMI', 'تلویزیون با کابل'], ['Phones', 'گوشی‌ها']],
  [['Network', 'شبکه'], ['Wi-Fi', 'وای‌فای'], ['Phone hotspot', 'هات‌اسپات گوشی'], ['Offline', 'بدون شبکه']],
  [['Controllers', 'دسته‌ها'], ['Phones', 'گوشی‌ها'], ['Bluetooth pads', 'دسته بلوتوثی'], ['Phone + pad', 'گوشی و دسته']],
];
const symbols = [
  ['<i>TV</i>', '<i>HDMI</i>', '<i></i><i></i>'],
  ['<b>◔</b>', '<b>◎</b>', '<b>⊘</b>'],
  ['<img src="/shared/phone.webp">', '<img src="/shared/pad.webp">', '<img src="/shared/phone.webp"><img src="/shared/pad.webp">'],
];
export function createSetup(root, s, wired, finish, language) {
  const el = document.createElement('section');
  el.id = 'setup';
  el.hidden = true;
  root.append(el);
  let page, cursor, choice, switching = false;
  const connected = () => choice[1] === 2 ? wired() : s.tvs.size > 0;
  const t = (en, fa) => tr(s, en, fa);
  function button(id, text, active = false) {
    return `<button data-option="${id}" class="${active ? 'chosen' : ''} ${cursor === id ? 'focus' : ''}">${text}</button>`;
  }
  function render() {
    el.dir = s.lang === 'fa' ? 'rtl' : 'ltr';
    const [screen, network, pad] = choice;
    if (page === 'language') {
      el.innerHTML = `<img class="orbit" src="/shared/orbit.webp"><h1>Choose your language　·　انتخاب زبان</h1>
        <div dir="ltr">${button(0, 'English', s.lang !== 'fa')}${button(1, 'فارسی', s.lang === 'fa')}</div>
        <div>${button(9, s.lang === 'fa' ? 'ادامه' : 'Continue', true)}</div>`;
      return;
    }
    const offline = network === 2;
    const networkText = [
      t('Connect all devices to the same Wi-Fi.', 'همه دستگاه‌ها را به یک وای‌فای وصل کنید.'),
      t('Turn on the host hotspot and join it from the other devices.', 'هات‌اسپات میزبان را روشن کنید و دستگاه‌های دیگر را به آن وصل کنید.'),
      t('Play installed games solo or connect Bluetooth pads.', 'بازی‌های نصب‌شده را تک‌نفره یا با دسته بلوتوثی بازی کنید.'),
    ][network];
    const back = button(10, t('Back', 'بازگشت'));
    const next = button(9, page === 'options' ? t('Show instructions', 'نمایش راهنما') : t('Continue', 'ادامه'), true);
    if (page === 'options') {
      el.innerHTML = `<h1>${t('Choose your setup', 'انتخاب روش بازی')}</h1>` + rows.map(([title, ...items], row) =>
        `<div class="optionRow"><strong>${t(...title)}</strong>${items.map((item, i) =>
          button(row * 3 + i, `<span dir="ltr">${symbols[row][i]}</span>${offline && row === 2 && i === 0 ? t('Phone · Solo', 'گوشی · تک‌نفره') : t(...item)}`, choice[row] === i)).join('')}</div>`).join('') +
        `<p>${networkText}</p><div>${back}${next}</div>`;
      return;
    }
    const address = s.info && (s.info.ip !== '127.0.0.1' || s.info.platform === 'dev')
      ? `<code dir="ltr">http://${s.info.ip}:${s.info.httpPort}/tv</code>` : t('Waiting for a network…', 'در انتظار اتصال شبکه…');
    const displayText = [
      t('Open Chrome on the TV and enter:', 'در کروم تلویزیون این آدرس را وارد کنید:'),
      t('Connect HDMI and select its input on the TV.', 'کابل را وصل و ورودی مربوطه را روی تلویزیون انتخاب کنید.'),
      t('Navigate with the glass controls on the phones.', 'با دکمه‌های شیشه‌ای گوشی‌ها حرکت کنید.'),
    ][screen];
    const controlText = [
      offline ? t('Choose Single Player to fight the CPU.', 'برای مبارزه با کامپیوتر، تک‌نفره را انتخاب کنید.') :
        t('Scan the Home QR code with another phone.', 'با گوشی دوم کد صفحه اصلی را اسکن کنید.'),
      t('Pair both gamepads in the host’s Bluetooth settings.', 'هر دو دسته را در تنظیمات بلوتوث میزبان وصل کنید.'),
      t('Pair a Bluetooth pad. The host phone is also a controller.', 'یک دسته بلوتوثی وصل کنید. خود گوشی میزبان هم دسته است.'),
    ][pad];
    const waiting = page === 'wait';
    el.innerHTML = `<h1>${waiting ? t('Waiting for TV…', 'در انتظار تلویزیون…') : t('Get connected', 'راهنمای اتصال')}</h1>
      <strong>${choice.map((i, r) => t(...rows[r][i + 1])).join('　 /　 ')}</strong>
      <p>1. ${networkText}</p><p>2. ${displayText}</p>
      ${screen !== 2 && !offline ? `<div>${screen === 1 ? t('Or use TV Chrome: ', 'یا در کروم تلویزیون: ') : ''}${address}</div>` : ''}
      <p>3. ${controlText}</p><div>${back}${waiting ? '' : next}</div>`;
  }
  function select(id) {
    if (page === 'language') {
      if (id === 9) { if (!s.lang) s.lang = 'en'; page = 'options'; } else s.lang = id === 1 ? 'fa' : 'en';
      cursor = id;
      language();
    } else if (id === 10) {
      if (page === 'options' && switching) return finish(null);
      page = page === 'options' ? 'language' : 'options';
      cursor = page === 'language' ? +(s.lang === 'fa') : 9;
    } else if (id === 9) {
      if (page === 'options') { page = 'guide'; cursor = 9; }
      else if (choice[0] === 2 || connected()) return finish(choice);
      else { page = 'wait'; cursor = 10; }
    } else {
      const row = Math.floor(id / 3);
      choice[row] = id % 3;
      if (choice[1] === 2) {
        if (row === 1) {
          if (choice[0] === 0) choice[0] = 1;
        } else if (!choice[0]) choice[1] = 0;
      }
      cursor = id;
    }
    render();
  }
  el.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button) select(+button.dataset.option);
  });
  return {
    update() {
      if (s.screen !== 'setup') { switching = true; el.hidden = true; return; }
      if (el.hidden) {
        choice = s.mode ? [...s.mode] : [0, 0, 0];
        page = s.lang ? 'options' : 'language';
        cursor = s.lang ? 9 : 0;
        el.hidden = false;
      }
      if (page === 'wait' && connected()) return finish(choice);
      render();
    },
    navigate(key) {
      if (key === 'options' || key === 'info') return;
      if (key === 'ok') return select(cursor);
      if (key === 'back') return page !== 'language' && select(10);
      const ids = [...el.querySelectorAll('button')].map(b => +b.dataset.option);
      const delta = key === 'up' || key === 'left' ? -1 : 1;
      const stride = page === 'options' && ['up','down'].includes(key) && cursor < 9 ? 3 : 1;
      cursor = ids[(ids.indexOf(cursor) + delta * stride + ids.length) % ids.length];
      render();
    },
  };
}
