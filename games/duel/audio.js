// نبرد عناصر — صدا. روی گوشی میزبان ساخته می‌شه و مستقیم داخل همون استریم WebRTC تصویر
// به تلویزیون می‌ره (track صدا کنار track تصویر). پس صدا از بلندگوی تلویزیون پخش می‌شه و
// با کنترل خود تلویزیون کم و زیاد می‌شه؛ گوشی میزبان ساکت می‌مونه.
//
// ورودی: رویدادهای sim (hit, block, swing, ann, …). فایل‌ها: /games/duel/assets/audio/*.mp3
// (فایل نبود؟ اون صدا فقط پخش نمی‌شه، بازی خراب نمی‌شه.)

const DIR = '/games/duel/assets/audio/';
const VARIANTS = {
  whoosh_light: 3, whoosh_heavy: 2, hit_light: 5, hit_heavy: 5, block: 2, bodyfall: 2,
};
const SINGLE = [
  'land', 'jump', 'throw_grab', 'fire_cast', 'fire_impact', 'fire_whoosh', 'ice_cast', 'ice_shatter',
  'ult_charge', 'ult_impact',
  'blade_throw', 'blade_draw', 'blade_hit', 'smoke_ball', 'horse_neigh', 'horse_gallop', 'throne_down', 'dragon_roar', 'dragon_bite',
  'ann_round1', 'ann_round2', 'ann_round3', 'ann_final_round', 'ann_fight', 'ann_ko', 'ann_flawless',
  'ann_wins', 'ann_time', 'ann_finisher',
];
const MUSIC = 'music_fight';
const MUSIC_VOL = 0.34;
const LEVEL = 0.9;             // بلندی کل صدای مسابقه
const OPEN = 20000;            // فیلتر باز: هیچ تغییری در صدا
const MUSIC_LEN = 108.0;      // طول دقیق لوپ music_fight (ثانیه)

