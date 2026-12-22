// All textures are drawn in code at startup (Canvas 2D) – there are no image files. Sprites are created at
// double resolution (HI) and shown with setScale(1 / HI), so they stay sharp on large screens too. Glows exist
// for each colour separately because the canvas renderer knows no tinting. The bugs come from Starbugs, the
// crystals from Chroma Chute.
import { GEM_COLORS, GEM_CSS, FONT_HEAD } from '../config.js';
import { makeTexture, radial, linear, glow, noGlow, softDot, rng, rgba } from './draw.js';
import { generateFlagTextures } from './flags.js';
import { generateBugTextures } from './bugs.js';
import { drawGem, shapePoints } from './gems.js';
import { FIELD_W, FIELD_H, BALL_R, PLANET_R } from '../logic/field.js';
import { ARCH, DRAIN_Y } from '../logic/boards/classic.js';
import { RING } from '../logic/boards/chroma.js';

export const HI = 2;
export const PF = 1.5; // resolution of the playfield pictures
export const GLOWS = { w: 0xffffff, gold: 0xffd166, lime: 0x8be07a, cyan: 0x5ef3ff, orange: 0xff9a3d, violet: 0x8a6bff, red: 0xff4d5e };
// Flippers per board: length, thickness at the pivot and at the tip (as in the physics)
export const FLIPPERS = { bugs: [88, 13, 6.5], chroma: [88, 13, 6.5], cosmos: [122, 15, 8] };
const FLIP_PAD = 8;

const TAU = Math.PI * 2;
const disc = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
};

// ------------------------------------------------------------------ Balls and planets

function ballTexture(scene) {
  const d = BALL_R * 2 * HI;
  makeTexture(scene, 'ball', d, d, (ctx, w) => {
    const r = w / 2;
    disc(ctx, r, r, r);
    ctx.fillStyle = radial(ctx, r * 0.72, r * 0.62, r * 1.45, [[0, '#ffffff'], [0.22, '#e6ebf5'], [0.55, '#9aa3b8'], [0.82, '#434a5e'], [1, '#161a26']]);
    ctx.fill();
    // the lit playfield is mirrored in the lower half
    ctx.save();
    disc(ctx, r, r, r);
    ctx.clip();
    ctx.fillStyle = 'rgba(140,220,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(r, r * 1.55, r * 0.75, r * 0.32, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = radial(ctx, r * 0.66, r * 0.56, r * 0.42, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(0, 0, w, w);
  }, 2);
}

// Six kinds of planets: rust, ocean, ringed gas giant, ice, poison, lava
const PLANETS = [
  { base: ['#ffb08a', '#d2552e', '#5a1a0c'], spots: 'rgba(90,30,10,0.5)', n: 9, crater: true },
  { base: ['#9fe3ff', '#2f7fd8', '#0b2050'], land: '#3fbf6a', clouds: true },
  { base: ['#ffe3a8', '#e09a44', '#6a3410'], bands: ['rgba(140,70,20,0.45)', 'rgba(255,240,200,0.35)'], ring: true },
  { base: ['#ffffff', '#a8e6ff', '#3a6a9a'], cracks: 'rgba(60,120,180,0.6)' },
  { base: ['#f0b0ff', '#9a3cd8', '#2a0a4a'], swirl: 'rgba(120,255,160,0.35)' },
  { base: ['#7a3a2a', '#2a1410', '#0a0505'], lava: '#ff7a2e' },
];

