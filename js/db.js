// Zugriff auf IndexedDB, die eingebaute Datenbank des Browsers.
// Nur diese Datei spricht direkt mit der Datenbank.
//
// Eine Datenbank besteht aus "Speichern" (ähnlich wie Tabellen):
//   einstellungen  einzelne Dinge unter einem festen Namen, z. B. der Plan
//   uebungen       alle Übungen: { id, name }
//   trainings      gemachte Trainings, siehe js/daten/training.js
//   fotos          Angaben und kleine Vorschau zu jedem Foto, siehe js/daten/fotos.js
//   bilder         die großen Bilder, unter der id des Fotos

const NAME = 'gym100';
const VERSION = 3;

let verbindung = null;

function oeffne() {
  if (verbindung) return verbindung;
  verbindung = new Promise((fertig, fehler) => {
    const anfrage = indexedDB.open(NAME, VERSION);

    // Läuft nur beim ersten Start oder wenn VERSION erhöht wurde.
    // Bestehende Daten bleiben dabei erhalten.
    anfrage.onupgradeneeded = (ereignis) => {
      const db = anfrage.result;
      if (ereignis.oldVersion < 1) {
        db.createObjectStore('einstellungen');
        db.createObjectStore('uebungen', { keyPath: 'id' });
      }
      if (ereignis.oldVersion < 2) {
        db.createObjectStore('trainings', { keyPath: 'id' });
      }
      if (ereignis.oldVersion < 3) {
        db.createObjectStore('fotos', { keyPath: 'id' });
        db.createObjectStore('bilder');
      }
    };
    anfrage.onsuccess = () => {
      const db = anfrage.result;
      db.onclose = () => { verbindung = null; };
      db.onversionchange = () => { db.close(); verbindung = null; };
      fertig(db);
    };
    anfrage.onerror = () => { verbindung = null; fehler(anfrage.error); };
  });
  return verbindung;
}

// Führt eine Aktion aus und wartet, bis sie wirklich gespeichert ist.
// "speicher" ist ein Name oder eine Liste von Namen. Bei einer Liste gilt:
// Entweder klappt alles oder es wird nichts geändert.
export async function ausfuehren(speicher, modus, aktion, zweiterVersuch = false) {
  try {
    const db = await oeffne();
    return await new Promise((fertig, fehler) => {
      const transaktion = db.transaction(speicher, modus);
      const speicherListe = [speicher].flat().map((name) => transaktion.objectStore(name));
      const anfrage = aktion(...speicherListe);
      transaktion.oncomplete = () => fertig(anfrage?.result);
      transaktion.onerror = () => fehler(transaktion.error);
      transaktion.onabort = () => fehler(transaktion.error);
    });
  } catch (fehler) {
    // Das iPhone trennt die Verbindung manchmal, wenn die App im Hintergrund
    // war. Dann verbinden wir uns einmal neu und versuchen es noch mal.
    const getrennt = ['InvalidStateError', 'UnknownError'].includes(fehler?.name);
    if (!getrennt || zweiterVersuch) throw fehler;
    verbindung = null;
    return ausfuehren(speicher, modus, aktion, true);
  }
}

export const lies = (speicher, schluessel) =>
  ausfuehren(speicher, 'readonly', (s) => s.get(schluessel));

export const liesAlle = (speicher) =>
  ausfuehren(speicher, 'readonly', (s) => s.getAll());

// "schluessel" ist nur beim Speicher "einstellungen" nötig.
export const schreibe = (speicher, wert, schluessel) =>
  ausfuehren(speicher, 'readwrite', (s) => s.put(wert, schluessel));

export const entferne = (speicher, schluessel) =>
  ausfuehren(speicher, 'readwrite', (s) => s.delete(schluessel));
