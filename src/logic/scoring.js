// Score (without Phaser). Every scoring event is counted per level together with the playfield multiplier of
// that moment (key "bumperx2"); the server of the online leaderboard recomputes the score from these counts
// (api/lib/validate.php, same formula; it gets the values via api/gamedata.json from tools/gamedata.mjs).
// A completed level brings a bonus, with an extra if no ball was lost.

export const VALUES = {
  // all boards
  sling: 30,
  lane: 200,
  mult: 1000, // multiplier raised (all lanes lit, every third star)
  // Starbugs board
  bumper: 100,
  drop: 300,
  bank: 2000,
  roach: 1000,
  mosquito: 500,
  ramp: 1500,
  scoop: 2500,
  multiball: 5000,
  queenHit: 800,
  queen: 20000,
  // Chroma board
  crystal: 150,
  glow: 3000,
  orbit: 1200,
  reactor: 2500,
  prism: 400,
  // space board
  asteroid: 120,
  moon: 400,
  star: 1000,
  comet: 3000,
  warp: 5000,
};

// How long one event takes at least, in seconds per ball in play: the server checks the reported events
// against the time of the level with it (a bumper can fire many times a second, a ramp needs its ride). Each
// value stays well below the shortest time the game allows between two such events of one ball.
export const MIN_SECONDS = {
  sling: 0.08,
  lane: 0.25,
  mult: 0.75,
  bumper: 0.04,
  drop: 0.15,
  bank: 0.6,
  roach: 0.5,
  mosquito: 0.3,
  ramp: 0.9, // the ride takes 1.3 s
  scoop: 0.75, // held for 1.1 s
  multiball: 0.75,
  queenHit: 0.1,
  queen: 2,
  crystal: 0.04,
  glow: 0.3,
  orbit: 0.8,
  reactor: 0.8, // held for 1.2 s
  prism: 0.15,
  asteroid: 0.05,
  moon: 0.08,
  star: 0.25,
  comet: 1,
  warp: 0.8, // held for 1.2 s
};

export const MAX_MULT = 5;
export const CLEAR_BONUS = { base: 5000, perLevel: 2500 };
export const PERFECT_BONUS = 5000;

export const eventKey = (type, mult) => `${type}x${Math.min(Math.max(mult, 1), MAX_MULT)}`;

export function parseKey(key) {
  const m = /^([a-zA-Z]+)x([1-9])$/.exec(key);
  if (!m || !(m[1] in VALUES) || Number(m[2]) > MAX_MULT) return null;
  return { type: m[1], mult: Number(m[2]) };
}

export const eventScore = (type, mult) => VALUES[type] * mult;

export const clearBonus = (level, lost) => CLEAR_BONUS.base + CLEAR_BONUS.perLevel * level + (lost === 0 ? PERFECT_BONUS : 0);

export function newLevelStats(level) {
  return { level, events: {}, lost: 0, cleared: false };
}

// Record an event; returns its points
export function recordEvent(stats, type, mult) {
  const key = eventKey(type, mult);
  stats.events[key] = (stats.events[key] ?? 0) + 1;
  return eventScore(type, Math.min(mult, MAX_MULT));
}

// Number of events whose type is in types (all multipliers together)
export function countEvents(stats, ...types) {
  let n = 0;
  for (const [key, count] of Object.entries(stats.events)) {
    const e = parseKey(key);
    if (e && types.includes(e.type)) n += count;
  }
  return n;
}

// Score in the game (without the completion bonus) – counts for goals of the type "points"
export function playScore(stats) {
  let score = 0;
  for (const [key, count] of Object.entries(stats.events)) {
    const e = parseKey(key);
    if (e) score += eventScore(e.type, e.mult) * count;
  }
  return score;
}

export const levelScore = (stats) => playScore(stats) + (stats.cleared ? clearBonus(stats.level, stats.lost) : 0);

export const newRun = () => ({ levels: [], current: null });

// Score of the whole game: completed levels plus the current one
export const runScore = (run) => [...run.levels, run.current].filter(Boolean).reduce((sum, s) => sum + levelScore(s), 0);