function planetTextures(scene) {
  PLANETS.forEach((p, k) => {
    const R = PLANET_R * HI;
    const W = Math.round(R * (p.ring ? 3.2 : 2));
    const H = R * 2;
    makeTexture(scene, `planet_${k}`, W, H, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const r = rng(100 + k);
      const ringBack = () => {
        ctx.strokeStyle = 'rgba(255,225,170,0.55)';
        ctx.lineWidth = R * 0.16;
        ctx.beginPath();
        ctx.ellipse(cx, cy, R * 1.5, R * 0.42, -0.35, Math.PI, TAU);
        ctx.stroke();
      };
      const ringFront = () => {
        ctx.strokeStyle = 'rgba(255,225,170,0.75)';
        ctx.lineWidth = R * 0.16;
        ctx.beginPath();
        ctx.ellipse(cx, cy, R * 1.5, R * 0.42, -0.35, 0, Math.PI);
        ctx.stroke();
      };
      if (p.ring) ringBack();
      ctx.save();
      disc(ctx, cx, cy, R);
      ctx.clip();
      ctx.fillStyle = radial(ctx, cx - R * 0.35, cy - R * 0.35, R * 1.6, [[0, p.base[0]], [0.45, p.base[1]], [1, p.base[2]]]);
      ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      if (p.bands) {
        for (let i = 0; i < 7; i++) {
          ctx.fillStyle = p.bands[i % 2];
          const y = cy - R + (i + 0.3) * ((2 * R) / 7);
          ctx.beginPath();
          ctx.ellipse(cx, y, R * 1.2, R * (0.08 + r() * 0.06), 0.08, 0, TAU);
          ctx.fill();
        }
      }
      if (p.land) {
        ctx.fillStyle = p.land;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.ellipse(cx + (r() - 0.5) * R * 1.4, cy + (r() - 0.5) * R * 1.4, R * (0.18 + r() * 0.28), R * (0.12 + r() * 0.2), r() * 3, 0, TAU);
          ctx.fill();
        }
      }
      if (p.clouds) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = R * 0.08;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(cx + (r() - 0.5) * R, cy + (r() - 0.5) * R, R * (0.3 + r() * 0.4), r() * 3, r() * 3 + 1.4);
          ctx.stroke();
        }
      }
      if (p.n) {
        for (let i = 0; i < p.n; i++) {
          const x = cx + (r() - 0.5) * R * 1.6;
          const y = cy + (r() - 0.5) * R * 1.6;
          const s = R * (0.08 + r() * 0.14);
          ctx.fillStyle = p.spots;
          disc(ctx, x, y, s);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,200,170,0.35)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(x, y, s, Math.PI * 0.9, Math.PI * 1.7);
          ctx.stroke();
        }
      }
      if (p.cracks) {
        ctx.strokeStyle = p.cracks;
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 7; i++) {
          ctx.beginPath();
          let x = cx + (r() - 0.5) * R * 1.6;
          let y = cy + (r() - 0.5) * R * 1.6;
          ctx.moveTo(x, y);
          for (let j = 0; j < 3; j++) {
            x += (r() - 0.5) * R * 0.6;
            y += (r() - 0.5) * R * 0.6;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      if (p.swirl) {
        ctx.strokeStyle = p.swirl;
        ctx.lineWidth = R * 0.12;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(cx + (r() - 0.5) * R * 0.6, cy + (r() - 0.5) * R * 0.6, R * (0.35 + i * 0.22), r() * 6, r() * 6 + 2.2);
          ctx.stroke();
        }
      }
      if (p.lava) {
        glow(ctx, p.lava, 8);
        ctx.strokeStyle = p.lava;
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          ctx.beginPath();
          let x = cx + (r() - 0.5) * R * 1.6;
          let y = cy + (r() - 0.5) * R * 1.6;
          ctx.moveTo(x, y);
          for (let j = 0; j < 3; j++) {
            x += (r() - 0.5) * R * 0.5;
            y += (r() - 0.5) * R * 0.5;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        noGlow(ctx);
      }
      // night side and atmosphere
      ctx.fillStyle = radial(ctx, cx - R * 0.45, cy - R * 0.45, R * 2.1, [[0, 'rgba(0,0,0,0)'], [0.55, 'rgba(0,0,0,0.05)'], [1, 'rgba(0,0,10,0.85)']]);
      ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      ctx.restore();
      ctx.strokeStyle = rgba(parseInt(p.base[0].slice(1), 16), 0.5);
      ctx.lineWidth = 2;
      disc(ctx, cx, cy, R - 1);
      ctx.stroke();
      if (p.ring) ringFront();
    }, 4);
  });
}

// ------------------------------------------------------------------ Flippers

// Tapered bar from the pivot (left) to the tip (right); origin of the sprite at the pivot (flipperOrigin)
function flipperPath(ctx, len, r0, r1) {
  const a = Math.asin((r0 - r1) / len);
  ctx.beginPath();
  ctx.arc(r0, r0, r0, Math.PI / 2 + a, (3 * Math.PI) / 2 - a);
  ctx.arc(r0 + len, r0, r1, -Math.PI / 2 - a, Math.PI / 2 + a);
  ctx.closePath();
}

const FLIP_STYLE = {
  bugs: { body: ['#c6ff9a', '#5fbf4a', '#1f5a32'], rubber: '#f3ecd2', glow: 'rgba(139,224,122,0.6)' },
  chroma: { body: ['#ffffff', '#b8c4ff', '#4a3cc8'], rubber: '#5ef3ff', glow: 'rgba(94,243,255,0.8)' },
  cosmos: { body: ['#fff1c8', '#ff9a3d', '#a8341a'], rubber: '#ffe08a', glow: 'rgba(255,154,61,0.95)' },
};

