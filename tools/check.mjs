/* ==========================================================================
   tools/check.mjs  ·  Selbsttest ohne Browser
   --------------------------------------------------------------------------
   Prueft die drei Fehlerarten, die sich in dieser App am haeufigsten
   einschleichen und im Browser erst beim Klicken auffallen:

     1. Ein Skript sucht eine Element-ID, die es im HTML nicht (mehr) gibt.
     2. Ein Uebersetzungsschluessel fehlt in einer der beiden Sprachen.
     3. Eine Datei steht im Service Worker oder im Build-Skript, existiert
        aber nicht - dann scheitert die gesamte Offline-Installation.

   Aufruf:  npm run check
   ========================================================================== */
import { readFile, access, readdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFile(path.join(ROOT, f), 'utf8');
const exists = (f) => access(path.join(ROOT, f), constants.R_OK).then(() => true, () => false);

const problems = [];
const note = (msg) => problems.push(msg);

const SCRIPTS = ['js/licence.js', 'js/billing.js', 'js/i18n.js', 'js/functions.js',
                 'js/graph.js', 'js/diagnose.js', 'js/nav.js', 'js/ui.js', 'js/qr.js', 'js/quiz.js',
                 'js/paths.js', 'js/paths-linear.js', 'js/paths-quadratic.js',
                 'js/paths-exponential.js', 'js/paths-trig.js', 'js/app.js'];

const html = await read('index.html');
const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));

/* --- 1 · Element-IDs ---------------------------------------------------- */
let js = '';
for (const f of SCRIPTS) js += await read(f) + '\n';

// Nur woertliche Selektoren; alles Zusammengesetzte wird zur Laufzeit gebaut.
const wanted = new Set([...js.matchAll(/\$\('#([A-Za-z][\w-]*)'/g)].map(m => m[1]));
// IDs, die die Skripte selbst erzeugen (Regler, Editorfelder, Abspieler).
const generated = /^(ed-|pl-|pr-|slider-|val-|editor-|play-answer|play-canvas|lp-now-)/;
for (const id of [...wanted].sort()) {
  if (htmlIds.has(id) || generated.test(id)) continue;
  note(`ID "#${id}" wird im JavaScript gesucht, steht aber nicht in index.html`);
}

/* --- 2 · Uebersetzungen -------------------------------------------------- */
const i18n = await read('js/i18n.js');
function dictKeys(name, next) {
  const start = i18n.indexOf(`const ${name} = {`);
  const end = next ? i18n.indexOf(`const ${next} = {`) : i18n.indexOf('const dicts');
  const body = i18n.slice(start, end === -1 ? undefined : end);
  return new Set([...body.matchAll(/^\s{2}'([^']+)':/gm)].map(m => m[1]));
}
const de = dictKeys('de', 'en');
const en = dictKeys('en', null);
for (const k of [...de].filter(k => !en.has(k)).sort()) note(`Schluessel "${k}" fehlt auf Englisch`);
for (const k of [...en].filter(k => !de.has(k)).sort()) note(`Schluessel "${k}" fehlt auf Deutsch`);

// data-i18n-Attribute im HTML
for (const attr of ['data-i18n', 'data-i18n-title', 'data-i18n-aria']) {
  for (const m of html.matchAll(new RegExp(`${attr}="([^"]+)"`, 'g'))) {
    if (!de.has(m[1])) note(`HTML nutzt "${m[1]}" (${attr}), das Woerterbuch kennt den Schluessel nicht`);
  }
}

// Schluessel, die im JavaScript woertlich verlangt werden
// Nur vollstaendige Schluessel; t('type.' + x) wird zur Laufzeit gebaut.
for (const m of js.matchAll(/\bt\('([A-Za-z][\w.]*)'\s*[,)]/g)) {
  if (!de.has(m[1])) note(`JavaScript verlangt den Schluessel "${m[1]}", der nicht im Woerterbuch steht`);
}

// Parameterbeschreibungen aus dem Funktionskatalog
const fn = await read('js/functions.js');
for (const m of fn.matchAll(/desc: '([^']+)'/g)) {
  if (!de.has(m[1])) note(`Beschreibung "${m[1]}" fehlt im Woerterbuch`);
  if (!de.has(m[1] + '.ex')) note(`Beispiel "${m[1]}.ex" fehlt im Woerterbuch`);
}

/* --- 3 · Dateilisten ----------------------------------------------------- */
const sw = await read('sw.js');
for (const m of sw.matchAll(/'\.\/([^']+)'/g)) {
  if (!(await exists(m[1]))) note(`sw.js listet "${m[1]}", die Datei fehlt`);
}
const build = await read('tools/build-www.mjs');
const listBlock = build.slice(build.indexOf('const FILES'), build.indexOf('const exists'));
for (const m of listBlock.matchAll(/'([\w./-]+\.(?:html|css|js|png))'/g)) {
  if (!(await exists(m[1]))) note(`build-www.mjs listet "${m[1]}", die Datei fehlt`);
}
// Jedes im HTML eingebundene Skript muss auch ausgeliefert werden.
for (const m of html.matchAll(/<script src="([^"]+)"/g)) {
  if (!listBlock.includes(`'${m[1]}'`)) note(`index.html laedt "${m[1]}", build-www.mjs kopiert die Datei nicht`);
  if (!sw.includes(`'./${m[1]}'`)) note(`index.html laedt "${m[1]}", sw.js haelt die Datei nicht vor`);
}

