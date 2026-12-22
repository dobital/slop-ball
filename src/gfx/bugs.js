// Procedural insects. All enemies look downwards (head at +y), the boss too.
import { makeFrames, makeTexture, radial, linear, ellipse, glow, noGlow, leg, mirrored, wing, eye } from './draw.js';

function mosquito(ctx, w, h, f) {
  const cx = w / 2;
  // Legs
  mirrored(ctx, w, () => {
    leg(ctx, [[cx - 4, 30], [cx - 14, 26], [cx - 26, 14]], 2, '#3a2418');
    leg(ctx, [[cx - 4, 33], [cx - 16, 36], [cx - 27, 34]], 2, '#3a2418');
    leg(ctx, [[cx - 4, 35], [cx - 13, 44], [cx - 22, 54]], 2, '#3a2418');
  });
  // Wings
  const a = f === 0 ? 0.55 : 1.15;
  mirrored(ctx, w, () => wing(ctx, cx - 10, 24, 14, 5, a, '220,200,255'));
  // Abdomen
  ellipse(ctx, cx, 17, 5.5, 13);
  ctx.fillStyle = linear(ctx, cx - 6, 0, cx + 6, 0, [[0, '#4a1a12'], [0.5, '#b4482e'], [1, '#4a1a12']]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,8,4,0.6)';
  ctx.lineWidth = 1;
  for (let y = 8; y < 30; y += 4) {
    ctx.beginPath();
    ctx.moveTo(cx - 5, y);
    ctx.lineTo(cx + 5, y);
    ctx.stroke();
  }
  // Thorax and head
  ellipse(ctx, cx, 32, 7, 6);
  ctx.fillStyle = radial(ctx, cx - 2, 30, 8, [[0, '#c86a48'], [1, '#3a1a10']]);
  ctx.fill();
  ellipse(ctx, cx, 40, 5, 4.5);
  ctx.fillStyle = '#2a120a';
  ctx.fill();
  eye(ctx, cx - 3, 40, 2.6, '#ff3b2a');
  eye(ctx, cx + 3, 40, 2.6, '#ff3b2a');
  // Proboscis
  ctx.strokeStyle = '#1a0a06';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, 44);
  ctx.lineTo(cx, 55);
  ctx.stroke();
}

function wasp(ctx, w, h, f) {
  const cx = w / 2;
  mirrored(ctx, w, () => {
    leg(ctx, [[cx - 6, 36], [cx - 16, 32], [cx - 22, 24]], 3, '#2a1c08');
    leg(ctx, [[cx - 6, 40], [cx - 18, 44], [cx - 24, 50]], 3, '#2a1c08');
    leg(ctx, [[cx - 6, 44], [cx - 14, 54], [cx - 16, 62]], 3, '#2a1c08');
  });
  const a = f === 0 ? 0.35 : 0.85;
  mirrored(ctx, w, () => {
    wing(ctx, cx - 16, 26, 17, 6, a, '200,235,255');
    wing(ctx, cx - 13, 33, 12, 4.5, a + 0.35, '200,235,255');
  });
  // Sting
  ctx.fillStyle = '#1a1206';
  ctx.beginPath();
  ctx.moveTo(cx - 3, 6);
  ctx.lineTo(cx, -1);
  ctx.lineTo(cx + 3, 6);
  ctx.fill();
  // Striped abdomen
  ctx.save();
  ellipse(ctx, cx, 19, 12, 15);
  ctx.clip();
  ctx.fillStyle = linear(ctx, cx - 12, 0, cx + 12, 0, [[0, '#a87000'], [0.45, '#ffd84a'], [1, '#8a5a00']]);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(20,12,4,0.92)';
  for (let y = 6; y < 34; y += 8) ctx.fillRect(0, y, w, 4);
  ctx.restore();
  // Thorax
  ellipse(ctx, cx, 37, 10, 8);
  ctx.fillStyle = radial(ctx, cx - 3, 34, 11, [[0, '#6a4a14'], [1, '#1e1406']]);
  ctx.fill();
  // Head
  ellipse(ctx, cx, 49, 9, 7);
  ctx.fillStyle = radial(ctx, cx - 2, 47, 10, [[0, '#ffe680'], [1, '#a07000']]);
  ctx.fill();
  eye(ctx, cx - 6, 48, 4, '#4dff7a');
  eye(ctx, cx + 6, 48, 4, '#4dff7a');
  // Mandibles
  ctx.strokeStyle = '#2a1c08';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 4, 55);
  ctx.quadraticCurveTo(cx - 5, 60, cx - 1, 61);
  ctx.moveTo(cx + 4, 55);
  ctx.quadraticCurveTo(cx + 5, 60, cx + 1, 61);
  ctx.stroke();
}

