// Create the app icons (assets/icons/icon-180/192/512.png) with the game's drawing code (drawIcon in
// src/gfx/textures.js) in headless Chromium. Usage: npm run icons
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'assets/icons');
mkdirSync(dir, { recursive: true });
const PORT = 8127;

const server = await startServer(PORT);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  // an empty page of the same origin (404) so the modules load without starting the game
  await page.goto(`http://127.0.0.1:${PORT}/leer`);
  for (const size of [180, 192, 512]) {
    const url = await page.evaluate(async (size) => {
      const { drawIcon } = await import('/src/gfx/textures.js');
      const c = document.createElement('canvas');
      c.width = c.height = size;
      drawIcon(c.getContext('2d'), size);
      return c.toDataURL('image/png');
    }, size);
    writeFileSync(join(dir, `icon-${size}.png`), Buffer.from(url.split(',')[1], 'base64'));
    console.log(`assets/icons/icon-${size}.png`);
  }
} finally {
  await browser.close();
  server.close();
}
