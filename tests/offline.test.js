// Vergisst man eine Datei in sw.js, geht die App offline kaputt. Das fällt hier auf.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const wurzel = new URL('../', import.meta.url);
const liste = [...readFileSync(new URL('sw.js', wurzel), 'utf8')
  .match(/DATEIEN = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map((t) => t[1]);

test('sw.js kennt alle Dateien der App', () => {
  for (const ordner of ['js', 'css', 'icons']) {
    for (const datei of readdirSync(new URL(ordner, wurzel), { recursive: true })) {
      if (/\.\w+$/.test(datei)) assert.ok(liste.includes(`${ordner}/${datei}`), `${ordner}/${datei} fehlt`);
    }
  }
});

test('sw.js nennt keine Datei, die es nicht gibt', () => {
  for (const datei of liste) assert.ok(existsSync(new URL(datei, wurzel)), `${datei} gibt es nicht`);
});
