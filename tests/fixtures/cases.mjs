// Test cases for the rules of the online leaderboard (tests/php/validate_test.php), generated from the game
// code: levels played by the bot must be accepted with the same score as in the game, forgeries rejected.
// Usage: node tests/fixtures/cases.mjs   (writes tests/fixtures/validate-cases.json)
import { writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { simulate } from '../../tools/sim.mjs';
import { levelScore } from '../../src/logic/scoring.js';
import { MAX_LEVEL } from '../../src/logic/levels.js';

const here = dirname(fileURLToPath(import.meta.url));
const score = (stats, partial) => levelScore({ ...stats, cleared: !partial });
const level = (name, stats, seconds, partial, errors) => ({ name, stats, seconds, partial, score: score(stats, partial), errors });
const forged = (lvl, events, lost = 0) => ({ level: lvl, events, lost });

const levels = [];
for (let n = 1; n <= MAX_LEVEL; n++) {
  const r = simulate({ level: n, seed: 500 + n });
  if (!r.done) throw new Error(`Level ${n}: der Bot hat das Ziel nicht erreicht`);
  levels.push(level(`Level ${n} vom Bot gespielt`, r.stats, Math.ceil(r.time), false, []));
}
const short = simulate({ level: 4, seed: 9, limit: 12 });
levels.push(level('Level 4 nach 12 s abgebrochen (Game Over)', short.stats, 12, true, []));
const inflated = { ...levels[0].stats, events: { ...levels[0].stats.events, bumperx1: 2000 } };
levels.push(level('Level 1 vom Bot mit 2000 erfundenen Bumper-Treffern', inflated, levels[0].seconds, false, ['time']));
levels.push(level('Kakerlake 20-mal in 30 s', forged(1, { roachx1: 20 }), 30, false, ['respawn']));
levels.push(level('Komet fünfmal in 30 s', forged(3, { starx1: 6, cometx1: 5 }), 30, false, ['respawn']));
levels.push(level('Stern auf dem Starbugs-Tisch', forged(1, { dropx1: 10, starx1: 1 }), 120, false, ['board']));
levels.push(level('Multiplikator ×3 ohne Anheben', forged(1, { dropx1: 10, bumperx3: 5 }), 120, false, ['mult']));
levels.push(level('Multiplikator ×3 nach zweimal Anheben', forged(1, { dropx1: 10, multx1: 1, multx2: 1, bumperx3: 5 }), 120, false, []));
levels.push(level('Drei Fallreihen aus vier Maden', forged(1, { dropx1: 4, roachx1: 6, bankx1: 3 }), 120, false, ['bank']));
levels.push(level('Königin in Level 1', forged(1, { dropx1: 10, queenx1: 1, queenHitx1: 20 }), 120, false, ['queen']));
levels.push(level('Königin nach drei Treffern besiegt', forged(7, { queenHitx1: 3, queenx1: 1 }), 120, false, ['queen']));
levels.push(level('Sieben leuchtende Kristalle', forged(8, { crystalx1: 60, glowx1: 7 }), 300, false, ['glow']));
levels.push(level('Level als geschafft gemeldet ohne Ziel', forged(2, { glowx1: 1, crystalx1: 9 }), 120, false, ['goal']));
levels.push(level('Angebrochenes Level ohne Ziel', forged(2, { glowx1: 1, crystalx1: 9 }), 120, true, []));

const invalid = [
  { name: 'unbekanntes Ereignis', stats: forged(1, { flipx1: 1 }) },
  { name: 'Multiplikator über ×5', stats: forged(1, { bumperx6: 1 }) },
  { name: 'negative Anzahl', stats: forged(1, { bumperx1: -1 }) },
  { name: 'Bruchzahl', stats: forged(1, { bumperx1: 1.5 }) },
  { name: 'Level 0', stats: forged(0, {}) },
  { name: `Level ${MAX_LEVEL + 1}`, stats: forged(MAX_LEVEL + 1, {}) },
  { name: 'Ereignisse keine Liste', stats: { level: 1, events: 'viele', lost: 0 } },
  { name: 'verlorene Kugeln fehlen', stats: { level: 1, events: {} } },
];

const names = { valid: ['ANNA', 'JÜRGEN 2', 'ÉLODIE', 'BOT'], invalid: ['<b>X</b>', 'anna', 'ABCDEFGHIJKLM', 'A-B'] };

const out = join(here, 'validate-cases.json');
await writeFile(out, `${JSON.stringify({ levels, invalid, names }, null, 1)}\n`);
console.log(`Testfälle geschrieben: ${out} (${levels.length} Level)`);
