// The football pad: Kombat's stick and buttons with football's own meaning, sprint by pulling the stick far out.
import { createMount, moveList } from '../duel/index.js';
import { BUTTONS } from './buttons.js';
import { hitPattern, pressPattern } from './haptics.js';
import { ATTACK, DEFEND } from './moves.js';

const mountPad = createMount({ buttons: BUTTONS, hitPattern, pressPattern, far: 'hub' });
export function mount(root, actions) {
  root.classList.add('c-duel');
  return mountPad(root, actions);
}
// Without a TV the pad shows words instead of letters (phones.css), so the list does too
const words = s => i => i.replace(/[ABXY]\b|[LR][12]/g, k => { const b = BUTTONS.find(b => b.label === k); return s.lang === 'en' ? b.en : b.sub; });
export const pauseHelp = s => moveList(s, s.lang === 'en' ? 'Controls' : 'دکمه‌ها', [ATTACK, DEFEND], s.tv ? undefined : words(s));
