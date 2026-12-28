// Bildschirm für ein einzelnes Training im Plan: Name und Übungen.

import { sicher, melde, oeffneDialog, zahlenfeld, aktiviereZahlenfelder } from '../helfer.js';
import {
  MAX_SAETZE, MAX_WDH, VORSCHLAEGE, ladePlan, speicherePlan, ladeUebungen, speichereUebung,
  kopiereTag, verschiebe, findeUebung, pruefeZahl,
} from '../daten/plan.js';

export async function zeigeTrainingstag(feld, id) {
  const plan = await ladePlan();
  const uebungen = await ladeUebungen();
  const tag = plan.tage.find((t) => t.id === id);
  if (!tag) return location.replace('#plan');

  const uebungVon = (eintrag) => uebungen.find((u) => u.id === eintrag.uebungId);

  async function aendere() {
    await speicherePlan(plan);
    zeichne();
  }

  function zeichne() {
    feld.innerHTML = `
      <a class="zurueck" href="#plan">‹ Plan</a>
      <label class="unsichtbar" for="tagname">Name des Trainings</label>
      <input id="tagname" class="titelfeld" maxlength="40" autocomplete="off" value="${sicher(tag.name)}">

      <section>
        <h2>Übungen</h2>
        ${tag.uebungen.length
          ? `<ol class="liste">${tag.uebungen.map(zeile).join('')}</ol>`
          : `<div class="leer"><p>Noch keine Übungen eingetragen.</p></div>`}
        <button type="button" class="knopf haupt breit" data-neu>Übung hinzufügen</button>
      </section>

      <section class="nebenaktionen">
        <button type="button" class="knopf" data-kopieren>Training kopieren</button>
        <button type="button" class="knopf gefahr-leise" data-loeschen>Training löschen</button>
      </section>`;

    // Der Name wird bei jedem Buchstaben gespeichert. Leer lassen geht nicht.
    const namensfeld = feld.querySelector('#tagname');
    namensfeld.addEventListener('input', () => {
      if (!namensfeld.value.trim()) return;
      tag.name = namensfeld.value.trim();
      speicherePlan(plan);
    });
    namensfeld.addEventListener('blur', () => { namensfeld.value = tag.name; });
    namensfeld.addEventListener('keydown', (e) => { if (e.key === 'Enter') namensfeld.blur(); });

    for (const knopf of feld.querySelectorAll('[data-richtung]')) {
      knopf.addEventListener('click', () => {
        tag.uebungen = verschiebe(tag.uebungen, Number(knopf.dataset.index), Number(knopf.dataset.richtung));
        aendere();
      });
    }
    for (const knopf of feld.querySelectorAll('[data-bearbeiten]')) {
      knopf.addEventListener('click', () => bearbeite(tag.uebungen[Number(knopf.dataset.bearbeiten)]));
    }
    feld.querySelector('[data-neu]').addEventListener('click', fuegeHinzu);
    feld.querySelector('[data-kopieren]').addEventListener('click', kopiere);
    feld.querySelector('[data-loeschen]').addEventListener('click', loesche);
  }

  function zeile(eintrag, index) {
    const name = sicher(uebungVon(eintrag).name);
    return `
      <li class="zeile">
        <button type="button" class="zeile-haupt" data-bearbeiten="${index}">
          <span class="zeile-text">
            <strong>${name}</strong>
            <span>${eintrag.saetze} ${eintrag.saetze === 1 ? 'Satz' : 'Sätze'} × ${eintrag.wdh} Wdh.</span>
          </span>
        </button>
        <button type="button" class="pfeil" data-index="${index}" data-richtung="-1"
          aria-label="${name} nach oben" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="pfeil" data-index="${index}" data-richtung="1"
          aria-label="${name} nach unten" ${index === tag.uebungen.length - 1 ? 'disabled' : ''}>↓</button>
      </li>`;
  }

  const zahlenfelder = (saetze, wdh) => `
    <div class="zweispaltig">
      ${zahlenfeld('saetze', 'Sätze', saetze, MAX_SAETZE)}
      ${zahlenfeld('wdh', 'Ziel-Wdh.', wdh, MAX_WDH)}
    </div>`;

  // Liest das Fenster aus. Bei Fehlern steht ein Text in "fehler".
  function liesFormular(dialog) {
    const wert = (name) => dialog.querySelector(`[name="${name}"]`).value;
    const name = wert('name').trim();
    const saetze = pruefeZahl(wert('saetze'), MAX_SAETZE);
    const wdh = pruefeZahl(wert('wdh'), MAX_WDH);
    let fehler = null;
    if (!name) fehler = 'Bitte gib einen Namen ein.';
    else if (!saetze) fehler = `Sätze: bitte eine ganze Zahl von 1 bis ${MAX_SAETZE}.`;
    else if (!wdh) fehler = `Wiederholungen: bitte eine ganze Zahl von 1 bis ${MAX_WDH}.`;
    return { name, saetze, wdh, fehler };
  }

  const istImTag = (uebung) => tag.uebungen.some((e) => e.uebungId === uebung.id);

  function fuegeHinzu() {
    oeffneDialog({
      titel: 'Übung hinzufügen',
      ok: 'Hinzufügen',
      inhalt: `
        <label for="feld-name">Name</label>
        <input id="feld-name" name="name" maxlength="60" autocomplete="off" placeholder="Eintippen oder unten auswählen">
        <div class="vorschlaege" aria-label="Vorschläge"></div>
        ${zahlenfelder(3, 10)}`,
      nachOeffnen(dialog) {
        aktiviereZahlenfelder(dialog);
        const eingabe = dialog.querySelector('[name="name"]');
        const flaeche = dialog.querySelector('.vorschlaege');

        // Zuerst deine eigenen Übungen, dann die allgemeinen Vorschläge.
        const alle = [
          ...uebungen.filter((u) => !istImTag(u)).map((u) => u.name),
          ...VORSCHLAEGE.filter((name) => !findeUebung(uebungen, name)),
        ];
        function zeigeVorschlaege() {
          const suche = eingabe.value.trim().toLocaleLowerCase('de');
          flaeche.innerHTML = alle
            .filter((name) => name.toLocaleLowerCase('de').includes(suche))
            .map((name) => `<button type="button">${sicher(name)}</button>`).join('');
        }
        eingabe.addEventListener('input', zeigeVorschlaege);
        flaeche.addEventListener('click', (ereignis) => {
          const knopf = ereignis.target.closest('button');
          if (!knopf) return;
          eingabe.value = knopf.textContent;
          zeigeVorschlaege();
        });
        zeigeVorschlaege();
      },
      async beiOk(dialog) {
        const { name, saetze, wdh, fehler } = liesFormular(dialog);
        if (fehler) return fehler;

        let uebung = findeUebung(uebungen, name);
        if (uebung && istImTag(uebung)) return `„${uebung.name}“ steht schon in diesem Training.`;
        if (!uebung) {
          uebung = { id: crypto.randomUUID(), name };
          await speichereUebung(uebung);
          uebungen.push(uebung);
        }
        tag.uebungen.push({ uebungId: uebung.id, saetze, wdh });
        await aendere();
      },
    });
  }

  function bearbeite(eintrag) {
    const uebung = uebungVon(eintrag);
    oeffneDialog({
      titel: 'Übung bearbeiten',
      ok: 'Speichern',
      inhalt: `
        <label for="feld-name">Name</label>
        <input id="feld-name" name="name" maxlength="60" autocomplete="off" value="${sicher(uebung.name)}">
        <p class="hinweis">Ein neuer Name gilt überall, der Verlauf bleibt. Für eine andere Übung: diese entfernen und eine neue hinzufügen.</p>
        ${zahlenfelder(eintrag.saetze, eintrag.wdh)}
        <button type="button" class="knopf gefahr-leise breit" data-entfernen>Aus diesem Training entfernen</button>`,
      nachOeffnen(dialog) {
        aktiviereZahlenfelder(dialog);
        dialog.querySelector('[data-entfernen]').addEventListener('click', async () => {
          tag.uebungen = tag.uebungen.filter((e) => e !== eintrag);
          await aendere();
          dialog.close();
          melde(`„${uebung.name}“ entfernt.`);
        });
      },
      async beiOk(dialog) {
        const { name, saetze, wdh, fehler } = liesFormular(dialog);
        if (fehler) return fehler;

        const gleicherName = findeUebung(uebungen, name);
        if (gleicherName && gleicherName !== uebung) return `Eine Übung „${gleicherName.name}“ gibt es schon.`;
        if (name !== uebung.name) {
          uebung.name = name;
          await speichereUebung(uebung);
        }
        eintrag.saetze = saetze;
        eintrag.wdh = wdh;
        await aendere();
      },
    });
  }

  async function kopiere() {
    plan.tage.push(kopiereTag(tag));
    await speicherePlan(plan);
    location.hash = '#plan';
    melde(`Kopie von „${tag.name}“ steht am Ende der Reihenfolge.`);
  }

  function loesche() {
    oeffneDialog({
      titel: `„${tag.name}“ löschen?`,
      ok: 'Löschen',
      gefahr: true,
      inhalt: '<p>Das Training verschwindet aus deinem Plan. Schon gemachte Trainings bleiben gespeichert.</p>',
      async beiOk() {
        plan.tage = plan.tage.filter((t) => t !== tag);
        await speicherePlan(plan);
        location.hash = '#plan';
      },
    });
  }

  zeichne();
}
