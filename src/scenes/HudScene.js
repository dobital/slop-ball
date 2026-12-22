// Displays above the game: score, level, board and goal, balls (planets on the space board), multiplier, ball
// saver, the controls, buttons (touch), messages, the title card of each level and the pause menu. Data come
// from the GameScene via bus.
import { CSS, PAL, PORTRAIT, LAYOUT, SCREEN, TOUCH, THEMES } from '../config.js';
import { MAX_LEVEL } from '../logic/levels.js';
import { MAX_MULT } from '../logic/scoring.js';
import { loadScores } from '../logic/highscores.js';
import { HI } from '../gfx/textures.js';
import { text, fitWidth, panel, fillRoundRect, strokeRoundRect, iconButton, ICONS } from '../ui.js';
import { Sfx } from '../audio/Sfx.js';
import { Pad } from '../pad.js';
import { Online } from '../net/online.js';
import { bus } from '../bus.js';
import { t } from '../i18n/index.js';
import { setStatus } from '../selftest.js';

const SW = SCREEN.w;
const SH = SCREEN.h;
const V = LAYOUT.view;
const hexCss = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
const MULT_CSS = [CSS.cream, CSS.cream, CSS.lime, CSS.cyan, CSS.pink, CSS.gold];
// for this long the title card doesn't accept OK yet (against clicking it away by accident)
const CARD_GRACE = 500;

// Position of the displays: landscape left and right of the table, portrait in the bar at the top
const L = PORTRAIT
  ? {
      score: { x: 10, y: 8, w: 250, h: 60 },
      level: { x: 268, y: 8, w: SW - 268 - 136, h: 60 },
      goal: { x: 10, y: 74, w: 380, h: 54 },
      balls: { x: 398, y: 74, w: SW - 408, h: 54 },
    }
  : {
      score: { x: 34, y: 24, w: 370, h: 124 },
      level: { x: 34, y: 164, w: 370, h: 210 },
      balls: { x: 34, y: 390, w: 370, h: 150 },
      board: { x: SW - 404, y: 24, w: 370, h: 250 },
      help: { x: SW - 404, y: 290, w: 370, h: 250 },
    };

export class HudScene extends Phaser.Scene {
  constructor() {
    super('Hud');
  }

  create() {
    this.paused = false;
    this.menu = null;
    this.card = null; // title card waiting for OK
    this.scoreShown = 0;
    this.scoreTarget = 0;
    this.info = null;
    this.buildPanels();
    if (TOUCH || PORTRAIT) this.buildButtons();
    this.hintText = text(this, V.x + V.w / 2, V.y + V.h * 0.86, '', 20, CSS.cream, { ox: 0.5, oy: 0.5, head: true, strokeThickness: 6 }).setAlpha(0);
    this.tweens.add({ targets: this.hintText, alpha: { from: 0.35, to: 1 }, duration: 600, yoyo: true, repeat: -1, paused: true });

    const on = {
      hud: (d) => this.onHud(d),
      score: (s) => (this.scoreTarget = s),
      goal: (p) => this.setGoal(p),
      mult: (m) => this.setMult(m),
      save: (on) => this.setSave(on),
      inPlay: (n) => this.setBalls({ inPlay: n }),
      balls: (n) => this.setBalls({ balls: n }),
      hint: (kind) => this.setHint(kind),
      message: (m) => this.message(m),
    };
    for (const [k, fn] of Object.entries(on)) bus.on(k, fn);
    const autoPause = () => this.openPause();
    this.game.events.on('hidden', autoPause);
    this.events.once('shutdown', () => {
      for (const [k, fn] of Object.entries(on)) bus.off(k, fn);
      this.game.events.off('hidden', autoPause);
    });
    this.input.keyboard.on('keydown-P', () => this.togglePause());
    this.input.keyboard.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard.on('keydown-M', () => this.toggleMute());
    // registered before the pause menu: so it runs first and does nothing while the menu is open
    this.input.keyboard.on('keydown', (ev) => {
      if (!ev.repeat && (ev.key === 'Enter' || ev.key === ' ')) this.confirmCard();
    });
    bus.emit('hud-ready');
  }

  // ------------------------------------------------------------------ Setup

