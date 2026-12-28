# Gym 100

Web-App für meine Challenge mit 100 Krafttrainings. Alle Daten bleiben auf dem Handy.

Reines HTML, CSS und JavaScript, ohne Framework und ohne Zusatzpakete.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `index.html` | Grundgerüst mit der Navigationsleiste |
| `css/style.css` | Aussehen, Farben stehen ganz oben |
| `js/app.js` | Startpunkt, zeigt den richtigen Bildschirm |
| `js/db.js` | Zugriff auf die Datenbank im Browser |
| `js/daten/` | Regeln und Berechnungen, ohne Oberfläche |
| `js/seiten/` | Eine Datei pro Bildschirm |
| `js/helfer.js` | Kleine Werkzeuge für mehrere Bildschirme |
| `js/bild.js`, `js/kurve.js`, `js/zip.js` | Fotos verkleinern, Kurven zeichnen, Sicherung packen |
| `js/figur.js` | Körperfigur für die Prognose |
| `js/film.js`, `js/video.js` | Zeitraffer malen, als Video aufnehmen |
| `sw.js` | Offline-Modus |

Die Werte der Prognose stehen in `js/daten/prognose.js` unter `WERTE`.

## Am Computer starten

`npm start`, dann http://localhost:8000 öffnen. (Die Datei `index.html` nur doppelt anzuklicken reicht nicht.)

## Testen

- `npm test` prüft die Berechnungen (braucht nur Node.js)
- `node tests/browser.mjs` bedient die App in einem echten Browser (braucht Playwright)

**Nach jeder Änderung:** in `sw.js` die `VERSION` erhöhen, sonst sieht das Handy die neue Fassung nicht.
