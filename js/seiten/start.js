// Startbildschirm: Fortschrittsring, nächstes Training, kleine Kraftkurve.

import { sicher } from '../helfer.js';
import { kurve } from '../kurve.js';
import { ladePlan, ladeNamen, ladeStartUebung, speichereStartUebung } from '../daten/plan.js';
import { verlaufVon, trainierteUebungen } from '../daten/kraft.js';
import { ladeLetzteSicherung } from '../daten/sicherung.js';
import {
  ANZAHL_ZIEL, ladeTrainings, speichereTraining, erstelleTraining, naechsterIndex,
  naechsterTermin, terminText, datumText,
} from '../daten/training.js';

export async function zeigeStart(feld) {
  const [plan, namen, { fertige, laufendes }, gemerkt, gesichert] = await Promise.all([
    ladePlan(), ladeNamen(), ladeTrainings(), ladeStartUebung(), ladeLetzteSicherung()]);
  const index = naechsterIndex(plan, fertige);

  feld.innerHTML = `
    ${ring(fertige.length)}
    ${naechstes(plan.tage[index], laufendes, naechsterTermin(plan.wochentage, fertige))}
    <section data-kraft></section>
    <p class="hinweis sichern-link"><a href="#start/sicherung">Daten sichern</a><br>
      Letzte Sicherung: ${gesichert ? datumText(gesichert) : 'noch keine'}</p>`;

  feld.querySelector('[data-start]')?.addEventListener('click', async (ereignis) => {
    ereignis.currentTarget.disabled = true; // gegen Doppeltipp
    await speichereTraining(erstelleTraining(plan, index, namen, fertige));
    location.hash = '#training';
  });

  zeigeKraft(feld.querySelector('[data-kraft]'), fertige, namen, gemerkt);
}

// Der Ring hat 100 Striche, einen pro Training. Alle 20 ist einer länger.
function ring(anzahl) {
  const striche = Array.from({ length: ANZAHL_ZIEL }, (_, i) => {
    const etappe = (i + 1) % 20 === 0;
    return `<line x1="120" x2="120" y1="${etappe ? 4 : 10}" y2="30"
      transform="rotate(${(i + 1) * 360 / ANZAHL_ZIEL} 120 120)" ${i < anzahl ? 'class="voll"' : ''}/>`;
  }).join('');
  return `
    <a class="ring" href="#start/prognose">
      <svg viewBox="0 0 240 240" aria-hidden="true">${striche}</svg>
      <h1><strong>${anzahl}</strong> <span>von ${ANZAHL_ZIEL}</span></h1>
    </a>
    <p class="ring-hinweis"><a href="#start/prognose" tabindex="-1">Prognose ansehen ›</a></p>
    ${anzahl >= ANZAHL_ZIEL ? '<p class="geschafft">Challenge geschafft!</p>' : ''}`;
}

function naechstes(tag, laufendes, termin) {
  const karte = (oben, titel, knopf) => `
    <section class="naechstes">
      <p>${oben}</p>
      <h2>${titel}</h2>
      ${knopf}
    </section>`;
  const link = (ziel, text) => `<a class="knopf haupt breit" href="${ziel}">${text}</a>`;

  if (laufendes) {
    return karte('Läuft gerade', sicher(laufendes.tagName), link('#training', 'Training fortsetzen'));
  }
  if (!tag) {
    return karte('Los geht’s', 'Leg zuerst deinen Plan an', link('#plan', 'Zum Plan'));
  }
  const wann = termin ? `Nächstes Training: ${terminText(termin)}` : 'Nächstes Training (noch keine Wochentage im Plan)';
  return karte(wann, sicher(tag.name), tag.uebungen.length
    ? '<button type="button" class="knopf haupt breit" data-start>Training starten</button>'
    : link(`#plan/tag/${tag.id}`, 'Übungen eintragen'));
}

function zeigeKraft(feld, fertige, namen, gemerkt) {
  // Häufigste Übung zuerst. Sie wird gezeigt, bis du selbst eine auswählst.
  const ids = trainierteUebungen(fertige).filter((id) => namen.has(id));
  if (!ids.length) {
    feld.innerHTML = '<div class="leer"><p>Nach deinem ersten Training siehst du hier deine Kraftkurve.</p></div>';
    return;
  }
  const gewaehlt = ids.includes(gemerkt) ? gemerkt : ids[0];

  feld.innerHTML = `
    <div class="auswahlfeld">
      <select aria-label="Übung für die Kraftkurve">
        ${ids.map((id) => `<option value="${id}" ${id === gewaehlt ? 'selected' : ''}>${sicher(namen.get(id))}</option>`).join('')}
      </select>
    </div>
    <div data-kurve></div>`;

  function zeichne(id) {
    const { mitGewicht, eintraege } = verlaufVon(fertige, id);
    kurve(feld.querySelector('[data-kurve]'), eintraege, {
      einheit: mitGewicht ? 'kg' : 'Wdh.',
      zusatz: mitGewicht ? 'geschätztes Maximum' : 'bester Satz',
      name: sicher(namen.get(id)),
      hoehe: 130,
    });
  }
  const auswahl = feld.querySelector('select');
  auswahl.addEventListener('change', () => {
    zeichne(auswahl.value);
    speichereStartUebung(auswahl.value);
  });
  zeichne(gewaehlt);
}
