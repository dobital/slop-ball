// Small flags for the language choice on the start screen.
import { makeTexture } from './draw.js';

const W = 36;
const H = 24;

function stripes(ctx, colors, vertical) {
  colors.forEach((c, i) => {
    ctx.fillStyle = c;
    if (vertical) ctx.fillRect((i * W) / colors.length, 0, W / colors.length + 0.5, H);
    else ctx.fillRect(0, (i * H) / colors.length, W, H / colors.length + 0.5);
  });
}

// Union Jack, simplified
function unionJack(ctx) {
  ctx.fillStyle = '#012169';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  for (const [color, width] of [['#ffffff', H * 0.22], ['#c8102e', H * 0.08]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, H);
    ctx.moveTo(W, 0);
    ctx.lineTo(0, H);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(W / 2 - H * 0.17, 0, H * 0.34, H);
  ctx.fillRect(0, H / 2 - H * 0.17, W, H * 0.34);
  ctx.fillStyle = '#c8102e';
  ctx.fillRect(W / 2 - H * 0.1, 0, H * 0.2, H);
  ctx.fillRect(0, H / 2 - H * 0.1, W, H * 0.2);
}

const DRAW = {
  de: (ctx) => stripes(ctx, ['#000000', '#dd0000', '#ffce00'], false),
  en: unionJack,
  fr: (ctx) => stripes(ctx, ['#0055a4', '#ffffff', '#ef4135'], true),
};

export function generateFlagTextures(scene) {
  for (const [lang, draw] of Object.entries(DRAW)) {
    makeTexture(scene, `flag_${lang}`, W, H, (ctx) => {
      draw(ctx);
      ctx.strokeStyle = 'rgba(243,236,210,0.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
    });
  }
}
