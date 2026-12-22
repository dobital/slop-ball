// Chroma board (without Phaser): six crystals in a ring around the reactor. Every crystal collects points –
// from its own hits, from the lane of its colour (the five lanes of the chute at the top) and for the white one
// from the prism targets on the right – and lights up for good once it is charged. The reactor in the middle of
// the ring charges all crystals; with all three prism targets lit it releases a second ball. The left orbit
// sends the ball once around the top.
import { seg, circle, polyline, arc } from '../physics.js';
import { classicFrame, topLanes, ARCH } from './classic.js';

export const RING = { x: 282, y: 440, r: 112 };
export const CRYSTALS = 6;
const REACTOR_CHARGE = 150;
const LANE_CHARGE = 400;

export function createChroma(t) {
  const w = t.world;
  const frame = classicFrame(t);
  w.gravity = () => [0, t.def.gravity];
  const need = t.def.charge;

  // Crystals: charge counts points; full = lit for good (counts towards the goal)
  const crystals = Array.from({ length: CRYSTALS }, (_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / 3;
    return w.add(
      circle(RING.x + Math.cos(a) * RING.r, RING.y + Math.sin(a) * RING.r, 25, {
        e: 0.5,
        kick: 400,
        kickMin: 0,
        id: `crystal${k}`,
        look: 'crystal',
        kind: k,
        charge: 0,
        lit: false,
        flash: 0,
        on: (ev) => {
          const s = ev.shape;
          s.flash = 1;
          charge(k, t.score('crystal', s.x, s.y));
        },
      }),
    );
  });
  const charge = (k, points) => {
    const c = crystals[k];
    if (c.lit || t.cleared) return;
    c.charge = Math.min(need, c.charge + points);
    if (c.charge >= need) {
      c.lit = true;
      t.emit({ type: 'glow', kind: k, x: c.x, y: c.y });
      t.score('glow', c.x, c.y);
    }
  };

  // The chute: five lanes in the crystal colours; all lit raises the multiplier
  const lit = [false, false, false, false, false];
  const lanes = topLanes(t, [170, 222, 274, 326, 378, 430], 112, 164, (i) => {
    const s = lanes.lanes[i];
    t.score('lane', s.x, s.y);
    charge(i, LANE_CHARGE);
    lit[i] = true;
    if (lit.every(Boolean)) {
      lit.fill(false);
      t.raiseMult();
    }
  });

  // Prism targets on the right: charge the white crystal; all three lit arm the reactor for a second ball
  const prismLit = [false, false, false];
  const prisms = [532, 492, 452].map((y, i) =>
    w.add(
      seg(526, y + 28, 526, y, {
        e: 0.4,
        id: `prism${i}`,
        look: 'prism',
        on: (ev) => {
          t.score('prism', 520, y + 14);
          charge(5, LANE_CHARGE);
          prismLit[i] = true;
          ev.shape.flash = 1;
        },
        flash: 0,
      }),
    ),
  );

  // Reactor in the middle of the ring
  const reactor = w.add(
    circle(RING.x, RING.y, 16, {
      sensor: true,
      id: 'reactor',
      look: 'reactor',
      armed: false,
      on: (ev) => {
        if (ev.ball.captured || ev.speed > 1500) return;
        const armed = prismLit.every(Boolean) && t.ballsInPlay() < 2;
        t.score(armed ? 'multiball' : 'reactor', RING.x, RING.y);
        for (let k = 0; k < CRYSTALS; k++) charge(k, REACTOR_CHARGE);
        const dir = t.rng() < 0.5 ? -1 : 1;
        t.hold(ev.ball, RING.x, RING.y, 1.2, [dir * 160, 560]);
        if (armed) {
          prismLit.fill(false);
          t.emit({ type: 'message', key: 'msg.prismBall' });
          t.after(1.4, () => t.addBall(RING.x, RING.y, -dir * 200, 520));
        }
      },
    }),
  );

  // Left orbit: lane along the outer wall, once around the top to the right
  const orbitWall = [[64, 620], [64, ARCH.y], ...arc(ARCH.x, ARCH.y, 236, Math.PI, Math.PI + 0.72, 10).slice(1)];
  w.add(polyline(orbitWall, { e: 0.45 }));
  const end = orbitWall[orbitWall.length - 1];
  w.add(circle(64, 620, 6, { e: 0.6 }), circle(end[0], end[1], 5, { e: 0.6 }));
  w.add(
    circle(42, 430, 10, {
      sensor: true,
      id: 'orbit',
      look: 'orbit',
      on: (ev) => {
        if (ev.ball.vy < -300) t.score('orbit', 42, 430);
      },
    }),
  );

  return {
    kind: 'classic',
    walls: [...frame.walls, ...lanes.walls, { points: orbitWall, look: 'rail' }],
    lanes: lanes.lanes,
    lit,
    crystals,
    prisms,
    prismLit,
    reactor,
    need,
    frame,
    serve: () => frame.serve(),
    inShooter: frame.inShooter,
    isLost: frame.isLost,
    contain: frame.contain,
    onFlip() {
      lit.unshift(lit.pop());
    },
    update(dt) {
      for (const c of crystals) c.flash = Math.max(0, c.flash - dt * 4);
      for (const p of prisms) p.flash = Math.max(0, p.flash - dt * 4);
      reactor.armed = prismLit.every(Boolean);
    },
  };
}
