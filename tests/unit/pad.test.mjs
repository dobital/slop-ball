import { test } from 'node:test';
import assert from 'node:assert/strict';
import { padFamily, readPad, deadzone, repeater, DEADZONE } from '../../src/logic/pad.js';
import { newPick, pickStep, pickAtEnd, pickedName, NAME_CHARS } from '../../src/logic/namepick.js';

// Imitation of a browser gamepad: pressed buttons as indices, axes as a list
const pad = ({ mapping = 'standard', pressed = [], axes = [0, 0, 0, 0], count = 17 } = {}) => ({
  mapping,
  axes,
  buttons: Array.from({ length: count }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
});

test('Bauart aus der Gerätekennung (Chrome, Firefox, Safari)', () => {
  const cases = [
    ['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'xbox'],
    ['Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', 'xbox'],
    ['45e-b13-Xbox Wireless Controller', 'xbox'],
    ['xinput', 'xbox'],
    ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 'playstation'],
    ['054c-0ce6-Wireless Controller', 'playstation'],
    ['54c-9cc-Wireless Controller', 'playstation'],
    ['DUALSHOCK 4 Wireless Controller', 'playstation'],
    ['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', 'nintendo'],
    ['057e-2009-Pro Controller', 'nintendo'],
    ['Joy-Con (L/R)', 'nintendo'],
    ['8BitDo SN30 Pro (Vendor: 2dc8 Product: 6101)', 'generic'],
    ['', 'generic'],
  ];
  for (const [id, family] of cases) assert.equal(padFamily(id), family, id);
});

test('Herstellerkennung nur als ganze Zahl (keine Treffer mitten in anderen Nummern)', () => {
  assert.equal(padFamily('Gamepad (Vendor: 1045e Product: 0001)'), 'generic');
  assert.equal(padFamily('Gamepad (Vendor: 2dc8 Product: 054cd)'), 'generic');
});

test('Totzone: kleine Auslenkung zählt nicht, voll bleibt 1, Richtung bleibt erhalten', () => {
  assert.deepEqual(deadzone(0.1, -0.1), { x: 0, y: 0 });
  const full = deadzone(1, 0);
  assert.ok(Math.abs(full.x - 1) < 1e-9 && full.y === 0);
  const half = deadzone(0, -(DEADZONE + (1 - DEADZONE) / 2));
  assert.ok(Math.abs(half.y + 0.5) < 1e-9);
  const diag = deadzone(1, 1);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-9 && Math.abs(diag.x - diag.y) < 1e-9);
});

test('Standard-Belegung: untere Taste bestätigt, bei Nintendo die rechte (A liegt rechts)', () => {
  assert.equal(readPad(pad({ pressed: [0] }), 'xbox').confirm, true);
  assert.equal(readPad(pad({ pressed: [0] }), 'playstation').confirm, true);
  assert.equal(readPad(pad({ pressed: [1] }), 'xbox').back, true);
  const n = readPad(pad({ pressed: [1] }), 'nintendo');
  assert.equal(n.confirm, true);
  assert.equal(n.back, false);
  assert.equal(readPad(pad({ pressed: [0] }), 'nintendo').back, true);
  for (const f of ['xbox', 'playstation', 'nintendo']) assert.equal(readPad(pad({ pressed: [2] }), f).alt, true, f);
});

test('Flipper: Schulter- und Triggertasten, Steuerkreuz oder Stick zur Seite; Abschuss: Bestätigen oder unten', () => {
  for (const i of [4, 6, 14]) assert.equal(readPad(pad({ pressed: [i] }), 'xbox').flipL, true, `Taste ${i}`);
  for (const i of [5, 7, 15]) assert.equal(readPad(pad({ pressed: [i] }), 'xbox').flipR, true, `Taste ${i}`);
  for (const i of [0, 13]) assert.equal(readPad(pad({ pressed: [i] }), 'xbox').plunge, true, `Taste ${i}`);
  assert.equal(readPad(pad({ axes: [-0.9, 0.1, 0, 0] })).flipL, true);
  assert.equal(readPad(pad({ axes: [0.7, 0.7, 0, 0] })).flipR, false, 'schräg zählt nicht');
  assert.equal(readPad(pad({ axes: [0, 0.9, 0, 0] })).plunge, true);
  // Nintendo: A is on the right (1) and launches, B (0) doesn't
  assert.equal(readPad(pad({ pressed: [1] }), 'nintendo').plunge, true);
  assert.equal(readPad(pad({ pressed: [0] }), 'nintendo').plunge, false);
  for (const i of [8, 9]) {
    const s = readPad(pad({ pressed: [i] }));
    assert.equal(s.flipL || s.flipR || s.plunge, false, `Taste ${i}`);
  }
  const s = readPad(pad({ pressed: [9, 8] }));
  assert.equal(s.start && s.select, true);
});

