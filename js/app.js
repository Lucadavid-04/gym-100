// Startpunkt der App: zeigt den passenden Bildschirm zur Adresse.
// Die Adresse hinter dem # bestimmt den Bildschirm:
//   #plan            -> Bereich "plan"
//   #plan/tag/abc    -> ein einzelner Trainingstag
//   #training/verlauf/abc -> Verlauf einer Übung

import { melde } from './helfer.js';
import { zeigeStart } from './seiten/start.js';
import { zeigeSicherung } from './seiten/sicherung.js';
import { zeigePrognose } from './seiten/prognose.js';
import { zeigeQuellen } from './seiten/quellen.js';
import { zeigePlan } from './seiten/plan.js';
import { zeigeTrainingstag } from './seiten/trainingstag.js';
import { zeigeTraining } from './seiten/training.js';
import { zeigeVergangenes } from './seiten/vergangenes.js';
import { zeigeVerlauf } from './seiten/verlauf.js';
import { zeigeFotos } from './seiten/fotos.js';
import { zeigeAufnahme } from './seiten/aufnahme.js';
import { zeigeFoto } from './seiten/foto.js';
import { zeigeZeitraffer } from './seiten/zeitraffer.js';
import { zeigeAusrichten } from './seiten/ausrichten.js';
import { zeigePruefung } from './seiten/pruefung.js';

const SEITEN = {
  start: zeigeStart,
  'start/prognose': zeigePrognose,
  'start/quellen': zeigeQuellen,
  'start/sicherung': zeigeSicherung,
  plan: zeigePlan,
  'plan/tag': zeigeTrainingstag,
  training: zeigeTraining,
  'training/ansehen': zeigeVergangenes,
  'training/verlauf': zeigeVerlauf,
  fotos: zeigeFotos,
  'fotos/aufnahme': zeigeAufnahme,
  'fotos/ansehen': zeigeFoto,
  'fotos/zeitraffer': zeigeZeitraffer,
  'fotos/ausrichten': zeigeAusrichten,
  'fotos/pruefung': zeigePruefung,
};

const inhalt = document.querySelector('#inhalt');
let aufruf = 0;
let raeumeAuf; // räumt den alten Bildschirm auf, z. B. Kamera aus

async function navigiere() {
  const [bereich, unterseite, id] = location.hash.slice(1).split('/');
  const seite = SEITEN[unterseite ? `${bereich}/${unterseite}` : bereich];
  if (!seite) return location.replace('#start');

  // Jeder Bildschirm bekommt ein leeres Feld und füllt es selbst. Eingesetzt
  // wird es erst, wenn alles geladen ist. Hast du inzwischen weitergetippt,
  // wird das veraltete Ergebnis verworfen.
  const meinAufruf = ++aufruf;
  const feld = document.createElement('div');
  feld.className = 'seite';
  const aufraeumen = await seite(feld, id); // darf eine Funktion zurückgeben
  if (meinAufruf !== aufruf) return aufraeumen?.();
  raeumeAuf?.();
  raeumeAuf = aufraeumen;

  inhalt.replaceChildren(feld);
  scrollTo(0, 0);
  for (const link of document.querySelectorAll('.leiste a')) {
    if (link.dataset.bereich === bereich) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

// Fehler nicht verschlucken: Du sollst merken, wenn etwas nicht gespeichert wurde.
addEventListener('unhandledrejection', (ereignis) => {
  console.error(ereignis.reason);
  melde('Das hat nicht geklappt. Bitte öffne die App neu und versuche es noch einmal.');
});

addEventListener('hashchange', navigiere);

// War die App über Nacht im Hintergrund, stimmt "Heute" oder "Morgen" nicht mehr.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && location.hash === '#start') navigiere();
});
navigiere();

// Offline-Modus einschalten.
if ('serviceWorker' in navigator) {
  const warSchonAktiv = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (warSchonAktiv) melde('Neue Version geladen. Sie ist beim nächsten Öffnen da.');
  });
  navigator.serviceWorker.register('sw.js').catch((fehler) => console.warn('Offline-Modus:', fehler));
}

// Den Browser bitten, unsere Daten nicht von selbst zu löschen.
navigator.storage?.persist?.().catch(() => {});