function flipperTextures(scene) {
  for (const [key, [len, r0, r1]] of Object.entries(FLIPPERS)) {
    const s = FLIP_STYLE[key];
    makeTexture(scene, `flip_${key}`, (len + r0 + r1) * HI, 2 * r0 * HI, (ctx) => {
      ctx.scale(HI, HI);
      glow(ctx, s.glow, key === 'cosmos' ? 10 : 5);
      flipperPath(ctx, len, r0, r1);
      ctx.fillStyle = linear(ctx, 0, 0, 0, 2 * r0, [[0, s.body[0]], [0.45, s.body[1]], [1, s.body[2]]]);
      ctx.fill();
      noGlow(ctx);
      ctx.strokeStyle = s.rubber;
      ctx.lineWidth = 2.2;
      flipperPath(ctx, len, r0, r1);
      ctx.stroke();
      // pivot screw
      disc(ctx, r0, r0, r0 * 0.38);
      ctx.fillStyle = radial(ctx, r0 - 1, r0 - 1, r0 * 0.4, [[0, '#ffffff'], [1, '#555c70']]);
      ctx.fill();
      if (key === 'cosmos') {
        // energy lines along the blade
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(r0 * 1.6, r0);
        ctx.lineTo(r0 + len - r1, r0);
        ctx.stroke();
      }
    }, FLIP_PAD);
  }
}

// Origin of a flipper sprite (share of its width) – the pivot sits r0 from the left end
export function flipperOrigin(board) {
  const [len, r0, r1] = FLIPPERS[board];
  return (FLIP_PAD + r0 * HI) / ((len + r0 + r1) * HI + 2 * FLIP_PAD);
}

// ------------------------------------------------------------------ Glows and particles

function glowTextures(scene) {
  makeTexture(scene, 'glow', 96, 96, (ctx, w, h) => softDot(ctx, w, h, 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0.35)'));
  for (const [key, hex] of Object.entries(GLOWS)) {
    makeTexture(scene, `glow_${key}`, 96, 96, (ctx, w, h) => softDot(ctx, w, h, rgba(hex, 0.95, 0.4), rgba(hex, 0.4)));
    makeTexture(scene, `spark_${key}`, 14, 14, (ctx, w, h) => softDot(ctx, w, h, 'rgba(255,255,255,1)', rgba(hex, 0.8)));
  }
  GEM_COLORS.forEach((hex, k) => {
    makeTexture(scene, `glow_${k}`, 96, 96, (ctx, w, h) => softDot(ctx, w, h, rgba(hex, 0.95, 0.4), rgba(hex, 0.45)));
    makeTexture(scene, `spark_${k}`, 14, 14, (ctx, w, h) => softDot(ctx, w, h, 'rgba(255,255,255,1)', rgba(hex, 0.85)));
  });
  // soft shadow under the ball
  makeTexture(scene, 'shadow', BALL_R * 2 * HI + 16, BALL_R * 2 * HI + 16, (ctx, w, h) => softDot(ctx, w, h, 'rgba(0,0,0,0.9)', 'rgba(0,0,0,0.6)'));
  // ring that expands on hits
  makeTexture(scene, 'ring', 128, 128, (ctx, w) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 5;
    glow(ctx, 'rgba(255,255,255,0.8)', 10);
    disc(ctx, w / 2, w / 2, w / 2 - 12);
    ctx.stroke();
  });
}

// ------------------------------------------------------------------ Starbugs board

function bugBoardTextures(scene) {
  generateBugTextures(scene);
  // Bug nest as bumper: a log of the insect hotel with bored holes, ringed with a lamp
  const R = 28 * HI;
  makeTexture(scene, 'nest', 2 * R, 2 * R, (ctx, w) => {
    const c = w / 2;
    disc(ctx, c, c, R);
    ctx.fillStyle = radial(ctx, c - 8, c - 8, R, [[0, '#e8c48a'], [0.7, '#a8743a'], [1, '#5a3412']]);
    ctx.fill();
    // year rings
    ctx.strokeStyle = 'rgba(90,52,18,0.45)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      disc(ctx, c + 2, c + 1, R * (0.18 * i));
      ctx.stroke();
    }
    const r = rng(9);
    for (let i = 0; i < 9; i++) {
      const a = r() * TAU;
      const d = R * (0.25 + r() * 0.5);
      disc(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d, R * (0.07 + r() * 0.05));
      ctx.fillStyle = '#1a0d04';
      ctx.fill();
    }
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#2a4a1a';
    disc(ctx, c, c, R - 4);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#8be07a';
    disc(ctx, c, c, R - 4);
    ctx.stroke();
  }, 4);
  // Maggot as drop target: pale larva on a dark plate, head at the top
  makeTexture(scene, 'maggot', 16 * HI, 30 * HI, (ctx, w, h) => {
    ctx.fillStyle = '#1a2a12';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const y = h - (i + 0.6) * (h / 6.4);
      ctx.beginPath();
      ctx.ellipse(w / 2, y, w * 0.38 - i * 0.6, h / 12, 0, 0, TAU);
      ctx.fillStyle = linear(ctx, 0, 0, w, 0, [[0, '#b8a878'], [0.5, '#fff6d8'], [1, '#a89868']]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,100,60,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    disc(ctx, w / 2, h * 0.1, w * 0.22);
    ctx.fillStyle = '#4a2a12';
    ctx.fill();
  });
  // Hive scoop: dark hole in a ring of honeycombs
  makeTexture(scene, 'hive', 64 * HI, 64 * HI, (ctx, w) => {
    const c = w / 2;
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      const x = c + Math.cos(a) * w * 0.3;
      const y = c + Math.sin(a) * w * 0.3;
      ctx.beginPath();
      for (let j = 0; j < 6; j++) {
        const b = (j * TAU) / 6 + Math.PI / 6;
        ctx.lineTo(x + Math.cos(b) * w * 0.15, y + Math.sin(b) * w * 0.15);
      }
      ctx.closePath();
      ctx.fillStyle = '#c8901a';
      ctx.fill();
      ctx.strokeStyle = '#5a3a0a';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    disc(ctx, c, c, w * 0.22);
    ctx.fillStyle = radial(ctx, c, c, w * 0.22, [[0, '#000000'], [0.7, '#0a0602'], [1, '#3a2408']]);
    ctx.fill();
  });
}

