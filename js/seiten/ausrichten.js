// Ein Foto verschieben, drehen und zoomen, bis es zum ersten Foto passt.
// Das Foto selbst bleibt unverändert, gespeichert wird nur die Ausrichtung.

import { melde } from '../helfer.js';
import { ladeAlsBild } from '../bild.js';
import { maleFoto } from '../film.js';
import { ladeFotos, ladeBild, aendereFoto, fotoTitel } from '../daten/fotos.js';
import { ladeTrainings } from '../daten/training.js';
import {
  UNVERAENDERT, ZOOM, DREHUNG_MAX, bewege, imErlaubten, imZeitraffer,
} from '../daten/zeitraffer.js';

export async function zeigeAusrichten(feld, id) {
  const [fotos, { fertige, laufendes }] = await Promise.all([ladeFotos(), ladeTrainings()]);
  const foto = fotos.find((f) => f.id === id);
  if (!foto) return location.replace('#fotos/zeitraffer');
  const trainings = laufendes ? [...fertige, laufendes] : fertige;

  // Alle Fotos richten sich nach demselben, sonst verrutscht es nach und nach.
  const vorlage = fotos.find(imZeitraffer);
  const hatVorlage = vorlage && vorlage !== foto;
  const [bild, vorlagenBild] = await Promise.all([
    ladeBild(id).then(ladeAlsBild),
    hatVorlage ? ladeBild(vorlage.id).then(ladeAlsBild) : null,
  ]);

  let a = { ...UNVERAENDERT, ...foto.ausrichtung };
  let sichtbar = hatVorlage ? 0.5 : 1;

  const regler = (name, text, min, max, schritt) => `
    <label class="deckkraft"><span>${text}</span>
      <input type="range" data-regler="${name}" min="${min}" max="${max}" step="${schritt}"></label>`;

  feld.innerHTML = `
    <a class="zurueck" href="#fotos/zeitraffer">‹ Abbrechen</a>
    <h1 class="unsichtbar">${fotoTitel(foto, trainings)} ausrichten</h1>
    <canvas class="buehne ausrichten" width="720" height="960" tabindex="0" role="application"
      aria-label="Foto verschieben: mit dem Finger oder den Pfeiltasten"></canvas>
    <p class="hinweis mittig">${hatVorlage
      ? 'Verschiebe das Foto, bis es auf dem ersten liegt. Mit zwei Fingern drehst und zoomst du.'
      : 'Das ist dein erstes Foto. Alle anderen richten sich danach.'}</p>
    ${hatVorlage ? regler('sichtbar', 'Sichtbar', 0, 1, 0.01) : ''}
    ${regler('drehung', 'Drehen', -DREHUNG_MAX, DREHUNG_MAX, 0.5)}
    ${regler('zoom', 'Zoom', ZOOM.min, ZOOM.max, 0.01)}
    <div class="dialog-knoepfe">
      <button type="button" class="knopf" data-viertel>90° drehen</button>
      <button type="button" class="knopf" data-zurueck>Zurücksetzen</button>
    </div>
    <button type="button" class="knopf haupt breit abstand-klein" data-speichern>Speichern</button>`;

  const flaeche = feld.querySelector('canvas');
  const stift = flaeche.getContext('2d');

  function male() {
    stift.fillRect(0, 0, flaeche.width, flaeche.height);
    if (hatVorlage) maleFoto(stift, vorlagenBild, vorlage.ausrichtung);
    maleFoto(stift, bild, a, sichtbar);
    for (const r of feld.querySelectorAll('[data-regler]')) {
      r.value = r.dataset.regler === 'sichtbar' ? sichtbar : a[r.dataset.regler];
    }
  }
  const setze = (neu) => { a = imErlaubten({ ...a, ...neu }); male(); };

  for (const r of feld.querySelectorAll('[data-regler]')) {
    r.addEventListener('input', () => {
      if (r.dataset.regler === 'sichtbar') { sichtbar = Number(r.value); male(); }
      else setze({ [r.dataset.regler]: Number(r.value) });
    });
  }
  feld.querySelector('[data-viertel]').addEventListener('click', () => setze({ viertel: (a.viertel + 1) % 4 }));
  feld.querySelector('[data-zurueck]').addEventListener('click', () => setze(UNVERAENDERT));

  // Finger auf dem Bild. Es zählen höchstens zwei.
  const finger = new Map();
  const punkt = (e) => {
    const r = flaeche.getBoundingClientRect();
    return { x: (e.clientX - r.left - r.width / 2) / r.width, y: (e.clientY - r.top - r.height / 2) / r.width };
  };
  flaeche.addEventListener('pointerdown', (e) => {
    if (finger.size >= 2) return;
    flaeche.setPointerCapture(e.pointerId);
    finger.set(e.pointerId, punkt(e));
  });
  flaeche.addEventListener('pointermove', (e) => {
    if (!finger.has(e.pointerId)) return;
    const alt = [...finger.values()];
    finger.set(e.pointerId, punkt(e));
    a = bewege(a, alt, [...finger.values()]);
    male();
  });
  for (const art of ['pointerup', 'pointercancel']) {
    flaeche.addEventListener(art, (e) => finger.delete(e.pointerId));
  }
  flaeche.addEventListener('keydown', (e) => {
    const weg = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!weg) return;
    e.preventDefault();
    setze({ x: a.x + weg[0] * 0.005, y: a.y + weg[1] * 0.005 });
  });

  feld.querySelector('[data-speichern]').addEventListener('click', async () => {
    foto.ausrichtung = a;
    await aendereFoto(foto);
    location.hash = '#fotos/zeitraffer';
    melde('Ausrichtung gespeichert.');
  });

  male();
}
