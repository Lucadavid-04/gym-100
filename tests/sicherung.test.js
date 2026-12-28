import test from 'node:test';
import assert from 'node:assert/strict';
import { packe, oeffneZip, pruefsumme } from '../js/zip.js';
import { pruefeDaten } from '../js/daten/sicherung.js';

const bytes = (text) => new TextEncoder().encode(text);

test('Prüfsumme entspricht dem bekannten CRC-32-Testwert', () => {
  assert.equal(pruefsumme(bytes('123456789')), 0xcbf43926);
});

test('ZIP: gepackt und wieder gelesen ist alles gleich', async () => {
  const lade = await oeffneZip(packe([
    { name: 'daten.json', daten: bytes('{"ü":1}') }, { name: 'fotos/ä.jpg', daten: new Uint8Array([0, 255, 7]) }]));
  assert.equal(new TextDecoder().decode(await lade('daten.json')), '{"ü":1}');
  assert.deepEqual([...await lade('fotos/ä.jpg')], [0, 255, 7]);
  await assert.rejects(lade('gibtsnicht'));
});

test('ZIP: beschädigte und abgeschnittene Dateien fallen auf', async () => {
  const gut = new Uint8Array(await packe([{ name: 'a', daten: bytes('hallo') }]).arrayBuffer());
  const kaputt = gut.slice();
  kaputt[32] ^= 1; // ein Bit im Inhalt
  await assert.rejects((await oeffneZip(new Blob([kaputt])))('a'), /beschädigt/);
  await assert.rejects(oeffneZip(new Blob([gut.slice(0, 60)])));
  await assert.rejects(oeffneZip(new Blob(['kein zip'])));
});

const gueltig = () => ({
  app: 'gym100', format: 1, erstellt: '2026-12-28',
  einstellungen: { plan: { wochentage: [1], tage: [{ id: 't', name: 'A', uebungen: [{ uebungId: 'u', saetze: 3, wdh: 8 }] }] } },
  uebungen: [{ id: 'u', name: 'Rudern' }],
  trainings: [{ id: 'x', status: 'fertig', datum: '2026-12-28', begonnen: 1, tagId: 't', tagIndex: 0, tagName: 'A',
    uebungen: [{ uebungId: 'u', name: 'Rudern', zielSaetze: 3, zielWdh: 8, saetze: [{ kg: 60, wdh: 8, fertig: true }] }] }],
  fotos: [{ id: 'f', datum: '2026-12-28', aufgenommen: 1 }],
});

test('Prüfung nimmt gültige Daten an und lehnt kaputte ab', () => {
  pruefeDaten(gueltig());
  const mit = (aendere) => { const d = gueltig(); aendere(d); return () => pruefeDaten(d); };
  assert.throws(mit((d) => { d.app = 'andere'; }), /keine Sicherung/);
  assert.throws(mit((d) => { d.format = 2; }), /neueren Version/);
  assert.throws(mit((d) => { delete d.trainings; }));
  assert.throws(mit((d) => { d.uebungen = []; }));
  assert.throws(mit((d) => { d.trainings[0].uebungen[0].saetze[0].kg = '<b>'; }));
  assert.throws(mit((d) => { d.trainings[0].uebungen[0].saetze[0].kg = null; }));
  assert.throws(mit((d) => { d.fotos[0].id = '"><img>'; }));
  assert.throws(mit((d) => { d.einstellungen.prognose = { erfahrung: 'x' }; }));
  assert.throws(mit((d) => { d.einstellungen.gewichte = [{ datum: 'x', kg: 80 }]; }));
  assert.throws(mit((d) => { d.fotos[0].ausrichtung = { x: 'a' }; }));
  assert.throws(mit((d) => { d.trainings[0].datum = '2026-99-99'; }));
});
