/* ==========================================================================
   ui.js  ·  Gemeinsame Bausteine der Oberflaeche
   --------------------------------------------------------------------------
   Vorher lag die Reglergruppe in app.js und war damit fuer den neuen
   Quiz-Baukasten nicht erreichbar. Sie liegt jetzt hier, zusammen mit den
   DOM-Helfern und der Kurzmeldung. app.js, quiz.js und der Nachbau-Modus
   nutzen dieselbe Implementierung - eine Aenderung an der Bedienung wirkt
   damit ueberall gleich.

   Ein Reglerkontext ist:
     { form, values, bounds, prefix, play, symbolOf?, onChange?, onCommit? }
   ========================================================================== */
'use strict';
window.MFE = window.MFE || {};

MFE.ui = (() => {
const { clamp, fmt, parseLoose, piLabel, FUNCTIONS } = MFE.math;
const t = (k, v) => MFE.i18n.t(k, v);

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function debounce(fn, ms) {
  let id = 0;
  const wrapped = (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); };
  wrapped.cancel = () => clearTimeout(id);
  return wrapped;
}

/** CSS-Bezeichner maskieren. Buchstaben kommen aus Deep Links und duerfen
 *  keinen Selektor sprengen. */
const cssId = (s) => (window.CSS?.escape ? CSS.escape(s) : String(s).replace(/[^\w-]/g, '_'));

let toastTimer = 0;
function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
}

/* --------------------------------------------------------------------------
   Reglergruppe
   -------------------------------------------------------------------------- */
const paramOf = (ctx, id) => FUNCTIONS[ctx.form].params.find(x => x.id === id);
const symOf = (ctx, p) => (ctx.symbolOf ? ctx.symbolOf(p.id, ctx.form) : p.symbol);

function sliderEl(ctx, id) { return $(`#${cssId(ctx.prefix + 'slider-' + id)}`); }
function fieldEl(ctx, id)  { return $(`#${cssId(ctx.prefix + 'val-' + id)}`); }

/* --------------------------------------------------------------------------
   Fangraster
   Am Telefon trifft ein Regler mit Schrittweite 0,1 den Wert 2 praktisch nie.
   Deshalb rasten glatte Werte leicht ein - aber nur, wenn der Regler bewegt
   wird, nicht bei Animation, Tween oder getippter Eingabe.
   -------------------------------------------------------------------------- */
let snapEnabled = true;
const setSnap = (on) => { snapEnabled = !!on; };

/* pi-Vielfache fuer Verschiebungen bei Sinus und Tangens (snapPi im Katalog).
   Der Regler hat die Schrittweite 0,1 und trifft pi/2 nie - am Telefon war
   die Verschiebung um pi/2 damit praktisch nicht einstellbar. */
const PI_STEP = Math.PI / 12;
/** Liegt v so nah an einem Vielfachen von pi/12, dass es eines sein soll?
 *  Dann das exakte Vielfache, sonst null. */
function exactPi(v) {
  const k = Math.round(v / PI_STEP);
  return k !== 0 && Math.abs(v - k * PI_STEP) < 2e-4 ? k * PI_STEP : null;
}
/** Anzeige im Zahlenfeld: pi-Schreibweise, wo der Parameter sie traegt. */
function fieldText(p, v) {
  if (p?.snapPi && exactPi(v) !== null) return piLabel(v);
  return fmt(v, 4);
}

