// Release-ready version in dist/ (from Starbugs): the game as one minified file (game.js) without developer
// switches, plus index.html, manifest, fonts, icons, Phaser and the PHP API of the online leaderboard with
// freshly generated game data. dist/ is uploaded as a whole.
// Usage: npm run build
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGameData } from './gamedata.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

// Bundle the game: IIFE so nothing is reachable from outside (console);
// __DEV__ = false switches off level choice, bot, speed and window.__game.
const result = await build({
  entryPoints: [join(root, 'src/main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  define: { __DEV__: 'false' },
  legalComments: 'none',
  write: false,
  logLevel: 'warning',
});
const code = result.outputFiles[0].contents;
await writeFile(join(dist, 'game.js'), code);
// Version id against outdated files in the browser cache
const version = createHash('sha256').update(code).digest('hex').slice(0, 10);

const html = await readFile(join(root, 'index.html'), 'utf8');
const script = '<script type="module" src="src/main.js"></script>';
if (!html.includes(script)) throw new Error(`index.html: ${script} nicht gefunden`);
await writeFile(join(dist, 'index.html'), html.replace(script, `<script src="game.js?v=${version}"></script>`));

await cp(join(root, 'assets'), join(dist, 'assets'), { recursive: true });
await cp(join(root, 'manifest.webmanifest'), join(dist, 'manifest.webmanifest'));
await mkdir(join(dist, 'vendor'), { recursive: true });
await cp(join(root, 'vendor/phaser.min.js'), join(dist, 'vendor/phaser.min.js'));
// Online leaderboard: PHP files (without the local config.php) and freshly generated game data
await cp(join(root, 'api'), join(dist, 'api'), {
  recursive: true,
  filter: (src) => !/[\\/]api[\\/](config\.php|gamedata\.json)$/.test(src),
});
await writeFile(join(dist, 'api/gamedata.json'), `${JSON.stringify(buildGameData())}\n`);

const kb = (n) => `${Math.round(n / 1024)} KB`;
console.log(`dist/ fertig: game.js ${kb(code.length)} (Version ${version}) – den Inhalt von dist/ hochladen`);