  buildPanels() {
    const g = this.add.graphics();
    this.panels = g;
    this.accent = this.add.graphics();
    const s = L.score;
    panel(g, s.x, s.y, s.w, s.h, PAL.cyan);
    if (PORTRAIT) {
      text(this, s.x + 14, s.y + 7, t('hud.score'), 11, CSS.dim, { head: true });
      this.scoreText = text(this, s.x + 14, s.y + 22, '0', 28, CSS.cream, { head: true });
      this.bestText = text(this, s.x + s.w - 12, s.y + 8, '', 11, CSS.dim, { ox: 1, bold: false });
    } else {
      text(this, s.x + 22, s.y + 18, t('hud.score'), 14, CSS.dim, { head: true });
      this.scoreText = text(this, s.x + 22, s.y + 40, '0', 44, CSS.cream, { head: true, strokeThickness: 6 });
      this.bestText = text(this, s.x + 22, s.y + 98, '', 14, CSS.dim, { bold: false });
    }
    const best = Math.max(loadScores()[0]?.score ?? 0, Online.best ?? 0);
    this.bestText.setText(`${t('hud.best')} ${best}`);

    const lv = L.level;
    panel(g, lv.x, lv.y, lv.w, lv.h, PAL.gold);
    if (PORTRAIT) {
      this.levelText = text(this, lv.x + 14, lv.y + 8, '', 20, CSS.cream, { head: true });
      this.boardText = text(this, lv.x + 14, lv.y + 36, '', 13, CSS.cyan, { bold: true });
      const go = L.goal;
      panel(g, go.x, go.y, go.w, go.h, PAL.gold);
      this.goalText = text(this, go.x + 14, go.y + 8, '', 17, CSS.gold, { head: true });
      this.goalCount = text(this, go.x + go.w - 14, go.y + 9, '', 16, CSS.cream, { ox: 1, head: true });
      this.bar = { x: go.x + 14, y: go.y + 36, w: go.w - 28, h: 8 };
    } else {
      this.levelText = text(this, lv.x + 22, lv.y + 18, '', 28, CSS.cream, { head: true });
      this.boardText = text(this, lv.x + 22, lv.y + 58, '', 17, CSS.cyan, { bold: true });
      text(this, lv.x + 22, lv.y + 96, t('hud.goal'), 13, CSS.dim, { head: true });
      this.goalText = text(this, lv.x + 22, lv.y + 116, '', 24, CSS.gold, { head: true });
      this.bar = { x: lv.x + 22, y: lv.y + 166, w: lv.w - 110, h: 12 };
      this.goalCount = text(this, lv.x + lv.w - 22, this.bar.y + this.bar.h / 2, '', 18, CSS.cream, { ox: 1, oy: 0.5, head: true });
    }
    this.barG = this.add.graphics();

    const b = L.balls;
    panel(g, b.x, b.y, b.w, b.h, PAL.cyan);
    this.ballsLabel = text(this, b.x + 14, b.y + (PORTRAIT ? 6 : 16), t('hud.balls'), PORTRAIT ? 10 : 13, CSS.dim, { head: true });
    if (!PORTRAIT) {
      text(this, b.x + 22, b.y + 74, t('hud.mult'), 13, CSS.dim, { head: true });
      this.saveText = text(this, b.x + b.w - 22, b.y + 16, t('hud.save'), 13, CSS.lime, { ox: 1, head: true }).setAlpha(0);
    } else {
      this.saveText = text(this, b.x + b.w - 10, b.y + 6, t('hud.save'), 10, CSS.lime, { ox: 1, head: true }).setAlpha(0);
      fitWidth(this.saveText, b.w * 0.5);
    }
    this.multText = text(this, PORTRAIT ? b.x + b.w - 12 : b.x + b.w - 22, PORTRAIT ? b.y + 34 : b.y + 100, '×1', PORTRAIT ? 20 : 36, CSS.cream, {
      ox: 1,
      oy: 0.5,
      head: true,
      strokeThickness: 5,
    });
    this.ballsG = this.add.graphics();
    this.ballIcons = [];
    this.ballsState = { balls: 3, inPlay: 0 };
    this.multShown = 1;

    if (!PORTRAIT) {
      const bo = L.board;
      panel(g, bo.x, bo.y, bo.w, bo.h, PAL.line);
      this.boardHead = text(this, bo.x + 22, bo.y + 18, '', 24, CSS.cream, { head: true });
      this.boardInfo = text(this, bo.x + 22, bo.y + 58, '', 15, CSS.cream, { bold: false, wrap: bo.w - 44, lineSpacing: 4 });
      this.goalInfo = text(this, bo.x + 22, bo.y + 150, '', 15, CSS.gold, { bold: false, wrap: bo.w - 44, lineSpacing: 4 });
      const h = L.help;
      panel(g, h.x, h.y, h.w, h.h, PAL.line);
      this.helpText = text(this, h.x + 20, h.y + 18, '', 15, CSS.dim, { bold: false, wrap: h.w - 40, lineSpacing: 7 });
      Pad.bind(this, (pad) => {
        const keys = TOUCH ? t('title.controlsTouch') : t('title.controls');
        this.helpText.setText((pad ? t('pad.controls', Pad.labels) : keys).replaceAll(' · ', '\n'));
        this.helpText.setScale(1);
        fitWidth(this.helpText, h.w - 40);
        if (this.helpText.height * this.helpText.scaleY > h.h - 30) this.helpText.setScale((h.h - 30) / this.helpText.height);
      });
    }
  }

