// The fictional teams' kits, by their id in manifest.json. pattern: plain | stripes | hoops | half | sash
// skin: how the squad's skin tones start (each player takes the next one)
export const KITS = {
  atash: { home: { shirt: '#d3202f', alt: '#8e0f1d', pattern: 'stripes', shorts: '#f4f4f4', socks: '#d3202f', ink: '#ffffff' }, away: { shirt: '#f2f2f2', alt: '#d3202f', pattern: 'sash', shorts: '#8e0f1d', socks: '#f2f2f2', ink: '#8e0f1d' } },
  moj: { home: { shirt: '#1d5fd1', alt: '#0d2f78', pattern: 'hoops', shorts: '#0d2f78', socks: '#1d5fd1', ink: '#ffffff' }, away: { shirt: '#ffd23c', alt: '#e0a800', pattern: 'plain', shorts: '#0d2f78', socks: '#ffd23c', ink: '#0d2f78' } },
  sarv: { home: { shirt: '#12966a', alt: '#e9f5ef', pattern: 'half', shorts: '#e9f5ef', socks: '#12966a', ink: '#0b2e22' }, away: { shirt: '#20252d', alt: '#12966a', pattern: 'sash', shorts: '#20252d', socks: '#12966a', ink: '#ffffff' } },
  shafaq: { home: { shirt: '#f07f1a', alt: '#1b1b1f', pattern: 'sash', shorts: '#1b1b1f', socks: '#f07f1a', ink: '#ffffff' }, away: { shirt: '#6b3fb5', alt: '#4b2788', pattern: 'stripes', shorts: '#f4f4f4', socks: '#6b3fb5', ink: '#ffffff' } },
};
export const KEEPERS = [
  { shirt: '#c9e23a', alt: '#a6bd1f', pattern: 'plain', shorts: '#22262c', socks: '#c9e23a', ink: '#22262c' },
  { shirt: '#ff7ac0', alt: '#d94f99', pattern: 'plain', shorts: '#22262c', socks: '#ff7ac0', ink: '#22262c' },
];
export const NUMBERS = [1, 4, 7, 11, 9, 2, 3, 5, 6, 8, 10];
export const SKINS = ['#e0ac86', '#8d5a3b', '#c98d63', '#5b3826', '#efc4a2', '#a66e48'];
export const HAIR = ['#1c1512', '#0f0d0d', '#4a2d18', '#14100e', '#b98a4a', '#2a1a12'];
