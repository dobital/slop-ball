// Course of one level (without Phaser): physics world, rules of the board, balls (plunger, drain, ball save,
// multiball, held and riding balls), playfield multiplier, score and goal. The scene passes in the input
// (flip, pull) and reads the events (drain) to show them.
import { World } from './physics.js';
import { levelDef, goalProgress, MAX_BALLS } from './levels.js';
import { newLevelStats, recordEvent, clearBonus, MAX_MULT } from './scoring.js';
import { makeRng } from './rng.js';
import { BALL_R, PLANET_R } from './field.js';
import { createBugs } from './boards/bugs.js';
import { createChroma } from './boards/chroma.js';
import { createCosmos } from './boards/cosmos.js';

const BOARD = { bugs: createBugs, chroma: createChroma, cosmos: createCosmos };
export const PULL_TIME = 0.9; // seconds until the plunger is fully drawn
export const LAUNCH = { min: 1250, max: 2250 };
const BETWEEN = 1.8; // pause after a lost ball
const STUCK = 3; // a ball lying still this long gets a nudge

export class Table {
  // balls: balls left including the one in play; invulnerable: lost balls cost nothing (self-test);
  // hold: wait for the title card's OK (begin)
  constructor({ level = 1, balls = 3, seed = Date.now(), invulnerable = false, hold = true } = {}) {
    this.level = level;
    this.def = levelDef(level);
    this.ballsLeft = balls;
    this.invulnerable = invulnerable;
    this.rng = makeRng(seed);
    this.stats = newLevelStats(level);
    this.mult = 1;
    this.events = [];
    this.timers = [];
    this.time = 0;
    this.pull = 0;
    this.pulling = false;
    this.saveUntil = 0;
    this.cleared = false;
    this.state = 'intro';
    this.world = new World();
    this.board = BOARD[this.def.board](this);
    this.space = this.board.kind === 'space';
    this.held = hold;
    if (!hold) this.begin();
  }

  get progress() {
    return goalProgress(this.def.goal, this.stats);
  }

  get flippers() {
    return this.world.flippers;
  }

  get active() {
    return this.state === 'play';
  }

  // Title card confirmed: the first ball comes
  begin() {
    if (this.state !== 'intro') return;
    this.held = false;
    this.state = 'play';
    this.newBall();
  }

  emit(e) {
    this.events.push(e);
  }

  // Events since the last call (for the scene)
  drain() {
    const out = this.events;
    this.events = [];
    return out;
  }

  // serve: brings a new ball – as long as it is pending, an empty table doesn't count as a lost ball
  after(seconds, fn, serve = false) {
    this.timers.push({ at: this.time + seconds, fn, serve });
  }

  score(type, x, y) {
    if (this.state !== 'play') return 0;
    const points = recordEvent(this.stats, type, this.mult);
    this.emit({ type: 'score', kind: type, points, x, y, mult: this.mult });
    if (!this.cleared && this.progress >= this.def.goal.n) this.clear();
    return points;
  }

  raiseMult() {
    this.score('mult');
    if (this.mult < MAX_MULT) this.mult++;
    this.emit({ type: 'mult', mult: this.mult });
  }

  ballsInPlay() {
    return this.world.balls.length;
  }

  // ------------------------------------------------------------------ Balls

  makeBall(x, y, vx = 0, vy = 0) {
    const r = this.space ? PLANET_R : BALL_R;
    const b = this.world.addBall({ x, y, vx, vy, r, kind: this.space ? 'planet' : 'ball' });
    b.look = this.space ? Math.floor(this.rng() * 6) : 0;
    this.emit({ type: 'ball', ball: b });
    return b;
  }

  // New ball for the plunger (classic) or new planets from above (space)
  newBall() {
    this.mult = 1;
    this.emit({ type: 'mult', mult: 1 });
    if (this.space) {
      this.saveUntil = this.time + this.def.ballSave;
      for (let i = 0; i < this.def.planets; i++) this.after(i * 0.7, () => this.state === 'play' && this.board.serve(i), true);
    } else {
      const b = this.board.serve();
      this.emit({ type: 'ball', ball: b });
    }
    this.emit({ type: 'serve' });
  }

  // Extra ball during play (multiball, comet)
  addBall(x, y, vx, vy) {
    if (this.state !== 'play' || this.ballsInPlay() >= MAX_BALLS[this.def.board]) return null;
    return this.makeBall(x, y, vx, vy);
  }

  // Hold the ball at (x, y) for seconds, then send it off with the speed v; hidden: invisible meanwhile (wormhole)
  hold(ball, x, y, seconds, [vx, vy], hidden = false) {
    ball.captured = { kind: 'hold', hidden };
    ball.x = x;
    ball.y = y;
    ball.vx = ball.vy = 0;
    this.emit({ type: 'hold', ball, hidden });
    this.after(seconds, () => this.release(ball, vx, vy));
  }

