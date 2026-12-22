// The game: shows one level of logic/table.js. The camera maps the world of the board (logic/field.js) onto the
// rectangle LAYOUT.view and shows the space around it on the whole screen. Displays, messages and pause lie in
// the HudScene above; values and messages go there via bus.
import { FLAGS, LAYOUT, SCREEN, CSS, GEM_COLORS, GEM_CSS, THEMES } from '../config.js';
import { Table } from '../logic/table.js';
import { FIELD_W, FIELD_H } from '../logic/field.js';
import { levelDef, MAX_LEVEL, roundDone } from '../logic/levels.js';
import { runScore } from '../logic/scoring.js';
import { MAX_BALLS_LEFT, newGameState } from '../logic/state.js';
import { createBot } from '../logic/bot.js';
import { SHOOTER } from '../logic/boards/classic.js';
import { HI, PF, flipperOrigin, wallTexture } from '../gfx/textures.js';
import { Sfx } from '../audio/Sfx.js';
import { Pad } from '../pad.js';
import { Online } from '../net/online.js';
import { bus } from '../bus.js';
import { t } from '../i18n/index.js';
import { setStatus, milestone } from '../selftest.js';

const S = 1 / HI;
const SW = SCREEN.w;
const SH = SCREEN.h;
const MULT_CSS = [CSS.cream, CSS.cream, CSS.lime, CSS.cyan, CSS.pink, CSS.gold];
const PLANET_GLOWS = ['orange', 'cyan', 'gold', 'w', 'violet', 'red'];
// Keys: L/R flipper, P plunger
const KEYS = {
  ArrowLeft: 'L',
  KeyA: 'L',
  ShiftLeft: 'L',
  ControlLeft: 'L',
  ArrowRight: 'R',
  KeyD: 'R',
  ShiftRight: 'R',
  ControlRight: 'R',
  Space: 'P',
  ArrowDown: 'P',
  KeyS: 'P',
  Enter: 'P',
  NumpadEnter: 'P',
};
const HINT_AFTER = 1.4; // seconds a ball waits in the shooter lane before the hint appears

export class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  create() {
    this.state = this.registry.get('state') ?? newGameState(FLAGS.level);
    this.registry.set('state', this.state);
    const v = LAYOUT.view;
    const cam = this.cameras.main;
    cam.setZoom(v.zoom);
    // world point (0, 0) lands on the top left corner of the view; around it the whole screen shows space
    cam.centerOn((SW / 2 - v.x) / v.zoom, (SH / 2 - v.y) / v.zoom);
    cam.fadeIn(350, 5, 6, 15);
    this.time.timeScale = FLAGS.speed;
    this.tweens.timeScale = FLAGS.speed;
    this.input.mouse?.disableContextMenu();
    this.input.keyboard.addCapture('SPACE,UP,DOWN,LEFT,RIGHT,SHIFT,CTRL');

    this.objs = []; // everything of the current level
    this.balls = new Map(); // ball → { s, shadow, trail }
    this.bursts = new Map(); // texture → particle emitter for explosions
    this.holds = { L: new Set(), R: new Set(), P: new Set() };
    this.pointerActs = new Map();
    this.sent = {};
    this.waitClock = 0;
    this.setupInput();
    this.bot = FLAGS.selftest ? createBot() : null;

    this.onHudReady = () => this.publish();
    this.onRestart = () => this.restart();
    this.onQuit = () => this.quit();
    this.onIntroOk = () => this.table?.begin();
    const on = { 'hud-ready': this.onHudReady, restart: this.onRestart, quit: this.onQuit, 'intro-ok': this.onIntroOk };
    for (const [k, fn] of Object.entries(on)) bus.on(k, fn);
    const release = () => this.releaseAll();
    this.game.events.on('blur', release);
    this.events.once('shutdown', () => {
      for (const [k, fn] of Object.entries(on)) bus.off(k, fn);
      this.game.events.off('blur', release);
    });
    // keys released during the pause never arrive here
    this.events.on('resume', () => {
      this.input.keyboard.resetKeys();
      this.releaseAll();
    });

