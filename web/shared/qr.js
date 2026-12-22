// The join address as a QR code. The TV page loads the library itself; a phone only when it needs it.
let library = null;
function load() {
  return library = library || (window.qrcode ? Promise.resolve() : new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/vendor/qrcode.js';
    s.onload = resolve;
    s.onerror = () => { s.remove(); library = null; reject(new Error('qrcode.js')); };
    document.head.append(s);
  }));
}
let cachedUrl, cachedSvg;
export async function qrSvg(url) {
  if (url === cachedUrl && cachedSvg) return cachedSvg;
  await load();
  const qr = window.qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  cachedUrl = url;
  return cachedSvg = svg;
}