export function createAudio({ monitor = false } = {}) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC({ latencyHint: 'interactive' });
  const master = ctx.createGain();
  master.gain.value = LEVEL;
  // کمپرسور ملایم روی کل خروجی: ضربه‌های پشت سر هم کلیپ نکنن
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
  // همه‌ی صدای مسابقه از این فیلتر رد می‌شه تا توقف یه «خفه شدن» نرم باشه، نه بریدن وسط موج
  const veil = ctx.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = OPEN; veil.Q.value = 0.5;
  master.connect(veil); veil.connect(comp);
  const uiBus = ctx.createGain(); uiBus.gain.value = 0.85; uiBus.connect(comp);
  const sfxBus = ctx.createGain(); sfxBus.connect(master);
  const musicBus = ctx.createGain(); musicBus.gain.value = MUSIC_VOL; musicBus.connect(master);
  const annBus = ctx.createGain(); annBus.gain.value = 1.1; annBus.connect(master);

  let dest = null;
  if (ctx.createMediaStreamDestination) {
    dest = ctx.createMediaStreamDestination();
    comp.connect(dest);
  }
  if (monitor || !dest) comp.connect(ctx.destination);

  const buffers = new Map();
  const loading = new Map();
  function load(name) {
    if (buffers.has(name) || loading.has(name)) return loading.get(name) || Promise.resolve(buffers.get(name));
    const p = fetch(DIR + name + '.mp3')
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((ab) => new Promise((ok, bad) => ctx.decodeAudioData(ab, ok, bad)))
      .then((buf) => { buffers.set(name, buf); return buf; })
      .catch(() => { buffers.set(name, null); return null; })
      .finally(() => loading.delete(name));
    loading.set(name, p);
    return p;
  }
  const names = [...SINGLE, MUSIC];
  for (const k in VARIANTS) for (let i = 1; i <= VARIANTS[k]; i++) names.push(`${k}_${i}`);
  const ready = Promise.all(names.map(load));

  const lastPick = {};
  function pick(name) {
    const n = VARIANTS[name];
    if (!n) return name;
    let i = 1 + Math.floor(Math.random() * n);
    if (n > 1 && i === lastPick[name]) i = (i % n) + 1;   // دو بار پشت سر هم همون نسخه نه
    lastPick[name] = i;
    return `${name}_${i}`;
  }

  // صداهای هم‌زمان رو محدود کن (گوشی ضعیف + جلوگیری از شلوغی)
  const voices = [];
  const MAX_VOICES = 14;
  function play(name, { vol = 1, rate = 1, jitter = 0.06, bus = sfxBus, delay = 0 } = {}) {
    const buf = buffers.get(pick(name));
    if (!buf) return null;
    if (voices.length >= MAX_VOICES) { try { voices.shift().stop(); } catch (e) { /* ignore */ } }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(g); g.connect(bus);
    src.start(ctx.currentTime + delay);
    voices.push(src);
    src.onended = () => { const i = voices.indexOf(src); if (i >= 0) voices.splice(i, 1); g.disconnect(); };
    return src;
  }

  // گوینده: موسیقی کمی پایین می‌ره تا صداش واضح باشه
  function announce(name) {
    const src = play(name, { bus: annBus, jitter: 0 });
    if (!src) return;
    const t = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setTargetAtTime(MUSIC_VOL * 0.35, t, 0.05);
    musicBus.gain.setTargetAtTime(MUSIC_VOL, t + src.buffer.duration, 0.3);
  }

  let music = null;
  function startMusic() {
    if (music) return;
    const buf = buffers.get(MUSIC);
    if (!buf) {
      buffers.delete(MUSIC);      // هنوز نیومده، یا بار قبل خطا داده: (دوباره) بگیر
      load(MUSIC).then((b) => { if (b && wantMusic) startMusic(); });
      return;
    }
    music = ctx.createBufferSource();
    music.buffer = buf; music.loop = true;
    // MP3 اول فایل یه سکوت کوتاه (۱۱۰۵ نمونه) و آخرش پدینگ داره؛ بعضی دیکدرها (WebKit) نگهش می‌دارن
    // و لوپ یه وقفه‌ی کوچیک می‌گیره. اگه طول بافر از طول واقعی آهنگ بیشتره، از روی اون رد شو.
    const pad = buf.duration - MUSIC_LEN > 0.015 ? 1105 / 44100 : 0;
    music.loopStart = pad; music.loopEnd = pad + Math.min(MUSIC_LEN, buf.duration - pad);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2);
    music.connect(g); g.connect(musicBus);
    music.start();
    music._g = g;
  }
  function stopMusic(fade = 1.5) {
    wantMusic = false;
    if (!music) return;
    const m = music; music = null;
    const t = ctx.currentTime;
    m._g.gain.cancelScheduledValues(t);
    m._g.gain.setValueAtTime(m._g.gain.value, t);
    m._g.gain.linearRampToValueAtTime(0, t + fade);
    try { m.stop(t + fade + 0.05); } catch (e) { /* ignore */ }
  }
  let wantMusic = false;

  const ANN = {
    fight: 'ann_fight', ko: 'ann_ko', flawless: 'ann_flawless', wins: 'ann_wins', time: 'ann_time',
    finisher: 'ann_finisher', final: 'ann_final_round',
  };

  function onEvent(e) {
    switch (e.type) {
      case 'swing':
        if (e.blade) play('blade_draw', { vol: 0.45, rate: 1.12 });
        else if (e.fire) play('fire_whoosh', { vol: 0.8 });
        play(e.heavy ? 'whoosh_heavy' : 'whoosh_light', { vol: e.heavy ? 0.75 : 0.55 });
        break;
      case 'hit': {
        if (e.echo) break;
        const p = Math.min(1.2, 0.55 + (e.power || 0.5) * 0.5);
        if (e.ult) { play('ult_impact', { vol: 1.1, jitter: 0 }); break; }
        if (e.ice) play('ice_shatter', { vol: 0.9 });
        if (e.fire) play('fire_impact', { vol: 0.85 });
        if (e.dark) play('whoosh_heavy', { vol: 0.8, rate: 0.5 });
        if (e.blade) play('blade_hit', { vol: 0.95 });
        play(e.heavy ? 'hit_heavy' : 'hit_light', { vol: e.blade ? p * 0.6 : p, rate: e.heavy ? 0.92 : 1.05 });
        break;
      }
      case 'block':
        play('block', { vol: 0.75 });
        if (e.counter === 'rostam') { play('throw_grab', { vol: 0.9, rate: 0.75 }); play('whoosh_heavy', { vol: 0.8, rate: 0.6, delay: 0.3 }); }      // the hand closes, then the forehead comes
        if (e.counter === 'kaveh') { play('block', { vol: 0.9, rate: 0.5 }); play('fire_whoosh', { vol: 0.8, rate: 0.8, delay: 0.25 }); }      // the haft rings like an anvil, then the head comes up hot
        break;
      case 'breaker': play('block', { vol: 1, rate: 0.7 }); play('ult_charge', { vol: 0.7, rate: 1.5 }); play('whoosh_heavy', { vol: 0.8, rate: 0.75 }); break;
      case 'cast':
        if (e.ch === 'shadow') { play('whoosh_heavy', { vol: 0.8, rate: 0.55 }); play('ult_charge', { vol: 0.35, rate: 1.7 }); break; }      // صدای بم و کشیده
        if (e.ch === 'rostam') { play('land', { vol: 1, rate: 0.5 }); play('bodyfall', { vol: 0.6, rate: 0.6 }); play('whoosh_heavy', { vol: 0.7, rate: 0.55, delay: 0.08 }); break; }      // stone, not fire
        if (e.ch === 'hashashin') { play('blade_draw', { vol: 0.7 }); break; }      // steel, not fire; the throw itself is heard when it leaves the hand
        play(e.ch === 'frost' ? 'ice_cast' : 'fire_cast', { vol: e.ex ? 1 : 0.85, rate: e.ex ? 0.9 : 1 }); break;
      case 'proj': if (e.k === 'knife') play('blade_throw', { vol: 1, jitter: 0.03 }); break;
      case 'bladeThrow': play('blade_throw', { vol: 1, rate: 1.16, jitter: 0.03 }); break;      // a throwing star is lighter: it sings higher
      case 'bladeDraw': play('blade_draw', { vol: 0.9, jitter: 0.03 }); break;
      case 'neigh': play('horse_neigh', { vol: 0.95, rate: e.low ? 0.92 : 1, jitter: 0.02 }); break;
      case 'gallop': play('horse_gallop', { vol: 1, jitter: 0 }); break;
      case 'throne': play('throne_down', { vol: 1, jitter: 0.02 }); break;      // Zahhak's throne strikes the floor behind him
      case 'roar': play('dragon_roar', { vol: 1.05, jitter: 0 }); break;
      case 'bite': play('dragon_bite', { vol: 1.1, jitter: 0 }); break;
      case 'blaze': play('ult_impact', { vol: 1, rate: 0.85, jitter: 0 }); play('land', { vol: 1, rate: 0.45 }); break;      // Rostam's last blow: the light goes over the whole floor
      case 'grab': play('throw_grab', { vol: 1 }); break;
      case 'tele': case 'appear':
        if (e.ch === 'shadow') { play('whoosh_heavy', { vol: 0.9, rate: e.type === 'tele' ? 0.6 : 1.1 }); break; }
        if (e.ch === 'hashashin') { if (e.type === 'tele') play('smoke_ball', { vol: 1 }); else { play('smoke_ball', { vol: 0.5, rate: 1.35 }); play('whoosh_light', { vol: 0.6, rate: 0.85 }); } break; }
        play('fire_whoosh', { vol: 0.9, rate: e.type === 'tele' ? 0.85 : 1.15 }); break;
      case 'ult': play('ult_charge', { vol: 1, jitter: 0 }); break;
      case 'jump': play('jump', { vol: 0.45 }); break;
      case 'land': play('land', { vol: 0.5 }); break;
      case 'dash': play('whoosh_light', { vol: 0.4, rate: 0.8 }); break;
      case 'fall': play('bodyfall', { vol: 0.9 }); break;
      case 'wall': play('hit_heavy', { vol: 0.9, rate: 0.8 }); play('bodyfall', { vol: 0.8, delay: 0.05 }); break;
      case 'freeze': play('ice_cast', { vol: 0.8, rate: 1.35 }); break;
      case 'slide': play('ice_cast', { vol: 0.7, rate: 1.7 }); play('whoosh_heavy', { vol: 0.7, rate: 0.7 }); break;      // کشیده شدن روی یخ
      case 'shatter': play('ice_shatter', { vol: 0.8 }); break;
      case 'ann':
        if (e.k === 'round') announce('ann_round' + Math.min(3, e.n || 1));
        else if (ANN[e.k]) announce(ANN[e.k]);
        if (e.k === 'fight') { wantMusic = true; startMusic(); }
        if (e.k === 'wins') stopMusic(2.5);
        break;
    }
  }

  // توقف و ادامه: دو ضربه‌ی نرم و گرم با یک نفس فیلترشده؛ توقف پایین می‌ره، ادامه بالا میاد. همه‌اش همین‌جا ساخته می‌شه.
  function tone(f0, f1, at, len, gain, type = 'sine', attack = 0.008) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(uiBus); o.start(t); o.stop(t + len + 0.03);
  }
  let breathBuf = null;
  function breath(f0, f1, at, len, gain) {
    if (!breathBuf) {
      breathBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = breathBuf.getChannelData(0); let low = 0;
      for (let i = 0; i < d.length; i++) { low += ((Math.random() * 2 - 1) - low) * 0.35; d[i] = low; }
    }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
    s.buffer = breathBuf; f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + len * 0.3); g.gain.linearRampToValueAtTime(0, t + len);
    s.connect(f); f.connect(g); g.connect(uiBus); s.start(t, 0, len + 0.02);
  }
  function pauseCue() {
    tone(150, 52, 0, 0.42, 0.5);                                   // body: a soft low knock that sinks
    tone(587.3, 585, 0.01, 0.5, 0.11); tone(1174.7, 1172, 0.01, 0.26, 0.03);
    tone(392, 391, 0.11, 0.75, 0.13); tone(784, 782, 0.11, 0.4, 0.028);
    breath(2600, 320, 0, 0.34, 0.16);
  }
  function resumeCue() {
    tone(392, 392.5, 0, 0.34, 0.1); tone(587.3, 588, 0.09, 0.5, 0.12); tone(1174.7, 1176, 0.09, 0.3, 0.03);
    tone(62, 128, 0.02, 0.26, 0.36);
    breath(380, 3000, 0, 0.3, 0.15);
  }

  let paused = false, away = false, resumedAt = 0, sleep = 0, quit = false;      // quit: the match ended from the pause page
  // سیستم هم می‌تونه صدا رو نگه داره (تماس، قفل صفحه، رفتن به برنامه‌ی دیگه). حالتش روی iOS «interrupted» ـه
  // نه «suspended»، و خودش همیشه برنمی‌گرده.
  function keepRunning() {
    if (paused || away || ctx.state === 'running' || ctx.state === 'closed' || performance.now() - resumedAt < 500) return;
    resumedAt = performance.now();
    ctx.resume().catch(() => {});
  }
  return {
    track: dest ? dest.stream.getAudioTracks()[0] : null,
    ready,
    events(list) {
      keepRunning();
      for (const e of list) onEvent(e);
    },
    setPaused(p) {
      if (p === paused) { keepRunning(); return; }
      paused = p;
      clearTimeout(sleep);
      const t = ctx.currentTime;
      for (const [param, value] of [[veil.frequency, p ? 240 : OPEN], [master.gain, p ? 0 : LEVEL]]) {
        param.cancelScheduledValues(t);
        param.setTargetAtTime(value, t, p ? 0.07 : 0.11);
      }
      if (p) {
        if (ctx.state === 'running') pauseCue();
        // The engine sleeps once the cue has faded, so the music goes on from here afterwards
        sleep = setTimeout(() => { if (paused) ctx.suspend().catch(() => {}); }, 950);
      } else {
        if (!away) ctx.resume().catch(() => {});
        if (!quit) resumeCue();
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
    stopMusic(fade) { quit = paused; stopMusic(fade); },
    /** This audio was made in the middle of a match (the sound moved to another screen): the music is already on */
    join(snap) { if (snap.ph === 'fight') { wantMusic = true; startMusic(); } },
    destroy() {
      clearTimeout(sleep);
      stopMusic(0.2);
      setTimeout(() => ctx.close().catch(() => {}), 400);
    },
  };
}
