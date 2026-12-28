// Bildschirm "Daten sichern": alles exportieren oder wieder importieren.

import { melde, oeffneDialog, gibDateiWeiter } from '../helfer.js';
import {
  erstelleSicherung, liesSicherung, spieleEin, ladeLetzteSicherung, merkeSicherung,
} from '../daten/sicherung.js';
import { ladeTrainings, datumText } from '../daten/training.js';
import { ladeFotos } from '../daten/fotos.js';

const mehrzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const inhalt = (trainings, fotos) =>
  `${mehrzahl(trainings, 'Training', 'Trainings')} und ${mehrzahl(fotos, 'Foto', 'Fotos')}`;

export async function zeigeSicherung(feld) {
  const letzte = await ladeLetzteSicherung();
  feld.innerHTML = `
    <a class="zurueck" href="#start">‹ Start</a>
    <h1>Daten sichern</h1>
    <section>
      <h2>Exportieren</h2>
      <p class="hinweis oben">Speichert Plan, Trainings und Fotos in einer Datei. Die Fotos darin kann jeder ansehen, der die Datei hat. Leg sie also an einen sicheren Ort.</p>
      <div data-export><button type="button" class="knopf haupt breit" data-erstellen>Sicherung erstellen</button></div>
      <p class="hinweis" data-letzte>Letzte Sicherung: ${letzte ? datumText(letzte) : 'noch keine'}</p>
    </section>
    <section>
      <h2>Importieren</h2>
      <p class="hinweis oben">Holt alles aus einer Sicherung zurück. Was jetzt in der App steht, wird dabei ersetzt.</p>
      <label class="knopf breit">Sicherung auswählen
        <input type="file" accept=".zip,application/zip" class="unsichtbar"></label>
    </section>`;

  const flaeche = feld.querySelector('[data-export]');

  flaeche.querySelector('[data-erstellen]').addEventListener('click', async (ereignis) => {
    const knopf = ereignis.currentTarget;
    knopf.disabled = true;
    knopf.textContent = 'Wird erstellt …';
    try {
      zeigeFertige(await erstelleSicherung());
    } catch (fehler) {
      console.error(fehler);
      melde('Die Sicherung hat nicht geklappt. Versuche es noch einmal.');
      knopf.disabled = false;
      knopf.textContent = 'Sicherung erstellen';
    }
  });

  // Das Speichern braucht einen eigenen Tipp: Das iPhone öffnet das Teilen-Menü
  // nur direkt nach einer Berührung.
  function zeigeFertige({ datei, ohneBild, anzahlTrainings, anzahlFotos }) {
    const mb = Math.max(0.1, datei.size / 1024 / 1024).toFixed(1).replace('.', ',');
    flaeche.innerHTML = `
      <p class="bereit">Bereit: ${inhalt(anzahlTrainings, anzahlFotos)}, ${mb} MB.${
        ohneBild ? ` ${mehrzahl(ohneBild, 'Foto', 'Fotos')} ohne Bilddaten ausgelassen.` : ''}</p>
      <button type="button" class="knopf haupt breit" data-speichern>Datei speichern</button>`;
    flaeche.querySelector('[data-speichern]').addEventListener('click', async () => {
      if (!await gibDateiWeiter(datei)) return;
      await merkeSicherung();
      feld.querySelector('[data-letzte]').textContent = 'Letzte Sicherung: heute';
      melde('Schau kurz nach, ob die Datei wirklich dort liegt.');
    });
  }

  const auswahl = feld.querySelector('[type="file"]');
  auswahl.addEventListener('change', async () => {
    const datei = auswahl.files[0];
    if (!datei) return;
    try {
      melde('Datei wird geprüft …');
      frageNach(await liesSicherung(datei));
    } catch (fehler) {
      melde(fehler.message);
    } finally {
      auswahl.value = ''; // dieselbe Datei darf noch einmal gewählt werden
    }
  });

  async function frageNach(sicherung) {
    const [{ fertige }, fotos] = await Promise.all([ladeTrainings(), ladeFotos()]);
    oeffneDialog({
      titel: 'Alles ersetzen?',
      ok: 'Ersetzen',
      gefahr: true,
      inhalt: `
        <p>In der Datei vom ${datumText(sicherung.erstellt)}: <strong>${inhalt(sicherung.anzahlTrainings, sicherung.anzahlFotos)}</strong>.</p>
        <p class="hinweis">Jetzt in der App: ${inhalt(fertige.length, fotos.length)}. Das wird gelöscht.</p>`,
      async beiOk() {
        try {
          await spieleEin(sicherung);
        } catch (fehler) {
          console.error(fehler);
          return fehler?.name === 'QuotaExceededError'
            ? 'Der Speicher reicht nicht aus. Es wurde nichts geändert.'
            : 'Der Import hat nicht geklappt. Es wurde nichts geändert.';
        }
        location.hash = '#start';
        melde(`Importiert: ${inhalt(sicherung.anzahlTrainings, sicherung.anzahlFotos)}.`);
      },
    });
  }
}
