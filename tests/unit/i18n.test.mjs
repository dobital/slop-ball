import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DICTS, LANGS, t, list, setLang, formatDate, reachedLevel } from '../../src/i18n/index.js';
import { BOARDS, GOAL_TYPES } from '../../src/logic/levels.js';

const placeholders = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('Sprachen: jeder Schlüssel in allen Sprachen, gleiche Art und gleiche Platzhalter', () => {
  const keys = Object.keys(DICTS.de);
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(DICTS[l]).sort(), [...keys].sort(), `${l}: andere Schlüssel`);
    for (const k of keys) {
      const a = DICTS.de[k];
      const b = DICTS[l][k];
      assert.equal(Array.isArray(b), Array.isArray(a), `${l}/${k}: Liste oder Text`);
      if (Array.isArray(a)) assert.ok(b.length === a.length && b.every((x) => typeof x === 'string' && x.trim()), `${l}/${k}`);
      else assert.deepEqual(placeholders(b), placeholders(a), `${l}/${k}: Platzhalter`);
    }
  }
});

test('Sprachen: alle im Code benutzten Schlüssel existieren', () => {
  const used = new Set();
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else if (p.endsWith('.js') && !p.includes('/i18n/')) {
        for (const m of readFileSync(p, 'utf8').matchAll(/\b(?:t|list)\('([\w.]+)'/g)) used.add(m[1]);
      }
    }
  };
  walk(new URL('../../src', import.meta.url).pathname);
  for (const b of BOARDS) used.add(`board.${b}`).add(`boardText.${b}`);
  for (const g of GOAL_TYPES) used.add(`goal.${g}`).add(`goalText.${g}`);
  for (const k of ['resume', 'restart', 'quit']) used.add(`pause.${k}`);
  for (const k of ['hiveLit', 'swarm', 'prismBall', 'comet']) used.add(`msg.${k}`);
  for (const k of used) assert.ok(k in DICTS.de, `fehlt: ${k}`);
});

test('Sprachen: Platzhalter, Listen, Datum, erreichtes Level', () => {
  setLang('de', false);
  assert.equal(t('goal.bugs', { n: 10 }), '10 KÄFER');
  assert.equal(t('gibt.es.nicht'), 'gibt.es.nicht');
  assert.equal(list('title.howto').length, 4);
  assert.equal(formatDate('2026-10-23T12:00:00Z'), '23.10.2026');
  assert.equal(reachedLevel({ level: 7 }), 'Level 7');
  assert.equal(reachedLevel({ level: 9, victory: true }), '★ alle Level');
  setLang('fr', false);
  assert.equal(t('msg.clear').replace(/\s/g, ' '), 'NIVEAU RÉUSSI !');
  assert.notEqual(t('msg.clear'), 'NIVEAU RÉUSSI !', 'geschütztes Leerzeichen vor dem Ausrufezeichen');
  setLang('en', false);
  assert.equal(t('hud.level', { n: 3, max: 9 }), 'LEVEL 3/9');
  assert.equal(formatDate('2026-10-23T12:00:00Z'), '23 Oct 2026');
  setLang('de', false);
});
