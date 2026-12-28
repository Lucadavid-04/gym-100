// Kleine Werkzeuge, die mehrere Bildschirme brauchen.

const ERSATZ = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// Macht eingegebenen Text sicher, bevor er in HTML eingesetzt wird.
// Sonst würde ein Name wie "<b>" als HTML verstanden.
export const sicher = (text) => String(text).replace(/[&<>"']/g, (z) => ERSATZ[z]);

// Kurze Meldung über der Navigationsleiste, verschwindet von selbst.
let uhr;
export function melde(text) {
  const feld = document.querySelector('#meldung');
  feld.textContent = text;
  feld.hidden = false;
  clearTimeout(uhr);
  uhr = setTimeout(() => { feld.hidden = true; }, 4000);
}

// Öffnet ein Fenster über der App. "inhalt" ist HTML in einem Formular.
// Wird es bestätigt, läuft "beiOk". Gibt beiOk einen Text zurück, ist das eine
// Fehlermeldung und das Fenster bleibt offen.
export function oeffneDialog({ titel, inhalt = '', ok, gefahr = false, beiOk, nachOeffnen }) {
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `
    <form novalidate>
      <h2>${sicher(titel)}</h2>
      ${inhalt}
      <p class="fehler" role="alert" hidden></p>
      <div class="dialog-knoepfe">
        <button type="button" class="knopf" data-abbrechen>Abbrechen</button>
        <button type="submit" class="knopf ${gefahr ? 'gefahr' : 'haupt'}">${sicher(ok)}</button>
      </div>
    </form>`;
  dialog.setAttribute('aria-label', titel);

  let laeuft = false; // verhindert doppeltes Speichern bei Doppeltipp
  dialog.querySelector('form').addEventListener('submit', async (ereignis) => {
    ereignis.preventDefault();
    if (laeuft) return;
    laeuft = true;
    try {
      const fehler = await beiOk(dialog);
      if (!fehler) return dialog.close();
      const feld = dialog.querySelector('.fehler');
      feld.textContent = fehler;
      feld.hidden = false;
    } finally {
      laeuft = false;
    }
  });
  dialog.querySelector('[data-abbrechen]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());

  document.body.append(dialog);
  dialog.showModal();
  nachOeffnen?.(dialog);
}

// Zahlenfeld mit großen Knöpfen für minus und plus.
export const zahlenfeld = (name, beschriftung, wert, max) => `
  <div class="zahlenfeld">
    <label for="feld-${name}">${beschriftung}</label>
    <div class="zahlenfeld-reihe">
      <button type="button" data-schritt="-1" data-feld="${name}" aria-label="${beschriftung}: weniger">−</button>
      <input id="feld-${name}" name="${name}" inputmode="numeric" autocomplete="off" value="${wert}" data-max="${max}">
      <button type="button" data-schritt="1" data-feld="${name}" aria-label="${beschriftung}: mehr">+</button>
    </div>
  </div>`;

export function aktiviereZahlenfelder(bereich) {
  for (const knopf of bereich.querySelectorAll('[data-schritt]')) {
    knopf.addEventListener('click', () => {
      const feld = bereich.querySelector(`[name="${knopf.dataset.feld}"]`);
      const neu = (parseInt(feld.value, 10) || 0) + Number(knopf.dataset.schritt);
      feld.value = Math.min(Number(feld.dataset.max), Math.max(1, neu));
    });
  }
}

// Öffnet das Teilen-Menü des Handys ("In Dateien sichern", "Video sichern").
// Geht das nicht, wird die Datei heruntergeladen. false = du hast abgebrochen.
export async function gibDateiWeiter(datei) {
  if (navigator.canShare?.({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei] });
      return true;
    } catch (fehler) {
      if (fehler.name === 'AbortError') return false;
      console.warn('Teilen:', fehler);
    }
  }
  ladeHerunter(datei);
  return true;
}

function ladeHerunter(datei) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(datei);
  link.download = datei.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