  buildButtons() {
    const y = PORTRAIT ? 38 : SH - 60;
    iconButton(this, SW - 38, y, 52, ICONS.pause, () => this.togglePause());
    this.muteButton = iconButton(this, SW - 102, y, 52, Sfx.muted ? ICONS.mute : ICONS.sound, () => this.toggleMute());
  }

  // ------------------------------------------------------------------ Values

  onHud(d) {
    this.info = d;
    const key = d.def.board;
    const th = THEMES[key];
    this.levelText.setText(t('hud.level', { n: d.level, max: MAX_LEVEL }));
    this.boardText.setText(t(`board.${key}`)).setColor(hexCss(th.hue));
    fitWidth(this.boardText, L.level.w - 30);
    const goal = d.def.goal;
    this.goalText.setText(t(`goal.${goal.type}`, { n: goal.n }));
    this.goalCount.setText(`${String(goal.n).replace(/\d/g, '8')}/${goal.n}`);
    const room = this.goalCount.width + 14;
    if (PORTRAIT) fitWidth(this.goalText, L.goal.w - 28 - room);
    else {
      fitWidth(this.goalText, L.level.w - 44);
      this.bar.w = L.level.w - 44 - room;
    }
    this.ballsLabel.setText(t(key === 'cosmos' ? 'hud.planets' : 'hud.balls'));
    if (this.boardHead) {
      this.boardHead.setText(t(`board.${key}`)).setColor(hexCss(th.hue));
      fitWidth(this.boardHead, L.board.w - 44);
      this.boardInfo.setText(t(`boardText.${key}`));
      this.goalInfo.setText(t(`goalText.${goal.type}`, { n: goal.n })).setY(this.boardInfo.y + this.boardInfo.height + 14);
    }
    // the accent stripes of the panels in the colour of the board
    this.accent.clear();
    for (const p of Object.values(L)) this.accent.fillStyle(th.hue, 0.9).fillRect(p.x + 18, p.y, p.w - 36, 2);
    this.scoreTarget = d.score;
    if (d.intro) this.scoreShown = d.score;
    this.setGoal(d.progress);
    this.setMult(d.mult);
    this.setBalls({ balls: d.balls, inPlay: d.inPlay });
    if (d.intro) this.introCard(d);
  }

  setGoal(progress) {
    if (!this.info) return;
    const n = this.info.def.goal.n;
    const k = Math.min(1, progress / n);
    const b = this.bar;
    const g = this.barG.clear();
    fillRoundRect(g.fillStyle(PAL.ink, 0.8), b.x, b.y, b.w, b.h, b.h / 2);
    if (k > 0) fillRoundRect(g.fillStyle(k >= 1 ? 0x7dffb2 : PAL.gold, 1), b.x, b.y, Math.max(b.h, b.w * k), b.h, b.h / 2);
    strokeRoundRect(g.lineStyle(1, 0xffffff, 0.2), b.x, b.y, b.w, b.h, b.h / 2);
    this.goalCount.setText(`${Math.floor(Math.min(progress, n))}/${n}`);
    setStatus({ progress, goal: n });
  }