function beetle(ctx, w, h, f) {
  const cx = w / 2;
  const s = f === 0 ? 3 : -3;
  mirrored(ctx, w, (side) => {
    const o = side === 1 ? s : -s;
    leg(ctx, [[cx - 14, 34], [cx - 30, 28 + o], [cx - 38, 16 + o]], 4, '#141a14');
    leg(ctx, [[cx - 16, 46], [cx - 32, 48 - o], [cx - 40, 52 - o]], 4, '#141a14');
    leg(ctx, [[cx - 14, 58], [cx - 28, 66 + o], [cx - 32, 78 + o]], 4, '#141a14');
  });
  // Antennae
  ctx.strokeStyle = '#1a221a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 6, 74);
  ctx.quadraticCurveTo(cx - 16, 80, cx - 20, 83);
  ctx.moveTo(cx + 6, 74);
  ctx.quadraticCurveTo(cx + 16, 80, cx + 20, 83);
  ctx.stroke();
  // Wing covers (two halves)
  mirrored(ctx, w, () => {
    ctx.beginPath();
    ctx.moveTo(cx, 12);
    ctx.bezierCurveTo(cx - 30, 10, cx - 28, 50, cx - 22, 58);
    ctx.lineTo(cx, 58);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, cx - 28, 10, cx, 58, [[0, '#1b4f3a'], [0.4, '#2fa36a'], [0.7, '#3a2a6a'], [1, '#0e1e22']]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Gloss
    ellipse(ctx, cx - 14, 26, 5, 11, -0.2);
    ctx.fillStyle = 'rgba(220,255,230,0.35)';
    ctx.fill();
  });
  // Pronotum
  ellipse(ctx, cx, 63, 16, 9);
  ctx.fillStyle = radial(ctx, cx - 4, 60, 18, [[0, '#4fbf86'], [1, '#0c2a1c']]);
  ctx.fill();
  // Head + mandibles
  ellipse(ctx, cx, 73, 9, 6);
  ctx.fillStyle = '#10241a';
  ctx.fill();
  ctx.fillStyle = '#0a140e';
  mirrored(ctx, w, () => {
    ctx.beginPath();
    ctx.moveTo(cx - 6, 76);
    ctx.quadraticCurveTo(cx - 12, 84, cx - 2, 83);
    ctx.quadraticCurveTo(cx - 7, 81, cx - 3, 77);
    ctx.fill();
  });
  eye(ctx, cx - 6, 71, 2.5, '#ffb347');
  eye(ctx, cx + 6, 71, 2.5, '#ffb347');
}

function dragonfly(ctx, w, h, f) {
  const cx = w / 2;
  const a = f === 0 ? 0.08 : -0.12;
  // Wings
  mirrored(ctx, w, () => {
    wing(ctx, cx - 25, 50, 26, 6, -0.12 + a, '140,230,255');
    wing(ctx, cx - 24, 58, 24, 6, 0.18 - a, '140,230,255');
  });
  // Abdomen (segmented)
  for (let i = 0; i < 9; i++) {
    const y = 44 - i * 5;
    ellipse(ctx, cx, y, 3.6 - i * 0.15, 3);
    ctx.fillStyle = i % 2 ? '#1f6fa8' : '#36c0d8';
    glow(ctx, '#36c0d8', 4);
    ctx.fill();
  }
  noGlow(ctx);
  // Thorax
  ellipse(ctx, cx, 55, 7, 8);
  ctx.fillStyle = radial(ctx, cx - 2, 52, 9, [[0, '#7ff0ff'], [1, '#0c4a6a']]);
  ctx.fill();
  // Head with big eyes
  eye(ctx, cx - 5, 66, 5.5, '#4ff7ff');
  eye(ctx, cx + 5, 66, 5.5, '#4ff7ff');
}

