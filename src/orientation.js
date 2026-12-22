// On touch devices (after Starbugs): if the orientation doesn't match the layout chosen at startup (portrait
// or landscape), "Please rotate device" appears and the game rests. If no game is running at the moment, the
// page reloads instead so the matching layout applies – at most twice a minute.
import { TOUCH, PORTRAIT, viewSize } from './config.js';
import { t } from './i18n/index.js';
import { Sfx } from './audio/Sfx.js';

const IN_GAME = ['Game', 'Hud', 'GameOver'];
const SETTLE = 300;
const RELOADS = 'slopball-layout-reloads';

function reloadOnce() {
  try {
    const recent = JSON.parse(sessionStorage.getItem(RELOADS) || '[]').filter((x) => Date.now() - x < 60000);
    if (recent.length >= 2) return false;
    sessionStorage.setItem(RELOADS, JSON.stringify([...recent, Date.now()]));
  } catch {
    // without storage, rather reload once too often than never
  }
  window.location.reload();
  return true;
}

export function watchOrientation(game) {
  const el = typeof document !== 'undefined' && document.getElementById('rotate');
  if (!TOUCH || !el) return;
  let asleep = false;
  let timer = null;
  const check = () => {
    if (document.hidden) return;
    const [w, h] = viewSize();
    if (w < 100 || h < 100) return;
    const wrong = h > w * 1.05 !== PORTRAIT;
    const playing = IN_GAME.some((k) => game.scene.isActive(k) || game.scene.isPaused(k));
    if (wrong && !playing && reloadOnce()) return;
    el.textContent = t(PORTRAIT ? 'rotate.portrait' : 'rotate.landscape');
    el.hidden = !wrong;
    if (wrong && !asleep) {
      asleep = true;
      game.loop.sleep();
      Sfx.suspend();
    } else if (!wrong && asleep) {
      asleep = false;
      game.loop.wake();
      Sfx.resume();
    }
  };
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(check, SETTLE);
  };
  window.addEventListener('resize', later);
  window.addEventListener('orientationchange', later);
  document.addEventListener('visibilitychange', later);
  check();
}
