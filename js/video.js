// Nimmt eine Zeichenfläche als Video auf, komplett auf dem Handy.

const FORMATE = ['video/mp4', 'video/webm']; // MP4 zuerst, das versteht jedes Gerät

// Passendes Format oder null, wenn der Browser keine Videos aufnehmen kann.
export function videoFormat() {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
  return FORMATE.find((format) => MediaRecorder.isTypeSupported(format)) ?? null;
}

// Beginnt sofort. Alles, was danach auf die Fläche gemalt wird, landet im Video.
export function starteAufnahme(flaeche) {
  const format = videoFormat();
  const strom = flaeche.captureStream(30);
  const aufnahme = new MediaRecorder(strom, { mimeType: format, videoBitsPerSecond: 6_000_000 });
  const teile = [];
  const fertig = new Promise((erfolg, fehler) => {
    aufnahme.ondataavailable = (e) => { if (e.data.size) teile.push(e.data); };
    aufnahme.onerror = (e) => fehler(e.error ?? new Error('Aufnahmefehler'));
    aufnahme.onstop = () => {
      strom.getTracks().forEach((spur) => spur.stop());
      erfolg(new Blob(teile, { type: format }));
    };
  });
  fertig.catch(() => {}); // Fehler meldet stoppe(), nicht der Browser
  aufnahme.start(1000);
  return {
    stoppe() {
      if (aufnahme.state !== 'inactive') aufnahme.stop();
      return fertig;
    },
  };
}
