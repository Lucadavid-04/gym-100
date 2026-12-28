// Zeichnet eine Kurve als SVG. Tippen oder Ziehen zeigt einzelne Werte.

import { datumText, zahlText } from './daten/training.js';

const B = 340; // Breite der Zeichnung, wird passend skaliert
const RAND = { links: 34, rechts: 12, oben: 10, unten: 26 };

// Runde Werte für die Hilfslinien, z. B. 60, 65, 70.
export function hilfslinien(min, max) {
  if (min === max) { min -= 1; max += 1; }
  const grob = (max - min) / 3;
  const zehner = 10 ** Math.floor(Math.log10(grob));
  const schritt = [1, 2, 2.5, 5, 10].map((f) => f * zehner).find((s) => s >= grob);
  const linien = [];
  for (let i = Math.floor(min / schritt); ; i++) {
    linien.push(Number((i * schritt).toFixed(6)));
    if (i * schritt >= max) return linien;
  }
}

// punkte: [{ datum: '2026-12-28', wert: 76 }], ältester zuerst
export function kurve(feld, punkte, { einheit, name, zusatz = '', hoehe: H = 190 }) {
  const werte = punkte.map((p) => p.wert);
  const linien = hilfslinien(Math.min(...werte), Math.max(...werte));
  const [unten, oben] = [linien[0], linien.at(-1)];

  // Der Abstand auf der x-Achse entspricht der echten Zeit dazwischen.
  const zeiten = punkte.map((p) => Date.parse(p.datum));
  const dauer = zeiten.at(-1) - zeiten[0];
  const flaeche = B - RAND.links - RAND.rechts;
  const x = (i) => RAND.links + flaeche * (dauer ? (zeiten[i] - zeiten[0]) / dauer : 0.5);
  const y = (wert) => H - RAND.unten - (H - RAND.oben - RAND.unten) * (wert - unten) / (oben - unten);

  const kurzesDatum = (d) => new Date(`${d}T12:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
  const punkt = (i) => `<circle class="punkt" cx="${x(i)}" cy="${y(werte[i])}" r="5"/>`;

  // Liegen Punkte zu eng, würden sie die Linie verdecken. Dann nur die Linie.
  const platzFuerPunkte = punkte.every((_, i) => i === 0 || x(i) - x(i - 1) >= 12);

  feld.innerHTML = `
    <div class="kurve">
      <div aria-live="polite"><div class="kurve-wert"></div><div class="kurve-datum"></div></div>
      <svg viewBox="0 0 ${B} ${H}" tabindex="0" role="application"
        aria-label="Kurve ${name}. Mit den Pfeiltasten durch die Werte gehen.">
        ${linien.map((w) => `
          <line class="gitter" x1="${RAND.links}" x2="${B - RAND.rechts}" y1="${y(w)}" y2="${y(w)}"/>
          <text x="${RAND.links - 7}" y="${y(w) + 4}" text-anchor="end">${zahlText(w, 1)}</text>`).join('')}
        ${dauer
          ? `<text x="${RAND.links}" y="${H - 6}">${kurzesDatum(punkte[0].datum)}</text>
             <text x="${B - RAND.rechts}" y="${H - 6}" text-anchor="end">${kurzesDatum(punkte.at(-1).datum)}</text>`
          : `<text x="${x(0)}" y="${H - 6}" text-anchor="middle">${kurzesDatum(punkte[0].datum)}</text>`}
        <line class="zeiger" y1="${RAND.oben}" y2="${H - RAND.unten}"/>
        <polyline class="linie" points="${punkte.map((p, i) => `${x(i)},${y(p.wert)}`).join(' ')}"/>
        ${platzFuerPunkte ? punkte.map((_, i) => punkt(i)).join('') : ''}
        <g class="auswahl"></g>
      </svg>
    </div>`;

  const svg = feld.querySelector('svg');
  let gewaehlt;
  function waehle(i) {
    gewaehlt = i;
    feld.querySelector('.kurve-wert').textContent = `${zahlText(werte[i], 1)} ${einheit}`;
    feld.querySelector('.kurve-datum').textContent =
      datumText(punkte[i].datum) + (zusatz && `, ${zusatz}`);
    const zeiger = feld.querySelector('.zeiger');
    zeiger.setAttribute('x1', x(i));
    zeiger.setAttribute('x2', x(i));
    feld.querySelector('.auswahl').innerHTML = punkt(i).replace('r="5"', 'r="7"');
  }

  function zeigeNaechsten(ereignis) {
    const rahmen = svg.getBoundingClientRect();
    const position = (ereignis.clientX - rahmen.left) / rahmen.width * B;
    let naechster = 0;
    punkte.forEach((_, i) => {
      if (Math.abs(x(i) - position) <= Math.abs(x(naechster) - position)) naechster = i;
    });
    waehle(naechster);
  }
  svg.addEventListener('pointerdown', zeigeNaechsten);
  svg.addEventListener('pointermove', zeigeNaechsten);
  svg.addEventListener('keydown', (ereignis) => {
    const schritt = { ArrowLeft: -1, ArrowRight: 1 }[ereignis.key];
    if (!schritt) return;
    ereignis.preventDefault();
    waehle(Math.min(punkte.length - 1, Math.max(0, gewaehlt + schritt)));
  });
  waehle(punkte.length - 1);
}
