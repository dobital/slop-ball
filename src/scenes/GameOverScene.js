// Result and name entry for the leaderboard (from Starbugs). Online the result is sent to the server (which
// checks it); locally the browser also keeps its own list – without a server only that one. Players logged in
// to the portal go in under their name; everyone else enters one: by keyboard,
// with a controller as on an arcade machine, on touch devices in an input field.
import { CSS, PAL, FLAGS, TOUCH, PORTRAIT, SCREEN } from '../config.js';
import { createNameInput } from '../nameinput.js';
import { text, fitWidth, panel } from '../ui.js';
import { loadScores, saveScores, loadDayScores, saveDayScores, qualifies, insertScore } from '../logic/highscores.js';
import { setStatus, milestone } from '../selftest.js';
import { t, formatDate, reachedLevel } from '../i18n/index.js';
import { Online } from '../net/online.js';
import { Sfx } from '../audio/Sfx.js';
import { Pad } from '../pad.js';
import { newPick, pickStep, pickAtEnd, pickedName } from '../logic/namepick.js';

const MAX_NAME = 10;
const SW = SCREEN.w;
const SH = SCREEN.h;
const OY = PORTRAIT ? 120 : 0;
// Controller: input only after this time (ms) – whoever is still pressing
// at the end shouldn't enter a name or jump to the title right away
const PAD_GRACE = 900;
const TABLE_W = 520;
const NAME_CHAR = /^[a-zA-Z0-9äöüÄÖÜßàâæçéèêëîïôœùûÿÀÂÆÇÉÈÊËÎÏÔŒÙÛŸ ]$/;

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(data) {
    // Phaser reuses the scene at the next game over: forget the state of the last entry
    this.committed = false;
    this.pick = null;
    this.backFrom = 0;
    this.middle = [];
    const state = this.registry.get('state');
    this.score = state?.score ?? 0;
    this.level = state?.level ?? 1;
    this.victory = !!data?.victory;
    this.cameras.main.fadeIn(500, 5, 6, 15);
    this.input.keyboard.resetKeys();
    milestone(this.victory ? 'victory' : 'gameoverScreen');
    setStatus({ scene: 'GameOver', victory: this.victory, score: this.score });
    Sfx.playMusic(this.victory ? 'title' : 'over');
    if (this.victory) this.celebrate();

    const head = text(this, SW / 2, 80 + OY, t(this.victory ? 'go.victory' : 'go.over'), 76, this.victory ? CSS.gold : CSS.danger, {
      ox: 0.5,
      head: true,
      strokeThickness: 10,
    });
    fitWidth(head, SW - 40);
    const sub = text(this, SW / 2, 182 + OY, t(this.victory ? 'go.victoryText' : 'go.lostText', { n: this.level }), 21, CSS.cream, {
      ox: 0.5,
      bold: false,
      align: 'center',
      wrap: SW - 80,
    });
    const points = text(this, SW / 2, sub.y + sub.height + 16, t('go.points', { n: this.score }), 40, CSS.cream, { ox: 0.5, head: true });
    this.by = Math.max(320 + OY, points.y + points.height + 36);

    this.partial = this.victory ? null : (state?.run?.current ?? null); // unfinished level
    // Start at a later level: its own list online, it doesn't go into the local lists
    this.later = (state?.startLevel ?? 1) > 1;
    this.scores = loadScores();
    this.day = loadDayScores();
    // Online, the online list decides the rank – then everyone may enter; otherwise only whoever makes it
    // into one of the local lists. (failed is null as long as the server isn't considered unreachable.)
    const online = Online.failed === null;
    const local = !this.later && (qualifies(this.scores, this.score) || qualifies(this.day, this.score));
    // Logged in to the portal: the result goes in under the player's name, nobody needs to type it
    const player = Online.player ?? this.registry.get('member')?.name ?? null;
    if (this.score > 0 && (online || local)) {
      if (player) this.commit(player);
      else this.askName();
    } else this.showTables(this.scores, this.day);
  }

  // Victory: sparks in all colours rain down
  celebrate() {
    for (let k = 0; k < 6; k++) {
      this.add.particles(0, -40, `spark_${k}`, {
        x: { min: 0, max: SW },
        speedY: { min: 80, max: 220 },
        speedX: { min: -30, max: 30 },
        scale: { start: 0.9, end: 0.2 },
        alpha: { start: 1, end: 0 },
        lifespan: 5000,
        frequency: 260,
        blendMode: 'ADD',
      }).setDepth(-1);
    }
  }

  askName() {
    this.name = '';
    const by = this.by;
    const pad = Pad.usingPad && !FLAGS.selftest;
    const hint = text(this, SW / 2, by + 40, pad ? t('pad.enterName', Pad.labels) : t(TOUCH ? 'go.enterNameTouch' : 'go.enterName'), 18, CSS.dim, { ox: 0.5, bold: false });
    fitWidth(hint, SW - 40);
    this.middle = [text(this, SW / 2, by, t('go.newEntry'), 26, CSS.cyan, { ox: 0.5, head: true }), hint];
    if (pad) return this.askNamePad();
    if (TOUCH && !FLAGS.selftest) return this.askNameTouch();
    this.nameText = text(this, SW / 2, by + 90, '_', 44, CSS.gold, { ox: 0.5, head: true });
    this.middle.push(this.nameText);
    this.tweens.add({ targets: this.nameText, alpha: 0.6, duration: 500, yoyo: true, repeat: -1 });

    // Phaser reports keys from the same frame again – handle each only once
    const seen = new WeakSet();
    const onKey = (ev) => {
      if (seen.has(ev) || this.committed) return;
      seen.add(ev);
      if (ev.key === 'Enter') {
        this.input.keyboard.off('keydown', onKey);
        this.commit(this.name || 'PLAYER');
      } else if (ev.key === 'Backspace') {
        this.name = this.name.slice(0, -1);
      } else if (NAME_CHAR.test(ev.key) && this.name.length < MAX_NAME) {
        this.name += ev.key.toUpperCase();
      }
      this.nameText?.setText(`${this.name}_`);
    };
    this.input.keyboard.on('keydown', onKey);
    if (FLAGS.selftest) {
      this.time.delayedCall(600, () => {
        this.input.keyboard.off('keydown', onKey);
        this.commit('BOT');
      });
    }
  }

  // Touch: input field (opens the phone keyboard) with an OK button, both as HTML (nameinput.js)
  askNameTouch() {
    const clean = (v) => [...v.toUpperCase()].filter((ch) => NAME_CHAR.test(ch)).join('').slice(0, MAX_NAME);
    const submit = () => {
      if (this.committed) return;
      input.destroy();
      this.commit(this.name || 'PLAYER');
    };
    const by = this.by;
    const input = createNameInput(this, {
      x: SW / 2,
      y: by + 100,
      width: Math.min(SW - 80, 520),
      size: 40,
      placeholder: t('go.namePlaceholder'),
      maxLength: MAX_NAME,
      filter: clean,
      onChange: (v) => (this.name = v),
      onSubmit: submit,
      button: { label: t('go.ok'), y: by + 180, width: 180, height: 60, size: 28 },
    });
  }

  // Controller: name as on an arcade machine (logic/namepick.js); it continues in update()
  askNamePad() {
    this.pick = newPick();
    this.padFrom = this.time.now + PAD_GRACE;
    const y = this.by + 124;
    const step = Math.min(52, (SW - 80) / MAX_NAME);
    const x0 = SW / 2 - ((MAX_NAME - 1) * step) / 2;
    this.slots = Array.from({ length: MAX_NAME }, (_, i) => text(this, x0 + i * step, y, '', 40, CSS.cream, { ox: 0.5, oy: 0.5, head: true }));
    this.arrowUp = text(this, 0, y - 44, '▲', 22, CSS.gold, { ox: 0.5, oy: 0.5, bold: false });
    this.arrowDown = text(this, 0, y + 44, '▼', 22, CSS.gold, { ox: 0.5, oy: 0.5, bold: false });
    this.middle.push(...this.slots, this.arrowUp, this.arrowDown);
    this.drawPick();
  }

  // empty fields as a dot, spaces as an underscore
  drawPick() {
    const { letters, pos } = this.pick;
    this.slots.forEach((slot, i) => {
      const ch = letters[i];
      slot.setText(ch === undefined ? '·' : ch === ' ' ? '_' : ch);
      slot.setColor(i === pos ? CSS.gold : ch === undefined ? CSS.dim : CSS.cream);
    });
    const x = this.slots[pos].x;
    this.arrowUp.setX(x);
    this.arrowDown.setX(x);
  }

  async commit(name) {
    this.committed = true;
    for (const o of this.middle ?? []) o.destroy();
    const entry = { level: this.level, victory: this.victory };
    if (!this.later && qualifies(this.scores, this.score)) {
      this.scores = insertScore(this.scores, name, this.score, entry);
      saveScores(this.scores);
    }
    if (!this.later && qualifies(this.day, this.score)) {
      this.day = insertScore(this.day, name, this.score, entry);
      saveDayScores(this.day);
    }
    const mine = { name, score: this.score };
    if (Online.failed !== null) return this.showTables(this.scores, this.day, { mine });

    const sending = text(this, SW / 2, this.by + 80, t('go.sending'), 22, CSS.dim, { ox: 0.5, bold: false });
    const r = await Online.submit(name, this.partial);
    if (!this.sys.isActive()) return;
    sending.destroy();
    setStatus({ online: r.ok ? { rank: r.rank, score: r.score } : { error: r.error, reasons: r.reasons } });
    if (r.ok) this.showTables(r.scores.slice(0, 5), r.day ?? this.day, { mine, online: true, later: !!r.continued, note: r.rank > 5 ? t('go.rank', { n: r.rank }) : null });
    else this.showTables(this.scores, this.day, { mine, note: t(r.error === 'offline' ? 'go.offline' : 'go.rejected') });
  }

  // One table: name, date, level reached, score; the player's own entry (mine) is highlighted
  table(cx, y, title, list, mine, online, accent) {
    panel(this.add.graphics(), cx - TABLE_W / 2 - 20, y - 14, TABLE_W + 40, 268, accent, 0.65);
    text(this, cx, y, title, 24, accent === PAL.gold ? CSS.gold : CSS.cyan, { ox: 0.5, head: true });
    if (online) text(this, cx, y + 30, `● ${t('title.online')}`, 13, CSS.lime, { ox: 0.5, bold: false });
    if (!list.length) text(this, cx, y + 80, t('title.dayEmpty'), 18, CSS.dim, { ox: 0.5, bold: false });
    list.forEach((e, i) => {
      const hl = mine && e.name === mine.name && e.score === mine.score;
      const c = hl ? CSS.gold : CSS.cream;
      const row = y + 52 + i * 40;
      text(this, cx - TABLE_W / 2, row, `${i + 1}.  ${e.name}`, 22, c);
      text(this, cx + 40, row + 4, e.date ? formatDate(e.date) : '', 15, hl ? CSS.gold : CSS.dim, { ox: 0.5, bold: false });
      text(this, cx + 140, row + 4, reachedLevel(e), 15, hl ? CSS.gold : CSS.dim, { ox: 0.5, bold: false });
      text(this, cx + TABLE_W / 2, row, String(e.score), 22, c, { ox: 1 });
    });
  }

  // Both leaderboards: side by side in landscape, below each other in portrait; note = hint below
  // later: game from a later level – the top or left list is then its own online list
  showTables(list, day, { mine = null, note = null, online = false, later = false } = {}) {
    const by = this.by + 10;
    const narrow = PORTRAIT || SW < 1240;
    const [x0, x1, y1] = narrow ? [SW / 2, SW / 2, by + 290] : [SW / 2 - 305, SW / 2 + 305, by];
    this.table(x0, by, t(later ? 'go.laterList' : 'title.scores'), list, mine, online, PAL.cyan);
    this.table(x1, y1, t('title.day'), day, mine, online, PAL.gold);
    if (note) text(this, SW / 2, y1 + 270, note, 17, online ? CSS.gold : CSS.dim, { ox: 0.5, bold: false, align: 'center', wrap: SW - 60 });
    const prompt = text(this, SW / 2, PORTRAIT ? SH - 100 : SH - 52, '', 24, CSS.cream, { ox: 0.5, head: true });
    Pad.bind(this, (pad) => {
      prompt.setText(pad ? t('pad.back', Pad.labels) : t(TOUCH ? 'go.backTouch' : 'go.back'));
      fitWidth(prompt, SW - 40);
    });
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
    this.backFrom = this.time.now + PAD_GRACE;
    this.time.delayedCall(400, () => {
      this.input.keyboard.once('keydown-SPACE', () => this.scene.start('Title'));
      this.input.once('pointerdown', () => this.scene.start('Title'));
    });
    setStatus({ done: true });
  }

  update(time) {
    if (this.pick && !this.committed && time > this.padFrom) {
      let changed = false;
      for (const d of ['up', 'down', 'left', 'right']) {
        if (Pad.nav(d)) {
          this.pick = pickStep(this.pick, d, MAX_NAME);
          changed = true;
        }
      }
      if (Pad.pressed('back')) {
        this.pick = pickStep(this.pick, 'delete', MAX_NAME);
        changed = true;
      }
      let done = Pad.pressed('start');
      if (Pad.pressed('confirm')) {
        if (pickAtEnd(this.pick, MAX_NAME)) done = true;
        else {
          this.pick = pickStep(this.pick, 'right', MAX_NAME);
          changed = true;
        }
      }
      if (changed) this.drawPick();
      if (done) this.commit(pickedName(this.pick) || 'PLAYER');
    }
    if (this.backFrom && time > this.backFrom && Pad.pressed('button')) {
      this.backFrom = 0;
      this.scene.start('Title');
    }
  }
}
