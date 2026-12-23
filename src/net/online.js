// Connection to the online leaderboard (api/*.php, taken from Starbugs). Everything runs in the background:
// if the server can't be reached (e.g. without PHP) or rejects a result, you keep playing normally and the
// leaderboard stays local. Per game: start() at the start, reportLevel() after each completed level, submit()
// on game over or victory. In the portal (games.dobital.com) me() says who is logged in.
import { FLAGS } from '../config.js';

const API = 'api/';
const TIMEOUT = 8000;
// Self-tests stay offline, except with &online (end-to-end test of the API)
const disabled = () => FLAGS.selftest && !FLAGS.online;

// Returns the JSON response with ok/status; error 'offline' if no server (or no API) answers.
async function call(file, body, tries = 1) {
  for (let i = 0; i < tries; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    try {
      const res = await fetch(API + file, {
        method: body ? 'POST' : 'GET',
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => null);
      // no JSON response (e.g. 404 page without API): treat like offline
      if (!data || typeof data !== 'object') return { ok: false, status: 0, error: 'offline' };
      return { ...data, ok: res.ok && data.ok !== false, status: res.status };
    } catch {
      // network error or timeout – one more try if possible
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, status: 0, error: 'offline' };
}

export const Online = {
  run: null, // id of the running game at the server
  player: null, // name of the player logged in to the portal when the game started, otherwise null
  failed: null, // 'offline' or the server's rejection reason
  best: null, // highest online score (for the record display)
  queue: Promise.resolve(),

  // Player logged in to the portal: { name, lang, unlocked } (unlocked = highest selectable start level),
  // otherwise null – also without the portal, which is where api/me.php doesn't exist. Waits at most wait ms.
  async me(wait = TIMEOUT) {
    if (disabled()) return null;
    const r = await Promise.race([call('me.php'), new Promise((res) => setTimeout(() => res(null), wait))]);
    if (!r?.ok || r.member !== true) return null;
    return {
      name: String(r.name ?? ''),
      lang: typeof r.lang === 'string' ? r.lang : null,
      unlocked: Number.isInteger(r.unlocked) && r.unlocked > 1 ? r.unlocked : 1,
    };
  },

  // Register a new game with the server, from level 2 only in the
  // portal with a completed level (self-tests only with &online)
  start(level = 1) {
    this.run = null;
    this.player = null;
    this.failed = null;
    if (disabled()) {
      this.failed = 'offline';
      return;
    }
    this.queue = call('start.php', level > 1 ? { level } : {}).then((r) => {
      if (r.ok && typeof r.run === 'string') {
        this.run = r.run;
        this.player = typeof r.player === 'string' && r.player ? r.player : null;
      } else this.failed = r.error ?? 'offline';
    });
  },

  // Report a completed level (the server checks time and score)
  reportLevel(stats) {
    const copy = JSON.parse(JSON.stringify(stats));
    this.queue = this.queue.then(async () => {
      if (!this.run) return;
      const r = await call('level.php', { run: this.run, stats: copy }, 2);
      if (!r.ok) {
        this.failed = r.error ?? 'error';
        this.run = null;
      }
    });
  },

  // Enter the result with a name; partial = unfinished level (on game
  // over). Returns { ok, rank, scores, day } or { ok: false, error }.
  async submit(name, partial) {
    await this.queue;
    if (!this.run) return { ok: false, error: this.failed ?? 'offline' };
    const r = await call('submit.php', { run: this.run, name, partial: partial ?? null }, 2);
    this.run = null;
    if (r.ok && Array.isArray(r.scores) && r.scores.length) this.best = r.scores[0].score;
    return r;
  },

  // Online leaderboards { scores, day } or null (offline); day (last
  // 24 hours) is missing on a server that hasn't been updated yet
  async top() {
    if (disabled()) return null;
    const r = await call('scores.php');
    if (!r.ok || !Array.isArray(r.scores)) return null;
    this.best = r.scores[0]?.score ?? 0;
    return { scores: r.scores, day: Array.isArray(r.day) ? r.day : null };
  },

  get active() {
    return !!this.run;
  },
};
