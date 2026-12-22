// Title screen: wordmark, the three tables, instructions and leaderboards (all time and the last 24 hours –
// first local, then online if the server can be reached; from Starbugs). Players logged in to the portal
// choose the start level here among all levels they have already completed.
import { CSS, FLAGS, PAL, TOUCH, PORTRAIT, SCREEN, THEMES } from '../config.js';
import { text, fitWidth, panel, iconButton, ICONS } from '../ui.js';
import { HI } from '../gfx/textures.js';
import { loadScores, loadDayScores } from '../logic/highscores.js';
import { newGameState } from '../logic/state.js';
import { BOARDS, LEVELS } from '../logic/levels.js';
import { Sfx } from '../audio/Sfx.js';
import { t, list, formatDate, reachedLevel } from '../i18n/index.js';
import { Online } from '../net/online.js';
import { Pad } from '../pad.js';
import { setStatus } from '../selftest.js';

const SW = SCREEN.w;
const SH = SCREEN.h;
const L = PORTRAIT
  ? {
      logo: [SW / 2, 150, 0.6],
      tagline: 262,
      boards: { y: 330, step: 220 },
      prompt: 440,
      // with level choice: start prompt and level choice
      choice: [424, 468],
      howto: { x: 30, y: 500, w: SW - 60, h: 300, cols: 1, row: 46 },
      lists: [
        { x: 30, y: 830, w: 320 },
        { x: 370, y: 830, w: 320 },
      ],
    }
  : {
      logo: [SW / 2, 100, 0.56],
      tagline: 196,
      boards: { y: 272, step: 150 },
      prompt: 372,
      choice: [360, 410],
      howto: { x: 30, y: 500, w: SW - 60, h: 206, cols: 2, row: 50 },
      lists: [
        { x: 30, y: 232, w: 320 },
        { x: SW - 350, y: 232, w: 320 },
      ],
    };

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    setStatus({ scene: 'Title' });
    this.starting = false;
    this.input.keyboard.resetKeys();
    const [lx, ly, ls] = L.logo;
    const logo = this.add.image(lx, ly, 'logo').setScale(ls);
    this.tweens.add({ targets: logo, scale: ls * 1.02, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    fitWidth(text(this, SW / 2, L.tagline, t('title.tagline'), 22, CSS.dim, { ox: 0.5, bold: false }), SW - 40);

    // The three tables: a bug nest, a crystal and a planet above the black hole, with their names
    const icons = [
      ['glow_lime', 'nest', 0.9],
      ['glow_cyan', 'gem_2', 0.62],
      ['glow_orange', 'planet_2', 1.6],
    ];
    this.icons = BOARDS.map((key, i) => {
      const x = SW / 2 + (i - 1) * L.boards.step;
      const [g, tex, k] = icons[i];
      const glow = this.add.image(x, L.boards.y, g).setBlendMode('ADD').setAlpha(0.55).setScale(1.2);
      const s = this.add.image(x, L.boards.y, tex).setScale(k / HI);
      const label = text(this, x, L.boards.y + 44, t(`board.${key}`), 14, `#${THEMES[key].hue.toString(16).padStart(6, '0')}`, { ox: 0.5, head: true });
      fitWidth(label, L.boards.step - 12);
      return { s, glow, seed: i * 1.3 };
    });

    const prompt = text(this, SW / 2, L.prompt, '', 28, CSS.cream, { ox: 0.5, oy: 0.5, head: true, strokeThickness: 6 });
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
    const h = L.howto;
    const controls = text(this, SW / 2, h.y + h.h - 22, '', 16, CSS.cyan, { ox: 0.5, oy: 1, bold: false, align: 'center' });
    this.hints = () => {
      const pad = Pad.usingPad;
      prompt.setText(this.waiting ? t('title.tapForSound') : pad ? t('pad.start', Pad.labels) : t(TOUCH ? 'title.startTouch' : 'title.start'));
      fitWidth(prompt, PORTRAIT ? SW - 40 : SW - 2 * (L.lists[0].x + L.lists[0].w) - 30);
      controls.setText(pad ? t('pad.controls', Pad.labels) : t(TOUCH ? 'title.controlsTouch' : 'title.controls'));
      fitWidth(controls, h.w - 40);
    };
    this.waiting = Sfx.waiting;
    Pad.bind(this, this.hints);

    // Instructions, the controls below them
    panel(this.add.graphics(), h.x, h.y, h.w, h.h, PAL.cyan, 0.6).setDepth(-1);
    list('title.howto').forEach((line, i) => {
      const cx = h.x + 26 + (i % h.cols) * (h.w / h.cols);
      const cy = h.y + 22 + Math.floor(i / h.cols) * h.row;
      text(this, cx, cy, `◆  ${line}`, 17, CSS.cream, { bold: false, wrap: h.w / h.cols - 50 });
    });

    // Sound
    const muteText = text(this, SW / 2, 16, '', 16, CSS.dim, { ox: 0.5 });
    const toggleMute = () => {
      const m = Sfx.toggleMute();
      muteText.setText(t(m ? 'sound.off' : 'sound.on'));
      this.muteButton?.setIcon(m ? ICONS.mute : ICONS.sound);
      this.time.delayedCall(1200, () => muteText.setText(''));
      if (!m) Sfx.playMusic('title');
    };
    if (TOUCH) this.muteButton = iconButton(this, SW - 46, 46, 52, Sfx.muted ? ICONS.mute : ICONS.sound, toggleMute);
    Sfx.playMusic('title');

    // Leaderboards
    this.scoreTexts = [];
    ['title.scores', 'title.day'].forEach((key, i) => {
      const g = L.lists[i];
      panel(this.add.graphics(), g.x, g.y, g.w, 250, i ? PAL.gold : PAL.cyan, 0.6);
      fitWidth(text(this, g.x + g.w / 2, g.y + 16, t(key), 19, i ? CSS.gold : CSS.cyan, { ox: 0.5, head: true }), g.w - 30);
    });
    this.showScores(loadScores(), loadDayScores(), false);
    Online.top().then((r) => {
      if (r && this.scene.isActive()) this.showScores(r.scores.slice(0, 5), r.day ?? loadDayScores(), true);
    });

    // The backdrop changes slowly through the colours of the three tables
    let board = 2;
    this.game.events.emit('theme', BOARDS[board]);
    this.time.addEvent({ delay: 6000, loop: true, callback: () => this.game.events.emit('theme', BOARDS[(board = (board + 1) % BOARDS.length)]) });

    // The key press or click that left the start screen arrives here once more
    const readyAt = this.time.now + 350;
    const start = () => {
      if (this.starting || this.time.now < readyAt) return;
      this.starting = true;
      Online.start(this.chosen);
      Sfx.unlock();
      Sfx.start();
      this.registry.set('state', newGameState(this.chosen > 1 ? this.chosen : FLAGS.level));
      this.cameras.main.fadeOut(400, 5, 6, 15);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Game'));
    };
    this.input.keyboard.on('keydown-SPACE', start);
    this.input.keyboard.on('keydown-ENTER', start);
    this.input.keyboard.on('keydown-M', toggleMute);
    // A tap starts – except on the sound button; Safari after an app change: the first tap only brings the audio back
    this.input.on('pointerdown', (pointer, over) => {
      if (over.length) return;
      if (Sfx.waiting && !this.soundTap) this.soundTap = true;
      else start();
    });
    this.padStart = start;
    this.padMute = toggleMute;
    this.cameras.main.fadeIn(400, 5, 6, 15);
    if (FLAGS.selftest) this.time.delayedCall(1200, start);

    // Level choice: at once with the state from the start, then fresh from the server (more may be unlocked after a game)
    this.chosen = 1;
    this.maxLevel = 1;
    this.choiceUi = null;
    this.prompt = prompt;
    this.setMember(this.registry.get('member'));
    if (this.registry.get('member')) {
      Online.me().then((m) => {
        if (!m || !this.scene.isActive() || this.starting) return;
        this.registry.set('member', m);
        this.setMember(m);
      });
    }
    const step = (d) => this.maxLevel > 1 && this.chooseLevel(this.chosen + d);
    for (const k of ['LEFT', 'A']) this.input.keyboard.on(`keydown-${k}`, () => step(-1));
    for (const k of ['RIGHT', 'D']) this.input.keyboard.on(`keydown-${k}`, () => step(1));
    this.padStep = step;
  }

  // Highest selectable level from the portal; without an account or without a completed level there is no choice
  setMember(member) {
    this.maxLevel = Math.min(member?.unlocked ?? 1, LEVELS.length);
    if (this.maxLevel <= 1) {
      this.choiceUi?.forEach((o) => o.destroy());
      this.choiceUi = null;
      this.chosen = 1;
      this.prompt.setY(L.prompt);
      return;
    }
    if (!this.choiceUi) {
      const y = L.choice[1];
      const label = text(this, SW / 2, y, '', 22, CSS.gold, { ox: 0.5, oy: 0.5, head: true, strokeThickness: 5 });
      const arrow = (ch, d) => {
        const a = text(this, SW / 2, y, ch, 24, CSS.cyan, { ox: 0.5, oy: 0.5, bold: false });
        // generous area for tapping; a tap here doesn't start (see pointerdown)
        const zone = this.add.zone(SW / 2, y, 70, 52).setInteractive({ useHandCursor: true });
        zone.on('pointerdown', () => this.chooseLevel(this.chosen + d));
        return [a, zone];
      };
      this.choiceUi = [label, ...arrow('◀', -1), ...arrow('▶', 1)];
      this.prompt.setY(L.choice[0]);
    }
    this.chooseLevel(this.registry.get('startLevel') ?? this.chosen, true);
  }

  chooseLevel(n, quiet = false) {
    if (!this.choiceUi) return;
    const changed = this.chosen !== n;
    this.chosen = Phaser.Math.Clamp(n, 1, this.maxLevel);
    this.registry.set('startLevel', this.chosen);
    const [label, left, leftZone, right, rightZone] = this.choiceUi;
    const board = LEVELS[this.chosen - 1].board;
    label.setText(`${t('intro.level', { n: this.chosen })} · ${t(`board.${board}`)}`);
    fitWidth(label, PORTRAIT ? SW - 160 : SW - 2 * (L.lists[0].x + L.lists[0].w) - 110);
    const half = label.displayWidth / 2 + 30;
    left.setX(SW / 2 - half).setAlpha(this.chosen > 1 ? 1 : 0.25);
    right.setX(SW / 2 + half).setAlpha(this.chosen < this.maxLevel ? 1 : 0.25);
    leftZone.setX(left.x);
    rightZone.setX(right.x);
    if (changed && !quiet) Sfx.move();
  }

  showScores(scores, day, online) {
    for (const o of this.scoreTexts) o.destroy();
    this.scoreTexts = [];
    [scores, day].forEach((entries, i) => this.showList(L.lists[i], entries, online));
  }

  // Name and score, below in small print date and level reached; online: hint under the heading
  showList(g, entries, online) {
    const add = (o) => (this.scoreTexts.push(o), o);
    if (online) add(text(this, g.x + g.w / 2, g.y + 42, `● ${t('title.online')}`, 12, CSS.lime, { ox: 0.5, bold: false }));
    if (!entries.length) add(text(this, g.x + g.w / 2, g.y + 110, t('title.dayEmpty'), 15, CSS.dim, { ox: 0.5, bold: false }));
    entries.forEach((e, i) => {
      const y = g.y + 62 + i * 37;
      const c = i === 0 ? CSS.gold : CSS.cream;
      const score = add(text(this, g.x + g.w - 18, y, String(e.score), 18, c, { ox: 1 }));
      const name = add(text(this, g.x + 18, y, `${i + 1}. ${e.name}`, 18, c));
      const room = g.w - 36 - score.width - 8;
      if (name.width > room) name.setScale(room / name.width, 1);
      const small = [formatDate(e.date), reachedLevel(e)].filter((s) => s && s !== '–').join(' · ');
      if (small) add(text(this, g.x + 40, y + 20, small, 11, CSS.dim, { bold: false }));
    });
  }

  update(time) {
    if (Sfx.waiting !== this.waiting) {
      this.waiting = Sfx.waiting;
      if (!this.waiting) this.soundTap = false;
      this.hints();
    }
    if (Pad.pressed('select')) this.padMute();
    else if (Pad.pressed('button')) this.padStart();
    else if (Pad.nav('left')) this.padStep(-1);
    else if (Pad.nav('right')) this.padStep(1);
    const t = time / 1000;
    for (const g of this.icons) {
      const y = L.boards.y + Math.sin(t * 1.6 + g.seed) * 7;
      g.s.setY(y).setRotation(Math.sin(t * 0.9 + g.seed) * 0.15);
      g.glow.setY(y).setAlpha(0.45 + 0.2 * Math.sin(t * 2 + g.seed));
    }
  }
}
