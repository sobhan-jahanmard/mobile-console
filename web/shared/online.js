// Online lobby (WebSocket) and WebRTC data channels for online multiplayer.
// The lobby server only carries presence, invites and tiny signaling messages.
// Everything after the invite (ping probes, menus, inputs, game states) goes peer to peer.

// A development IPA can bundle multiple interfaces of the same lobby.
const bundledUrls = [];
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

/** Lobby WebSocket with automatic reconnect. */
export function createLobby({ name, urls, onChange, onInvite, onInviteReply, onInviteCancel, onSignal }) {
  let index = 0, deadline;
  let ws = null, closed = false, retry = null, currentName = name;
  const state = { status: 'connecting', id: null, players: [] };

  const emit = () => {
    try { onChange && onChange({ status: state.status, id: state.id, players: state.players.slice() }); }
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
    retry = setTimeout(connect, index ? 0 : 800);
  }
  function handle(m) {
    switch (m.t) {
      case 'welcome':
        clearTimeout(deadline);
        state.id = m.id;
        state.status = 'ready';
        emit();
        break;
      case 'players':
        state.players = Array.isArray(m.players) ? m.players : [];
        emit();
        break;
      case 'invite':
        if (m.from) onInvite && onInvite(m.from);
        break;
      case 'invite-reply':
        if (m.from) onInviteReply && onInviteReply(m.from, !!m.accept);
        break;
      case 'invite-cancel':
        if (m.from) onInviteCancel && onInviteCancel(m.from);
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
    }, 4000);
    sock.onopen = () => {
      if (ws !== sock) return;
      sock.send(JSON.stringify({ t: 'hello', name: currentName }));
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

  return {
    get id() { return state.id; },
    get status() { return state.status; },
    get players() { return state.players; },
    invite(to) { send({ t: 'invite', to }); },
    reply(to, accept) { send({ t: 'invite-reply', to, accept: !!accept }); },
    cancel(to) { send({ t: 'invite-cancel', to }); },
    signal(to, data) { send({ t: 'signal', to, data }); },
    rename(next) {
      currentName = next;
      if (state.status === 'ready') send({ t: 'name', name: next });
    },
    close() {
      closed = true;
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

export function createDataPeer({ initiator, kind, localIp, signal, onOpen, onMessage, onClose }) {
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
    if (pc.connectionState === 'failed') notifyClose();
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
