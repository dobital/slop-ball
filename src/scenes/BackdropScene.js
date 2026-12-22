// Background behind all scenes: deep space with twinkling stars, slowly drifting nebulae in the colours of the
// current board and motes – fireflies on the Starbugs table, rising sparks in the crystal colours on the Chroma
// table, a far galaxy and shooting stars at the black hole. The game sends 'theme' (board change) and 'pulse'
// (short flash) via game.events.
import { SCREEN, THEMES, GEM_COLORS } from '../config.js';
import { blobTexture } from '../gfx/textures.js';

const SW = SCREEN.w;
const SH = SCREEN.h;
const MOTES = {
  bugs: { keys: ['spark_lime', 'spark_gold'], n: 46, vy: [-12, 12], wander: 26 },
  chroma: { keys: GEM_COLORS.map((_, k) => `spark_${k}`), n: 60, vy: [-34, -10], wander: 8 },
  cosmos: { keys: ['spark_w', 'spark_violet'], n: 24, vy: [-4, 4], wander: 4 },
};

export class BackdropScene extends Phaser.Scene {
  constructor() {
    super('Backdrop');
  }

  create() {
    this.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(SW, SH);
    const r = Math.random;
    this.galaxy = this.add.image(SW * 0.8, SH * 0.22, 'galaxy').setBlendMode('ADD').setAlpha(0).setScale(1.4, 0.7).setRotation(-0.4).setDepth(1);
    this.stars = Array.from({ length: Math.round((SW * SH) / 7000) }, () => ({
      s: this.add.image(r() * SW, r() * SH, 'spark_w').setScale(0.15 + r() * 0.35).setDepth(1),
      ph: r() * 6.28,
      f: 0.6 + r() * 2,
    }));
    this.blobs = [];
    this.motes = [];
    this.theme = null;
    this.shootIn = 4;
    this.add.image(SW / 2, SH / 2, 'vignette').setDisplaySize(SW * 1.3, SH * 1.3).setDepth(10);
    this.setTheme('cosmos');
    this.game.events.on('theme', this.setTheme, this);
    this.game.events.on('pulse', this.pulse, this);
  }

  setTheme(key) {
    if (key === this.theme || !THEMES[key]) return;
    this.theme = key;
    const th = THEMES[key];
    for (const b of this.blobs) this.tweens.add({ targets: b, alpha: 0, duration: 1600, onComplete: () => b.destroy() });
    this.blobs = [th.sky2, th.hue, th.sky, th.hue2].map((hex, k) => {
      const img = this.add.image(SW / 2, SH / 2, blobTexture(this, hex)).setBlendMode('ADD').setScale(3.4 + k * 0.6).setAlpha(0).setDepth(2);
      img.seed = k * 1.9 + key.length;
      this.tweens.add({ targets: img, alpha: k === 1 || k === 3 ? 0.22 : 0.5, duration: 1600 });
      return img;
    });
    this.tweens.add({ targets: this.galaxy, alpha: key === 'cosmos' ? 0.55 : 0.12, duration: 1600 });
    for (const m of this.motes) this.tweens.add({ targets: m.s, alpha: 0, duration: 800, onComplete: () => m.s.destroy() });
    const def = MOTES[key];
    const r = Math.random;
    this.motes = Array.from({ length: def.n }, (_, i) => {
      const s = this.add.image(r() * SW, r() * SH, def.keys[i % def.keys.length]).setBlendMode('ADD').setScale(0.5 + r() * 0.9).setAlpha(0).setDepth(3);
      return { s, vy: def.vy[0] + r() * (def.vy[1] - def.vy[0]), ph: r() * 6.28, wander: def.wander * (0.5 + r()) };
    });
  }

  pulse(hex, strength = 1) {
    const img = this.add.image(SW / 2, SH * 0.55, blobTexture(this, hex)).setBlendMode('ADD').setScale(7).setAlpha(0.3 * strength).setDepth(4);
    this.tweens.add({ targets: img, alpha: 0, scale: 8.5, duration: 700, ease: 'Quad.easeOut', onComplete: () => img.destroy() });
  }

  // a shooting star crosses the sky
  shoot() {
    const fromLeft = Math.random() < 0.5;
    const x = fromLeft ? Math.random() * SW * 0.5 : SW * 0.5 + Math.random() * SW * 0.5;
    const y = Math.random() * SH * 0.4;
    const dir = fromLeft ? 1 : -1;
    const s = this.add.image(x, y, 'spark_w').setBlendMode('ADD').setScale(1.4, 0.3).setRotation(dir > 0 ? 0.4 : Math.PI - 0.4).setDepth(3);
    this.tweens.add({ targets: s, x: x + dir * 420, y: y + 180, scaleX: 5, alpha: 0, duration: 900, ease: 'Quad.easeIn', onComplete: () => s.destroy() });
  }

  update(time, delta) {
    const t = time / 1000;
    const dt = delta / 1000;
    for (const b of this.blobs) {
      b.x = SW / 2 + Math.sin(t * 0.06 + b.seed) * SW * 0.4;
      b.y = SH / 2 + Math.cos(t * 0.047 + b.seed * 1.3) * SH * 0.34;
    }
    for (const s of this.stars) s.s.alpha = 0.35 + 0.3 * Math.sin(t * s.f + s.ph);
    this.galaxy.rotation = -0.4 + t * 0.004;
    for (const m of this.motes) {
      m.s.y += m.vy * dt;
      m.s.x += Math.sin(t * 0.8 + m.ph) * m.wander * dt;
      if (m.s.y < -10) m.s.y = SH + 10;
      if (m.s.y > SH + 10) m.s.y = -10;
      if (m.s.x < -10) m.s.x = SW + 10;
      if (m.s.x > SW + 10) m.s.x = -10;
      if (!this.tweens.isTweening(m.s)) m.s.alpha = 0.3 + 0.35 * Math.sin(t * 1.7 + m.ph);
    }
    if (this.theme === 'cosmos' && (this.shootIn -= dt) <= 0) {
      this.shootIn = 3 + Math.random() * 6;
      this.shoot();
    }
  }
}
