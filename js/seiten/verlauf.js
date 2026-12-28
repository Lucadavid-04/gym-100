// Verlauf einer Übung: Kurve und darunter alle Werte.

import { sicher } from '../helfer.js';
import { kurve } from '../kurve.js';
import { ladeNamen } from '../daten/plan.js';
import { verlaufVon } from '../daten/kraft.js';
import { ladeTrainings, saetzeText, datumText, zahlText } from '../daten/training.js';

export async function zeigeVerlauf(feld, uebungId) {
  const [namen, { fertige }] = await Promise.all([ladeNamen(), ladeTrainings()]);
  if (!namen.has(uebungId)) return location.replace('#training');

  const name = sicher(namen.get(uebungId));
  const { mitGewicht, eintraege } = verlaufVon(fertige, uebungId);
  const einheit = mitGewicht ? 'kg' : 'Wdh.';

  feld.innerHTML = `
    <a class="zurueck" href="#training">‹ Zurück</a>
    <h1>${name}</h1>
    ${eintraege.length ? `
      <section>
        <h2>${mitGewicht ? 'Geschätztes Maximalgewicht' : 'Meiste Wiederholungen in einem Satz'}</h2>
        <div data-kurve></div>
        ${mitGewicht ? '<p class="hinweis">So viel könntest du vermutlich einmal heben. Berechnet aus deinem besten Satz: Gewicht × (1 + Wiederholungen ÷ 30).</p>' : ''}
      </section>
      <section>
        <h2>Alle Trainings</h2>
        <ol class="liste">${eintraege.map((e) => `
          <li class="zeile"><a class="zeile-haupt" href="#training/ansehen/${e.trainingId}">
            <span class="zeile-text">
              <strong>${zahlText(e.wert, 1)} ${einheit}</strong>
              <span class="umbruch">${saetzeText(e.saetze)}</span>
              <span class="umbruch">${datumText(e.datum)}</span>
            </span></a></li>`).reverse().join('')}</ol>
      </section>`
    : '<div class="leer"><p>Noch keine Werte. Nach deinem ersten abgeschlossenen Training siehst du hier deine Kurve.</p></div>'}`;

  // Der Zurück-Link führt dahin, wo du herkamst (Training, altes Training ...).
  if (history.length > 1) {
    feld.querySelector('.zurueck').addEventListener('click', (ereignis) => {
      ereignis.preventDefault();
      history.back();
    });
  }
  if (eintraege.length) kurve(feld.querySelector('[data-kurve]'), eintraege, { einheit, name });
}