let lastSnapValue = null;
function snapValue(p, v) {
  if (!snapEnabled) return v;
  // Kandidaten: ganze Zahlen, Halbe, dazu 0 und die Parametergrenzen.
  const cands = [Math.round(v), Math.round(v * 2) / 2, 0];
  // Bei Verschiebungen im Bogenmass zusaetzlich die Viertel von pi.
  if (p.snapPi) cands.push(Math.round(v / (Math.PI / 4)) * (Math.PI / 4));
  const width = Math.abs((p.hardMax ?? p.max) - (p.hardMin ?? p.min)) || 1;
  const tol = Math.max(p.step * 0.45, width * 0.004);
  let best = v, bestD = Infinity;
  for (const c of cands) {
    if (c < (p.hardMin ?? -Infinity) || c > (p.hardMax ?? Infinity)) continue;
    const d = Math.abs(c - v);
    if (d < bestD) { bestD = d; best = c; }
  }
  if (bestD > tol) { lastSnapValue = null; return v; }
  // Kurzer Impuls, aber nur beim erstmaligen Einrasten - sonst vibriert das
  // Geraet die ganze Reglerfahrt lang.
  if (lastSnapValue !== best) {
    lastSnapValue = best;
    try { navigator.vibrate?.(8); } catch { /* nicht unterstuetzt */ }
  }
  return best;
}

function setValue(ctx, id, value, { snap = false } = {}) {
  const p = paramOf(ctx, id);
  if (!p) return;
  const b = ctx.bounds[id];
  let v = clamp(Number.isFinite(value) ? value : p.value, b.min, b.max);
  if (snap) v = clamp(snapValue(p, v), b.min, b.max);
  // pi-Vielfache exakt lassen: auf 4 Stellen gerundet waere pi/2 = 1,5708
  // nicht mehr als pi/2 erkennbar (Anzeige, Pruefung im Lernpfad).
  const exact = p.snapPi ? exactPi(v) : null;
  ctx.values[id] = exact ?? Math.round(v * 1e4) / 1e4;

  const slider = sliderEl(ctx, id);
  if (slider && parseFloat(slider.value) !== ctx.values[id]) slider.value = ctx.values[id];
  const field = fieldEl(ctx, id);
  if (field && document.activeElement !== field) field.value = fieldText(p, ctx.values[id]);

  ctx.onChange?.();
}

function widenBounds(ctx, id, v) {
  const b = ctx.bounds[id];
  const p = paramOf(ctx, id);
  if (!p) return;
  if (v < b.min) b.min = Math.max(Math.floor(v), p.hardMin ?? -Infinity);
  if (v > b.max) b.max = Math.min(Math.ceil(v), p.hardMax ?? Infinity);
  const slider = sliderEl(ctx, id);
  if (slider) { slider.min = b.min; slider.max = b.max; }
}

function commitTyped(ctx, id) {
  const field = fieldEl(ctx, id);
  if (!field) return;
  const p = paramOf(ctx, id);
  if (!p) return;
  const v = parseLoose(field.value, NaN);
  if (!Number.isFinite(v)) {
    field.classList.add('is-invalid');
    field.value = fieldText(p, ctx.values[id]);
    toast(t('msg.numFormat'));
    return;
  }
  field.classList.remove('is-invalid');
  const hard = clamp(v, p.hardMin ?? -Infinity, p.hardMax ?? Infinity);
  if (hard !== v) toast(t('msg.hardLimit'));
  widenBounds(ctx, id, hard);
  setValue(ctx, id, hard);
  field.value = fieldText(p, ctx.values[id]);
  ctx.onCommit?.();
}

/**
 * Baut die Regler eines Funktionstyps in einen Container.
 * Kompakt: Buchstabe, Wert und Regler liegen in EINER Zeile, damit unter dem
 * Koordinatensystem auch vier Parameter Platz finden, ohne dass der Graph aus
 * dem Bild scrollt.
 */
