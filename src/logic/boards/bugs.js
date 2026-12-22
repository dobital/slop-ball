// Starbugs board (without Phaser): pest control on the pinball table. Three rollover lanes B-U-G raise the
// multiplier, three bug-nest bumpers, a bank of four maggots (drop targets) lights the hive scoop for the swarm
// multiball, a cockroach walks along its track, mosquitoes buzz over the playfield and Rick's ramp feeds the left
// flipper. In the last round the bug queen sits in the middle and has to be hit until she gives up.
import { seg, circle } from '../physics.js';
import { classicFrame, topLanes } from './classic.js';
import { RESPAWN } from '../levels.js';

const ROACH = { y: 586, x0: 150, x1: 410, speed: 55 };
const SWARM = { x0: 110, x1: 450, y0: 400, y1: 700 };
const RAMP_PATH = [
  [486, 500],
  [500, 380],
  [506, 250],
  [482, 150],
  [400, 96],
  [280, 82],
  [170, 102],
  [96, 170],
  [64, 300],
  [62, 500],
  [80, 700],
  [98, 788],
];

export function createBugs(t) {
  const w = t.world;
  const rng = t.rng;
  const frame = classicFrame(t);
  w.gravity = () => [0, t.def.gravity];

  // Lanes B-U-G: lit lanes move along with the flippers; all three lit raises the multiplier
  const lit = [false, false, false];
  const lanes = topLanes(t, [196, 252, 308, 364], 112, 166, (i) => {
    t.score('lane', lanes.lanes[i].x, lanes.lanes[i].y);
    lit[i] = true;
    if (lit.every(Boolean)) {
      lit.fill(false);
      t.raiseMult();
    }
  });

  // Bug-nest bumpers
  const bumpers = [
    [226, 262],
    [334, 262],
    [280, 350],
  ].map(([x, y], i) => w.add(circle(x, y, 28, { e: 0.5, kick: 480, kickMin: 0, id: `bumper${i}`, look: 'nest', flash: 0, on: (ev) => hitBumper(ev.shape) })));
  const hitBumper = (s) => {
    s.flash = 1;
    t.score('bumper', s.x, s.y);
  };

  // Maggots: four drop targets on the left; when all are down the hive scoop lights for the swarm multiball
  const drops = [472, 507, 542, 577].map((y, i) =>
    w.add(seg(34, y, 34, y + 28, { e: 0.3, id: `drop${i}`, look: 'maggot', on: (ev) => hitDrop(ev.shape) })),
  );
  let scoopLit = false;
  const hitDrop = (s) => {
    s.enabled = false;
    t.score('drop', s.ax, s.ay + 14);
    t.emit({ type: 'squash', kind: 'maggot', x: s.ax + 6, y: s.ay + 14 });
    if (drops.every((d) => !d.enabled)) {
      t.score('bank', 60, 540);
      scoopLit = true;
      t.emit({ type: 'message', key: 'msg.hiveLit' });
      t.after(1.6, () => drops.forEach((d) => (d.enabled = true)));
    }
  };

  // Hive scoop: catches the ball, holds it and spits it out again – lit it starts the swarm multiball
  const scoop = w.add(
    circle(70, 340, 14, {
      sensor: true,
      id: 'scoop',
      look: 'hive',
      lit: false,
      on: (ev) => {
        if (ev.ball.captured || ev.speed > 1300) return;
        const multi = scoopLit && t.ballsInPlay() < 3;
        t.score(multi ? 'multiball' : 'scoop', 70, 340);
        t.hold(ev.ball, 70, 340, 1.1, [380, 420]);
        if (multi) {
          scoopLit = false;
          t.emit({ type: 'message', key: 'msg.swarm' });
          t.after(1.2, () => t.addBall(70, 340, 300, 520));
          t.after(1.8, () => t.addBall(70, 340, 420, 380));
        }
      },
    }),
  );

  // Rick's ramp: mouth on the right; only a ball going upwards fast enough gets up and rides to the left inlane
  w.add(seg(434, 566, 452, 486, { e: 0.4 }), seg(452, 486, 520, 470, { e: 0.4 }), seg(520, 470, 528, 566, { e: 0.4 }));
  w.add(
    circle(486, 512, 14, {
      sensor: true,
      id: 'ramp',
      look: 'rampMouth',
      on: (ev) => {
        if (ev.ball.captured || ev.ball.vy > -420) return;
        t.ride(ev.ball, RAMP_PATH, 1.3, [70, 260], () => t.score('ramp', 98, 760));
      },
    }),
  );
  const rampWalls = [
    { points: [[434, 566], [452, 486], [520, 470], [528, 566]], look: 'ramp' },
    { points: RAMP_PATH, look: 'rampPath' },
  ];

  // Cockroach on its track
  const roach = w.add(circle(ROACH.x0, ROACH.y, 18, { e: 0.4, id: 'roach', look: 'roach', dir: 1, wait: 0, on: (ev) => squash(ev.shape, 'roach') }));
  // Mosquitoes: the ball only has to touch them
  const mosquitoes = [0, 1].map((i) =>
    w.add(circle(200 + i * 160, 460 + i * 80, 16, { sensor: true, id: `mosq${i}`, look: 'mosquito', phase: rng() * 10, wait: 0, on: (ev) => squash(ev.shape, 'mosquito') })),
  );
  const squash = (s, kind) => {
    if (!s.enabled) return;
    s.enabled = false;
    s.wait = RESPAWN[kind][1];
    t.score(kind, s.x, s.y);
    t.emit({ type: 'squash', kind, x: s.x, y: s.y });
  };

  // The bug queen (last round): many hits until she gives up
  let queen = null;
  if (t.def.queen) {
    queen = w.add(
      circle(280, 470, 40, {
        e: 0.5,
        kick: 260,
        kickMin: 0,
        id: 'queen',
        look: 'queen',
        hp: t.def.queen,
        maxHp: t.def.queen,
        flash: 0,
        on: (ev) => {
          const q = ev.shape;
          if (q.hp <= 0) return;
          q.hp--;
          q.flash = 1;
          t.score('queenHit', q.x, q.y);
          if (q.hp === 0) {
            q.enabled = false;
            t.emit({ type: 'squash', kind: 'queen', x: q.x, y: q.y });
            t.score('queen', q.x, q.y);
          }
        },
      }),
    );
  }

  let clock = 0;
  return {
    kind: 'classic',
    walls: [...frame.walls, ...lanes.walls, ...rampWalls],
    lanes: lanes.lanes,
    lit,
    get scoopLit() {
      return scoopLit;
    },
    bumpers,
    drops,
    roach,
    mosquitoes,
    queen,
    scoop,
    frame,
    serve: () => frame.serve(),
    inShooter: frame.inShooter,
    isLost: frame.isLost,
    contain: frame.contain,
    onFlip() {
      // lane change: lit lanes move one to the right
      lit.unshift(lit.pop());
    },
    update(dt) {
      clock += dt;
      for (const b of bumpers) b.flash = Math.max(0, b.flash - dt * 4);
      if (queen) queen.flash = Math.max(0, queen.flash - dt * 4);
      scoop.lit = scoopLit;
      // the cockroach walks back and forth and comes back after a while
      if (!roach.enabled) {
        roach.wait -= dt;
        if (roach.wait <= 0) {
          roach.enabled = true;
          roach.dir = rng() < 0.5 ? 1 : -1;
          roach.x = roach.dir > 0 ? ROACH.x0 : ROACH.x1;
        }
      } else {
        roach.vx = roach.dir * ROACH.speed;
        roach.x += roach.vx * dt;
        if (roach.x > ROACH.x1 || roach.x < ROACH.x0) roach.dir *= -1;
      }
      // mosquitoes fly in loops over the middle of the playfield
      for (const m of mosquitoes) {
        if (!m.enabled) {
          m.wait -= dt;
          if (m.wait <= 0) {
            m.enabled = true;
            m.phase = rng() * 10;
          }
          continue;
        }
        const p = clock * 0.55 + m.phase;
        const x = (SWARM.x0 + SWARM.x1) / 2 + Math.sin(p * 1.3) * Math.cos(p * 0.7) * (SWARM.x1 - SWARM.x0) * 0.5;
        const y = (SWARM.y0 + SWARM.y1) / 2 + Math.sin(p * 0.9 + 1) * (SWARM.y1 - SWARM.y0) * 0.5;
        m.vx = (x - m.x) / Math.max(dt, 1e-3);
        m.vy = (y - m.y) / Math.max(dt, 1e-3);
        m.x = x;
        m.y = y;
      }
    },
  };
}
