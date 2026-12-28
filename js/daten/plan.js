// Alles rund um den Trainingsplan, ohne Oberfläche.
//
// So sieht der gespeicherte Plan aus:
// {
//   wochentage: [1, 3],              // 1 = Montag ... 7 = Sonntag
//   tage: [                          // Reihenfolge in der Liste = Trainingsreihenfolge
//     { id, name: 'Oberkörper', uebungen: [{ uebungId, saetze: 3, wdh: 10 }] }
//   ]
// }
// Übungen stehen im Plan nur mit ihrer id. Der Name liegt im Speicher
// "uebungen". So behält eine Übung ihren Verlauf, auch wenn du sie umbenennst,
// aus dem Plan nimmst oder an mehreren Tagen machst.

import { lies, liesAlle, schreibe } from '../db.js';

export const WOCHENTAGE = [
  { nr: 1, kurz: 'Mo', name: 'Montag' },
  { nr: 2, kurz: 'Di', name: 'Dienstag' },
  { nr: 3, kurz: 'Mi', name: 'Mittwoch' },
  { nr: 4, kurz: 'Do', name: 'Donnerstag' },
  { nr: 5, kurz: 'Fr', name: 'Freitag' },
  { nr: 6, kurz: 'Sa', name: 'Samstag' },
  { nr: 7, kurz: 'So', name: 'Sonntag' },
];

export const MAX_SAETZE = 20;
export const MAX_WDH = 100;

// Vorschläge, damit du am Handy weniger tippen musst.
export const VORSCHLAEGE = [
  'Bankdrücken', 'Schrägbankdrücken', 'Schulterdrücken', 'Seitheben', 'Latzug',
  'Rudern', 'Klimmzüge', 'Bizepscurls', 'Trizepsdrücken', 'Kniebeuge',
  'Beinpresse', 'Kreuzheben', 'Rumänisches Kreuzheben', 'Beinbeuger',
  'Beinstrecker', 'Wadenheben', 'Hip Thrust', 'Crunches',
];

// ---------- Laden und Speichern ----------

export const ladePlan = async () =>
  (await lies('einstellungen', 'plan')) ?? { wochentage: [], tage: [] };

export const speicherePlan = (plan) => schreibe('einstellungen', plan, 'plan');

// Welche Übung zeigt die Kurve auf dem Startbildschirm?
export const ladeStartUebung = () => lies('einstellungen', 'startUebung');
export const speichereStartUebung = (id) => schreibe('einstellungen', id, 'startUebung');

export const ladeUebungen = () => liesAlle('uebungen');

// Namen zum Nachschlagen: namen.get(uebungId)
export const ladeNamen = async () => new Map((await ladeUebungen()).map((u) => [u.id, u.name]));

export const speichereUebung = (uebung) => schreibe('uebungen', uebung);

// ---------- Rechnen und Verändern ----------

export function schalteWochentag(wochentage, nr) {
  const neu = wochentage.includes(nr)
    ? wochentage.filter((tag) => tag !== nr)
    : [...wochentage, nr];
  return neu.sort((a, b) => a - b);
}

export const neuerTag = (name) => ({ id: crypto.randomUUID(), name, uebungen: [] });

// Kopie mit eigener id, damit sich beide Tage getrennt ändern lassen.
export const kopiereTag = (tag) => ({ ...structuredClone(tag), id: crypto.randomUUID() });

// Tauscht einen Eintrag mit seinem Nachbarn. richtung: -1 hoch, 1 runter.
export function verschiebe(liste, index, richtung) {
  const ziel = index + richtung;
  if (ziel < 0 || ziel >= liste.length) return liste;
  const neu = [...liste];
  [neu[index], neu[ziel]] = [neu[ziel], neu[index]];
  return neu;
}

// Findet eine Übung am Namen. Groß- und Kleinschreibung ist dabei egal.
export function findeUebung(uebungen, name) {
  const gesucht = name.trim().toLocaleLowerCase('de');
  return uebungen.find((u) => u.name.toLocaleLowerCase('de') === gesucht);
}

// Prüft eine eingetippte ganze Zahl. Ungültig ergibt null.
export function pruefeZahl(text, max) {
  const sauber = String(text).trim();
  if (!/^\d+$/.test(sauber)) return null;
  const zahl = Number(sauber);
  return zahl >= 1 && zahl <= max ? zahl : null;
}
