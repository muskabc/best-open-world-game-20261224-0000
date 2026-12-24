// audio.js — every sound in Embervale is synthesised with WebAudio:
// a wandering folk melody, hoofbeats, sword whooshes, pickup chimes
// and the bell hymn. Nothing is loaded; silence until first input.

export function makeAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = 0;
  let melodyStep = 0;
  let muted = false;

  // A gentle D-major folk line, played on a soft triangle "lute".
  const MELODY = [
    293.66, 369.99, 440.0, 369.99, 329.63, 293.66, 246.94, 293.66,
    369.99, 440.0, 587.33, 493.88, 440.0, 369.99, 329.63, 0,
    293.66, 369.99, 440.0, 493.88, 587.33, 493.88, 440.0, 369.99,
    329.63, 369.99, 293.66, 0, 246.94, 293.66, 0, 0,
  ];
  const BASS = [146.83, 110.0, 123.47, 98.0];

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startWind();
    return true;
  }

  function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!ctx || freq <= 0) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, { gain = 0.15, freq = 900, q = 1, delay = 0 } = {}) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const env = ctx.createGain();
    env.gain.value = gain;
    src.connect(filter).connect(env).connect(master);
    src.start(t0);
  }

  // Looping filtered noise as valley wind, swelling slowly.
  function startWind() {
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.97 + white * 0.03;
      data[i] = last * 3;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(master);
    src.start();
    lfo.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },

    // Called every frame; schedules the next melody note when due.
    updateMusic(dt, playing) {
      if (!ctx || !playing) return;
      musicTimer -= dt;
      if (musicTimer > 0) return;
      musicTimer = 0.42;
      const note = MELODY[melodyStep % MELODY.length];
      if (note > 0) {
        tone(note, 0.5, { type: 'triangle', gain: 0.11 });
        tone(note * 2, 0.28, { type: 'sine', gain: 0.03 });
      }
      if (melodyStep % 8 === 0) {
        tone(BASS[(melodyStep / 8) % BASS.length | 0], 2.6, { type: 'sine', gain: 0.09 });
      }
      melodyStep++;
    },

    footstep(surface) {
      if (surface === 'snow') noiseBurst(0.09, { gain: 0.05, freq: 1400, q: 0.7 });
      else if (surface === 'sand') noiseBurst(0.08, { gain: 0.04, freq: 700, q: 0.7 });
      else noiseBurst(0.06, { gain: 0.035, freq: 500, q: 0.8 });
    },
    hoofbeat(gallop) {
      noiseBurst(0.07, { gain: gallop ? 0.12 : 0.07, freq: 260, q: 2.2 });
      tone(82, 0.09, { type: 'sine', gain: 0.08, slideTo: 55 });
    },
    splash() { noiseBurst(0.22, { gain: 0.09, freq: 1100, q: 0.6 }); },
    swing() { noiseBurst(0.16, { gain: 0.12, freq: 2100, q: 3 }); },
    spriteHit() {
      tone(620, 0.16, { type: 'square', gain: 0.06, slideTo: 180 });
      noiseBurst(0.12, { gain: 0.08, freq: 900 });
    },
    spriteBurst() {
      [523.25, 659.25, 783.99].forEach((f, i) =>
        tone(f, 0.3, { type: 'triangle', gain: 0.1, delay: i * 0.06 }));
    },
    hurt() { tone(196, 0.25, { type: 'sawtooth', gain: 0.08, slideTo: 130 }); },
    pickup(kind) {
      const base = { sunpetal: 880, pearl: 1174.66, starshard: 1318.5, apple: 659.25, coin: 987.77 }[kind] || 880;
      tone(base, 0.22, { type: 'sine', gain: 0.12 });
      tone(base * 1.5, 0.3, { type: 'sine', gain: 0.09, delay: 0.07 });
    },
    talk() { tone(440 + Math.random() * 120, 0.07, { type: 'triangle', gain: 0.05 }); },
    neigh() {
      tone(587, 0.5, { type: 'sawtooth', gain: 0.05, slideTo: 880 });
      tone(880, 0.4, { type: 'sawtooth', gain: 0.04, slideTo: 440, delay: 0.18 });
    },
    questDone() {
      [392, 493.88, 587.33, 783.99].forEach((f, i) =>
        tone(f, 0.55, { type: 'triangle', gain: 0.13, delay: i * 0.11 }));
    },
    discover() {
      tone(659.25, 0.4, { type: 'sine', gain: 0.1 });
      tone(987.77, 0.5, { type: 'sine', gain: 0.09, delay: 0.12 });
    },
    bellHymn() {
      // The Sunken Bell Hymn: deep struck bells with long decays.
      [146.83, 220, 293.66, 220, 369.99, 293.66].forEach((f, i) => {
        tone(f, 1.8, { type: 'sine', gain: 0.16, delay: i * 0.34 });
        tone(f * 2.76, 0.7, { type: 'sine', gain: 0.04, delay: i * 0.34 });
      });
    },
    fanfare() {
      [293.66, 369.99, 440, 587.33, 440, 587.33, 739.99, 880].forEach((f, i) =>
        tone(f, 0.7, { type: 'triangle', gain: 0.14, delay: i * 0.14 }));
      this.bellHymn();
    },
  };
}