  setMult(m) {
    this.multText.setText(`×${m}`).setColor(MULT_CSS[m] ?? CSS.cream);
    if (m > this.multShown) {
      const k = this.multText.scale;
      this.tweens.add({ targets: this.multText, scale: { from: k * 1.6, to: k }, duration: 350, ease: 'Back.easeOut' });
    }
    this.multShown = m;
    this.drawBalls();
    if (PORTRAIT) return;
    // pips for the steps of the multiplier
    const b = L.balls;
    const g = this.ballsG;
    for (let i = 1; i <= MAX_MULT; i++) {
      const x = b.x + 22 + (i - 1) * 34;
      const on = i <= m;
      fillRoundRect(g.fillStyle(on ? PAL.gold : PAL.ink, on ? 1 : 0.6), x, b.y + 100, 26, 22, 6);
      strokeRoundRect(g.lineStyle(1.5, PAL.gold, on ? 1 : 0.3), x, b.y + 100, 26, 22, 6);
    }
  }

  setBalls(patch) {
    Object.assign(this.ballsState, patch);
    this.setMult(this.multShown);
  }

  // balls still to play – on the space board the planets in play beside them
  drawBalls() {
    const b = L.balls;
    const { balls, inPlay } = this.ballsState;
    const g = this.ballsG.clear();
    for (const o of this.ballIcons) o.destroy();
    this.ballIcons = [];
    const space = this.info?.def.board === 'cosmos';
    const y = b.y + (PORTRAIT ? 34 : 46);
    const x0 = b.x + (PORTRAIT ? 22 : 34);
    const step = PORTRAIT ? 24 : 32;
    for (let i = 0; i < balls; i++) {
      const icon = this.add.image(x0 + i * step, y, 'ball').setScale((PORTRAIT ? 0.75 : 0.95) / HI);
      if (i === 0 && !space) icon.setAlpha(1);
      else icon.setAlpha(0.8);
      this.ballIcons.push(icon);
    }
    if (space && inPlay > 0) {
      const xs = x0 + balls * step + 18;
      g.fillStyle(0x8d93c4, 0.4).fillRect(xs - 10, y - 12, 2, 24);
      for (let i = 0; i < inPlay; i++) {
        this.ballIcons.push(this.add.image(xs + 6 + i * (step - 6), y, `planet_${i % 6}`).setScale((PORTRAIT ? 0.6 : 0.75) / HI));
      }
    }
  }

  setSave(on) {
    this.tweens.killTweensOf(this.saveText);
    if (on) this.tweens.add({ targets: this.saveText, alpha: { from: 1, to: 0.35 }, duration: 450, yoyo: true, repeat: -1 });
    else this.saveText.setAlpha(0);
  }

  setHint(kind) {
    const tw = this.tweens.getTweensOf(this.hintText)[0];
    if (!kind) {
      tw?.pause();
      this.hintText.setAlpha(0);
      return;
    }
    const key = kind === 'pad' ? 'msg.launchPad' : kind === 'touch' ? 'msg.launchTouch' : 'msg.launch';
    this.hintText.setText(t(key, Pad.labels));
    fitWidth(this.hintText, V.w + 40);
    tw?.resume();
  }

  // Message in the middle above the playfield; y: share of the field height
  message({ text: str, color = CSS.cream, size = 32, y = 0.3, hold = 800 }) {
    const m = text(this, V.x + V.w / 2, V.y + V.h * y, str, size, color, { ox: 0.5, oy: 0.5, head: true, strokeThickness: 7 });
    fitWidth(m, Math.max(V.w + 120, 420));
    const k = m.scale;
    m.setScale(k * 0.4).setAlpha(0).setDepth(10);
    this.tweens.add({ targets: m, scale: k, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: m, alpha: 0, y: m.y - 30, delay: 220 + hold, duration: 380, onComplete: () => m.destroy() });
  }