function renderSliderGroup(container, ctx) {
  container.replaceChildren();
  const d = FUNCTIONS[ctx.form];
  if (!d) return;

  for (const p of d.params) {
    const row = document.createElement('div');
    row.className = 'slider-row';

    const sym = document.createElement('label');
    sym.className = `sym c${p.color}`;
    sym.htmlFor = ctx.prefix + 'slider-' + p.id;
    sym.textContent = symOf(ctx, p);

    const b = ctx.bounds[p.id];
    const input = document.createElement('input');
    input.type = 'range';
    input.className = `s${p.color}`;
    input.id = ctx.prefix + 'slider-' + p.id;
    input.min = b.min; input.max = b.max; input.step = p.step;
    input.value = ctx.values[p.id];
    input.setAttribute('aria-label', `${symOf(ctx, p)}: ${t(p.desc).split('.')[0]}`);
    input.addEventListener('input', () => {
      setValue(ctx, p.id, parseFloat(input.value), { snap: true });
      // Nach dem Einrasten muss der Regler auf den gefangenen Wert
      // nachgezogen werden, sonst laufen Griff und Zahl auseinander.
      if (parseFloat(input.value) !== ctx.values[p.id]) input.value = ctx.values[p.id];
    });
    input.addEventListener('change', () => { lastSnapValue = null; ctx.onCommit?.(); });

    /* Tastatur: Pfeiltasten und Pos1/Ende kann der Browser selbst. Was fehlt,
       ist der grosse Schritt - wichtig, wenn die Lehrkraft am Beamer steht
       und nicht mit der Maus zielen will. */
    input.addEventListener('keydown', (e) => {
      const dir = (e.key === 'ArrowRight' || e.key === 'ArrowUp') ? 1
                : (e.key === 'ArrowLeft'  || e.key === 'ArrowDown') ? -1 : 0;
      if (dir && e.shiftKey) {
        setValue(ctx, p.id, ctx.values[p.id] + dir * p.step * 10, { snap: true });
        input.value = ctx.values[p.id];
        ctx.onCommit?.();
        e.preventDefault();
      }
    });

    // Eingabefeld statt reiner Anzeige: ein Regler mit Schrittweite 0,1
    // trifft weder 1/3 noch pi/2. type="text" + inputmode, weil
    // type="number" bei Komma je nach Browser-Locale einen leeren String
    // zurueckliefert.
    const field = document.createElement('input');
    field.type = 'text';
    field.inputMode = 'decimal';
    field.className = 'value-input';
    field.id = ctx.prefix + 'val-' + p.id;
    field.value = fieldText(p, ctx.values[p.id]);
    field.autocomplete = 'off';
    field.setAttribute('aria-label', `${symOf(ctx, p)} ${t('a11y.valueField')}`);
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); field.blur(); } });
    field.addEventListener('change', () => commitTyped(ctx, p.id));
    field.addEventListener('blur', () => commitTyped(ctx, p.id));

    row.append(sym, input, field);

    if (ctx.play) {
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'play-btn';
      play.dataset.play = p.id;
      play.setAttribute('aria-pressed', 'false');
      play.setAttribute('aria-label', `${symOf(ctx, p)} ${t('btn.animate')}`);
      play.textContent = '\u25b6';
      row.append(play);
    }

    container.append(row);
  }
}

/** Aktualisiert Regler und Felder, ohne die Zeilen neu zu bauen - noetig
 *  nach Undo, nach dem Laden eines Links und nach jedem Sprung im Quiz. */
function syncSliderGroup(ctx) {
  for (const p of FUNCTIONS[ctx.form]?.params ?? []) {
    const s = sliderEl(ctx, p.id);
    const b = ctx.bounds[p.id];
    if (s) { s.min = b.min; s.max = b.max; s.value = ctx.values[p.id]; }
    const f = fieldEl(ctx, p.id);
    if (f && document.activeElement !== f) f.value = fieldText(p, ctx.values[p.id]);
  }
}

/* --------------------------------------------------------------------------
   App und Web
   In der iOS-/Android-App laeuft die Seite unter app://localhost bzw.
   https://localhost. Ein Link mit dieser Adresse fuehrt auf jedem anderen
   Geraet ins Leere. Frueher zeigten Links aus der App deshalb auf die
   Web-Fassung bei GitHub Pages. Seit 8.2.0 ist das Repo privat, eine
   Web-Fassung gibt es nicht mehr: In der App liefert publicBase() null.
   Quizze gehen dort als Code/QR-Code weiter (quiz.js linkFor), "Link
   kopieren" ist ausgeblendet (app.js applyEdition).
   -------------------------------------------------------------------------- */

