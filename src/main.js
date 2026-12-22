// Entry point: starts the game (start.js) as soon as its area has its final size. The web app from the iPhone
// home screen starts screen-high and gets smaller shortly afterwards; with the size at load time the picture
// would have edges otherwise. In the browser it starts at once (from Starbugs).
const STANDALONE = navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;
const QUIET = 200; // ms without a size change after a change
const MAX_WAIT = 1500; // ms at most, even if nothing changes

function settled() {
  if (!STANDALONE) return Promise.resolve();
  const el = document.getElementById('game');
  const size = () => `${el.clientWidth}x${el.clientHeight}`;
  return new Promise((resolve) => {
    const t0 = performance.now();
    let last = size();
    let changed = 0;
    const tick = () => {
      const now = performance.now();
      const s = size();
      if (s !== last) {
        last = s;
        changed = now;
      }
      if ((changed && now - changed > QUIET) || now - t0 > MAX_WAIT) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

settled().then(() => import('./start.js'));
