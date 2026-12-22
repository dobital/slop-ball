// The nine levels (without Phaser): the three boards in turn – Starbugs, Chroma, space – and in every round
// harder goals, a steeper table (gravity in world units/s²), a shorter ball save (seconds after the launch in
// which a lost ball comes back) and on the space board more planets and a hungrier black hole.
import { countEvents, playScore } from './scoring.js';

export const BOARDS = ['bugs', 'chroma', 'cosmos'];

// Goals: squashed bugs, the bug queen, lit crystals, collected stars, planets through the wormhole, points
export const GOAL_TYPES = ['bugs', 'queen', 'crystals', 'stars', 'warp', 'points'];

// At most this many balls (planets) are in play at the same time on a board – the server needs it for the check
export const MAX_BALLS = { bugs: 3, chroma: 2, cosmos: 6 };

// Balls in play: one at the start (the space board: as many planets as the level has); every multiball
// (comet) can bring more, up to MAX_BALLS. The server checks the time of a level against it.
export const EXTRA_BALLS = { bugs: ['multiball', 2], chroma: ['multiball', 1], cosmos: ['comet', 1] };

export function maxParallel(def, stats) {
  const [type, per] = EXTRA_BALLS[def.board];
  return Math.min(MAX_BALLS[def.board], (def.planets ?? 1) + per * countEvents(stats, type));
}

// Targets that need a while to come back: [how many there are at once, seconds at least until one is back].
// The boards use these times; the server checks with them how often a target can have been hit in a level.
export const RESPAWN = { roach: [1, 4], mosquito: [2, 2.5], star: [3, 3], comet: [1, 14] };

// Scoring events that exist on each board (the server rejects others)
export const BOARD_EVENTS = {
  bugs: ['sling', 'lane', 'mult', 'bumper', 'drop', 'bank', 'roach', 'mosquito', 'ramp', 'scoop', 'multiball', 'queenHit', 'queen'],
  chroma: ['sling', 'lane', 'mult', 'crystal', 'glow', 'orbit', 'reactor', 'prism', 'multiball'],
  cosmos: ['mult', 'asteroid', 'moon', 'star', 'comet', 'warp'],
};

export const LEVELS = [
  { board: 'bugs', goal: { type: 'bugs', n: 10 }, gravity: 1250, ballSave: 12 },
  { board: 'chroma', goal: { type: 'crystals', n: 3 }, gravity: 1300, ballSave: 12, charge: 1200 },
  { board: 'cosmos', goal: { type: 'stars', n: 6 }, ballSave: 12, planets: 2, pull: 1 },
  { board: 'bugs', goal: { type: 'bugs', n: 20 }, gravity: 1400, ballSave: 10 },
  { board: 'chroma', goal: { type: 'crystals', n: 5 }, gravity: 1400, ballSave: 10, charge: 2000 },
  { board: 'cosmos', goal: { type: 'stars', n: 10 }, ballSave: 10, planets: 2, pull: 1.15 },
  { board: 'bugs', goal: { type: 'queen', n: 1 }, gravity: 1500, ballSave: 8, queen: 14 },
  { board: 'chroma', goal: { type: 'crystals', n: 6 }, gravity: 1500, ballSave: 8, charge: 3000 },
  { board: 'cosmos', goal: { type: 'warp', n: 4 }, ballSave: 8, planets: 3, pull: 1.3 },
];
export const MAX_LEVEL = LEVELS.length;
export const ROUND = BOARDS.length;

export const levelDef = (n) => LEVELS[Math.max(1, Math.min(MAX_LEVEL, n)) - 1];
export const roundOf = (n) => Math.ceil(n / ROUND);
// after each round (all three boards) there is an extra ball
export const roundDone = (n) => n % ROUND === 0 && n < MAX_LEVEL;

export function goalProgress(goal, stats) {
  switch (goal.type) {
    case 'bugs':
      return countEvents(stats, 'drop', 'roach', 'mosquito');
    case 'queen':
      return countEvents(stats, 'queen');
    case 'crystals':
      return countEvents(stats, 'glow');
    case 'stars':
      return countEvents(stats, 'star');
    case 'warp':
      return countEvents(stats, 'warp');
    case 'points':
      return playScore(stats);
    default:
      return 0;
  }
}

export const goalDone = (goal, stats) => goalProgress(goal, stats) >= goal.n;