/** Basisadresse fuer Links, die das Geraet verlassen (ohne Hash).
 *  null in der App: dort gibt es kein Ziel fuer einen Link. */
function publicBase() {
  if (window.cordova) return null;
  return location.origin + location.pathname;
}

/**
 * Datei an die Nutzerin geben. Im Browser als Download; in der App ueber das
 * Teilen-Menue des Systems (cordova-plugin-x-socialsharing) - WKWebView
 * ignoriert <a download>, die Datei kaeme nie an. Dort waehlt man "In Dateien
 * sichern", "Bild sichern" oder eine App. Vorlage: cordovaShare() in FairSeat.
 * Rueckgabe: true, wenn ein Weg angestossen wurde.
 */
function saveFile(blob, filename, mime) {
  const sharer = window.plugins?.socialsharing;
  if (window.cordova && sharer?.shareWithOptions) {
    const r = new FileReader();
    r.onerror = () => toast(t('msg.exportFail'));
    r.onload = () => {
      // "df:Name;data:..." - so uebernehmen iOS und Android den Dateinamen.
      let uri = String(r.result);
      const b64 = uri.indexOf(';base64,');
      if (b64 > 0) uri = 'data:' + ((mime || blob.type || '').split(';')[0].trim() || 'application/octet-stream') + uri.slice(b64);
      const name = String(filename).replace(/[;,]/g, '_');
      const w = window.innerWidth || 800, h = window.innerHeight || 600;
      sharer.shareWithOptions({
        subject: filename, files: ['df:' + name + ';' + uri], chooserTitle: filename,
        // iPad: das Teilen-Blatt braucht einen Ankerpunkt, sonst stuerzt es ab
        iPadCoordinates: `${Math.round(w / 2)},${Math.round(h / 3)},1,1`
      }, () => {}, () => toast(t('msg.exportFail')));
    };
    r.readAsDataURL(blob);
    return true;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  a.click();
  // Ohne das bliebe die Datei im Speicher liegen, solange die Seite offen ist.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/** Kann die Umgebung drucken? WKWebView in der iOS-App ignoriert
 *  window.print() stillschweigend. */
const canPrint = () => !window.cordova;

/**
 * Text mit Hochzahlen anzeigen. Die Gleichungen kommen als Zeichenkette
 * ("f(x) = 2^x + 1") - als Schluessel und fuer Screenreader bleibt das so.
 * Auf dem Bildschirm stand aber das Dach-Zeichen da. Hier wird jedes "^"
 * samt folgendem Ausdruck (bis zum naechsten Leerzeichen) hochgestellt.
 * Aufgebaut mit Textknoten, nie mit innerHTML: der Text kann aus einem
 * geteilten Quiz-Link stammen.
 */
function setMath(el, text) {
  if (!el) return;
  const s = String(text ?? '');
  if (!s.includes('^')) { el.textContent = s; return; }
  // Sichtbar: mit Hochzahlen. Vorgelesen: der urspruengliche Text - ein
  // hochgestelltes x klingt sonst wie "2 x" statt "2 hoch x".
  const shown = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  const re = /\^(\([^)]*\)|[^\s+\u2212\-)]+)/g;
  let last = 0, m;
  while ((m = re.exec(s))) {
    if (m.index > last) shown.append(s.slice(last, m.index));
    const sup = document.createElement('sup');
    const exp = m[1];
    sup.textContent = exp.startsWith('(') && exp.endsWith(')') ? exp.slice(1, -1) : exp;
    shown.append(sup);
    last = m.index + m[0].length;
  }
  if (last < s.length) shown.append(s.slice(last));
  const spoken = document.createElement('span');
  spoken.className = 'sr-only';
  spoken.textContent = s;
  el.replaceChildren(shown, spoken);
}

return { $, $$, debounce, toast, cssId, renderSliderGroup, syncSliderGroup, exactPi,
         setValue, widenBounds, commitTyped, setSnap, setMath,
         publicBase, saveFile, canPrint };
})();
