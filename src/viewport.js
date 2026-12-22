// Taps should land where the finger is (from Starbugs). Phaser remembers the position of the canvas on the
// page and converts finger positions with it. But Safari on the iPhone shifts the page, e.g. for the keyboard
// during name entry, and doesn't always shift it all the way back. So: measure the position anew before every
// touch and shift a displaced page back as soon as no input field is open any more.
export function keepTapsAligned(game) {
  const measure = () => game.scale.updateBounds();
  // Window in the capture phase: runs before Phaser's own listeners on the canvas
  for (const type of ['touchstart', 'pointerdown', 'mousedown']) window.addEventListener(type, measure, { capture: true, passive: true });
  const settle = () => {
    if (document.activeElement?.tagName !== 'INPUT' && (window.scrollX || window.scrollY)) window.scrollTo(0, 0);
    measure();
  };
  window.addEventListener('scroll', settle, { passive: true });
  window.visualViewport?.addEventListener('resize', settle);
  window.visualViewport?.addEventListener('scroll', settle);
}
