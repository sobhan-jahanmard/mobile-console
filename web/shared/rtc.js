// Video streaming from the host phone to the TV over WebRTC (local network only, no STUN/TURN).
// Signaling goes over the same WebSocket relay:
//   host → tv: {t:'rtc-offer', sdp} , {t:'rtc-ice', c}
//   tv → host: {t:'rtc-answer', sdp}, {t:'rtc-ice', c}

// Quality options for the picture the phone builds (4K deliberately left out)
export const RESOLUTIONS = {
  '480p': { w: 848, h: 480, bitrate: 4000000, label: '480p (SD)' },
  '720p': { w: 1280, h: 720, bitrate: 8000000, label: '720p (HD)' },
  '1080p': { w: 1920, h: 1080, bitrate: 14000000, label: '1080p (Full HD)' },
};
export const STREAM_FPS = 60;
const SDP_MAX_KBPS = 16000;

// ---------------- Sender (host phone) ----------------

/**
 * One connection to one TV.
 * stream: canvas.captureStream()
 * send(msg): send a signaling message to that TV
 * localIp: the phone's LAN IP, to replace the ".local" (mDNS) candidates
 */
export function createSender({ stream, send, localIp, onState, maxBitrate }) {
  let bitrate = maxBitrate || 8000000;
  const pc = new RTCPeerConnection({ iceServers: [] });
  const track = stream.getVideoTracks()[0];
  const tr = pc.addTransceiver(track, { direction: 'sendonly', streams: [new MediaStream([track])] });
  preferH264(tr);
  // صدای بازی (اگه باشه) در یه stream جدا: اگه هم‌stream تصویر باشه، تلویزیون برای هم‌زمانی لب و صدا
  // تصویر رو عقب می‌ندازه و تأخیر بازی بالا می‌ره
  const audio = stream.getAudioTracks()[0];
  if (audio) pc.addTransceiver(audio, { direction: 'sendonly', streams: [new MediaStream([audio])] });

  pc.onicecandidate = (e) => {
    if (!e.candidate) return;
    const c = e.candidate.toJSON();
    send({ t: 'rtc-ice', c });
    // Browsers hide the local IP behind an mDNS name; the TV may not resolve it,
    // so also send a copy with the real IP
    const MDNS = /\s[0-9a-f-]+\.local\s/i;
    if (localIp && localIp !== '127.0.0.1' && MDNS.test(c.candidate)) {
      send({ t: 'rtc-ice', c: { ...c, candidate: c.candidate.replace(MDNS, ` ${localIp} `) } });
    }
  };
  pc.onconnectionstatechange = () => onState && onState(pc.connectionState);

  (async () => {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    send({ t: 'rtc-offer', sdp: pc.localDescription.sdp });
  })().catch((e) => console.warn('rtc offer', e));

  async function tuneEncoder() {
    try {
      const sender = tr.sender;
      const p = sender.getParameters();
      if (!p.encodings || !p.encodings.length) p.encodings = [{}];
      p.encodings[0].maxBitrate = bitrate;
      p.encodings[0].maxFramerate = STREAM_FPS;
      p.encodings[0].scaleResolutionDownBy = 1;
      // اولویت بالا برای بسته‌های ویدیو روی Wi-Fi (DSCP)
      p.encodings[0].priority = 'high';
      p.encodings[0].networkPriority = 'high';
      p.degradationPreference = 'maintain-framerate';
      await sender.setParameters(p);
    } catch (e) { console.warn('rtc params', e); }
  }

  return {
    pc,
    async onSignal(m) {
      if (m.t === 'rtc-answer') {
        await pc.setRemoteDescription({ type: 'answer', sdp: boostBitrate(m.sdp, bitrate) });
        tuneEncoder();
      } else if (m.t === 'rtc-ice' && m.c) {
        try { await pc.addIceCandidate(m.c); } catch (e) { /* ignore */ }
      }
    },
    setMaxBitrate(b) { bitrate = b; if (pc.remoteDescription) tuneEncoder(); },
    replaceTrack(t) { return tr.sender.replaceTrack(t).catch((e) => console.warn('replaceTrack', e)); },
    close() { try { pc.close(); } catch (e) { /* ignore */ } },
  };
}

