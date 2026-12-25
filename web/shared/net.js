// اتصال WebSocket به سرور میزبان (relay) با اتصال مجدد خودکار.
// همین فایل در صفحه‌ی میزبان، TV و دسته استفاده می‌شه.

export async function getInfo() {
  const r = await fetch('/api/info', { cache: 'no-store' });
  return r.json();
}

// شناسه‌ی هر تب (sessionStorage): با رفرش و اتصال دوباره همون می‌مونه، ولی دو تب/دو دسته روی
// یه گوشی دو بازیکن جدا حساب می‌شن و جای هم رو نمی‌گیرن
export function deviceId() {
  let id = sessionStorage.getItem('mc.deviceId');
  if (!id) {
    id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    sessionStorage.setItem('mc.deviceId', id);
  }
  return id;
}

/**
 * role: 'host' | 'tv' | 'ctrl'
 * onMessage(msg), onStatus('open' | 'closed')
 */
export function connect({ role, name = '', id = deviceId(), onMessage, onStatus }) {
  let ws = null;
  let closed = false;
  let info = null;
  let viaPort = false, ios = false, lastWord = 0;

  const api = {
    name,
    id,
    get info() { return info; },
    get open() { return !!ws && ws.readyState === 1; },
    send(msg) {
      if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
    },
    close() { closed = true; if (ws) ws.close(); },
  };

  // The console took an update after this page was opened: load it again, to run the same version
  function renewed(m) {
    if (role === 'host' || !m.batch || !info || !info.batch || m.batch === info.batch) return false;
    if (Date.now() - (sessionStorage.getItem('mc.renewed') || 0) < 5000) return false;
    sessionStorage.setItem('mc.renewed', Date.now());
    closed = true;
    location.reload();
    return true;
  }

  async function open() {
    if (closed) return;
    try {
      if (!info) info = await getInfo();
      // The iPhone's server has no /ws on the page's own port
      if (info.platform === 'ios') viaPort = ios = true;
    } catch (e) {
      setTimeout(open, 1000);
      return;
    }
    // اول همون آدرس صفحه (/ws)؛ اگه سرور پشتیبانی نکرد (مثلاً نسخه‌ی قدیمی)، پورت جدای WebSocket
    const url = viaPort ? `ws://${location.hostname}:${info.wsPort}` : `ws://${location.host}/ws`;
    let opened = false;
    ws = new WebSocket(url);
    // Some networks drop the packets without an answer: don't wait for the browser's own two minutes
    const socket = ws, late = setTimeout(() => { if (socket.readyState === 0) { socket.onclose(); socket.onclose = null; socket.close(); } }, 6000);
    ws.onopen = () => {
      clearTimeout(late);
      opened = true;
      ws.send(JSON.stringify({ t: 'hello', role, name: api.name, deviceId: id }));
      onStatus && onStatus('open');
    };
    ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch (e) { return; }
      if (renewed(m)) return;
      lastWord = m.t === 'hostgone' || m.t === 'welcome' ? 0 : performance.now();
      onMessage && onMessage(m);
    };
    ws.onclose = () => {
      clearTimeout(late); lastWord = 0;
      if (!opened && !ios) viaPort = !viaPort;   // وصل نشد: دفعه‌ی بعد اون یکی آدرس
      onStatus && onStatus('closed');
      if (!closed) setTimeout(open, opened ? 800 : 300);
    };
    ws.onerror = () => { try { ws.close(); } catch (e) {} };
  }

  // The host tells a TV its state every two seconds. Silence means the line is dead (Wi-Fi changed, phone slept)
  if (role === 'tv') setInterval(() => { if (lastWord && performance.now() - lastWord > 15000 && api.open) { lastWord = 0; ws.close(); } }, 3000);

  open();
  return api;
}
