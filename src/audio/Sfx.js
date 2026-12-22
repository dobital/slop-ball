// Synthetic sound effects via WebAudio; the music is played by the synthesizer (Music.js). The handling of
// blocked audio (autoplay), tab changes and iOS standby is taken from Starbugs.
import { FLAGS, TOUCH } from '../config.js';
import { createMusic } from './Music.js';

let ctx = null;
let master = null;
let musicGain = null;
let noiseBuf = null;
let muted = FLAGS.selftest;
let music = null;
let song = null; // requested song, also while muted
let held = false; // audio paused on purpose (game is resting)
let clock = null; // audio clock at the last tap: { time, at } (see wake)
let resumedAt = 0;
let away = false; // page was away (tab, other app, standby)
const STANDALONE = typeof window !== 'undefined' && (navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches);
const last = {};
const MUTE_KEY = 'slopball.muted';

try {
  if (!FLAGS.selftest && globalThis.localStorage?.getItem(MUTE_KEY) === '1') muted = true;
} catch {
  // storage blocked
}

function ensure() {
  if (muted) return null;
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.4;
    // soft limiter so many simultaneous effects don't overdrive
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.55;
    musicGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    music = createMusic(ctx, musicGain, noiseBuf);
  }
  if (!held && (ctx.state === 'suspended' || ctx.state === 'interrupted')) ctx.resume();
  return ctx;
}

// Rebuild the audio: after standby or a tab change iOS often won't start a context again
function rebuild() {
  const old = ctx;
  music?.dispose();
  ctx = master = musicGain = noiseBuf = music = clock = null;
  away = false;
  try {
    old?.close?.()?.catch(() => {});
  } catch {
    // an interrupted context can't be closed – never mind
  }
  const c = ensure();
  if (!c) return;
  const blip = c.createBufferSource();
  blip.buffer = c.createBuffer(1, 1, c.sampleRate);
  blip.connect(c.destination);
  blip.start(0);
  c.resume();
  if (song) music.play(song);
}

function throttle(name, ms) {
  const now = performance.now();
  if (last[name] && now - last[name] < ms) return false;
  last[name] = now;
  return true;
}

function tone({ type = 'sine', from, to = from, dur = 0.1, vol = 0.2, at = 0, attack = 0.004 }) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise({ dur = 0.3, vol = 0.3, freq = 1200, to = 200, type = 'lowpass', at = 0 }) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur);
}

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const note = (semis, base = 523.25) => base * 2 ** (semis / 12);