/* --- 4 · CSS-Variablen ----------------------------------------------------
   Wird dieselbe Variable in einem Block zweimal gesetzt, gewinnt lautlos die
   letzte. Genau so blieb der Farbkonflikt im Dunkelmodus unbemerkt bestehen,
   obwohl die neuen Werte im selben Block darueberstanden. */
const css = await read('style.css');
/* Kommentare vorher entfernen. Sonst zieht der Selektor-Ausdruck den davor
   stehenden Kommentarblock mit in den Selektor, und ":root" wird nicht mehr
   als solcher erkannt - genau daran ist die Farbpruefung stillschweigend
   an der halben Palette vorbeigelaufen. */
const cssClean = css.replace(/\/\*[\s\S]*?\*\//g, '');
for (const m of cssClean.matchAll(/(:root[^{]*)\{([^}]*)\}/g)) {
  const sel = m[1].trim();
  const names = [...m[2].matchAll(/(--[\w-]+)\s*:/g)].map(x => x[1]);
  const seen = new Set(), dupes = new Set();
  for (const n of names) (seen.has(n) ? dupes : seen).add(n);
  for (const d of dupes) note(`CSS: "${d}" wird in ${sel} mehrfach gesetzt - die spaetere Zeile gewinnt`);
}

// Jede im JavaScript geholte Farbe muss im Stylesheet auch existieren.
for (const m of js.matchAll(/C\('(--[\w-]+)'\)/g)) {
  if (!css.includes(m[1] + ':')) note(`CSS: Farbe "${m[1]}" wird im JavaScript geholt, ist aber nirgends definiert`);
}
for (const m of js.matchAll(/'(--(?:graph2?|p[1-4]|deriv|tangent|trace|accent|muted|axis|grid|surface))'/g)) {
  if (!css.includes(m[1] + ':')) note(`CSS: Farbe "${m[1]}" fehlt im Stylesheet`);
}

/* --- 5 · Farbabstaende ----------------------------------------------------
   Alle Linien liegen im selben Koordinatensystem uebereinander. Zwei zu
   aehnliche Farben sind auf einem Beamer nicht mehr auseinanderzuhalten.
   Geprueft wird der Abstand nach CIE76; unter 25 gilt als verwechselbar. */
const LINE_COLORS = ['--graph', '--graph2', '--p1', '--p2', '--p3', '--p4', '--deriv', '--tangent'];
const MIN_DELTA_E = 25;

const rgbOf = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
function labOf(hex) {
  const [r, g, b] = rgbOf(hex).map(c => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92));
  const X = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const Y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const Z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [fx, fy, fz] = [f(X), f(Y), f(Z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
const deltaE = (a, b) => Math.hypot(...labOf(a).map((v, i) => v - labOf(b)[i]));

/* Bloecke einsammeln. Wichtig: Selektoren koennen zusammengesetzt sein -
   ":root, :root[data-theme=\"light\"]". Eine frueherer Fassung suchte nach dem
   genauen Selektor und uebersah diesen Block komplett; die Farbpruefung lief
   damit auf einer halben Palette. */
function cssBlocks() {
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(cssClean))) {
    const sels = m[1].split(',').map(x => x.trim()).filter(Boolean);
    const vars = Object.fromEntries(
      [...m[2].matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})/g)].map(x => [x[1], x[2]]));
    if (Object.keys(vars).length) out.push({ sels, vars });
  }
  return out;
}
const BLOCKS = cssBlocks();

/** Palette fuer eine Kombination aus Farbschema und Darstellung. */
function paletteFor({ theme = 'light', display = 'normal' } = {}) {
  const wanted = new Set([':root', `:root[data-theme="${theme}"]`]);
  if (display === 'beamer') {
    wanted.add(':root[data-display="beamer"]');
    wanted.add(`:root[data-display="beamer"][data-theme="${theme}"]`);
  }
  const pal = {};
  for (const b of BLOCKS) {
    if (b.sels.some(sel => wanted.has(sel))) Object.assign(pal, b.vars);
  }
  return pal;
}
const lightPal = paletteFor({ theme: 'light' });
const darkPal = paletteFor({ theme: 'dark' });
const beamerLight = paletteFor({ theme: 'light', display: 'beamer' });
const beamerDark = paletteFor({ theme: 'dark', display: 'beamer' });

for (const [themeName, pal] of [['hell', lightPal], ['dunkel', darkPal],
                                ['Beamer hell', beamerLight], ['Beamer dunkel', beamerDark]]) {
  for (const c of LINE_COLORS) {
    if (!pal[c]) { note(`CSS: "${c}" fehlt im Modus ${themeName}`); continue; }
  }
  for (let i = 0; i < LINE_COLORS.length; i++) {
    for (let j = i + 1; j < LINE_COLORS.length; j++) {
      const [a, b] = [LINE_COLORS[i], LINE_COLORS[j]];
      if (!pal[a] || !pal[b]) continue;
      const d = deltaE(pal[a], pal[b]);
      if (d < MIN_DELTA_E) {
        note(`Farben: ${a} und ${b} sind im Modus ${themeName} zu aehnlich (dE ${d.toFixed(1)} < ${MIN_DELTA_E})`);
      }
    }
  }
}

