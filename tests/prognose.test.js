import test from 'node:test';
import assert from 'node:assert/strict';
import {
  berechne, gewichtsSpanne, vergleiche, fettanteil, etappenDatum, zuVielAbnahme, mitGewicht,
} from '../js/daten/prognose.js';

const beispiel = { proWoche: 4, defizit: 200, erfahrung: 'wiedereinsteiger' };
const f = (x) => x.toFixed(1);
const text = (s) => `${f(s.mittel)} (${f(s.niedrig)} bis ${f(s.hoch)})`;

test('Testbeispiel aus dem Auftrag', () => {
  const soll = [
    [20, '5.0', '0.5 (0.4 bis 0.7)', '0.7 (0.5 bis 0.9)'],
    [40, '10.0', '0.9 (0.7 bis 1.2)', '1.4 (0.9 bis 1.8)'],
    [60, '15.0', '1.2 (0.9 bis 1.7)', '2.0 (1.4 bis 2.7)'],
    [80, '20.0', '1.5 (1.1 bis 2.0)', '2.7 (1.8 bis 3.6)'],
    [100, '25.0', '1.8 (1.3 bis 2.4)', '3.4 (2.3 bis 4.5)'],
  ];
  for (const [n, wochen, muskeln, fett] of soll) {
    const p = berechne(n, beispiel);
    assert.deepEqual([f(p.wochen), text(p.muskeln), text(p.fett)], [wochen, muskeln, fett]);
  }
});

test('Grenzen: ohne Defizit kein Fettabbau, bei 500 kcal kein Aufbau', () => {
  assert.equal(berechne(20, { ...beispiel, defizit: 0 }).fett, null);
  assert.equal(berechne(100, { ...beispiel, defizit: 500 }).muskeln.hoch, 0);
});

test('Gewicht über, in oder unter der Prognose', () => {
  const s = gewichtsSpanne(80, berechne(20, beispiel)); // 79,45 bis 80,20
  assert.equal(f(s.von), '79.5');
  assert.equal(f(s.bis), '80.2');
  assert.equal(vergleiche(79.5, s), 'in');
  assert.equal(vergleiche(79.3, s), 'unter');
  assert.equal(vergleiche(80.3, s), 'über');
});

test('Körperfettanteil und Warnung', () => {
  const a = fettanteil(80, 20, berechne(100, beispiel));
  assert.ok(a.niedrig < a.mittel && a.mittel < a.hoch && a.hoch < 20);
  assert.equal(fettanteil(80, 6, berechne(100, { ...beispiel, defizit: 500 })), null);
  assert.equal(zuVielAbnahme(80, berechne(100, beispiel)), false);
  assert.equal(zuVielAbnahme(60, berechne(100, { ...beispiel, defizit: 500, proWoche: 2 })), true);
  assert.equal(zuVielAbnahme(null, berechne(100, beispiel)), false);
});

test('Etappen: echtes Datum oder ab heute gerechnet', () => {
  const fertige = Array.from({ length: 20 }, (_, i) => ({ datum: `2026-01-${String(i + 1).padStart(2, '0')}` }));
  assert.deepEqual(etappenDatum(20, fertige, 4), { erreicht: true, datum: '2026-01-20' });
  assert.deepEqual(etappenDatum(40, fertige, 4, new Date(2026, 11, 28, 23)), { erreicht: false, datum: '2027-02-01' });
});

test('Ein Gewicht pro Tag, nach Datum sortiert', () => {
  const l = mitGewicht([{ datum: '2026-01-02', kg: 80 }], { datum: '2026-01-01', kg: 81 });
  assert.deepEqual(mitGewicht(l, { datum: '2026-01-02', kg: 79 }).map((g) => g.kg), [81, 79]);
});
