import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Table, PULL_TIME } from '../../src/logic/table.js';
import { simulate } from '../../tools/sim.mjs';
import { BOARD_EVENTS, levelDef } from '../../src/logic/levels.js';
import { parseKey } from '../../src/logic/scoring.js';

const tick = (t, seconds) => {
  const events = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    t.update(1 / 60);
    events.push(...t.drain());
  }
  return events;
};

test('Tisch: Titelkarte hält an, OK bringt die Kugel in den Abschuss', () => {
  const t = new Table({ level: 1, seed: 1 });
  tick(t, 1);
  assert.equal(t.state, 'intro');
  assert.equal(t.ballsInPlay(), 0);
  t.begin();
  tick(t, 0.5);
  assert.equal(t.waiting, true, 'Kugel wartet im Abschuss');
});

test('Tisch: Abschuss mit gezogenem Kolben, Ball-Retter läuft', () => {
  const t = new Table({ level: 1, seed: 1, hold: false });
  tick(t, 0.5);
  t.plunge(true);
  tick(t, PULL_TIME);
  assert.ok(t.pull > 0.95);
  t.plunge(false);
  const ev = tick(t, 0.6);
  assert.ok(ev.some((e) => e.type === 'launch'));
  assert.equal(t.waiting, false);
  assert.equal(t.ballSave, true);
  const b = t.world.balls[0];
  assert.ok(b.y < 700, `Kugel oben auf dem Tisch (y=${b.y.toFixed(0)})`);
});

test('Tisch: verlorene Kugel kostet eine Kugel, die letzte beendet das Spiel', () => {
  const t = new Table({ level: 1, seed: 2, balls: 2, hold: false });
  tick(t, 0.2);
  t.saveUntil = 0;
  t.world.balls[0].y = 1200;
  let ev = tick(t, 0.2);
  assert.ok(ev.some((e) => e.type === 'ballLost' && e.balls === 1));
  tick(t, 2);
  assert.equal(t.state, 'play');
  t.saveUntil = 0;
  t.world.balls[0].y = 1200;
  ev = tick(t, 0.2);
  assert.ok(ev.some((e) => e.type === 'over'));
  assert.equal(t.stats.lost, 2);
});

test('Tisch: im Ball-Retter kommt die Kugel zurück', () => {
  const t = new Table({ level: 2, seed: 3, hold: false });
  tick(t, 0.2);
  t.saveUntil = t.time + 10;
  t.world.balls[0].y = 1200;
  const ev = tick(t, 1.5);
  assert.ok(ev.some((e) => e.type === 'saved'));
  assert.equal(t.ballsLeft, 3);
  assert.equal(t.ballsInPlay(), 1);
});

test('Tisch: Weltraum – mehrere Planeten, verloren erst ohne Planeten', () => {
  const t = new Table({ level: 9, seed: 4, hold: false });
  tick(t, 2.5);
  assert.equal(t.ballsInPlay(), 3);
  t.saveUntil = 0;
  const [p1, p2] = t.world.balls;
  // side by side in the black hole (just touching, so they don't push each other out)
  p1.x = 284;
  p2.x = 316;
  p1.y = p2.y = 1000;
  let ev = tick(t, 0.1);
  assert.equal(ev.filter((e) => e.type === 'lost').length, 2);
  assert.ok(!ev.some((e) => e.type === 'ballLost'), 'ein Planet ist noch da');
  const last = t.world.balls[0];
  last.x = 300;
  last.y = 1000;
  ev = tick(t, 0.1);
  assert.ok(ev.some((e) => e.type === 'ballLost'));
});

test('Tisch: der Bot schafft jedes Level, nur mit Ereignissen des Tisches', () => {
  for (let level = 1; level <= 9; level++) {
    const r = simulate({ level, seed: 70 + level });
    assert.ok(r.done, `Level ${level} nicht geschafft`);
    for (const key of Object.keys(r.stats.events)) assert.ok(BOARD_EVENTS[levelDef(level).board].includes(parseKey(key).type), `${level}: ${key}`);
    assert.ok(r.load < 0.9, `Level ${level}: Auslastung ${r.load.toFixed(2)} zu nah an der Server-Grenze`);
  }
});
