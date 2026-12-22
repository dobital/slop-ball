// Cut crystals of the Chroma board – drawing code taken from Chroma Chute, so the crystals look the same.
import { GEM_COLORS } from '../config.js';
import { radial, linear, glow, noGlow, rng, rgba } from './draw.js';

export const HI = 2;

const LIGHT = -2.25; // light from the top left

// Outline of a crystal shape in w×h around (cx, cy) as a list of points – each colour has its own shape
export function shapePoints(kind, cx, cy, w, h) {
  const rx = w / 2;
  const ry = h / 2;
  const poly = (n, rot, sx = 1, sy = 1) => Array.from({ length: n }, (_, i) => {
    const a = rot + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * rx * sx, cy + Math.sin(a) * ry * sy];
  });
  switch (kind) {
    case 0: // rhombus
      return [[cx, cy - ry], [cx + rx * 0.9, cy], [cx, cy + ry], [cx - rx * 0.9, cy]];
    case 1: // hexagon
      return poly(6, 0, 0.95, 1.02);
    case 2: { // octagon (emerald cut)
      const kx = rx * 0.82;
      const cxk = kx * 0.62;
      const cyk = ry * 0.55;
      return [[cx - cxk, cy - ry], [cx + cxk, cy - ry], [cx + kx, cy - cyk], [cx + kx, cy + cyk], [cx + cxk, cy + ry], [cx - cxk, cy + ry], [cx - kx, cy + cyk], [cx - kx, cy - cyk]];
    }
    case 3: // round (brilliant)
      return poly(16, Math.PI / 16, 0.8, 1);
    case 4: // triangle pointing down
      return [[cx - rx * 0.95, cy - ry * 0.82], [cx + rx * 0.95, cy - ry * 0.82], [cx, cy + ry]];
    case 5: { // four-pointed star
      const pts = [];
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 1 : 0.42;
        pts.push([cx + Math.cos(a) * rx * r * 0.95, cy + Math.sin(a) * ry * r]);
      }
      return pts;
    }
    case 'P': // pentagon
      return poly(5, -Math.PI / 2, 0.92, 1.04).map(([x, y]) => [x, y + ry * 0.06]);
    default: { // slag: irregular lump
      const r = rng(77);
      return Array.from({ length: 9 }, (_, i) => {
        const a = (i * 2 * Math.PI) / 9 + r() * 0.3;
        const k = 0.72 + r() * 0.28;
        return [cx + Math.cos(a) * rx * 0.86 * k, cy + Math.sin(a) * ry * k];
      });
    }
  }
}

function tracePath(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

const rainbow = (i, n, l = 60) => `hsl(${Math.round((i * 360) / n + 330) % 360},100%,${l}%)`;

// Cut crystal: facets all around, a bright mirror (table) in the middle, highlights
export function drawGem(ctx, kind, cx, cy, w, h) {
  const prism = kind === 'P';
  const slag = kind === 'S';
  const hex = slag ? 0x40343c : prism ? 0xb8c0ff : GEM_COLORS[kind];
  const outer = shapePoints(kind, cx, cy, w, h);
  const table = shapePoints(kind, cx, cy - h * 0.05, w * (slag ? 0.62 : 0.5), h * (slag ? 0.62 : 0.5));
  // shadow and base area
  ctx.save();
  glow(ctx, 'rgba(0,0,0,0.55)', 10 * HI);
  ctx.shadowOffsetY = 3 * HI;
  tracePath(ctx, outer);
  ctx.fillStyle = rgba(hex, 1, -0.45);
  ctx.fill();
  ctx.restore();
  // facets between outline and table, lighter or darker depending on their position to the light
  const n = outer.length;
  for (let i = 0; i < n; i++) {
    const a = outer[i];
    const b = outer[(i + 1) % n];
    const c = table[(i + 1) % n];
    const d = table[i];
    const mx = (a[0] + b[0]) / 2 - cx;
    const my = (a[1] + b[1]) / 2 - cy;
    const shade = Math.cos(Math.atan2(my, mx) - LIGHT);
    tracePath(ctx, [a, b, c, d]);
    if (prism) ctx.fillStyle = rainbow(i, n, 52 + shade * 18);
    else ctx.fillStyle = rgba(hex, 1, shade > 0 ? shade * (slag ? 0.18 : 0.5) : shade * 0.55);
    ctx.fill();
    ctx.strokeStyle = slag ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 0.8 * HI;
    ctx.stroke();
  }
  // table
  tracePath(ctx, table);
  const tx = cx - w * 0.2;
  const ty = cy - h * 0.25;
  if (prism) {
    ctx.fillStyle = ctx.createConicGradient ? (() => {
      const g = ctx.createConicGradient(0, cx, cy);
      for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, rainbow(i, 6, 70));
      return g;
    })() : linear(ctx, cx - w / 4, cy, cx + w / 4, cy, [[0, '#ff6b9a'], [0.5, '#7dffb2'], [1, '#7da8ff']]);
  } else {
    ctx.fillStyle = linear(ctx, tx, ty, cx + w * 0.25, cy + h * 0.3, [
      [0, rgba(hex, 1, slag ? 0.12 : 0.62)],
      [0.55, rgba(hex, 1, slag ? -0.1 : 0.12)],
      [1, rgba(hex, 1, -0.2)],
    ]);
  }
  ctx.fill();
  if (slag) {
    // glowing cracks
    const r = rng(5);
    ctx.save();
    tracePath(ctx, outer);
    ctx.clip();
    glow(ctx, 'rgba(255,120,40,0.9)', 6 * HI);
    ctx.strokeStyle = '#ff8a3a';
    ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      ctx.lineWidth = (1.2 + r() * 1.4) * HI;
      ctx.beginPath();
      let x = cx + (r() - 0.5) * w * 0.5;
      let y = cy + (r() - 0.5) * h * 0.5;
      ctx.moveTo(x, y);
      for (let s = 0; s < 3; s++) {
        x += (r() - 0.5) * w * 0.35;
        y += (r() - 0.5) * h * 0.35;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // highlight stripe across the table
    ctx.save();
    tracePath(ctx, table);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.5, cy - h * 0.05);
    ctx.lineTo(cx - w * 0.05, cy - h * 0.5);
    ctx.lineTo(cx + w * 0.05, cy - h * 0.5);
    ctx.lineTo(cx - w * 0.4, cy + h * 0.02);
    ctx.fill();
    ctx.restore();
  }
  // rim
  tracePath(ctx, outer);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = slag ? 'rgba(255,140,70,0.45)' : prism ? 'rgba(255,255,255,0.9)' : rgba(hex, 0.95, 0.6);
  ctx.lineWidth = 1.6 * HI;
  ctx.stroke();
  if (!slag) {
    // sparkle at the top left
    ctx.fillStyle = radial(ctx, tx, ty, w * 0.16, [[0, 'rgba(255,255,255,0.95)'], [0.3, 'rgba(255,255,255,0.4)'], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(tx - w * 0.16, ty - w * 0.16, w * 0.32, w * 0.32);
  }
}

