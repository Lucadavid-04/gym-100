// Liste der Übungen mit ihren Sätzen. Wird zweimal gebraucht:
// beim laufenden Training und beim Korrigieren eines alten Trainings.
//
// Immer nur ein Satz ist aufgeklappt, dafür mit großen Knöpfen.

import { sicher, melde } from './helfer.js';
import { MAX_SAETZE, MAX_WDH, pruefeZahl } from './daten/plan.js';
import { pruefeKg, zahlText, satzText, saetzeText } from './daten/training.js';

const KG_SCHRITT = 2.5;

// laufend:   true beim laufenden Training (Sätze werden abgehakt)
// letzte:    Funktion, die zu einer uebungId die Sätze vom letzten Mal liefert
// speichere: wird nach jeder Änderung aufgerufen
export function satzEditor(feld, { training, namen, letzte, laufend, speichere }) {
  // Welcher Satz ist aufgeklappt? { u: Übung, s: Satz } oder null
  let offen = laufend ? sucheOffenen(0) : null;

  // Nächster nicht abgehakter Satz: erst ab Übung "u", danach von vorne.
  function sucheOffenen(u) {
    const n = training.uebungen.length;
    for (let i = 0; i < n; i++) {
      const uebung = (u + i) % n;
      const s = training.uebungen[uebung].saetze.findIndex((satz) => !satz.fertig);
      if (s !== -1) return { u: uebung, s };
    }
    return null;
  }

  function zeichne() {
    feld.innerHTML = training.uebungen.map(karte).join('');
    for (const element of feld.querySelectorAll('[data-aktion]')) {
      element.addEventListener('click', () =>
        AKTIONEN[element.dataset.aktion](Number(element.dataset.u), Number(element.dataset.s)));
    }
    if (offen) aktiviereEingabe();
  }

  function karte(uebung, u) {
    const vorher = letzte(uebung.uebungId);
    const ziel = `Ziel: ${uebung.zielSaetze} × ${uebung.zielWdh}`;
    return `
      <section class="karte">
        <div class="karte-kopf">
          <div class="kopfzeile">
            <h2>${sicher(namen.get(uebung.uebungId) ?? uebung.name)}</h2>
            <a class="textknopf" href="#training/verlauf/${uebung.uebungId}">Verlauf</a>
          </div>
          <p>${ziel}</p>
          <p>${vorher ? `Letztes Mal: ${saetzeText(vorher)}` : 'Noch keine früheren Werte'}</p>
        </div>
        ${uebung.saetze.map((satz, s) =>
          offen?.u === u && offen.s === s ? offenerSatz(satz, u, s) : satzZeile(satz, u, s)).join('')}
        ${uebung.saetze.length < MAX_SAETZE
          ? `<button type="button" class="neuer-satz" data-aktion="neu" data-u="${u}">+ Satz</button>` : ''}
      </section>`;
  }

  const satzZeile = (satz, u, s) => `
    <button type="button" class="satz" data-aktion="oeffne" data-u="${u}" data-s="${s}" ${satz.fertig ? 'data-fertig' : ''}>
      <span>Satz ${s + 1}</span>
      <span>${satz.kg === null ? `– kg × ${satz.wdh}` : `${zahlText(satz.kg)} kg × ${satz.wdh}`}</span>
      ${laufend && satz.fertig ? '<span class="haken" role="img" aria-label="erledigt">✓</span>' : '<span></span>'}
    </button>`;

  function offenerSatz(satz, u, s) {
    const vorher = letzte(training.uebungen[u].uebungId)?.[s];
    return `
      <div class="satz-offen">
        <div class="satz-titel">
          <span>Satz ${s + 1}</span>
          <button type="button" class="textknopf" data-aktion="entferne" data-u="${u}" data-s="${s}">Entfernen</button>
        </div>
        ${laufend && vorher ? `<p class="hinweis" style="margin:0 0 10px">Letztes Mal: ${satzText(vorher)}</p>` : ''}
        <div class="gross">
          <button type="button" data-plus="-${KG_SCHRITT}" data-wert="kg" aria-label="${zahlText(KG_SCHRITT)} kg weniger">−</button>
          <label><input name="kg" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Gewicht in kg"><span>kg</span></label>
          <button type="button" data-plus="${KG_SCHRITT}" data-wert="kg" aria-label="${zahlText(KG_SCHRITT)} kg mehr">+</button>
        </div>
        <div class="gross">
          <button type="button" data-plus="-1" data-wert="wdh" aria-label="Eine Wiederholung weniger">−</button>
          <label><input name="wdh" inputmode="numeric" autocomplete="off" aria-label="Wiederholungen"><span>Wdh.</span></label>
          <button type="button" data-plus="1" data-wert="wdh" aria-label="Eine Wiederholung mehr">+</button>
        </div>
        <button type="button" class="knopf haupt breit" data-aktion="fertig" data-u="${u}" data-s="${s}">
          ${laufend ? 'Satz geschafft' : 'Fertig'}</button>
      </div>`;
  }

  // Verbindet die beiden großen Zahlen mit dem aufgeklappten Satz.
  function aktiviereEingabe() {
    const { saetze } = training.uebungen[offen.u];
    const satz = saetze[offen.s];
    const eingaben = {
      kg: feld.querySelector('.gross [name="kg"]'),
      wdh: feld.querySelector('.gross [name="wdh"]'),
    };
    const zeigeWert = (art) => {
      eingaben[art].value = satz[art] === null ? '' : zahlText(satz[art]);
    };
    // Folgende Sätze mit demselben Gewicht ziehen mit, damit du ein neues
    // Gewicht nur einmal eingeben musst. Abgehakte Sätze bleiben, wie sie sind.
    const mitziehende = laufend
      ? saetze.slice(offen.s + 1).filter((s) => !s.fertig && s.kg === satz.kg)
      : [];

    function setze(art, wert) {
      satz[art] = wert;
      if (art === 'kg') for (const s of mitziehende) s.kg = wert;
      feld.querySelectorAll(`.satz[data-u="${offen.u}"]`).forEach((zeile) => {
        const s = saetze[Number(zeile.dataset.s)];
        if (mitziehende.includes(s)) zeile.children[1].textContent = `${zahlText(s.kg)} kg × ${s.wdh}`;
      });
      speichere();
    }

    for (const art of ['kg', 'wdh']) {
      const eingabe = eingaben[art];
      zeigeWert(art);
      eingabe.addEventListener('focus', () => eingabe.select());
      eingabe.addEventListener('input', () => {
        const wert = art === 'kg' ? pruefeKg(eingabe.value) : pruefeZahl(eingabe.value, MAX_WDH);
        if (wert !== null) setze(art, wert);
      });
      // Ungültiges verschwindet, der letzte gültige Wert steht wieder da.
      eingabe.addEventListener('blur', () => zeigeWert(art));
      eingabe.addEventListener('keydown', (e) => { if (e.key === 'Enter') eingabe.blur(); });
    }
    for (const knopf of feld.querySelectorAll('[data-plus]')) {
      knopf.addEventListener('click', () => {
        const art = knopf.dataset.wert;
        const [min, max] = art === 'kg' ? [0, 999] : [1, MAX_WDH];
        setze(art, Math.min(max, Math.max(min, (satz[art] ?? 0) + Number(knopf.dataset.plus))));
        zeigeWert(art);
      });
    }
  }

  const AKTIONEN = {
    oeffne(u, s) {
      offen = { u, s };
      zeichne();
    },

    async fertig(u, s) {
      const satz = training.uebungen[u].saetze[s];
      if (satz.kg === null) return melde('Trag zuerst das Gewicht ein. Ohne Zusatzgewicht: 0.');
      satz.fertig = true;
      await speichere();
      offen = laufend ? sucheOffenen(u) : null;
      zeichne();
      feld.querySelector('.satz-offen')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },

    async neu(u) {
      const uebung = training.uebungen[u];
      const vorlage = uebung.saetze.at(-1) ?? { kg: null, wdh: uebung.zielWdh };
      uebung.saetze.push({ kg: vorlage.kg, wdh: vorlage.wdh, fertig: !laufend });
      await speichere();
      offen = { u, s: uebung.saetze.length - 1 };
      zeichne();
    },

    async entferne(u, s) {
      const { saetze } = training.uebungen[u];
      if (!laufend && training.uebungen.flatMap((x) => x.saetze).length === 1) {
        return melde('Das ist der letzte Satz. Lösche stattdessen das ganze Training.');
      }
      saetze.splice(s, 1);
      if (!laufend && !saetze.length) training.uebungen.splice(u, 1);
      await speichere();
      offen = laufend ? sucheOffenen(u) : null;
      zeichne();
    },
  };

  zeichne();
}
