import test from 'node:test';
import assert from 'node:assert/strict';
import { zustand, gesamtdauer, bewege, UNVERAENDERT } from '../js/daten/zeitraffer.js';

test('Zeitpunkt ergibt Foto und Übergang', () => {
  assert.deepEqual(zustand(0, 3, 1), { i: 0, misch: 0 });
  assert.deepEqual(zustand(0.3, 3, 1), { i: 0, misch: 0 });
  assert.ok(Math.abs(zustand(0.7, 3, 1).misch - 0.5) < 1e-9);
  assert.equal(zustand(1, 3, 1).i, 1);
  assert.deepEqual(zustand(99, 3, 1), { i: 2, misch: 0 });
  assert.equal(gesamtdauer(100, 0.9), 91);
});

const nahe = (a, b) => Object.entries(b).forEach(([k, w]) => assert.ok(Math.abs(a[k] - w) < 1e-6, `${k}: ${a[k]} statt ${w}`));

test('Ein Finger verschiebt', () => {
  nahe(bewege(UNVERAENDERT, [{ x: 0, y: 0 }], [{ x: 0.1, y: -0.2 }]), { x: 0.1, y: -0.2, zoom: 1, drehung: 0 });
});

test('Zwei Finger zoomen und drehen um den Punkt dazwischen', () => {
  // Finger um die Mitte: Bild bleibt mittig
  nahe(bewege(UNVERAENDERT, [{ x: -0.1, y: 0 }, { x: 0.1, y: 0 }], [{ x: -0.2, y: 0 }, { x: 0.2, y: 0 }]),
    { x: 0, y: 0, zoom: 2, drehung: 0 });
  // Finger rechts von der Mitte: der Punkt bei 0,3 bleibt bei 0,3
  nahe(bewege(UNVERAENDERT, [{ x: 0.2, y: 0 }, { x: 0.4, y: 0 }], [{ x: 0.1, y: 0 }, { x: 0.5, y: 0 }]),
    { x: -0.3, y: 0, zoom: 2 });
  const w = 30 * Math.PI / 180;
  nahe(bewege(UNVERAENDERT, [{ x: -0.1, y: 0 }, { x: 0.1, y: 0 }],
    [{ x: -0.1 * Math.cos(w), y: -0.1 * Math.sin(w) }, { x: 0.1 * Math.cos(w), y: 0.1 * Math.sin(w) }]),
  { x: 0, y: 0, zoom: 1, drehung: 30 });
});
