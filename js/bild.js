// Bilder verkleinern und anzeigen.

export const GROSS = { max: 1600, qualitaet: 0.82 };    // etwa 200 bis 500 KB
export const VORSCHAU = { max: 400, qualitaet: 0.7 };   // etwa 20 bis 40 KB

// Neue Maße, bei denen die längere Seite höchstens "max" Pixel hat.
export function passeEin(breite, hoehe, max) {
  const faktor = Math.min(1, max / Math.max(breite, hoehe));
  return { breite: Math.round(breite * faktor), hoehe: Math.round(hoehe * faktor) };
}

// Größter mittiger Ausschnitt im gewünschten Verhältnis (Breite / Höhe).
export function schneideZu(breite, hoehe, verhaeltnis) {
  const b = Math.min(breite, hoehe * verhaeltnis);
  const h = b / verhaeltnis;
  return { x: (breite - b) / 2, y: (hoehe - h) / 2, b, h };
}

// Zeichnet ein Bild oder Videobild verkleinert neu und gibt JPEG-Daten zurück.
// Beim Neuzeichnen verschwinden auch versteckte Angaben wie der Aufnahmeort.
async function alsJpeg(quelle, { x, y, b, h }, { max, qualitaet }) {
  const flaeche = document.createElement('canvas');
  const ziel = passeEin(b, h, max);
  flaeche.width = ziel.breite;
  flaeche.height = ziel.hoehe;
  flaeche.getContext('2d').drawImage(quelle, x, y, b, h, 0, 0, ziel.breite, ziel.hoehe);
  const datei = await new Promise((fertig) => flaeche.toBlob(fertig, 'image/jpeg', qualitaet));
  flaeche.width = 0; // gibt den Arbeitsspeicher sofort frei
  if (!datei) throw new Error('Bild konnte nicht umgewandelt werden');
  return datei.arrayBuffer();
}

const beideGroessen = async (quelle, ausschnitt) => ({
  bild: await alsJpeg(quelle, ausschnitt, GROSS),
  vorschau: await alsJpeg(quelle, ausschnitt, VORSCHAU),
});

// Aktuelles Kamerabild, zugeschnitten auf Hochformat 3:4.
export const ausKamera = (video) =>
  beideGroessen(video, schneideZu(video.videoWidth, video.videoHeight, 3 / 4));

// Macht aus gespeicherten Bilddaten ein fertig geladenes Bild zum Zeichnen.
export async function ladeAlsBild(daten) {
  const adresse = URL.createObjectURL(daten instanceof Blob ? daten : new Blob([daten], { type: 'image/jpeg' }));
  try {
    const bild = new Image();
    bild.src = adresse;
    await bild.decode();
    return bild;
  } finally {
    URL.revokeObjectURL(adresse);
  }
}

// Ausgewählte Bilddatei, ganz ohne Zuschnitt.
export async function ausDatei(datei) {
  const bild = await ladeAlsBild(datei);
  return beideGroessen(bild, { x: 0, y: 0, b: bild.naturalWidth, h: bild.naturalHeight });
}

// Ein Bild aus der Datenbank braucht eine Adresse, damit <img> es zeigen kann.
// Diese Adressen belegen Speicher, darum am Ende mit gibFrei() aufräumen.
export function bildAdressen() {
  const adressen = [];
  return {
    fuer(daten) {
      const adresse = URL.createObjectURL(new Blob([daten], { type: 'image/jpeg' }));
      adressen.push(adresse);
      return adresse;
    },
    gibFrei() {
      adressen.forEach((a) => URL.revokeObjectURL(a));
      adressen.length = 0;
    },
  };
}
