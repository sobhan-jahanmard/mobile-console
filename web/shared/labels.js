export const sides = ['چپ', 'راست'];
// The first menu. Without a TV (tv === false) nothing shows the QR code all the time, so it gets its own item.
export const catalogItems = s => s.tv === false ? ['play', 'guide', 'gamepads', 'invite', 'quality'] : ['play', 'guide', 'gamepads', 'quality'];
export const menuItems = s => ({
  catalog: catalogItems(s).map(id => ({
    play: 'انتخاب بازی', guide: 'راهنمای بازی', gamepads: 'دسته‌ی بلوتوثی', invite: 'دعوت دوستان (QR)', quality: 'کیفیت تصویر · ' + s.res,
  })[id]),
  paused: ['ادامه‌ی بازی', 'خروج به منوی اصلی'],
  results: ['بازی دوباره', 'منوی اصلی'],
})[s.screen];

export function title(s) {
  return {
    catalog: s.game?.name, guide: 'راهنمای بازی', gamepads: 'دسته‌ی بلوتوثی', invite: 'دعوت دوستان', sides: 'انتخاب سمت',
    characters: 'انتخاب مبارز', ready: 'آماده‌ای؟', loading: 'در حال بارگذاری…',
    game: s.game?.name, paused: 'توقف بازی', results: s.results?.winner ? s.results.winner.name + ' برنده شد' : 'پایان بازی',
  }[s.screen] || 'کنسول موبایل';
}