function spider(ctx, w, h, f) {
  const cx = w / 2;
  const s = f === 0 ? 2 : -2;
  mirrored(ctx, w, (side) => {
    const o = side === 1 ? s : -s;
    leg(ctx, [[cx - 7, 42], [cx - 22, 26 + o], [cx - 30, 10 + o]], 3.5, '#1a1020');
    leg(ctx, [[cx - 8, 45], [cx - 26, 36 - o], [cx - 36, 30 - o]], 3.5, '#1a1020');
    leg(ctx, [[cx - 8, 48], [cx - 26, 52 + o], [cx - 36, 58 + o]], 3.5, '#1a1020');
    leg(ctx, [[cx - 7, 51], [cx - 20, 62 - o], [cx - 26, 74 - o]], 3.5, '#1a1020');
  });
  // Abdomen
  ellipse(ctx, cx, 26, 17, 19);
  ctx.fillStyle = radial(ctx, cx - 6, 18, 22, [[0, '#6a3a8a'], [0.6, '#2a1438'], [1, '#0e0614']]);
  ctx.fill();
  // Hourglass pattern
  ctx.fillStyle = '#ff3355';
  glow(ctx, '#ff3355', 8);
  ctx.beginPath();
  ctx.moveTo(cx - 5, 16);
  ctx.lineTo(cx + 5, 16);
  ctx.lineTo(cx, 25);
  ctx.lineTo(cx + 5, 34);
  ctx.lineTo(cx - 5, 34);
  ctx.lineTo(cx, 25);
  ctx.closePath();
  ctx.fill();
  noGlow(ctx);
  // Cephalothorax
  ellipse(ctx, cx, 48, 10, 9);
  ctx.fillStyle = radial(ctx, cx - 3, 45, 11, [[0, '#4a2a5a'], [1, '#120818']]);
  ctx.fill();
  // Eyes
  [[-4, 52, 2.2], [4, 52, 2.2], [-2, 55, 1.6], [2, 55, 1.6], [-6, 49, 1.4], [6, 49, 1.4]].forEach(([dx, y, r]) =>
    eye(ctx, cx + dx, y, r, '#ff2a2a'));
  // Fangs
  ctx.strokeStyle = '#0a0410';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 3, 57);
  ctx.quadraticCurveTo(cx - 5, 63, cx - 1, 64);
  ctx.moveTo(cx + 3, 57);
  ctx.quadraticCurveTo(cx + 5, 63, cx + 1, 64);
  ctx.stroke();
}

function caterpillarSegment(ctx, w, h, f) {
  const cx = w / 2;
  const cy = h / 2;
  const s = f === 0 ? 2 : -2;
  mirrored(ctx, w, () => leg(ctx, [[cx - 14, cy], [cx - 19, cy + s], [cx - 20, cy + 4 + s]], 3, '#2a4a10'));
  ellipse(ctx, cx, cy, 16, 14);
  ctx.fillStyle = radial(ctx, cx - 5, cy - 5, 20, [[0, '#c4f06a'], [0.6, '#4f9a2a'], [1, '#1a3a0c']]);
  ctx.fill();
  // Dots and spines
  ctx.fillStyle = '#ffd84a';
  glow(ctx, '#ffd84a', 5);
  ellipse(ctx, cx - 7, cy, 3, 3);
  ctx.fill();
  ellipse(ctx, cx + 7, cy, 3, 3);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = '#1a2a08';
  ctx.beginPath();
  ctx.moveTo(cx - 3, cy - 12);
  ctx.lineTo(cx, cy - 19);
  ctx.lineTo(cx + 3, cy - 12);
  ctx.fill();
}

