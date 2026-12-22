import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World, seg, circle, flipper, flipperTip, MAX_SPEED } from '../../src/logic/physics.js';

const run = (w, seconds) => {
  for (let i = 0; i < seconds * 60; i++) w.step(1 / 60);
};

test('Physik: schnelle Kugel geht nicht durch eine Wand', () => {
  const w = new World({ gravity: () => [0, 0] });
  w.add(seg(0, 100, 600, 100));
  const b = w.addBall({ x: 300, y: 50, vy: MAX_SPEED });
  run(w, 0.5);
  assert.ok(b.y < 100 - b.r + 0.5, `Kugel bei y=${b.y}`);
  assert.ok(b.vy < 0, 'prallt ab');
});

test('Physik: Einbahn-Wand lässt von unten durch, von oben nicht', () => {
  const w = new World({ gravity: () => [0, 0] });
  // drawn from left to right: solid from above
  w.add(seg(0, 100, 600, 100, { oneWay: true }));
  const up = w.addBall({ x: 200, y: 200, vy: -900 });
  const down = w.addBall({ x: 400, y: 0, vy: 900 });
  run(w, 0.4);
  assert.ok(up.y < 80, `von unten durch (y=${up.y.toFixed(0)})`);
  assert.ok(down.y < 100, `von oben abgeprallt (y=${down.y.toFixed(0)})`);
  assert.ok(Math.abs(up.vx) < 1, 'beim Durchfahren kein Seitenstoß');
});

test('Physik: Bumper stößt die Kugel kräftiger zurück als sie kam und meldet den Treffer', () => {
  const w = new World({ gravity: () => [0, 0] });
  w.add(circle(300, 300, 28, { kick: 480, kickMin: 0, id: 'bumper' }));
  const b = w.addBall({ x: 300, y: 200, vy: 400 });
  run(w, 0.5);
  assert.ok(b.vy < -400, `Rückstoß ${b.vy.toFixed(0)}`);
  assert.ok(w.events.some((e) => e.type === 'hit' && e.shape.id === 'bumper'));
});

test('Physik: Sensor meldet das Eintreten einmal, ohne die Kugel abzulenken', () => {
  const w = new World({ gravity: () => [0, 0] });
  w.add(circle(300, 300, 20, { sensor: true, id: 'lane' }));
  const b = w.addBall({ x: 300, y: 200, vy: 300 });
  run(w, 1);
  assert.equal(w.events.filter((e) => e.type === 'sensor').length, 1);
  assert.equal(Math.round(b.vx), 0);
  assert.ok(b.y > 400);
});

test('Physik: Flipper schlägt eine liegende Kugel nach oben', () => {
  const w = new World({ gravity: () => [0, 1300] });
  const f = w.add(flipper({ x: 178, y: 960, len: 88, rest: 0.5, up: -0.5, side: 'L', id: 'flipL' }));
  const [tx, ty] = flipperTip(f);
  const b = w.addBall({ x: f.x + (tx - f.x) * 0.7, y: f.y + (ty - f.y) * 0.7 - 24 });
  run(w, 0.3);
  f.pressed = true;
  run(w, 0.15);
  assert.ok(f.angle < -0.4, `Flipper oben (${f.angle.toFixed(2)})`);
  assert.ok(b.vy < -800, `Kugel fliegt nach oben (${b.vy.toFixed(0)})`);
  assert.ok(w.events.some((e) => e.type === 'flip'));
});

test('Physik: zwei Kugeln stoßen sich ab', () => {
  const w = new World({ gravity: () => [0, 0] });
  const a = w.addBall({ x: 100, y: 300, vx: 500 });
  const b = w.addBall({ x: 300, y: 300 });
  run(w, 0.6);
  assert.ok(b.vx > 300 && a.vx < 200, `${a.vx.toFixed(0)} / ${b.vx.toFixed(0)}`);
});
