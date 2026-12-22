// Loads the web fonts, draws all textures and waits for the first key press/click – only after that may the
// browser play audio (autoplay block). The language is chosen meanwhile (from Starbugs). Whoever is logged in
// to the portal doesn't choose a language: the portal's applies.
import { CSS, FLAGS, FONTS_TO_LOAD, PAL, TOUCH, PORTRAIT, SCREEN } from '../config.js';
import { generateTextures, logoTexture } from '../gfx/textures.js';
import { t, lang, setLang, LANGS, LANG_NAMES } from '../i18n/index.js';
import { text, fitWidth, fillRoundRect, strokeRoundRect } from '../ui.js';
import { Sfx } from '../audio/Sfx.js';
import { setStatus } from '../selftest.js';
import { Pad } from '../pad.js';
import { Online } from '../net/online.js';

const SW = SCREEN.w;
const SH = SCREEN.h;

// Load fonts, but wait at most 3 s (fallback font otherwise)
function loadFonts() {
  if (!document.fonts) return Promise.resolve();
  const fonts = Promise.all(FONTS_TO_LOAD.map((f) => document.fonts.load(f))).catch(() => {});
  return Promise.race([fonts, new Promise((r) => setTimeout(r, 3000))]);
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    setStatus({ scene: 'Boot' });
    this.loading = text(this, SW / 2, SH / 2, t('boot.loading'), 28, CSS.cream, { ox: 0.5, oy: 0.5 });
    // Meanwhile the game asks the portal who is playing (at most 3
    // s): the account's language is then fixed before the textures
    Promise.all([loadFonts(), Online.me(3000)]).then(([, member]) => {
      this.registry.set('member', member);
      if (member?.lang) setLang(member.lang);
      generateTextures(this);
      logoTexture(this);
      this.scene.launch('Backdrop');
      this.scene.sendToBack('Backdrop');
      if (FLAGS.selftest) this.scene.start('Title');
      else this.waitForPlayer();
    });
  }

  waitForPlayer() {
    this.loading.destroy();
    const logo = this.add.image(SW / 2, PORTRAIT ? SH * 0.2 : SH * 0.22, 'logo');
    logo.setScale(Math.min(0.62, (SW - 60) / logo.width));
    this.choice = Math.max(0, LANGS.indexOf(lang()));
    const member = this.registry.get('member');
    if (member) return this.waitForMember(member);
    this.prompt = text(this, SW / 2, PORTRAIT ? SH * 0.36 : SH / 2 - 10, '', 38, CSS.cream, { ox: 0.5, oy: 0.5, head: true, strokeThickness: 6 });
    this.tweens.add({ targets: this.prompt, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
    // Language choice: three buttons with a flag
    this.buttons = LANGS.map((l, i) => {
      const k = PORTRAIT ? 1.45 : 1;
      const x = PORTRAIT ? SW / 2 : SW / 2 + (i - 1) * 230;
      const y = PORTRAIT ? SH * 0.47 + i * 110 : SH / 2 + 80;
      const bg = this.add.graphics();
      this.add.image(x - 64 * k, y, `flag_${l}`).setScale(k);
      const label = text(this, x - 38 * k, y, LANG_NAMES[l], 20 * k, CSS.cream, { oy: 0.5, head: true });
      const zone = this.add.zone(x - 100 * k, y - 26 * k, 200 * k, 52 * k).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.langIndex = i;
      zone.on('pointerover', () => this.choose(i));
      return { x, y, bg, label, k };
    });
    this.hint = text(this, SW / 2, PORTRAIT ? SH * 0.47 + 330 : SH / 2 + 150, '', 18, CSS.dim, { ox: 0.5, oy: 0.5, bold: false });
    this.choose(this.choice);

    // ←/→ choose, any other key starts; a click on a language chooses it and starts
    const seen = new WeakSet(); // Phaser reports keys from the same frame again
    this.input.keyboard.on('keydown', (ev) => {
      if (seen.has(ev)) return;
      seen.add(ev);
      if (['ArrowLeft', 'a', 'A'].includes(ev.key)) this.choose(this.choice - 1);
      else if (['ArrowRight', 'd', 'D'].includes(ev.key)) this.choose(this.choice + 1);
      else this.go();
    });
    this.input.on('pointerdown', (pointer, over) => {
      const hit = over.find((o) => o.langIndex !== undefined);
      if (hit) this.choose(hit.langIndex);
      this.go();
    });
  }

  // Logged in: only "press a key" (for the audio), plus the player name
  waitForMember(member) {
    const prompt = text(this, SW / 2, PORTRAIT ? SH * 0.4 : SH / 2 + 20, t(TOUCH ? 'boot.promptTouch' : 'boot.prompt'), 38, CSS.cream, { ox: 0.5, oy: 0.5, head: true, strokeThickness: 6 });
    fitWidth(prompt, SW - 40);
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
    text(this, SW / 2, prompt.y + 64, t('boot.member', { name: member.name }), 20, CSS.dim, { ox: 0.5, oy: 0.5, bold: false });
    const seen = new WeakSet();
    this.input.keyboard.on('keydown', (ev) => {
      if (seen.has(ev)) return;
      seen.add(ev);
      this.go();
    });
    this.input.on('pointerdown', () => this.go());
    this.padReady = true;
  }

  choose(i) {
    this.choice = (i + LANGS.length) % LANGS.length;
    setLang(LANGS[this.choice], false);
    this.prompt.setText(t(TOUCH ? 'boot.promptTouch' : 'boot.prompt'));
    fitWidth(this.prompt, SW - 40);
    this.hint.setText(TOUCH ? '' : t('boot.langHint'));
    this.buttons.forEach((b, k) => {
      const on = k === this.choice;
      const [bw, bh] = [200 * b.k, 52 * b.k];
      b.bg.clear();
      fillRoundRect(b.bg.fillStyle(on ? PAL.panel : PAL.ink, on ? 0.95 : 0.6), b.x - bw / 2, b.y - bh / 2, bw, bh, 12);
      strokeRoundRect(b.bg.lineStyle(on ? 3 : 1.5, on ? PAL.cyan : 0x4a4f80, 1), b.x - bw / 2, b.y - bh / 2, bw, bh, 12);
      b.label.setColor(on ? CSS.cream : CSS.dim);
    });
  }

  go() {
    if (this.started) return;
    this.started = true;
    if (!this.registry.get('member')) setLang(LANGS[this.choice]);
    Sfx.unlock();
    this.scene.start('Title');
  }

  update() {
    // Controller: ←/→ (d-pad or stick) choose, any button starts
    if (this.buttons && !this.started) {
      if (Pad.nav('left')) this.choose(this.choice - 1);
      else if (Pad.nav('right')) this.choose(this.choice + 1);
      else if (Pad.pressed('button')) this.go();
    } else if (this.padReady && !this.started && Pad.pressed('button')) {
      this.go();
    }
  }
}