/* Kontrast gegen den Zeichenuntergrund. Eine Linie mit weniger als 3:1 ist
   auf einer Projektionsflaeche nicht mehr sicher zu sehen. */
const MIN_CONTRAST = 3.0;
function relLum(hex) {
  const [r, g, b] = rgbOf(hex).map(c => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [relLum(a), relLum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
for (const [themeName, pal] of [['hell', lightPal], ['dunkel', darkPal],
                                ['Beamer hell', beamerLight], ['Beamer dunkel', beamerDark]]) {
  const bg = pal['--surface'];
  if (!bg) { note(`CSS: "--surface" fehlt im Modus ${themeName}`); continue; }
  for (const c of LINE_COLORS) {
    if (!pal[c]) continue;
    const k = contrast(pal[c], bg);
    if (k < MIN_CONTRAST) {
      note(`Farben: ${c} hat im Modus ${themeName} nur ${k.toFixed(1)}:1 Kontrast zum Untergrund`);
    }
  }
}

/* --- 6 · Workflows -------------------------------------------------------
   Zwei Fehler, die den Android-Build zuverlaessig zum Absturz bringen und
   beide schon einmal passiert sind:

   a) `cache: gradle` bei actions/setup-java. Die Action bildet den
      Cache-Schluessel aus vorhandenen Gradle-Dateien und BRICHT AB, wenn sie
      keine findet. Der Ordner android/ ist bei uns aber erzeugt, nicht
      eingecheckt - zum Zeitpunkt von setup-java gibt es ihn noch nicht.
   b) Actions, die noch auf Node 20 laufen. Node 20 wurde im Juni 2026
      abgeloest und faellt im Herbst 2026 weg. */
const MIN_MAJOR = {
  'actions/checkout': 5, 'actions/setup-node': 5, 'actions/setup-java': 5,
  'actions/cache': 5, 'actions/upload-artifact': 6, 'actions/download-artifact': 7
};

for (const wf of ['.github/workflows/android.yml', '.github/workflows/ios.yml', '.github/workflows/pages.yml']) {
  if (!(await exists(wf))) continue;
  const lines = (await read(wf)).split('\n');
  let currentUses = null, currentIndent = 0;
  for (const line of lines) {
    const uses = line.match(/^(\s*)-?\s*uses:\s*([\w./-]+)@v(\d+)/);
    if (uses) {
      currentUses = uses[2];
      currentIndent = uses[1].length;
      const min = MIN_MAJOR[uses[2]];
      if (min && Number(uses[3]) < min) {
        note(`${wf}: ${uses[2]}@v${uses[3]} laeuft noch auf Node 20 - mindestens v${min} verwenden`);
      }
      continue;
    }
    // Ein Schritt endet, sobald die Einrueckung wieder abnimmt.
    if (line.trim() && line.search(/\S/) <= currentIndent) { currentUses = null; continue; }
    if (currentUses?.startsWith('actions/setup-') && /^\s*cache:\s*\S/.test(line)) {
      note(`${wf}: ${currentUses} mit "${line.trim()}" - bricht ab, wenn die Dateien erst im Lauf entstehen`);
    }
  }
}

/* --- 7 · Sperrdatei -------------------------------------------------------
   Ohne package-lock.json loest npm auf dem Server andere Fassungen auf als
   auf dem eigenen Rechner. Genau daran ist der Selbsttest einmal gescheitert:
   lokal jsdom 30 (mit TextEncoder im Fenster), auf dem Server jsdom 25 (ohne).
   Der Testrahmen ist inzwischen gegen beides gewappnet - die Sperrdatei sorgt
   trotzdem dafuer, dass beide Seiten dasselbe installieren. */
if (!(await exists('package-lock.json'))) {
  note('package-lock.json fehlt - der Server installiert dann andere Fassungen als du testest');
} else {
  const lock = JSON.parse(await read('package-lock.json'));
  const pkg = JSON.parse(await read('package.json'));
  for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
    if (!lock.packages?.[`node_modules/${dep}`]) {
      note(`package-lock.json kennt "${dep}" nicht - Sperrdatei mit "npm install" erneuern`);
    }
  }
}

/* --- 8 · Umlaute ---------------------------------------------------------
   Die deutschen Texte sind einmal mit umschriebenen Umlauten in die Datei
   geraten - auf dem Telefon stand dann "Ueber", "fuer" und "Spaeter". In
   Kommentaren und Bezeichnern ist die Umschreibung in Ordnung, in
   Anzeigetexten nicht. Woerter, die im Deutschen wirklich so geschrieben
   werden, stehen in der Ausnahmeliste. */
const UMLAUT_OK = new Set([
  'Aktuelle', 'aktueller', 'Achsenausschnitt', 'anfassen', 'Anfassen', 'angepasst',
  'Aussage', 'Ausschnitt', 'bauen', 'dass', 'Fassung', 'Frequenz', 'Funktionsklasse',
  'grauen', 'Impressum', 'Klasse', 'Klassenarbeiten', 'Koeffizient', 'muss',
  'Nachbauen', 'neue', 'Neue', 'Neues', 'Passend', 'passt', 'smaehlmann',
  'zuerst'
]);

{
  const dictStart = i18n.indexOf('const de = {');
  const dictEnd = i18n.indexOf('const en = {');
  const german = i18n.slice(dictStart, dictEnd);
  const seen = new Set();
  for (const line of german.matchAll(/^\s*'[\w.]+':\s*'((?:[^'\\]|\\.)*)'/gm)) {
    for (const word of line[1].match(/[A-Za-zÄÖÜäöüß]+/g) ?? []) {
      if (!/ae|oe|ue/i.test(word) || UMLAUT_OK.has(word) || seen.has(word)) continue;
      seen.add(word);
      note(`Deutscher Text: "${word}" sieht nach umschriebenem Umlaut aus - bitte ä, ö, ü schreiben`);
    }
  }
}

