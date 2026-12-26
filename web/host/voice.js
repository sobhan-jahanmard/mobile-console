// Voice chat with the opponent of an online match (Friends and Random). The sound goes over the direct line of the match
// itself (createDataPeer in web/shared/online.js): one more track on the same connection, so no server hears or carries it.
//
// Both have to want it. Before the match each of them picks on or off (S.online.voice), and it only starts when both said on.
// Later the button asks: the other one hears a ping, their button gets a golden ring, and nothing is heard until they press it.
// Once they agreed, either of them can silence it at any time: then neither hears the other, and only who silenced it can
// bring it back. The microphone is open only while both can hear each other.
//
// Messages on the data channel, { t: 'voice', m, … }: hello { want } · ask · stop (no longer asks) · yes · no (that was too late) ·
// quiet { on } · sdp { sdp }. An app without voice chat never says hello, and then there is no button.
import { micSession } from '../shared/session.js';

const ASK_TIME = 20000, PING_GAP = 10000, BLOCKED_TIME = 4000;

/** The microphone: { track, stop() }. Throws when the phone does not allow it */
export async function openMic() {
  micSession(true);
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    const [track] = stream.getAudioTracks();
    return { track, stop() { track.stop(); micSession(false); } };
  } catch (error) {
    micSession(false);
    throw error;
  }
}

/** What the other phone sends: hear(stream, on) */
export function createSpeaker() {
  let el = null;
  return {
    hear(stream, on) {
      if (!el) { if (!on) return; el = new Audio(); }
      if (stream && el.srcObject !== stream) el.srcObject = stream;
      el.muted = !on;
      if (on) el.play().catch(error => console.warn('voice', error));
    },
    close() { if (el) { el.pause(); el.srcObject = null; el = null; } },
  };
}

/**
 * pc: the connection of the match · first: this side makes the offers · want: picked before the match
 * send(msg): to the other phone · mic(): openMic · speaker: createSpeaker() · onChange(): the button looks different now · onPing(): the other one asks
 */
export function createVoice({ pc, first, want, send, mic: open, speaker, onChange, onPing, now = () => performance.now() }) {
  let there = false, agreed = false, asking = false, asked = false, quiet = false, theirQuiet = false;
  let away = false, blocked = false, busy = false, closed = false;
  let mic = null, sender = null, offered = false, stream = null, pinged = -Infinity, work = Promise.resolve();
  let askTimer, blockedTimer;
  const live = () => agreed && !quiet && !theirQuiet && !away && !closed;
  const say = (m, more) => send({ t: 'voice', m, ...more });
  const drop = () => { mic?.stop(); mic = null; };

  // One after the other: what counts is how things are when its turn comes
  const inTurn = job => { work = work.then(() => closed ? undefined : job()).catch(error => console.warn('voice', error)); return work; };
  const sync = () => inTurn(async () => {
    speaker.hear(stream, live());
    if (!live()) { drop(); await sender?.replaceTrack(null); return; }
    if (!mic) {
      try { mic = await open(); } catch { if (live()) { refuse(); silence(true); } return; }
      if (!live()) { drop(); return; }
    }
    if (first && !offered) {
      offered = true;
      sender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;
      await pc.setLocalDescription(await pc.createOffer());
      const { type, sdp } = pc.localDescription;
      say('sdp', { sdp: { type, sdp } });
    }
    if (mic) await sender?.replaceTrack(mic.track);
  });
  const describe = sdp => inTurn(async () => {
    if (sdp?.type === 'offer' && !first) {
      await pc.setRemoteDescription(sdp);
      const line = pc.getTransceivers().find(x => x.receiver.track.kind === 'audio');
      line.direction = 'sendrecv';
      sender = line.sender;
      await pc.setLocalDescription(await pc.createAnswer());
      say('sdp', { sdp: { type: 'answer', sdp: pc.localDescription.sdp } });
      if (mic && live()) await sender.replaceTrack(mic.track);
    } else if (sdp?.type === 'answer' && first && offered) await pc.setRemoteDescription(sdp);
  });

  function refuse() {
    blocked = true;
    clearTimeout(blockedTimer);
    blockedTimer = setTimeout(() => { blocked = false; onChange(); }, BLOCKED_TIME);
    onChange();
  }
  function stopAsking(tell) {
    clearTimeout(askTimer);
    if (asking && tell) say('stop');
    asking = false;
  }
  function agree() {
    stopAsking(false);
    agreed = true;
    asked = quiet = theirQuiet = false;
    sync();
    onChange();
  }
  function silence(on) {
    quiet = on;
    say('quiet', { on });
    sync();
    onChange();
  }

  pc.ontrack = e => { stream = e.streams[0] || new MediaStream([e.track]); speaker.hear(stream, live()); };
  say('hello', { want: !!want });

  return {
    /** '' (no voice chat with this phone) · off · asking · asked · on · quiet (silenced here) · alone (silenced over there) · blocked (no microphone) */
    look: () => !there || closed ? '' : blocked ? 'blocked' : agreed ? quiet ? 'quiet' : theirQuiet ? 'alone' : 'on' : asked ? 'asked' : asking ? 'asking' : 'off',
    async press() {
      if (!there || closed || busy) return;
      if (agreed) return silence(!quiet);
      if (asking) { stopAsking(true); onChange(); return; }
      // The phone's own question comes now, before the other player is asked
      busy = true;
      try { (await open()).stop(); } catch { if (!closed) refuse(); return; } finally { busy = false; }
      if (closed || agreed) return;
      if (asked) { say('yes'); agree(); return; }
      asking = true;
      say('ask');
      askTimer = setTimeout(() => { stopAsking(true); onChange(); }, ASK_TIME);
      onChange();
    },
    on(msg) {
      if (closed) return;
      switch (msg.m) {
        case 'hello':
          if (there) return;
          there = true;
          if (want && msg.want) return agree();
          break;
        case 'ask':
          if (agreed) return;
          if (asking) { say('yes'); return; }                // both asked at the same moment; each waits for the other's yes
          asked = true;
          if (now() - pinged >= PING_GAP) { pinged = now(); onPing(); }
          break;
        case 'stop': asked = false; break;
        case 'yes':
          if (agreed) return;
          if (asking) return agree();
          say('no');
          return;
        case 'no':
          stopAsking(false);
          agreed = asked = false;
          sync();
          break;
        case 'quiet': theirQuiet = !!msg.on; sync(); break;
        case 'sdp': describe(msg.sdp); return;
        default: return;
      }
      onChange();
    },
    /** The app is in the background: nobody is listened to there */
    setAway(on) { if (away !== on) { away = on; sync(); } },
    close() {
      if (closed) return;
      closed = true;
      clearTimeout(askTimer);
      clearTimeout(blockedTimer);
      drop();
      speaker.close();
    },
  };
}
