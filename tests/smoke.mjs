// Automatic run in headless Chromium (after Starbugs): the bot plays a few levels, the pause menu in between,
// at the end game over with an entry in the leaderboard. Screenshots go to test-output/.
// Usage: npm run smoke [-- --levels=3 --level=5 --speed=3 --portrait --mortal --renderer=webgl]
//        npm run smoke -- --url=http://localhost:8080 --online --levels=2   (against PHP in Docker)
import { chromium } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../tools/server.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORTRAIT = process.argv.includes('--portrait');
const out = join(root, PORTRAIT ? 'test-output-portrait' : 'test-output');
const arg = (name, def) => {
  const a = process.argv.find((x) => x.startsWith(`--${name}=`));
  return a ? a.split('=')[1] : def;
};
const SPEED = Number(arg('speed', 3));
const PORT = Number(arg('port', PORTRAIT ? 8134 : 8133));
const LEVELS = Number(arg('levels', 3));
const START = Number(arg('level', 1));
const TIMEOUT = Number(arg('timeout', 600)) * 1000;
const RENDERER = arg('renderer', 'canvas');
const MORTAL = process.argv.includes('--mortal');
const URL_BASE = arg('url', '');
const ONLINE = process.argv.includes('--online');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const errors = [];
let server;
let browser;
let ok = false;
const t0 = Date.now();
const log = (s) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s] ${s}`);

try {
  if (!URL_BASE) server = await startServer(PORT);
  browser = await chromium.launch({
    headless: true,
    args: ['--disable-dev-shm-usage', '--mute-audio', ...(RENDERER === 'canvas' ? [] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])],
  });
  const page = await browser.newPage({ viewport: PORTRAIT ? { width: 390, height: 844 } : { width: 1280, height: 720 }, deviceScaleFactor: PORTRAIT ? 2 : 1 });
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  const base = URL_BASE || `http://127.0.0.1:${PORT}`;
  const q = [`selftest`, `speed=${SPEED}`, `level=${START}`, 'lang=de', RENDERER === 'canvas' && 'canvas', MORTAL && 'mortal', ONLINE && 'online', PORTRAIT && 'portrait&touch'].filter(Boolean).join('&');
  await page.goto(`${base}/?${q}`);
  const status = () => page.evaluate(() => window.__slop);
  const shot = (name) => page.screenshot({ path: join(out, `${name}.png`) });
  const until = async (fn, what, ms = TIMEOUT) => {
    const end = Date.now() + ms;
    for (;;) {
      const s = await status();
      if (s && fn(s)) return s;
      if (errors.length) throw new Error(errors.join('\n'));
      if (Date.now() > end) throw new Error(`Zeitüberschreitung: ${what} (${JSON.stringify(s)})`);
      await page.waitForTimeout(250);
    }
  };

  await until((s) => s.scene === 'Title', 'Titelbild', 60000);
  await page.waitForTimeout(500);
  await shot('01-title');
  log('Titelbild');
  for (let n = START; n < START + LEVELS; n++) {
    await until((s) => s.milestones.includes(`level${n}`), `Level ${n}`);
    await page.waitForTimeout(700);
    await shot(`${String(n).padStart(2, '0')}-a-intro`);
    await page.waitForTimeout(5000);
    await shot(`${String(n).padStart(2, '0')}-b-play`);
    if (n === START) {
      // Pause menu
      await page.keyboard.press('p');
      await until((s) => s.paused, 'Pause');
      await shot(`${String(n).padStart(2, '0')}-c-pause`);
      await page.keyboard.press('Escape');
      await until((s) => !s.paused, 'Weiter');
    }
    const s = await until((x) => x.milestones.includes(`clear${n}`) || x.milestones.includes('gameover'), `Level ${n} geschafft`);
    if (s.milestones.includes('gameover')) break;
    await page.waitForTimeout(400);
    await shot(`${String(n).padStart(2, '0')}-d-clear`);
    log(`Level ${n} geschafft`);
    // displayed score = score according to logic/scoring.js
    await page.waitForTimeout(1500);
    const [shown, expected] = await page.evaluate(async () => {
      const { runScore } = await import('/src/logic/scoring.js');
      const hud = window.__game.scene.getScene('Hud');
      return [hud.scoreTarget, runScore(window.__game.registry.get('state').run)];
    });
    if (shown !== expected) throw new Error(`Punkte: angezeigt ${shown}, gerechnet ${expected}`);
  }
  // Bring about the end (the bot is invulnerable in the self-test)
  await page.waitForFunction(() => window.__slop.scene === 'GameOver' || window.__game.scene.getScene('Game')?.table?.state === 'play', null, { timeout: 60000 });
  await page.evaluate(() => {
    const t = window.__game.scene.getScene('Game')?.table;
    if (!t || window.__slop.scene === 'GameOver' || t.state === 'over') return;
    t.invulnerable = false;
    t.ballsLeft = 1;
    t.ballLost();
  });
  const end = await until((s) => s.scene === 'GameOver' && s.done, 'Game Over mit Bestenliste', 60000);
  await page.waitForTimeout(600);
  await shot('99-gameover');
  log(`Game Over: ${end.score} Punkte${ONLINE ? `, online: ${JSON.stringify(end.online)}` : ''}`);
  if (ONLINE && !end.online?.rank) throw new Error(`Online-Bestenliste hat das Spiel nicht angenommen: ${JSON.stringify(end.online)}`);
  const fps = await page.evaluate(() => window.__game.loop.actualFps);
  log(`Bildrate am Ende: ${fps.toFixed(0)} FPS`);
  if (errors.length) throw new Error(errors.join('\n'));
  ok = true;
} catch (e) {
  console.error(`FEHLER: ${e.message}`);
} finally {
  await browser?.close();
  server?.close();
}
console.log(ok ? `Smoketest bestanden – Screenshots in ${out}` : 'Smoketest fehlgeschlagen');
process.exit(ok ? 0 : 1);
