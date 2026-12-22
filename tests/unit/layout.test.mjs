import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutFor, TOP_BAR } from '../../src/logic/layout.js';
import { FIELD_W, FIELD_H } from '../../src/logic/field.js';

test('Aufteilung: quer der Tisch in der Mitte zwischen den Anzeigen, ganz sichtbar', () => {
  const l = layoutFor(1920, 1080);
  assert.equal(l.portrait, false);
  assert.deepEqual([l.w, l.h], [1280, 720]);
  const v = l.view;
  assert.ok(v.x > 404 && v.x + v.w < 1280 - 404, 'nicht unter den Anzeigen');
  assert.ok(v.y >= 0 && v.y + v.h <= 720);
  assert.ok(Math.abs(v.w / v.h - FIELD_W / FIELD_H) < 1e-9);
});

test('Aufteilung: hochkant 720 breit, Anzeigen oben, Tisch darunter', () => {
  for (const [w, h] of [[390, 844], [360, 640], [430, 932], [768, 1024]]) {
    const l = layoutFor(w, h);
    assert.equal(l.portrait, true, `${w}×${h}`);
    assert.equal(l.w, 720);
    assert.ok(l.h >= 1180 && l.h <= 1560);
    assert.ok(l.view.y >= TOP_BAR && l.view.y + l.view.h <= l.h, `${w}×${h}`);
    assert.ok(l.view.x >= 0 && l.view.x + l.view.w <= 720);
  }
  assert.equal(layoutFor(1280, 720, { forcePortrait: true }).portrait, true);
});
