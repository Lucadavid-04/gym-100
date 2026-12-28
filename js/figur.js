// Zeichnet eine neutrale Körperfigur. Sie ist nur eine Veranschaulichung.

// So stark wirken Muskeln und Fett auf die Breite der Figur. Bewusst klein:
// Wenige Kilo sieht man auch in echt nur wenig.
const ARM_PRO_KG = 0.022;     // Arme und Schultern pro kg Muskeln breiter
const BEIN_PRO_KG = 0.012;
const TAILLE_PRO_KG = 0.011;  // Taille pro kg Fett schmaler
const GRENZE = 0.09;          // mehr verändert sich die Figur nie

// Weiche Linie durch alle Punkte (Catmull-Rom-Kurve als SVG-Pfad)
function weich(p) {
  const n = p.length;
  let pfad = `M${p[0]}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p[(i - 1 + n) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
    const k1 = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const k2 = [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6];
    pfad += `C${[...k1, ...k2, ...c].map((x) => x.toFixed(2))}`;
  }
  return `${pfad}Z`;
}

export function figur(muskelKg = 0, fettKg = 0) {
  const s = 1 + Math.min(GRENZE, muskelKg * ARM_PRO_KG);
  const b = 1 + Math.min(GRENZE, muskelKg * BEIN_PRO_KG) - Math.min(GRENZE, fettKg * 0.005);
  const t = 1 - Math.min(GRENZE, fettKg * TAILLE_PRO_KG);
  const a = (x) => 26 + (x - 26) * s + (s - 1) * 22; // Arm dicker und mit der Schulter nach außen

  const rechts = [[5, 27], [6.5, 34], [15, 37.5], [23 * s, 41], [22 * s, 52], [20 * s, 64],
    [16.5 * t, 82], [17 * t, 92], [18.5 * (t + b) / 2, 102], [19 * b, 116], [16 * b, 138], [13.5 * b, 148],
    [14.5 * b, 160], [11 * b, 180], [10, 190], [13, 196], [5, 196], [5, 186], [4.5, 162], [4, 146], [2, 118]];
  const links = rechts.map(([x, y]) => [-x, y]).reverse();
  const rumpf = weich([...rechts, [0, 108], ...links]);
  const arm = [[a(19), 40], [a(25), 41], [a(29), 52], [a(30), 66], [a(31.5), 78], [a(32.5), 88], [32.5 * s, 102],
    [34 * s, 110], [32 * s, 117], [28.5 * s, 112], [28 * s, 102], [a(26), 88], [a(24), 76], [a(22), 62], [a(19), 50]];

  return `
    <svg class="figur" viewBox="-42 0 84 200" aria-hidden="true">
      <ellipse cx="0" cy="15" rx="9.5" ry="12.5"/>
      <path d="${rumpf}"/><path d="${weich(arm)}"/><path d="${weich(arm.map(([x, y]) => [-x, y]))}"/>
    </svg>`;
}
