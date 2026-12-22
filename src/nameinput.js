// Name entry on touch devices (taken from Starbugs): a real input field with an OK button over the canvas (a
// tap into the field opens the phone keyboard). Both are HTML elements: Safari shifts the page while the
// keyboard is open, and a button drawn in Phaser then didn't always register. Field (x, y) and button (x,
// buttonY) sit at game coordinates and follow the canvas every frame – when the keyboard opens, iOS (above
// all in the web app) shifts the view without a matching event. Phaser doesn't capture any keys meanwhile.
// "Done"/Enter on the keyboard submits too. When the scene is left, everything disappears.
export function createNameInput(scene, { x, y, width, size, placeholder, maxLength, filter, onChange, onSubmit, button }) {
  const canvas = scene.game.canvas;
  const form = document.createElement('form');
  form.style.cssText = 'position:fixed;inset:0;z-index:5;margin:0;pointer-events:none;';
  const font = 'font-family:Orbitron,sans-serif;font-weight:900;box-sizing:border-box;margin:0;padding:0;outline:none;pointer-events:auto;';

  const el = document.createElement('input');
  Object.assign(el, { type: 'text', maxLength, placeholder, autocomplete: 'off', spellcheck: false });
  el.setAttribute('autocapitalize', 'characters');
  el.setAttribute('autocorrect', 'off');
  el.setAttribute('enterkeyhint', 'done');
  el.style.cssText =
    `position:absolute;text-align:center;${font}color:#ffd166;background:rgba(5,6,15,0.92);` +
    'border:2px solid #5ef3ff;border-radius:10px;user-select:text;-webkit-user-select:text;touch-action:auto;';

  const ok = document.createElement('button');
  ok.type = 'submit';
  ok.textContent = button.label;
  ok.style.cssText =
    `position:absolute;${font}color:#f1f3ff;background:rgba(18,22,58,0.95);` +
    'border:3px solid #5ef3ff;border-radius:12px;touch-action:manipulation;-webkit-tap-highlight-color:transparent;';

  // Position relative to the form (same reference area as the canvas) – only write when it changes
  let last = '';
  const place = () => {
    const c = canvas.getBoundingClientRect();
    const f = form.getBoundingClientRect();
    const r = { left: c.left - f.left, top: c.top - f.top, width: c.width };
    const key = `${r.left},${r.top},${r.width}`;
    if (key === last) return;
    last = key;
    const s = r.width / scene.scale.width;
    Object.assign(el.style, {
      left: `${r.left + (x - width / 2) * s}px`,
      top: `${r.top + (y - size * 0.8) * s}px`,
      width: `${width * s}px`,
      height: `${size * 1.6 * s}px`,
      fontSize: `${size * s}px`,
    });
    Object.assign(ok.style, {
      left: `${r.left + (x - button.width / 2) * s}px`,
      top: `${r.top + (button.y - button.height / 2) * s}px`,
      width: `${button.width * s}px`,
      height: `${button.height * s}px`,
      fontSize: `${button.size * s}px`,
    });
  };
  place();
  form.append(el, ok);
  document.body.appendChild(form);

  const keyboard = scene.input.keyboard?.manager;
  if (keyboard) keyboard.enabled = false;
  el.addEventListener('input', () => {
    const v = filter(el.value);
    if (v !== el.value) el.value = v;
    onChange(v);
  });
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    onSubmit();
  });
  let gone = false;
  const follow = () => {
    if (gone) return;
    place();
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);

  const destroy = () => {
    if (gone) return;
    gone = true;
    el.blur();
    form.remove();
    if (keyboard) keyboard.enabled = true;
    // Safari has shifted the page for the keyboard: back, and Phaser measures the canvas again
    window.scrollTo(0, 0);
    scene.scale.updateBounds();
  };
  scene.events.once('shutdown', destroy);
  return { el, destroy };
}
