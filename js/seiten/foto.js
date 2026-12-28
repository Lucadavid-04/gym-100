// Ein einzelnes Foto groß ansehen, Datum ändern oder löschen.

import { melde, oeffneDialog } from '../helfer.js';
import { bildAdressen } from '../bild.js';
import { ladeFotos, ladeBild, aendereFoto, loescheFoto, fotoTitel } from '../daten/fotos.js';
import { ladeTrainings, heute } from '../daten/training.js';

export async function zeigeFoto(feld, id) {
  const [fotos, bild, { fertige, laufendes }] =
    await Promise.all([ladeFotos(), ladeBild(id), ladeTrainings()]);
  const foto = fotos.find((f) => f.id === id);
  if (!foto) return location.replace('#fotos');
  const trainings = laufendes ? [...fertige, laufendes] : fertige;
  const adressen = bildAdressen();

  feld.innerHTML = `
    <a class="zurueck" href="#fotos">‹ Fotos</a>
    <h1>${fotoTitel(foto, trainings)}</h1>
    <img class="grosses-foto" src="${adressen.fuer(bild)}" alt="Foto vom ${foto.datum}">
    <section class="abstand">
      <label for="datum">Datum</label>
      <input id="datum" type="date" max="${heute()}" value="${foto.datum}" required>
    </section>
    <button type="button" class="knopf gefahr-leise breit" data-loeschen>Foto löschen</button>`;

  const datum = feld.querySelector('#datum');
  datum.addEventListener('blur', async () => {
    if (datum.value === foto.datum) return;
    if (!datum.value || datum.value > heute()) {
      datum.value = foto.datum;
      return melde('Bitte wähle ein Datum, das nicht in der Zukunft liegt.');
    }
    foto.datum = datum.value;
    await aendereFoto(foto);
    feld.querySelector('h1').textContent = fotoTitel(foto, trainings);
  });

  feld.querySelector('[data-loeschen]').addEventListener('click', () => {
    oeffneDialog({
      titel: 'Foto löschen?',
      ok: 'Löschen',
      gefahr: true,
      inhalt: '<p>Das lässt sich nicht rückgängig machen. Hast du das Foto aus deiner Mediathek gewählt, bleibt es dort erhalten.</p>',
      async beiOk() {
        await loescheFoto(foto.id);
        location.replace('#fotos');
      },
    });
  });

  return adressen.gibFrei;
}