test('Steuerkreuz und Stick als Richtung; „irgendeine Taste“ ohne Steuerkreuz', () => {
  const d = readPad(pad({ pressed: [12, 15] }));
  assert.deepEqual([d.up, d.down, d.left, d.right], [true, false, false, true]);
  assert.equal(d.button, false);
  const s = readPad(pad({ axes: [-0.9, 0.05, 0, 0] }));
  assert.equal(s.left, true);
  assert.equal(s.dpad.left, false);
  assert.ok(s.stick.x < -0.8 && Math.abs(s.stick.y) < 0.06);
  assert.equal(readPad(pad({ axes: [0.3, 0, 0, 0] })).right, false);
  assert.equal(readPad(pad({ pressed: [3] })).button, true);
});

test('Ersatz-Belegung ohne Standard: Stick, Hat-Achse als Steuerkreuz, Tasten 0/1 bestätigen', () => {
  const axes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 3.29];
  const raw = (v, pressed = []) => pad({ mapping: '', axes: axes.map((a, i) => (i === 9 ? v : a)), pressed, count: 14 });
  assert.equal(readPad(raw(-1)).up, true);
  assert.equal(readPad(raw(-1 + 4 / 7)).right, true);
  assert.equal(readPad(raw(1 / 7)).down, true);
  assert.equal(readPad(raw(1 - 2 / 7)).left, true);
  const diag = readPad(raw(-1 + 2 / 7));
  assert.equal(diag.up && diag.right, true);
  const idle = readPad(raw(3.29));
  assert.deepEqual([idle.up, idle.down, idle.left, idle.right], [false, false, false, false]);
  assert.equal(readPad(raw(3.29, [0])).confirm, true);
  assert.equal(readPad(raw(3.29, [1])).confirm, true);
  assert.equal(readPad(raw(3.29, [5])).flipR, true);
  assert.equal(readPad(raw(3.29, [4])).flipL, true);
});

test('Wiederholung beim Halten: sofort, nach 350 ms, dann alle 120 ms; loslassen setzt zurück', () => {
  const r = repeater(350, 120);
  const fired = [];
  for (let t = 0; t <= 700; t += 10) if (r(true, 10)) fired.push(t);
  assert.deepEqual(fired, [0, 350, 470, 590]);
  assert.equal(r(false, 10), false);
  assert.equal(r(true, 10), true);
});

test('Namenseingabe am Automaten: Buchstaben drehen, Stelle wechseln, löschen', () => {
  const run = (actions, max = 10) => actions.reduce((st, a) => pickStep(st, a, max), newPick());
  // a space at first, ▲ leads to "A"
  assert.deepEqual(newPick(), { letters: [' '], pos: 0 });
  assert.equal(pickedName(run([])), '');
  assert.equal(pickedName(run(['up'])), 'A');
  assert.equal(pickedName(run(['up', 'up', 'up'])), 'C');
  assert.equal(run(['down']).letters[0], NAME_CHARS.at(-2)); // backwards from the space at the end
  // B, then right (new space), up four times (D): "BD"
  assert.deepEqual(run(['up', 'up', 'right']).letters, ['B', ' ']);
  assert.equal(pickedName(run(['up', 'up', 'right', 'up', 'up', 'up', 'up'])), 'BD');
  // back left and change
  assert.equal(pickedName(run(['up', 'right', 'up', 'left', 'up'])), 'BA');
  // at most max characters; the end is only reached at the last position
  const long = run(Array(20).fill('right'), 5);
  assert.equal(long.letters.length, 5);
  assert.equal(long.pos, 4);
  assert.ok(pickAtEnd(long, 5));
  assert.ok(!pickAtEnd(run(Array(3).fill('right'), 5), 5));
  // delete: letter at the position gone, position one to the left; the last one becomes a space again
  const del = run(['up', 'up', 'right', 'up', 'up', 'delete']);
  assert.deepEqual(del, { letters: ['B'], pos: 0 });
  assert.deepEqual(run(['up', 'delete']), newPick());
  // spaces at the edges don't count
  assert.equal(pickedName({ letters: ['A', ' ', 'B', ' '], pos: 0 }), 'A B');
});
