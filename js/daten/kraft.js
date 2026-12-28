// Berechnungen zur Kraft, ohne Oberfläche.

// Geschätztes Maximalgewicht: Gewicht x (1 + Wiederholungen / 30)
export const maximalgewicht = (satz) => satz.kg * (1 + satz.wdh / 30);

// Größter Wert aus allen Sätzen einer Übung.
export const bestesMaximum = (saetze) => Math.max(...saetze.map(maximalgewicht));

// Alle Übungen, die du schon gemacht hast, die häufigste zuerst.
export function trainierteUebungen(fertige) {
  const anzahl = new Map();
  for (const { uebungId } of fertige.flatMap((t) => t.uebungen)) {
    anzahl.set(uebungId, (anzahl.get(uebungId) ?? 0) + 1);
  }
  return [...anzahl.keys()].sort((a, b) => anzahl.get(b) - anzahl.get(a));
}

// Verlauf einer Übung: ein Eintrag pro fertigem Training, ältestes zuerst.
// Machst du die Übung immer ohne Zusatzgewicht, wäre das Maximalgewicht immer 0.
// Dann zählen stattdessen die meisten Wiederholungen in einem Satz.
export function verlaufVon(fertige, uebungId) {
  const eintraege = [];
  for (const training of fertige) {
    const uebung = training.uebungen.find((u) => u.uebungId === uebungId);
    if (uebung?.saetze.length) {
      eintraege.push({ trainingId: training.id, datum: training.datum, saetze: uebung.saetze });
    }
  }
  const mitGewicht = eintraege.some((e) => e.saetze.some((s) => s.kg > 0));
  for (const e of eintraege) {
    e.wert = mitGewicht ? bestesMaximum(e.saetze) : Math.max(...e.saetze.map((s) => s.wdh));
  }
  return { mitGewicht, eintraege };
}
