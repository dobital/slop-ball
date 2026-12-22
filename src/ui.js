// Text, button and shape helpers for all scenes (text, rounded shapes and icons from Starbugs).
import { FONT, FONT_HEAD, CSS, PAL } from './config.js';

export function text(scene, x, y, str, size = 20, color = CSS.cream, opts = {}) {
  return scene.add
    .text(x, y, str, {
      fontFamily: opts.head ? FONT_HEAD : FONT,
      fontSize: `${size}px`,
      color,
      fontStyle: opts.head ? '900' : opts.bold === false ? 'normal' : 'bold',
      align: opts.align || 'left',
      stroke: opts.stroke || CSS.ink,
      strokeThickness: opts.strokeThickness ?? Math.max(2, Math.round(size / 8)),
      wordWrap: opts.wrap ? { width: opts.wrap, useAdvancedWrap: true } : undefined,
      lineSpacing: opts.lineSpacing ?? 4,
      resolution: 2,
    })
    .setOrigin(opts.ox ?? 0, opts.oy ?? 0);
}

// Shrink text to at most maxW width
export function fitWidth(obj, maxW) {
  obj.setScale(1);
  if (obj.width > maxW) obj.setScale(maxW / obj.width);
  return obj;
}

// Rounded shapes for Graphics that are redrawn often: in WebGL Phaser builds every arc from many points –
// these helpers draw the same shapes as polygons with few points matching the radius (from Starbugs).
const steps = (r, angle) => Math.max(2, Math.ceil(((r / 3 + 1) * Math.abs(angle)) / (Math.PI / 2)));

function arcPoints(pts, cx, cy, r, a0, a1) {
  const n = steps(r, a1 - a0);
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

function dedupe(pts) {
  const out = pts.filter((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > 0.01);
  const [a, b] = [out[0], out[out.length - 1]];
  if (out.length > 1 && Math.hypot(a.x - b.x, a.y - b.y) <= 0.01) out.pop();
  return out;
}

function roundRectPoints(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  const pts = [];
  const q = Math.PI / 2;
  arcPoints(pts, x + w - r, y + r, r, -q, 0);
  arcPoints(pts, x + w - r, y + h - r, r, 0, q);
  arcPoints(pts, x + r, y + h - r, r, q, 2 * q);
  arcPoints(pts, x + r, y + r, r, 2 * q, 3 * q);
  return dedupe(pts);
}
const ring = (x, y, r) => dedupe(arcPoints([], x, y, r, 0, Math.PI * 2));

export const fillRoundRect = (g, x, y, w, h, r) => g.fillPoints(roundRectPoints(x, y, w, h, r), true);
export const strokeRoundRect = (g, x, y, w, h, r) => g.strokePoints(roundRectPoints(x, y, w, h, r), true, true);
export const fillDisc = (g, x, y, r) => g.fillPoints(ring(x, y, r), true);
export const strokeRing = (g, x, y, r) => g.strokePoints(ring(x, y, r), true, true);
const strokeArc = (g, x, y, r, a0, a1) => g.strokePoints(arcPoints([], x, y, r, a0, a1));

// Glass plate for displays: dark area, fine light edge, a strip in the colour accent at the top
export function panel(g, x, y, w, h, accent = PAL.cyan, alpha = 0.72) {
  fillRoundRect(g.fillStyle(PAL.deep, alpha), x, y, w, h, 14);
  strokeRoundRect(g.lineStyle(1.5, 0x8d93c4, 0.3), x, y, w, h, 14);
  g.fillStyle(accent, 0.9).fillRect(x + 18, y, w - 36, 2);
  return g;
}

// Round button with a drawn icon (for touch devices); icon(g, r) draws around (0, 0) with radius r. A tap on
// it triggers onTap and doesn't work a flipper.
export function iconButton(scene, x, y, size, icon, onTap) {
  const r = size / 2;
  const g = scene.add.graphics({ x, y }).setDepth(30);
  const paint = (draw) => {
    g.clear();
    fillDisc(g.fillStyle(PAL.ink, 0.7), 0, 0, r);
    strokeRing(g.lineStyle(2, PAL.cyan, 0.9), 0, 0, r);
    draw(g, r * 0.5);
  };
  paint(icon);
  const zone = scene.add
    .zone(x, y, size + 20, size + 20)
    .setInteractive()
    .on('pointerdown', (pointer, lx, ly, ev) => {
      ev?.stopPropagation?.();
      onTap();
    });
  zone.isButton = true;
  return { setIcon: paint, g, zone };
}

const ICON = 0xf1f3ff;
export const ICONS = {
  pause: (g, r) => {
    g.fillStyle(ICON, 1).fillRect(-r * 0.75, -r, r * 0.55, r * 2).fillRect(r * 0.2, -r, r * 0.55, r * 2);
  },
  sound: (g, r) => {
    g.fillStyle(ICON, 1).fillRect(-r, -r * 0.4, r * 0.6, r * 0.8).fillTriangle(-r * 0.4, -r * 0.4, -r * 0.4, r * 0.4, r * 0.15, 0).fillTriangle(-r * 0.4, -r * 0.4, r * 0.15, -r * 0.95, r * 0.15, r * 0.95);
    g.lineStyle(2, ICON, 1);
    strokeArc(g, r * 0.3, 0, r * 0.45, -0.9, 0.9);
    strokeArc(g, r * 0.3, 0, r * 0.85, -0.9, 0.9);
  },
  mute: (g, r) => {
    g.fillStyle(ICON, 0.55).fillRect(-r, -r * 0.4, r * 0.6, r * 0.8).fillTriangle(-r * 0.4, -r * 0.4, r * 0.15, -r * 0.95, r * 0.15, r * 0.95);
    g.lineStyle(3, 0xff4d5e, 1).lineBetween(r * 0.35, -r * 0.45, r * 1.05, r * 0.45).lineBetween(r * 0.35, r * 0.45, r * 1.05, -r * 0.45);
  },
};
