// Bildschirm "Prognose": Was ist nach 20, 40, 60, 80 und 100 Einheiten möglich?

import { melde } from '../helfer.js';
import { figur } from '../figur.js';
import { bildAdressen } from '../bild.js';
import { ladePlan } from '../daten/plan.js';
import { ladeFotos, fotoTitel, trainingsStand } from '../daten/fotos.js';
import { ladeTrainings, datumText, zahlText, pruefeKg, heute } from '../daten/training.js';
import {
  ETAPPEN, WERTE, ZIELE, ERFAHRUNG, berechne, gewichtsSpanne, vergleiche, fettanteil, zuVielAbnahme,
  etappenDatum, ladeAngaben, speichereAngaben, ladeGewichte, speichereGewichte, mitGewicht,
} from '../daten/prognose.js';

const eins = (zahl) => zahl.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const spanne = (s, einheit) => `
  <strong>${eins(s.niedrig)} bis ${eins(s.hoch)} ${einheit}</strong>
  <span class="mittelwert">Mitte ${eins(s.mittel)}</span>`;

export async function zeigePrognose(feld) {
  const plan = await ladePlan();
  const [angaben, { fertige }, fotos, gespeicherteGewichte] =
    await Promise.all([ladeAngaben(plan), ladeTrainings(), ladeFotos(), ladeGewichte()]);
  let gewichte = gespeicherteGewichte;
  const adressen = bildAdressen();
  const vorschau = new Map(); // jedes Foto bekommt nur eine Adresse

  const optionen = (liste, gewaehlt) => liste.map(({ id, name }) =>
    `<option value="${id}" ${id === gewaehlt ? 'selected' : ''}>${name}</option>`).join('');

  feld.innerHTML = `
    <a class="zurueck" href="#start">‹ Start</a>
    <h1>Prognose</h1>
    <p class="untertitel">Was ist mit 100 Einheiten realistisch? Eine Schätzung aus Durchschnittswerten, keine Zusage und keine medizinische Beratung.
      <a href="#start/quellen">Woher kommen die Zahlen?</a></p>

    <details class="karte angaben" ${angaben.gewicht ? '' : 'open'}>
      <summary>Deine Angaben</summary>
      <div class="angaben-inhalt">
        <label for="p-ziel">Ziel</label>
        <select id="p-ziel" name="ziel">${optionen(ZIELE, angaben.ziel)}</select>
        <label for="p-defizit">Kaloriendefizit pro Tag: <output data-defizit></output></label>
        <input id="p-defizit" name="defizit" type="range" min="0" max="${WERTE.maxDefizit}" step="25" value="${angaben.defizit}">
        <label for="p-erfahrung">Erfahrung</label>
        <select id="p-erfahrung" name="erfahrung">${optionen(ERFAHRUNG, angaben.erfahrung)}</select>
        <label for="p-woche">Trainings pro Woche</label>
        <select id="p-woche" name="proWoche">${optionen([1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: n, name: n })), angaben.proWoche)}</select>
        <div class="zweispaltig">
          <div><label for="p-gewicht">Startgewicht in kg</label>
            <input id="p-gewicht" name="gewicht" inputmode="decimal" autocomplete="off" value="${angaben.gewicht ? zahlText(angaben.gewicht) : ''}"></div>
          <div><label for="p-kfa">Körperfett in %</label>
            <input id="p-kfa" name="kfa" inputmode="decimal" autocomplete="off" placeholder="freiwillig" value="${angaben.kfa ? zahlText(angaben.kfa) : ''}"></div>
        </div>
        <p class="hinweis oben">Startgewicht heißt: dein Gewicht am Anfang der Challenge.</p>
      </div>
    </details>

    <div data-warnung></div>
    <ol class="zeitstrahl" data-zeitstrahl></ol>
    <p class="hinweis">Die Figuren sind nur eine Veranschaulichung, kein Bild von dir.</p>

    <section class="abstand">
      <h2>Dein Gewicht</h2>
      <div data-vergleich></div>
      <form class="gewicht-form" novalidate>
        <input name="kg" inputmode="decimal" autocomplete="off" placeholder="Gewicht heute in kg" aria-label="Gewicht heute in kg">
        <button type="submit" class="knopf haupt">Eintragen</button>
      </form>
      <ul class="liste abstand-klein" data-gewichte></ul>
    </section>`;

  const finde = (name) => feld.querySelector(`[data-${name}]`);

  // ---------- Etappen ----------

  function bildVon(foto) {
    if (!vorschau.has(foto)) vorschau.set(foto, adressen.fuer(foto.vorschau));
    return `<figure><img src="${vorschau.get(foto)}" alt=""><figcaption>${fotoTitel(foto, fertige)}</figcaption></figure>`;
  }

  // Dein echtes Foto dieser Etappe: das erste ab dieser Nummer, vor der nächsten.
  function fotosZur(etappe) {
    if (fertige.length < etappe) return '';
    const passend = fotos.find((f) => {
      const { nummer } = trainingsStand(f.datum, fertige);
      return nummer >= etappe && nummer < etappe + 20;
    });
    if (!passend || passend === fotos[0]) return '<p class="hinweis">Von dieser Etappe gibt es noch kein Foto.</p>';
    return `<div class="etappen-fotos">${bildVon(fotos[0])}${bildVon(passend)}</div>`;
  }

  function etappe(n) {
    const p = berechne(n, angaben);
    const { erreicht, datum } = etappenDatum(n, fertige, angaben.proWoche);
    const anteil = angaben.gewicht && angaben.kfa ? fettanteil(angaben.gewicht, angaben.kfa, p) : null;
    return `
      <li ${erreicht ? 'class="erreicht"' : ''} data-etappe="${n}">
        ${figur(p.muskeln.mittel, p.fett?.mittel)}
        <div>
          <h2>${n} Einheiten</h2>
          <p class="etappen-datum">${erreicht ? 'Geschafft am' : 'Etwa'} ${datumText(datum)}</p>
          <dl>
            <dt>Muskelaufbau</dt>
            <dd>${angaben.defizit >= WERTE.maxDefizit ? '<strong>im Mittel keiner</strong>' : spanne(p.muskeln, 'kg')}</dd>
            ${p.fett ? `<dt>Fettabbau</dt><dd>${spanne(p.fett, 'kg')}</dd>` : ''}
            ${anteil ? `<dt>Körperfett dann</dt><dd>${spanne(anteil, '%')}</dd>` : ''}
          </dl>
        </div>
        ${fotosZur(n)}
      </li>`;
  }

  function zeichnePrognose() {
    finde('defizit').textContent = `${angaben.defizit} kcal`;
    finde('zeitstrahl').innerHTML = `
      <li class="erreicht">${figur()}<div><h2>Start</h2>
        <p class="etappen-datum">${angaben.gewicht ? `${zahlText(angaben.gewicht)} kg` : 'So fängst du an'}</p></div></li>
      ${ETAPPEN.map(etappe).join('')}`;
    finde('warnung').innerHTML = zuVielAbnahme(angaben.gewicht, berechne(100, angaben))
      ? '<p class="warnung">Das wäre mehr als ein Zehntel deines Körpergewichts. Wähle ein kleineres Defizit oder sprich vorher mit einer Ärztin oder einem Arzt.</p>' : '';
    zeichneGewicht();
  }

  // ---------- Gewicht ----------

  function zeichneGewicht() {
    const letztes = gewichte.at(-1);
    const nummer = letztes ? trainingsStand(letztes.datum, fertige).nummer : 0;
    let text;
    if (!angaben.gewicht) {
      text = '<p>Trag oben dein Startgewicht ein, dann kann ich vergleichen.</p>';
    } else if (!letztes) {
      text = '<p>Trag dein heutiges Gewicht ein und sieh, ob es zur Prognose passt.</p>';
    } else if (!nummer) {
      text = '<p>Der Vergleich beginnt nach deinem ersten Training.</p>';
    } else {
      const s = gewichtsSpanne(angaben.gewicht, berechne(nummer, angaben));
      const lage = vergleiche(letztes.kg, s);
      text = `
        <p class="lage">${{ unter: 'Unter der Prognose', in: 'In der Prognose', über: 'Über der Prognose' }[lage]}</p>
        <p>Du: <strong>${eins(letztes.kg)} kg</strong> am ${datumText(letztes.datum)}<br>
          Prognose nach ${nummer} ${nummer === 1 ? 'Einheit' : 'Einheiten'}: <strong>${eins(s.von)} bis ${eins(s.bis)} kg</strong></p>
        <p class="hinweis">Dein Gewicht schwankt durch Wasser und Essen oft um 1 bis 2 kg am Tag. Einzelne Werte sagen darum wenig. Wieg dich am besten morgens und achte auf den Verlauf über Wochen.</p>`;
    }
    finde('vergleich').innerHTML = `<div class="gewicht-karte">${text}</div>`;
    finde('gewichte').innerHTML = [...gewichte].reverse().map((g) => `
      <li class="zeile gewicht-zeile"><span><strong>${zahlText(g.kg)} kg</strong> ${datumText(g.datum)}</span>
        <button type="button" class="textknopf" data-entferne="${g.datum}" aria-label="${zahlText(g.kg)} kg vom ${datumText(g.datum)} entfernen">Entfernen</button></li>`).join('');
    for (const knopf of feld.querySelectorAll('[data-entferne]')) {
      knopf.addEventListener('click', async () => {
        gewichte = gewichte.filter((g) => g.datum !== knopf.dataset.entferne);
        await speichereGewichte(gewichte);
        zeichneGewicht();
      });
    }
  }

  const gueltigesGewicht = (text) => {
    const kg = pruefeKg(text);
    return kg >= 30 && kg <= 300 ? kg : null;
  };

  feld.querySelector('form').addEventListener('submit', async (ereignis) => {
    ereignis.preventDefault();
    const eingabe = ereignis.target.elements.kg;
    const kg = gueltigesGewicht(eingabe.value);
    if (!kg) return melde('Bitte gib ein Gewicht zwischen 30 und 300 kg ein.');
    gewichte = mitGewicht(gewichte, { datum: heute(), kg });
    await speichereGewichte(gewichte);
    eingabe.value = '';
    eingabe.blur();
    zeichneGewicht();
  });

  // ---------- Angaben ändern ----------

  async function aendere(aenderung) {
    Object.assign(angaben, aenderung);
    zeichnePrognose();
    await speichereAngaben(aenderung);
  }
  const element = (name) => feld.querySelector(`[name="${name}"]`);

  element('ziel').addEventListener('change', (e) => {
    // Das Ziel belegt nur das Defizit vor. Gerechnet wird mit dem Defizit.
    const { id, defizit } = ZIELE.find((z) => z.id === e.target.value);
    element('defizit').value = defizit;
    aendere({ ziel: id, defizit });
  });
  element('defizit').addEventListener('input', (e) => aendere({ defizit: Number(e.target.value) }));
  element('erfahrung').addEventListener('change', (e) => aendere({ erfahrung: e.target.value }));
  element('proWoche').addEventListener('change', (e) => aendere({ proWoche: Number(e.target.value) }));

  // Freie Zahlen beim Verlassen prüfen. Leer lassen löscht die Angabe.
  function zahlenfeld(name, pruefe, fehler) {
    element(name).addEventListener('change', (e) => {
      const text = e.target.value.trim();
      const wert = text ? pruefe(text) : null;
      if (text && !wert) {
        e.target.value = angaben[name] ? zahlText(angaben[name]) : '';
        return melde(fehler);
      }
      aendere({ [name]: wert });
    });
  }
  zahlenfeld('gewicht', gueltigesGewicht, 'Bitte gib ein Gewicht zwischen 30 und 300 kg ein.');
  zahlenfeld('kfa', (text) => {
    const wert = pruefeKg(text);
    return wert >= 5 && wert <= 60 ? wert : null;
  }, 'Bitte gib einen Wert zwischen 5 und 60 Prozent ein.');

  zeichnePrognose();
  return adressen.gibFrei;
}
