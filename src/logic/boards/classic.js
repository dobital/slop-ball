// Frame shared by the two classic boards (without Phaser): outer wall with the arch at the top, shooter lane on
// the right with its one-way gate, and the lower playfield – out- and inlanes, slingshots and two flippers.
// The playfield left of the shooter lane is symmetric around x = CX.
import { seg, circle, flipper, polyline, arc } from '../physics.js';

export const CX = 280;
export const SHOOTER = { x: 560, y: 1027, left: 540, right: 580, top: 380 };
export const DRAIN_Y = 1110;
export const ARCH = { x: 300, y: 300, r: 280 };

export const mirrorX = (x) => 2 * CX - x;
export const mirror = (pts) => pts.map(([x, y]) => [mirrorX(x), y]);

// Left side of the lower playfield (the right side is its mirror image)
const INLANE = [
  [72, 812],
  [168, 947],
];
const SLING = [
  [126, 826],
  [182, 906],
  [214, 918],
];
const OUTPOST = [72, 806];
const DEFLECTOR = [
  [20, 690],
  [58, 758],
];
const PIVOT = [178, 960];

// t: table (score, world). Adds the shapes to the world; returns what the scene draws and what the rules need.
export function classicFrame(t) {
  const w = t.world;
  const walls = [];
  const wall = (points, look = 'rail', opts = {}) => {
    walls.push({ points, look });
    w.add(polyline(points, opts));
  };

  // Outer wall with the arch; the shooter lane on the right
  wall([[ARCH.x - ARCH.r, DRAIN_Y], [ARCH.x - ARCH.r, ARCH.y], ...arc(ARCH.x, ARCH.y, ARCH.r, Math.PI, 2 * Math.PI, 48).slice(1), [ARCH.x + ARCH.r, DRAIN_Y]]);
  wall([[SHOOTER.left, DRAIN_Y], [SHOOTER.left, SHOOTER.top]]);
  wall([[SHOOTER.left, 1040], [SHOOTER.right, 1040]], 'plate', { e: 0.1 });
  // Gate at the end of the shooter lane: the launched ball passes, from above it is a ramp onto the playfield
  w.add(seg(SHOOTER.left, SHOOTER.top + 2, SHOOTER.right, SHOOTER.top - 28, { oneWay: true, e: 0.3 }));
  walls.push({ points: [[SHOOTER.left, SHOOTER.top + 2], [SHOOTER.right, SHOOTER.top - 28]], look: 'gate' });

  // In- and outlanes, slingshots. A deflector on the side wall sends a ball rolling down the wall into the
  // inlane instead of the outlane.
  for (const side of ['L', 'R']) {
    const m = side === 'L' ? (pts) => pts : mirror;
    wall(m(INLANE), 'guide');
    wall(m(DEFLECTOR), 'guide', { e: 0.3 });
    const [post] = m([OUTPOST]);
    w.add(circle(post[0], post[1], 7, { e: 0.75 }));
    const [a, b, c] = m(SLING);
    // the long side towards the middle kicks; on the right side the points run the other way round
    const kicker = side === 'L' ? [a, c] : [c, a];
    w.add(seg(kicker[0][0], kicker[0][1], kicker[1][0], kicker[1][1], { e: 0.6, kick: 520, kickMin: 120, id: `sling${side}`, on: () => t.score('sling', (a[0] + c[0]) / 2, (a[1] + c[1]) / 2) }));
    w.add(polyline([a, b, c], { e: 0.5 }));
    for (const [x, y] of [a, b, c]) w.add(circle(x, y, 5, { e: 0.6 }));
    walls.push({ points: [a, b, c], look: 'sling', closed: true, side, id: `sling${side}` });
  }

  const [px, py] = PIVOT;
  w.add(flipper({ x: px, y: py, len: 88, rest: 0.5, up: -0.5, side: 'L', id: 'flipL' }));
  w.add(flipper({ x: mirrorX(px), y: py, len: 88, rest: Math.PI - 0.5, up: Math.PI + 0.5, side: 'R', id: 'flipR' }));

  return {
    walls,
    // ball for the plunger: lies in the shooter lane
    serve() {
      return w.addBall({ x: SHOOTER.x, y: SHOOTER.y });
    },
    inShooter: (b) => b.x > SHOOTER.left && b.y > 900,
    isLost: (b) => b.y > DRAIN_Y,
    // a ball that left the table somehow goes back into the shooter lane
    contain(b) {
      if (b.x > 0 && b.x < ARCH.x + ARCH.r && b.y > 0) return;
      b.x = SHOOTER.x;
      b.y = SHOOTER.y;
      b.vx = b.vy = 0;
    },
    // starting point of an automatic launch (multiball, ball save)
    shooter: SHOOTER,
  };
}

// Rollover lanes at the top between guides at the x positions xs (y from y0 to y1); sensors in the middle
export function topLanes(t, xs, y0, y1, onPass) {
  const walls = [];
  for (const x of xs) {
    t.world.add(seg(x, y0, x, y1, { e: 0.5 }), circle(x, y0, 4, { e: 0.5 }), circle(x, y1, 4, { e: 0.5 }));
    walls.push({ points: [[x, y0], [x, y1]], look: 'post' });
  }
  const lanes = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const x = (xs[i] + xs[i + 1]) / 2;
    const s = t.world.add(circle(x, (y0 + y1) / 2 + 4, 8, { sensor: true, id: `lane${i}`, look: 'lane', lane: i, on: () => onPass(i) }));
    lanes.push(s);
  }
  return { walls, lanes };
}
