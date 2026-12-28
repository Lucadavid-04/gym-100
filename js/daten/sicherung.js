// Export und Import aller Daten, ohne Oberfläche.
//
// Die Sicherung ist eine ZIP-Datei. Du kannst sie am Computer öffnen:
//   daten.json            Plan, Übungen, Trainings und Angaben zu den Fotos
//   fotos/DATUM_ID.jpg    die Fotos
//   vorschau/ID.jpg       kleine Bilder für die Galerie

import { ausfuehren, lies, liesAlle, schreibe } from '../db.js';
import { packe, oeffneZip } from '../zip.js';
import { heute } from './training.js';
import { WERTE } from './prognose.js';

const FORMAT = 1; // erhöhen, wenn sich der Aufbau so ändert, dass alte Apps ihn nicht verstehen
const ALLE = ['einstellungen', 'uebungen', 'trainings', 'fotos', 'bilder'];
const NICHT_SICHERN = ['letzteSicherung'];

export const ladeLetzteSicherung = () => lies('einstellungen', 'letzteSicherung');
export const merkeSicherung = () => schreibe('einstellungen', heute(), 'letzteSicherung');

// ---------- Export ----------

export async function erstelleSicherung() {
  const [schluessel, werte, uebungen, trainings, fotos] = await Promise.all([
    ausfuehren('einstellungen', 'readonly', (s) => s.getAllKeys()),
    liesAlle('einstellungen'), liesAlle('uebungen'), liesAlle('trainings'), liesAlle('fotos'),
  ]);
  const einstellungen = Object.fromEntries(
    schluessel.map((name, i) => [name, werte[i]]).filter(([name]) => !NICHT_SICHERN.includes(name)));

  const dateien = [];
  const fotoAngaben = [];
  let ohneBild = 0;
  for (const { vorschau, ...angaben } of fotos) {
    const bild = await lies('bilder', angaben.id);
    if (!bild) { ohneBild++; continue; }
    const eintrag = {
      ...angaben,
      bildDatei: `fotos/${angaben.datum}_${angaben.id}.jpg`,
      vorschauDatei: `vorschau/${angaben.id}.jpg`,
    };
    fotoAngaben.push(eintrag);
    dateien.push({ name: eintrag.bildDatei, daten: new Uint8Array(bild) });
    dateien.push({ name: eintrag.vorschauDatei, daten: new Uint8Array(vorschau) });
  }

  const daten = { app: 'gym100', format: FORMAT, erstellt: heute(), einstellungen, uebungen, trainings, fotos: fotoAngaben };
  dateien.unshift({ name: 'daten.json', daten: new TextEncoder().encode(JSON.stringify(daten, null, 1)) });

  const datei = new File([packe(dateien)], `gym100-${heute()}.zip`, { type: 'application/zip' });
  return { datei, ohneBild, ...zaehle(daten) };
}

const zaehle = (daten) => ({
  anzahlTrainings: daten.trainings.filter((t) => t.status === 'fertig').length,
  anzahlFotos: daten.fotos.length,
});

// ---------- Import ----------

// Liest und prüft die ganze Datei, ändert aber noch nichts.
export async function liesSicherung(datei) {
  let daten, lade;
  try {
    lade = await oeffneZip(datei);
    daten = JSON.parse(new TextDecoder().decode(await lade('daten.json')));
  } catch (fehler) {
    console.warn('Import:', fehler);
    throw new Error('Das ist keine Sicherung dieser App, oder die Datei ist beschädigt.');
  }
  pruefeDaten(daten);

  const fotos = [];
  const bilder = [];
  try {
    for (const { bildDatei, vorschauDatei, ...angaben } of daten.fotos) {
      bilder.push([angaben.id, (await lade(bildDatei)).buffer]);
      fotos.push({ ...angaben, vorschau: (await lade(vorschauDatei)).buffer });
    }
  } catch (fehler) {
    console.warn('Import:', fehler);
    throw new Error('In der Datei fehlt ein Foto oder es ist beschädigt.');
  }
  return { ...daten, fotos, bilder, ...zaehle(daten) };
}