// ------------------------------------------------------------------ Chroma board

function chromaTextures(scene) {
  const S = 60 * HI;
  for (let k = 0; k < 6; k++) {
    makeTexture(scene, `gem_${k}`, S, S, (ctx, w, h) => drawGem(ctx, k, w / 2, h / 2, w * 0.86, h * 0.86), 6);
    // dark version: not yet lit
    makeTexture(scene, `gemdim_${k}`, S, S, (ctx, w, h) => {
      ctx.globalAlpha = 0.5;
      drawGem(ctx, k, w / 2, h / 2, w * 0.86, h * 0.86);
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(5,6,15,0.45)';
      ctx.beginPath();
      shapePoints(k, w / 2, h / 2, w * 0.86, h * 0.86).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
    }, 6);
  }
  makeTexture(scene, 'reactor', 48 * HI, 48 * HI, (ctx, w) => {
    const c = w / 2;
    disc(ctx, c, c, w / 2 - 2);
    ctx.fillStyle = radial(ctx, c, c, w / 2, [[0, '#ffffff'], [0.25, '#9ff7ff'], [0.6, '#3a3ad8'], [1, '#0b0e22']]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * w * 0.18, c + Math.sin(a) * w * 0.18);
      ctx.lineTo(c + Math.cos(a) * w * 0.42, c + Math.sin(a) * w * 0.42);
      ctx.stroke();
    }
  }, 6);
  makeTexture(scene, 'prism', 14 * HI, 30 * HI, (ctx, w, h) => {
    ctx.fillStyle = linear(ctx, 0, 0, w, 0, [[0, '#8a90c8'], [0.5, '#ffffff'], [1, '#c8d0ff']]);
    ctx.fillRect(0, 0, w, h);
    const g = linear(ctx, 0, 0, 0, h, GEM_CSS.slice(0, 5).map((c, i) => [i / 4, c]));
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(w * 0.3, 2, w * 0.4, h - 4);
    ctx.globalAlpha = 1;
  });
}

// ------------------------------------------------------------------ Space board

const ROCKS = [27, 31, 22, 18, 20];

