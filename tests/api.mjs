// Check the online leaderboard from outside (from Starbugs): blocked files, error cases and forgery attempts
// must be rejected, an honest (short) game is accepted.
// Usage: npm run test:api -- --url=http://localhost:8080   (Docker, see tools/docker-compose.yml)
// Caution: enters a test entry "APITEST" into the leaderboard – don't run it against the real server, except
// with --readonly (then only blocks and error cases without an entry).
const arg = (name, def) => process.argv.find((x) => x.startsWith(`--${name}=`))?.split('=')[1] ?? def;
const BASE = arg('url', 'http://localhost:8080').replace(/\/$/, '');
const READONLY = process.argv.includes('--readonly');

let failed = 0;
const check = (ok, name, detail = '') => {
  console.log(`${ok ? 'ok     ' : 'FEHLER '}${name}${ok || !detail ? '' : ` – ${detail}`}`);
  if (!ok) failed++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(file, body, method = body ? 'POST' : 'GET') {
  const res = await fetch(`${BASE}/api/${file}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, ...data };
}
const stats = (level, events = {}, lost = 0) => ({ level, events, lost });

// Blocked files
for (const f of ['gamedata.json', 'config.sample.php', 'schema.sql', 'lib/validate.php', 'lib/db.php', 'lib/http.php']) {
  const res = await fetch(`${BASE}/api/${f}`);
  check(res.status === 403, `gesperrt: api/${f}`, `HTTP ${res.status}`);
}

// Reading and error cases
const top = await api('scores.php');
check(top.status === 200 && top.ok && Array.isArray(top.scores) && Array.isArray(top.day), 'Bestenlisten lesbar (aller Zeiten und 24 Stunden)', JSON.stringify(top));
check((await api('start.php', undefined, 'GET')).status === 405, 'start.php nur per POST');
check((await api('start.php', '{kaputt')).status === 400, 'kaputtes JSON → 400');
check((await api('level.php', { run: 'x'.repeat(32), stats: stats(1) })).status === 400, 'ungültige Spielkennung → 400');
check((await api('level.php', { run: 'a'.repeat(32), stats: stats(1) })).error === 'run', 'unbekanntes Spiel → abgelehnt');

if (!READONLY) {
  // Level reported too fast: the game is rejected, the later submission too
  let run = (await api('start.php', {})).run;
  check(typeof run === 'string', 'Spiel anmelden');
  const fast = await api('level.php', { run, stats: stats(1, { dropx1: 10, rampx1: 10 }) });
  check(fast.status === 422 && fast.error === 'implausible', 'Level 1 nach Sekunden gemeldet → abgelehnt', JSON.stringify(fast));
  const after = await api('submit.php', { run, name: 'APITEST', partial: stats(2) });
  check(after.status === 422, 'abgelehntes Spiel kann nichts mehr eintragen', JSON.stringify(after));

  // Wrong level, victory without levels, invalid name, invented bank bonus
  run = (await api('start.php', {})).run;
  check((await api('level.php', { run, stats: stats(2) })).error === 'implausible', 'Level 2 vor Level 1 → abgelehnt');
  run = (await api('start.php', {})).run;
  check((await api('submit.php', { run, name: 'APITEST', partial: null })).error === 'implausible', 'Sieg ohne gemeldete Level → abgelehnt');
  run = (await api('start.php', {})).run;
  check((await api('submit.php', { run, name: '<b>X</b>', partial: stats(1) })).error === 'name', 'ungültiger Name → abgelehnt');
  await wait(1200);
  const cheat = await api('submit.php', { run, name: 'APITEST', partial: stats(1, { dropx1: 4, bankx1: 3 }) });
  check(cheat.error === 'implausible', 'Bankbonus ohne abgeräumte Ziele im angebrochenen Level → abgelehnt', JSON.stringify(cheat));
  run = (await api('start.php', {})).run;
  await wait(1200);
  const foreign = await api('submit.php', { run, name: 'APITEST', partial: stats(1, { starx1: 1 }) });
  check(foreign.error === 'implausible', 'Stern auf dem Käfer-Tisch → abgelehnt', JSON.stringify(foreign));

  // Honest short game: game over after a little more than a second with one bumper hit
  run = (await api('start.php', {})).run;
  await wait(1200);
  const honest = await api('submit.php', { run, name: 'APITEST', partial: stats(1, { bumperx1: 1 }, 3) });
  check(honest.ok && honest.score === 100 && honest.rank >= 1, 'ehrliches kurzes Spiel wird angenommen', JSON.stringify(honest));
  check(honest.scores?.some((e) => e.name === 'APITEST' && /^\d{4}-\d\d-\d\dT/.test(e.date)) || honest.rank > 10, 'Eintrag mit Datum in der Liste');
  check(honest.day?.some((e) => e.name === 'APITEST' && e.level === 1), 'Eintrag mit Level in der Liste der letzten 24 Stunden', JSON.stringify(honest.day));
  const twice = await api('submit.php', { run, name: 'APITEST', partial: stats(1) });
  check(twice.error === 'run', 'zweite Einsendung desselben Spiels → abgelehnt', JSON.stringify(twice));
}

console.log(failed ? `\n${failed} Fehler` : '\nalle API-Prüfungen bestanden');
process.exit(failed ? 1 : 0);
