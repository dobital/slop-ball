import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VALUES, MIN_SECONDS, MAX_MULT, eventKey, parseKey, newLevelStats, recordEvent, playScore, levelScore, clearBonus, runScore } from '../../src/logic/scoring.js';
import { LEVELS, BOARDS, GOAL_TYPES, BOARD_EVENTS, MAX_BALLS, RESPAWN, levelDef, roundDone, goalProgress, maxParallel } from '../../src/logic/levels.js';
import { newGameState, START_BALLS } from '../../src/logic/state.js';

test('Punkte: Ereignis mal Multiplikator, Schlüssel lesbar, Multiplikator höchstens ×5', () => {
  const s = newLevelStats(1);
  assert.equal(recordEvent(s, 'bumper', 1), 100);
  assert.equal(recordEvent(s, 'bumper', 3), 300);
  assert.equal(recordEvent(s, 'ramp', 9), VALUES.ramp * MAX_MULT);
  assert.deepEqual(s.events, { bumperx1: 1, bumperx3: 1, rampx5: 1 });
  assert.equal(playScore(s), 100 + 300 + VALUES.ramp * 5);
  assert.deepEqual(parseKey(eventKey('star', 2)), { type: 'star', mult: 2 });
  assert.equal(parseKey('bumperx6'), null);
  assert.equal(parseKey('flipx1'), null);
});

test('Punkte: Abschlussbonus, mit Extra ohne verlorene Kugel', () => {
  const s = newLevelStats(4);
  recordEvent(s, 'drop', 1);
  assert.equal(levelScore(s), 300, 'ohne Abschluss kein Bonus');
  s.cleared = true;
  assert.equal(levelScore(s), 300 + clearBonus(4, 0));
  assert.ok(clearBonus(4, 0) > clearBonus(4, 1));
  const run = { levels: [s], current: newLevelStats(5) };
  assert.equal(runScore(run), levelScore(s));
});

test('Level: drei Tische im Wechsel, jedes Ziel und jedes Ereignis bekannt', () => {
  assert.equal(LEVELS.length, 9);
  LEVELS.forEach((l, i) => {
    assert.equal(l.board, BOARDS[i % 3], `Level ${i + 1}`);
    assert.ok(GOAL_TYPES.includes(l.goal.type));
    assert.ok(l.goal.n > 0);
  });
  for (const list of Object.values(BOARD_EVENTS)) for (const e of list) assert.ok(e in VALUES && e in MIN_SECONDS, e);
  for (const type of Object.keys(RESPAWN)) assert.ok(type in VALUES, type);
  assert.deepEqual([1, 2, 3, 6, 9].map(roundDone), [false, false, true, true, false]);
  assert.equal(levelDef(99), LEVELS[8]);
  assert.equal(newGameState(4).balls, START_BALLS);
});

test('Level: Fortschritt der Ziele', () => {
  const s = newLevelStats(1);
  for (const [type, n] of [['drop', 4], ['roach', 2], ['mosquito', 3], ['glow', 2], ['star', 5], ['warp', 1], ['queen', 1]]) for (let i = 0; i < n; i++) recordEvent(s, type, 1 + (i % 2));
  assert.equal(goalProgress({ type: 'bugs', n: 10 }, s), 9);
  assert.equal(goalProgress({ type: 'crystals', n: 3 }, s), 2);
  assert.equal(goalProgress({ type: 'stars', n: 6 }, s), 5);
  assert.equal(goalProgress({ type: 'warp', n: 4 }, s), 1);
  assert.equal(goalProgress({ type: 'queen', n: 1 }, s), 1);
  assert.equal(goalProgress({ type: 'points', n: 1 }, s), playScore(s));
});

test('Level: Kugeln gleichzeitig – eine, mehr nach Multiball oder Komet, höchstens MAX_BALLS', () => {
  const s = newLevelStats(1);
  assert.equal(maxParallel(levelDef(1), s), 1);
  recordEvent(s, 'multiball', 1);
  assert.equal(maxParallel(levelDef(1), s), MAX_BALLS.bugs);
  assert.equal(maxParallel(levelDef(9), s), 3, 'Level 9 beginnt mit drei Planeten');
  for (let i = 0; i < 9; i++) recordEvent(s, 'comet', 1);
  assert.equal(maxParallel(levelDef(9), s), MAX_BALLS.cosmos);
});