export const Sfx = {
  unlock() {
    ensure();
  },
  get muted() {
    return muted;
  },
  // Safari on phones after a tab/app change or standby: audio only comes back with the next tap
  get waiting() {
    return TOUCH && !STANDALONE && away && !!ctx && !muted && !held;
  },
  toggleMute() {
    muted = !muted;
    try {
      globalThis.localStorage?.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // never mind
    }
    if (muted) music?.stop(0.1);
    else if (ensure() && song) music.play(song);
    return muted;
  },
  move() {
    if (throttle('move', 35)) tone({ type: 'sine', from: 980, to: 900, dur: 0.035, vol: 0.035 });
  },
  // Flipper goes up: short mechanical clack
  flipper() {
    if (!throttle('flipper', 30)) return;
    noise({ dur: 0.05, vol: 0.12, freq: 2400, to: 600, type: 'bandpass' });
    tone({ type: 'square', from: 180, to: 90, dur: 0.04, vol: 0.05 });
  },
  // the ball is hit hard by a flipper
  thwack(speed) {
    if (!throttle('thwack', 50)) return;
    tone({ type: 'triangle', from: 220, to: 110, dur: 0.07, vol: Math.min(0.14, speed / 12000) });
  },
  bumper() {
    if (!throttle('bumper', 25)) return;
    tone({ type: 'square', from: 420, to: 210, dur: 0.09, vol: 0.08 });
    noise({ dur: 0.08, vol: 0.1, freq: 3000, to: 900, type: 'bandpass' });
  },
  sling() {
    if (!throttle('sling', 40)) return;
    tone({ type: 'sawtooth', from: 160, to: 80, dur: 0.06, vol: 0.06 });
    noise({ dur: 0.05, vol: 0.08, freq: 1800, to: 500 });
  },
  // Rollover lane: tone rises with the lane
  lane(i = 0) {
    tone({ type: 'triangle', from: note(PENTA[i + 2]), dur: 0.14, vol: 0.1 });
  },
  target() {
    tone({ type: 'square', from: 760, to: 520, dur: 0.06, vol: 0.06 });
  },
  squash() {
    noise({ dur: 0.18, vol: 0.18, freq: 900, to: 140 });
    tone({ type: 'sawtooth', from: 300, to: 70, dur: 0.16, vol: 0.07 });
  },
  crystal(k = 0) {
    if (!throttle('crystal', 30)) return;
    tone({ type: 'triangle', from: note(PENTA[(k % 5) + 3]), dur: 0.22, vol: 0.09 });
    tone({ type: 'sine', from: note(PENTA[(k % 5) + 3] + 12), dur: 0.12, vol: 0.04, at: 0.02 });
  },
  // a crystal is fully charged and lights up
  glow() {
    [0, 4, 7, 12, 16].forEach((s, i) => tone({ type: 'triangle', from: note(s + 5), dur: 0.42, vol: 0.08, at: i * 0.05 }));
    noise({ dur: 0.5, vol: 0.06, freq: 9000, to: 3000, type: 'highpass' });
  },
  star() {
    [0, 7, 12].forEach((s, i) => tone({ type: 'sine', from: note(s + 12), dur: 0.18, vol: 0.07, at: i * 0.04 }));
  },
  rock() {
    if (throttle('rock', 30)) noise({ dur: 0.12, vol: 0.16, freq: 700, to: 150 });
  },
  warp() {
    tone({ type: 'sine', from: 200, to: 1600, dur: 0.6, vol: 0.09 });
    noise({ dur: 0.6, vol: 0.08, freq: 400, to: 5000, type: 'bandpass' });
  },
  // a planet disappears in the black hole
  swallow() {
    tone({ type: 'sine', from: 600, to: 40, dur: 0.7, vol: 0.12 });
    noise({ dur: 0.7, vol: 0.1, freq: 1500, to: 60 });
  },
  // Ball into the scoop, the reactor or onto the ramp
  hold() {
    tone({ type: 'triangle', from: 300, to: 600, dur: 0.18, vol: 0.08 });
    noise({ dur: 0.2, vol: 0.06, freq: 500, to: 2500, type: 'bandpass' });
  },
  ramp() {
    [0, 2, 4, 7, 9, 12].forEach((s, i) => tone({ type: 'square', from: note(s, 392), dur: 0.08, vol: 0.04, at: i * 0.07 }));
  },
  // Plunger is drawn (pitch rises with the strength) and released
  pull(k) {
    if (throttle('pull', 70)) tone({ type: 'sine', from: 200 + k * 500, dur: 0.05, vol: 0.03 });
  },
  launch() {
    noise({ dur: 0.25, vol: 0.18, freq: 600, to: 4000, type: 'bandpass' });
    tone({ type: 'triangle', from: 120, to: 420, dur: 0.18, vol: 0.08 });
  },
  mult() {
    [0, 4, 7, 12].forEach((s, i) => tone({ type: 'square', from: note(s, 659.25), dur: 0.12, vol: 0.05, at: i * 0.06 }));
  },
  multiball() {
    [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => tone({ type: 'triangle', from: note(s), dur: 0.16, vol: 0.08, at: i * 0.06 }));
  },
  saved() {
    [0, 7, 12].forEach((s, i) => tone({ type: 'sine', from: note(s, 440), dur: 0.15, vol: 0.07, at: i * 0.08 }));
  },
  drain() {
    noise({ dur: 0.4, vol: 0.2, freq: 1200, to: 120 });
    tone({ type: 'sawtooth', from: 300, to: 60, dur: 0.45, vol: 0.09 });
  },
  ballLost() {
    [0, 0.22].forEach((at) => tone({ type: 'square', from: 330, to: 160, dur: 0.18, vol: 0.09, at }));
    noise({ dur: 0.8, vol: 0.2, freq: 2000, to: 80 });
  },
  deny() {
    if (throttle('deny', 120)) tone({ type: 'square', from: 150, to: 120, dur: 0.15, vol: 0.07 });
  },
  menu() {
    tone({ type: 'sine', from: 1200, dur: 0.04, vol: 0.05 });
  },
  start() {
    noise({ dur: 0.7, vol: 0.12, freq: 300, to: 6000 });
    [0, 4, 7, 12].forEach((s, i) => tone({ type: 'triangle', from: note(s, 392), dur: 0.2, vol: 0.09, at: i * 0.06 }));
  },
  clear() {
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone({ type: 'triangle', from: note(s), dur: 0.5, vol: 0.09, at: i * 0.07 }));
    noise({ dur: 1.2, vol: 0.08, freq: 10000, to: 4000, type: 'highpass', at: 0.2 });
  },
  extraBall() {
    [0, 7, 12, 19, 24].forEach((s, i) => tone({ type: 'sine', from: note(s, 659.25), dur: 0.25, vol: 0.08, at: i * 0.08 }));
  },
  tally() {
    if (throttle('tally', 45)) tone({ type: 'square', from: 1500, dur: 0.025, vol: 0.025 });
  },
  gameOver() {
    [0, -3, -7, -12].forEach((s, i) => tone({ type: 'triangle', from: note(s, 392), dur: 0.5, vol: 0.1, at: i * 0.22 }));
  },

  // Music: song from songs.js (if it is already playing, nothing happens)
  playMusic(id, opts) {
    song = id;
    if (ensure()) music.play(id, opts);
  },
  stopMusic(fade) {
    song = null;
    music?.stop(fade);
  },
  // Game is resting (e.g. hint "rotate device"): pause or resume the audio
  suspend() {
    held = true;
    clock = null;
    ctx?.suspend();
  },
  resume() {
    held = false;
    if (ctx && !muted && !document.hidden) ctx.resume();
  },
};

// In a background tab the audio rests. After standby or an app change iOS only lets
// it on again in a real tap and often reports "running" although it stays silent –
// so check on every tap or key press and rebuild if needed (from Starbugs).
if (typeof document !== 'undefined') {
  let lastWake = 0;
  let beat = performance.now();
  setInterval(() => {
    const now = performance.now();
    if (now - beat > 3000) away = true;
    beat = now;
  }, 1000);
  window.addEventListener('pagehide', () => (away = true));
  const wake = () => {
    const now = performance.now();
    if (!ctx || muted || held || document.hidden || now - lastWake < 400) return;
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    lastWake = now;
    const running = ctx.state === 'running';
    const frozen = running && clock && now - clock.at > 1000 && ctx.currentTime - clock.time < 0.05;
    clock = { time: ctx.currentTime, at: now };
    if ((away && TOUCH) || frozen || (!running && now - resumedAt > 500)) rebuild();
    away = false;
  };
  for (const type of ['touchend', 'pointerup', 'click']) window.addEventListener(type, wake, { passive: true });
  window.addEventListener('keydown', wake);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    clock = null;
    if (document.hidden) {
      away = true;
      ctx.suspend();
    } else if (!muted && !held) {
      ctx.resume();
      resumedAt = performance.now();
    }
  });
}
