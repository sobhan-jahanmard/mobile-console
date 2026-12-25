// Online lobby (WebSocket) and WebRTC data channels for online multiplayer.
// The lobby server only carries presence, invites and tiny signaling messages.
// Everything after the invite (ping probes, menus, inputs, game states) goes peer to peer.

// The public server (server/, on Vercel). An address here opens Random and the friends list in the apps; without one friends
// swap codes. The dev host has its own on port 8787, so tests stay off the public one.
const PUBLIC_URLS = ['wss://consolak.vercel.app/ws'];
let bundledUrls = [];
/** Is there one? */
export function usePublicServer() { bundledUrls = PUBLIC_URLS; return PUBLIC_URLS.length > 0; }
export function onlineUrls() {
  try {
    const fromQuery = new URLSearchParams(location.search).get('online');
    if (fromQuery) return [fromQuery];
    const saved = localStorage.getItem('mc.onlineUrl');
    if (saved) return [saved];
  } catch (e) { /* ignore */ }
  if (bundledUrls.length) return bundledUrls;
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return [`${proto}//${location.hostname}:8787/ws`];
}

// Is there a server to be present on all the time? An app without an address in it only knows its own phone, where none runs.
export function hasServer() {
  try { if (new URLSearchParams(location.search).get('online') || localStorage.getItem('mc.onlineUrl')) return true; } catch (e) { /* ignore */ }
  return bundledUrls.length > 0 || !['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
}

/**
 * Lobby WebSocket with automatic reconnect. Connected means present: friends see this phone and can invite it.
 * look(game) puts it in Football's list, find(game) has the server match it with anyone who searches (onMatch).
 * key, friends(): who this is and the friend codes it knows (web/host/friends.js)
 * idle(): nothing is going on, so the connection may be renewed. The server ends every one after 280 s (Vercel would after 300).
 * eager(): someone is looking at a page that needs the server, so try again at once. Otherwise less and less often.
 */
export function createLobby({ name, urls, key, friends = () => [], eager = () => true, idle = () => false, onChange, onMatch, onFriends, onInvite, onInviteReply, onInviteCancel, onSignal }) {
  let index = 0, deadline, wait = 800, looking = null, finding = '', busy = false;
  let since = 0, started = 0, before = null;
  let ws = null, closed = false, retry = null, currentName = name;
  const state = { status: 'connecting', id: null, code: '', players: [] };

  const emit = () => {
    try { onChange && onChange({ status: state.status, id: state.id, code: state.code, players: state.players.slice() }); }
    catch (e) { console.error(e); }
  };
  const send = (msg) => {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
  };
  function schedule() {
    if (closed) return;
    clearTimeout(deadline);
    clearTimeout(retry);
    index = (index + 1) % urls.length;
    wait = eager() ? 800 : Math.min(60000, wait * 2);
    retry = setTimeout(connect, index ? 0 : wait);
  }
  function handle(m) {
    switch (m.t) {
      case 'welcome':
        clearTimeout(deadline);
        state.id = m.id;
        state.code = typeof m.code === 'string' ? m.code : '';
        state.status = 'ready';
        wait = 800;
        since = performance.now();
        started = m.started || 0;
        before?.close();
        before = null;
        if (finding) ws.send(finding);
        if (looking) send({ t: 'look', on: true, game: looking });
        if (busy) send({ t: 'busy', on: true });
        emit();
        break;
      case 'friends':
        onFriends && onFriends(Array.isArray(m.friends) ? m.friends : [], Array.isArray(m.requests) ? m.requests : []);
        break;
      case 'players':
        state.players = Array.isArray(m.players) ? m.players : [];
        emit();
        break;
      case 'invite':
        if (m.from) onInvite && onInvite(m.from, { game: m.game });
        break;
      case 'match':
        finding = '';
        if (m.peer) onMatch && onMatch(m.peer, !!m.first);
        break;
      case 'invite-reply':
        if (m.from) onInviteReply && onInviteReply(m.from, !!m.accept, !!m.busy);
        break;
      case 'invite-cancel':
        if (m.from) onInviteCancel && onInviteCancel(m.from, !!m.failed);
        break;
      case 'signal':
        if (m.from != null) onSignal && onSignal(m.from, m.data);
        break;
      case 'error':
        console.warn('online lobby:', m.reason);
        break;
    }
  }
  function connect() {
    if (closed) return;
    let sock;
    try { sock = ws = new WebSocket(urls[index]); } catch (e) { state.status = 'offline'; emit(); schedule(); return; }
    deadline = setTimeout(() => {
      if (ws !== sock) return;
      disconnected();
      sock.close();
    }, 10000);                                                  // a server that slept needs a few seconds
    sock.onopen = () => {
      if (ws !== sock) return;
      sock.send(JSON.stringify({ t: 'hello', name: currentName, key, friends: friends(), lobby: false }));
    };
    sock.onmessage = (e) => {
      if (ws !== sock) return;
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      handle(m);
    };
    function disconnected() {
      if (ws !== sock) return;
      ws = null;
      state.status = 'offline';
      state.id = null;
      state.players = [];
      emit();
      schedule();
    }
    sock.onclose = disconnected;
    sock.onerror = () => { try { sock.close(); } catch (e) { /* ignore */ } };
  }
  connect();
  // A second connection first, then the old one goes: the server swaps the two, so friends never see this phone leave
  function renew() {
    const old = before = ws;
    since = performance.now();
    if (finding) send({ t: 'find', on: false });                // nobody may be matched with the old one
    connect();
    setTimeout(() => old.close(), 10000);
  }
  // Two players on two copies of the server can't find each other, so everyone goes to the newest one
  async function newerCopy() {
    const mine = started, sock = ws;
    try {
      const res = await fetch(new URL('/api/health', urls[index].replace(/^ws/, 'http')), { cache: 'no-store', signal: AbortSignal.timeout(4000) });
      const health = await res.json();
      return mine > 0 && health.started > mine && ws === sock;
    } catch (e) { return false; }
  }
  const renewal = setInterval(async () => {
    if (state.status !== 'ready' || !ws || before || !idle()) return;
    if (performance.now() - since > 240000 || eager() && await newerCopy() && state.status === 'ready' && idle()) renew();
  }, 5000);

  return {
    get id() { return state.id; },
    get status() { return state.status; },
    get players() { return state.players; },
    /** Search for anyone who searches for this game, except the ids in skip. null: stop */
    find(game, skip = []) {
      const next = game ? JSON.stringify({ t: 'find', on: true, game, skip }) : '';
      if (finding === next) return;
      finding = next;
      if (state.status !== 'ready') return;                     // sent with the next welcome
      if (game) send(JSON.parse(next)); else send({ t: 'find', on: false });
    },
    /** In the list of players who have this game's page open, or (null) out of it */
    look(game) {
      if (looking === game) return;
      looking = game;
      if (!game) state.players = [];
      send({ t: 'look', on: !!game, game });
    },
    busy(on) { if (busy !== on) { busy = on; send({ t: 'busy', on }); } },
    friendsChanged() { send({ t: 'friends', friends: friends() }); },
    /** Someone waits for it now */
    hurry() { if (!closed && !ws && wait > 800) { wait = 800; clearTimeout(retry); connect(); } },
    invite(to, { game } = {}) { send({ t: 'invite', to, game }); },
    reply(to, accept, busy) { send({ t: 'invite-reply', to, accept: !!accept, busy: !!busy }); },
    /** failed: no direct line between the two phones, so the other one says so too */
    cancel(to, failed) { send({ t: 'invite-cancel', to, failed: !!failed }); },
    signal(to, data) { send({ t: 'signal', to, data }); },
    rename(next) {
      currentName = next;
      if (state.status === 'ready') send({ t: 'name', name: next });
    },
    close() {
      closed = true;
      clearInterval(renewal);
      clearTimeout(deadline);
      clearTimeout(retry);
      const sock = ws;
      ws = null;
      try { sock && sock.close(); } catch (e) { /* ignore */ }
    },
  };
}

/** One WebRTC data channel pair, signaled through the lobby. Works for ping probes and the match channel. */
// Public STUN servers let phones on different networks find each other. On one Wi-Fi the LAN
// candidates work without them; a TURN relay would be needed for strict carrier NATs.
const ICE_SERVERS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

// patient(): people still carry the codes back and forth (web/host/codes.js), so no answer yet is not a failure
export function createDataPeer({ initiator, kind, localIp, signal, onOpen, onMessage, onClose, patient = () => false }) {
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  let dc = null, closed = false, remoteSet = false, signalingStarted = false;
  const pending = [];
  const icePending = [];
  const localIce = [];

  const emit = (msg) => { try { signal({ k: kind, ...msg }); } catch (e) { console.warn('online signal', e); } };
  const emitLocalIce = (msg) => {
    if (signalingStarted) emit(msg);
    else if (localIce.length < 64) localIce.push(msg);
  };
  const flushLocalIce = () => {
    signalingStarted = true;
    for (const msg of localIce.splice(0)) emit(msg);
  };
  const notifyClose = () => {
    if (closed) return;
    close();
    try { onClose && onClose(); } catch (e) { console.error(e); }
  };
  function flush() {
    while (pending.length && dc && dc.readyState === 'open') {
      try { dc.send(pending.shift()); } catch (e) { break; }
    }
  }
  function setupChannel(channel) {
    dc = channel;
    dc.onopen = () => {
      if (closed) return;
      flush();
      try { onOpen && onOpen(); } catch (e) { console.error(e); }
    };
    dc.onmessage = (e) => {
      if (closed) return;
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      try { onMessage && onMessage(m); } catch (err) { console.error(err); }
    };
    dc.onclose = () => { if (!closed) notifyClose(); };
    dc.onerror = () => {};
  }

  pc.onicecandidate = (e) => {
    if (!e.candidate || closed) return;
    const c = e.candidate.toJSON();
    emitLocalIce({ t: 'ice', c });
    // iPhones hide the LAN address behind an mDNS name that another phone may not resolve.
    const MDNS = /\s[0-9a-f-]+\.local\s/i;
    if (localIp && localIp !== '127.0.0.1' && MDNS.test(c.candidate)) {
      emitLocalIce({ t: 'ice', c: { ...c, candidate: c.candidate.replace(MDNS, ` ${localIp} `) } });
    }
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' && !patient()) notifyClose();
  };

  if (initiator) {
    setupChannel(pc.createDataChannel('consolak', { ordered: true }));
    (async () => {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (closed) return;
      emit({ t: 'offer', sdp: pc.localDescription.sdp });
      flushLocalIce();
    })().catch((e) => { console.warn('online offer', e); notifyClose(); });
  } else {
    pc.ondatachannel = (e) => setupChannel(e.channel);
  }

  async function drainIce() {
    while (icePending.length) {
      try { await pc.addIceCandidate(icePending.shift()); } catch (e) { /* ignore */ }
    }
  }

  async function onSignal(m) {
    if (closed || !m) return;
    try {
      if (m.t === 'offer' && !initiator) {
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        remoteSet = true;
        await drainIce();
        const ans = await pc.createAnswer();
        await pc.setLocalDescription(ans);
        if (closed) return;
        emit({ t: 'answer', sdp: pc.localDescription.sdp });
        flushLocalIce();
      } else if (m.t === 'answer' && initiator) {
        await pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
        remoteSet = true;
        await drainIce();
      } else if (m.t === 'ice' && m.c) {
        if (remoteSet) {
          try { await pc.addIceCandidate(m.c); } catch (e) { /* ignore */ }
        } else {
          if (icePending.length < 64) icePending.push(m.c);
        }
      }
    } catch (e) {
      console.warn('online signal handling', e);
    }
  }

  function send(msg) {
    if (closed) return;
    let text;
    try { text = JSON.stringify(msg); } catch { return; }
    // Superseded frames should never build a backlog behind a slow link.
    if (msg.t === 'snap' && !msg.e && dc?.bufferedAmount > 32768) return;
    if (dc && dc.readyState === 'open') {
      try { dc.send(text); return; } catch (e) { /* fall through to queue */ }
    }
    if (pending.length < 256) pending.push(text);
  }

  function close() {
    if (closed) return;
    closed = true;
    pending.length = 0;
    try { if (dc) { dc.onclose = null; dc.close(); } } catch (e) { /* ignore */ }
    try { pc.close(); } catch (e) { /* ignore */ }
  }

  return { pc, send, onSignal, close, get open() { return !!dc && dc.readyState === 'open'; } };
}