function cosmosTextures(scene) {
  ROCKS.forEach((radius, k) => {
    const R = radius * HI;
    makeTexture(scene, `rock_${k}`, 2 * R, 2 * R, (ctx, w) => {
      const c = w / 2;
      const r = rng(31 + k * 7);
      ctx.beginPath();
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n;
        const d = R * (0.86 + r() * 0.14);
        ctx.lineTo(c + Math.cos(a) * d, c + Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fillStyle = radial(ctx, c - R * 0.35, c - R * 0.4, R * 1.5, [[0, '#c8b8a8'], [0.5, '#6a5a52'], [1, '#1e1a1e']]);
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        const x = c + (r() - 0.5) * R;
        const y = c + (r() - 0.5) * R;
        const s = R * (0.1 + r() * 0.12);
        disc(ctx, x, y, s);
        ctx.fillStyle = 'rgba(30,24,28,0.6)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(230,210,190,0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, s, Math.PI * 0.8, Math.PI * 1.7);
        ctx.stroke();
      }
    }, 3);
  });
  makeTexture(scene, 'moon', 34 * HI, 34 * HI, (ctx, w) => {
    const c = w / 2;
    disc(ctx, c, c, c);
    ctx.fillStyle = radial(ctx, c * 0.7, c * 0.7, c * 1.4, [[0, '#ffffff'], [0.5, '#b8bccc'], [1, '#2a2c3a']]);
    ctx.fill();
    const r = rng(5);
    for (let i = 0; i < 6; i++) {
      disc(ctx, c + (r() - 0.5) * c, c + (r() - 0.5) * c, c * (0.1 + r() * 0.14));
      ctx.fillStyle = 'rgba(60,62,80,0.45)';
      ctx.fill();
    }
  }, 2);
  makeTexture(scene, 'star', 40 * HI, 40 * HI, (ctx, w) => {
    const c = w / 2;
    ctx.fillStyle = radial(ctx, c, c, c, [[0, 'rgba(255,240,180,0.9)'], [0.35, 'rgba(255,200,80,0.35)'], [1, 'rgba(255,200,80,0)']]);
    ctx.fillRect(0, 0, w, w);
    glow(ctx, 'rgba(255,220,120,1)', 12);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 === 0 ? c * 0.62 : c * 0.26;
      ctx.lineTo(c + Math.cos(a) * d, c + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = linear(ctx, 0, 0, 0, w, [[0, '#ffffff'], [0.5, '#ffe08a'], [1, '#ffb02e']]);
    ctx.fill();
    noGlow(ctx);
  });
  makeTexture(scene, 'comet', 40 * HI, 40 * HI, (ctx, w) => {
    const c = w / 2;
    ctx.fillStyle = radial(ctx, c, c, c, [[0, '#ffffff'], [0.2, 'rgba(180,240,255,0.95)'], [0.5, 'rgba(94,243,255,0.35)'], [1, 'rgba(94,243,255,0)']]);
    ctx.fillRect(0, 0, w, w);
  });
  // Wormhole: spiral arms of light, turned by the scene
  makeTexture(scene, 'wormhole', 90 * HI, 90 * HI, (ctx, w) => {
    const c = w / 2;
    ctx.fillStyle = radial(ctx, c, c, c, [[0, 'rgba(0,0,0,1)'], [0.25, 'rgba(40,10,80,0.95)'], [0.6, 'rgba(138,107,255,0.35)'], [1, 'rgba(138,107,255,0)']]);
    ctx.fillRect(0, 0, w, w);
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 4; arm++) {
      for (let i = 0; i < 40; i++) {
        const t = i / 40;
        const a = arm * (TAU / 4) + t * 4;
        const d = c * (0.12 + t * 0.8);
        ctx.fillStyle = arm % 2 ? `rgba(94,243,255,${0.8 * (1 - t)})` : `rgba(200,140,255,${0.8 * (1 - t)})`;
        disc(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d, (1 - t) * 6 + 1.5);
        ctx.fill();
      }
    }
  });
  // Black hole: swirling gas (turned by the scene), the dark core with its photon ring, a wide glow
  makeTexture(scene, 'hole_swirl', 260 * HI, 260 * HI, (ctx, w) => {
    const c = w / 2;
    const r = rng(3);
    for (let i = 0; i < 900; i++) {
      const t = r();
      const d = c * (0.2 + t * 0.78);
      const a = r() * TAU + t * 5;
      const hot = 1 - t;
      ctx.fillStyle = `rgba(255,${Math.round(140 + hot * 110)},${Math.round(60 + hot * 150)},${0.12 + hot * 0.3})`;
      ctx.beginPath();
      ctx.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, 2 + hot * 5, 1 + hot * 2, a + Math.PI / 2, 0, TAU);
      ctx.fill();
    }
  });
  makeTexture(scene, 'hole_core', 80 * HI, 80 * HI, (ctx, w) => {
    const c = w / 2;
    ctx.fillStyle = radial(ctx, c, c, c, [[0, 'rgba(0,0,0,1)'], [0.55, 'rgba(0,0,0,1)'], [0.62, 'rgba(255,230,180,1)'], [0.7, 'rgba(255,150,60,0.6)'], [1, 'rgba(255,120,40,0)']]);
    ctx.fillRect(0, 0, w, w);
  });
}

// ------------------------------------------------------------------ Playfields

// Outline of the classic table: the scene's camera shows space around it
function tablePath(ctx) {
  ctx.beginPath();
  ctx.moveTo(ARCH.x - ARCH.r, DRAIN_Y);
  ctx.lineTo(ARCH.x - ARCH.r, ARCH.y);
  ctx.arc(ARCH.x, ARCH.y, ARCH.r, Math.PI, TAU);
  ctx.lineTo(ARCH.x + ARCH.r, DRAIN_Y);
  ctx.closePath();
}

function chevrons(ctx, x, y, angle, color, n = 3) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.moveTo(-10, i * 16);
    ctx.lineTo(0, i * 16 - 10);
    ctx.lineTo(10, i * 16);
    ctx.lineTo(10, i * 16 + 6);
    ctx.lineTo(0, i * 16 - 4);
    ctx.lineTo(-10, i * 16 + 6);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

