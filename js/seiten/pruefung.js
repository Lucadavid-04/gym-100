// "Was kann mein Handy?": prüft auf dem echten Gerät, was der Browser kann.

import { videoFormat, starteAufnahme } from '../video.js';

const MB = 1024 * 1024;

export async function zeigePruefung(feld) {
  feld.innerHTML = `
    <a class="zurueck" href="#fotos">‹ Fotos</a>
    <h1>Was kann mein Handy?</h1>
    <ul class="liste pruefliste"><li>Wird geprüft …</li></ul>
    <p class="hinweis">Der Videotest erstellt hier auf dem Handy ein kurzes Testvideo und verwirft es wieder. Nichts wird hochgeladen.</p>`;

  pruefe().then((ergebnisse) => {
    feld.querySelector('.pruefliste').innerHTML = ergebnisse.map(([name, gut, text]) => `
      <li><span>${name}</span><strong data-gut="${gut}">${gut ? '✓' : '✗'} ${text}</strong></li>`).join('');
  });
}

async function pruefe() {
  const alsApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const geschuetzt = await navigator.storage?.persisted?.().catch(() => false) ?? false;
  const speicher = await navigator.storage?.estimate?.().catch(() => null);
  const video = await testeVideo();
  const datei = new File(['x'], 'test.mp4', { type: 'video/mp4' });
  const teilen = navigator.canShare?.({ files: [datei] }) ?? false;

  return [
    ['Geöffnet als App', alsApp, alsApp ? 'ja' : 'nein, im Browser'],
    ['Kamera in der App', Boolean(navigator.mediaDevices?.getUserMedia), navigator.mediaDevices?.getUserMedia ? 'verfügbar' : 'nicht verfügbar'],
    ['Zeitraffer als Video', Boolean(video.format), video.format ? `ja, ${video.format}` : `nein (${video.grund})`],
    ['Video teilen oder sichern', teilen, teilen ? 'ja' : 'nein'],
    ['Daten vor automatischem Löschen geschützt', geschuetzt, geschuetzt ? 'ja' : 'nicht zugesagt'],
    ['Belegter Speicher', true, speicher ? `${(speicher.usage / MB).toFixed(1).replace('.', ',')} MB` : 'unbekannt'],
  ];
}

// Behauptungen des Browsers reichen nicht. Darum wirklich ein Video aufnehmen
// und nachsehen, ob es sich abspielen lässt.
async function testeVideo() {
  const format = videoFormat();
  if (!format) return { grund: 'Funktion fehlt im Browser' };

  const flaeche = document.createElement('canvas');
  flaeche.width = 360;
  flaeche.height = 480;
  const stift = flaeche.getContext('2d');
  let bildNr = 0;
  const male = () => {
    stift.fillStyle = `hsl(${bildNr++ * 12} 50% 40%)`;
    stift.fillRect(0, 0, 360, 480);
  };
  male();
  const uhr = setInterval(male, 33);
  let adresse;
  try {
    const aufnahme = starteAufnahme(flaeche);
    await new Promise((weiter) => setTimeout(weiter, 1200));
    const video = await mitZeitgrenze(aufnahme.stoppe());
    adresse = URL.createObjectURL(video);
    const spieler = document.createElement('video');
    spieler.muted = true;
    spieler.playsInline = true;
    await mitZeitgrenze(new Promise((fertig, fehler) => {
      spieler.onloadedmetadata = fertig;
      spieler.onerror = () => fehler(new Error('Testvideo nicht abspielbar'));
      spieler.src = adresse;
      spieler.load();
    }));
    if (!spieler.videoWidth) return { grund: 'Testvideo ist leer' };
    return { format: format === 'video/mp4' ? 'MP4' : 'WebM' };
  } catch (fehler) {
    console.warn('Videotest:', fehler);
    return { grund: 'Test fehlgeschlagen' };
  } finally {
    clearInterval(uhr);
    if (adresse) URL.revokeObjectURL(adresse);
  }
}

const mitZeitgrenze = (vorgang) => Promise.race([
  vorgang,
  new Promise((_, fehler) => setTimeout(() => fehler(new Error('Dauert zu lange')), 8000)),
]);