  // Title card at the start of a level: number, board, goal and what it is about. With d.wait it stays until it
  // is confirmed with OK (button, Enter/space, controller); only then does the level begin.
  introCard(d) {
    const key = d.def.board;
    const th = THEMES[key];
    const goal = d.def.goal;
    const w = Math.min(580, SW - 40);
    const c = this.add.container(0, 0).setDepth(20);
    const g = this.add.graphics();
    c.add(g);
    // build from the top first (y = 0), at the end push it up by half the height
    let y = 22;
    const add = (str, size, color, opts = {}) => {
      const o = text(this, 0, y, str, size, color, { ox: 0.5, ...opts });
      fitWidth(o, w - 40);
      c.add(o);
      y += o.height * o.scaleY + 8;
      return o;
    };
    add(t('intro.level', { n: d.level }), 44, CSS.cream, { head: true, strokeThickness: 6 });
    add(t(`board.${key}`), 19, hexCss(th.hue), { head: true });
    if (PORTRAIT) add(t(`boardText.${key}`), 15, CSS.dim, { bold: false, wrap: w - 60, align: 'center' });
    y += 4;
    add(t(`goal.${goal.type}`, { n: goal.n }), 26, CSS.gold, { head: true });
    add(t(`goalText.${goal.type}`, { n: goal.n }), 16, CSS.cream, { bold: false, wrap: w - 60, align: 'center' });
    let h = y + 14;
    if (d.wait) h = Math.max(h, this.cardButton(c, y + 10, th.hue) + 18);
    fillRoundRect(g.fillStyle(PAL.ink, 0.9), -w / 2, 0, w, h, 18);
    strokeRoundRect(g.lineStyle(2, th.hue, 0.9), -w / 2, 0, w, h, 18);
    g.fillStyle(th.hue, 1).fillRect(-w / 2 + 30, 0, w - 60, 3);
    for (const o of c.list) o.y -= h / 2;
    const cx = V.x + V.w / 2;
    const cy = Math.max(V.y + V.h * 0.36, V.y + h / 2 + 8);
    c.setPosition(cx, cy).setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    const close = (delay = 0) => this.tweens.add({ targets: c, alpha: 0, y: cy - 20, delay, duration: 350, onComplete: () => c.destroy() });
    if (!d.wait) return close(2200);
    this.card = { close, from: this.time.now + CARD_GRACE };
    setStatus({ card: true });
  }

