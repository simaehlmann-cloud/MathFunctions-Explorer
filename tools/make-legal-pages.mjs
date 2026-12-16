/* ==========================================================================
   tools/make-legal-pages.mjs  ·  Rechtstexte fuers Web
   --------------------------------------------------------------------------
   Aufruf:  node tools/make-legal-pages.mjs      (npm run legal)

   Die Dateien im Wurzelverzeichnis (datenschutz.html, impressum.html,
   ueber.html, recht.css) sind die einzige Quelle; sie liegen auch in der App.
   Das Ergebnis landet in docs/rechtliches/mathfunctions/ und wird von Hand
   in das oeffentliche Repo simaehlmann-cloud.github.io kopiert (gleicher
   Pfad: rechtliches/mathfunctions/). Dieses Repo ist privat; GitHub Pages
   laeuft hier nicht mehr (kostenloses Konto: Pages nur aus oeffentlichen Repos).

   Adressen in App Store Connect (normale App UND Schulversion):
     Datenschutz: https://simaehlmann-cloud.github.io/rechtliches/mathfunctions/datenschutz.html
     Support:     https://simaehlmann-cloud.github.io/rechtliches/mathfunctions/

   Im Web gibt es keine App. "Zur App" zeigt dort deshalb auf die Uebersicht
   im selben Ordner. Kein Verweis in einen bestimmten Store: Diese Seite ist
   die Datenschutz-Adresse im App Store, und Apples Richtlinie 2.3.10
   untersagt Verweise auf andere Plattformen in den Metadaten.

   tools/check.mjs fuehrt dieselbe Umformung im Speicher aus und vergleicht.
   Wer einen Rechtstext aendert und dieses Skript vergisst, faellt durch.
   ========================================================================== */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const WEB_DIR = path.join('docs', 'rechtliches', 'mathfunctions');
export const WEB_BASE = 'https://simaehlmann-cloud.github.io/rechtliches/mathfunctions/';
export const PAGES = ['datenschutz.html', 'impressum.html', 'ueber.html'];

export function forWeb(html) {
  const out = html.replace(/<a href="\.\/">Zur App<\/a>/g, '<a href="./">Zur Übersicht</a>');
  if (/Zur App</.test(out)) throw new Error('"Zur App" steht noch in einer Web-Seite');
  return out;
}

export const INDEX = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>MathFunctions Explorer – Rechtliches</title>
<meta name="robots" content="index, follow" />
<meta name="description" content="Datenschutzerklärung, Impressum und Informationen zur App MathFunctions Explorer (auch Schulversion)." />
<link rel="stylesheet" href="./recht.css" />
</head>
<body>
<nav class="nav">
  <strong>MathFunctions Explorer</strong> ·
  <a href="./ueber.html">Über die App</a> ·
  <a href="./impressum.html">Impressum</a> ·
  <a href="./datenschutz.html">Datenschutz</a>
</nav>

<h1>MathFunctions Explorer</h1>
<p class="sub">Rechtliche Angaben und Informationen zur App von Wisdompeak Apps – Simon Mählmann.
Gilt auch für die Schulversion „MathFunctions Explorer Schule“.</p>

<h2>Deutsch</h2>
<ul>
  <li><a href="./ueber.html">Über die App</a></li>
  <li><a href="./datenschutz.html">Datenschutzerklärung</a></li>
  <li><a href="./impressum.html">Impressum</a></li>
</ul>

<h2 lang="en">English</h2>
<ul lang="en">
  <li><a href="./ueber.html#en">About the app</a> (second half of the page)</li>
  <li><a href="./datenschutz.html#en">Privacy policy</a> (second half of the page)</li>
  <li><a href="./impressum.html#en">Legal notice</a> (second half of the page)</li>
</ul>

<h2>Kontakt / Contact</h2>
<p>
  Fragen, Fehler und Wünsche aus dem Unterricht / questions, bugs and requests:
  <a href="mailto:smaehlmann.appdev@gmail.com">smaehlmann.appdev@gmail.com</a>
</p>
</body>
</html>
`;

/** Alle Web-Dateien als { Dateiname: Inhalt } - ohne zu schreiben. */
export function buildLegal(root) {
  const out = { 'index.html': INDEX, 'recht.css': readFileSync(path.join(root, 'recht.css'), 'utf8') };
  for (const f of PAGES) out[f] = forWeb(readFileSync(path.join(root, f), 'utf8'));
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dir = path.join(root, WEB_DIR);
  mkdirSync(dir, { recursive: true });
  for (const [f, text] of Object.entries(buildLegal(root))) writeFileSync(path.join(dir, f), text);
  console.log(`Rechtstexte nach ${WEB_DIR}/ geschrieben. Jetzt in simaehlmann-cloud.github.io/rechtliches/mathfunctions/ kopieren.`);
}
