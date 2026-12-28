// Der "Service Worker" läuft im Hintergrund und macht die App offline nutzbar.
// Er legt alle Dateien der App auf dem Handy ab und liefert sie von dort aus.
//
// WICHTIG: Nach jeder Änderung an der App die VERSION erhöhen.
// Nur daran merkt das Handy, dass es neue Dateien laden soll.
const VERSION = 'gym100-v7';

const DATEIEN = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/app.js',
  'js/db.js',
  'js/figur.js',
  'js/film.js',
  'js/helfer.js',
  'js/kurve.js',
  'js/satzeditor.js',
  'js/bild.js',
  'js/daten/fotos.js',
  'js/daten/kraft.js',
  'js/daten/plan.js',
  'js/daten/prognose.js',
  'js/daten/sicherung.js',
  'js/daten/training.js',
  'js/daten/zeitraffer.js',
  'js/seiten/aufnahme.js',
  'js/seiten/ausrichten.js',
  'js/seiten/foto.js',
  'js/seiten/fotos.js',
  'js/seiten/plan.js',
  'js/seiten/prognose.js',
  'js/seiten/pruefung.js',
  'js/seiten/quellen.js',
  'js/seiten/sicherung.js',
  'js/seiten/start.js',
  'js/seiten/training.js',
  'js/seiten/trainingstag.js',
  'js/seiten/vergangenes.js',
  'js/seiten/verlauf.js',
  'js/seiten/zeitraffer.js',
  'js/video.js',
  'js/zip.js',
];

// Neue Version: alle Dateien frisch laden und ablegen.
self.addEventListener('install', (ereignis) => {
  ereignis.waitUntil((async () => {
    const ablage = await caches.open(VERSION);
    await ablage.addAll(DATEIEN.map((datei) => new Request(datei, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

// Danach die Dateien der alten Version löschen. Deine Trainingsdaten liegen
// woanders (IndexedDB) und sind davon nicht betroffen.
self.addEventListener('activate', (ereignis) => {
  ereignis.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('gym100-') && name !== VERSION) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

// Jede Anfrage zuerst aus der Ablage beantworten, sonst aus dem Internet.
self.addEventListener('fetch', (ereignis) => {
  if (ereignis.request.method !== 'GET') return;
  ereignis.respondWith((async () => {
    const ablage = await caches.open(VERSION);
    const treffer = await ablage.match(ereignis.request, { ignoreSearch: true });
    return treffer || fetch(ereignis.request);
  })());
});
