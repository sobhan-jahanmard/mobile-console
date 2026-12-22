// Football's buttons. The place in this list is the bit in the game's input (BTN in games/football/sim.js), so the
// order must not change; looks, text and place are free. at/pad: see controllers/duel/buttons.js.
// The four kicks are where every football game has them on a gamepad.
export const BUTTONS = [
  { at: 'bottom', pad: 0, label: 'A', sub: 'پاس', en: 'Pass', color: '#86d9a3' },
  { at: 'right', pad: 1, label: 'B', sub: 'شوت', en: 'Shoot', color: '#ff8f70' },
  { at: 'top', pad: 3, label: 'Y', sub: 'پاس عمقی', en: 'Through', color: '#f3c969' },
  { at: 'left', pad: 2, label: 'X', sub: 'سانتر', en: 'Lob', color: '#7fb4ff' },
  { at: 'r1', pad: 5, label: 'R1', sub: 'کات‌دار', en: 'Finesse', color: '#ffd98a' },
  { at: 'l1', pad: 4, label: 'L1', sub: 'تکنیک', en: 'Skill', color: '#ffffff' },
  { at: 'hub', pad: [6, 7], label: 'R2', sub: 'سرعت', en: 'Sprint', color: '#6fcdf0' },
];
