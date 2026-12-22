// Controller (without Phaser, taken from Starbugs): detects the model from the browser's device id and
// translates buttons and axes into a uniform state. With the standard mapping the buttons are fixed by their
// position (0 bottom, 1 right, 2 left, 3 top, 4/5 shoulders, 6/7 triggers, 8 select, 9 start, 12–15 d-pad) –
// also on Nintendo, where A is on the right and B at the bottom. Without the standard mapping (some browsers
// and new controllers) a simple fallback mapping applies. In the game the shoulder and trigger buttons (and
// the d-pad or stick to the side) work the flippers; confirm or down draws the plunger.

export const DEADZONE = 0.2;
// from this deflection on the stick counts as a direction in menus
const NAV_TILT = 0.5;

// Model: 'xbox' | 'playstation' | 'nintendo' | 'generic' – by vendor id (Chrome: "Vendor: 054c", Firefox:
// "054c-0ce6-…" or without the leading zero) or by name (Safari)
export function padFamily(id = '') {
  const s = id.toLowerCase();
  const vendor = (v) => new RegExp(`(^|[^0-9a-f])0?${v}([^0-9a-f]|$)`).test(s);
  if (vendor('45e') || /xbox|xinput|x-box/.test(s)) return 'xbox';
  if (vendor('54c') || /dualsense|dualshock|playstation|wireless controller/.test(s)) return 'playstation';
  if (vendor('57e') || /nintendo|pro controller|joy-?con/.test(s)) return 'nintendo';
  return 'generic';
}

// Button names per model (for hints)
export const PAD_LABELS = {
  xbox: { confirm: 'A', back: 'B', alt: 'X', start: 'MENU', select: 'VIEW' },
  playstation: { confirm: '✕', back: '◯', alt: '□', start: 'OPTIONS', select: 'SHARE' },
  nintendo: { confirm: 'A', back: 'B', alt: 'Y', start: '+', select: '−' },
  generic: { confirm: 'A', back: 'B', alt: 'X', start: 'START', select: 'SELECT' },
};

// Round dead zone: small deflections don't count, above it the range is rescaled to 0…1.
export function deadzone(x, y, dz = DEADZONE) {
  const len = Math.hypot(x, y);
  if (len < dz) return { x: 0, y: 0 };
  const k = Math.min(1, (len - dz) / (1 - dz)) / len;
  return { x: x * k, y: y * k };
}

// D-pad as a "hat" axis (fallback mapping): -1 up, then clockwise in steps of 2/7, released outside -1…1
function hat(v) {
  const none = { up: false, down: false, left: false, right: false };
  if (typeof v !== 'number' || v < -1.01 || v > 1.01) return none;
  const k = Math.round((v + 1) * 3.5) % 8;
  return { up: [7, 0, 1].includes(k), right: [1, 2, 3].includes(k), down: [3, 4, 5].includes(k), left: [5, 6, 7].includes(k) };
}

// raw: the browser's gamepad (or an imitation with mapping, buttons, axes); family: model (padFamily)
export function readPad(raw, family = 'generic') {
  const btn = (i) => {
    const b = raw.buttons[i];
    return !!b && (b.pressed || (b.value ?? 0) > 0.5);
  };
  const axis = (i) => raw.axes[i] ?? 0;
  const stick = deadzone(axis(0), axis(1));
  const standard = raw.mapping === 'standard';
  let dpad;
  let face;
  if (standard) {
    dpad = { up: btn(12), down: btn(13), left: btn(14), right: btn(15) };
    // Nintendo: A on the right (1), B at the bottom (0) – otherwise the bottom button confirms
    const [confirm, back] = family === 'nintendo' ? [btn(1), btn(0)] : [btn(0), btn(1)];
    face = { confirm, back, alt: btn(2), start: btn(9), select: btn(8) };
  } else {
    dpad = raw.buttons.length > 15 ? { up: btn(12), down: btn(13), left: btn(14), right: btn(15) } : hat(raw.axes[9]);
    face = { confirm: btn(0) || btn(1), back: btn(2), alt: btn(3), start: btn(9), select: btn(8) };
  }
  // any button except the d-pad (for starting)
  let button = false;
  for (let i = 0; i < raw.buttons.length; i++) if (!(standard && i >= 12 && i <= 15)) button ||= btn(i);
  return {
    stick,
    dpad,
    up: dpad.up || stick.y < -NAV_TILT,
    down: dpad.down || stick.y > NAV_TILT,
    left: dpad.left || stick.x < -NAV_TILT,
    right: dpad.right || stick.x > NAV_TILT,
    ...face,
    // flippers: shoulder and trigger buttons, d-pad or a stick clearly tilted to the side
    flipL: btn(4) || btn(6) || dpad.left || (stick.x < -0.6 && -stick.x > Math.abs(stick.y)),
    flipR: btn(5) || btn(7) || dpad.right || (stick.x > 0.6 && stick.x > Math.abs(stick.y)),
    // plunger: confirm or down
    plunge: face.confirm || dpad.down || (stick.y > 0.6 && stick.y > Math.abs(stick.x)),
    button,
  };
}

// Repeat while held (menus): at once when pressed, again after `first` ms,
// then every `next` ms. Returns a function (held, elapsed ms) → trigger now?
export function repeater(first = 350, next = 120) {
  let wait = -1;
  return (held, dtMs) => {
    if (!held) {
      wait = -1;
      return false;
    }
    if (wait < 0) {
      wait = first;
      return true;
    }
    wait -= dtMs;
    if (wait > 0) return false;
    wait += next;
    return true;
  };
}