/* --- 9 · Fassungsnummern -------------------------------------------------
   package.json, sw.js und js/app.js muessen dieselbe Nummer tragen. Laufen
   sie auseinander, zeigt die App eine andere Fassung an, als installiert
   ist - und die Fehlersuche beginnt mit einer falschen Annahme. */
{
  const pkgVersion = JSON.parse(await read('package.json')).version;
  const appVersion = (await read('js/app.js')).match(/const APP_VERSION = '([^']*)'/)?.[1];
  /* Der Cache-Name traegt hinter der Version eine Baukennung, die
     build-www.mjs einsetzt (__BUILD__ im Quelltext). Geprueft wird deshalb
     nur der Versionsteil davor. */
  const swRaw = await read('sw.js');
  const swVersion = swRaw.match(/const CACHE = 'mfe-v([\d.]+)/)?.[1];
  if (!swRaw.includes('__BUILD__')) {
    note('sw.js: die Baukennung __BUILD__ fehlt im Cache-Namen - dann bekaemen '
       + 'Nutzerinnen mit installierter PWA bei gleicher Version die alten Dateien');
  }
  if (appVersion !== pkgVersion) {
    note(`APP_VERSION in js/app.js ist "${appVersion}", package.json sagt "${pkgVersion}"`);
  }
  if (swVersion !== pkgVersion) {
    note(`Cache-Name in sw.js ist "mfe-v${swVersion}", package.json sagt "${pkgVersion}"`);
  }
  // config.xml: Version und Build-Nummern (Haupt*10000 + Neben*100 + Patch)
  if (await exists('config.xml')) {
    const cx = await read('config.xml');
    const cxVer = cx.match(/<widget[^>]*\sversion="([^"]+)"/)?.[1];
    if (cxVer !== pkgVersion) note(`config.xml: version ist "${cxVer}", package.json sagt "${pkgVersion}"`);
    const [ma, mi, pa] = pkgVersion.split('.').map(Number);
    const code = String(ma * 10000 + mi * 100 + pa);
    for (const attr of ['android-versionCode', 'ios-CFBundleVersion']) {
      const v = cx.match(new RegExp(`${attr}="([^"]+)"`))?.[1];
      if (v !== code) note(`config.xml: ${attr} ist "${v}", erwartet ${code} fuer ${pkgVersion}`);
    }
  } else {
    note('config.xml fehlt - ohne sie baut keiner der App-Workflows');
  }
}

/* --- 10 · Feste Breiten --------------------------------------------------
   Die Kopfzeile war einmal breiter als ein Telefon: die ganze Seite liess
   sich seitlich verschieben, links fehlten Zeichen. Eine echte Pruefung
   braeuchte ein Browser-Layout, das hier nicht zur Verfuegung steht. Was
   sich statisch sagen laesst: eine feste Breite oberhalb der schmalsten
   ueblichen Geraetebreite ist fast immer ein Fehler.

   360 CSS-Pixel ist die Breite gaengiger Android-Telefone; alles darueber
   in width/min-width ausserhalb einer Medienabfrage wird gemeldet. */
