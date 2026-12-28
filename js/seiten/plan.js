// Bildschirm "Plan": Wochentage und Reihenfolge der Trainingstage.

import { sicher, oeffneDialog } from '../helfer.js';
import {
  WOCHENTAGE, ladePlan, speicherePlan, schalteWochentag, neuerTag, verschiebe,
} from '../daten/plan.js';

export async function zeigePlan(feld) {
  const plan = await ladePlan();

  // Erst speichern, dann neu zeichnen: Was du siehst, ist gespeichert.
  async function aendere() {
    await speicherePlan(plan);
    zeichne();
  }

  function zeichne() {
    const anzahl = plan.wochentage.length;
    feld.innerHTML = `
      <h1>Plan</h1>

      <section>
        <h2>An welchen Tagen trainierst du?</h2>
        <div class="wochentage">
          ${WOCHENTAGE.map((t) => `
            <button type="button" data-wochentag="${t.nr}" aria-label="${t.name}"
              aria-pressed="${plan.wochentage.includes(t.nr)}">${t.kurz}</button>`).join('')}
        </div>
        <p class="hinweis">${anzahl ? `${anzahl}-mal pro Woche` : 'Tippe deine Trainingstage an.'}</p>
      </section>

      <section>
        <h2>Reihenfolge</h2>
        ${plan.tage.length
          ? `<ol class="liste">${plan.tage.map(zeile).join('')}</ol>
             <p class="hinweis">Nach dem letzten Training geht es wieder von vorne los.</p>`
          : `<div class="leer"><p>Noch kein Training angelegt. Fang zum Beispiel mit „Oberkörper“ an.</p></div>`}
        <button type="button" class="knopf haupt breit" data-neu>Training hinzufügen</button>
      </section>`;

    for (const knopf of feld.querySelectorAll('[data-wochentag]')) {
      knopf.addEventListener('click', () => {
        plan.wochentage = schalteWochentag(plan.wochentage, Number(knopf.dataset.wochentag));
        aendere();
      });
    }
    for (const knopf of feld.querySelectorAll('[data-richtung]')) {
      knopf.addEventListener('click', () => {
        plan.tage = verschiebe(plan.tage, Number(knopf.dataset.index), Number(knopf.dataset.richtung));
        aendere();
      });
    }
    feld.querySelector('[data-neu]').addEventListener('click', frageNachNamen);
  }

  function zeile(tag, index) {
    const n = tag.uebungen.length;
    const name = sicher(tag.name);
    return `
      <li class="zeile">
        <a class="zeile-haupt" href="#plan/tag/${tag.id}">
          <span class="scheibe">${index + 1}</span>
          <span class="zeile-text">
            <strong>${name}</strong>
            <span>${n === 0 ? 'Übungen eintragen' : n === 1 ? '1 Übung' : `${n} Übungen`}</span>
          </span>
        </a>
        <button type="button" class="pfeil" data-index="${index}" data-richtung="-1"
          aria-label="${name} nach oben" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="pfeil" data-index="${index}" data-richtung="1"
          aria-label="${name} nach unten" ${index === plan.tage.length - 1 ? 'disabled' : ''}>↓</button>
      </li>`;
  }

  function frageNachNamen() {
    oeffneDialog({
      titel: 'Neues Training',
      ok: 'Hinzufügen',
      inhalt: `
        <label for="feld-name">Name</label>
        <input id="feld-name" name="name" maxlength="40" autocomplete="off" placeholder="z. B. Oberkörper">`,
      nachOeffnen: (dialog) => dialog.querySelector('input').focus(),
      async beiOk(dialog) {
        const name = dialog.querySelector('input').value.trim();
        if (!name) return 'Bitte gib einen Namen ein.';
        const tag = neuerTag(name);
        plan.tage.push(tag);
        await speicherePlan(plan);
        location.hash = `#plan/tag/${tag.id}`;
      },
    });
  }

  zeichne();
}
