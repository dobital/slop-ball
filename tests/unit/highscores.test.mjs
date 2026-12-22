import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY_MS, DEFAULT_SCORES, MAX_ENTRIES, insertScore, loadDayScores, loadScores, qualifies, recentScores, saveDayScores, saveScores } from '../../src/logic/highscores.js';

const store = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

test('Bestenliste merkt sich das erreichte Level, ältere Einträge bleiben gültig', () => {
  const s = store();
  const list = insertScore(DEFAULT_SCORES, 'ANNA', 999999, { level: 3 });
  assert.deepEqual([list[0].name, list[0].level, list[0].victory], ['ANNA', 3, false]);
  assert.equal(list.length, MAX_ENTRIES);
  saveScores(list, s);
  assert.equal(loadScores(s)[0].level, 3);
  // entry without a level (old list)
  saveScores([{ name: 'ALT', score: 5, date: '2026-01-01T00:00:00Z' }], s);
  assert.equal(loadScores(s)[0].name, 'ALT');
  assert.equal(loadScores(s)[0].level, undefined);
  // nonsense in storage: default list
  saveScores([{ name: 'X', score: 1, level: 'drei' }], s);
  assert.deepEqual(loadScores(s), DEFAULT_SCORES);
  assert.equal(insertScore([], 'SIEG', 9, { level: 5, victory: true })[0].victory, true);
});

test('Liste der letzten 24 Stunden: Älteres fällt heraus, eigene Speicherung', () => {
  const now = Date.parse('2026-11-07T12:00:00Z');
  const iso = (ago) => new Date(now - ago).toISOString();
  const list = [
    { name: 'NEU', score: 10, date: iso(1000) },
    { name: 'GRENZE', score: 20, date: iso(DAY_MS - 1000) },
    { name: 'ALT', score: 30, date: iso(DAY_MS + 1000) },
    { name: 'OHNE', score: 40 },
  ];
  assert.deepEqual(recentScores(list, now).map((e) => e.name), ['NEU', 'GRENZE']);
  const s = store();
  assert.deepEqual(loadDayScores(s, now), [], 'anfangs leer, ohne Standardeinträge');
  saveDayScores(list, s);
  assert.deepEqual(loadDayScores(s, now).map((e) => e.name), ['NEU', 'GRENZE']);
  assert.deepEqual(loadScores(s), DEFAULT_SCORES, 'Bestenliste bleibt davon unberührt');
  // an empty day list accepts every result above zero
  assert.ok(qualifies([], 1) && !qualifies([], 0));
});
