// Football sounds: crowd, whistle, kicks, posts and nets, all made here with WebAudio. No files to load.
// Same outside as Kombat's sound: events(), setPaused(), stopMusic(), join(), destroy() and a track for the TV's stream.
const LEVEL = 0.9, OPEN = 20000, CROWD = 0.2;

export function createAudio({ monitor = false } = {}) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC({ latencyHint: 'interactive' }), gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
  const veil = ctx.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = OPEN; veil.connect(comp);
  const master = gain(LEVEL, veil), sfx = gain(1, master), ui = gain(0.8, comp), tint = ctx.createBiquadFilter(), crowdBus = gain(0, tint);
  tint.type = 'lowpass'; tint.frequency.value = 1600; tint.connect(master);
  let dest = null;
  if (ctx.createMediaStreamDestination) { dest = ctx.createMediaStreamDestination(); comp.connect(dest); }
  if (monitor || !dest) comp.connect(ctx.destination);

  // Two seconds of noise is the source of the crowd, the net, the grass and the ball
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  function hiss(freq, q, len, vol, { to = sfx, type = 'bandpass', end = freq, attack = 0.004, at = 0 } = {}) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
    s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(end, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random() * 1.5); s.stop(t + len + 0.05);
  }
  function tone(f0, f1, len, vol, { type = 'sine', to = sfx, at = 0, attack = 0.004 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(to); o.start(t); o.stop(t + len + 0.03);
  }
  function whistle(at, len) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), trill = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = 'triangle'; o.frequency.value = 2850; o2.type = 'sine'; o2.frequency.value = 3080;
    trill.frequency.value = 38; depth.gain.value = 130; trill.connect(depth); depth.connect(o.frequency); depth.connect(o2.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.02); g.gain.setValueAtTime(0.13, t + len - 0.05); g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g); o2.connect(g); g.connect(sfx);
    for (const x of [o, o2, trill]) { x.start(t); x.stop(t + len + 0.02); }
  }

  // The crowd: three bands of noise that breathe at their own pace
  const swell = gain(1, crowdBus), voices = [];
  let on = false;
  function startCrowd() {
    if (on) return;
    for (const [f, q, v, pace] of [[420, 0.7, 0.9, 0.13], [820, 1.1, 0.6, 0.21], [1500, 1.4, 0.22, 0.34]]) {
      const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = gain(v, swell), lfo = ctx.createOscillator(), deep = gain(v * 0.35, g.gain);
      s.buffer = noise; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.2; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
      s.connect(b); b.connect(g); lfo.frequency.value = pace; lfo.connect(deep); s.start(); lfo.start();
      voices.push(s, lfo);
    }
    on = true;
    crowdBus.gain.cancelScheduledValues(ctx.currentTime);
    crowdBus.gain.setTargetAtTime(CROWD, ctx.currentTime, 0.6);
  }
  function stopCrowd(fade = 1.5) {
    crowdBus.gain.cancelScheduledValues(ctx.currentTime);
    crowdBus.gain.setTargetAtTime(0, ctx.currentTime, Math.max(0.05, fade / 3));
  }
  // up: how much louder, for how long
  function roar(up, hold, fall) {
    const t = ctx.currentTime, g = swell.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(up, t + 0.18); g.setValueAtTime(up, t + hold); g.exponentialRampToValueAtTime(1, t + hold + fall);
  }

  // The crowd breathes with the danger: louder and higher when the ball comes near a goal
  let mood = 0;
  function feel(v) {
    mood = v;
    const t = ctx.currentTime;
    crowdBus.gain.setTargetAtTime(CROWD * (0.72 + 0.75 * v), t, 0.7); tint.frequency.setTargetAtTime(700 + 2600 * v, t, 0.8);
  }
  // Thousands of voices on one vowel: a sigh when it goes past, a shout for a foul
  function voices2(f0, f1, len, vol, at = 0) { for (const [k, v] of [[1, 1], [1.26, 0.6], [1.9, 0.35], [2.7, 0.22]]) hiss(f0 * k, 5, len, vol * v, { end: f1 * k, attack: len * 0.28, at }); }
  // A drum in the stands, now and then
  let drums = 0;
  function drum() {
    if (!on || paused || ctx.currentTime < drums) return;
    drums = ctx.currentTime + 14 + Math.random() * 16;
    [0, 0.5, 1, 1.25, 1.5, 2, 2.5, 3, 3.25, 3.5].forEach((t, i) => { tone(92, 55, 0.2, 0.05, { at: t * 0.62, to: crowdBus }); if (i % 3 === 2) hiss(1900, 1.2, 0.09, 0.22, { at: t * 0.62, to: crowdBus }); });
  }
  const thud = p => { tone(165 + p * 50, 46, 0.12, 0.5 * p + 0.12); hiss(1500 + p * 900, 0.8, 0.045, 0.45 * p + 0.05); };

  function onEvent(e) {
    switch (e.type) {
      case 'mood': startCrowd(); feel(e.v); drum(); break;
      case 'whistle':
        startCrowd();
        if (e.kind === 'end') { whistle(0, 0.28); whistle(0.42, 0.28); whistle(0.84, 1.1); roar(2, 0.8, 2.5); } else if (e.kind === 'pen') { whistle(0, 0.9); roar(3, 1, 3); } else if (e.kind === 'foul') { whistle(0, 0.5); voices2(520, 380, 0.9, 0.16, 0.1); } else if (e.kind === 'offside') { whistle(0, 0.35); voices2(420, 300, 1.1, 0.16, 0.12); } else if (e.kind === 'start') { whistle(0, 0.6); roar(1.7, 0.5, 2); } else whistle(0, 0.18);
        break;
      case 'kick': { const p = e.power; thud(p); if (e.shot) { hiss(2600, 0.6, 0.09, 0.3 * p); roar(1.7, 0.4, 1.4); } break; }
      case 'touch': tone(135, 62, 0.07, 0.1 + 0.08 * (e.power || 0)); break;
      case 'bounce': tone(118, 55, 0.09, 0.28 * e.power + 0.04); break;
      case 'wall': tone(95, 60, 0.16, 0.35); hiss(500, 0.8, 0.12, 0.25); break;
      case 'post': tone(870, 840, 0.7, 0.3, { type: 'triangle' }); tone(1730, 1700, 0.4, 0.12); hiss(900, 1, 0.06, 0.6); roar(2.6, 0.5, 2.2); voices2(640, 420, 1.3, 0.3, 0.12); break;
      case 'save': tone(105, 60, 0.12, 0.5); hiss(700, 0.7, 0.1, 0.5); roar(e.caught ? 1.7 : 2.5, 0.6, 2.2); if (!e.caught) voices2(600, 430, 1.1, 0.24, 0.1); break;
      case 'catch': tone(110, 65, 0.09, 0.3); break;
      case 'block': case 'steal': tone(100, 50, 0.1, 0.4); hiss(650, 0.6, 0.14, 0.35); if (e.type === 'steal') roar(1.35, 0.25, 1); break;
      case 'tackle': hiss(e.kind === 'slide' ? 900 : 1400, 0.5, e.kind === 'slide' ? 0.55 : 0.12, 0.13, { end: 500, attack: 0.03 }); break;
      case 'skill': hiss(2200, 0.9, 0.12, 0.1); roar(1.45, 0.3, 1.2); break;
      case 'fooled': roar(1.9, 0.4, 1.4); break;
      case 'card': voices2(560, 400, 1.2, 0.2, 0.2); break;
      case 'goal': hiss(3200, 0.6, 0.35, 0.35, { end: 1200, at: 0.05 }); roar(4.8, 3.4, 4.2); hiss(620, 0.9, 4.4, 0.35, { attack: 0.3, end: 480 }); hiss(1150, 1.2, 3.6, 0.2, { attack: 0.35, end: 900 }); voices2(480, 560, 2.6, 0.3, 0.1); break;
    }
  }

  let paused = false, away = false, resumedAt = 0, sleep = 0, quit = false;
  function keepRunning() {
    if (paused || away || ctx.state === 'running' || ctx.state === 'closed' || performance.now() - resumedAt < 500) return;
    resumedAt = performance.now();
    ctx.resume().catch(() => {});
  }
  return {
    track: dest ? dest.stream.getAudioTracks()[0] : null,
    ready: Promise.resolve(),
    events(list) { keepRunning(); for (const e of list) onEvent(e); },
    setPaused(p) {
      if (p === paused) { keepRunning(); return; }
      paused = p;
      clearTimeout(sleep);
      const t = ctx.currentTime;
      for (const [param, value] of [[veil.frequency, p ? 240 : OPEN], [master.gain, p ? 0 : LEVEL]]) { param.cancelScheduledValues(t); param.setTargetAtTime(value, t, p ? 0.07 : 0.11); }
      if (p) {
        if (ctx.state === 'running') { tone(587, 585, 0.5, 0.11, { to: ui }); tone(392, 391, 0.75, 0.13, { to: ui, at: 0.1 }); }
        sleep = setTimeout(() => { if (paused) ctx.suspend().catch(() => {}); }, 950);
      } else {
        if (!away) ctx.resume().catch(() => {});
        if (!quit) { tone(392, 392.5, 0.34, 0.1, { to: ui }); tone(587, 588, 0.5, 0.12, { to: ui, at: 0.09 }); }
        quit = false;
      }
    },
    /** The app is in the background: silent at once. Coming back does not start a paused match again */
    setAway(on) {
      if (on === away) return;
      away = on;
      clearTimeout(sleep);
      if (on || paused) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
    },
    stopMusic(fade) { quit = paused; stopCrowd(fade); },
    /** This sound was made in the middle of a match: the crowd is already there */
    join() { startCrowd(); },
    destroy() {
      clearTimeout(sleep);
      stopCrowd(0.2);
      setTimeout(() => ctx.close().catch(() => {}), 400);
    },
  };
}
