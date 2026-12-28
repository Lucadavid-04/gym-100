import test from 'node:test';
import assert from 'node:assert/strict';
import {
  naechsterIndex, letzteSaetze, erstelleTraining, schliesseAb, sortiere, pruefeKg, saetzeText, heute, naechsterTermin, terminText,
} from '../js/daten/training.js';
import { maximalgewicht, verlaufVon, trainierteUebungen } from '../js/daten/kraft.js';
import { hilfslinien } from '../js/kurve.js';

const satz = (kg, wdh, fertig = true) => ({ kg, wdh, fertig });
const training = (tagId, tagIndex, datum, saetze = [satz(60, 8)], uebungId = 'bank') =>
  ({ id: datum, tagId, tagIndex, datum, begonnen: 0, uebungen: [{ uebungId, saetze }] });
const plan = { wochentage: [1], tage: ['a', 'b', 'c'].map((id) => (
  { id, name: id, uebungen: [{ uebungId: 'bank', saetze: 3, wdh: 10 }] })) };

test('Reihenfolge: erstes, nächstes, wieder von vorne', () => {
  assert.equal(naechsterIndex({ tage: [] }, []), -1);
  assert.equal(naechsterIndex(plan, []), 0);
  assert.equal(naechsterIndex(plan, [training('a', 0, '2026-01-01')]), 1);
  assert.equal(naechsterIndex(plan, [training('c', 2, '2026-01-01')]), 0);
});

test('Reihenfolge: letzter Tag wurde aus dem Plan gelöscht', () => {
  assert.equal(naechsterIndex(plan, [training('weg', 1, '2026-01-01')]), 1);
  assert.equal(naechsterIndex(plan, [training('weg', 3, '2026-01-01')]), 0);
});

test('Letzte Werte werden vorausgefüllt, auch bei mehr Sätzen als früher', () => {
  const alt = [training('a', 0, '2026-01-01', [satz(60, 8), satz(55, 7)])];
  const neu = erstelleTraining(plan, 0, new Map([['bank', 'Bankdrücken']]), alt);
  assert.deepEqual(neu.uebungen[0].saetze, [satz(60, 8, false), satz(55, 7, false), satz(55, 7, false)]);
  const erstes = erstelleTraining(plan, 0, new Map(), []);
  assert.deepEqual(erstes.uebungen[0].saetze[0], { kg: null, wdh: 10, fertig: false });
  assert.equal(letzteSaetze(alt, 'rudern'), null);
});

test('Abschließen behält nur abgehakte Sätze', () => {
  const t = { uebungen: [
    { uebungId: '1', saetze: [satz(60, 8), satz(60, 8, false)] },
    { uebungId: '2', saetze: [satz(20, 8, false)] }] };
  const fertig = schliesseAb(t);
  assert.equal(fertig.status, 'fertig');
  assert.deepEqual(fertig.uebungen, [{ uebungId: '1', saetze: [satz(60, 8)] }]);
});

test('Gewicht mit Komma und Punkt', () => {
  assert.equal(pruefeKg('62,5'), 62.5);
  assert.equal(pruefeKg('62.5'), 62.5);
  assert.equal(pruefeKg('0'), 0);
  for (const falsch of ['', '-5', 'abc', '1000', '1,255']) assert.equal(pruefeKg(falsch), null);
});

test('Maximalgewicht und Verlauf', () => {
  assert.equal(maximalgewicht(satz(60, 10)), 80);
  const v = verlaufVon([training('a', 0, '2026-01-01', [satz(60, 10), satz(70, 1)])], 'bank');
  assert.equal(v.eintraege[0].wert, 80);
  const ohne = verlaufVon([training('a', 0, '2026-01-01', [satz(0, 10), satz(0, 12)])], 'bank');
  assert.equal(ohne.mitGewicht, false);
  assert.equal(ohne.eintraege[0].wert, 12);
});

test('Texte, Datum, Sortierung, Hilfslinien', () => {
  assert.equal(saetzeText([satz(60, 8)]), '60 kg, 8 Wiederholungen');
  assert.equal(saetzeText([satz(60, 8), satz(62.5, 6)]), '60 kg × 8 · 62,5 kg × 6');
  assert.equal(heute(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
  assert.deepEqual(sortiere([{ datum: '2026-02-01' }, { datum: '2026-01-01' }]).map((t) => t.datum), ['2026-01-01', '2026-02-01']);
  assert.deepEqual(hilfslinien(76, 90), [75, 80, 85, 90]);
  const gleich = hilfslinien(80, 80);
  assert.ok(gleich[0] < 80 && gleich.at(-1) > 80);
});

test('Nächster Termin', () => {
  const montag = new Date(2026, 11, 28, 23, 30); // 28.12.2026, spät abends
  assert.equal(naechsterTermin([1, 4], [], montag), '2026-12-28');
  assert.equal(naechsterTermin([1, 4], [training('a', 0, '2026-12-28')], montag), '2026-12-31');
  // Verpasst: rückt auf den nächsten Trainingstag
  assert.equal(naechsterTermin([5], [training('a', 0, '2026-12-11')], montag), '2027-01-01');
  assert.equal(naechsterTermin([7], [], montag), '2027-01-03');
  // Nur ein Tag pro Woche und heute schon trainiert
  assert.equal(naechsterTermin([1], [training('a', 0, '2026-12-28')], montag), '2027-01-04');
  assert.equal(naechsterTermin([], [], montag), null);
  // Zeitumstellung am 28. März 2027
  assert.equal(naechsterTermin([1], [], new Date(2027, 2, 27, 23, 30)), '2027-03-29');
  assert.equal(terminText('2026-12-28', montag), 'Heute');
  assert.equal(terminText('2026-12-29', montag), 'Morgen');
  assert.equal(terminText('2026-12-31', montag), 'Donnerstag, 31. Dezember');
});

test('Häufigste Übung steht vorne', () => {
  const fertige = [training('a', 0, '1'), training('b', 1, '2', undefined, 'knie'), training('b', 1, '3', undefined, 'knie')];
  assert.deepEqual(trainierteUebungen(fertige), ['knie', 'bank']);
});
