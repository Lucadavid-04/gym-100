// Bildschirm "Training": das laufende Training oder das nächste zum Starten,
// darunter alle vergangenen.

import { sicher, melde, oeffneDialog } from '../helfer.js';
import { satzEditor } from '../satzeditor.js';
import { ladePlan, ladeNamen } from '../daten/plan.js';
import { ladeFotos } from '../daten/fotos.js';
import {
  ANZAHL_ZIEL, ladeTrainings, speichereTraining, loescheTraining, naechsterIndex, letzteSaetze,
  erstelleTraining, zaehleSaetze, schliesseAb, saetzeText, datumText, heute,
} from '../daten/training.js';

export async function zeigeTraining(feld) {
  const [plan, namen, { fertige, laufendes }, fotos] =
    await Promise.all([ladePlan(), ladeNamen(), ladeTrainings(), ladeFotos()]);
  const fotoZeile = fotoHinweis(fotos.some((f) => f.datum === heute()));

  if (laufendes) zeigeLaufendes(feld, laufendes, namen, fertige, fotoZeile);
  else zeigeUebersicht(feld, plan, namen, fertige, fotoZeile);
}

// Das Foto ist freiwillig und geht vor oder während des Trainings.
const fotoHinweis = (vorhanden) => vorhanden
  ? '<p class="foto-zeile">Foto von heute ist gespeichert ✓</p>'
  : '<a class="knopf breit foto-zeile" href="#fotos/aufnahme">Foto machen (freiwillig)</a>';

// ---------- Vor dem Training ----------

function zeigeUebersicht(feld, plan, namen, fertige, fotoZeile) {
  const index = naechsterIndex(plan, fertige);
  const tag = plan.tage[index];

  feld.innerHTML = `
    <h1>Training</h1>
    ${!tag ? `
      <div class="leer"><p>Du hast noch keinen Plan. Leg zuerst fest, was du trainierst.</p>
        <a class="knopf haupt breit" href="#plan">Zum Plan</a></div>`
    : !tag.uebungen.length ? `
      <div class="leer"><p>Als Nächstes ist „${sicher(tag.name)}“ dran, aber es stehen noch keine Übungen drin.</p>
        <a class="knopf haupt breit" href="#plan/tag/${tag.id}">Übungen eintragen</a></div>`
    : `
      <section>
        <h2>Als Nächstes: ${sicher(tag.name)}</h2>
        <ol class="liste">${tag.uebungen.map((e) => vorschau(e, namen, fertige)).join('')}</ol>
        ${fotoZeile}
        <button type="button" class="knopf haupt breit" data-start>Training starten</button>
      </section>`}
    ${fertige.length ? `
      <section>
        <h2>Vergangene Trainings</h2>
        <ol class="liste">${fertige.map(vergangenes).reverse().join('')}</ol>
      </section>` : ''}`;

  feld.querySelector('[data-start]')?.addEventListener('click', async (ereignis) => {
    ereignis.currentTarget.disabled = true; // gegen Doppeltipp
    await speichereTraining(erstelleTraining(plan, index, namen, fertige));
    await zeigeTraining(feld);
    scrollTo(0, 0);
  });
}

function vorschau({ uebungId, saetze, wdh }, namen, fertige) {
  const letzte = letzteSaetze(fertige, uebungId);
  return `
    <li class="zeile"><a class="zeile-haupt" href="#training/verlauf/${uebungId}">
      <span class="zeile-text">
        <strong>${sicher(namen.get(uebungId))}</strong>
        <span class="umbruch">Ziel: ${saetze} × ${wdh}</span>
        ${letzte ? `<span class="umbruch">Letztes Mal: ${saetzeText(letzte)}</span>` : ''}
      </span>
    </a></li>`;
}

const vergangenes = (training, i) => `
  <li class="zeile"><a class="zeile-haupt" href="#training/ansehen/${training.id}">
    <span class="scheibe nummer">${i + 1}</span>
    <span class="zeile-text"><strong>${sicher(training.tagName)}</strong><span>${datumText(training.datum)}</span></span>
  </a></li>`;

// ---------- Während des Trainings ----------

function zeigeLaufendes(feld, training, namen, fertige, fotoZeile) {
  feld.innerHTML = `
    <h1>${sicher(training.tagName)}</h1>
    <p class="untertitel">Training ${fertige.length + 1} von ${ANZAHL_ZIEL}, ${datumText(training.datum)}</p>
    ${fotoZeile}
    <div data-editor></div>
    <div class="abschluss">
      <button type="button" class="knopf haupt" data-abschliessen>Training abschließen</button>
      <button type="button" class="knopf gefahr-leise" data-verwerfen>Training verwerfen</button>
    </div>`;

  satzEditor(feld.querySelector('[data-editor]'), {
    training,
    namen,
    laufend: true,
    letzte: (uebungId) => letzteSaetze(fertige, uebungId),
    speichere: () => speichereTraining(training),
  });

  feld.querySelector('[data-abschliessen]').addEventListener('click', () => {
    const { fertig, offen } = zaehleSaetze(training);
    if (!fertig) return melde('Hake zuerst mindestens einen Satz ab.');
    oeffneDialog({
      titel: 'Training abschließen?',
      ok: 'Abschließen',
      inhalt: `<p>${fertig} ${fertig === 1 ? 'Satz' : 'Sätze'} geschafft.${
        offen ? ` ${offen} nicht abgehakt, ${offen === 1 ? 'dieser wird' : 'diese werden'} nicht gespeichert.` : ''}</p>`,
      async beiOk() {
        await speichereTraining(schliesseAb(training));
        await zeigeTraining(feld);
        scrollTo(0, 0);
        melde(`Geschafft! ${fertige.length + 1} von ${ANZAHL_ZIEL}.`);
      },
    });
  });

  feld.querySelector('[data-verwerfen]').addEventListener('click', () => {
    oeffneDialog({
      titel: 'Training verwerfen?',
      ok: 'Verwerfen',
      gefahr: true,
      inhalt: '<p>Alle Eingaben dieses Trainings werden gelöscht. Der Zähler ändert sich nicht.</p>',
      async beiOk() {
        await loescheTraining(training.id);
        await zeigeTraining(feld);
        scrollTo(0, 0);
      },
    });
  });
}
