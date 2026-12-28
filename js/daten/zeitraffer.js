// Rechenregeln für den Zeitraffer, ohne Oberfläche.

import { lies, schreibe } from '../db.js';

// Sekunden pro Foto
export const TEMPI = [
  { name: 'Langsam', sekunden: 1.6 },
  { name: 'Mittel', sekunden: 0.9 },
  { name: 'Schnell', sekunden: 0.45 },
];
const ANTEIL_STANDBILD = 0.4; // die übrige Zeit geht der Übergang zum nächsten Foto
const ENDE = 1;               // so viele Sekunden bleibt das letzte Foto länger stehen

export const ladeTempo = async () => (await lies('einstellungen', 'tempo')) ?? 1;
export const speichereTempo = (index) => schreibe('einstellungen', index, 'tempo');

// Fotos sind dabei, solange du sie nicht ausschließt. Neue also automatisch.
export const imZeitraffer = (foto) => !foto.ausgeschlossen;

export const gesamtdauer = (anzahl, sekunden) => anzahl * sekunden + ENDE;

// Welches Foto ist zu einem Zeitpunkt zu sehen, und wie weit ist das nächste
// schon eingeblendet? misch: 0 = noch gar nicht, 1 = vollständig
export function zustand(zeit, anzahl, sekunden) {
  const i = Math.min(anzahl - 1, Math.max(0, Math.floor(zeit / sekunden)));
  if (i === anzahl - 1) return { i, misch: 0 };
  const anteil = Math.max(0, (zeit / sekunden - i - ANTEIL_STANDBILD) / (1 - ANTEIL_STANDBILD));
  return { i, misch: anteil * anteil * (3 - 2 * anteil) }; // sanft an- und auslaufen
}

// ---------- Ausrichtung ----------
// x, y:     Verschiebung, 1 = eine ganze Bildbreite
// zoom:     1 = Bild füllt den Rahmen
// drehung:  feine Drehung in Grad
// viertel:  Drehung in 90-Grad-Schritten (0 bis 3)

export const UNVERAENDERT = { x: 0, y: 0, zoom: 1, drehung: 0, viertel: 0 };
export const ZOOM = { min: 0.5, max: 4 };
export const DREHUNG_MAX = 45;

const begrenze = (wert, min, max) => Math.min(max, Math.max(min, wert));

export const imErlaubten = (a) => ({
  ...a,
  x: begrenze(a.x, -1.5, 1.5),
  y: begrenze(a.y, -1.5, 1.5),
  zoom: begrenze(a.zoom, ZOOM.min, ZOOM.max),
  drehung: begrenze(a.drehung, -DREHUNG_MAX, DREHUNG_MAX),
});

// Neue Ausrichtung, wenn sich die Finger bewegen. alt und neu enthalten einen
// oder zwei Punkte {x, y}, gemessen ab der Rahmenmitte in Bildbreiten.
export function bewege(a, alt, neu) {
  if (alt.length === 1) {
    return imErlaubten({ ...a, x: a.x + neu[0].x - alt[0].x, y: a.y + neu[0].y - alt[0].y });
  }
  const mitte = ([p, q]) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const abstand = ([p, q]) => Math.hypot(q.x - p.x, q.y - p.y) || 0.001;
  const winkel = ([p, q]) => Math.atan2(q.y - p.y, q.x - p.x);

  let dreh = (winkel(neu) - winkel(alt)) * 180 / Math.PI;
  dreh = ((dreh + 540) % 360) - 180; // kürzester Weg
  const ziel = imErlaubten({ ...a, zoom: a.zoom * abstand(neu) / abstand(alt), drehung: a.drehung + dreh });

  // Der Punkt zwischen den Fingern soll zwischen den Fingern bleiben.
  const f = ziel.zoom / a.zoom;
  const w = (ziel.drehung - a.drehung) * Math.PI / 180;
  const [von, nach] = [mitte(alt), mitte(neu)];
  const [dx, dy] = [a.x - von.x, a.y - von.y];
  return imErlaubten({
    ...ziel,
    x: nach.x + f * (dx * Math.cos(w) - dy * Math.sin(w)),
    y: nach.y + f * (dx * Math.sin(w) + dy * Math.cos(w)),
  });
}
