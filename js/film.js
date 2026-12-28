// Malt den Zeitraffer auf eine Zeichenfläche. Dieselben Bilder werden für das
// Abspielen und für das Video benutzt.

import { ladeAlsBild } from './bild.js';
import { ladeBild } from './daten/fotos.js';
import { UNVERAENDERT, zustand } from './daten/zeitraffer.js';

export const BREITE = 1080;
export const HOEHE = 1440;

// Malt ein Foto mit seiner Ausrichtung so, dass es den Rahmen füllt.
export function maleFoto(stift, bild, ausrichtung = UNVERAENDERT, deckkraft = 1) {
  const { width: B, height: H } = stift.canvas;
  const { x, y, zoom, drehung, viertel } = ausrichtung;
  const [b, h] = [bild.naturalWidth, bild.naturalHeight];
  const quer = viertel % 2 === 1; // um 90 Grad gedreht: Breite und Höhe tauschen
  const fuellend = quer ? Math.max(B / h, H / b) : Math.max(B / b, H / h);

  stift.save();
  stift.globalAlpha = deckkraft;
  stift.translate(B / 2 + x * B, H / 2 + y * B);
  stift.rotate((viertel * 90 + drehung) * Math.PI / 180);
  stift.scale(fuellend * zoom, fuellend * zoom);
  stift.drawImage(bild, -b / 2, -h / 2);
  stift.restore();
}

// texte: pro Foto [Trainingsnummer, Datum]
export function erstelleFilm(flaeche, fotos, texte) {
  flaeche.width = BREITE;
  flaeche.height = HOEHE;
  const stift = flaeche.getContext('2d');

  // 100 große Fotos gleichzeitig wären zu viel für den Arbeitsspeicher.
  // Darum liegen nur die nächsten paar fertig bereit.
  const bereit = new Map();
  const unterwegs = new Set();
  let beendet = false;

  async function bereiteVor(i) {
    if (i >= fotos.length || bereit.has(i) || unterwegs.has(i)) return;
    unterwegs.add(i);
    const seite = document.createElement('canvas');
    seite.width = BREITE;
    seite.height = HOEHE;
    const s = seite.getContext('2d');
    s.fillRect(0, 0, BREITE, HOEHE);
    try {
      maleFoto(s, await ladeAlsBild(await ladeBild(fotos[i].id)), fotos[i].ausrichtung);
    } catch (fehler) {
      console.warn('Foto fehlt im Zeitraffer:', fehler); // bleibt schwarz, Film läuft weiter
    }
    unterwegs.delete(i);
    if (beendet) seite.width = 0;
    else bereit.set(i, seite);
  }

  function maleText([nummer, datum]) {
    const verlauf = stift.createLinearGradient(0, HOEHE - 300, 0, HOEHE);
    verlauf.addColorStop(0, 'rgb(0 0 0 / 0)');
    verlauf.addColorStop(1, 'rgb(0 0 0 / .7)');
    stift.fillStyle = verlauf;
    stift.fillRect(0, HOEHE - 300, BREITE, 300);
    stift.fillStyle = '#fff';
    stift.font = '800 76px system-ui, -apple-system, sans-serif';
    stift.fillText(nummer, 56, HOEHE - 116);
    stift.font = '500 44px system-ui, -apple-system, sans-serif';
    stift.fillText(datum, 56, HOEHE - 52);
  }

  return {
    // Malt den Zeitpunkt. Gibt false zurück, wenn Fotos noch laden.
    male(zeit, sekunden) {
      const { i, misch } = zustand(zeit, fotos.length, sekunden);
      for (let k = i; k <= i + 3; k++) bereiteVor(k);
      for (const [k, seite] of bereit) {
        if (k < i || k > i + 3) { seite.width = 0; bereit.delete(k); }
      }
      if (!bereit.has(i) || (misch > 0 && !bereit.has(i + 1))) return false;

      stift.globalAlpha = 1;
      stift.drawImage(bereit.get(i), 0, 0);
      if (misch > 0) {
        stift.globalAlpha = misch;
        stift.drawImage(bereit.get(i + 1), 0, 0);
        stift.globalAlpha = 1;
      }
      maleText(texte[misch > 0.5 ? i + 1 : i]);
      return true;
    },
    beende() {
      beendet = true;
      for (const seite of bereit.values()) seite.width = 0;
      bereit.clear();
    },
  };
}