  // Ball rides along a path (ramp) and comes out at its end with the speed v
  ride(ball, path, seconds, [vx, vy], done) {
    const lengths = [0];
    for (let i = 1; i < path.length; i++) lengths.push(lengths[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    ball.captured = { kind: 'ride', path, lengths, t: 0, seconds };
    ball.vx = ball.vy = 0;
    this.emit({ type: 'ride', ball });
    this.after(seconds, () => {
      const [x, y] = path[path.length - 1];
      ball.x = x;
      ball.y = y;
      this.release(ball, vx, vy);
      done?.();
    });
  }

  release(ball, vx, vy) {
    if (!this.world.balls.includes(ball)) return;
    ball.captured = null;
    ball.vx = vx;
    ball.vy = vy;
    this.emit({ type: 'release', ball });
  }

  // ------------------------------------------------------------------ Input

  flip(side, down) {
    for (const f of this.world.flippers) {
      if (f.side !== side || f.pressed === down) continue;
      f.pressed = down;
      if (down && this.state === 'play') {
        this.emit({ type: 'flipper', side });
        this.board.onFlip(side);
      }
    }
  }

  // Draw the plunger (down) and let go: the ball in the shooter lane flies with the drawn strength
  plunge(down) {
    if (this.space) return;
    if (down) {
      this.pulling = true;
      return;
    }
    if (!this.pulling) return;
    this.pulling = false;
    this.launch(this.pull);
    this.pull = 0;
  }

  launch(strength) {
    const ball = this.world.balls.find((b) => !b.captured && this.board.inShooter(b) && Math.abs(b.vy) < 80);
    if (!ball || this.state !== 'play') return false;
    ball.vy = -(LAUNCH.min + (LAUNCH.max - LAUNCH.min) * Math.max(0.15, Math.min(1, strength)));
    this.saveUntil = Math.max(this.saveUntil, this.time + this.def.ballSave);
    this.emit({ type: 'launch', strength });
    return true;
  }

  // a ball is waiting in the shooter lane
  get waiting() {
    return !this.space && this.world.balls.some((b) => !b.captured && this.board.inShooter(b) && Math.abs(b.vy) < 80);
  }

  get ballSave() {
    return this.time < this.saveUntil;
  }

  // ------------------------------------------------------------------ Frame by frame

  update(dt) {
    this.time += dt;
    if (this.pulling) this.pull = Math.min(1, this.pull + dt / PULL_TIME);
    const due = this.timers.filter((x) => x.at <= this.time);
    this.timers = this.timers.filter((x) => x.at > this.time);
    for (const x of due) x.fn();
    if (this.state === 'intro' || this.state === 'over') return;
    this.board.update(dt);
    this.moveCaptured(dt);
    this.world.step(dt);
    for (const ev of this.world.drain()) {
      if (ev.type === 'flip') this.emit({ type: 'flipHit', speed: ev.speed });
      else ev.shape.on?.(ev);
    }
    this.checkBalls(dt);
  }

  moveCaptured(dt) {
    for (const b of this.world.balls) {
      const c = b.captured;
      if (c?.kind !== 'ride') continue;
      c.t = Math.min(1, c.t + dt / c.seconds);
      const s = c.t * c.lengths[c.lengths.length - 1];
      let i = 1;
      while (i < c.lengths.length - 1 && c.lengths[i] < s) i++;
      const k = (s - c.lengths[i - 1]) / (c.lengths[i] - c.lengths[i - 1] || 1);
      b.x = c.path[i - 1][0] + (c.path[i][0] - c.path[i - 1][0]) * k;
      b.y = c.path[i - 1][1] + (c.path[i][1] - c.path[i - 1][1]) * k;
    }
  }

  checkBalls(dt) {
    for (const b of [...this.world.balls]) {
      if (b.captured) continue;
      this.board.contain(b);
      if (this.board.isLost(b)) {
        this.world.removeBall(b);
        this.emit({ type: 'lost', ball: b, x: b.x, y: b.y });
        if (this.state === 'play' && (this.ballSave || this.invulnerable) && !this.cleared) this.saveBall();
        continue;
      }
      // a ball that lies still somewhere gets a nudge (not in the shooter lane, not on a flipper)
      const slow = Math.hypot(b.vx, b.vy) < 25 && !this.board.inShooter(b) && !this.world.flippers.some((f) => Math.hypot(b.x - f.x, b.y - f.y) < f.len + 30);
      b.still = slow ? b.still + dt : 0;
      if (b.still > STUCK) {
        b.still = 0;
        b.vx = (this.rng() - 0.5) * 500;
        b.vy = -500;
        this.emit({ type: 'nudge', x: b.x, y: b.y });
      }
    }
    if (this.state === 'play' && !this.cleared && this.world.balls.length === 0 && !this.timers.some((x) => x.serve)) this.ballLost();
  }

  // Ball save: the lost ball comes back (classic: launched again, space: a new planet from above)
  saveBall() {
    this.emit({ type: 'saved' });
    this.after(0.6, () => this.state === 'play' && this.serveSaved(), true);
  }

  serveSaved() {
    if (this.space) {
      this.board.serve(0);
      return;
    }
    const b = this.board.serve();
    this.emit({ type: 'ball', ball: b });
    this.after(0.5, () => this.launch(0.8));
  }

  ballLost() {
    this.stats.lost++;
    if (!this.invulnerable) this.ballsLeft--;
    this.state = 'between';
    this.emit({ type: 'ballLost', balls: this.ballsLeft });
    if (this.ballsLeft <= 0) {
      this.state = 'over';
      this.emit({ type: 'over' });
      return;
    }
    this.after(BETWEEN, () => {
      if (this.state !== 'between') return;
      this.state = 'play';
      this.newBall();
    });
  }

  clear() {
    this.cleared = true;
    this.stats.cleared = true;
    const bonus = clearBonus(this.level, this.stats.lost);
    this.emit({ type: 'clear', bonus, perfect: this.stats.lost === 0 });
    // the balls leave the table; the scene starts the next level
    this.after(0.01, () => {
      for (const b of this.world.balls) this.emit({ type: 'vanish', ball: b });
      this.world.balls = [];
      this.state = 'done';
    });
  }
}
