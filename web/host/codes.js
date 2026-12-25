// A match with a friend far away, without any server: what WebRTC needs to know about a phone (its addresses and the key of
// the line) goes into a code that people send each other with a messenger. The invitation goes one way, the reply back.
// A code works once: the addresses are those of this moment.
//   bytes: length · rules of the game · number of the invitation (2) · name · ufrag · pwd (each with its length) ·
//          fingerprint (32) · how many addresses, each: kind, port (2), address (4 or 16) · checksum
const PREFIX = { offer: 'KI1.', answer: 'KR1.' };           // Kombat invitation, Kombat reply
const MAX_ADDRESSES = 8;
const sum = bytes => bytes.reduce((a, b) => (a * 31 + b) & 255, 7);

function addressBytes(ip) {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) { const b = ip.split('.').map(Number); return b.every(n => n < 256) ? b : null; }
  if (!/^[0-9a-f:]+$/i.test(ip) || !ip.includes(':')) return null;               // an mDNS name helps nobody outside
  const [head, tail] = ip.split('::').map(part => part ? part.split(':') : []);
  const words = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return words.length === 8 ? words.flatMap(w => { const n = parseInt(w, 16); return [n >> 8, n & 255]; }) : null;
}
const addressText = b => b.length === 4 ? b.join('.') : Array.from({ length: 8 }, (_, i) => (b[i * 2] << 8 | b[i * 2 + 1]).toString(16)).join(':');

/** sdp and candidates as the browser gave them. type: 'offer' or 'answer' */
export function packCode({ type, rules = 1, number, name, sdp, candidates }) {
  const find = re => re.exec(sdp)?.[1] || '';
  const print = find(/a=fingerprint:sha-256 ([0-9A-F:]+)/i).split(':').map(h => parseInt(h, 16));
  if (print.length !== 32) throw Error('no fingerprint');
  const text = s => { const b = [...new TextEncoder().encode(s)]; return [b.length, ...b]; };
  const seen = new Set(), list = [];
  for (const c of candidates) {
    const [, , protocol, , ip, port, , kind] = c.split(' '), bytes = addressBytes(ip);
    if (protocol?.toLowerCase() !== 'udp' || !bytes || seen.has(ip + port)) continue;
    seen.add(ip + port);
    list.push({ far: kind !== 'host', bytes: [(kind === 'host' ? 0 : 1) | (bytes.length === 16 ? 2 : 0), port >> 8, port & 255, ...bytes] });
  }
  // The addresses the internet sees first: they are the reason for this code
  const kept = list.sort((a, b) => b.far - a.far).slice(0, MAX_ADDRESSES);
  const head = [rules, number >> 8, number & 255, ...text([...name].slice(0, 20).join('')), ...text(find(/a=ice-ufrag:(\S+)/)), ...text(find(/a=ice-pwd:(\S+)/)), ...print];
  // The length is one byte
  while (kept.length && head.length + 3 + kept.reduce((n, a) => n + a.bytes.length, 0) > 255) kept.pop();
  const body = [...head, kept.length, ...kept.flatMap(a => a.bytes)];
  const bytes = [body.length + 2, ...body];
  bytes.push(sum(bytes));
  return { far: kept.some(a => a.far), code: PREFIX[type] + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
}

/** Finds a code in what was pasted, also with the message around it. null: there is none, or a part of it is missing */
export function readInvite(pasted) {
  const [, prefix, raw] = /(KI1\.|KR1\.)([\w-]+)/.exec(String(pasted).replace(/\s+/g, '')) || [];
  if (!prefix) return null;
  try {
    const decode = s => [...atob(s.replace(/-/g, '+').replace(/_/g, '/'))].map(c => c.charCodeAt(0));
    const length = decode(raw.slice(0, 4))[0], chars = Math.ceil(length * 4 / 3);
    if (raw.length < chars) return null;                   // words may follow it without a space, so the code knows its length
    const bytes = decode(raw.slice(0, chars)).slice(0, length);
    if (bytes.length !== length || sum(bytes.slice(0, -1)) !== bytes[length - 1]) return null;
    let at = 1;
    const take = n => { if (at + n > length - 1) throw Error('short'); at += n; return bytes.slice(at - n, at); };
    const text = () => new TextDecoder().decode(new Uint8Array(take(take(1)[0])));
    const [rules] = take(1), [hi, lo] = take(2), name = text().trim(), ufrag = text(), pwd = text();
    if (!/^[\w+/]{4,}$/.test(ufrag) || !/^[\w+/]{22,}$/.test(pwd)) return null;       // they go into an SDP line
    const print = take(32).map(b => b.toString(16).padStart(2, '0').toUpperCase()).join(':');
    const candidates = Array.from({ length: Math.min(MAX_ADDRESSES, take(1)[0]) }, (_, i) => {
      const [kind, a, b] = take(3), ip = addressText(take(kind & 2 ? 16 : 4)), port = a << 8 | b;
      return `candidate:${i + 1} 1 udp ${(kind & 1 ? 1686052607 : 2122260223) - i} ${ip} ${port} typ ${kind & 1 ? 'srflx raddr 0.0.0.0 rport 0' : 'host'}`;
    });
    const type = prefix === PREFIX.offer ? 'offer' : 'answer';
    const sdp = ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
      'c=IN IP4 0.0.0.0', 'a=ice-ufrag:' + ufrag, 'a=ice-pwd:' + pwd, 'a=fingerprint:sha-256 ' + print,
      'a=setup:' + (type === 'offer' ? 'actpass' : 'active'), 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n');
    return { type, rules, number: hi << 8 | lo, name: [...name].slice(0, 20).join('') || '?', sdp, candidates };
  } catch { return null; }
}