// On a local network there's plenty of bandwidth: start the encoder at a high bitrate right away
// (otherwise WebRTC starts at ~300kbps and the first seconds are blurry)
function boostBitrate(sdp, bitrate) {
  const kbps = Math.round(bitrate / 1000);
  return sdp.replace(/(a=fmtp:\d+ [^\r\n]+)/g, (line) => {
    if (/apt=|x-google-/.test(line)) return line; // RTX lines and ones already set
    return `${line};x-google-start-bitrate=${Math.round(kbps * 0.75)};x-google-min-bitrate=2000;x-google-max-bitrate=${SDP_MAX_KBPS}`;
  });
}

function preferH264(transceiver) {
  try {
    if (!transceiver.setCodecPreferences || !window.RTCRtpSender || !RTCRtpSender.getCapabilities) return;
    const codecs = RTCRtpSender.getCapabilities('video').codecs;
    const h264 = codecs.filter((c) => /h264/i.test(c.mimeType));
    if (!h264.length) return;
    const rest = codecs.filter((c) => !/h264/i.test(c.mimeType));
    transceiver.setCodecPreferences([...h264, ...rest]);
  } catch (e) { /* not supported */ }
}

// ---------------- Receiver (TV) ----------------

export function createReceiver({ send, onTrack, onState }) {
  const pc = new RTCPeerConnection({ iceServers: [] });
  pc.ontrack = (e) => {
    try {
      // Smallest possible jitter buffer: show each frame as soon as it arrives
      if ('jitterBufferTarget' in e.receiver) e.receiver.jitterBufferTarget = 0;
      if ('playoutDelayHint' in e.receiver) e.receiver.playoutDelayHint = 0;
    } catch (err) { /* ignore */ }
    onTrack(e.streams[0] || new MediaStream([e.track]), e.track);
  };
  pc.onicecandidate = (e) => { if (e.candidate) send({ t: 'rtc-ice', c: e.candidate.toJSON() }); };
  pc.onconnectionstatechange = () => onState && onState(pc.connectionState);

  return {
    pc,
    async onSignal(m) {
      if (m.t === 'rtc-offer') {
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        const ans = await pc.createAnswer();
        await pc.setLocalDescription(ans);
        send({ t: 'rtc-answer', sdp: pc.localDescription.sdp });
      } else if (m.t === 'rtc-ice' && m.c) {
        try { await pc.addIceCandidate(m.c); } catch (e) { /* ignore */ }
      }
    },
    close() { try { pc.close(); } catch (e) { /* ignore */ } },
  };
}

// ---------------- Frame code for measuring latency ----------------
// The host writes the frame number as 16 black/white squares in the bottom-left corner of the video.
// The TV reads it and compares it with the frame number that came through the WebSocket.

const CODE_BITS = 16;
// Square size relative to frame height (16px at 720p)
const cellFor = (h) => Math.round(h / 45);

// مستطیل‌های کد (مختصات از بالا-چپ) — هم برای بوم 2D، هم برای WebGL
export function frameCodeRects(n, w, h) {
  const cell = cellFor(h);
  const out = [{ x: 0, y: h - cell - 4, w: CODE_BITS * cell + 4, h: cell + 4, on: false }];
  for (let i = 0; i < CODE_BITS; i++) out.push({ x: 2 + i * cell, y: h - cell - 2, w: cell, h: cell, on: !!((n >> i) & 1) });
  return out;
}

export function drawFrameCode(ctx, n, w, h) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const r of frameCodeRects(n, w, h)) { ctx.fillStyle = r.on ? '#fff' : '#000'; ctx.fillRect(r.x, r.y, r.w, r.h); }
}

const RC = 8; // squares are scaled down to 8px for reading
let readCanvas = null;
export function readFrameCode(video) {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  if (!readCanvas) {
    readCanvas = document.createElement('canvas');
    readCanvas.width = CODE_BITS * RC;
    readCanvas.height = RC;
  }
  const cell = cellFor(vh);
  const ctx = readCanvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, 2, vh - cell - 2, CODE_BITS * cell, cell, 0, 0, readCanvas.width, readCanvas.height);
  const data = ctx.getImageData(0, 0, readCanvas.width, readCanvas.height).data;
  let n = 0;
  for (let i = 0; i < CODE_BITS; i++) {
    const k = ((RC / 2) * readCanvas.width + i * RC + RC / 2) * 4;
    if (data[k] + data[k + 1] + data[k + 2] > 382) n |= 1 << i;
  }
  return n;
}
