// Alles rund um einzelne Trainings, ohne Oberfläche.
//
// So sieht ein gespeichertes Training aus:
// {
//   id, status: 'laeuft' oder 'fertig',
//   datum: '2026-12-28', begonnen: 1798440000000,
//   tagId, tagIndex, tagName,        // welcher Tag im Plan es war
//   uebungen: [{ uebungId, name, zielSaetze, zielWdh,
//                saetze: [{ kg: 60, wdh: 8, fertig: true }] }]
// }
// Das Training ist eine eigene Kopie. Änderst du später den Plan, bleiben alte
// Trainings unverändert.

import { liesAlle, schreibe, entferne } from '../db.js';

export const ANZAHL_ZIEL = 100;

// ---------- Laden und Speichern ----------

export async function ladeTrainings() {
  const alle = sortiere(await liesAlle('trainings'));
  return {
    fertige: alle.filter((t) => t.status === 'fertig'),
    laufendes: alle.find((t) => t.status === 'laeuft'),
  };
}

export const speichereTraining = (training) => schreibe('trainings', training);
export const loescheTraining = (id) => entferne('trainings', id);

// ---------- Regeln ----------

// Ältestes zuerst. Die Trainingsnummer ist der Platz in dieser Reihe. Sie wird
// nie gespeichert und passt sich darum beim Löschen von selbst an.
export const sortiere = (trainings) => [...trainings].sort((a, b) =>
  a.datum.localeCompare(b.datum) || a.begonnen - b.begonnen);

// Datum in deiner Zeitzone, z. B. '2026-12-28'.
export function heute(jetzt = new Date()) {
  const zwei = (zahl) => String(zahl).padStart(2, '0');
  return `${jetzt.getFullYear()}-${zwei(jetzt.getMonth() + 1)}-${zwei(jetzt.getDate())}`;
}

// Welcher Tag im Plan ist als Nächstes dran? Es zählt nur, was du zuletzt
// abgeschlossen hast. Verpasste Trainings bleiben dadurch einfach dran.
export function naechsterIndex(plan, fertige) {
  if (!plan.tage.length) return -1;
  const letztes = fertige.at(-1);
  if (!letztes) return 0;
  const index = plan.tage.findIndex((tag) => tag.id === letztes.tagId);
  // Wurde der letzte Tag aus dem Plan gelöscht, ist sein Nachfolger aufgerückt.
  return (index === -1 ? letztes.tagIndex : index + 1) % plan.tage.length;
}

// Wann ist das nächste Training? Der nächste Trainingstag ab heute, oder ab
// morgen, wenn du heute schon trainiert hast. Ohne Wochentage: null.
export function naechsterTermin(wochentage, fertige, jetzt = new Date()) {
  const heuteSchon = fertige.some((t) => t.datum === heute(jetzt));
  for (let i = heuteSchon ? 1 : 0; i <= 7; i++) {
    const tag = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + i);
    if (wochentage.includes(tag.getDay() || 7)) return heute(tag); // Sonntag ist hier 7
  }
  return null;
}

export function terminText(datum, jetzt = new Date()) {
  const morgen = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 1);
  if (datum === heute(jetzt)) return 'Heute';
  if (datum === heute(morgen)) return 'Morgen';
  return new Date(`${datum}T12:00`)
    .toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
}

// Was wurde bei dieser Übung zuletzt geschafft?
export function letzteSaetze(fertige, uebungId) {
  for (const training of [...fertige].reverse()) {
    const uebung = training.uebungen.find((u) => u.uebungId === uebungId);
    if (uebung?.saetze.length) return uebung.saetze;
  }
  return null;
}

// Neues Training aus dem Plan, vorausgefüllt mit den letzten Werten.
export function erstelleTraining(plan, tagIndex, namen, fertige, jetzt = new Date()) {
  const tag = plan.tage[tagIndex];
  return {
    id: crypto.randomUUID(),
    status: 'laeuft',
    datum: heute(jetzt),
    begonnen: jetzt.getTime(),
    tagId: tag.id,
    tagIndex,
    tagName: tag.name,
    uebungen: tag.uebungen.map(({ uebungId, saetze, wdh }) => {
      const letzte = letzteSaetze(fertige, uebungId);
      return {
        uebungId,
        name: namen.get(uebungId),
        zielSaetze: saetze,
        zielWdh: wdh,
        saetze: Array.from({ length: saetze }, (_, i) => {
          const vorlage = letzte?.[i] ?? letzte?.at(-1);
          return { kg: vorlage?.kg ?? null, wdh: vorlage?.wdh ?? wdh, fertig: false };
        }),
      };
    }),
  };
}

export function zaehleSaetze(training) {
  const alle = training.uebungen.flatMap((u) => u.saetze);
  const fertig = alle.filter((s) => s.fertig).length;
  return { fertig, offen: alle.length - fertig };
}

// Abschließen: Nur abgehakte Sätze bleiben, leere Übungen fallen weg.
export const schliesseAb = (training) => ({
  ...training,
  status: 'fertig',
  uebungen: training.uebungen
    .map((u) => ({ ...u, saetze: u.saetze.filter((s) => s.fertig) }))
    .filter((u) => u.saetze.length),
});

// ---------- Eingaben und Texte ----------

// Gewicht mit Komma oder Punkt, höchstens 999,99. Ungültig ergibt null.
export function pruefeKg(text) {
  const sauber = String(text).trim().replace(',', '.');
  return /^\d{1,3}(\.\d{0,2})?$/.test(sauber) ? Number(sauber) : null;
}

export const zahlText = (zahl, stellen = 2) =>
  zahl.toLocaleString('de-DE', { maximumFractionDigits: stellen, useGrouping: false });

export const satzText = (satz) =>
  `${zahlText(satz.kg)} kg, ${satz.wdh} ${satz.wdh === 1 ? 'Wiederholung' : 'Wiederholungen'}`;

// Alle Sätze kurz. Sind alle gleich, reicht einer.
export function saetzeText(saetze) {
  const gleich = saetze.every((s) => s.kg === saetze[0].kg && s.wdh === saetze[0].wdh);
  if (gleich) return (saetze.length > 1 ? `${saetze.length} × ` : '') + satzText(saetze[0]);
  return saetze.map((s) => `${zahlText(s.kg)} kg × ${s.wdh}`).join(' · ');
}

export const datumText = (datum) => new Date(`${datum}T12:00`)
  .toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
