// "Woher kommen die Zahlen?": Quellen und Annahmen hinter der Prognose.

import { WERTE } from '../daten/prognose.js';
import { zahlText } from '../daten/training.js';

const link = (adresse, text) => `<a href="${adresse}" target="_blank" rel="noopener">${text}</a>`;

export function zeigeQuellen(feld) {
  const { aufbau, bremse, blockWochen, maxDefizit, kcalProKgFett, umsetzung } = WERTE;
  const g = ({ niedrig, mittel, hoch }) => `${zahlText(niedrig)} / ${zahlText(mittel)} / ${zahlText(hoch)} kg`;
  const prozent = (x) => `${Math.round(x * 100)} Prozent`;

  feld.innerHTML = `
    <a class="zurueck" href="#start/prognose">‹ Prognose</a>
    <h1>Woher kommen die Zahlen?</h1>
    <div class="text">
      <p>Die Prognose ist eine Schätzung aus Durchschnittswerten. Sie ist keine Zusage und keine medizinische Beratung. Einzelne Personen können deutlich darüber oder darunter liegen.</p>

      <h2>Was belegt ist</h2>
      <h3>Muskelaufbau in den ersten 10 Wochen</h3>
      <p>Eine Auswertung von 111 Studien an gesunden Männern, im Schnitt rund 10 Wochen lang. Zunahme an fettfreier Masse: Untrainierte +1,54 kg (1,12 bis 1,96), Trainierte +0,98 kg (0,17 bis 1,79). Das sind Spannen für den Durchschnitt. Fettfreie Masse enthält auch Wasser.</p>
      <p>${link('https://pmc.ncbi.nlm.nih.gov/articles/PMC7068252/', 'Benito u. a. 2020')}</p>
      <h3>Kaloriendefizit bremst</h3>
      <p>Bei rund 500 kcal Defizit pro Tag kam im Mittel kein Muskelaufbau mehr zustande.</p>
      <p>${link('https://pubmed.ncbi.nlm.nih.gov/34623696/', 'Murphy und Koehler 2021')}</p>
      <h3>Beides gleichzeitig geht</h3>
      <p>Auch Trainierte können Muskeln aufbauen und zugleich Fett verlieren.</p>
      <p>${link('https://doi.org/10.1519/SSC.0000000000000584', 'Barakat u. a. 2020: Body Recomposition: Can Trained Individuals Build Muscle and Lose Fat at the Same Time?')}</p>
      <h3>Wiedereinstieg</h3>
      <p>Nach 10 Wochen Pause war das alte Niveau nach etwa 5 Wochen wieder erreicht.</p>
      <p>${link('https://pubmed.ncbi.nlm.nih.gov/39364857/', 'Halonen u. a. 2024')}</p>

      <h2>Was Annahme ist</h2>
      <ul>
        <li>Der Aufbau wird alle ${blockWochen} Wochen um ${prozent(1 - bremse)} langsamer.</li>
        <li>Der Aufbau sinkt gleichmäßig bis ${maxDefizit} kcal Defizit.</li>
        <li>Wiedereinsteiger rechnen wie Anfänger. Nach langer Pause kann es schneller gehen.</li>
        <li>${kcalProKgFett} kcal pro kg Fett ist eine Faustregel. Dass du ${prozent(umsetzung.niedrig)} bis ${prozent(umsetzung.hoch)} des Defizits wirklich einhältst, ist geschätzt.</li>
        <li>Isst du mehr, als du verbrauchst, nimmst du auch Fett zu. Das rechnet die App nicht mit.</li>
      </ul>

      <h2>So wird gerechnet</h2>
      <ul>
        <li>Wochen = Einheiten ÷ Trainings pro Woche</li>
        <li>Muskelaufbau = G × (1 − ${zahlText(bremse)}<sup>Wochen ÷ ${blockWochen}</sup>) ÷ ${zahlText(1 - bremse)} × (1 − Defizit ÷ ${maxDefizit})</li>
        <li>G für Anfänger und Wiedereinsteiger: ${g(aufbau.anfaenger)}, für Fortgeschrittene: ${g(aufbau.fortgeschritten)} (niedrig / mittel / hoch)</li>
        <li>Fettabbau = Defizit × 7 × Wochen ÷ ${kcalProKgFett} × Umsetzung (${zahlText(umsetzung.niedrig)} / ${zahlText(umsetzung.mittel)} / ${zahlText(umsetzung.hoch)})</li>
        <li>Gewicht in der Prognose = Startgewicht + Muskelaufbau − Fettabbau</li>
      </ul>
    </div>`;
}
