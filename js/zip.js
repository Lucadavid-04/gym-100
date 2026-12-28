// Packt mehrere Dateien in eine ZIP-Datei und liest sie wieder.
// Ohne Kompression: Fotos sind schon komprimiert, und so bleibt der Code klein.
// Aufbau einer ZIP: erst alle Dateien, dann ein Inhaltsverzeichnis, dann das Ende.

const DATEI = 0x04034b50;
const VERZEICHNIS = 0x02014b50;
const ENDE = 0x06054b50;

// Prüfsumme (CRC-32). Damit fällt eine beschädigte Datei beim Import auf.
const TABELLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
export function pruefsumme(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = TABELLE[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// Schreibt Zahlen hintereinander: [Wert, Anzahl Bytes]
function kopf(felder) {
  const bytes = new DataView(new ArrayBuffer(felder.reduce((summe, [, laenge]) => summe + laenge, 0)));
  let ort = 0;
  for (const [wert, laenge] of felder) {
    if (laenge === 4) bytes.setUint32(ort, wert, true);
    else bytes.setUint16(ort, wert, true);
    ort += laenge;
  }
  return bytes.buffer;
}

// dateien: [{ name, daten: Uint8Array }]
export function packe(dateien, jetzt = new Date()) {
  const zeit = (jetzt.getHours() << 11) | (jetzt.getMinutes() << 5) | (jetzt.getSeconds() >> 1);
  const tag = ((jetzt.getFullYear() - 1980) << 9) | ((jetzt.getMonth() + 1) << 5) | jetzt.getDate();
  const teile = [];
  const verzeichnis = [];
  let ort = 0;
  let laengeVerzeichnis = 0;

  for (const { name, daten } of dateien) {
    const nameBytes = new TextEncoder().encode(name);
    const angaben = [
      [20, 2], [0x0800, 2], [0, 2], [zeit, 2], [tag, 2],
      [pruefsumme(daten), 4], [daten.length, 4], [daten.length, 4], [nameBytes.length, 2], [0, 2],
    ];
    teile.push(kopf([[DATEI, 4], ...angaben]), nameBytes, daten);
    verzeichnis.push(kopf([[VERZEICHNIS, 4], [20, 2], ...angaben, [0, 2], [0, 2], [0, 2], [0, 4], [ort, 4]]), nameBytes);
    ort += 30 + nameBytes.length + daten.length;
    laengeVerzeichnis += 46 + nameBytes.length;
  }
  const n = dateien.length;
  const ende = kopf([[ENDE, 4], [0, 2], [0, 2], [n, 2], [n, 2], [laengeVerzeichnis, 4], [ort, 4], [0, 2]]);
  return new Blob([...teile, ...verzeichnis, ende], { type: 'application/zip' });
}

// Gibt eine Funktion zurück, die einzelne Dateien nach Namen liest.
export async function oeffneZip(blob) {
  const lade = async (von, bis) => new DataView(await blob.slice(von, bis).arrayBuffer());

  // Das Ende steht in den letzten Bytes. Von hinten danach suchen.
  const schluss = await lade(Math.max(0, blob.size - 65557), blob.size);
  let e = schluss.byteLength - 22;
  while (e >= 0 && schluss.getUint32(e, true) !== ENDE) e--;
  if (e < 0) throw new Error('Keine ZIP-Datei');

  const anzahl = schluss.getUint16(e + 10, true);
  const start = schluss.getUint32(e + 16, true);
  const verzeichnis = await lade(start, start + schluss.getUint32(e + 12, true));
  const eintraege = new Map();
  for (let i = 0, p = 0; i < anzahl; i++) {
    if (verzeichnis.getUint32(p, true) !== VERZEICHNIS) throw new Error('ZIP beschädigt');
    const laengeName = verzeichnis.getUint16(p + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(verzeichnis.buffer, p + 46, laengeName));
    eintraege.set(name, {
      gepackt: verzeichnis.getUint16(p + 10, true) !== 0,
      crc: verzeichnis.getUint32(p + 16, true),
      laenge: verzeichnis.getUint32(p + 24, true),
      ort: verzeichnis.getUint32(p + 42, true),
    });
    p += 46 + laengeName + verzeichnis.getUint16(p + 30, true) + verzeichnis.getUint16(p + 32, true);
  }

  return async (name) => {
    const eintrag = eintraege.get(name);
    if (!eintrag) throw new Error(`${name} fehlt`);
    if (eintrag.gepackt) throw new Error('ZIP wurde neu gepackt');
    const k = await lade(eintrag.ort, eintrag.ort + 30);
    const von = eintrag.ort + 30 + k.getUint16(26, true) + k.getUint16(28, true);
    const daten = new Uint8Array(await blob.slice(von, von + eintrag.laenge).arrayBuffer());
    if (pruefsumme(daten) !== eintrag.crc) throw new Error(`${name} ist beschädigt`);
    return daten;
  };
}
