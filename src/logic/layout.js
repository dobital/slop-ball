// Screen layout (without Phaser): landscape on desktop (canvas 1280×720, table in the middle, displays left
// and right) or portrait for phones (720 wide, height by aspect ratio, displays at the top). The world of a
// board (logic/field.js) is always the same; the camera shows it in the rectangle view with the scale zoom.
import { FIELD_W, FIELD_H } from './field.js';

export const LANDSCAPE = { w: 1280, h: 720 };
export const PORTRAIT_W = 720;
export const PORTRAIT_H_MIN = 1180;
export const PORTRAIT_H_MAX = 1560;
export const TOP_BAR = 132; // portrait: displays above the table

function fit(x, y, w, h) {
  const zoom = Math.min(w / FIELD_W, h / FIELD_H);
  const vw = FIELD_W * zoom;
  const vh = FIELD_H * zoom;
  return { x: x + (w - vw) / 2, y: y + (h - vh) / 2, w: vw, h: vh, zoom };
}

// viewW/viewH: visible area in CSS pixels; forcePortrait: DEV switch ?portrait
export function layoutFor(viewW, viewH, { forcePortrait = false } = {}) {
  const portrait = forcePortrait || viewH > viewW * 1.05;
  if (!portrait) {
    const { w, h } = LANDSCAPE;
    return { portrait: false, w, h, view: fit(w / 2 - 230, 14, 460, h - 24) };
  }
  const ratio = viewW > 0 && viewH > 0 ? viewH / viewW : 16 / 9;
  const h = Math.round(Math.min(PORTRAIT_H_MAX, Math.max(PORTRAIT_H_MIN, PORTRAIT_W * ratio)));
  return { portrait: true, w: PORTRAIT_W, h, view: fit(8, TOP_BAR + 6, PORTRAIT_W - 16, h - TOP_BAR - 12) };
}
