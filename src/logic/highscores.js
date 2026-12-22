// High score tables (pure, taken from Starbugs) + storage in localStorage (with safeguards). Entries: { name,
// score, date, level, victory } with the date as ISO text and the level reached; the default entries and older
// entries have no date or no level. Besides the all-time list there is one of its own for the last 24 hours –
// after all, the leaderboard only keeps the top five.
export const MAX_ENTRIES = 5;
export const DAY_MS = 24 * 3600 * 1000;
const KEY = 'slopball.highscores.v1';
const DAY_KEY = 'slopball.highscores.day.v1';

export const DEFAULT_SCORES = [
  { name: 'MULTIBALL', score: 250000 },
  { name: 'JACKPOT', score: 150000 },
  { name: 'ROLLOVER', score: 90000 },
  { name: 'BUMPER', score: 45000 },
  { name: 'TILT', score: 15000 },
];

export function qualifies(list, score) {
  return score > 0 && (list.length < MAX_ENTRIES || score > list[list.length - 1].score);
}

export function insertScore(list, name, score, { date = new Date().toISOString(), level, victory = false } = {}) {
  const entry = { name, score, date, ...(level && { level, victory }) };
  return [...list, entry].sort((a, b) => b.score - a.score).slice(0, MAX_ENTRIES);
}

function read(key, storage) {
  try {
    const raw = storage?.getItem(key);
    const list = raw ? JSON.parse(raw) : null;
    const ok = (e) => typeof e.name === 'string' && Number.isFinite(e.score) && (e.date === undefined || typeof e.date === 'string') && (e.level === undefined || Number.isFinite(e.level));
    if (Array.isArray(list) && list.every(ok)) return list;
  } catch {
    // storage not available – then the default applies
  }
  return null;
}

function write(key, list, storage) {
  try {
    storage?.setItem(key, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function loadScores(storage = globalThis.localStorage) {
  return read(KEY, storage) ?? [...DEFAULT_SCORES];
}

export function saveScores(list, storage = globalThis.localStorage) {
  return write(KEY, list, storage);
}

// Entries of the last 24 hours (without a date nothing counts)
export function recentScores(list, now = Date.now()) {
  return list.filter((e) => now - Date.parse(e.date) < DAY_MS);
}

export function loadDayScores(storage = globalThis.localStorage, now = Date.now()) {
  return recentScores(read(DAY_KEY, storage) ?? [], now);
}

export function saveDayScores(list, storage = globalThis.localStorage) {
  return write(DAY_KEY, list, storage);
}
