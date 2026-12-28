import test from 'node:test';
import assert from 'node:assert/strict';
import { fotoTitel, sortiereFotos } from '../js/daten/fotos.js';
import { passeEin, schneideZu } from '../js/bild.js';

test('Trainingsnummer ergibt sich aus dem Datum', () => {
  const trainings = [{ datum: '2026-01-05' }, { datum: '2026-01-07' }];
  const titel = (datum) => fotoTitel({ datum }, trainings);
  assert.equal(titel('2026-01-01'), 'Vor Training 1');
  assert.equal(titel('2026-01-05'), 'Training 1');
  assert.equal(titel('2026-01-06'), 'Nach Training 1');
  assert.equal(titel('2026-01-07'), 'Training 2');
});

test('Fotos sind nach Datum und dann nach Uhrzeit sortiert', () => {
  const f = (datum, aufgenommen) => ({ datum, aufgenommen });
  assert.deepEqual(sortiereFotos([f('2026-02-01', 1), f('2026-01-01', 9), f('2026-01-01', 3)]).map((x) => x.aufgenommen), [3, 9, 1]);
});

test('Verkleinern und Zuschneiden', () => {
  assert.deepEqual(passeEin(3000, 4000, 1600), { breite: 1200, hoehe: 1600 });
  assert.deepEqual(passeEin(300, 400, 1600), { breite: 300, hoehe: 400 }); // nie vergrößern
  assert.deepEqual(schneideZu(1920, 1440, 3 / 4), { x: 420, y: 0, b: 1080, h: 1440 });
  assert.deepEqual(schneideZu(900, 1600, 3 / 4), { x: 0, y: 200, b: 900, h: 1200 });
});
