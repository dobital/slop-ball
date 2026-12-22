// Game data for the check on the server (api/gamedata.json), generated from the game code: points and
// minimum time per event, multiplier, completion bonus and for each level board, goal and the balls in play
// (at the start, more per multiball or comet, at most). That keeps PHP and the game in sync (principle from Starbugs).
// Usage: node tools/gamedata.mjs [output file]   (default: api/gamedata.json)
import { writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEVELS, MAX_BALLS, BOARD_EVENTS, EXTRA_BALLS, RESPAWN } from '../src/logic/levels.js';
import { VALUES, MIN_SECONDS, MAX_MULT, CLEAR_BONUS, PERFECT_BONUS } from '../src/logic/scoring.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export function buildGameData() {
  return {
    version: 1,
    maxLevel: LEVELS.length,
    values: VALUES,
    minSeconds: MIN_SECONDS,
    maxMult: MAX_MULT,
    clearBonus: CLEAR_BONUS,
    perfectBonus: PERFECT_BONUS,
    boardEvents: BOARD_EVENTS,
    respawn: RESPAWN,
    // leeway in seconds for rounding and the network
    slack: 3,
    levels: LEVELS.map((l, i) => {
      const [extraEvent, extraPer] = EXTRA_BALLS[l.board];
      return { level: i + 1, board: l.board, goal: l.goal, balls: l.planets ?? 1, extraEvent, extraPer, maxBalls: MAX_BALLS[l.board], queen: l.queen ?? 0 };
    }),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ?? join(root, 'api/gamedata.json');
  await writeFile(out, `${JSON.stringify(buildGameData(), null, 1)}\n`);
  console.log(`Spieldaten geschrieben: ${out}`);
}
