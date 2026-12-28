// Prognose: alle Werte und Formeln an einer Stelle, ohne Oberfläche.
// Willst du etwas anpassen, ändere nur WERTE. Danach "npm test" ausführen:
// Der Test vergleicht mit dem Beispiel aus deinem Auftrag.

import { lies, schreibe } from '../db.js';

export const ETAPPEN = [20, 40, 60, 80, 100];

export const WERTE = {
  // Belegt (Benito u. a. 2020): Aufbau in den ersten 10 Wochen in kg
  aufbau: {
    anfaenger: { niedrig: 1.1, mittel: 1.5, hoch: 2.0 },
    wiedereinsteiger: { niedrig: 1.1, mittel: 1.5, hoch: 2.0 }, // Annahme: wie Anfänger
    fortgeschritten: { niedrig: 0.2, mittel: 1.0, hoch: 1.8 },
  },
  // Annahme: Alle 10 Wochen kommt nur noch 70 Prozent dazu
  bremse: 0.7,
  blockWochen: 10,
  // Belegt (Murphy und Koehler 2021): Ab diesem Defizit im Mittel kein Aufbau
  maxDefizit: 500,
  // Annahme: Faustregel und wie genau man das Defizit im Alltag einhält
  kcalProKgFett: 7700,
  umsetzung: { niedrig: 0.5, mittel: 0.75, hoch: 1.0 },
  // Ab diesem Anteil am Körpergewicht warnt die App vor zu viel Abnehmen
  warnungAnteil: 0.1,
};

export const ZIELE = [
  { id: 'aufbauen', name: 'Muskeln aufbauen', defizit: 0 },
  { id: 'beides', name: 'Beides gleichzeitig', defizit: 200 },
  { id: 'abbauen', name: 'Fett abbauen', defizit: 400 },
];
export const ERFAHRUNG = [
  { id: 'anfaenger', name: 'Anfänger' },
  { id: 'wiedereinsteiger', name: 'Wiedereinsteiger' },
  { id: 'fortgeschritten', name: 'Fortgeschritten' },
];

// ---------- Formeln ----------

const jeStufe = (rechne) => ({ niedrig: rechne('niedrig'), mittel: rechne('mittel'), hoch: rechne('hoch') });

// Ergebnis: { wochen, muskeln: {niedrig, mittel, hoch}, fett: {...} oder null }
export function berechne(einheiten, { proWoche, defizit, erfahrung }) {
  const wochen = einheiten / proWoche;
  const { bremse, blockWochen, maxDefizit, kcalProKgFett, umsetzung } = WERTE;
  const zeit = (1 - bremse ** (wochen / blockWochen)) / (1 - bremse);
  return {
    wochen,
    muskeln: jeStufe((s) => WERTE.aufbau[erfahrung][s] * zeit * (1 - defizit / maxDefizit)),
    fett: defizit > 0 ? jeStufe((s) => defizit * 7 * wochen / kcalProKgFett * umsetzung[s]) : null,
  };
}

// Welches Körpergewicht passt zur Prognose?
export function gewichtsSpanne(startgewicht, { muskeln, fett }) {
  return {
    von: startgewicht + muskeln.niedrig - (fett?.hoch ?? 0),
    bis: startgewicht + muskeln.hoch - (fett?.niedrig ?? 0),
  };
}

// Verglichen wird, was auch angezeigt wird: auf 100 g gerundet.
export function vergleiche(kg, { von, bis }) {
  const rund = (x) => Math.round(x * 10);
  if (rund(kg) < rund(von)) return 'unter';
  return rund(kg) > rund(bis) ? 'über' : 'in';
}

// Körperfettanteil in Prozent, wenn der Anfangswert bekannt ist. null, wenn die
// Rechnung keinen sinnvollen Wert mehr ergibt.
export function fettanteil(startgewicht, startProzent, { muskeln, fett }) {
  const fettmasse = startgewicht * startProzent / 100;
  const anteil = (auf, ab) => (fettmasse - ab) / (startgewicht + auf - ab) * 100;
  const ergebnis = {
    niedrig: anteil(muskeln.hoch, fett?.hoch ?? 0),
    mittel: anteil(muskeln.mittel, fett?.mittel ?? 0),
    hoch: anteil(muskeln.niedrig, fett?.niedrig ?? 0),
  };
  return ergebnis.niedrig >= 5 ? ergebnis : null;
}

export const zuVielAbnahme = (startgewicht, { fett }) =>
  Boolean(startgewicht && fett && fett.mittel > startgewicht * WERTE.warnungAnteil);

// Wann erreichst du eine Etappe? Erreichte haben ein echtes Datum. Kommende
// zählen ab heute, damit das Datum auch nach einer Pause stimmt.
export function etappenDatum(etappe, fertige, proWoche, jetzt = new Date()) {
  if (fertige.length >= etappe) return { erreicht: true, datum: fertige[etappe - 1].datum };
  const tage = Math.round((etappe - fertige.length) / proWoche * 7);
  const d = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + tage, 12);
  return { erreicht: false, datum: d.toISOString().slice(0, 10) };
}

// ---------- Laden und Speichern ----------

export async function ladeAngaben(plan) {
  return {
    ziel: 'beides', defizit: 200, erfahrung: 'anfaenger', gewicht: null, kfa: null,
    proWoche: plan.wochentage.length || 3, // gilt, bis du selbst etwas auswählst
    ...await lies('einstellungen', 'prognose'),
  };
}
// Nur speichern, was du selbst geändert hast.
export async function speichereAngaben(aenderung) {
  const bisher = await lies('einstellungen', 'prognose');
  await schreibe('einstellungen', { ...bisher, ...aenderung }, 'prognose');
}

// Eingetragene Gewichte: [{ datum, kg }], ältestes zuerst, eines pro Tag
export const ladeGewichte = async () => (await lies('einstellungen', 'gewichte')) ?? [];
export const speichereGewichte = (liste) => schreibe('einstellungen', liste, 'gewichte');
export const mitGewicht = (liste, neu) =>
  [...liste.filter((g) => g.datum !== neu.datum), neu].sort((a, b) => a.datum.localeCompare(b.datum));
