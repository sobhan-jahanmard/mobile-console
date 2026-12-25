// Other phones with Consolak on the same Wi-Fi. No server and no internet: this page knocks on every address of the network
// and joins the relay of each phone that answers, as a 'ctrl' whose id starts with "peer-". Over that line go names, pings,
// invitations and the WebRTC setup of a match, the same things the lobby server carries for players far away.
// One side finding the other is enough: both then have the line.
const PREFIX = 'peer-', PORTS = [8080, 8088];          // the first ports of both apps (ConsoleServer.java, ConsoleServer.swift)
const AT_ONCE = 48, ANSWER = 1000, PAUSE = 5000, PING = 2000;
const validId = id => /^[0-9a-f]{16}$/.test(id);

export const isPeer = deviceId => String(deviceId).startsWith(PREFIX);

/** Every other address of the network, the closest ones first: a router gives them out one after the other */
export function addresses(ip) {
  const [, net, own] = /^(\d+\.\d+\.\d+)\.(\d+)$/.exec(ip || '') || [];
  if (!net || net.startsWith('127.')) return [];
  return Array.from({ length: 254 }, (_, i) => i + 1).filter(n => n !== +own)
    .sort((a, b) => Math.abs(a - own) - Math.abs(b - own)).map(n => `${net}.${n}`);
}

// Does something answer there at all? Given up before the network does, so an empty address leaves no error in the log.
async function knock(host, signal) {
  const stop = new AbortController(), end = () => stop.abort(), timer = setTimeout(end, ANSWER);
  signal.addEventListener('abort', end);
  try { await fetch(`http://${host}/shared/nearby.svg`, { mode: 'no-cors', cache: 'no-store', signal: stop.signal }); return true; }
  catch { return false; }
  finally { clearTimeout(timer); signal.removeEventListener('abort', end); }
}
// Is it Consolak, and new enough? Another page may not read the answer, but a picture that loads says enough.
const isConsolak = host => new Promise(done => {
  const img = new Image(), timer = setTimeout(() => done(false), 3000);
  img.onload = () => { clearTimeout(timer); done(true); };
  img.onerror = () => { clearTimeout(timer); done(false); };
  img.src = `http://${host}/shared/nearby.svg?${Date.now()}`;
});

/**
 * id, name(), busy(): this phone · address(): {ip, httpPort} · reply(connId, msg): to a phone that joined our relay
 * targets: fixed addresses instead of the network (tests, ?lan=ip:port,ip:port)
 */
