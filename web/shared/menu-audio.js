// Original console sounds: glassy partials, a filtered breath, and a very quiet
// evolving instrumental bed. No audio downloads and no per-controller echoes.
const cues = {
  move: [[740, .065, .046], [1481, .1, .012, .013]],
  ok: [[440, .23, .065], [659, .29, .038, .045], [988, .4, .022, .075]],
  back: [[587, .18, .045], [392, .24, .05, .05]],
  open: [[165, .5, .055], [494, .31, .04, .035], [740, .42, .03, .08], [1110, .63, .013, .12]],
  error: [[196, .12, .075], [207, .14, .035], [164, .2, .048, .11]],
  join: [[554, .4, .045], [831, .5, .028, .08]],
};
const chords = [[45,52,59,61,68], [42,49,56,57,64], [38,45,52,57,61], [40,47,54,59,66]];
const hz = n => 440 * 2 ** ((n - 69) / 12);

export function createMenuAudio() {
  let ctx, bus, delay, feedback, timer, chord = 0, active = false, bed = false, stop;
  function note(f, seconds, gain, offset = 0, attack = .006, drift = 1) {
    const osc = ctx.createOscillator(), env = ctx.createGain(), t = ctx.currentTime + offset;
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f * drift, t + seconds);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(.00001, t + seconds);
    osc.connect(env).connect(bus);
    osc.start(t); osc.stop(t + seconds + .02);
  }
  function music() {
    const tones = chords[chord++ % chords.length];
    tones.forEach((n, i) => {
      note(hz(n), 13, .010 / (1 + i * .28), i * .13, 3, 1.002);
      note(hz(n) * .998, 11, .005 / (1 + i * .4), i * .17, 2.8);
    });
    note(hz(tones[3] + 12), 4, .004, 3.25, .35);
    note(hz(tones[4] + 12), 3.5, .003, 4.7, .18);
  }
  function setBed(on) {
    if (bed === on) return;
    bed = on;
    clearInterval(timer);
    if (on) { music(); timer = setInterval(music, 7300); }
  }
  // withMusic false: only the sounds of the buttons (a paused match)
  function enable(on, withMusic = true) {
    if (active === on) {
      if (on && ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
      if (on) setBed(withMusic);
      return;
    }
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { ctx = new AC(); } catch { return; }
      bus = ctx.createGain(); bus.gain.value = 0; bus.connect(ctx.destination);
      delay = ctx.createDelay(); delay.delayTime.value = .167;
      feedback = ctx.createGain(); feedback.gain.value = .19;
      bus.connect(delay).connect(feedback).connect(delay);
      feedback.connect(ctx.destination);
    }
    clearTimeout(stop);
    active = on;
    bus.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .065);
    if (on) {
      ctx.resume().catch(() => {});
      setBed(withMusic);
    } else {
      setBed(false);
      stop = setTimeout(() => {
        ctx.close().catch(() => {});
        ctx = null;
      }, 400);
    }
  }
  function play(id) {
    if (!active || !cues[id]) return;
    for (const args of cues[id]) note(...args);
    if (id === 'open' || id === 'back') {
      const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .28), ctx.sampleRate);
      const values = noise.getChannelData(0);
      for (let i = 0; i < values.length; i++) values[i] = (Math.random() - .5) * .055 * Math.sin(Math.PI * i / values.length);
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
      source.buffer = noise;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(id === 'open' ? 300 : 2400, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(id === 'open' ? 2400 : 300, ctx.currentTime + .28);
      source.connect(filter).connect(bus); source.start();
    }
  }
  return { enable, play };
}

/** The opponent asks for voice chat: a small bell, also in the middle of a match, when the sounds of the menu are off */
export function ping() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = new AC();
  ctx.resume().catch(() => {});
  for (const [f, at, gain] of [[1175, 0, .2], [2350, 0, .05], [1760, .13, .2], [3520, .13, .045]]) {
    const osc = ctx.createOscillator(), env = ctx.createGain(), t = ctx.currentTime + .02 + at;
    osc.frequency.value = f;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + .005);
    env.gain.exponentialRampToValueAtTime(.0001, t + .7);
    osc.connect(env).connect(ctx.destination);
    osc.start(t); osc.stop(t + .72);
  }
  setTimeout(() => ctx.close().catch(() => {}), 1500);
}