function caterpillarHead(ctx, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  ellipse(ctx, cx, cy, 17, 16);
  ctx.fillStyle = radial(ctx, cx - 5, cy - 5, 22, [[0, '#ffb04a'], [0.6, '#b4561a'], [1, '#3a1406']]);
  ctx.fill();
  eye(ctx, cx - 7, cy + 4, 4, '#fff27a');
  eye(ctx, cx + 7, cy + 4, 4, '#fff27a');
  ctx.strokeStyle = '#2a0a02';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy + 12);
  ctx.quadraticCurveTo(cx - 6, cy + 20, cx - 1, cy + 20);
  ctx.moveTo(cx + 5, cy + 12);
  ctx.quadraticCurveTo(cx + 6, cy + 20, cx + 1, cy + 20);
  ctx.stroke();
  // Antennae
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 12);
  ctx.lineTo(cx - 13, cy - 20);
  ctx.moveTo(cx + 8, cy - 12);
  ctx.lineTo(cx + 13, cy - 20);
  ctx.stroke();
}

function egg(ctx, w, h) {
  const cx = w / 2;
  glow(ctx, '#ff7ad9', 8);
  ellipse(ctx, cx, h / 2, w / 2 - 4, h / 2 - 4);
  ctx.fillStyle = radial(ctx, cx - 3, h / 2 - 5, h / 2, [[0, '#fff6e8'], [0.6, '#e8b8d8'], [1, '#8a3a7a']]);
  ctx.fill();
  noGlow(ctx);
  ctx.strokeStyle = 'rgba(140,30,110,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, 6);
  ctx.quadraticCurveTo(cx - 4, h / 2, cx + 2, h - 6);
  ctx.stroke();
}

function queen(ctx, w, h, f) {
  const cx = w / 2;
  const a = f === 0 ? 0 : 0.1;
  // Wings
  mirrored(ctx, w, () => {
    wing(ctx, cx - 105, 120, 100, 28, -0.35 - a, '220,170,255');
    wing(ctx, cx - 95, 165, 82, 22, 0.12 + a, '220,170,255');
  });
  // Legs
  mirrored(ctx, w, () => {
    leg(ctx, [[cx - 40, 185], [cx - 85, 205], [cx - 100, 240], [cx - 92, 270]], 9, '#1a0e1e');
    leg(ctx, [[cx - 44, 200], [cx - 80, 235], [cx - 78, 280]], 8, '#1a0e1e');
    leg(ctx, [[cx - 36, 170], [cx - 80, 160], [cx - 110, 175]], 8, '#1a0e1e');
  });
  // Abdomen
  ctx.save();
  ellipse(ctx, cx, 95, 68, 88);
  ctx.clip();
  ctx.fillStyle = linear(ctx, cx - 70, 0, cx + 70, 0, [[0, '#2a0e3a'], [0.5, '#8a3ab8'], [1, '#2a0e3a']]);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,200,80,0.85)';
  for (let y = 30; y < 180; y += 26) ctx.fillRect(0, y, w, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ellipse(ctx, cx - 25, 70, 14, 40, 0.15);
  ctx.fill();
  ctx.restore();
  // Thorax armour
  ellipse(ctx, cx, 192, 56, 40);
  ctx.fillStyle = radial(ctx, cx - 15, 178, 60, [[0, '#7a5aa0'], [0.6, '#3a1a52'], [1, '#140820']]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,120,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, 160, 46, 0.35 * Math.PI, 0.65 * Math.PI);
  ctx.stroke();
  // Head
  ellipse(ctx, cx, 248, 44, 32);
  ctx.fillStyle = radial(ctx, cx - 10, 238, 46, [[0, '#9a6ac0'], [0.6, '#4a1e66'], [1, '#180828']]);
  ctx.fill();
  // Crown
  ctx.fillStyle = '#ffd166';
  glow(ctx, '#ffd166', 10);
  ctx.beginPath();
  ctx.moveTo(cx - 34, 226);
  [-24, -12, 0, 12, 24].forEach((dx, i) => {
    ctx.lineTo(cx + dx - 6, 222);
    ctx.lineTo(cx + dx, i % 2 ? 206 : 198);
    ctx.lineTo(cx + dx + 6, 222);
  });
  ctx.lineTo(cx + 34, 226);
  ctx.closePath();
  ctx.fill();
  noGlow(ctx);
  eye(ctx, cx - 24, 252, 10, '#ff3b8a');
  eye(ctx, cx + 24, 252, 10, '#ff3b8a');
  // Mandibles
  ctx.fillStyle = '#12061a';
  mirrored(ctx, w, () => {
    ctx.beginPath();
    ctx.moveTo(cx - 18, 270);
    ctx.quadraticCurveTo(cx - 34, 296, cx - 4, 296);
    ctx.quadraticCurveTo(cx - 20, 288, cx - 10, 272);
    ctx.fill();
  });
}

