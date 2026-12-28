// Bildschirm "Fotos": Vergleich und Galerie.

import { bildAdressen } from '../bild.js';
import { ladeFotos, ladeBild, fotoTitel } from '../daten/fotos.js';
import { ladeTrainings, datumText } from '../daten/training.js';

export async function zeigeFotos(feld) {
  const [fotos, { fertige, laufendes }] = await Promise.all([ladeFotos(), ladeTrainings()]);
  const trainings = laufendes ? [...fertige, laufendes] : fertige;
  const adressen = bildAdressen();

  feld.innerHTML = `
    <h1>Fotos</h1>
    <a class="knopf haupt breit" href="#fotos/aufnahme">Foto hinzufügen</a>
    ${fotos.length >= 2 ? '<a class="knopf breit abstand-klein" href="#fotos/zeitraffer">Zeitraffer</a>' : ''}
    ${fotos.length === 0 ? `
      <div class="leer abstand"><p>Noch keine Fotos. Am besten machst du das erste vor deinem nächsten Training, dann siehst du später den Unterschied.</p></div>` : ''}
    ${fotos.length >= 2 ? `
      <section class="abstand">
        <h2>Vergleich</h2>
        <div class="vergleich">
          ${vergleichsbild('links', 'Linkes Foto', fotos[0].id)}
          ${vergleichsbild('rechts', 'Rechtes Foto', fotos.at(-1).id)}
        </div>
      </section>` : ''}
    ${fotos.length ? `
      <section class="abstand">
        <h2>Alle Fotos</h2>
        <ul class="galerie">${fotos.map(kachel).reverse().join('')}</ul>
      </section>` : ''}
    <p class="hinweis"><a href="#fotos/pruefung">Was kann mein Handy?</a></p>`;

  function kachel(foto) {
    return `
      <li><a href="#fotos/ansehen/${foto.id}">
        <img src="${adressen.fuer(foto.vorschau)}" alt="">
        <strong>${fotoTitel(foto, trainings)}</strong>
        <span>${datumText(foto.datum)}</span>
      </a></li>`;
  }

  function vergleichsbild(seite, name, gewaehlt) {
    return `
      <div>
        <div class="bildrahmen"><img data-bild="${seite}" alt="${name}"></div>
        <div class="auswahlfeld">
          <select data-seite="${seite}" aria-label="${name}">
            ${fotos.map((f) => `<option value="${f.id}" ${f.id === gewaehlt ? 'selected' : ''}>${fotoTitel(f, trainings)}, ${datumText(f.datum)}</option>`).join('')}
          </select>
        </div>
        <p class="vergleich-datum" data-datum="${seite}"></p>
      </div>`;
  }

  for (const auswahl of feld.querySelectorAll('select')) {
    const img = feld.querySelector(`[data-bild="${auswahl.dataset.seite}"]`);
    const zeige = async () => {
      const id = auswahl.value;
      feld.querySelector(`[data-datum="${auswahl.dataset.seite}"]`).textContent =
        datumText(fotos.find((f) => f.id === id).datum);
      const bild = await ladeBild(id);
      if (id === auswahl.value) img.src = adressen.fuer(bild); // inzwischen nicht gewechselt
    };
    auswahl.addEventListener('change', zeige);
    zeige();
  }

  return adressen.gibFrei;
}
