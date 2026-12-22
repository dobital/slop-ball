// State of a game across all levels (without Phaser, so it is testable).
import { newRun } from './scoring.js';

export const START_BALLS = 3;
export const MAX_BALLS_LEFT = 5;

// level > 1: start at a chosen level (only in the portal with an account, see TitleScene)
export function newGameState(level = 1) {
  return {
    level,
    startLevel: level,
    score: 0,
    balls: START_BALLS,
    run: newRun(), // what the score is made of (logic/scoring.js)
  };
}
