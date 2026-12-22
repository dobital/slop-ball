// Game start: Phaser configuration and scene list. Loaded by main.js as soon as the game's area has its final
// size – only here (config.js) are layout and canvas size fixed.
import { SCREEN, FLAGS, DEV } from './config.js';
import { Pad } from './pad.js';
import { keepTapsAligned } from './viewport.js';
import { watchOrientation } from './orientation.js';
import { BootScene } from './scenes/BootScene.js';
import { BackdropScene } from './scenes/BackdropScene.js';
import { TitleScene } from './scenes/TitleScene.js';
import { GameScene } from './scenes/GameScene.js';
import { HudScene } from './scenes/HudScene.js';
import { GameOverScene } from './scenes/GameOverScene.js';

const game = new Phaser.Game({
  type: FLAGS.canvas ? Phaser.CANVAS : Phaser.AUTO,
  parent: 'game',
  width: SCREEN.w,
  height: SCREEN.h,
  backgroundColor: '#05060f',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 3 }, // controller: own polling in pad.js
  audio: { noAudio: true }, // audio runs through its own WebAudio (src/audio/)
  render: { antialias: true, powerPreference: 'high-performance' },
  scene: [BootScene, BackdropScene, TitleScene, GameScene, HudScene, GameOverScene],
});

Pad.attach(game);
keepTapsAligned(game);
watchOrientation(game);

// only in development (tests, console) – the released version has no access from outside
if (DEV) window.__game = game;
