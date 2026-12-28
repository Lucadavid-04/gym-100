// Zeitraffer abspielen, als Video speichern und Fotos dafür auswählen.

import { melde, gibDateiWeiter } from '../helfer.js';
import { bildAdressen } from '../bild.js';
import { erstelleFilm } from '../film.js';
import { videoFormat, starteAufnahme } from '../video.js';
import { ladeFotos, aendereFoto, fotoTitel } from '../daten/fotos.js';
import { ladeTrainings, datumText, heute } from '../daten/training.js';
import {
  TEMPI, ladeTempo, speichereTempo, imZeitraffer, gesamtdauer,
} from '../daten/zeitraffer.js';

export async function zeigeZeitraffer(feld) {
  const [fotos, { fertige, laufendes }, gemerktesTempo] =
    await Promise.all([ladeFotos(), ladeTrainings(), ladeTempo()]);
  const trainings = laufendes ? [...fertige, laufendes] : fertige;
  const adressen = bildAdressen();
  const videoAdressen = [];

  let tempo = TEMPI[gemerktesTempo] ? gemerktesTempo : 1;
  let auswahl = [];     // Fotos, die im Film sind
  let film = null;
  let zeit = 0;
  let laeuft = false;
  let aufnahme = null;  // läuft gerade eine Videoaufnahme?
  let wachhalter = null;
  let letzterTakt = 0;
  let takt = 0;

  const sekunden = () => TEMPI[tempo].sekunden;
  const gesamt = () => gesamtdauer(auswahl.length, sekunden());
  const finde = (name) => feld.querySelector(`[data-${name}]`);

  feld.innerHTML = `
    <a class="zurueck" href="#fotos">‹ Fotos</a>
    <h1>Zeitraffer</h1>
    <div data-spieler>
      <canvas class="film" role="img" aria-label="Zeitraffer deiner Fotos"></canvas>
      <div class="spieler-reihe">
        <button type="button" class="knopf haupt" data-abspielen>Abspielen</button>
        <input type="range" min="0" max="1000" value="0" data-position aria-label="Stelle im Zeitraffer">
      </div>
      <div class="tempo" role="group" aria-label="Tempo">
        ${TEMPI.map((t, i) => `<button type="button" data-tempo="${i}" aria-pressed="${i === tempo}">${t.name}</button>`).join('')}
      </div>
      <div class="video-bereich" data-video></div>
    </div>
    <div class="leer" data-zuwenig hidden><p>Für den Zeitraffer brauchst du mindestens zwei Fotos.</p></div>
    <section class="abstand">
      <h2>Fotos im Zeitraffer</h2>
      <p class="hinweis oben">Neue Fotos kommen automatisch dazu. Ohne Haken wird ein Foto übersprungen, bleibt aber in der Galerie.</p>
      <ul class="liste">${fotos.map((f) => `
        <li class="zeile">
          <a class="zeile-haupt" href="#fotos/ausrichten/${f.id}">
            <img class="mini" src="${adressen.fuer(f.vorschau)}" alt="">
            <span class="zeile-text"><strong>${fotoTitel(f, trainings)}</strong>
              <span class="umbruch">${datumText(f.datum)}</span><span class="umbruch unterstrichen">Ausrichten</span></span>
          </a>
          <label class="haekchen"><input type="checkbox" value="${f.id}" ${imZeitraffer(f) ? 'checked' : ''}
            aria-label="${fotoTitel(f, trainings)}, ${datumText(f.datum)} im Zeitraffer zeigen"></label>
        </li>`).join('')}</ul>
    </section>`;

  const position = finde('position');

  // ---------- Abspielen ----------

  function baueFilm() {
    film?.beende();
    film = null;
    auswahl = fotos.filter(imZeitraffer);
    const genug = auswahl.length >= 2;
    finde('spieler').hidden = !genug;
    finde('zuwenig').hidden = genug;
    if (!genug) return halteAn();
    film = erstelleFilm(feld.querySelector('.film'), auswahl,
      auswahl.map((f) => [fotoTitel(f, trainings), datumText(f.datum)]));
    zeit = 0;
    zeigeVideoKnopf();
    starteTakt();
  }

  // Wird etwa 60-mal pro Sekunde aufgerufen, solange etwas zu tun ist.
  function schritt(jetzt) {
    takt = 0;
    if (!film) return;
    const vergangen = Math.min(0.1, Math.max(0, (jetzt - letzterTakt) / 1000));
    letzterTakt = jetzt;
    const gemalt = film.male(zeit, sekunden());
    // Lädt ein Foto noch, wartet der Film, statt es zu überspringen.
    if (gemalt && laeuft) {
      zeit = Math.min(gesamt(), zeit + vergangen);
      if (zeit >= gesamt()) {
        if (aufnahme) beendeAufnahme();
        else halteAn();
      }
    }
    position.value = zeit / gesamt() * 1000;
    if (aufnahme) finde('fortschritt').textContent = `Video wird erstellt: ${Math.round(zeit / gesamt() * 100)} %`;
    if (laeuft || !gemalt) takt = requestAnimationFrame(schritt);
  }
  function starteTakt() {
    if (takt) return;
    letzterTakt = performance.now();
    takt = requestAnimationFrame(schritt);
  }

  function spiele() {
    if (zeit >= gesamt()) zeit = 0;
    laeuft = true;
    finde('abspielen').textContent = 'Pause';
    starteTakt();
  }
  function halteAn() {
    laeuft = false;
    finde('abspielen').textContent = 'Abspielen';
  }

  finde('abspielen').addEventListener('click', () => (laeuft ? halteAn() : spiele()));
  position.addEventListener('input', () => {
    halteAn();
    zeit = position.value / 1000 * gesamt();
    starteTakt();
  });
  for (const knopf of feld.querySelectorAll('[data-tempo]')) {
    knopf.addEventListener('click', () => {
      const anteil = zeit / gesamt();
      tempo = Number(knopf.dataset.tempo);
      zeit = anteil * gesamt(); // an derselben Stelle bleiben
      feld.querySelectorAll('[data-tempo]').forEach((k) => k.setAttribute('aria-pressed', k === knopf));
      zeigeVideoKnopf();
      speichereTempo(tempo);
    });
  }
  for (const haken of feld.querySelectorAll('[type="checkbox"]')) {
    haken.addEventListener('change', async () => {
      const foto = fotos.find((f) => f.id === haken.value);
      foto.ausgeschlossen = !haken.checked;
      await aendereFoto(foto);
      if (!verlassen) baueFilm();
    });
  }

  // ---------- Als Video speichern ----------

  function sperre(an) {
    for (const e of feld.querySelectorAll('[data-abspielen], [data-position], [data-tempo], [type="checkbox"]')) e.disabled = an;
  }

  function zeigeVideoKnopf() {
    if (!videoFormat()) {
      finde('video').innerHTML = '<p class="hinweis">Dein Browser kann den Zeitraffer nicht als Video speichern. Mach stattdessen eine Bildschirmaufnahme, während er läuft.</p>';
      return;
    }
    finde('video').innerHTML = `
      <button type="button" class="knopf breit" data-erstellen>Als Video speichern</button>
      <p class="hinweis">Dauert etwa ${Math.ceil(gesamt())} Sekunden, so lange wie der Film. Lass die App dabei offen. Nichts wird hochgeladen.</p>`;
    finde('erstellen').addEventListener('click', nimmAuf);
  }

  async function nimmAuf() {
    halteAn();
    sperre(true);
    zeit = 0;
    finde('video').innerHTML = `
      <p class="bereit" data-fortschritt>Video wird vorbereitet …</p>
      <button type="button" class="knopf breit" data-abbrechen>Abbrechen</button>`;
    finde('abbrechen').addEventListener('click', () => brichAb());
    try {
      aufnahme = starteAufnahme(feld.querySelector('.film'));
      // Verhindert, dass der Bildschirm mittendrin ausgeht.
      navigator.wakeLock?.request('screen')
        .then((w) => { if (aufnahme) wachhalter = w; else w.release(); }).catch(() => {});
      spiele();
    } catch (fehler) {
      console.warn('Video:', fehler);
      brichAb('Das Video hat nicht geklappt. Eine Bildschirmaufnahme geht trotzdem.');
    }
  }

  function raeumeAufnahmeAuf() {
    const alte = aufnahme;
    aufnahme = null;
    wachhalter?.release().catch(() => {});
    wachhalter = null;
    halteAn();
    sperre(false);
    return alte?.stoppe();
  }

  function brichAb(grund) {
    raeumeAufnahmeAuf()?.catch(() => {});
    zeit = 0;
    starteTakt();
    zeigeVideoKnopf();
    if (grund) melde(grund);
  }

  async function beendeAufnahme() {
    let video;
    try {
      video = await raeumeAufnahmeAuf();
      if (!video.size) throw new Error('Video ist leer');
    } catch (fehler) {
      console.warn('Video:', fehler);
      if (!verlassen) brichAb('Das Video hat nicht geklappt. Eine Bildschirmaufnahme geht trotzdem.');
      return;
    }
    if (verlassen) return;
    const endung = video.type.includes('mp4') ? 'mp4' : 'webm';
    const datei = new File([video], `gym100-zeitraffer-${heute()}.${endung}`, { type: `video/${endung}` });
    const adresse = URL.createObjectURL(datei);
    videoAdressen.push(adresse);
    finde('video').innerHTML = `
      <p class="bereit">Dein Video ist fertig (${Math.max(0.1, datei.size / 1024 / 1024).toFixed(1).replace('.', ',')} MB)</p>
      <video class="film" src="${adresse}" controls playsinline muted></video>
      <button type="button" class="knopf haupt breit" data-sichern>Video sichern</button>`;
    finde('sichern').addEventListener('click', () => gibDateiWeiter(datei));
  }

  // ---------- Aufräumen ----------

  let verlassen = false;
  function beiSichtwechsel() {
    if (!document.hidden) return;
    if (aufnahme) brichAb('Video abgebrochen, weil die App nicht offen war.');
    else halteAn();
  }
  document.addEventListener('visibilitychange', beiSichtwechsel);

  baueFilm();

  return () => {
    verlassen = true;
    if (aufnahme) raeumeAufnahmeAuf()?.catch(() => {});
    halteAn();
    cancelAnimationFrame(takt);
    film?.beende();
    film = null;
    adressen.gibFrei();
    videoAdressen.forEach((a) => URL.revokeObjectURL(a));
    document.removeEventListener('visibilitychange', beiSichtwechsel);
  };
}
