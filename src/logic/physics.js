// Pinball physics without Phaser (testable in Node): balls, walls (segments), posts and bumpers (circles),
// flippers (rotating tapered bars) and sensors. The world moves in small fixed steps (SUBSTEP), so even a fast
// ball can't slip through a wall or a flipper. Hits on solid shapes with an id and sensor contacts are
// collected in world.events; the rules (logic/table.js and the boards) read them after each step.
export const SUBSTEP = 1 / 960;
export const MAX_SPEED = 2800;
const EVENT_SPEED = 40; // slower touches (a resting ball) are not reported as hits
const FRICTION = 0.012; // share of the sliding speed lost per wall contact
const DRAG = 0.04; // speed loss per second (rolling resistance)

// Wall from a to b. oneWay: solid only from the side to the left of a→b (for a wall drawn from left to right on
// the screen: from above), e.g. the gate at the end of the shooter lane. kick: extra speed along the normal
// (slingshots), e: restitution.
export function seg(ax, ay, bx, by, opts = {}) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  return { type: 'seg', ax, ay, bx, by, dx, dy, len2: dx * dx + dy * dy, nx: dy / len, ny: -dx / len, e: 0.45, enabled: true, ...opts };
}

// Post, bumper, target or sensor. vx/vy: own speed of a moving shape (the rules move it).
export function circle(x, y, r, opts = {}) {
  return { type: 'circle', x, y, r, vx: 0, vy: 0, e: 0.6, enabled: true, ...opts };
}

// Flipper turning around (x, y): rest and up are angles in screen coordinates (0 = to the right, positive =
// clockwise), r0/r1 the thickness at the pivot and the tip.
export function flipper({ x, y, len, r0 = 13, r1 = 6.5, rest, up, speedUp = 26, speedDown = 13, e = 0.3, side, id }) {
  return { type: 'flipper', x, y, len, r0, r1, rest, up, angle: rest, omega: 0, pressed: false, speedUp, speedDown, e, side, id };
}

// Polyline as walls; closed: back to the first point
export function polyline(points, opts = {}, closed = false) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n - (closed ? 0 : 1); i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % n];
    out.push(seg(ax, ay, bx, by, opts));
  }
  return out;
}

// Points on an arc around (cx, cy), from angle a0 to a1 (screen coordinates), n pieces
export function arc(cx, cy, r, a0, a1, n) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

export const flipperTip = (f) => [f.x + Math.cos(f.angle) * f.len, f.y + Math.sin(f.angle) * f.len];

let nextBall = 1;

export class World {
  // gravity(ball) → [ax, ay]; drag(ball) → extra speed loss per second (e.g. near the black hole)
  constructor({ gravity = () => [0, 1400], drag = null } = {}) {
    this.gravity = gravity;
    this.drag = drag;
    this.balls = [];
    this.segs = [];
    this.circles = [];
    this.flippers = [];
    this.events = [];
    this.acc = 0;
    this.time = 0;
  }

  add(...shapes) {
    for (const s of shapes.flat()) {
      if (s.type === 'seg') this.segs.push(s);
      else if (s.type === 'circle') this.circles.push(s);
      else if (s.type === 'flipper') this.flippers.push(s);
    }
    return shapes.length === 1 ? shapes[0] : shapes;
  }

  addBall({ x, y, vx = 0, vy = 0, r = 13, mass = 1, kind = 'ball' }) {
    const ball = { id: nextBall++, x, y, vx, vy, r, mass, kind, captured: null, inside: new Set(), still: 0 };
    this.balls.push(ball);
    return ball;
  }

  removeBall(ball) {
    this.balls = this.balls.filter((b) => b !== ball);
  }

  // Advance by dt seconds in fixed steps; the rest is carried over to the next call
  step(dt) {
    this.acc += dt;
    while (this.acc >= SUBSTEP) {
      this.acc -= SUBSTEP;
      this.sub(SUBSTEP);
    }
  }