export function createLan({ id, name, busy, address, reply, targets, onChange, onInvite, onInviteReply, onInviteCancel, onSignal }) {
  const peers = new Map();                    // id -> {id, name, busy, ping, out: WebSocket, in: connId}
  const lines = new Map();                    // address -> WebSocket we opened
  const strangers = new Map();                // address -> when to look again
  let scan = null, sweeps = 0, closed = false;

  const hello = () => ({ k: 'hi', id, name: name(), busy: busy() });
  const post = (peer, m) => {
    const msg = { t: 'lan', ...m };
    if (peer?.out?.readyState === 1) peer.out.send(JSON.stringify(msg));
    else if (peer?.in != null) reply(peer.in, msg);
  };
  const full = peerId => 'lan-' + peerId, find = lanId => peers.get(String(lanId).slice(4));
  const changed = () => { if (!closed) onChange(); };
  function drop(line) {
    for (const [key, p] of peers) {
      if (p.out === line) p.out = null;
      if (p.in === line) p.in = null;
      if (!p.out && p.in == null) { peers.delete(key); changed(); }
    }
  }

  // line: our own WebSocket, or the connId of a phone that joined us
  function receive(line, m) {
    if (closed || m?.t !== 'lan') return;
    if (m.k === 'hi') {
      if (!validId(m.id) || m.id === id) return;
      let p = peers.get(m.id);
      const fresh = !p || (typeof line === 'number' ? p.in !== line : p.out !== line);
      if (!p) peers.set(m.id, p = { id: m.id, ping: null, out: null, in: null });
      const label = String(m.name || '').trim().slice(0, 20) || '?';
      const news = fresh || p.name !== label || p.busy !== !!m.busy;
      Object.assign(p, { name: label, busy: !!m.busy });
      if (typeof line === 'number') p.in = line; else p.out = line;
      if (fresh && typeof line === 'number') reply(line, { t: 'lan', ...hello() });
      if (news) changed();
      return;
    }
    const p = [...peers.values()].find(p => p.in === line || p.out === line);
    if (!p) return;
    const from = { id: full(p.id), name: p.name };
    if (m.k === 'ping') post(p, { k: 'pong', ts: m.ts });
    else if (m.k === 'pong') {
      const ms = Math.round(performance.now() - m.ts);
      if (ms >= 0 && ms < 5000 && ms !== p.ping) { p.ping = ms; changed(); }
    } else if (m.k === 'invite') onInvite(from, { game: String(m.game || '') });
    else if (m.k === 'invite-reply') onInviteReply(from, !!m.accept, !!m.busy);
    else if (m.k === 'invite-cancel') onInviteCancel(from, !!m.failed);
    else if (m.k === 'signal') onSignal(from.id, m.data);
  }

  function open(host) {
    // Android and the dev host answer on the page's own port, the iPhone only on the next one
    const [ip, port] = host.split(':'), urls = [`ws://${host}/ws`, `ws://${ip}:${+port + 1}`];
    (function next() {
      const url = urls.shift();
      if (!url || closed) { lines.delete(host); return; }
      const ws = new WebSocket(url), late = setTimeout(() => ws.close(), 3000);
      let opened = false;
      lines.set(host, ws);
      ws.onopen = () => {
        clearTimeout(late); opened = true;
        ws.send(JSON.stringify({ t: 'hello', role: 'ctrl', name: name(), deviceId: PREFIX + id }));
        ws.send(JSON.stringify({ t: 'lan', ...hello() }));
      };
      ws.onmessage = e => {
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        // Its page came later than its relay, or was loaded again
        if (m.t === 'hostgone') { ws.close(); return; }
        receive(ws, m);
      };
      ws.onclose = () => { clearTimeout(late); drop(ws); if (opened) lines.delete(host); else next(); };
    })();
  }

  async function sweep(signal) {
    const { ip, httpPort } = address() || {};
    // Now and then also the port an Android phone takes when another app has the first one
    const ports = sweeps++ % 2 ? PORTS : PORTS.slice(0, 1);
    const all = targets || ports.flatMap(port => addresses(ip).map(a => `${a}:${port}`));
    const now = performance.now();
    const queue = all.filter(host => host !== `${ip}:${httpPort}` && !lines.has(host) && !(strangers.get(host) > now));
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let host; !signal.aborted && (host = queue.shift());) {
        if (!await knock(host, signal) || signal.aborted) continue;
        if (await isConsolak(host)) { if (!lines.has(host) && !closed) open(host); }
        else strangers.set(host, performance.now() + 60000);
      }
    }));
  }
  function look(on) {
    if (on === !!scan) return;
    if (!on) { scan.abort(); scan = null; return; }
    const { signal } = scan = new AbortController();
    (async () => {
      while (!signal.aborted) {
        await sweep(signal);
        await new Promise(r => setTimeout(r, targets ? 1000 : PAUSE));
      }
    })();
  }
  const pings = setInterval(() => {
    if (scan) for (const p of peers.values()) post(p, { k: 'ping', ts: performance.now() });
    // Its page was not there yet when we said hello
    for (const ws of lines.values()) if (ws.readyState === 1 && ![...peers.values()].some(p => p.out === ws)) ws.send(JSON.stringify({ t: 'lan', ...hello() }));
  }, PING);

  return {
    look, receive, left: drop,
    get players() { return [...peers.values()].map(p => ({ id: full(p.id), name: p.name, busy: p.busy, ping: p.ping })); },
    has: lanId => !!find(lanId),
    /** Name or busy changed */
    tell() { for (const p of peers.values()) post(p, hello()); },
    invite(to, { game } = {}) { post(find(to), { k: 'invite', game }); },
    reply(to, accept, isBusy) { post(find(to), { k: 'invite-reply', accept: !!accept, busy: !!isBusy }); },
    cancel(to, failed) { post(find(to), { k: 'invite-cancel', failed: !!failed }); },
    signal(to, data) { post(find(to), { k: 'signal', data }); },
    close() { closed = true; look(false); clearInterval(pings); for (const ws of lines.values()) ws.close(); },
  };
}
