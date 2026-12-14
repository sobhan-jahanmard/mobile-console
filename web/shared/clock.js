// Clock sync with the host phone (NTP-style) for measuring latency across devices.
// The client sends {t:'sync', c}, the host replies {t:'sync', c, h} with its own performance.now().
// offset = h - (c + c1)/2. From recent samples we keep the one with the lowest RTT,
// because a shorter round trip means a smaller error (at most rtt/2).
export function createClock(send) {
  const samples = [];
  let offset = null, err = null, timer = null, count = 0;

  const ping = () => send({ t: 'sync', c: performance.now() });

  function onSync(m) {
    const c1 = performance.now();
    const rtt = c1 - m.c;
    if (!(rtt >= 0 && rtt < 3000) || typeof m.h !== 'number') return;
    samples.push({ rtt, off: m.h - (m.c + c1) / 2 });
    while (samples.length > 12) samples.shift();
    const best = samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    offset = best.off;
    err = best.rtt / 2;
  }

  function stop() { clearTimeout(timer); clearInterval(timer); timer = null; }

  // After each (re)connect: a few quick samples, then one every 2 seconds.
  // Clear old samples, because a reloaded host page restarts its performance.now() from zero.
  function start() {
    stop();
    samples.length = 0; offset = null; err = null; count = 0;
    const burst = () => {
      ping();
      if (++count < 6) timer = setTimeout(burst, 150);
      else timer = setInterval(ping, 2000);
    };
    burst();
  }

  return {
    start, stop, onSync,
    get offset() { return offset; },
    get err() { return err; },
    /** A time on this device's clock → the same moment on the host clock (null until synced) */
    host(t = performance.now()) { return offset == null ? null : t + offset; },
  };
}
