// The button of voice chat with the opponent online (web/host/voice.js), the same on every pad: a microphone and a ring that says
// how things are. s.voice is only there on the two phones of an online match. Its place is up to each pad, the look is in shell.css.
import { haptic, icon, tap } from './kit.js';
import { label } from '/shared/labels.js';

const MIC = 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21', SLASH = 'M4 3.5 20 20.5';

export const voiceHtml = '<button id="voice" class="voice" hidden></button>';
export function voiceButton(el, press) {
  let now = '', words = '';
  if (press) tap(el, () => { haptic(); press(); });
  return s => {
    const state = press && s.voice || '';
    el.hidden = !state;
    const text = state && label(s, 'voice.' + state);
    if (state === now && text === words) return;
    now = state; words = text;
    el.dataset.state = state;
    el.innerHTML = state ? icon(MIC + (['off', 'quiet', 'blocked'].includes(state) ? SLASH : '')) + (state === 'blocked' ? `<span>${text}</span>` : '') : '';
    el.ariaLabel = text;
  };
}