// Ersetzt alles in einem Rutsch. Geht dabei etwas schief, bleibt alles beim Alten.
export const spieleEin = (sicherung) =>
  ausfuehren(ALLE, 'readwrite', (einstellungen, uebungen, trainings, fotos, bilder) => {
    for (const speicher of [einstellungen, uebungen, trainings, fotos, bilder]) speicher.clear();
    for (const [name, wert] of Object.entries(sicherung.einstellungen)) einstellungen.put(wert, name);
    sicherung.uebungen.forEach((u) => uebungen.put(u));
    sicherung.trainings.forEach((t) => trainings.put(t));
    sicherung.fotos.forEach((f) => fotos.put(f));
    sicherung.bilder.forEach(([id, bild]) => bilder.put(bild, id));
  });

// Passt der Inhalt? Lieber hier ablehnen, als später eine kaputte App zu haben.
export function pruefeDaten(daten) {
  if (daten?.app !== 'gym100') throw new Error('Das ist keine Sicherung dieser App.');
  if (daten.format > FORMAT) throw new Error('Diese Sicherung stammt aus einer neueren Version. Aktualisiere zuerst die App.');

  const muss = (bedingung) => {
    if (!bedingung) throw new Error('Der Inhalt der Sicherung ist unvollständig oder verändert.');
  };
  const liste = (wert) => { muss(Array.isArray(wert)); return wert; };
  const id = (wert) => muss(typeof wert === 'string' && /^[\w-]+$/.test(wert));
  const text = (wert) => muss(typeof wert === 'string');
  const zahl = (wert) => muss(Number.isFinite(wert) && wert >= 0);
  const datum = (wert) => muss(/^\d{4}-\d{2}-\d{2}$/.test(wert) && !Number.isNaN(Date.parse(wert)));

  muss(daten.einstellungen && typeof daten.einstellungen === 'object');
  const bekannt = new Set();
  for (const u of liste(daten.uebungen)) { id(u.id); text(u.name); bekannt.add(u.id); }

  const { plan, prognose, gewichte } = daten.einstellungen;
  for (const g of liste(gewichte ?? [])) { datum(g.datum); zahl(g.kg); }
  if (prognose) {
    for (const k of ['defizit', 'proWoche', 'gewicht', 'kfa']) if (prognose[k] != null) zahl(prognose[k]);
    if (prognose.proWoche != null) muss(prognose.proWoche >= 1);
    if (prognose.erfahrung != null) muss(Object.hasOwn(WERTE.aufbau, prognose.erfahrung));
  }
  if (plan) {
    liste(plan.wochentage).forEach(zahl);
    for (const tag of liste(plan.tage)) {
      id(tag.id); text(tag.name);
      for (const e of liste(tag.uebungen)) { muss(bekannt.has(e.uebungId)); zahl(e.saetze); zahl(e.wdh); }
    }
  }
  for (const t of liste(daten.trainings)) {
    id(t.id); id(t.tagId); zahl(t.tagIndex); text(t.tagName); datum(t.datum); zahl(t.begonnen);
    muss(['laeuft', 'fertig'].includes(t.status));
    for (const u of liste(t.uebungen)) {
      id(u.uebungId); text(u.name); zahl(u.zielSaetze); zahl(u.zielWdh);
      for (const s of liste(u.saetze)) {
        zahl(s.wdh);
        // Nur im laufenden Training darf ein Gewicht noch fehlen.
        if (!(s.kg === null && t.status === 'laeuft')) zahl(s.kg);
      }
    }
  }
  for (const f of liste(daten.fotos)) {
    id(f.id); datum(f.datum); zahl(f.aufgenommen);
    if (f.ausrichtung) {
      for (const k of ['x', 'y', 'zoom', 'drehung', 'viertel']) muss(Number.isFinite(f.ausrichtung[k]));
    }
  }
}
