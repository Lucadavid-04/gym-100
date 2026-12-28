// Ein vergangenes Training ansehen, korrigieren oder löschen.

import { sicher, melde, oeffneDialog } from '../helfer.js';
import { satzEditor } from '../satzeditor.js';
import { ladeNamen } from '../daten/plan.js';
import {
  ANZAHL_ZIEL, ladeTrainings, speichereTraining, loescheTraining, letzteSaetze, sortiere, heute,
} from '../daten/training.js';

export async function zeigeVergangenes(feld, id) {
  const [namen, { fertige }] = await Promise.all([ladeNamen(), ladeTrainings()]);
  const training = fertige.find((t) => t.id === id);
  if (!training) return location.replace('#training');

  function zeichne() {
    const reihe = sortiere(fertige);
    const platz = reihe.indexOf(training);

    feld.innerHTML = `
      <a class="zurueck" href="#training">‹ Training</a>
      <h1>${sicher(training.tagName)}</h1>
      <p class="untertitel">Training ${platz + 1} von ${ANZAHL_ZIEL}. Tippe einen Satz an, um ihn zu ändern.</p>
      <section>
        <label for="datum">Datum</label>
        <input id="datum" type="date" max="${heute()}" value="${training.datum}" required>
      </section>
      <div data-editor></div>
      <div class="abschluss">
        <button type="button" class="knopf gefahr-leise" data-loeschen>Training löschen</button>
      </div>`;

    satzEditor(feld.querySelector('[data-editor]'), {
      training,
      namen,
      laufend: false,
      letzte: (uebungId) => letzteSaetze(reihe.slice(0, platz), uebungId),
      speichere: () => speichereTraining(training),
    });

    // Beim Verlassen des Feldes prüfen, nicht bei jeder Ziffer.
    const datum = feld.querySelector('#datum');
    datum.addEventListener('blur', async () => {
      if (datum.value === training.datum) return;
      if (!datum.value || datum.value > heute()) {
        datum.value = training.datum;
        return melde('Bitte wähle ein Datum, das nicht in der Zukunft liegt.');
      }
      training.datum = datum.value;
      await speichereTraining(training);
      zeichne();
    });

    feld.querySelector('[data-loeschen]').addEventListener('click', () => {
      oeffneDialog({
        titel: 'Training löschen?',
        ok: 'Löschen',
        gefahr: true,
        inhalt: `<p>Das lässt sich nicht rückgängig machen. Danach stehst du bei ${fertige.length - 1} von ${ANZAHL_ZIEL}.</p>`,
        async beiOk() {
          await loescheTraining(training.id);
          location.replace('#training');
        },
      });
    });
  }

  zeichne();
}