  sub(h) {
    this.time += h;
    for (const f of this.flippers) moveFlipper(f, h);
    const free = this.balls.filter((b) => !b.captured);
    for (const b of free) {
      const [ax, ay] = this.gravity(b);
      b.vx += ax * h;
      b.vy += ay * h;
      const loss = DRAG + (this.drag ? this.drag(b) : 0);
      const k = Math.max(0, 1 - loss * h);
      b.vx *= k;
      b.vy *= k;
      const v = Math.hypot(b.vx, b.vy);
      if (v > MAX_SPEED) {
        b.vx *= MAX_SPEED / v;
        b.vy *= MAX_SPEED / v;
      }
      b.x += b.vx * h;
      b.y += b.vy * h;
      for (const s of this.segs) if (s.enabled) this.hitSeg(b, s);
      for (const c of this.circles) if (c.enabled) this.hitCircle(b, c);
      for (const f of this.flippers) this.hitFlipper(b, f);
    }
    for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) collideBalls(free[i], free[j]);
  }

  hitSeg(b, s) {
    const minX = Math.min(s.ax, s.bx) - b.r;
    const maxX = Math.max(s.ax, s.bx) + b.r;
    if (b.x < minX || b.x > maxX) return;
    const minY = Math.min(s.ay, s.by) - b.r;
    const maxY = Math.max(s.ay, s.by) + b.r;
    if (b.y < minY || b.y > maxY) return;
    let t = ((b.x - s.ax) * s.dx + (b.y - s.ay) * s.dy) / s.len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = s.ax + s.dx * t;
    const py = s.ay + s.dy * t;
    const dx = b.x - px;
    const dy = b.y - py;
    const d2 = dx * dx + dy * dy;
    if (d2 >= b.r * b.r) {
      if (s.sensor) b.inside.delete(s);
      return;
    }
    if (s.sensor) return this.sense(b, s);
    let d = Math.sqrt(d2);
    let nx = dx / d;
    let ny = dy / d;
    if (d < 1e-6) {
      nx = s.nx;
      ny = s.ny;
      d = 0;
    }
    // one-way wall: from behind the ball passes through, and so does a ball that is already leaving it
    if (s.oneWay && ((b.x - s.ax) * s.nx + (b.y - s.ay) * s.ny < 0 || b.vx * nx + b.vy * ny >= 0)) return;
    this.bounce(b, s, nx, ny, b.r - d, 0, 0);
  }

  hitCircle(b, c) {
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const min = b.r + c.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min) {
      if (c.sensor) b.inside.delete(c);
      return;
    }
    if (c.sensor) return this.sense(b, c);
    const d = Math.sqrt(d2) || 1e-6;
    this.bounce(b, c, dx / d, dy / d, min - d, c.vx, c.vy);
  }

  // Push the ball out along the normal, reflect the approaching part of its speed (relative to the moving shape)
  bounce(b, s, nx, ny, pen, svx, svy) {
    b.x += nx * pen;
    b.y += ny * pen;
    const rvx = b.vx - svx;
    const rvy = b.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return;
    b.vx -= (1 + s.e) * vn * nx;
    b.vy -= (1 + s.e) * vn * ny;
    const tx = -ny;
    const ty = nx;
    const vt = (b.vx - svx) * tx + (b.vy - svy) * ty;
    b.vx -= vt * FRICTION * tx;
    b.vy -= vt * FRICTION * ty;
    const speed = -vn;
    if (s.kick && speed > (s.kickMin ?? 60)) {
      b.vx += nx * s.kick;
      b.vy += ny * s.kick;
      const v = Math.hypot(b.vx, b.vy);
      if (v > MAX_SPEED) {
        b.vx *= MAX_SPEED / v;
        b.vy *= MAX_SPEED / v;
      }
    }
    if (s.id && speed > EVENT_SPEED) this.events.push({ type: 'hit', shape: s, ball: b, speed, nx, ny });
  }

  hitFlipper(b, f) {
    const c = Math.cos(f.angle);
    const s = Math.sin(f.angle);
    let t = ((b.x - f.x) * c + (b.y - f.y) * s) / f.len;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = f.x + c * f.len * t;
    const py = f.y + s * f.len * t;
    const rad = f.r0 + (f.r1 - f.r0) * t;
    const dx = b.x - px;
    const dy = b.y - py;
    const min = b.r + rad;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min) return;
    const d = Math.sqrt(d2) || 1e-6;
    const nx = dx / d;
    const ny = dy / d;
    b.x += nx * (min - d);
    b.y += ny * (min - d);
    // speed of the flipper surface at the contact point
    const qx = px + nx * rad - f.x;
    const qy = py + ny * rad - f.y;
    const svx = -f.omega * qy;
    const svy = f.omega * qx;
    const vn = (b.vx - svx) * nx + (b.vy - svy) * ny;
    if (vn >= 0) return;
    b.vx -= (1 + f.e) * vn * nx;
    b.vy -= (1 + f.e) * vn * ny;
    if (-vn > 300 && f.omega !== 0) this.events.push({ type: 'flip', shape: f, ball: b, speed: -vn });
  }

  sense(b, s) {
    if (b.inside.has(s)) return;
    b.inside.add(s);
    this.events.push({ type: 'sensor', shape: s, ball: b, speed: Math.hypot(b.vx, b.vy) });
  }

  // Events since the last call
  drain() {
    const out = this.events;
    this.events = [];
    return out;
  }
}

function moveFlipper(f, h) {
  const target = f.pressed ? f.up : f.rest;
  const diff = target - f.angle;
  if (diff === 0) {
    f.omega = 0;
    return;
  }
  const step = (f.pressed ? f.speedUp : f.speedDown) * h;
  if (Math.abs(diff) <= step) {
    f.omega = diff / h;
    f.angle = target;
  } else {
    f.omega = Math.sign(diff) * (f.pressed ? f.speedUp : f.speedDown);
    f.angle += f.omega * h;
  }
}

function collideBalls(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const min = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return;
  const d = Math.sqrt(d2) || 1e-6;
  const nx = dx / d;
  const ny = dy / d;
  const pen = min - d;
  const total = a.mass + b.mass;
  a.x -= (nx * pen * b.mass) / total;
  a.y -= (ny * pen * b.mass) / total;
  b.x += (nx * pen * a.mass) / total;
  b.y += (ny * pen * a.mass) / total;
  const vrel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (vrel <= 0) return;
  const j = (1.9 * vrel) / (1 / a.mass + 1 / b.mass);
  a.vx -= (j / a.mass) * nx;
  a.vy -= (j / a.mass) * ny;
  b.vx += (j / b.mass) * nx;
  b.vy += (j / b.mass) * ny;
}
