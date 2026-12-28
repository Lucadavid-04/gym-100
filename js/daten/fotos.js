// Alles rund um Fotos, ohne Oberfläche.
//
// Ein Foto liegt in zwei Speichern:
//   fotos:  { id, datum: '2026-12-28', aufgenommen: 1798440000000, vorschau,
//             ausgeschlossen, ausrichtung }   // für den Zeitraffer, siehe zeitraffer.js
//   bilder: das große Bild unter derselben id
// So muss die Galerie nur die kleinen Vorschaubilder laden.

import { lies, liesAlle, schreibe, ausfuehren } from '../db.js';

export const sortiereFotos = (fotos) => [...fotos].sort((a, b) =>
  a.datum.localeCompare(b.datum) || a.aufgenommen - b.aufgenommen);

export const ladeFotos = async () => sortiereFotos(await liesAlle('fotos'));
export const ladeBild = (id) => lies('bilder', id);

export async function speichereNeuesFoto({ bild, vorschau, datum }) {
  const foto = { id: crypto.randomUUID(), datum, aufgenommen: Date.now(), vorschau };
  await ausfuehren(['fotos', 'bilder'], 'readwrite', (fotos, bilder) => {
    fotos.put(foto);
    bilder.put(bild, foto.id);
  });
  return foto;
}

export const aendereFoto = (foto) => schreibe('fotos', foto);

export const loescheFoto = (id) =>
  ausfuehren(['fotos', 'bilder'], 'readwrite', (fotos, bilder) => {
    fotos.delete(id);
    bilder.delete(id);
  });

// Die Trainingsnummer ergibt sich aus dem Datum des Fotos. Darum stimmt sie
// auch, wenn du alte Fotos nachträgst oder ein Training löschst.
export function trainingsStand(datum, trainings) {
  return {
    nummer: trainings.filter((t) => t.datum <= datum).length,
    amTrainingstag: trainings.some((t) => t.datum === datum),
  };
}

export function fotoTitel(foto, trainings) {
  const { nummer, amTrainingstag } = trainingsStand(foto.datum, trainings);
  if (amTrainingstag) return `Training ${nummer}`;
  return nummer ? `Nach Training ${nummer}` : 'Vor Training 1';
}

// Einstellungen der Kamera: vorne oder hinten, Selbstauslöser in Sekunden
export const ladeKamera = async () =>
  (await lies('einstellungen', 'kamera')) ?? { richtung: 'user', timer: 0 };
export const speichereKamera = (kamera) => schreibe('einstellungen', kamera, 'kamera');
