// Synthesizer for the music: pads of detuned saw waves, plucked arpeggios with echo, bass and drums, plus
// reverb. The songs (songs.js) are chord progressions with patterns; everything is scheduled with some lead
// time (like the chiptune player in Starbugs), changes crossfade smoothly.
import { SONGS, QUALITIES, STEPS } from './songs.js';

const LOOKAHEAD = 0.3;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

function impulse(ctx, seconds, decay) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
  }
  return buf;
}

export function createMusic(ctx, out, noise) {
  const reverb = ctx.createConvolver();
  reverb.buffer = impulse(ctx, 2.6, 2.4);
  const wet = ctx.createGain();
  wet.gain.value = 0.55;
  reverb.connect(wet).connect(out);
  const delay = ctx.createDelay(2);
  const feedback = ctx.createGain();
  feedback.gain.value = 0.36;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2600;
  delay.connect(tone).connect(feedback).connect(delay);
  const echo = ctx.createGain();
  echo.gain.value = 0.4;
  tone.connect(echo).connect(out);

  let cur = null;
  const fading = [];
  let ticker = null;

  function env(g, t, vol, attack, hold, release) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, hold));
    g.gain.linearRampToValueAtTime(0, t + Math.max(attack, hold) + release);
  }

  // Pad: two slightly detuned saw waves per note through a low-pass filter
  function pad(st, t, notes, dur) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(st.song.padCutoff * 0.6, t);
    f.frequency.linearRampToValueAtTime(st.song.padCutoff, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(st.song.padCutoff * 0.7, t + dur);
    const g = ctx.createGain();
    env(g, t, st.song.padVol, 0.6, dur - 0.2, 0.9);
    f.connect(g).connect(st.bus);
    g.connect(st.rev);
    for (const m of notes) {
      for (const detune of [-8, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = mtof(m);
        o.detune.value = detune;
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 1);
      }
    }
  }

  function pluck(st, t, m, vol) {
    const o = ctx.createOscillator();
    o.type = st.song.pluck ?? 'triangle';
    o.frequency.value = mtof(m);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(4200, t);
    f.frequency.exponentialRampToValueAtTime(700, t + 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);
    o.connect(f).connect(g).connect(st.arp);
    o.start(t);
    o.stop(t + 0.35);
  }

  function bass(st, t, m, dur) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(st.song.bassVol, t + 0.008);
    g.gain.setTargetAtTime(st.song.bassVol * 0.6, t + 0.01, 0.08);
    g.gain.setTargetAtTime(0, t + dur, 0.03);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(260, t + 0.18);
    f.connect(g).connect(st.bus);
    for (const [type, k] of [['sawtooth', 1], ['sine', 0.5]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = mtof(m) * k;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.2);
    }
  }

  function noiseHit(st, t, { type = 'highpass', freq, q = 0.7, dur, vol, rev = false }) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(st.drums);
    if (rev) g.connect(st.rev);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.01);
  }

  const DRUMS = {
    k: (st, t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(0.75, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g).connect(st.drums);
      o.start(t);
      o.stop(t + 0.32);
    },
    h: (st, t) => noiseHit(st, t, { freq: 8000, dur: 0.04, vol: 0.12 }),
    o: (st, t) => noiseHit(st, t, { freq: 7000, dur: 0.22, vol: 0.08 }),
    c: (st, t) => {
      for (const d of [0, 0.012, 0.024]) noiseHit(st, t + d, { type: 'bandpass', freq: 1500, q: 1.2, dur: 0.12, vol: 0.28, rev: true });
    },
  };

  function schedule(st, until) {
    const { song } = st;
    while (st.next < until) {
      const bar = Math.floor(st.step / STEPS);
      const s = st.step % STEPS;
      const chordIndex = Math.floor(bar / song.bars) % song.chords.length;
      const [root, quality] = song.chords[chordIndex];
      const tones = QUALITIES[quality];
      const base = song.key + root;
      const t = st.next;
      // pad at the start of each chord
      if (s === 0 && bar % song.bars === 0) pad(st, t, tones.map((i) => base + i), song.bars * STEPS * song.stepDur);
      // arpeggio from the second round (title) or at once
      const a = song.arp[s];
      if (a !== null && a !== undefined && st.loop >= (song.arpFrom ?? 0)) {
        const oct = Math.floor(a / tones.length);
        pluck(st, t, base + 12 * song.arpOct + tones[a % tones.length] + 12 * oct, song.arpVol);
      }
      const b = song.bass[s];
      if (b && b !== '.' && st.loop >= (song.bassFrom ?? 0)) bass(st, t, base - 24 + (b === 'o' ? 12 : b === 'f' ? 7 : 0), song.stepDur * 1.6);
      if (st.loop >= (song.drumsFrom ?? 0)) {
        for (const [kind, pattern] of Object.entries(song.drums)) if (pattern[s] === 'x') DRUMS[kind](st, t);
      }
      st.next += song.stepDur;
      st.step++;
      if (st.step >= song.chords.length * song.bars * STEPS) {
        st.step = 0;
        st.loop++;
      }
    }
  }

  function tick() {
    const now = ctx.currentTime;
    if (cur && cur.next < now) cur.next = now + 0.02; // after a stall, don't catch up anything
    if (cur) schedule(cur, now + LOOKAHEAD);
    for (let i = fading.length - 1; i >= 0; i--) {
      const st = fading[i];
      schedule(st, Math.min(now + LOOKAHEAD, st.fadeEnd));
      if (st.fadeEnd + 1.5 < now) {
        fading.splice(i, 1);
        st.bus.disconnect();
      }
    }
    if (!cur && !fading.length) {
      clearInterval(ticker);
      ticker = null;
    }
  }

  function startTicker() {
    if (!ticker) ticker = setInterval(tick, 50);
    tick();
  }

  function stop(fade = 0.3) {
    if (!cur) return;
    const st = cur;
    cur = null;
    const t = ctx.currentTime;
    for (const g of [st.bus.gain, st.rev.gain, st.echo.gain]) {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0, t + fade);
    }
    st.fadeEnd = t + fade;
    fading.push(st);
    startTicker();
  }

  function play(id, { fadeOut = 0.6, fadeIn = 0.8 } = {}) {
    if (cur?.id === id) return;
    stop(fadeOut);
    const def = SONGS[id];
    const song = { ...def, stepDur: 60 / def.bpm / 4 };
    const begin = ctx.currentTime + 0.08;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, begin);
    bus.gain.linearRampToValueAtTime(1, begin + fadeIn);
    bus.connect(out);
    const rev = ctx.createGain();
    rev.gain.value = def.reverb ?? 0.35;
    rev.connect(reverb);
    const arp = ctx.createGain();
    arp.connect(bus);
    const echoSend = ctx.createGain();
    echoSend.gain.value = def.echo ?? 0.5;
    arp.connect(echoSend).connect(delay);
    arp.connect(rev);
    delay.delayTime.setValueAtTime(song.stepDur * 3, begin); // dotted eighths
    const drums = ctx.createGain();
    drums.gain.value = def.drumVol ?? 0.8;
    drums.connect(bus);
    cur = { id, song, bus, rev, arp, echo: echoSend, drums, step: 0, loop: 0, next: begin };
    startTicker();
  }

  return {
    get current() {
      return cur?.id ?? null;
    },
    play,
    stop,
    dispose() {
      clearInterval(ticker);
      ticker = null;
      cur = null;
      fading.length = 0;
    },
  };
}