    this.scene.launch('Hud');
    this.startLevel(this.state.level);
  }

  own(obj) {
    this.objs.push(obj);
    return obj;
  }

  img(x, y, key, depth = -5, scale = S) {
    return this.own(this.add.image(x, y, key).setScale(scale).setDepth(depth));
  }

  // ------------------------------------------------------------------ Input

  setupInput() {
    this.input.keyboard.on('keydown', (ev) => {
      const a = KEYS[ev.code];
      if (a && !ev.repeat) this.press(a, `k:${ev.code}`, true);
    });
    this.input.keyboard.on('keyup', (ev) => {
      const a = KEYS[ev.code];
      if (a) this.press(a, `k:${ev.code}`, false);
    });
    // Mouse: left button left flipper, right button right flipper. Touch: left or right half of the screen.
    // While a ball waits in the shooter lane every click or touch draws the plunger.
    const id = (p) => (p.wasTouch ? `t:${p.id}` : `m:${p.button}`);
    this.input.on('pointerdown', (p) => {
      const tb = this.table;
      if (!tb) return;
      let a;
      if (tb.active && tb.waiting) a = 'P';
      else if (p.wasTouch) a = p.x < SW / 2 ? 'L' : 'R';
      else a = p.button === 2 ? 'R' : p.button === 1 ? 'P' : 'L';
      this.pointerActs.set(id(p), a);
      this.press(a, id(p), true);
    });
    const up = (p) => {
      const a = this.pointerActs.get(id(p));
      if (!a) return;
      this.pointerActs.delete(id(p));
      this.press(a, id(p), false);
    };
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);
  }

  press(a, id, down) {
    const set = this.holds[a];
    if (!down) return set.delete(id);
    // the plunger only reacts while a ball is waiting
    if (a === 'P' && !(this.table?.active && this.table.waiting)) return;
    set.add(id);
  }

  releaseAll() {
    for (const set of Object.values(this.holds)) set.clear();
    this.pointerActs.clear();
  }

  applyInput() {
    const tb = this.table;
    const pad = Pad.usingPad;
    tb.flip('L', this.holds.L.size > 0 || (pad && Pad.held('flipL')));
    tb.flip('R', this.holds.R.size > 0 || (pad && Pad.held('flipR')));
    const padPull = pad && Pad.held('plunge') && (tb.pulling || (tb.active && tb.waiting));
    const pull = this.holds.P.size > 0 || padPull;
    if (pull && !tb.pulling) tb.plunge(true);
    else if (!pull && tb.pulling) tb.plunge(false);
  }

  // ------------------------------------------------------------------ Levels

  startLevel(n) {
    this.clearLevel();
    const def = levelDef(n);
    this.state.level = n;
    // the title card waits for OK – except when the bot is playing
    this.table = new Table({
      level: n,
      balls: this.state.balls,
      seed: Math.floor(Math.random() * 2 ** 31),
      invulnerable: FLAGS.selftest && !FLAGS.mortal,
      hold: !FLAGS.selftest,
    });
    this.state.run.current = this.table.stats;
    this.boardKey = def.board;
    this.th = THEMES[def.board];
    this.game.events.emit('theme', def.board);
    Sfx.playMusic(def.board);
    this.buildBoard();
    this.sent = {};
    this.needIntro = true;
    this.publish();
    setStatus({ scene: 'Game', level: n, board: def.board, balls: this.table.ballsLeft });
    milestone(`level${n}`);
  }

  clearLevel() {
    for (const o of this.objs) o.destroy();
    this.objs = [];
    for (const b of this.balls.values()) this.dropBall(b);
    this.balls.clear();
    for (const e of this.bursts.values()) e.destroy();
    this.bursts.clear();
    this.parts = [];
    this.releaseAll();
  }

  score() {
    return runScore(this.state.run);
  }

  // Everything for the displays; the first time in a level with the title card (as soon as the displays are ready)
  publish() {
    const tb = this.table;
    if (!tb) return;
    const intro = this.needIntro && bus.listenerCount('hud') > 0;
    if (intro) this.needIntro = false;
    bus.emit('hud', {
      intro,
      wait: tb.held,
      level: tb.level,
      def: tb.def,
      balls: tb.ballsLeft,
      inPlay: tb.ballsInPlay(),
      mult: tb.mult,
      score: this.score(),
      progress: Math.min(tb.progress, tb.def.goal.n),
    });
  }

  restart() {
    Online.start();
    this.registry.set('state', newGameState(FLAGS.level));
    this.scene.stop('Hud');
    this.scene.restart();
  }

  quit() {
    this.scene.stop('Hud');
    this.scene.start('Title');
  }

  // ------------------------------------------------------------------ Building a board

  buildBoard() {
    const tb = this.table;
    const board = tb.board;
    this.parts = [];
    if (board.kind === 'space') this.buildSpace();
    else this.img(0, 0, `pf_${this.boardKey}`, -10, 1 / PF).setOrigin(0);
    if (board.walls.length) {
      // the fixed walls as pictures: below the balls, and the ramp above them
      const posts = tb.world.circles.filter((c) => !c.look && !c.sensor && !c.id);
      this.img(0, 0, wallTexture(this, `walls_${this.boardKey}`, board.walls, posts, this.th), -9, 1 / PF).setOrigin(0);
      if (board.walls.some((w) => w.look === 'rampPath')) this.img(0, 0, wallTexture(this, `ramp_${this.boardKey}`, board.walls, [], this.th, true), 5, 1 / PF).setOrigin(0);
    }
    this.buildSlings(board.walls);
    for (const c of tb.world.circles) if (c.look) this.buildShape(c);
    for (const s of tb.world.segs) if (s.look) this.buildShape(s);
    this.buildFlippers();
    if (board.kind !== 'space') this.buildPlunger();
    this.fx = this.own(this.add.graphics().setDepth(7).setBlendMode('ADD'));
  }

  // the kicking side of a slingshot lights up when it fires
  buildSlings(walls) {
    this.slings = {};
    for (const w of walls) {
      if (w.look !== 'sling') continue;
      const [a, , c] = w.points;
      const flash = this.own(this.add.graphics().setDepth(-8).setBlendMode('ADD').setAlpha(0));
      flash.lineStyle(9, this.th.hue2, 1).lineBetween(a[0], a[1], c[0], c[1]);
      this.slings[w.id] = flash;
    }
  }

  // A sprite (or several) for a shape of the world; part.update(t) brings it up to date every frame
  buildShape(s) {
    const tb = this.table;
    const board = tb.board;
    const add = (update) => this.parts.push({ s, update });
    switch (s.look) {
      case 'nest': {
        const glow = this.img(s.x, s.y, 'glow_lime', -6, 1.4).setBlendMode('ADD');
        const im = this.img(s.x, s.y, 'nest');
        add(() => {
          glow.setAlpha(0.2 + s.flash * 0.8);
          im.setScale(S * (1 + s.flash * 0.12));
        });
        break;
      }
      case 'lane': {
        const bugs = this.boardKey === 'bugs';
        const color = bugs ? CSS.gold : GEM_CSS[s.lane];
        const glow = this.img(s.x, s.y, bugs ? 'glow_gold' : `glow_${s.lane}`, -7, 0.9).setBlendMode('ADD');
        const label = this.own(
          this.add
            .text(s.x, s.y + 6, bugs ? 'BUG'[s.lane] : '◆', { fontFamily: 'Orbitron, Arial Black, sans-serif', fontSize: bugs ? 26 : 22, fontStyle: '900', color })
            .setOrigin(0.5)
            .setDepth(-6),
        );
        add((time) => {
          const on = board.lit[s.lane];
          glow.setAlpha(on ? 0.75 + 0.2 * Math.sin(time * 6) : 0.08);
          label.setAlpha(on ? 1 : 0.3);
        });
        break;
      }
      case 'maggot': {
        const im = this.img(s.ax - 7, s.ay + 14, 'maggot', -6);
        add(() => {
          const k = s.enabled ? 1 : 0.25;
          im.scaleX += (S * k - im.scaleX) * 0.3;
          im.setAlpha(s.enabled ? 1 : 0.25);
        });
        break;
      }
      case 'hive': {
        const glow = this.img(s.x, s.y, 'glow_gold', -7, 1.2).setBlendMode('ADD');
        this.img(s.x, s.y, 'hive', -6);
        add((time) => glow.setAlpha(s.lit ? 0.6 + 0.35 * Math.sin(time * 7) : 0.1));
        break;
      }
      case 'rampMouth': {
        const glow = this.img(s.x, s.y + 20, 'glow_gold', -7, 1.3).setBlendMode('ADD');
        add((time) => glow.setAlpha(0.25 + 0.15 * Math.sin(time * 3)));
        break;
      }
      case 'roach': {
        const im = this.own(this.add.sprite(s.x, s.y, 'beetle_0').play('beetle_anim').setScale(0.58).setDepth(-5));
        add(() => {
          im.setVisible(s.enabled).setPosition(s.x, s.y);
          im.setRotation(s.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
        });
        break;
      }
      case 'mosquito': {
        const im = this.own(this.add.sprite(s.x, s.y, 'mosquito_0').play('mosquito_anim').setScale(0.55).setDepth(-3));
        add(() => {
          im.setVisible(s.enabled).setPosition(s.x, s.y);
          if (s.enabled && Math.hypot(s.vx, s.vy) > 5) {
            const want = Math.atan2(s.vy, s.vx) - Math.PI / 2;
            im.rotation = Phaser.Math.Angle.RotateTo(im.rotation, want, 0.12);
          }
        });
        break;
      }
      case 'queen': {
        const glow = this.img(s.x, s.y, 'glow_gold', -7, 2.6).setBlendMode('ADD');
        const im = this.own(this.add.sprite(s.x, s.y, 'queen_0').play('queen_anim').setScale(0.3).setDepth(-5));
        const bar = this.own(this.add.graphics().setDepth(-4));
        add(() => {
          im.setVisible(s.enabled).setScale(0.3 * (1 + s.flash * 0.08));
          glow.setVisible(s.enabled).setAlpha(0.25 + s.flash * 0.6);
          bar.clear();
          if (!s.enabled) return;
          const w = 90;
          bar.fillStyle(0x000000, 0.7).fillRoundedRect(s.x - w / 2 - 2, s.y + 50, w + 4, 10, 5);
          bar.fillStyle(0xff4d5e, 1).fillRoundedRect(s.x - w / 2, s.y + 52, Math.max(6, (w * s.hp) / s.maxHp), 6, 3);
        });
        break;
      }
      case 'crystal': {
        const k = s.kind;
        const glow = this.img(s.x, s.y, `glow_${k}`, -7, 1.5).setBlendMode('ADD');
        const dim = this.img(s.x, s.y, `gemdim_${k}`, -5, S * 0.82);
        const lit = this.img(s.x, s.y, `gem_${k}`, -5, S * 0.82).setVisible(false);
        const ring = this.own(this.add.graphics().setDepth(-6));
        add((time) => {
          const scale = S * 0.82 * (1 + s.flash * 0.14);
          dim.setScale(scale).setVisible(!s.lit);
          lit.setScale(scale).setVisible(s.lit);
          glow.setAlpha(s.lit ? 0.7 + 0.2 * Math.sin(time * 3 + k) : 0.1 + s.flash * 0.5);
          ring.clear();
          if (s.lit) return;
          const share = s.charge / board.need;
          ring.lineStyle(4, 0x05060f, 0.8).strokeCircle(s.x, s.y, 33);
          if (share > 0) {
            ring.lineStyle(4, GEM_COLORS[k], 1).beginPath();
            ring.arc(s.x, s.y, 33, -Math.PI / 2, -Math.PI / 2 + share * Math.PI * 2);
            ring.strokePath();
          }
        });
        break;
      }
      case 'prism': {
        const i = board.prisms.indexOf(s);
        const glow = this.img(s.ax + 4, (s.ay + s.by) / 2, 'glow_w', -7, 0.8).setBlendMode('ADD');
        const im = this.img(s.ax + 7, (s.ay + s.by) / 2, 'prism', -6);
        add((time) => {
          const on = board.prismLit[i];
          glow.setAlpha(on ? 0.6 + 0.2 * Math.sin(time * 5 + i) : 0.08 + s.flash * 0.6);
          im.setAlpha(on ? 1 : 0.6);
        });
        break;
      }
      case 'reactor': {
        const glow = this.img(s.x, s.y, 'glow_cyan', -7, 1.6).setBlendMode('ADD');
        const im = this.img(s.x, s.y, 'reactor', -6);
        add((time, dt) => {
          im.rotation += dt * (s.armed ? 4 : 0.8);
          glow.setAlpha(s.armed ? 0.6 + 0.3 * Math.sin(time * 8) : 0.25);
        });
        break;
      }
      case 'asteroid': {
        const glow = this.img(s.x, s.y, 'glow_orange', -7, s.r / 18).setBlendMode('ADD');
        const im = this.img(s.x, s.y, `rock_${s.seed}`);
        const spin = (s.seed % 2 ? 1 : -1) * (0.15 + s.seed * 0.05);
        add((time, dt) => {
          im.rotation += dt * spin;
          im.setScale(S * (1 + s.flash * 0.1));
          glow.setAlpha(s.flash * 0.8);
        });
        break;
      }
      case 'wormhole': {
        const glow = this.img(s.x, s.y, 'glow_violet', -8, 2.2).setBlendMode('ADD').setAlpha(0.5);
        const a = this.img(s.x, s.y, 'wormhole', -7).setBlendMode('ADD');
        const b = this.img(s.x, s.y, 'wormhole', -7, S * 0.6).setBlendMode('ADD').setAlpha(0.7);
        add((time, dt) => {
          a.rotation -= dt * 1.4;
          b.rotation += dt * 2.3;
          glow.setAlpha(0.4 + 0.15 * Math.sin(time * 2));
        });
        break;
      }
      case 'moon': {
        const im = this.img(s.x, s.y, 'moon', -5);
        add(() => im.setPosition(s.x, s.y));
        break;
      }
      case 'star': {
        const glow = this.img(s.x, s.y, 'glow_gold', -7, 1).setBlendMode('ADD');
        const im = this.img(s.x, s.y, 'star', -5);
        add((time) => {
          const on = s.enabled;
          const k = on ? Math.min(1, s.born * 3) : 0;
          im.setVisible(on).setPosition(s.x, s.y).setScale(S * k * (1 + 0.08 * Math.sin(time * 5 + s.x)));
          im.rotation = Math.sin(time * 1.5 + s.y) * 0.2;
          glow.setVisible(on).setPosition(s.x, s.y).setAlpha(0.5 * k);
        });
        break;
      }
      case 'comet': {
        const tail = this.own(
          this.add.particles(0, 0, 'spark_cyan', {
            lifespan: 900,
            speed: { min: 5, max: 30 },
            scale: { start: 1.6, end: 0 },
            alpha: { start: 0.8, end: 0 },
            frequency: 16,
            blendMode: 'ADD',
            emitting: false,
          }),
        ).setDepth(-4);
        const im = this.img(s.x, s.y, 'comet', -3);
        add(() => {
          im.setVisible(s.enabled).setPosition(s.x, s.y);
          if (s.enabled && !tail.emitting) tail.start();
          else if (!s.enabled && tail.emitting) tail.stop();
          tail.setPosition(s.x, s.y);
        });
        break;
      }
      default:
        break;
    }
  }

  buildFlippers() {
    const ox = flipperOrigin(this.boardKey);
    this.flipperSprites = this.table.flippers.map((f) => {
      if (this.boardKey === 'cosmos') {
        // the free flippers hang on a small energy anchor
        this.img(f.x, f.y, 'glow_orange', -6, 0.9).setBlendMode('ADD');
      }
      const s = this.img(f.x, f.y, `flip_${this.boardKey}`, -4).setOrigin(ox, 0.5);
      if (f.side === 'R') s.setFlipY(true);
      return { f, s };
    });
  }

  // Plunger at the bottom of the shooter lane: a rod with a spring that is drawn down
  buildPlunger() {
    this.plunger = this.own(this.add.graphics().setDepth(-3));
    this.plungerShown = -1;
  }

  drawPlunger(pull) {
    if (Math.abs(pull - this.plungerShown) < 0.005) return;
    this.plungerShown = pull;
    const g = this.plunger.clear();
    const x = SHOOTER.x;
    const top = 1040 + pull * 24;
    const bottom = 1100;
    g.fillStyle(0x05060f, 0.6).fillRect(SHOOTER.left + 2, 1036, SHOOTER.right - SHOOTER.left - 4, bottom - 1036);
    g.lineStyle(2.5, 0x9aa3b8, 1);
    const coils = 7;
    for (let i = 0; i < coils; i++) {
      const y0 = top + 8 + ((bottom - top - 8) * i) / coils;
      const y1 = top + 8 + ((bottom - top - 8) * (i + 1)) / coils;
      g.lineBetween(x - 11, y0, x + 11, (y0 + y1) / 2);
      g.lineBetween(x + 11, (y0 + y1) / 2, x - 11, y1);
    }
    g.fillStyle(0xd8dce8, 1).fillRect(x - 3, top, 6, bottom - top);
    g.fillStyle(this.th.hue2, 1).fillRoundedRect(x - 16, top - 2, 32, 9, 3);
  }

  buildSpace() {
    const hole = this.table.board.hole;
    // force field at the edges of the space board
    const edge = this.own(this.add.graphics().setDepth(-12).setBlendMode('ADD'));
    for (let i = 0; i < 4; i++) {
      edge.lineStyle(6 - i * 1.3, this.th.hue2, 0.05 + i * 0.04).lineBetween(-2 + i, -40, -2 + i, FIELD_H + 40);
      edge.lineBetween(FIELD_W + 2 - i, -40, FIELD_W + 2 - i, FIELD_H + 40);
    }
    this.img(hole.x, hole.y, 'glow_orange', -13, 7).setBlendMode('ADD').setAlpha(0.35);
    this.swirls = [
      this.img(hole.x, hole.y, 'hole_swirl', -12, S * 1.15).setBlendMode('ADD').setScale(S * 1.15, S * 0.55),
      this.img(hole.x, hole.y, 'hole_swirl', -12, S * 0.7).setBlendMode('ADD').setAlpha(0.8).setScale(S * 0.75, S * 0.38),
    ];
    this.img(hole.x, hole.y, 'hole_core', -11, S * 1.45);
  }

  // ------------------------------------------------------------------ Balls

  ballSprite(ball) {
    const tb = this.table;
    if (this.balls.has(ball)) return this.balls.get(ball);
    const planet = ball.kind === 'planet';
    const s = this.add.image(ball.x, ball.y, planet ? `planet_${ball.look}` : 'ball').setScale(S).setDepth(0);
    const shadow = planet ? null : this.add.image(ball.x + 4, ball.y + 6, 'shadow').setAlpha(0.55).setScale(S).setDepth(-1);
    let trail = null;
    if (planet) {
      trail = this.add.particles(0, 0, `glow_${PLANET_GLOWS[ball.look]}`, {
        lifespan: 500,
        speed: 0,
        scale: { start: 0.42, end: 0 },
        alpha: { start: 0.45, end: 0 },
        frequency: 22,
        blendMode: 'ADD',
      });
      trail.setDepth(-1).startFollow(s);
    }
    const v = { s, shadow, trail, ball, spin: (Math.random() - 0.5) * 2 };
    this.balls.set(ball, v);
    if (tb.space) {
      s.setScale(0);
      this.tweens.add({ targets: s, scale: S, duration: 400, ease: 'Back.easeOut' });
    }
    return v;
  }

  dropBall(v) {
    v.s.destroy();
    v.shadow?.destroy();
    if (v.trail) {
      v.trail.stopFollow();
      v.trail.stop();
      this.time.delayedCall(600, () => v.trail.destroy());
    }
  }

  syncBalls(dt) {
    const tb = this.table;
    const live = new Set(tb.world.balls);
    for (const b of tb.world.balls) {
      const v = this.ballSprite(b);
      if (v.leaving) continue;
      const hidden = b.captured?.hidden;
      const riding = b.captured?.kind === 'ride';
      let y = b.y;
      if (!tb.space && tb.pulling && tb.board.inShooter(b)) y += tb.pull * 24;
      v.s.setPosition(b.x, y).setVisible(!hidden).setDepth(riding ? 6 : 0);
      if (b.kind === 'planet') v.s.rotation += dt * v.spin;
      if (v.shadow) v.shadow.setPosition(b.x + (riding ? 10 : 4), y + (riding ? 16 : 6)).setVisible(!hidden).setDepth(riding ? 5.5 : -1);
      if (v.trail) v.trail.emitting = !hidden;
    }
    for (const [b, v] of this.balls) {
      if (live.has(b) || v.leaving) continue;
      this.dropBall(v);
      this.balls.delete(b);
    }
  }

  // ------------------------------------------------------------------ Frame by frame

  update(time, delta) {
    const tb = this.table;
    if (!tb) return;
    const dt = Math.min(0.05, delta / 1000) * FLAGS.speed;
    if (this.bot && tb.active) this.bot(tb, dt);
    else if (!this.bot) this.applyInput();
    tb.update(dt);
    for (const e of tb.drain()) this.handle(e);
    const t = time / 1000;
    for (const p of this.parts) p.update(t, dt);
    for (const { f, s } of this.flipperSprites) s.setRotation(f.angle);
    for (const g of Object.values(this.slings ?? {})) g.setAlpha(Math.max(0, g.alpha - dt * 5));
    if (this.swirls) {
      this.swirls[0].rotation += dt * 0.5;
      this.swirls[1].rotation -= dt * 0.9;
    }
    if (this.plunger) this.drawPlunger(tb.pulling ? tb.pull : 0);
    this.syncBalls(dt);
    this.sendHud(dt);
  }

  // Values for the displays, only when they change
  sendHud(dt) {
    const tb = this.table;
    const send = (key, value) => {
      if (this.sent[key] === value) return;
      this.sent[key] = value;
      bus.emit(key, value);
    };
    send('score', this.score());
    send('goal', Math.min(tb.progress, tb.def.goal.n));
    send('mult', tb.mult);
    send('save', tb.active && tb.ballSave);
    send('inPlay', tb.ballsInPlay());
    // hint about the plunger, when a ball waits for a while
    this.waitClock = tb.active && tb.waiting && !this.bot ? this.waitClock + dt : 0;
    const hint = this.waitClock > HINT_AFTER ? (Pad.usingPad ? 'pad' : this.input.activePointer.wasTouch ? 'touch' : 'key') : '';
    send('hint', hint);
    setStatus({ score: this.score(), progress: tb.progress, inPlay: tb.ballsInPlay(), balls: tb.ballsLeft });
  }

  burst(key, n, x, y, opts = {}) {
    const id = `${key}:${opts.gravity ?? 0}`;
    let e = this.bursts.get(id);
    if (!e) {
      e = this.add.particles(0, 0, key, {
        speed: { min: 60, max: opts.speed ?? 320 },
        lifespan: { min: 300, max: opts.life ?? 650 },
        scale: { start: opts.scale ?? 1.2, end: 0 },
        alpha: { start: 1, end: 0 },
        gravityY: opts.gravity ?? 0,
        blendMode: 'ADD',
        emitting: false,
      });
      e.setDepth(8);
      this.bursts.set(id, e);
    }
    e.explode(n, x, y);
  }

  ring(x, y, color, size = 1) {
    const r = this.own(this.add.image(x, y, 'ring').setTint(color).setBlendMode('ADD').setScale(0.2 * size).setDepth(8));
    this.tweens.add({ targets: r, scale: 1.1 * size, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => r.destroy() });
  }

  popup(x, y, points, mult) {
    if (points < 100) return;
    const size = points >= 5000 ? 34 : points >= 1000 ? 26 : 19;
    const o = this.add.text(x, y - 10, `+${points}`, { fontFamily: 'Orbitron, Arial Black, sans-serif', fontStyle: '900', fontSize: size, color: MULT_CSS[mult] ?? CSS.cream, stroke: '#05060f', strokeThickness: 5 });
    o.setOrigin(0.5).setDepth(9);
    this.own(o);
    this.tweens.add({ targets: o, y: y - 60, alpha: 0, duration: 900, ease: 'Quad.easeOut', onComplete: () => o.destroy() });
  }

  message(key, color = CSS.gold, size = 30, y = 0.3, hold = 900) {
    bus.emit('message', { text: t(key), color, size, y, hold });
  }

  handle(e) {
    const tb = this.table;
    switch (e.type) {
      case 'ball':
        this.ballSprite(e.ball);
        break;
      case 'score':
        this.onScore(e);
        break;
      case 'mult':
        if (e.mult > 1) {
          Sfx.mult();
          bus.emit('message', { text: t('msg.mult', { n: e.mult }), color: MULT_CSS[e.mult], size: 34, y: 0.22, hold: 700, replace: 'mult' });
        }
        break;
      case 'flipper':
        Sfx.flipper();
        break;
      case 'flipHit':
        Sfx.thwack(e.speed);
        break;
      case 'launch':
        Sfx.launch();
        break;
      case 'hold':
        Sfx.hold();
        if (e.hidden) {
          Sfx.warp();
          this.ring(e.ball.x, e.ball.y, 0x8a6bff, 1.6);
          this.burst('spark_violet', 24, e.ball.x, e.ball.y);
          this.game.events.emit('pulse', 0x8a6bff, 0.8);
        }
        break;
      case 'ride':
        Sfx.ramp();
        break;
      case 'release':
        if (e.ball.kind === 'planet') this.burst('spark_violet', 16, e.ball.x, e.ball.y);
        break;
      case 'lost':
        this.onLost(e);
        break;
      case 'saved':
        Sfx.saved();
        this.message('msg.saved', CSS.cyan, 34, 0.4, 700);
        break;
      case 'nudge':
        this.burst('spark_w', 8, e.x, e.y);
        break;
      case 'ballLost':
        this.onBallLost(e);
        break;
      case 'over':
        this.onOver();
        break;
      case 'clear':
        this.onClear(e);
        break;
      case 'vanish': {
        const v = this.balls.get(e.ball);
        if (!v) break;
        v.leaving = true;
        this.burst('spark_gold', 14, v.s.x, v.s.y);
        this.tweens.add({ targets: v.s, alpha: 0, scale: 0, duration: 400, onComplete: () => (this.dropBall(v), this.balls.delete(e.ball)) });
        v.shadow?.setVisible(false);
        break;
      }
      case 'squash':
        this.onSquash(e);
        break;
      case 'glow':
        Sfx.glow();
        this.ring(e.x, e.y, GEM_COLORS[e.kind], 2);
        this.burst(`spark_${e.kind}`, 36, e.x, e.y, { speed: 420 });
        this.game.events.emit('pulse', GEM_COLORS[e.kind], 1);
        bus.emit('message', { text: t('msg.glow'), color: GEM_CSS[e.kind], size: 30, y: 0.62, hold: 700 });
        break;
      case 'collect':
        Sfx.star();
        this.ring(e.x, e.y, 0xffd166, 1.2);
        this.burst('spark_gold', 22, e.x, e.y);
        break;
      case 'message':
        if (e.key === 'msg.swarm' || e.key === 'msg.prismBall') Sfx.multiball();
        this.message(e.key, e.key === 'msg.comet' ? CSS.cyan : CSS.gold, 32, 0.3, 1100);
        break;
      default:
        break;
    }
    if (e.type === 'ball' || e.type === 'ballLost' || e.type === 'serve') this.publish();
  }

  onScore(e) {
    const k = e.kind;
    this.popup(e.x, e.y, e.points, e.mult);
    switch (k) {
      case 'bumper':
        Sfx.bumper();
        Pad.rumble('bump');
        this.ring(e.x, e.y, this.th.hue, 1);
        this.burst('spark_lime', 6, e.x, e.y);
        break;
      case 'queenHit':
        Sfx.bumper();
        this.ring(e.x, e.y, 0xffd166, 1.4);
        break;
      case 'sling': {
        Sfx.sling();
        const id = e.x < 280 ? 'slingL' : 'slingR';
        this.slings?.[id]?.setAlpha(1);
        break;
      }
      case 'lane':
        Sfx.lane(this.table.board.lanes.findIndex((l) => l.x === e.x));
        break;
      case 'drop':
      case 'prism':
      case 'moon':
        Sfx.target();
        break;
      case 'bank':
        Sfx.multiball();
        break;
      case 'crystal':
        Sfx.crystal(this.table.board.crystals.findIndex((c) => c.x === e.x));
        break;
      case 'asteroid':
        Sfx.rock();
        this.burst('spark_orange', 6, e.x, e.y);
        break;
      case 'ramp':
        this.message('msg.ramp', CSS.gold, 28, 0.5, 600);
        break;
      case 'orbit':
        Sfx.ramp();
        break;
      case 'comet':
        Sfx.star();
        this.burst('spark_cyan', 26, e.x, e.y, { speed: 380 });
        break;
      case 'warp':
        this.message('msg.warp', '#c8a8ff', 34, 0.25, 700);
        break;
      default:
        break;
    }
  }

  onSquash(e) {
    Sfx.squash();
    Pad.rumble('bump');
    if (e.kind === 'queen') {
      Sfx.clear();
      this.cameras.main.shake(400, 0.008);
      this.ring(e.x, e.y, 0xffd166, 3);
      this.burst('spark_gold', 50, e.x, e.y, { speed: 520, life: 900 });
      this.burst('spark_lime', 40, e.x, e.y, { speed: 420, gravity: 600, life: 900 });
      this.message('msg.queen', CSS.gold, 40, 0.3, 1200);
      return;
    }
    this.burst('spark_lime', e.kind === 'maggot' ? 10 : 16, e.x, e.y, { speed: 220, gravity: 500, scale: 1.5 });
    // a splash of goo stays on the playfield for a while
    const goo = this.img(e.x, e.y, 'glow_lime', -7, 0.7).setAlpha(0.7);
    this.tweens.add({ targets: goo, alpha: 0, duration: 2500, delay: 600, onComplete: () => goo.destroy() });
  }

  onLost(e) {
    const tb = this.table;
    const v = this.balls.get(e.ball);
    if (!v) return;
    v.leaving = true;
    if (tb.space) {
      // the black hole swallows the planet: it spirals in and disappears
      const hole = tb.board.hole;
      Sfx.swallow();
      this.game.events.emit('pulse', 0xff9a3d, 0.7);
      this.cameras.main.shake(250, 0.004);
      v.trail?.stop();
      this.tweens.add({
        targets: v.s,
        x: hole.x,
        y: hole.y,
        scale: 0,
        rotation: v.s.rotation + 6,
        duration: 650,
        ease: 'Quad.easeIn',
        onComplete: () => {
          this.burst('spark_orange', 20, hole.x, hole.y);
          this.dropBall(v);
          this.balls.delete(e.ball);
        },
      });
    } else {
      Sfx.drain();
      Pad.rumble('drain');
      this.tweens.add({ targets: v.s, alpha: 0, duration: 250, onComplete: () => (this.dropBall(v), this.balls.delete(e.ball)) });
      v.shadow?.setVisible(false);
    }
  }

  onBallLost(e) {
    const tb = this.table;
    Sfx.ballLost();
    Pad.rumble('life');
    this.cameras.main.shake(300, 0.006);
    this.message(tb.space ? 'msg.planetsLost' : 'msg.ballLost', CSS.danger, 38, 0.36, 1100);
    if (e.balls === 1) this.time.delayedCall(1500, () => this.message('msg.lastBall', CSS.danger, 30, 0.46, 900));
    setStatus({ balls: e.balls });
  }

  // ------------------------------------------------------------------ End of a level / of the game

  onClear(e) {
    const tb = this.table;
    const n = tb.level;
    milestone(`clear${n}`);
    setStatus({ cleared: n });
    Sfx.clear();
    this.game.events.emit('pulse', this.th.hue, 1.2);
    this.message('msg.clear', CSS.lime, 46, 0.32, 1500);
    this.time.delayedCall(900, () => {
      bus.emit('message', { text: t('msg.bonus', { n: e.bonus }), color: CSS.gold, size: 30, y: 0.45, hold: 1200 });
      if (e.perfect) bus.emit('message', { text: t('msg.perfect'), color: CSS.cyan, size: 22, y: 0.53, hold: 1200 });
    });
    this.state.run.levels.push(tb.stats);
    this.state.run.current = null;
    this.state.score = runScore(this.state.run);
    this.state.balls = tb.ballsLeft;
    Online.reportLevel(tb.stats);
    if (n >= MAX_LEVEL) {
      this.time.delayedCall(3400, () => this.finish(true));
      return;
    }
    if (roundDone(n) && this.state.balls < MAX_BALLS_LEFT) {
      this.state.balls++;
      this.time.delayedCall(1900, () => {
        Sfx.extraBall();
        this.message('msg.extraBall', CSS.lime, 28, 0.62, 1300);
        bus.emit('balls', this.state.balls);
      });
    }
    this.time.delayedCall(3600, () => this.startLevel(n + 1));
  }

  onOver() {
    milestone('gameover');
    this.state.balls = 0;
    this.state.score = this.score();
    Sfx.gameOver();
    Sfx.stopMusic(1.2);
    this.cameras.main.shake(500, 0.012);
    this.time.delayedCall(2400, () => this.finish(false));
  }

  finish(victory) {
    this.scene.stop('Hud');
    this.cameras.main.fadeOut(400, 5, 6, 15);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('GameOver', { victory }));
  }
}
