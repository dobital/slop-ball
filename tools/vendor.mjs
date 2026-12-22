// Copies Phaser from node_modules to vendor/ so index.html can load without a bundler/CDN.
import { mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'vendor'), { recursive: true });
copyFileSync(join(root, 'node_modules/phaser/dist/phaser.min.js'), join(root, 'vendor/phaser.min.js'));
console.log('vendor/phaser.min.js aktualisiert');