function queenSac(ctx, w, h, f) {
  const cx = w / 2;
  const cy = h / 2;
  const r = w / 2 - 8 - f * 2;
  glow(ctx, '#ff4fd8', 16);
  ellipse(ctx, cx, cy, r, r * 0.92);
  ctx.fillStyle = radial(ctx, cx - 8, cy - 8, r * 1.3, [[0, '#ffe0f8'], [0.35, '#ff4fd8'], [1, '#4a0a3a']]);
  ctx.fill();
  noGlow(ctx);
  ctx.strokeStyle = 'rgba(90,0,60,0.6)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + Math.cos(ang + 0.5) * r * 0.6, cy + Math.sin(ang + 0.5) * r * 0.6, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
    ctx.stroke();
  }
}

function queenCore(ctx, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  glow(ctx, '#7affc8', 18);
  ctx.beginPath();
  ctx.moveTo(cx, 6);
  ctx.lineTo(w - 10, cy);
  ctx.lineTo(cx, h - 6);
  ctx.lineTo(10, cy);
  ctx.closePath();
  ctx.fillStyle = radial(ctx, cx - 6, cy - 8, w / 2, [[0, '#ffffff'], [0.3, '#7affc8'], [1, '#0a5a3a']]);
  ctx.fill();
  noGlow(ctx);
}

export function generateBugTextures(scene) {
  makeFrames(scene, 'mosquito', 56, 56, 2, mosquito, 8);
  makeFrames(scene, 'wasp', 64, 64, 2, wasp, 8);
  makeFrames(scene, 'beetle', 84, 84, 2, beetle, 8);
  makeFrames(scene, 'dragonfly', 96, 80, 2, dragonfly, 10);
  makeFrames(scene, 'spider', 76, 76, 2, spider, 10);
  makeFrames(scene, 'cater_seg', 42, 42, 2, caterpillarSegment, 6);
  makeTexture(scene, 'cater_head', 46, 46, caterpillarHead);
  makeTexture(scene, 'egg', 26, 32, egg, 8);
  makeFrames(scene, 'queen', 380, 300, 2, queen, 12);
  makeFrames(scene, 'queen_sac', 84, 84, 2, queenSac, 12);
  makeTexture(scene, 'queen_core', 64, 72, queenCore, 14);

  const anim = (key, frames, rate) =>
    scene.anims.create({ key: `${key}_anim`, frames: Array.from({ length: frames }, (_, i) => ({ key: `${key}_${i}` })), frameRate: rate, repeat: -1 });
  anim('mosquito', 2, 30);
  anim('wasp', 2, 26);
  anim('beetle', 2, 6);
  anim('dragonfly', 2, 18);
  anim('spider', 2, 5);
  anim('cater_seg', 2, 6);
  anim('queen', 2, 8);
  anim('queen_sac', 2, 3);
}
