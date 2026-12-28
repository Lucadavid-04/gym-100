import test from 'node:test';
import assert from 'node:assert/strict';
import { schalteWochentag, verschiebe, findeUebung, pruefeZahl, kopiereTag } from '../js/daten/plan.js';

test('Wochentage werden an- und abgewählt und bleiben sortiert', () => {
  assert.deepEqual(schalteWochentag([1, 5], 3), [1, 3, 5]);
  assert.deepEqual(schalteWochentag([1, 3, 5], 3), [1, 5]);
});

test('Verschieben tauscht Nachbarn und stoppt am Rand', () => {
  assert.deepEqual(verschiebe(['a', 'b', 'c'], 1, -1), ['b', 'a', 'c']);
  assert.deepEqual(verschiebe(['a', 'b'], 0, -1), ['a', 'b']);
  assert.deepEqual(verschiebe(['a', 'b'], 1, 1), ['a', 'b']);
});

test('Übungen werden unabhängig von der Schreibweise gefunden', () => {
  const liste = [{ id: '1', name: 'Überzüge' }];
  assert.equal(findeUebung(liste, ' überzüge ').id, '1');
  assert.equal(findeUebung(liste, 'Rudern'), undefined);
});

test('Nur ganze Zahlen im erlaubten Bereich sind gültig', () => {
  assert.equal(pruefeZahl(' 8 ', 20), 8);
  for (const falsch of ['', '0', '21', '-1', '2,5', 'abc']) assert.equal(pruefeZahl(falsch, 20), null);
});

test('Eine Kopie ist unabhängig vom Original', () => {
  const tag = { id: 'x', name: 'Oberkörper', uebungen: [{ uebungId: '1', saetze: 3, wdh: 10 }] };
  const kopie = kopiereTag(tag);
  kopie.uebungen[0].saetze = 5;
  assert.notEqual(kopie.id, 'x');
  assert.equal(tag.uebungen[0].saetze, 3);
});
