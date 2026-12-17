// The join address as a QR code. The TV page loads the library itself; a phone only when it needs it.
let library = null;
function load() {
  return library ??= window.qrcode ? Promise.resolve() : new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/vendor/qrcode.js';
    s.onload = resolve;
    s.onerror = () => { s.remove(); library = null; reject(new Error('qrcode.js')); };
    document.head.append(s);
  });
}
export async function qrSvg(url) {
  await load();
  const qr = window.qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 12, scalable: true });
}