const NARROWEST_DEVICE = 360;
{
  let inMedia = 0;
  for (const raw of css.split('\n')) {
    const line = raw.replace(/\/\*.*?\*\//g, '');
    if (/@media/.test(line)) inMedia++;
    if (inMedia && /^\s*\}/.test(line) && !/\{/.test(line)) inMedia = Math.max(0, inMedia - 1);
    if (inMedia) continue;
    const m = line.match(/(?:^|[;{\s])(min-width|width)\s*:\s*(\d+)px/);
    if (!m) continue;
    const px = Number(m[2]);
    // In minmax()/clamp() steht die Zahl als Untergrenze - dort ist sie
    // beabsichtigt und harmlos, weil der Browser weiter verkleinert.
    if (/minmax\(|clamp\(|min\(/.test(line)) continue;
    if (px > NARROWEST_DEVICE) {
      note(`CSS: feste ${m[1]} von ${px}px ausserhalb einer Medienabfrage - passt nicht auf ein ${NARROWEST_DEVICE}px breites Telefon: ${line.trim().slice(0, 70)}`);
    }
  }
}

/* --- 11 · [hidden] --------------------------------------------------------
   Die Browser-Regel [hidden] { display: none } steht im UA-Stylesheet und
   verliert gegen JEDE Autoren-Regel mit display - unabhaengig von der
   Spezifitaet. Ohne eine eigene Regel bleiben Elemente sichtbar, obwohl das
   Attribut gesetzt ist. Genau so stand die Leiste "Eine neue Fassung steht
   bereit" dauerhaft im Bild. */
if (!/\[hidden\]\s*\{[^}]*display\s*:\s*none\s*!important/.test(cssClean)) {
  note('style.css: die Regel [hidden] { display: none !important; } fehlt - '
     + 'verborgene Elemente bleiben sichtbar, sobald irgendeine Regel display setzt');
}

/* --- 12 · Namensraum ------------------------------------------------------
   Jeder Zugriff MFE.modul.name muss auch wirklich exportiert sein. Genau
   das ging einmal schief: eine Ersetzung im Aufbau von functions.js griff
   still daneben, MFE.math.tolerance existierte nie - und jede Antwortpruefung
   im Quiz waere mit einem TypeError abgebrochen. Aufgefallen ist es erst
   Wochen spaeter durch einen neuen Test. */
{
  const MODULE_FILES = {
    math: 'js/functions.js', graph: 'js/graph.js', ui: 'js/ui.js',
    quiz: 'js/quiz.js', nav: 'js/nav.js', licence: 'js/licence.js',
    billing: 'js/billing.js', diagnose: 'js/diagnose.js', i18n: 'js/i18n.js',
    paths: 'js/paths.js'
  };

  /** Namen aus dem abschliessenden `return { ... }` eines Moduls lesen.
   *  Die Klammern muessen gezaehlt werden: nav.js enthaelt
   *  `get current() { return { ...current }; }` - ein nicht-gieriger
   *  Ausdruck bricht am inneren `}` ab und uebersieht den Rest. */
  async function exportsOf(file) {
    const src = await read(file);
    /* Nicht das LETZTE `return {` nehmen: in nav.js steht das innerhalb von
       `get current() { return { ...current }; }`. Gesucht ist das Objekt,
       auf das unmittelbar der Abschluss `})();` des Moduls folgt. */
    const balancedEnd = (from) => {
      let depth = 0;
      for (let i = from; i < src.length; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}') { depth--; if (depth === 0) return i; }
      }
      return -1;
    };
    let body = null;
    for (const hit of [...src.matchAll(/return\s*\{/g)]) {
      const open = src.indexOf('{', hit.index);
      const end = balancedEnd(open);
      if (end < 0) continue;
      if (/^\s*;?\s*\}\)\(\);/.test(src.slice(end + 1))) body = src.slice(open + 1, end);
    }
    if (body === null) return null;
    const m = [null, body];
    const names = new Set();
    for (const part of m[1].split(',')) {
      const n = part.trim().replace(/\/\*[\s\S]*?\*\//g, '').trim();
      const key = n.match(/^(?:\.\.\.)?([A-Za-z_$][\w$]*)\s*(?::|\(|$)/);
      if (key) names.add(key[1]);
    }
    // get-Zugriffe wie `get depth() { ... }`
    for (const g of m[1].matchAll(/\bget\s+([A-Za-z_$][\w$]*)\s*\(/g)) names.add(g[1]);
    return names;
  }

  const cache = {};
  for (const [mod, file] of Object.entries(MODULE_FILES)) {
    if (await exists(file)) cache[mod] = await exportsOf(file);
  }

  for (const m of js.matchAll(/\bMFE\.(\w+)\.(\w+)\b/g)) {
    const [, mod, name] = m;
    const names = cache[mod];
    if (!names || !names.size) continue;      // Modul nicht lesbar: nicht raten
    if (mod === 'i18n' && ['lang', 't', 'has'].includes(name)) continue;
    if (mod === 'colors') continue;
    if (!names.has(name)) {
      const msg = `MFE.${mod}.${name} wird verwendet, aber von ${MODULE_FILES[mod]} nicht exportiert`;
      if (!problems.includes(msg)) note(msg);      // jede Stelle nur einmal melden
    }
  }
}

/* --- 13 · Fehlvorstellungen ----------------------------------------------
   Jede Kennung aus js/diagnose.js braucht ihre Erklaerung. Fehlt sie, zeigt
   die App bei einer falschen Antwort nur "falsch" - und genau die Erklaerung
   ist der Grund, warum es diesen Modus gibt. */
if (await exists('js/diagnose.js')) {
  const diag = await read('js/diagnose.js');

  // Kennungen der Fallen (id:) und der Fehlvorstellungen (mis:)
  const traps = [...diag.matchAll(/^\s*id:\s*'([\w.]+)'/gm)].map(m => m[1]);
  const misses = [...diag.matchAll(/mis:\s*'([\w.]+)'/g)].map(m => m[1]);
  const prompts = [...diag.matchAll(/promptKey:\s*(?:'([\w.]+)'|form === 'root' \? '([\w.]+)' : '([\w.]+)')/g)]
    .flatMap(m => [m[1], m[2], m[3]]).filter(Boolean);
  const rawAnswers = [...diag.matchAll(/label:\s*'(mis\.answer\.[\w.]+)'/g)].map(m => m[1]);
  // Auch die bedingten Antworten: v.c > 0 ? 'a' : 'b'
  const condAnswers = [...diag.matchAll(/'(mis\.answer\.[\w.]+)'/g)].map(m => m[1]);

  for (const id of new Set(traps)) {
    if (!de.has('note.' + id)) note(`Falle "${id}": der Merksatz note.${id} fehlt`);
  }
  for (const id of new Set(misses)) {
    if (!de.has('why.' + id)) note(`Fehlvorstellung "${id}": die Erklaerung why.${id} fehlt`);
  }
  for (const key of new Set([...prompts, ...rawAnswers, ...condAnswers])) {
    if (!de.has(key)) note(`Fallen-Modus: der Schluessel "${key}" fehlt im Woerterbuch`);
  }

  // Und die Befunde der Fehleranalyse
  for (const m of diag.matchAll(/kind:\s*'(\w+)'/g)) {
    if (!de.has('find.' + m[1])) note(`Fehleranalyse: der Text find.${m[1]} fehlt`);
  }
  for (const m of diag.matchAll(/kind:\s*(?:isShift \?\s*)?'(\w+)'\s*:\s*'(\w+)'/g)) {
    for (const k of [m[1], m[2]]) if (!de.has('find.' + k)) note(`Fehleranalyse: der Text find.${k} fehlt`);
  }
}

/* --- Liegt Code im Projekt, der nirgends geladen wird? --------------------
   Der Anlass: js/diagnose.js war in index.html nicht eingebunden. Die Datei
   lag vollstaendig im Repo, war aber in keiner Ausgabe der App enthalten.

   Die Pruefung weiter oben vergleicht index.html mit sw.js und dem Build -
   sie greift aber nur fuer Dateien, die index.html ueberhaupt laedt. Genau
   deshalb hat sie geschwiegen. Hier die andere Richtung: jede Datei in js/
   muss auch geladen werden. Fehlender Code faellt nur auf, wenn jemand nach
   ihm sucht.                                                               */
const loadedScripts = [...html.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
for (const f of (await readdir(path.join(ROOT, 'js'))).filter(f => f.endsWith('.js')).map(f => 'js/' + f)) {
  if (!loadedScripts.includes(f)) {
    note(`index.html: ${f} liegt im Projekt, wird aber von keinem <script> geladen`);
  }
}

/* --- Ladereihenfolge -----------------------------------------------------
   Die Dateien nehmen den Namensraum schon im Kopf auseinander
   (const { FUNCTIONS } = MFE.math). Wer zu frueh geladen wird, bekommt
   undefined - und der Fehler zeigt sich erst irgendwo weit spaeter.        */
const scriptOrder = (f) => loadedScripts.indexOf(f);
for (const [file, needs] of [['js/graph.js', 'js/functions.js'],
                             ['js/diagnose.js', 'js/functions.js'],
                             ['js/quiz.js', 'js/diagnose.js'],
                             ['js/paths.js', 'js/quiz.js'],
                             ['js/paths-linear.js', 'js/paths.js'],
                             ['js/paths-quadratic.js', 'js/paths.js'],
                             ['js/paths-exponential.js', 'js/paths.js'],
                             ['js/paths-trig.js', 'js/paths.js'],
                             ['js/app.js', 'js/quiz.js'],
                             ['js/app.js', 'js/paths-quadratic.js'],
                             ['js/app.js', 'js/paths-trig.js']]) {
  if (scriptOrder(file) >= 0 && scriptOrder(needs) >= 0 && scriptOrder(file) < scriptOrder(needs)) {
    note(`index.html: ${file} wird vor ${needs} geladen, braucht es aber beim Auswerten`);
  }
}

/* --- 14 · App-Huelle (Cordova) und In-App-Kauf ---------------------------
   Jede dieser Stellen ist ein Rueckweisungsgrund in App Store Connect oder
   ein stiller Ausfall auf dem Geraet - und keiner davon faellt im Browser auf. */
{
  const cx = (await exists('config.xml')) ? await read('config.xml') : '';
  const lic = await read('js/licence.js');
  const bil = await read('js/billing.js');
  const productId = lic.match(/const PRODUCT_ID = '([^']+)'/)?.[1];
  const appId = cx.match(/<widget[^>]*\sid="([^"]+)"/)?.[1];
  /* Ausgabe: Im Repo steht immer 'standard'. Die Schulversion entsteht nur
     im iOS-Workflow bzw. in tools/schule-test.mjs (MFE_EDITION=schule). */
  const edition = lic.match(/const EDITION = '([^']+)'/)?.[1];
  const schoolRun = process.env.MFE_EDITION === 'schule';
  const { STANDARD_ID, SCHUL_ID, PLUGIN_LINE } = await import('./make-schule.mjs');
  if (!edition) note('js/licence.js: const EDITION fehlt - tools/make-schule.mjs findet nichts zum Umstellen');
  else if (edition !== (schoolRun ? 'schule' : 'standard')) {
    note(`js/licence.js: EDITION ist "${edition}", erwartet "${schoolRun ? 'schule' : 'standard'}" - im Repo steht immer die normale App`);
  }
  if (schoolRun) {
    if (appId !== SCHUL_ID) note(`Schulversion: Bundle-ID ist "${appId}", erwartet "${SCHUL_ID}"`);
  } else {
    if (appId !== STANDARD_ID) note(`config.xml: Bundle-ID ist "${appId}", erwartet "${STANDARD_ID}" (tools/make-schule.mjs sucht genau diese)`);
    // Die Suchtexte von make-schule.mjs muessen genau einmal vorkommen,
    // sonst bricht der Schul-Build erst auf dem teuren macOS-Laeufer ab.
    const count = (txt, s) => txt.split(s).length - 1;
    if (count(cx, PLUGIN_LINE) !== 1) note(`config.xml: Plugin-Zeile fuer make-schule.mjs nicht genau einmal vorhanden: ${PLUGIN_LINE}`);
    if (count(lic, "const EDITION = 'standard';") !== 1) note("js/licence.js: \"const EDITION = 'standard';\" nicht genau einmal vorhanden");
    if (!productId) note('js/licence.js: PRODUCT_ID fehlt');
    else if (appId && !productId.startsWith(appId + '.')) {
      note(`Produkt-ID "${productId}" beginnt nicht mit der Bundle-ID "${appId}." - so legt App Store Connect sie nicht an`);
    }
  }
  // Plugin vollstaendig und unter dem Namen erreichbar, den billing.js erwartet
  const PL = 'plugins-src/cordova-plugin-mfe-store';
  for (const f of ['plugin.xml', 'package.json', 'www/mfe-store.js',
                   'src/ios/MFEStore.swift', 'src/ios/MFEStore-Bridging-Header.h']) {
    if (!(await exists(`${PL}/${f}`))) note(`${PL}/${f} fehlt`);
  }
  // Vorhanden genuegt nicht: eine zu breite .gitignore-Regel (www/) hat die
  // JS-Datei des Plugins schon einmal still aus dem Commit gehalten. Lokal
  // lief alles, im Workflow fehlte sie.
  {
    const { execFileSync } = await import('node:child_process');
    for (const f of ['www/mfe-store.js', 'src/ios/MFEStore.swift', 'plugin.xml']) {
      try {
        execFileSync('git', ['check-ignore', '-q', `${PL}/${f}`], { stdio: 'ignore' });
        note(`${PL}/${f} wird von .gitignore ausgeschlossen - landet nicht im Repo`);
      } catch { /* Exit 1: nicht ignoriert (oder kein Git) - gut */ }
    }
  }
  if (await exists(`${PL}/plugin.xml`)) {
    const px = await read(`${PL}/plugin.xml`);
    if (!/<clobbers target="MFEStore"/.test(px)) note(`${PL}/plugin.xml: clobbers-Ziel ist nicht MFEStore - billing.js faende das Plugin nicht`);
    if (!/ios-package" value="MFEStore"/.test(px)) note(`${PL}/plugin.xml: ios-package ist nicht MFEStore`);
  }
  if (!bil.includes('window.MFEStore')) note('js/billing.js: greift nicht auf window.MFEStore zu');
  const cxCode = cx.replace(/<!--[\s\S]*?-->/g, '');
  if (schoolRun) {
    if (cxCode.includes('cordova-plugin-mfe-store')) note('Schulversion: das Kauf-Plugin steht noch in config.xml - StoreKit landete im Projekt');
  } else if (!cxCode.includes('../plugins-src/cordova-plugin-mfe-store')) note('config.xml: das Kauf-Plugin ist nicht eingebunden');
  if (!/ITSAppUsesNonExemptEncryption[\s\S]{0,120}<false\/>/.test(cx)) note('config.xml: ITSAppUsesNonExemptEncryption = false fehlt');
  if (!cx.includes('NSPhotoLibraryAddUsageDescription')) note('config.xml: NSPhotoLibraryAddUsageDescription fehlt - "Bild sichern" beendet die App');
  if (!/deployment-target" value="1[5-9]/.test(cx)) note('config.xml: deployment-target unter 15 - StoreKit 2 braucht iOS 15');
  // Privacy-Manifest
  const pm = 'res/ios/PrivacyInfo.xcprivacy';
  if (!(await exists(pm))) note(`${pm} fehlt - App Store Connect weist den Upload zurueck`);
  else if (!(await read(pm)).includes('CA92.1')) note(`${pm}: Grund CA92.1 fuer UserDefaults fehlt`);
  // Store-Icon: 1024x1024, ohne Alphakanal (PNG-Farbtyp 2 = RGB)
  if (!(await exists('icons/icon-1024.png'))) note('icons/icon-1024.png fehlt (python3 tools/make_icons.py)');
  else {
    const { readFile: rf } = await import('node:fs/promises');
    const png = await rf('icons/icon-1024.png');
    const w = png.readUInt32BE(16), h = png.readUInt32BE(20), colorType = png[25];
    if (w !== 1024 || h !== 1024) note(`icons/icon-1024.png ist ${w}x${h}, Apple verlangt 1024x1024`);
    if (colorType !== 2) note(`icons/icon-1024.png hat PNG-Farbtyp ${colorType} - Apple verlangt RGB ohne Alpha (Typ 2)`);
  }
  // Android-Icons, die config.xml nennt, muessen vorhanden sein
  for (const m of cx.matchAll(/(?:src|foreground)="(res\/android\/[^"]+)"/g)) {
    if (!(await exists(m[1]))) note(`config.xml nennt ${m[1]}, die Datei fehlt (python3 tools/make_android_icons.py)`);
  }
  // Capacitor-Reste: dort wuerde die App nie "nativ" erkennen
  for (const f of SCRIPTS) {
    if (/window\.Capacitor/.test(await read(f))) note(`${f}: verweist noch auf Capacitor - die App laeuft jetzt unter Cordova`);
  }
  // Ein www/ neben config.xml macht das Repo selbst zum Cordova-Projekt
  // (Cordova nimmt den hoechsten passenden Ordner) - Plattformen landeten
  // dann im Repo statt in build/.
  if (/OUT = path\.join\(ROOT, 'www'\)/.test(await read('tools/build-www.mjs'))) {
    note('tools/build-www.mjs schreibt nach www/ - Cordova haelt dann das Repo fuer das Projekt; dist/ verwenden');
  }
  // cordova.js darf nicht im Service Worker stehen (gibt es im Web nicht)
  if ((await read('sw.js')).includes('cordova.js')) note('sw.js: cordova.js gelistet - im Web ein 404, die Installation scheitert');
  // Links, die das Geraet verlassen, laufen ueber publicBase()
  for (const f of SCRIPTS) {
    const src = await read(f);
    if (/location\.origin\s*\+\s*location\.pathname/.test(src) && f !== 'js/ui.js') {
      note(`${f}: baut Links aus location.origin - in der App waere das app://localhost. MFE.ui.publicBase() verwenden`);
    }
  }
}

/* --- 15 · Rechtstexte im Web (seit 8.2.0) --------------------------------
   Das Repo ist privat, die Rechtstexte liegen als Kopie im oeffentlichen
   Repo simaehlmann-cloud.github.io (rechtliches/mathfunctions/). Die Kopie
   entsteht mit tools/make-legal-pages.mjs nach docs/; hier wird geprueft,
   dass docs/ zum Quelltext passt und keine Spur der alten Web-Fassung bleibt. */
{
  const { buildLegal, WEB_DIR } = await import('./make-legal-pages.mjs');
  let want = null;
  try { want = buildLegal(ROOT); } catch (e) { note('tools/make-legal-pages.mjs: ' + e.message); }
  if (want) {
    for (const [f, text] of Object.entries(want)) {
      const p = path.join(WEB_DIR, f);
      if (!(await exists(p))) note(`${p} fehlt - node tools/make-legal-pages.mjs ausfuehren`);
      else if ((await read(p)) !== text) note(`${p} ist veraltet - node tools/make-legal-pages.mjs ausfuehren und ins Repo simaehlmann-cloud.github.io kopieren`);
    }
  }
  for (const f of ['datenschutz.html', 'impressum.html', 'ueber.html']) {
    const src = await read(f);
    if (!src.includes('<div lang="en" id="en">')) note(`${f}: englischer Teil ohne id="en" - die Uebersicht verlinkt #en`);
  }
  // Die alte Adresse (GitHub Pages aus DIESEM Repo) ist mit dem privaten Repo tot.
  for (const f of [...SCRIPTS, 'index.html', 'datenschutz.html', 'impressum.html', 'ueber.html', 'config.xml']) {
    if ((await read(f)).includes('github.io/MathFunctions-Explorer')) {
      note(`${f}: verweist auf die alte Web-Fassung github.io/MathFunctions-Explorer - die gibt es nicht mehr`);
    }
  }
  if (await exists('.github/workflows/pages.yml')) note('.github/workflows/pages.yml: GitHub Pages laeuft im privaten Repo nicht');
}

/* --- 16 · Store-Texte (store/texte.json -> store/TEXTE.md) -------------- */
if (await exists('store/texte.json')) {
  const { validate, render } = await import('./store-texte.mjs');
  let data = null;
  try { data = JSON.parse(await read('store/texte.json')); } catch (e) { note('store/texte.json: kein gueltiges JSON - ' + e.message); }
  if (data) {
    for (const v of validate(data)) note('store/texte.json: ' + v);
    if (!(await exists('store/TEXTE.md')) || (await read('store/TEXTE.md')) !== render(data)) {
      note('store/TEXTE.md passt nicht zu store/texte.json - npm run store:texte');
    }
  }
}

/* --- Ergebnis ------------------------------------------------------------ */
if (problems.length) {
  console.error(`${problems.length} Befund(e):`);
  for (const p of problems) console.error('  · ' + p);
  process.exit(1);
}
console.log(`Selbsttest bestanden. ${de.size} Schluessel je Sprache, ${htmlIds.size} Element-IDs.`);
