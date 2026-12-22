// Space board (without Phaser): no table, only space. The flippers hang freely at the left and right edge, below
// them sits a black hole that pulls in every planet. The planets are the balls: several fly at the same time,
// the ones the hole swallows are gone – the ball is only lost when the last planet has disappeared. A planet
// that misses the hole swings around it and comes back up, where the flippers can send it off again. Up there:
// asteroids as bumpers, stars to collect (every third raises the multiplier), a comet that brings a new planet,
// and a wormhole guarded by a moon.
import { seg, circle, flipper } from '../physics.js';
import { FIELD_W, FIELD_H, PLANET_R } from '../field.js';
import { RESPAWN } from '../levels.js';

export const HOLE = { x: 300, y: 1000, r: 30 };
const WORMHOLE = { x: 300, y: 150, r: 30 };
const MOON_ORBIT = 96;
const STAR_AREA = { x0: 80, x1: 520, y0: 230, y1: 680 };
const MAX_STARS = 3;
const MAX_PLANETS = 6;
// pull of the black hole: base share plus a part that grows towards the hole (world units/s²)
const PULL = { base: 330, inner: 5.2e7, max: 6000 };

export function createCosmos(t) {
  const w = t.world;
  const rng = t.rng;
  const k = t.def.pull;
  w.gravity = (b) => {
    const dx = HOLE.x - b.x;
    const dy = HOLE.y - b.y;
    const d = Math.max(Math.hypot(dx, dy), 1);
    const a = Math.min(PULL.max, (PULL.base + PULL.inner / (d * d)) * k);
    return [(dx / d) * a, (dy / d) * a];
  };
  // close to the hole the planets lose speed (accretion disc): an orbit doesn't last forever
  w.drag = (b) => (Math.hypot(HOLE.x - b.x, HOLE.y - b.y) < 190 ? 0.9 : 0);

  // Edges of the picture: invisible force field
  const edge = { e: 0.75 };
  w.add(seg(0, FIELD_H, 0, -200, edge), seg(FIELD_W, -200, FIELD_W, FIELD_H, edge), seg(FIELD_W, FIELD_H, 0, FIELD_H, edge), seg(0, -200, FIELD_W, -200, edge));

  // Flippers hanging freely at the edges
  w.add(flipper({ x: 34, y: 860, len: 122, r0: 15, r1: 8, rest: 0.55, up: -0.45, speedUp: 22, side: 'L', id: 'flipL' }));
  w.add(flipper({ x: FIELD_W - 34, y: 860, len: 122, r0: 15, r1: 8, rest: Math.PI - 0.55, up: Math.PI + 0.45, speedUp: 22, side: 'R', id: 'flipR' }));

  // Asteroids
  const asteroids = [
    [170, 430, 27],
    [440, 380, 31],
    [300, 590, 22],
    [110, 650, 18],
    [500, 640, 20],
  ].map(([x, y, r], i) => w.add(circle(x, y, r, { e: 0.55, kick: 300, kickMin: 0, id: `rock${i}`, look: 'asteroid', seed: i, flash: 0, on: (ev) => rock(ev.shape) })));
  const rock = (s) => {
    s.flash = 1;
    t.score('asteroid', s.x, s.y);
  };

  // Wormhole with its moon
  const wormhole = w.add(
    circle(WORMHOLE.x, WORMHOLE.y, WORMHOLE.r, {
      sensor: true,
      id: 'warp',
      look: 'wormhole',
      on: (ev) => {
        // only a planet shot upwards gets through; one that drifts in from above just passes
        if (ev.ball.captured || ev.ball.vy > -150) return;
        t.score('warp', WORMHOLE.x, WORMHOLE.y);
        t.hold(ev.ball, WORMHOLE.x, WORMHOLE.y, 1.2, [(rng() - 0.5) * 500, 260], true);
      },
    }),
  );
  const moon = w.add(circle(WORMHOLE.x + MOON_ORBIT, WORMHOLE.y, 17, { e: 0.6, kick: 180, kickMin: 0, id: 'moon', look: 'moon', angle: 0, on: (ev) => t.score('moon', ev.shape.x, ev.shape.y) }));

  // Stars: up to three at once, each somewhere new
  const stars = [];
  let starsTaken = 0;
  const placeStar = (s) => {
    for (let tries = 0; tries < 40; tries++) {
      const x = STAR_AREA.x0 + rng() * (STAR_AREA.x1 - STAR_AREA.x0);
      const y = STAR_AREA.y0 + rng() * (STAR_AREA.y1 - STAR_AREA.y0);
      const free = w.circles.every((c) => c === s || !c.enabled || Math.hypot(c.x - x, c.y - y) > c.r + 60);
      if (free) {
        s.x = x;
        s.y = y;
        break;
      }
    }
    s.enabled = true;
    s.born = 0;
  };
  for (let i = 0; i < MAX_STARS; i++) {
    const s = w.add(
      circle(0, 0, 15, {
        sensor: true,
        id: `star${i}`,
        look: 'star',
        enabled: false,
        wait: 0.5 + i * 1.2,
        born: 0,
        on: (ev) => {
          const st = ev.shape;
          st.enabled = false;
          st.wait = RESPAWN.star[1] + rng() * 3;
          t.emit({ type: 'collect', x: st.x, y: st.y });
          t.score('star', st.x, st.y);
          starsTaken++;
          if (starsTaken % 3 === 0) t.raiseMult();
        },
      }),
    );
    stars.push(s);
  }

  // Comet: crosses the upper half now and then; a planet that touches it brings a new planet
  const comet = w.add(
    circle(-100, 300, 18, {
      sensor: true,
      id: 'comet',
      look: 'comet',
      enabled: false,
      wait: 9,
      on: (ev) => {
        const c = ev.shape;
        c.enabled = false;
        c.wait = RESPAWN.comet[1] + rng() * 8;
        t.score('comet', c.x, c.y);
        if (t.ballsInPlay() < MAX_PLANETS) t.after(0.3, () => t.addBall(c.x, c.y, c.vx * 0.3, -150));
        t.emit({ type: 'message', key: 'msg.comet' });
      },
    }),
  );

  // New planets come in from the upper corners, away from the wormhole
  const enter = (i) => {
    const left = (i + Math.floor(rng() * 2)) % 2 === 0;
    const x = left ? 50 + rng() * 90 : 460 + rng() * 90;
    t.addBall(x, -30, (left ? 1 : -1) * (60 + rng() * 120), 40 + rng() * 60);
  };

  let clock = 0;
  return {
    kind: 'space',
    walls: [],
    asteroids,
    wormhole,
    moon,
    stars,
    comet,
    hole: HOLE,
    serve(i = 0) {
      enter(i);
    },
    serveAll() {
      for (let i = 0; i < t.def.planets; i++) t.after(i * 0.7, () => enter(i));
    },
    inShooter: () => false,
    isLost: (b) => Math.hypot(b.x - HOLE.x, b.y - HOLE.y) < HOLE.r + 2,
    // a planet squeezed through an edge (e.g. by a flipper) comes back in
    contain(b) {
      if (b.x < 0) {
        b.x = b.r;
        b.vx = Math.abs(b.vx) * 0.75;
      } else if (b.x > FIELD_W) {
        b.x = FIELD_W - b.r;
        b.vx = -Math.abs(b.vx) * 0.75;
      }
      if (b.y > FIELD_H) {
        b.y = FIELD_H - b.r;
        b.vy = -Math.abs(b.vy) * 0.75;
      } else if (b.y < -200) {
        b.y = -200 + b.r;
        b.vy = Math.abs(b.vy) * 0.75;
      }
    },
    onFlip() {},
    update(dt) {
      clock += dt;
      for (const a of asteroids) a.flash = Math.max(0, a.flash - dt * 4);
      moon.angle = clock * 0.9;
      const mx = WORMHOLE.x + Math.cos(moon.angle) * MOON_ORBIT;
      const my = WORMHOLE.y + Math.sin(moon.angle) * MOON_ORBIT * 0.8;
      moon.vx = (mx - moon.x) / Math.max(dt, 1e-3);
      moon.vy = (my - moon.y) / Math.max(dt, 1e-3);
      moon.x = mx;
      moon.y = my;
      for (const s of stars) {
        if (s.enabled) s.born += dt;
        else if ((s.wait -= dt) <= 0) placeStar(s);
      }
      if (comet.enabled) {
        comet.x += comet.vx * dt;
        comet.y += comet.vy * dt;
        if (comet.x < -120 || comet.x > FIELD_W + 120) {
          comet.enabled = false;
          comet.wait = 10 + rng() * 8;
        }
      } else if ((comet.wait -= dt) <= 0) {
        const fromLeft = rng() < 0.5;
        comet.x = fromLeft ? -60 : FIELD_W + 60;
        comet.y = 220 + rng() * 260;
        comet.vx = (fromLeft ? 1 : -1) * (150 + rng() * 60);
        comet.vy = (rng() - 0.3) * 40;
        comet.enabled = true;
      }
    },
  };
}

export { PLANET_R };