function apron(ctx, word, color) {
  ctx.fillStyle = linear(ctx, 0, 990, 0, DRAIN_Y, [[0, 'rgba(0,0,0,0)'], [0.4, 'rgba(0,0,0,0.55)'], [1, 'rgba(0,0,0,0.8)']]);
  ctx.fillRect(0, 990, FIELD_W, DRAIN_Y - 990);
  ctx.font = `900 22px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(word, 280, 1068);
}

function playfieldBugs(scene) {
  makeTexture(scene, 'pf_bugs', FIELD_W * PF, FIELD_H * PF, (ctx) => {
    ctx.scale(PF, PF);
    tablePath(ctx);
    ctx.clip();
    ctx.fillStyle = linear(ctx, 0, 0, 0, FIELD_H, [[0, '#123a20'], [0.5, '#0b2414'], [1, '#040a06']]);
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    // honeycomb
    ctx.strokeStyle = 'rgba(139,224,122,0.07)';
    ctx.lineWidth = 1.5;
    const s = 22;
    for (let row = 0; row * s * 1.5 < FIELD_H + s; row++) {
      for (let col = 0; col * s * Math.sqrt(3) < FIELD_W + s; col++) {
        const x = col * s * Math.sqrt(3) + (row % 2 ? (s * Math.sqrt(3)) / 2 : 0);
        const y = row * s * 1.5;
        ctx.beginPath();
        for (let j = 0; j < 6; j++) ctx.lineTo(x + Math.cos((j * TAU) / 6 + Math.PI / 6) * s, y + Math.sin((j * TAU) / 6 + Math.PI / 6) * s);
        ctx.closePath();
        ctx.stroke();
      }
    }
    // pools of light under the nests
    for (const [x, y] of [[226, 262], [334, 262], [280, 350]]) {
      ctx.fillStyle = radial(ctx, x, y, 95, [[0, 'rgba(190,255,140,0.22)'], [1, 'rgba(190,255,140,0)']]);
      ctx.fillRect(x - 95, y - 95, 190, 190);
    }
    // the queen's spot
    ctx.strokeStyle = 'rgba(255,209,102,0.25)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 3;
    disc(ctx, 280, 470, 62);
    ctx.stroke();
    ctx.setLineDash([]);
    // track of the cockroach
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(140, 574, 280, 24);
    ctx.strokeStyle = 'rgba(255,209,102,0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(140, 574, 280, 24);
    for (let x = 150; x < 420; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 586);
      ctx.lineTo(x + 8, 586);
      ctx.stroke();
    }
    // plate behind the maggots
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(20, 462, 34, 152);
    // arrows to the ramp and the hive
    chevrons(ctx, 430, 640, 0.45, 'rgba(255,209,102,0.35)');
    chevrons(ctx, 140, 430, -0.75, 'rgba(255,209,102,0.35)');
    // inlane and outlane markings
    ctx.fillStyle = 'rgba(139,224,122,0.12)';
    ctx.fillRect(20, 760, 52, 230);
    ctx.fillRect(488, 760, 52, 230);
    apron(ctx, 'STARBUGS', 'rgba(139,224,122,0.55)');
  });
}

function playfieldChroma(scene) {
  makeTexture(scene, 'pf_chroma', FIELD_W * PF, FIELD_H * PF, (ctx) => {
    ctx.scale(PF, PF);
    tablePath(ctx);
    ctx.clip();
    ctx.fillStyle = linear(ctx, 0, 0, 0, FIELD_H, [[0, '#141a4a'], [0.55, '#0b0e22'], [1, '#05060f']]);
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    // rays from the reactor
    ctx.strokeStyle = 'rgba(94,243,255,0.06)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 36; i++) {
      const a = (i * TAU) / 36;
      ctx.beginPath();
      ctx.moveTo(RING.x, RING.y);
      ctx.lineTo(RING.x + Math.cos(a) * 900, RING.y + Math.sin(a) * 900);
      ctx.stroke();
    }
    for (let r = 60; r < 900; r += 70) {
      disc(ctx, RING.x, RING.y, r);
      ctx.stroke();
    }
    // wedges in the crystal colours
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 3;
      ctx.fillStyle = rgba(GEM_COLORS[k], 0.13);
      ctx.beginPath();
      ctx.moveTo(RING.x, RING.y);
      ctx.arc(RING.x, RING.y, RING.r + 40, a - 0.32, a + 0.32);
      ctx.closePath();
      ctx.fill();
    }
    // hexagon through the crystals
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 0; k <= 6; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 3;
      ctx.lineTo(RING.x + Math.cos(a) * RING.r, RING.y + Math.sin(a) * RING.r);
    }
    ctx.stroke();
    // the chute: five lanes in the crystal colours
    [196, 248, 300, 352, 404].forEach((x, i) => {
      ctx.fillStyle = linear(ctx, 0, 60, 0, 230, [[0, rgba(GEM_COLORS[i], 0.32)], [1, rgba(GEM_COLORS[i], 0)]]);
      ctx.fillRect(x - 22, 60, 44, 170);
    });
    // orbit lane and prism side
    ctx.fillStyle = linear(ctx, 0, 300, 0, 640, GEM_COLORS.slice(0, 5).map((c, i) => [i / 4, rgba(c, 0.16)]));
    ctx.fillRect(20, 300, 44, 330);
    ctx.fillStyle = 'rgba(232,236,255,0.08)';
    ctx.fillRect(500, 430, 40, 150);
    chevrons(ctx, 70, 700, -0.25, 'rgba(94,243,255,0.35)');
    chevrons(ctx, 470, 640, 0.6, 'rgba(232,236,255,0.3)');
    ctx.fillStyle = 'rgba(94,243,255,0.1)';
    ctx.fillRect(20, 760, 52, 230);
    ctx.fillRect(488, 760, 52, 230);
    apron(ctx, 'CHROMA', 'rgba(94,243,255,0.55)');
  });
}

// ------------------------------------------------------------------ Walls of a classic table

// Draws the fixed walls of a board (looks from logic/boards/*.js) once into a picture; top: only the ramp,
// which lies above the balls. posts: circles of the world without their own look.
export function wallTexture(scene, key, walls, posts, th, top = false) {
  if (scene.textures.exists(key)) return key;
  makeTexture(scene, key, FIELD_W * PF, FIELD_H * PF, (ctx) => {
    ctx.scale(PF, PF);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const path = (pts, closed = false) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (closed) ctx.closePath();
    };
    const stroke = (pts, width, color, closed = false, dx = 0, dy = 0) => {
      path(pts.map(([x, y]) => [x + dx, y + dy]), closed);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    for (const w of walls) {
      const p = w.points;
      if (top !== (w.look === 'rampPath')) continue;
      switch (w.look) {
        case 'rail':
          stroke(p, 12, 'rgba(0,0,0,0.45)', false, 3, 4);
          stroke(p, 12, '#2a2f44');
          stroke(p, 7, '#9aa3b8');
          stroke(p, 2.5, rgba(th.hue, 0.9));
          break;
        case 'plate':
          break;
        case 'gate':
          stroke(p, 3, 'rgba(255,255,255,0.35)');
          break;
        case 'guide':
        case 'post':
          stroke(p, 8, 'rgba(0,0,0,0.4)', false, 2, 3);
          stroke(p, 8, '#6a7088');
          stroke(p, 3, 'rgba(232,236,245,0.9)');
          break;
        case 'sling':
          path(p.map(([x, y]) => [x + 3, y + 4]), true);
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fill();
          path(p, true);
          ctx.fillStyle = linear(ctx, p[0][0], p[0][1], p[2][0], p[2][1], [[0, '#1c2238'], [1, rgba(th.hue, 0.55, -0.4)]]);
          ctx.fill();
          stroke(p, 5, '#f1f3ff', true);
          stroke([p[0], p[2]], 3, rgba(th.hue2, 0.9));
          break;
        case 'ramp':
          stroke(p, 9, '#3a2a08');
          stroke(p, 4, rgba(th.hue2, 0.95));
          break;
        case 'rampPath': {
          // the wire ramp: two rails above the playfield, with a light plastic band in between
          const [l, r] = offsets(p, 15);
          path([...l, ...r.reverse()], true);
          ctx.fillStyle = rgba(th.hue2, 0.1);
          ctx.fill();
          r.reverse();
          stroke(l, 6, 'rgba(0,0,0,0.35)', false, 3, 4);
          stroke(r, 6, 'rgba(0,0,0,0.35)', false, 3, 4);
          stroke(l, 3.5, 'rgba(232,236,245,0.8)');
          stroke(r, 3.5, 'rgba(232,236,245,0.8)');
          break;
        }
        default:
          stroke(p, 6, '#9aa3b8');
      }
    }
    if (top) return;
    for (const c of posts) {
      disc(ctx, c.x + 2, c.y + 3, c.r + 2);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fill();
      disc(ctx, c.x, c.y, c.r + 1);
      ctx.fillStyle = '#d8dce8';
      ctx.fill();
      disc(ctx, c.x, c.y, c.r * 0.55);
      ctx.fillStyle = rgba(th.hue, 1);
      ctx.fill();
    }
  });
  return key;
}

// Two polylines parallel to pts at the distance d (left and right of the direction of travel)
function offsets(pts, d) {
  const l = [];
  const r = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[Math.max(0, i - 1)];
    const [bx, by] = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    const [x, y] = pts[i];
    l.push([x + nx * d, y + ny * d]);
    r.push([x - nx * d, y - ny * d]);
  }
  return [l, r];
}

// ------------------------------------------------------------------ Backdrop

function backdropTextures(scene) {
  makeTexture(scene, 'sky', 8, 512, (ctx, w, h) => {
    ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, '#0a0c22'], [0.55, '#05060f'], [1, '#020208']]);
    ctx.fillRect(0, 0, w, h);
  });
  makeTexture(scene, 'vignette', 256, 256, (ctx, w) => {
    ctx.fillStyle = radial(ctx, w / 2, w / 2, w * 0.72, [[0, 'rgba(0,0,0,0)'], [0.6, 'rgba(0,0,0,0.1)'], [1, 'rgba(0,0,0,0.85)']]);
    ctx.fillRect(0, 0, w, w);
  });
  // spiral galaxy far away (space board)
  makeTexture(scene, 'galaxy', 320, 320, (ctx, w) => {
    const c = w / 2;
    ctx.fillStyle = radial(ctx, c, c, c * 0.5, [[0, 'rgba(255,240,220,0.8)'], [0.3, 'rgba(255,180,140,0.3)'], [1, 'rgba(255,160,120,0)']]);
    ctx.fillRect(0, 0, w, w);
    const r = rng(77);
    for (let i = 0; i < 1400; i++) {
      const arm = i % 2;
      const t = r() ** 0.7;
      const a = arm * Math.PI + t * 7 + (r() - 0.5) * 0.7;
      const d = c * 0.92 * t;
      const x = c + Math.cos(a) * d;
      const y = c + Math.sin(a) * d;
      ctx.fillStyle = r() < 0.3 ? `rgba(160,190,255,${0.5 * (1 - t) + 0.1})` : `rgba(255,220,200,${0.45 * (1 - t) + 0.08})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  });
}

