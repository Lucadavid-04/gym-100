// Foto aufnehmen oder auswählen. Beim Aufnehmen liegt das letzte Foto halb
// durchsichtig über dem Kamerabild, damit du immer gleich stehst.

import { melde } from '../helfer.js';
import { ausKamera, ausDatei, bildAdressen, ladeAlsBild } from '../bild.js';
import { maleFoto } from '../film.js';
import { ladeFotos, ladeBild, speichereNeuesFoto, ladeKamera, speichereKamera } from '../daten/fotos.js';
import { heute } from '../daten/training.js';

const TIMER = [0, 3, 10]; // Sekunden

export async function zeigeAufnahme(feld) {
  const [fotos, kamera] = await Promise.all([ladeFotos(), ladeKamera()]);
  const letztes = fotos.at(-1);
  const letztesBild = letztes && await ladeBild(letztes.id).then(ladeAlsBild).catch(() => null);
  const adressen = bildAdressen();

  let strom = null;     // läuft gerade die Kamera?
  let versuch = 0;      // zählt Kamerastarts, damit veraltete ignoriert werden
  let countdown = null;
  let verlassen = false;

  // ---------- Kamera ----------

  function stoppeKamera() {
    versuch++;
    clearInterval(countdown);
    countdown = null;
    strom?.getTracks().forEach((spur) => spur.stop());
    strom = null;
  }

  async function starteKamera() {
    stoppeKamera();
    const meinVersuch = versuch;
    const suche = (auswahl) => feld.querySelector(auswahl);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Keine Kamera im Browser');
      const neuerStrom = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: kamera.richtung, width: { ideal: 1920 }, height: { ideal: 1440 } },
      });
      if (meinVersuch !== versuch) return neuerStrom.getTracks().forEach((spur) => spur.stop());
      strom = neuerStrom;
      const video = suche('video');
      video.srcObject = strom;
      await video.play();
      if (meinVersuch !== versuch) return;
      suche('.buehne').classList.toggle('gespiegelt', kamera.richtung === 'user');
      suche('[data-ausloesen]').disabled = false;
    } catch (fehler) {
      if (meinVersuch !== versuch) return;
      console.warn('Kamera:', fehler);
      suche('.kamera-fehler').textContent = fehler.name === 'NotAllowedError'
        ? 'Die Kamera ist nicht erlaubt. Öffne die App neu und erlaube sie, oder wähle unten ein Foto aus.'
        : 'Die Kamera lässt sich nicht öffnen. Wähle unten ein Foto aus.';
      suche('.kamera-fehler').hidden = false;
    }
  }

  // ---------- Schritt 1: aufnehmen ----------

  const timerText = () => (kamera.timer ? `Timer ${kamera.timer} s` : 'Timer aus');

  function zeigeSucher() {
    adressen.gibFrei();
    feld.innerHTML = `
      <a class="zurueck" href="#fotos">‹ Abbrechen</a>
      <h1 class="unsichtbar">Foto aufnehmen</h1>
      <div class="buehne">
        <video playsinline muted autoplay></video>
        ${letztesBild ? '<canvas class="schablone" width="540" height="720"></canvas>' : ''}
        <p class="kamera-fehler" role="alert" hidden></p>
        <div class="countdown" aria-live="assertive"></div>
      </div>
      ${letztesBild ? `
        <label class="deckkraft">Letztes Foto
          <input type="range" min="0" max="80" value="40" aria-label="Wie stark das letzte Foto zu sehen ist"></label>` : ''}
      <div class="ausloeser-reihe">
        <button type="button" class="knopf" data-wechseln>Umdrehen</button>
        <button type="button" class="ausloeser" data-ausloesen aria-label="Foto aufnehmen" disabled></button>
        <button type="button" class="knopf" data-timer>${timerText()}</button>
      </div>
      <label class="knopf breit">Aus Mediathek wählen
        <input type="file" accept="image/*" class="unsichtbar"></label>`;

    // Hast du das letzte Foto ausgerichtet, gilt das auch für die Schablone.
    const schablone = feld.querySelector('.schablone');
    if (schablone) maleFoto(schablone.getContext('2d'), letztesBild, letztes.ausrichtung);
    feld.querySelector('[type="range"]')?.addEventListener('input', (ereignis) => {
      schablone.style.opacity = ereignis.target.value / 100;
    });
    feld.querySelector('[data-wechseln]').addEventListener('click', () => {
      kamera.richtung = kamera.richtung === 'user' ? 'environment' : 'user';
      speichereKamera(kamera);
      zeigeSucher();
    });
    const timer = feld.querySelector('[data-timer]');
    timer.addEventListener('click', () => {
      kamera.timer = TIMER[(TIMER.indexOf(kamera.timer) + 1) % TIMER.length];
      timer.textContent = timerText();
      speichereKamera(kamera);
    });
    feld.querySelector('[data-ausloesen]').addEventListener('click', loeseAus);
    feld.querySelector('[type="file"]').addEventListener('change', async (ereignis) => {
      const datei = ereignis.target.files[0];
      if (!datei) return;
      try {
        const aufnahme = await ausDatei(datei);
        // Vorschlag für das Datum: Angabe der Datei. Du kannst es gleich ändern.
        const dateiDatum = heute(new Date(datei.lastModified));
        if (!verlassen) zeigeErgebnis(aufnahme, dateiDatum <= heute() ? dateiDatum : heute(), true);
      } catch (fehler) {
        console.warn('Bilddatei:', fehler);
        melde('Dieses Bild lässt sich nicht öffnen.');
      }
    });
    starteKamera();
  }

  function loeseAus() {
    const anzeige = feld.querySelector('.countdown');
    if (countdown) { // zweites Tippen bricht den Timer ab
      clearInterval(countdown);
      countdown = null;
      anzeige.textContent = '';
      return;
    }
    if (!kamera.timer) return nimmAuf();
    let rest = kamera.timer;
    anzeige.textContent = rest;
    countdown = setInterval(() => {
      rest -= 1;
      anzeige.textContent = rest || '';
      if (rest) return;
      clearInterval(countdown);
      countdown = null;
      nimmAuf();
    }, 1000);
  }

  async function nimmAuf() {
    const knopf = feld.querySelector('[data-ausloesen]');
    knopf.disabled = true;
    try {
      const aufnahme = await ausKamera(feld.querySelector('video'));
      if (!verlassen) zeigeErgebnis(aufnahme, heute(), false);
    } catch (fehler) {
      console.warn('Aufnahme:', fehler);
      melde('Das Foto hat nicht geklappt. Versuche es noch einmal.');
      knopf.disabled = false;
    }
  }

  // ---------- Schritt 2: ansehen und speichern ----------

  function zeigeErgebnis(aufnahme, datum, ausMediathek) {
    stoppeKamera();
    adressen.gibFrei();
    feld.innerHTML = `
      <h1>Foto speichern?</h1>
      <img class="grosses-foto" src="${adressen.fuer(aufnahme.bild)}" alt="Dein neues Foto">
      ${ausMediathek ? `
        <section class="abstand">
          <label for="datum">Wann war das?</label>
          <input id="datum" type="date" max="${heute()}" value="${datum}" required>
          <p class="hinweis">Bitte prüfen, das Datum kann bei älteren Fotos falsch sein.</p>
        </section>` : ''}
      <div class="dialog-knoepfe">
        <button type="button" class="knopf" data-nochmal>Nochmal</button>
        <button type="button" class="knopf haupt" data-speichern>Speichern</button>
      </div>`;
    scrollTo(0, 0);

    feld.querySelector('[data-nochmal]').addEventListener('click', zeigeSucher);
    const speichern = feld.querySelector('[data-speichern]');
    speichern.addEventListener('click', async () => {
      const gewaehlt = feld.querySelector('#datum')?.value ?? datum;
      if (!gewaehlt || gewaehlt > heute()) {
        return melde('Bitte wähle ein Datum, das nicht in der Zukunft liegt.');
      }
      speichern.disabled = true; // gegen Doppeltipp
      try {
        await speichereNeuesFoto({ ...aufnahme, datum: gewaehlt });
      } catch (fehler) {
        console.error(fehler);
        speichern.disabled = false;
        return melde(fehler?.name === 'QuotaExceededError'
          ? 'Der Speicher ist voll. Lösche alte Fotos und versuche es noch einmal.'
          : 'Das Foto wurde nicht gespeichert. Versuche es noch einmal.');
      }
      melde('Foto gespeichert.');
      if (history.length > 1) history.back(); // dahin, wo du herkamst
      else location.replace('#fotos');
    });
  }

  // Im Hintergrund schaltet das iPhone die Kamera ab. Danach neu starten.
  function beiSichtwechsel() {
    if (!feld.querySelector('video')) return;
    if (document.hidden) stoppeKamera();
    else zeigeSucher();
  }
  document.addEventListener('visibilitychange', beiSichtwechsel);

  zeigeSucher();

  return () => {
    verlassen = true;
    stoppeKamera();
    adressen.gibFrei();
    document.removeEventListener('visibilitychange', beiSichtwechsel);
  };
}
