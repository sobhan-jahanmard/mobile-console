export const M = (i, name) => { const [en, fa] = name.split('|'); return { i, en, fa }; };
export const G = (name) => { const [en, fa] = name.split('|'); return { g: true, en, fa }; };
export const always = (finisher, grab) => [
  G('Always|همیشه'),
  M('L1', finisher), M('R1 · 1+3', grab), M('R2', 'Guard (↓ R2 low)|دفاع (↓ R2 پایین)'),
  M('R2+L1', 'Combo breaker (full meter)|شکستن کمبو (نوار پر)'),
  M('→ → · ← ←', 'Dash · evade|جهش · جاخالی'), M('→ → 3 / 4', 'Dash strikes|ضربه‌ی جهشی'),
  M('↑ 1 2 3 4', 'Air attacks|ضربه‌های هوایی'), M('↑ · 1 · 2 · 3', 'After a launch: air string|بعد از پرتاب: رشته‌ی هوایی'),
];
