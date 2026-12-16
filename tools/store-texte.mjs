/* ==========================================================================
   tools/store-texte.mjs  ·  Store-Texte pruefen und als Markdown ausgeben
   --------------------------------------------------------------------------
   Aufruf:  node tools/store-texte.mjs      (npm run store:texte)

   Quelle: store/texte.json (normale App und Schulversion, DE und EN).
   Ziel:   store/TEXTE.md - zum Kopieren in App Store Connect.
   tools/check.mjs prueft die Laengengrenzen von Apple und dass TEXTE.md
   zum JSON passt.
   ========================================================================== */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Apples Grenzen (Zeichen; Keywords in Byte). */
export const LIMITS = { name: 30, subtitle: 30, promo: 170, description: 4000, whatsnew: 4000, iap_name: 30, iap_desc: 45 };
export const KEYWORD_BYTES = 100;
const REQUIRED = ['name', 'subtitle', 'promo', 'keywords', 'description', 'whatsnew'];

/** Liste der Verstoesse (leer = in Ordnung). */
export function validate(data) {
  const out = [];
  for (const ed of ['normal', 'schule']) for (const lang of ['de', 'en']) {
    const t = data?.[ed]?.[lang];
    if (!t) { out.push(`${ed}/${lang} fehlt`); continue; }
    for (const k of REQUIRED) if (!t[k] || !String(t[k]).trim()) out.push(`${ed}/${lang}: ${k} fehlt`);
    for (const [k, lim] of Object.entries(LIMITS)) {
      if (t[k] != null && [...t[k]].length > lim) out.push(`${ed}/${lang}: ${k} hat ${[...t[k]].length} Zeichen, erlaubt ${lim}`);
    }
    const kb = Buffer.byteLength(t.keywords || '', 'utf8');
    if (kb > KEYWORD_BYTES) out.push(`${ed}/${lang}: Keywords ${kb} Byte, erlaubt ${KEYWORD_BYTES}`);
    if (/\s,|,\s/.test(t.keywords || '')) out.push(`${ed}/${lang}: Keywords mit Leerzeichen am Komma (verschenkte Bytes)`);
    // Richtlinie 2.3.10: keine anderen Plattformen in den Metadaten
    for (const k of ['description', 'promo', 'whatsnew', 'keywords', 'subtitle']) {
      if (/android|google play|play store/i.test(t[k] || '')) out.push(`${ed}/${lang}: ${k} nennt eine andere Plattform (Richtlinie 2.3.10)`);
    }
    if (ed === 'normal' && (!t.iap_name || !t.iap_desc)) out.push(`${ed}/${lang}: Texte fuer den In-App-Kauf fehlen`);
    if (ed === 'schule' && /in-app-kauf freischalt|pro freischalten|unlock pro/i.test(t.description)) {
      out.push(`${ed}/${lang}: Schulversion verspricht einen Kauf in der App`);
    }
  }
  return out;
}

const LAB = { de: 'Deutsch', en: 'Englisch (U.K. und U.S.)' };
const TITLE = {
  normal: 'MathFunctions Explorer (de.wisdompeak.mathfunctions)',
  schule: 'MathFunctions Explorer Schule (de.wisdompeak.mathfunctions.schule)'
};

export function render(data) {
  const out = ['# Store-Texte (App Store Connect)', '',
    'Erzeugt aus `store/texte.json` (`npm run store:texte`). Längen prüft `tools/check.mjs`:',
    'Name/Untertitel ≤ 30 Zeichen, Werbetext ≤ 170, Beschreibung ≤ 4000, Keywords ≤ 100 Byte,',
    'Anzeigename des In-App-Kaufs ≤ 30, dessen Beschreibung ≤ 45.', '',
    'Englisch: dieselben Texte für „English (U.K.)“ und „English (U.S.)“ eintragen (sonst sehen',
    'US-Nutzer nur die Primärsprache).', ''];
  const block = (s) => ['```', s, '```', ''];
  for (const ed of ['normal', 'schule']) {
    out.push('---', '', `## ${TITLE[ed]}`, '');
    for (const lang of ['de', 'en']) {
      const t = data[ed][lang];
      out.push(`### ${LAB[lang]}`, '');
      out.push(`**Name** (${[...t.name].length})`, '', ...block(t.name));
      out.push(`**Untertitel** (${[...t.subtitle].length})`, '', ...block(t.subtitle));
      out.push(`**Werbetext (Promotional Text)** (${[...t.promo].length})`, '', ...block(t.promo));
      out.push(`**Keywords** (${Buffer.byteLength(t.keywords, 'utf8')} Byte)`, '', ...block(t.keywords));
      out.push(`**Beschreibung** (${[...t.description].length} Zeichen)`, '', ...block(t.description));
      out.push('**Neuerungen (What’s New)**', '', ...block(t.whatsnew));
      if (t.iap_name) {
        out.push('**In-App-Kauf `de.wisdompeak.mathfunctions.pro` – Anzeigename / Beschreibung**', '',
          ...block(t.iap_name), ...block(t.iap_desc));
      }
    }
  }
  return out.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const data = JSON.parse(readFileSync(path.join(root, 'store/texte.json'), 'utf8'));
  const bad = validate(data);
  if (bad.length) { bad.forEach(b => console.error('::error::' + b)); process.exit(1); }
  writeFileSync(path.join(root, 'store/TEXTE.md'), render(data));
  console.log('store/TEXTE.md geschrieben, alle Grenzen eingehalten.');
}