// Soft nebula in one colour, created on demand (the canvas renderer cannot tint)
export function blobTexture(scene, hex) {
  const key = `blob_${hex.toString(16)}`;
  if (!scene.textures.exists(key)) makeTexture(scene, key, 128, 128, (ctx, w, h) => softDot(ctx, w, h, rgba(hex, 0.5), rgba(hex, 0.18)));
  return key;
}

// ------------------------------------------------------------------ Logo and icon

export function drawIcon(ctx, size) {
  const s = size / 512;
  ctx.fillStyle = linear(ctx, 0, 0, 0, size, [[0, '#1a0d36'], [1, '#05060f']]);
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.scale(s, s);
  // black hole glow at the bottom
  ctx.fillStyle = radial(ctx, 256, 520, 260, [[0, 'rgba(255,154,61,0.55)'], [1, 'rgba(255,154,61,0)']]);
  ctx.fillRect(0, 0, 512, 512);
  // flippers
  ctx.save();
  ctx.translate(90, 380);
  ctx.rotate(-0.3);
  ctx.scale(2.4, 2.4);
  flipperPath(ctx, 88, 13, 6.5);
  ctx.fillStyle = linear(ctx, 0, 0, 0, 26, [[0, '#c6ff9a'], [0.5, '#5fbf4a'], [1, '#1f5a32']]);
  ctx.fill();
  ctx.restore();
  // ball
  ctx.fillStyle = radial(ctx, 300, 190, 150, [[0, '#ffffff'], [0.25, '#e6ebf5'], [0.6, '#9aa3b8'], [0.85, '#434a5e'], [1, '#161a26']]);
  disc(ctx, 330, 230, 110);
  ctx.fill();
  ctx.restore();
}

