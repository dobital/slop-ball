// Controller for all scenes (taken from Starbugs): polled once per frame (before the scenes) so every scene
// sees the same button presses – also the HUD while the game is paused. The controller used last is the one
// that counts, not simply the first (some report extra devices, e.g. motion sensors). It also remembers
// whether the controller or keyboard/mouse/finger was used last – the hints follow that.
import { padFamily, readPad, repeater, PAD_LABELS } from './logic/pad.js';

const EDGES = ['confirm', 'back', 'alt', 'start', 'select', 'button'];
// Vibration: duration (ms), strong and weak motor (0–1)
const RUMBLE = { bump: [60, 0.1, 0.45], big: [320, 0.6, 1], drain: [260, 0.7, 0.3], life: [500, 1, 0.8] };
const DIRS = ['up', 'down', 'left', 'right'];

let active = -1;
let current = null; // the browser's gamepad object (for vibration)
let state = null;
let prev = null;
let family = 'generic';
let usingPad = false;
const edges = {};
const nav = {};
const repeats = Object.fromEntries(DIRS.map((d) => [d, repeater()]));
const listeners = new Set();

const notify = () => {
  for (const fn of listeners) fn(usingPad);
};

function setUsingPad(on) {
  if (usingPad === on) return;
  usingPad = on;
  notify();
}

// Device with input: any button or a clearly deflected stick
const busy = (gp) => gp.buttons.some((b) => b.pressed || b.value > 0.5) || Math.abs(gp.axes[0] ?? 0) > 0.5 || Math.abs(gp.axes[1] ?? 0) > 0.5;

function poll(dtMs) {
  const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].filter((gp) => gp && gp.connected !== false && !/motion sensors/i.test(gp.id)) : [];
  let gp = pads.find((p) => p.index === active);
  if (!gp || !busy(gp)) {
    const other = pads.find(busy);
    if (other) gp = other;
  }
  gp ??= pads[0];
  if (!gp) {
    active = -1;
    current = state = prev = null;
    for (const k of [...EDGES, ...DIRS]) edges[k] = nav[k] = false;
    return;
  }
  if (gp.index !== active) {
    active = gp.index;
    prev = null;
    const f = padFamily(gp.id);
    if (f !== family) {
      family = f;
      if (usingPad) notify(); // other button names
    }
  }
  current = gp;
  state = readPad(gp, family);
  for (const k of EDGES) edges[k] = state[k] && !prev?.[k];
  for (const d of DIRS) nav[d] = repeats[d](state[d], dtMs);
  if (busy(gp)) setUsingPad(true);
  prev = state;
}

export const Pad = {
  // once at startup: poll before every frame, keyboard/mouse/finger switch the hints back
  attach(game) {
    game.events.on('prestep', (time, delta) => poll(delta));
    const other = () => setUsingPad(false);
    window.addEventListener('keydown', other, true);
    window.addEventListener('pointerdown', other, true);
  },
  // current state (readPad) or null without a controller
  get state() {
    return state;
  },
  // newly pressed in this frame: confirm, back, alt, start, select, button (any except the d-pad)
  pressed(name) {
    return !!edges[name];
  },
  // Direction for menus (d-pad or stick), repeated while held: up, down, left, right
  nav(dir) {
    return !!nav[dir];
  },
  // held right now: flipL, flipR, plunge
  held(name) {
    return !!state?.[name];
  },
  // Vibration (bump, big, drain, life) – only while playing with a controller and if the browser can do it
  rumble(kind) {
    const act = usingPad ? current?.vibrationActuator : null;
    if (!act?.playEffect) return;
    const [duration, strongMagnitude, weakMagnitude] = RUMBLE[kind];
    act.playEffect('dual-rumble', { startDelay: 0, duration, strongMagnitude, weakMagnitude }).catch(() => {});
  },
  get usingPad() {
    return usingPad;
  },
  get labels() {
    return PAD_LABELS[family];
  },
  // fn(usingPad) at once and on every change (controller ↔
  // keyboard/mouse/finger, other model) while the scene runs – for hint texts
  bind(scene, fn) {
    fn(usingPad);
    listeners.add(fn);
    scene.events.once('shutdown', () => listeners.delete(fn));
  },
};
