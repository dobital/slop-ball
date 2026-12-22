// Plays the levels without a browser with the bot (logic/table.js + logic/bot.js) and shows how long it takes,
// how many balls are lost, how many points there are and how busy the level was in the sense of the server
// check (sum of the minimum times per ball in play, as a share of the time) – for tuning the levels.
// Usage: node tools/sim.mjs [--runs=5] [--level=7] [--mortal]
import { fileURLToPath } from 'node:url';
import { Table } from '../src/logic/table.js';
import { createBot } from '../src/logic/bot.js';
import { makeRng } from '../src/logic/rng.js';
import { LEVELS, BOARD_EVENTS, maxParallel } from '../src/logic/levels.js';
import { MIN_SECONDS, levelScore, parseKey } from '../src/logic/scoring.js';

const DT = 1 / 60;

// One level with the bot; mortal: lost balls count (otherwise the bot plays on until the goal)
export function simulate({ level, seed = 1, mortal = false, limit = 900, balls = 3 }) {
  const table = new Table({ level, balls, seed, invulnerable: !mortal, hold: false });
  const bot = createBot(makeRng(seed * 7 + 3));
  let time = 0;
  while (time < limit && table.state !== 'done' && table.state !== 'over') {
    bot(table, DT);
    table.update(DT);
    table.drain();
    time += DT;
  }
  const stats = table.stats;
  let busy = 0;
  const foreign = [];
  for (const [key, n] of Object.entries(stats.events)) {
    const e = parseKey(key);
    busy += MIN_SECONDS[e.type] * n;
    if (!BOARD_EVENTS[table.def.board].includes(e.type)) foreign.push(e.type);
  }
  return {
    level,
    time,
    stats,
    done: table.state === 'done',
    over: table.state === 'over',
    lost: stats.lost,
    score: levelScore(stats),
    load: busy / maxParallel(table.def, stats) / time,
    foreign,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name, def) => {
    const a = process.argv.find((x) => x.startsWith(`--${name}=`));
    return a ? a.split('=')[1] : def;
  };
  const RUNS = Number(arg('runs', 5));
  const ONLY = Number(arg('level', 0));
  const MORTAL = process.argv.includes('--mortal');
  const fmt = (n, w = 6) => String(Math.round(n)).padStart(w);
  console.log(`Level Tisch   Ziel           Zeit(s)  verloren  Punkte  geschafft  Auslastung (Server-Grenze 1,11)${MORTAL ? '  Game Over' : ''}`);
  for (let level = 1; level <= LEVELS.length; level++) {
    if (ONLY && level !== ONLY) continue;
    const res = Array.from({ length: RUNS }, (_, run) => simulate({ level, seed: 1000 * level + run, mortal: MORTAL }));
    const avg = (k) => res.reduce((s, r) => s + r[k], 0) / res.length;
    const def = LEVELS[level - 1];
    const g = def.goal;
    const foreign = [...new Set(res.flatMap((r) => r.foreign))];
    console.log(
      `${String(level).padStart(5)} ${def.board.padEnd(7)} ${`${g.type} ${g.n}`.padEnd(14)} ${fmt(avg('time'))}   ${fmt(avg('lost'), 7)}  ${fmt(avg('score'))}   ${res.filter((r) => r.done).length}/${RUNS}       ${Math.max(...res.map((r) => r.load)).toFixed(2)}${MORTAL ? `         ${res.filter((r) => r.over).length}/${RUNS}` : ''}${foreign.length ? `  FREMDE EREIGNISSE ${foreign}` : ''}`,
    );
  }
}
