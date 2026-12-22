// Canvas helpers: draws soft vector graphics and registers them as a Phaser texture.

// pad: transparent margin all around so glows, shadows, legs and wings aren't cut off at the texture edge.
// Drawing still happens in w×h; the centre stays the same.
export function makeTexture(scene, key, w, h, draw, pad = 0) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w + 2 * pad, h + 2 * pad);
  const ctx = tex.getContext();
  ctx.save();
  ctx.translate(pad, pad);
  draw(ctx, w, h);
  ctx.restore();
  tex.refresh();
  tex.customData.pad = pad;
  return tex;
}

// Several animation frames as single textures key_0, key_1, ...
export function makeFrames(scene, key, w, h, count, draw, pad = 0) {
  for (let i = 0; i < count; i++) makeTexture(scene, `${key}_${i}`, w, h, (ctx) => draw(ctx, w, h, i, count), pad);
}

// Margin of a texture or game object – subtract it for size calculations.
export function texPad(objOrTexture) {
  const tex = objOrTexture.texture ?? objOrTexture;
  return tex?.customData?.pad ?? 0;
}

export function radial(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

export function linear(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

export function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

export function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

export function noGlow(ctx) {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
}

// Segmented leg: list of points, getting thinner.
export function leg(ctx, pts, width, color) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < pts.length - 1; i++) {
    ctx.lineWidth = Math.max(1, width * (1 - i / pts.length));
    ctx.beginPath();
    ctx.moveTo(pts[i][0], pts[i][1]);
    ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
    ctx.stroke();
  }
}

// Mirrors a drawing function at the vertical centre axis (for symmetric insects).
export function mirrored(ctx, w, fn) {
  fn(1);
  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  fn(-1);
  ctx.restore();
}

// Transparent insect wing with veins.
export function wing(ctx, x, y, rx, ry, rot, tint = '180,230,255') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ellipse(ctx, 0, 0, rx, ry);
  ctx.fillStyle = linear(ctx, -rx, 0, rx, 0, [
    [0, `rgba(${tint},0.55)`],
    [1, `rgba(${tint},0.15)`],
  ]);
  ctx.fill();
  ctx.strokeStyle = `rgba(${tint},0.75)`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = `rgba(${tint},0.35)`;
  ctx.beginPath();
  for (let i = -2; i <= 2; i++) {
    ctx.moveTo(-rx * 0.9, 0);
    ctx.quadraticCurveTo(0, (ry * i) / 3, rx * 0.95, (ry * i) / 2.5);
  }
  ctx.stroke();
  ctx.restore();
}

// Glossy compound eye.
export function eye(ctx, x, y, r, color) {
  glow(ctx, color, r * 2);
  ellipse(ctx, x, y, r, r);
  ctx.fillStyle = radial(ctx, x - r * 0.3, y - r * 0.3, r * 1.3, [
    [0, '#ffffff'],
    [0.25, color],
    [1, 'rgba(0,0,0,0.9)'],
  ]);
  ctx.fill();
  noGlow(ctx);
}

// Soft round highlight (for particles and projectiles).
export function softDot(ctx, w, h, inner, outer) {
  const r = Math.min(w, h) / 2;
  ctx.fillStyle = radial(ctx, w / 2, h / 2, r, [
    [0, inner],
    [0.35, outer],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(0, 0, w, h);
}

// Deterministic randomness so textures look the same on every start.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Draw text at most maxW wide: font(px) returns the font string, the text shrinks if needed.
export function fitText(ctx, str, x, y, maxW, font, size) {
  ctx.font = font(size);
  const w = ctx.measureText(str).width;
  if (w > maxW) ctx.font = font(Math.floor((size * maxW) / w));
  ctx.fillText(str, x, y);
}

// 0xrrggbb → 'rgba(r,g,b,a)'; mix blends with white (k > 0) or black (k < 0) (from Chroma Chute)
export function rgba(hex, a = 1, mix = 0) {
  let r = (hex >> 16) & 255;
  let g = (hex >> 8) & 255;
  let b = hex & 255;
  const t = mix > 0 ? 255 : 0;
  const k = Math.abs(mix);
  r = Math.round(r + (t - r) * k);
  g = Math.round(g + (t - g) * k);
  b = Math.round(b + (t - b) * k);
  return `rgba(${r},${g},${b},${a})`;
}