  // OK button of the title card, its top at y; below it the hint about the key or controller. Returns the bottom end.
  cardButton(c, y, hue) {
    const bw = 200;
    const bh = 52;
    const by = y + bh / 2;
    const g = this.add.graphics();
    const label = text(this, 0, by, t('intro.ok'), 24, CSS.cream, { ox: 0.5, oy: 0.5, head: true });
    const paint = (hover) => {
      g.clear();
      fillRoundRect(g.fillStyle(hover ? PAL.panel : PAL.deep, 1), -bw / 2, y, bw, bh, 12);
      strokeRoundRect(g.lineStyle(2, hover ? PAL.gold : hue, 0.95), -bw / 2, y, bw, bh, 12);
      label.setColor(hover ? CSS.gold : CSS.cream);
    };
    paint(false);
    const zone = this.add
      .zone(0, by, bw + 24, bh + 20)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => paint(true))
      .on('pointerout', () => paint(false))
      .on('pointerdown', (pointer, lx, ly, ev) => {
        ev?.stopPropagation?.();
        this.confirmCard();
      });
    const hint = text(this, 0, y + bh + 8, '', 13, CSS.dim, { ox: 0.5, bold: false });
    Pad.bind(this, (pad) => {
      if (!hint.scene) return; // card already gone
      hint.setText(pad ? t('intro.hintPad', Pad.labels) : TOUCH ? '' : t('intro.hint'));
    });
    c.add([g, label, zone, hint]);
    return y + bh + 8 + 18;
  }

  // OK on the title card: it disappears, the level begins
  confirmCard() {
    const card = this.card;
    if (!card || this.paused || this.time.now < card.from) return;
    this.card = null;
    Sfx.menu();
    card.close();
    setStatus({ card: false });
    bus.emit('intro-ok');
  }

  // ------------------------------------------------------------------ Pause and sound

  toggleMute() {
    const m = Sfx.toggleMute();
    this.muteButton?.setIcon(m ? ICONS.mute : ICONS.sound);
    this.message({ text: t(m ? 'sound.off' : 'sound.on'), size: 20, y: 0.12, hold: 500, color: CSS.dim });
  }

  togglePause() {
    if (this.paused) this.closePause();
    else this.openPause();
  }

  openPause() {
    if (this.paused || !this.scene.isActive('Game')) return;
    this.paused = true;
    this.scene.pause('Game');
    setStatus({ paused: true });
    const items = ['resume', 'restart', 'quit'];
    const c = this.add.container(0, 0).setDepth(50);
    const dim = this.add.rectangle(SW / 2, SH / 2, SW, SH, PAL.ink, 0.66).setInteractive();
    c.add(dim);
    const w = 440;
    const h = 330;
    const g = this.add.graphics();
    panel(g, SW / 2 - w / 2, SH / 2 - h / 2, w, h, PAL.cyan, 0.95);
    c.add(g);
    c.add(text(this, SW / 2, SH / 2 - h / 2 + 26, t('pause.title'), 36, CSS.cream, { ox: 0.5, head: true }));
    const sel = this.add.graphics();
    c.add(sel);
    const labels = items.map((key, i) => {
      const y = SH / 2 - 50 + i * 64;
      const o = text(this, SW / 2, y, t(`pause.${key}`), 24, CSS.cream, { ox: 0.5, oy: 0.5, head: true });
      const zone = this.add.zone(SW / 2, y, w - 60, 56).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => {
        this.menu.index = i;
        this.menuConfirm();
      });
      zone.on('pointerover', () => this.menuSelect(i));
      c.add([o, zone]);
      return o;
    });
    const hint = text(this, SW / 2, SH / 2 + h / 2 - 34, '', 14, CSS.dim, { ox: 0.5, bold: false });
    c.add(hint);
    Pad.bind(this, (pad) => {
      if (!hint.scene) return;
      hint.setText(pad ? t('pause.hintPad', Pad.labels) : t(TOUCH ? 'pause.hintTouch' : 'pause.hint'));
      fitWidth(hint, w - 30);
    });
    this.menu = { c, items, labels, sel, index: 0, armed: false };
    this.menuSelect(0);
    this.menuKeys = (ev) => {
      if (ev.key === 'ArrowUp' || ev.key === 'w' || ev.key === 'W') this.menuSelect(this.menu.index - 1);
      else if (ev.key === 'ArrowDown' || ev.key === 's' || ev.key === 'S') this.menuSelect(this.menu.index + 1);
      else if (ev.key === 'Enter' || ev.key === ' ') this.menuConfirm();
    };
    this.input.keyboard.on('keydown', this.menuKeys);
  }

  menuSelect(i) {
    const m = this.menu;
    const n = m.items.length;
    const next = (i + n) % n;
    if (next !== m.index) Sfx.menu();
    m.index = next;
    m.armed = false;
    m.labels.forEach((o, k) => {
      o.setText(t(`pause.${m.items[k]}`)).setColor(k === m.index ? CSS.gold : CSS.cream);
      fitWidth(o, 400);
    });
    const y = m.labels[m.index].y;
    m.sel.clear();
    fillRoundRect(m.sel.fillStyle(PAL.panel, 1), SW / 2 - 190, y - 26, 380, 52, 12);
    strokeRoundRect(m.sel.lineStyle(2, PAL.gold, 0.9), SW / 2 - 190, y - 26, 380, 52, 12);
  }

  menuConfirm() {
    const m = this.menu;
    const item = m.items[m.index];
    Sfx.menu();
    if (item === 'resume') this.closePause();
    else if (item === 'restart') {
      if (!m.armed) {
        m.armed = true;
        m.labels[m.index].setText(t('pause.confirm')).setColor(CSS.danger);
        fitWidth(m.labels[m.index], 400);
        return;
      }
      this.closePause(false);
      bus.emit('restart');
    } else {
      this.closePause(false);
      bus.emit('quit');
    }
  }

  closePause(resume = true) {
    if (!this.paused) return;
    this.paused = false;
    this.input.keyboard.off('keydown', this.menuKeys);
    this.menu.c.destroy();
    this.menu = null;
    setStatus({ paused: false });
    if (resume) this.scene.resume('Game');
  }

  update(time, delta) {
    // the score counts up
    if (this.scoreShown !== this.scoreTarget) {
      const diff = this.scoreTarget - this.scoreShown;
      this.scoreShown += Math.sign(diff) * Math.max(1, Math.ceil(Math.abs(diff) * Math.min(1, (delta / 1000) * 10)));
      if (Math.sign(this.scoreTarget - this.scoreShown) !== Math.sign(diff)) this.scoreShown = this.scoreTarget;
      this.scoreText.setText(String(this.scoreShown));
    }
    if (Pad.pressed('select')) this.toggleMute();
    if (this.paused) {
      if (Pad.nav('up')) this.menuSelect(this.menu.index - 1);
      else if (Pad.nav('down')) this.menuSelect(this.menu.index + 1);
      else if (Pad.pressed('confirm')) this.menuConfirm();
      else if (Pad.pressed('back') || Pad.pressed('start')) this.closePause();
    } else if (Pad.pressed('start')) this.openPause();
    else if (Pad.pressed('confirm')) this.confirmCard();
  }
}
