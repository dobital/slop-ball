// Global constants, colours, URL switches and screen layout.
import { layoutFor } from './logic/layout.js';

export const TITLE = 'SLOP-BALL';

// Crystal colours of the Chroma board (as in Chroma Chute); each colour also has its own shape
export const GEM_COLORS = [0xff3d6e, 0xffb02e, 0x3df58a, 0x3d8bff, 0xb35cff, 0xe8ecff];
export const GEM_CSS = ['#ff3d6e', '#ffb02e', '#3df58a', '#3d8bff', '#b35cff', '#e8ecff'];

export const PAL = {
  ink: 0x05060f,
  deep: 0x0b0e22,
  panel: 0x12163a,
  line: 0x2a3170,
  cream: 0xf1f3ff,
  gold: 0xffd166,
  danger: 0xff4d5e,
  cyan: 0x5ef3ff,
  lime: 0x7dffb2,
  pink: 0xff5ca8,
};

export const CSS = {
  cream: '#f1f3ff',
  dim: '#8d93c4',
  gold: '#ffd166',
  danger: '#ff4d5e',
  cyan: '#5ef3ff',
  lime: '#7dffb2',
  pink: '#ff5ca8',
  ink: '#05060f',
};

// Colours of the three boards: accent for frames and displays, second accent, and the tint of the backdrop
export const THEMES = {
  bugs: { hue: 0x8be07a, hue2: 0xffd166, sky: 0x0d2a16, sky2: 0x3a5a12 },
  chroma: { hue: 0x5ef3ff, hue2: 0xb35cff, sky: 0x101a4a, sky2: 0x4a1a6a },
  cosmos: { hue: 0xff9a3d, hue2: 0x8a6bff, sky: 0x1a0d36, sky2: 0x0d2a4a },
};

// Web fonts are in assets/fonts/ (OFL) and are included in index.html.
export const FONT = '"Exo 2", "Trebuchet MS", "Segoe UI", Arial, sans-serif';
export const FONT_HEAD = 'Orbitron, "Arial Black", "Segoe UI Black", Impact, sans-serif';
export const FONTS_TO_LOAD = ['900 32px Orbitron', '700 32px "Exo 2"', '400 32px "Exo 2"'];

// Development or released version: the build (tools/build.mjs) replaces __DEV__ with false. Then there are no
// cheat switches (level choice, bot, speed) and no global access to the game.
export const DEV = typeof __DEV__ === 'undefined' || __DEV__;

function readFlags() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  const speed = Number(q.get('speed'));
  const level = Number(q.get('level'));
  const flags = {
    level: 1,
    debug: false,
    canvas: q.has('canvas'), // harmless: canvas instead of WebGL renderer
    mortal: false,
    selftest: false,
    speed: 1,
    lang: q.get('lang') ?? '', // harmless: preset the language
    online: false,
    touch: false,
    portrait: false,
  };
  if (!DEV) return flags;
  return {
    ...flags,
    level: Number.isInteger(level) && level >= 1 && level <= 9 ? level : 1,
    debug: q.has('debug'),
    mortal: q.has('mortal'),
    selftest: q.has('selftest'),
    speed: speed > 0 && speed <= 8 ? speed : 1,
    online: q.has('online'), // self-test registers with the online leaderboard
    touch: q.has('touch'), // test touch controls on desktop
    portrait: q.has('portrait'), // force portrait
  };
}

export const FLAGS = readFlags();

export const TOUCH = FLAGS.touch || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);

// Area for the game: the #game element (without notch etc.), otherwise the window
export function viewSize() {
  if (typeof window === 'undefined') return [LAYOUT_DEFAULT.w, LAYOUT_DEFAULT.h];
  const r = document.getElementById('game')?.getBoundingClientRect();
  return r && r.width > 0 && r.height > 0 ? [r.width, r.height] : [window.innerWidth, window.innerHeight];
}
const LAYOUT_DEFAULT = { w: 1280, h: 720 };
const view = viewSize();
export const LAYOUT = layoutFor(view[0], view[1], { forcePortrait: FLAGS.portrait });
export const PORTRAIT = LAYOUT.portrait;
export const SCREEN = { w: LAYOUT.w, h: LAYOUT.h };