export function logoTexture(scene) {
  const W = 1100;
  const H = 260;
  makeTexture(scene, 'logo', W, H, (ctx, w) => {
    ctx.font = `900 132px ${FONT_HEAD}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
    const y = 120;
    glow(ctx, 'rgba(255,154,61,0.8)', 40);
    ctx.fillStyle = 'rgba(255,154,61,0.3)';
    ctx.fillText('SLOP-BALL', w / 2, y);
    noGlow(ctx);
    ctx.fillStyle = '#05060f';
    ctx.fillText('SLOP-BALL', w / 2, y + 7);
    ctx.fillStyle = linear(ctx, 80, 0, w - 80, 0, [[0, '#8be07a'], [0.35, '#ffd166'], [0.6, '#ff5ca8'], [1, '#5ef3ff']]);
    ctx.fillText('SLOP-BALL', w / 2, y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y - 80, w, 52);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillText('SLOP-BALL', w / 2, y);
    ctx.restore();
    // steel ball under the hyphen
    const bx = w / 2 + 6;
    ctx.fillStyle = radial(ctx, bx - 10, 222, 40, [[0, '#ffffff'], [0.3, '#dfe4ee'], [0.7, '#7a8296'], [1, '#202432']]);
    disc(ctx, bx, 228, 26);
    ctx.fill();
  });
}

export function generateTextures(scene) {
  ballTexture(scene);
  planetTextures(scene);
  flipperTextures(scene);
  glowTextures(scene);
  bugBoardTextures(scene);
  chromaTextures(scene);
  cosmosTextures(scene);
  playfieldBugs(scene);
  playfieldChroma(scene);
  backdropTextures(scene);
  generateFlagTextures(scene);
}
