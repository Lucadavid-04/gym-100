// Bedient die App in einem echten Browser (Chromium) in Handygröße.
// Braucht Playwright. Aufruf: node tests/browser.mjs [Ordner für Bilder]
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const bilder = process.argv[2];
const PORT = 8123;
// Unterordner in der Adresse wie bei GitHub Pages (/gym-100/)
const wurzel = fileURLToPath(new URL('../', import.meta.url)).replace(/\/$/, '');
const [ordner, name] = [wurzel.slice(0, wurzel.lastIndexOf('/')), wurzel.split('/').pop()];
const server = spawn('python3', ['-m', 'http.server', PORT, '-d', ordner], { stdio: 'ignore' });
await new Promise((f) => setTimeout(f, 800));

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
try {
  const kontext = await browser.newContext({ ...devices['iPhone 13'], locale: 'de-DE' });
  kontext.setDefaultTimeout(8000);
  const seite = await kontext.newPage();
  const fehler = [];
  seite.on('pageerror', (e) => fehler.push(e.message));
  seite.on('console', (m) => m.type() === 'error' && fehler.push(m.text()));
  const bild = (n) => bilder && seite.screenshot({ path: `${bilder}/${n}.png` });
  const knopf = (n, exact = true) => seite.getByRole('button', { name: n, exact });
  const titel = (t) => seite.getByRole('heading', { name: t, exact: true });

  await seite.goto(`http://localhost:${PORT}/${name}/`);
  await titel('0 von 100').waitFor();
  await bild('1-start');
  await seite.getByRole('link', { name: 'Zum Plan' }).click();
  await titel('Plan').waitFor();

  for (const t of ['Montag', 'Dienstag', 'Donnerstag', 'Freitag']) await knopf(t).click();
  await seite.getByText('4-mal pro Woche').waitFor();

  async function neuesTraining(name, uebungen) {
    await knopf('Training hinzufügen').click();
    await seite.getByLabel('Name', { exact: true }).fill(name);
    await seite.locator('dialog [type=submit]').click();
    await titel('Übungen').waitFor();
    for (const u of uebungen) {
      await knopf('Übung hinzufügen').click();
      await seite.locator('.vorschlaege').getByRole('button', { name: u, exact: true }).click();
      await knopf('Sätze: mehr').click();
      if (u === uebungen[0]) await bild(`2-dialog-${name}`);
      await seite.locator('dialog [type=submit]').click();
      await seite.locator('dialog').waitFor({ state: 'detached' });
    }
  }
  await neuesTraining('Oberkörper', ['Bankdrücken', 'Rudern', 'Schulterdrücken']);
  await seite.getByText('4 Sätze × 10 Wdh.').first().waitFor();

  // Doppelte Übung und falsche Zahl werden abgelehnt
  await knopf('Übung hinzufügen').click();
  await seite.locator('[name=name]').fill('bankdrücken');
  await seite.locator('dialog [type=submit]').click();
  await seite.getByText('steht schon in diesem Training').waitFor();
  await seite.locator('[name=name]').fill('<b>Test</b>');
  await seite.locator('[name=wdh]').fill('0');
  await seite.locator('dialog [type=submit]').click();
  await seite.getByText('bitte eine ganze Zahl').waitFor();
  await knopf('Abbrechen').click();

  await knopf('Rudern nach oben').click();
  await seite.locator('.zeile').first().getByText('Rudern').waitFor();
  await bild('3-trainingstag');

  await seite.getByRole('link', { name: '‹ Plan' }).click();
  await titel('Plan').waitFor();
  await neuesTraining('Unterkörper', ['Kniebeuge', 'Beinbeuger']);
  await knopf('Training kopieren').click();
  await titel('Plan').waitFor();
  await seite.locator('.zeile-haupt').first().click();
  await titel('Übungen').waitFor();
  await knopf('Training kopieren').click();
  await titel('Plan').waitFor();
  await knopf('Oberkörper nach oben').last().click();
  const namen = () => seite.locator('.zeile strong').allTextContents();
  const soll = ['Oberkörper', 'Unterkörper', 'Oberkörper', 'Unterkörper'];
  await seite.waitForFunction((s) => [...document.querySelectorAll('.zeile strong')].map((e) => e.textContent).join() === s, soll.join());
  await bild('4-plan');

  // Umbenennen gilt an beiden Tagen
  await seite.locator('.zeile-haupt').first().click();
  await titel('Übungen').waitFor();
  await seite.locator('[data-bearbeiten]').first().click();
  await seite.locator('[name=name]').fill('Rudern am Kabel');
  await bild('5-bearbeiten');
  await seite.locator('dialog [type=submit]').click();
  await seite.locator('dialog').waitFor({ state: 'detached' });
  await seite.goto(`http://localhost:${PORT}/${name}/#plan`);
  await titel('Plan').waitFor();
  await seite.locator('.zeile-haupt').nth(2).click();
  await seite.getByText('Rudern am Kabel').waitFor();

  // Schließen, Internet aus (Server beenden!), neu öffnen: alles noch da
  await seite.evaluate(() => navigator.serviceWorker.ready);
  await seite.close();
  server.kill();
  await new Promise((f) => setTimeout(f, 300));
  const neu = await kontext.newPage();
  neu.on('pageerror', (e) => fehler.push(e.message));
  await neu.goto(`http://localhost:${PORT}/${name}/#plan`);
  await neu.getByText('4-mal pro Woche').waitFor();
  assert.deepEqual(await neu.locator('.zeile strong').allTextContents(), soll);

  // Löschen
  await neu.locator('.zeile-haupt').last().click();
  await neu.getByRole('button', { name: 'Training löschen' }).click();
  await neu.getByRole('button', { name: 'Löschen', exact: true }).click();
  await neu.waitForFunction(() => document.querySelectorAll('.zeile .scheibe').length === 3);

  // ---------- Training (weiterhin ohne Server, also offline) ----------
  const n = (name, exact = true) => neu.getByRole('button', { name, exact });
  const foto = (x) => bilder && neu.screenshot({ path: `${bilder}/${x}.png` });
  const breiteOk = async () => assert.ok(
    await neu.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'zu breit');
  const leiste = (name) => neu.locator('.leiste').getByRole('link', { name }).click();
  const kopf = (t) => neu.getByRole('heading', { name: t, exact: true }).waitFor();

  await leiste('Start');
  await neu.getByText('Nach deinem ersten Training').waitFor();
  assert.equal(await neu.locator('.ring .voll').count(), 0);
  await n('Training starten').click(); // direkt vom Startbildschirm
  await kopf('Rudern am Kabel');
  await n('Satz geschafft').click(); // ohne Gewicht: wird abgelehnt
  await neu.getByText('Trag zuerst das Gewicht ein').waitFor();
  await neu.getByLabel('Gewicht in kg').fill('57,5');
  await n('2,5 kg mehr').click();
  await n('Eine Wiederholung weniger').click();
  // Folgesätze übernehmen das Gewicht
  assert.equal(await neu.locator('.satz').filter({ hasText: '60 kg × 10' }).count(), 3);
  await foto('6-training');
  await n('Satz geschafft').click();
  await neu.locator('.haken').first().waitFor();
  await neu.getByLabel('Gewicht in kg').fill('62,5'); // getippt, aber nicht abgehakt

  // App mittendrin schließen
  await neu.reload();
  await kopf('Rudern am Kabel');
  assert.equal(await neu.locator('.haken').count(), 1);
  assert.equal(await neu.getByLabel('Gewicht in kg').inputValue(), '62,5');
  await leiste('Start');
  await kopf('0 von 100');
  await neu.getByText('Läuft gerade').waitFor();
  await neu.getByRole('link', { name: 'Training fortsetzen' }).click();
  await n('Satz geschafft').click();
  await n('Training abschließen').click();
  await neu.getByText('2 Sätze geschafft. 10 nicht abgehakt').waitFor();
  await n('Abschließen').click();
  await neu.getByText('Geschafft! 1 von 100.').waitFor();
  await kopf('Als Nächstes: Unterkörper');
  await leiste('Start');
  await kopf('1 von 100');

  // Unterkörper, danach wieder Oberkörper mit den letzten Werten
  await leiste('Training');
  await n('Training starten').click();
  await neu.getByLabel('Gewicht in kg').fill('80');
  await n('Satz geschafft').click();
  await n('Training abschließen').click();
  await n('Abschließen').click();
  await kopf('Als Nächstes: Oberkörper');
  await neu.getByText('Letztes Mal: 60 kg × 9 · 62,5 kg × 10').waitFor();
  await n('Training starten').click();
  await neu.getByText('Letztes Mal: 60 kg, 9 Wiederholungen').waitFor();
  assert.equal(await neu.getByLabel('Gewicht in kg').inputValue(), '60');
  assert.equal(await neu.getByLabel('Wiederholungen', { exact: true }).inputValue(), '9');
  await n('Training verwerfen').click();
  await n('Verwerfen').click();
  await kopf('Als Nächstes: Oberkörper');
  await neu.evaluate(() => { document.querySelector('#meldung').hidden = true; });
  await foto('7-uebersicht');

  // Korrigieren und Datum ändern: Unterkörper wird zu Training 1
  await neu.locator('a[href*=ansehen]').first().click();
  await neu.getByText('Training 2 von 100').waitFor();
  await neu.locator('.satz').first().click();
  await neu.getByLabel('Gewicht in kg').fill('85');
  await n('Fertig').click();
  await neu.locator('#datum').fill('2026-01-05');
  await neu.locator('#datum').blur();
  await neu.getByText('Training 1 von 100').waitFor();
  await foto('8-korrigieren');
  await neu.reload();
  await neu.getByText('85 kg × 10').waitFor();

  // Löschen: Zähler sinkt
  await n('Training löschen').click();
  await n('Löschen').click();
  await kopf('Als Nächstes: Unterkörper');
  await leiste('Start');
  await kopf('1 von 100');

  // Verlauf mit 12 eingesetzten Trainings, um die Kurve zu prüfen
  await neu.evaluate(async () => {
    const db = await import(new URL('js/db.js', location.href).href);
    const [t] = await db.liesAlle('trainings');
    for (let i = 0; i < 12; i++) {
      const datum = new Date(Date.UTC(2026, 0, 5 + i * 7)).toISOString().slice(0, 10);
      const uebungen = structuredClone(t.uebungen);
      uebungen[0].saetze.forEach((s) => { s.kg = 40 + i * 2.5 - (i % 4 === 3 ? 5 : 0); });
      await db.schreibe('trainings', { ...t, id: `test${i}`, datum, begonnen: i, uebungen });
    }
  });
  await leiste('Training');
  await neu.locator('a[href*=ansehen]').nth(12).waitFor();
  await neu.locator('a[href*=ansehen]').first().click();
  await neu.getByRole('link', { name: 'Verlauf' }).first().click();
  await kopf('Rudern am Kabel');
  await neu.locator('.kurve svg').click({ position: { x: 150, y: 80 } });
  await foto('9-verlauf');
  await breiteOk();
  await neu.getByRole('link', { name: '‹ Zurück' }).click();
  await neu.locator('#datum').waitFor();

  // Startbildschirm: Ring, Auswahl der Übung bleibt gemerkt
  await leiste('Start');
  await kopf('13 von 100');
  assert.equal(await neu.locator('.ring .voll').count(), 13);
  await neu.getByText('Nächstes Training: ').waitFor();
  await foto('91-start');
  // Als App auf dem Home-Bildschirm (iPhone 13, ohne Statusleiste): alles auf einen Blick
  await neu.setViewportSize({ width: 390, height: 763 });
  const kurveUnten = await neu.locator('.kurve').evaluate((e) => e.getBoundingClientRect().bottom);
  const leisteOben = await neu.locator('.leiste').evaluate((e) => e.getBoundingClientRect().top);
  assert.ok(kurveUnten <= leisteOben, `Kurve verdeckt: ${kurveUnten} > ${leisteOben}`);
  await foto('90-start-app');
  await neu.setViewportSize({ width: 390, height: 664 });
  await neu.evaluate(async () => {
    const db = await import(new URL('js/db.js', location.href).href);
    const alle = await db.liesAlle('uebungen');
    const [t] = await db.liesAlle('trainings');
    t.uebungen.push({ uebungId: alle.find((u) => u.name === 'Bankdrücken').id, name: 'Bankdrücken', zielSaetze: 1, zielWdh: 12, saetze: [{ kg: 0, wdh: 12, fertig: true }] });
    await db.schreibe('trainings', t);
  });
  await neu.reload();
  await neu.locator('select').selectOption({ label: 'Bankdrücken' });
  await neu.getByText('12 Wdh.').waitFor();
  await neu.reload();
  await neu.getByText('12 Wdh.').waitFor();

  // ---------- Fotos ----------
  await neu.setViewportSize({ width: 390, height: 763 });
  await leiste('Fotos');
  await neu.getByText('Noch keine Fotos').waitFor();

  // Vom Training aus aufnehmen und dorthin zurückkehren
  await leiste('Training');
  await neu.getByRole('link', { name: 'Foto machen (freiwillig)' }).click();
  await neu.locator('[data-ausloesen]:enabled').click();
  await kopf('Foto speichern?');
  await n('Speichern').click();
  await neu.getByText('Foto von heute ist gespeichert').waitFor();

  // Zweites Foto: Schablone, Timer, danach ist die Kamera aus
  await leiste('Fotos');
  await neu.getByRole('link', { name: 'Foto hinzufügen' }).click();
  await neu.locator('.gespiegelt .schablone').waitFor();
  await neu.waitForTimeout(500);
  await foto('93-kamera');
  await neu.evaluate(() => { window.spur = document.querySelector('video').srcObject.getTracks()[0]; });
  await n('Timer aus').click();
  await n('Timer 3 s').waitFor();
  await neu.locator('[data-ausloesen]').click();
  await neu.locator('.countdown').getByText('2').waitFor();
  await kopf('Foto speichern?');
  assert.equal(await neu.evaluate(() => window.spur.readyState), 'ended');
  await n('Nochmal').click();

  // Großes Bild aus der Mediathek: wird verkleinert, Datum ist wählbar
  const gross = await neu.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 3000, height: 4000 });
    const s = c.getContext('2d');
    s.fillStyle = '#5a7090'; s.fillRect(0, 0, 3000, 4000);
    s.fillStyle = '#e8c9a8'; s.beginPath(); s.arc(1500, 900, 400, 0, 7); s.fill(); s.fillRect(1000, 1400, 1000, 2000);
    return c.toDataURL('image/jpeg').split(',')[1];
  });
  await neu.locator('[type=file]').setInputFiles({ name: 'alt.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(gross, 'base64') });
  await neu.locator('#datum').fill('2026-01-01');
  await n('Speichern').click();
  await kopf('Vergleich');
  const masse = await neu.locator('[data-bild=links]').evaluate(async (b) => {
    while (!b.naturalWidth) await new Promise((r) => setTimeout(r, 50));
    return [b.naturalWidth, b.naturalHeight];
  });
  assert.deepEqual(masse, [1200, 1600]); // links ist das älteste, verkleinert
  const gewaehlt = (seite) => neu.locator(`[data-seite=${seite}]`).evaluate((e) => e.selectedOptions[0].textContent);
  assert.match(await gewaehlt('links'), /^Vor Training 1, /);
  assert.match(await gewaehlt('rechts'), /^Training 13, /);
  await neu.evaluate(() => { document.querySelector('#meldung').hidden = true; });
  await foto('94-fotos');
  await breiteOk();
  await neu.locator('[data-seite=rechts]').selectOption({ index: 0 });
  await neu.waitForFunction(() => document.querySelector('[data-bild=rechts]').naturalWidth === 1200);

  // Kaputte Datei wird freundlich abgelehnt
  await neu.getByRole('link', { name: 'Foto hinzufügen' }).click();
  await neu.locator('[type=file]').setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('kein Bild') });
  await neu.getByText('Dieses Bild lässt sich nicht öffnen').waitFor();
  await neu.getByRole('link', { name: '‹ Abbrechen' }).click();

  // ---------- Zeitraffer ----------
  await neu.getByRole('link', { name: 'Zeitraffer', exact: true }).click();
  await kopf('Zeitraffer');
  const farbe = (x, y) => neu.locator('canvas').evaluate((c, [px, py]) =>
    [...c.getContext('2d').getImageData(px * c.width, py * c.height, 1, 1).data].slice(0, 3), [x, y]);
  const warteFarbe = async (x, y, pruefung) => {
    for (let i = 0; i < 60; i++) {
      if (pruefung(await farbe(x, y))) return;
      await neu.waitForTimeout(50);
    }
    assert.fail(`falsche Farbe: ${await farbe(x, y)}`);
  };
  const blau = ([r, g, b]) => b > 120 && r > 60;
  const gruen = ([r, g, b]) => g > 110 && b < 60 && r < 60;
  await warteFarbe(0.05, 0.05, blau); // beginnt mit dem ältesten Foto
  await n('Schnell').click();
  await neu.evaluate(() => { document.querySelector('#meldung').hidden = true; });
  await foto('97-zeitraffer');
  await n('Abspielen').click();
  await n('Pause').waitFor();
  // Zwischendurch sind beide Fotos gemischt
  await neu.locator('[data-position]').fill('166');
  await warteFarbe(0.05, 0.05, ([r, g, b]) => r > 10 && r < 85 && b > 10 && b < 140);
  await neu.locator('[data-position]').fill('0');
  await n('Abspielen').click();
  await neu.waitForFunction(() => document.querySelector('[data-position]').value === '1000');
  await n('Abspielen').waitFor(); // hält am Ende von selbst an
  await warteFarbe(0.05, 0.05, gruen);

  // Als Video: Länge und Inhalt des fertigen Videos prüfen
  await n('Als Video speichern').click();
  await neu.getByText('Dein Video ist fertig').waitFor();
  const film = await neu.locator('video').evaluate(async (v) => {
    while (v.readyState < 1) await new Promise((w) => setTimeout(w, 50));
    if (!Number.isFinite(v.duration)) { v.currentTime = 1e6; await new Promise((w) => { v.onseeked = w; }); }
    const c = document.createElement('canvas'); c.width = 30; c.height = 40;
    const probe = async (t) => {
      v.currentTime = t; await new Promise((w) => { v.onseeked = w; });
      c.getContext('2d').drawImage(v, 0, 0, 30, 40);
      return [...c.getContext('2d').getImageData(1, 1, 1, 1).data].slice(0, 3);
    };
    const dauer = Number.isFinite(v.duration) ? v.duration : v.currentTime;
    return { b: v.videoWidth, h: v.videoHeight, dauer, anfang: await probe(0.05), ende: await probe(dauer - 0.1) };
  });
  assert.deepEqual([film.b, film.h], [1080, 1440]);
  assert.ok(film.dauer > 1.5 && film.dauer < 3.5, `Dauer ${film.dauer}`);
  assert.ok(blau(film.anfang) && gruen(film.ende), JSON.stringify(film));

  // Ausschließen: mit nur einem Foto gibt es keinen Film
  await neu.locator('[type=checkbox]').last().uncheck();
  await neu.getByText('mindestens zwei Fotos').waitFor();
  await neu.reload();
  await neu.getByText('mindestens zwei Fotos').waitFor();
  await neu.locator('[type=checkbox]').last().check();
  await n('Als Video speichern').click();
  await n('Abbrechen').click();
  await n('Als Video speichern').waitFor();

  // Ausrichten: ziehen, zoomen, speichern
  await neu.locator('a[href*=ausrichten]').last().click();
  const flaeche = await neu.locator('canvas.ausrichten').boundingBox();
  await neu.mouse.move(flaeche.x + 100, flaeche.y + 100);
  await neu.mouse.down();
  await neu.mouse.move(flaeche.x + 100 + flaeche.width / 4, flaeche.y + 100, { steps: 4 });
  await neu.mouse.up();
  await foto('98-ausrichten');
  await neu.locator('[data-regler=drehung]').fill('10');
  await n('Speichern').click();
  await kopf('Zeitraffer');
  const ausrichtung = await neu.evaluate(async () => {
    const db = await import(new URL('js/db.js', location.href).href);
    return (await db.liesAlle('fotos')).find((f) => f.ausrichtung).ausrichtung;
  });
  assert.ok(Math.abs(ausrichtung.x - 0.25) < 0.01 && ausrichtung.y === 0 && ausrichtung.drehung === 10, JSON.stringify(ausrichtung));
  await breiteOk();
  await neu.getByRole('link', { name: '‹ Fotos' }).click();

  // Nach Neustart noch da, dann Datum ändern und löschen
  await kopf('Alle Fotos');
  await neu.reload();
  await neu.locator('.galerie a').last().click();
  await kopf('Vor Training 1');
  await neu.locator('#datum').fill('2026-01-06');
  await neu.locator('#datum').blur();
  await kopf('Nach Training 1');
  await n('Foto löschen').click();
  await n('Löschen').click();
  await kopf('Alle Fotos');
  assert.equal(await neu.locator('.galerie li').count(), 1);
  assert.equal(await neu.locator('.vergleich').count(), 0);

  // Ohne Kamera-Erlaubnis geht die Mediathek weiter
  await neu.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError'));
  });
  await neu.getByRole('link', { name: 'Foto hinzufügen' }).click();
  await neu.getByText('Die Kamera ist nicht erlaubt').waitFor();
  await neu.getByRole('link', { name: '‹ Abbrechen' }).click();

  // ---------- Prognose: Testbeispiel aus dem Auftrag ----------
  await leiste('Start');
  await neu.locator('.ring').click();
  await kopf('Prognose');
  assert.equal(await neu.locator('[name=proWoche]').inputValue(), '4'); // aus dem Plan
  await neu.locator('[name=erfahrung]').selectOption('wiedereinsteiger');
  await neu.locator('[name=ziel]').selectOption('beides');
  const etappen = () => neu.locator('[data-etappe] dl').evaluateAll((l) => l.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  assert.deepEqual(await etappen(), [
    'Muskelaufbau 0,4 bis 0,7 kg Mitte 0,5 Fettabbau 0,5 bis 0,9 kg Mitte 0,7',
    'Muskelaufbau 0,7 bis 1,2 kg Mitte 0,9 Fettabbau 0,9 bis 1,8 kg Mitte 1,4',
    'Muskelaufbau 0,9 bis 1,7 kg Mitte 1,2 Fettabbau 1,4 bis 2,7 kg Mitte 2,0',
    'Muskelaufbau 1,1 bis 2,0 kg Mitte 1,5 Fettabbau 1,8 bis 3,6 kg Mitte 2,7',
    'Muskelaufbau 1,3 bis 2,4 kg Mitte 1,8 Fettabbau 2,3 bis 4,5 kg Mitte 3,4',
  ]);
  await neu.locator('[name=ziel]').selectOption('aufbauen');
  assert.ok(!(await etappen()).join().includes('Fettabbau'));
  await neu.locator('[name=ziel]').selectOption('beides');
  await foto('80-prognose-angaben');
  await neu.locator('[name=gewicht]').fill('80');
  await neu.locator('[name=gewicht]').blur();
  await neu.locator('[name=kfa]').fill('99'); // wird abgelehnt
  await neu.locator('[name=kfa]').blur();
  await neu.getByText('zwischen 5 und 60 Prozent').waitFor();
  await neu.locator('[name=kg]').fill('85,5');
  await n('Eintragen').click();
  await neu.getByText('Über der Prognose').waitFor();
  await neu.locator('[name=kg]').fill('79,8');
  await n('Eintragen').click();
  await neu.getByText('In der Prognose').waitFor();
  assert.equal(await neu.locator('.gewicht-zeile').count(), 1); // ersetzt den Wert von heute
  await foto('83-gewicht');
  await neu.reload();
  await neu.getByText('In der Prognose').waitFor();
  await neu.locator('.zeitstrahl').evaluate((e) => e.scrollIntoView());
  await foto('81-prognose');
  await breiteOk();
  await neu.evaluate(() => scrollTo(0, 0));
  await neu.getByRole('link', { name: 'Woher kommen die Zahlen?' }).click();
  await kopf('Was Annahme ist');
  await foto('82-quellen');
  await breiteOk();
  await leiste('Fotos');

  // ---------- Export und Import ----------
  const abbild = () => neu.evaluate(async () => {
    const db = await import(new URL('js/db.js', location.href).href);
    const alles = {};
    for (const s of ['uebungen', 'trainings', 'fotos', 'bilder']) alles[s] = await db.liesAlle(s);
    for (const e of ['plan', 'prognose', 'gewichte']) alles[e] = await db.lies('einstellungen', e);
    return JSON.stringify(alles, (_, w) => (w instanceof ArrayBuffer ? [...new Uint8Array(w)].join() : w));
  });
  const vorher = await abbild();
  await leiste('Start');
  await neu.getByRole('link', { name: 'Daten sichern' }).click();
  await n('Sicherung erstellen').click();
  await neu.getByText('Bereit: 13 Trainings und 1 Foto').waitFor();
  await foto('96-sicherung');
  const [download] = await Promise.all([neu.waitForEvent('download'), n('Datei speichern').click()]);
  const zip = await download.path();
  // Ein fremdes Programm kann die ZIP lesen
  assert.match(execFileSync('python3', ['-m', 'zipfile', '-l', zip], { encoding: 'utf8' }), /daten\.json[\s\S]*fotos\//);
  execFileSync('python3', ['-m', 'zipfile', '-t', zip]);

  // Neues Handy: leere App, erst falsche Datei, dann die Sicherung
  await neu.evaluate(async () => {
    const db = await import(new URL('js/db.js', location.href).href);
    const alle = ['einstellungen', 'uebungen', 'trainings', 'fotos', 'bilder'];
    await db.ausfuehren(alle, 'readwrite', (...s) => { s.forEach((x) => x.clear()); });
  });
  await leiste('Start');
  await kopf('0 von 100');
  await neu.getByRole('link', { name: 'Daten sichern' }).click();
  await neu.locator('[type=file]').setInputFiles({ name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('falsch') });
  await neu.getByText('Das ist keine Sicherung dieser App').waitFor();
  await neu.locator('[type=file]').setInputFiles({ name: 'gym.zip', mimeType: 'application/zip', buffer: readFileSync(zip) });
  await neu.getByText('Jetzt in der App: 0 Trainings und 0 Fotos').waitFor();
  await n('Ersetzen').click();
  await kopf('13 von 100');
  assert.deepEqual(JSON.parse(await abbild()), JSON.parse(vorher)); // Reihenfolge der Felder ist egal
  await leiste('Fotos');

  await neu.getByRole('link', { name: 'Was kann mein Handy?' }).click();
  await neu.getByText(/^✓ ja, (MP4|WebM)$/).waitFor({ timeout: 20000 });
  await foto('95-pruefung');
  await leiste('Start');
  await neu.locator('.ring').waitFor();

  // Nichts ragt seitlich heraus, auch auf dem kleinsten iPhone
  await neu.setViewportSize({ width: 320, height: 568 });
  await breiteOk();
  await breiteOk();
  await foto('92-start-klein');
  for (const bereich of ['Plan', 'Training']) {
    await leiste(bereich);
    await kopf(bereich);
    await breiteOk();
  }
  await n('Training starten').click();
  await neu.locator('.gross').first().waitFor();
  await breiteOk();
  const rechts = (e) => neu.locator(e).first().evaluate((x) => x.getBoundingClientRect().right);
  assert.ok(await rechts('.gross') >= await rechts('.gross button:last-child'), 'Plus-Knopf ragt heraus');
  await foto('99-klein');

  assert.deepEqual(fehler, []);
  console.log('Browser-Test bestanden');
} finally {
  await browser.close();
  server.kill();
}
