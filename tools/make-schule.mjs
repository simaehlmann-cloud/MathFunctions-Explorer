/* ==========================================================================
   tools/make-schule.mjs  ·  Schulversion erzeugen
   --------------------------------------------------------------------------
   Aufruf:  node tools/make-schule.mjs [ORDNER]      (Standard: Repo-Wurzel)

   Wird NUR im iOS-Workflow aufgerufen (Eingabe edition = schule), auf der
   frischen Arbeitskopie des Laeufers - und von tools/schule-test.mjs auf
   einer Kopie in einem Temp-Ordner. Im Repo steht immer die normale App.

   Die Schulversion ist eine eigene App (de.wisdompeak.mathfunctions.schule)
   mit festem Kaufpreis im App Store und vollem Umfang, ohne In-App-Kauf.
   Grund (wie bei Zirkelwerk): Apple School Manager kann keine In-App-Kaeufe
   - Schulen koennten Pro auf verwalteten iPads nicht freischalten.

   Jede Ersetzung muss genau einmal greifen. Aendert sich eine der Zeilen in
   js/licence.js oder config.xml, bricht das Skript ab, statt still eine halbe
   Schulversion zu bauen (z. B. mit Kaufknopf, aber ohne Kauf-Plugin).
   ========================================================================== */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STANDARD_ID = 'de.wisdompeak.mathfunctions';
export const SCHUL_ID = 'de.wisdompeak.mathfunctions.schule';
export const PLUGIN_LINE = '<plugin name="cordova-plugin-mfe-store" spec="../plugins-src/cordova-plugin-mfe-store" />';

function ersetzen(root, datei, schritte) {
  const file = path.join(root, datei);
  let text = readFileSync(file, 'utf8');
  for (const [alt, neu, was] of schritte) {
    const n = text.split(alt).length - 1;
    if (n !== 1) {
      throw new Error(`${datei}: „${was}“ ${n}-mal gefunden, erwartet genau 1-mal. Gesucht: ${alt}`);
    }
    text = text.replace(alt, () => neu);
    console.log(`${datei}: ${was}`);
  }
  writeFileSync(file, text);
}

/** Baut die Arbeitskopie unter root zur Schulversion um und prueft das Ergebnis. */
export function makeSchule(root) {
  ersetzen(root, 'js/licence.js', [
    ["const EDITION = 'standard';", "const EDITION = 'schule';", 'Ausgabe = Schulversion']
  ]);
  ersetzen(root, 'config.xml', [
    [`<widget id="${STANDARD_ID}"`, `<widget id="${SCHUL_ID}"`, 'Bundle-ID'],
    // Ohne Plugin kein StoreKit im Projekt: Eine App ohne In-App-Kaeufe, die
    // StoreKit einbindet, faellt in der Pruefung auf.
    [PLUGIN_LINE, '', 'Kauf-Plugin entfernt']
  ]);

  // Gegenprobe auf dem Ergebnis
  const lic = readFileSync(path.join(root, 'js/licence.js'), 'utf8');
  const cfg = readFileSync(path.join(root, 'config.xml'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const fehler = [];
  if (!lic.includes("const EDITION = 'schule';")) fehler.push('EDITION ist nicht schule');
  if (/cordova-plugin-mfe-store/.test(cfg)) fehler.push('Kauf-Plugin steht noch in config.xml');
  if (!cfg.includes(`<widget id="${SCHUL_ID}"`)) fehler.push('Bundle-ID in config.xml nicht gesetzt');
  if (fehler.length) throw new Error(fehler.join('; '));
  console.log(`Schulversion vorbereitet: ${SCHUL_ID}, alle Funktionen frei, ohne In-App-Kauf.`);
}

// Direkt aufgerufen (nicht importiert)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  try { makeSchule(root); }
  catch (e) { console.error('::error::' + e.message); process.exit(1); }
}
