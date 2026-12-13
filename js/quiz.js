/* ==========================================================================
   quiz.js  ·  Eigene Quizze bauen, speichern, abspielen, weitergeben
   --------------------------------------------------------------------------
   Sechs Aufgabentypen, damit ein Quiz nicht nach der dritten Frage
   vorhersehbar wird:

     match      Graph gegeben, welche Gleichung passt?
     build      Graph gegeben, Regler passend einstellen
     value      Funktionswert an einer Stelle berechnen
     readoff    Nullstelle, y-Achsenabschnitt oder Scheitelpunkt ablesen
     truefalse  Aussage zum Graphen beurteilen
     choice     freie Frage mit eigenen Antwortmoeglichkeiten

   Gespeichert wird ausschliesslich lokal (localStorage). Weitergegeben wird
   ueber einen Link mit dem Quiz im Fragment - der Hash geht nicht an einen
   Server. Alles, was ueber einen Link hereinkommt, laeuft durch
   sanitizeQuiz(): fremde Daten werden nie ungeprueft uebernommen.
   ========================================================================== */
'use strict';
window.MFE = window.MFE || {};

MFE.quiz = (() => {
const { $, $$, toast, renderSliderGroup, setMath } = MFE.ui;
const { clamp, tolerance, fmt, mfmt, parseLoose, FUNCTIONS, CATEGORY_FORMS } = MFE.math;
const { Graph, drawScene, findZeros, bindViewControl, normalizeView, zoomFactorOf } = MFE.graph;
const licence = MFE.licence;
const t = (k, v) => MFE.i18n.t(k, v);

const STORE_KEY   = 'mfe:quizzes';
const MAX_QUIZZES = 40;
const MAX_TASKS   = 30;
const MAX_TITLE   = 80;
const MAX_TEXT    = 200;
const MAX_OPTIONS = 6;
const MAX_LINK    = 12000;        // Zeichen; darueber weigert sich mancher Browser

const TYPES = ['match', 'build', 'value', 'readoff', 'truefalse', 'choice'];
const GRAPH_TYPES = new Set(['match', 'build', 'value', 'readoff', 'truefalse']);

/* Von aussen gesetzt (app.js), damit quiz.js nichts ueber den Rest der App
   wissen muss. */
let host = {
  showScreen: () => {},
  explorer: () => null,      // { form, values } der aktiven Explorer-Kurve
  symbolOf: (id) => id,
  view: () => ({ xMin: -10, xMax: 10, yMin: -10, yMax: 10, piAxis: false }),
  scale: () => 1
};

const uid = () => 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/* ==========================================================================
   1 · PRUEFUNG
   Jede Struktur, die aus localStorage oder aus einem Link kommt, ist
   unbekanntes Fremdmaterial. Nichts davon wird uebernommen, ohne dass Typ,
   Wertebereich und Laenge geprueft sind.
   ========================================================================== */
function cleanText(v, max) {
  if (typeof v !== 'string') return '';
  // Steuerzeichen entfernen, sie haben in Aufgabentexten nichts zu suchen.
  return v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function sanitizeValues(form, raw) {
  const d = Object.hasOwn(FUNCTIONS, form) ? FUNCTIONS[form] : null;
  if (!d || !raw || typeof raw !== 'object') return null;
  const out = {};
  for (const p of d.params) {
    const n = Number(raw[p.id]);
    if (!Number.isFinite(n)) return null;
    out[p.id] = clamp(n, p.hardMin ?? -1e6, p.hardMax ?? 1e6);
  }
  return out;
}

/* Wie weit darf der von der Lehrkraft gewaehlte Ausschnitt vom Standard
   abweichen? Dieselben Grenzen wie bei der Bedienung - ein aus einem
   fremden Link stammender Ausschnitt soll nichts erzeugen, was man selbst
   nicht einstellen koennte. */
const VIEW_ZOOM_MIN = 0.2;
const VIEW_ZOOM_MAX = 4;

/** Prueft einen gespeicherten Ausschnitt. Rueckgabe: geprueftes Objekt oder
 *  null - dann gilt der Standard der Funktionsklasse. */
function sanitizeView(form, raw) {
  if (!raw || typeof raw !== 'object') return null;
  const base = viewFor(form);
  const nums = ['xMin', 'xMax', 'yMin', 'yMax'].map(k => Number(raw[k]));
  if (nums.some(v => !Number.isFinite(v) || Math.abs(v) > 1e6)) return null;
  const v = normalizeView({ xMin: nums[0], xMax: nums[1], yMin: nums[2], yMax: nums[3] });
  const rel = zoomFactorOf(base, v);
  if (!(rel >= VIEW_ZOOM_MIN && rel <= VIEW_ZOOM_MAX)) return null;
  // Die pi-Teilung gehoert zur Funktionsklasse, nicht zum Ausschnitt.
  v.piAxis = !!base.piAxis;
  // Deckt sich der Ausschnitt mit dem Standard, wird nichts gespeichert.
  return sameView(v, base) ? null : v;
}

const sameView = (a, b) => ['xMin', 'xMax', 'yMin', 'yMax']
  .every(k => Math.abs(a[k] - b[k]) < 1e-6);

function sanitizeTask(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = TYPES.includes(raw.type) ? raw.type : null;
  if (!type) return null;

  if (type === 'choice') {
    const question = cleanText(raw.question, MAX_TEXT);
    const options = Array.isArray(raw.options)
      ? raw.options.map(o => cleanText(o, MAX_TEXT)).filter(Boolean).slice(0, MAX_OPTIONS)
      : [];
    if (!question || options.length < 2) return null;
    const correct = Number.isInteger(raw.correct) ? clamp(raw.correct, 0, options.length - 1) : 0;
    return { type, question, options, correct };
  }

  const form = typeof raw.form === 'string' && Object.hasOwn(FUNCTIONS, raw.form) ? raw.form : null;
  if (!form) return null;
  const values = sanitizeValues(form, raw.values);
  if (!values) return null;

  const task = { type, form, values };
  const view = sanitizeView(form, raw.view);
  if (view) task.view = view;

  if (type === 'match') {
    const opts = Array.isArray(raw.options) ? raw.options : [];
    task.options = opts.map(o => sanitizeValues(form, o)).filter(Boolean).slice(0, 3);
    if (task.options.length < 1) task.options = makeDistractors(form, values, 3);
    return task;
  }
  if (type === 'value') {
    const x0 = Number(raw.x0);
    if (!Number.isFinite(x0)) return null;
    task.x0 = clamp(Math.round(x0 * 1e4) / 1e4, -1e4, 1e4);
    if (!Number.isFinite(FUNCTIONS[form].f(task.x0, values))) return null;
    return task;
  }
  if (type === 'readoff') {
    const what = ['root', 'yint', 'vertex'].includes(raw.what) ? raw.what : 'yint';
    if (what === 'vertex' && !FUNCTIONS[form].vertex) return null;
    task.what = what;
    return task;
  }
  if (type === 'truefalse') {
    task.statement = cleanText(raw.statement, MAX_TEXT);
    if (!task.statement) return null;
    task.answer = raw.answer === true;
    return task;
  }
  // build
  return task;
}

function sanitizeQuiz(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const tasks = Array.isArray(raw.tasks)
    ? raw.tasks.map(sanitizeTask).filter(Boolean).slice(0, MAX_TASKS)
    : [];
  if (!tasks.length) return null;
  return {
    id: typeof raw.id === 'string' && /^[\w-]{1,40}$/.test(raw.id) ? raw.id : uid(),
    title: cleanText(raw.title, MAX_TITLE) || t('quiz.untitled'),
    created: Number.isFinite(Number(raw.created)) ? Number(raw.created) : Date.now(),
    tasks
  };
}

/* ==========================================================================
   2 · SPEICHER
   ========================================================================== */
function loadAll() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.map(sanitizeQuiz).filter(Boolean).slice(0, MAX_QUIZZES);
  } catch { return []; }
}

function saveAll(list) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, MAX_QUIZZES)));
    return true;
  } catch (err) {
    // QuotaExceededError oder privater Modus. Das ist kein Grund zum
    // Absturz, aber die Nutzerin muss es erfahren - sonst haelt sie das
    // Quiz fuer gespeichert.
    console.warn('[quiz] Speichern nicht moeglich:', err?.name);
    toast(t('quiz.saveFail'));
    return false;
  }
}

function upsert(quiz) {
  const list = loadAll();
  const i = list.findIndex(q => q.id === quiz.id);
  if (i >= 0) list[i] = quiz; else list.unshift(quiz);
  return saveAll(list);
}
function removeQuiz(id) { return saveAll(loadAll().filter(q => q.id !== id)); }
function getQuiz(id) { return loadAll().find(q => q.id === id) || null; }

/* ==========================================================================
   3 · WEITERGEBEN
   Base64url ueber UTF-8, damit Umlaute im Titel den Link nicht zerlegen.
   ========================================================================== */
/* --------------------------------------------------------------------------
   Kompaktes Binaerformat
   JSON -> UTF-8 -> Base64 blaeht die Nutzlast auf: aus einem Wert wie
   "m":1.5 werden acht Zeichen, aus 100 Zeichen Nutzlast 134 Zeichen Base64.
   Ein Quiz mit zehn Aufgaben landete damit bei QR-Version 21 und mehr - vom
   Handydisplay abgescannt ist das unzuverlaessig.

   Hier steht deshalb ein festes Binaerformat:
     u8   0x4D   Kennung
     u8   1      Formatfassung
     str  Titel
     u8   Anzahl Aufgaben
     je Aufgabe: u8 Typ, dann typabhaengige Felder

   Zahlen als Zickzack-Varint von runden(v * 10000): exakt auf vier
   Nachkommastellen - genau die Genauigkeit, mit der die App ohnehin
   rechnet - und typisch drei statt acht bis zehn Bytes.

   ACHTUNG: FORM_ORDER und TYPES sind Teil des Formats. Wer sie umsortiert,
   macht jeden bereits verteilten Link unlesbar. Nur hinten anhaengen.
   -------------------------------------------------------------------------- */
const MAGIC = 0x4d;
/* Format 1: ohne gespeicherten Ausschnitt. Format 2: mit.
   Geschrieben wird 2 NUR, wenn mindestens eine Aufgabe einen eigenen
   Ausschnitt traegt. Dadurch bleiben bestehende Quizze Byte fuer Byte
   gleich - alte Links, QR-Codes und Sicherungen bleiben lesbar, und der
   QR-Code wird nicht ohne Grund groesser. */
const FORMAT = 1;
const FORMAT_VIEW = 2;
const FORM_ORDER = [
  'linear', 'quad_standard', 'quad_vertex', 'quad_factored', 'exponential',
  'sinus', 'cubic', 'root', 'absolute', 'logarithm', 'rational', 'tangens'
];
const READOFF_ORDER = ['yint', 'root', 'vertex'];
const SCALE = 10000;
/* Achsengrenzen brauchen keine vier Nachkommastellen: ein Hundertstel einer
   Achseneinheit liegt weit unter einem Bildpunkt. Der groebere Massstab
   spart je Ausschnitt rund vier Byte - bei zwanzig Aufgaben ist das eine
   ganze QR-Version weniger. */
const VIEW_SCALE = 100;

class Writer {
  constructor() { this.b = []; }
  u8(v) { this.b.push(v & 0xff); }
  varint(v) {
    let n = v >>> 0;
    while (n >= 0x80) { this.b.push((n & 0x7f) | 0x80); n >>>= 7; }
    this.b.push(n);
  }
  num(v, scale = SCALE) {
    const n = Math.round(v * scale);
    this.varint((n << 1) ^ (n >> 31));          // Zickzack: kleine negative Zahlen bleiben kurz
  }
  str(text) {
    const bytes = new TextEncoder().encode(text ?? '');
    this.varint(bytes.length);
    for (const x of bytes) this.b.push(x);
  }
  bytes() { return Uint8Array.from(this.b); }
}

class Reader {
  constructor(bytes) { this.a = bytes; this.i = 0; }
  get done() { return this.i >= this.a.length; }
  u8() { if (this.i >= this.a.length) throw new RangeError('zu kurz'); return this.a[this.i++]; }
  varint() {
    let n = 0, shift = 0;
    for (let k = 0; k < 5; k++) {
      const b = this.u8();
      n |= (b & 0x7f) << shift;
      if (!(b & 0x80)) return n >>> 0;
      shift += 7;
    }
    throw new RangeError('Varint zu lang');
  }
  num(scale = SCALE) { const z = this.varint(); return ((z >>> 1) ^ -(z & 1)) / scale; }
  str(max) {
    const len = this.varint();
    if (len > 4096 || this.i + len > this.a.length) throw new RangeError('Zeichenkette zu lang');
    const out = new TextDecoder().decode(this.a.subarray(this.i, this.i + len));
    this.i += len;
    return max ? out.slice(0, max) : out;
  }
}

const writeValues = (w, form, values) => {
  for (const prm of FUNCTIONS[form].params) w.num(values[prm.id]);
};
const readValues = (r, form) => {
  const out = {};
  for (const prm of FUNCTIONS[form].params) out[prm.id] = r.num();
  return out;
};

function packQuiz(quiz) {
  const w = new Writer();
  // Nur heraufstufen, wenn wirklich ein Ausschnitt mitgeht.
  const withView = quiz.tasks.some(t => t && t.view);
  const fmt = withView ? FORMAT_VIEW : FORMAT;
  w.u8(MAGIC); w.u8(fmt);
  w.str(quiz.title);
  w.u8(Math.min(quiz.tasks.length, 255));
  for (const task of quiz.tasks.slice(0, 255)) {
    const ti = TYPES.indexOf(task.type);
    if (ti < 0) throw new Error('unbekannter Aufgabentyp: ' + task.type);
    w.u8(ti);
    if (task.type === 'choice') {
      w.str(task.question);
      w.u8(task.options.length);
      for (const o of task.options) w.str(o);
      w.u8(task.correct);
      continue;
    }
    const fi = FORM_ORDER.indexOf(task.form);
    if (fi < 0) throw new Error('unbekannte Darstellungsform: ' + task.form);
    w.u8(fi);
    writeValues(w, task.form, task.values);
    if (fmt >= FORMAT_VIEW) {
      // Ein Merkbyte je Aufgabe, danach vier Zahlen. Bei Format 1 entfaellt
      // beides vollstaendig.
      if (task.view) {
        w.u8(1);
        for (const k of ['xMin', 'xMax', 'yMin', 'yMax']) w.num(task.view[k], VIEW_SCALE);
      } else {
        w.u8(0);
      }
    }
    if (task.type === 'match') {
      const opts = task.options ?? [];
      w.u8(opts.length);
      for (const o of opts) writeValues(w, task.form, o);
    } else if (task.type === 'value') {
      w.num(task.x0);
    } else if (task.type === 'readoff') {
      w.u8(Math.max(0, READOFF_ORDER.indexOf(task.what)));
    } else if (task.type === 'truefalse') {
      w.str(task.statement);
      w.u8(task.answer ? 1 : 0);
    }
  }
  return w.bytes();
}

/** Liest das Binaerformat. Alles Gelesene geht anschliessend durch
 *  sanitizeQuiz() - dieser Leser prueft nur so weit, dass er nicht selbst
 *  ueber die Daten stolpert. */
function unpackQuiz(bytes) {
  const r = new Reader(bytes);
  if (r.u8() !== MAGIC) return null;
  const format = r.u8();
  if (format !== FORMAT && format !== FORMAT_VIEW) return null;
  const title = r.str(MAX_TITLE);
  const count = r.u8();
  if (count > MAX_TASKS) return null;
  const tasks = [];
  for (let i = 0; i < count; i++) {
    const type = TYPES[r.u8()];
    if (!type) return null;
    if (type === 'choice') {
      const question = r.str(MAX_TEXT);
      const n = r.u8();
      if (n > MAX_OPTIONS) return null;
      const options = [];
      for (let k = 0; k < n; k++) options.push(r.str(MAX_TEXT));
      tasks.push({ type, question, options, correct: r.u8() });
      continue;
    }
    const form = FORM_ORDER[r.u8()];
    if (!form || !FUNCTIONS[form]) return null;
    const task = { type, form, values: readValues(r, form) };
    if (format >= FORMAT_VIEW && r.u8() === 1) {
      task.view = { xMin: r.num(VIEW_SCALE), xMax: r.num(VIEW_SCALE),
                    yMin: r.num(VIEW_SCALE), yMax: r.num(VIEW_SCALE) };
    }
    if (type === 'match') {
      const n = r.u8();
      if (n > 8) return null;
      task.options = [];
      for (let k = 0; k < n; k++) task.options.push(readValues(r, form));
    } else if (type === 'value') {
      task.x0 = r.num();
    } else if (type === 'readoff') {
      task.what = READOFF_ORDER[r.u8()] ?? 'yint';
    } else if (type === 'truefalse') {
      task.statement = r.str(MAX_TEXT);
      task.answer = r.u8() === 1;
    }
    tasks.push(task);
  }
  return { title, tasks };
}

const toBase64Url = (bytes) => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

function encodeQuiz(quiz) {
  try {
    return toBase64Url(packQuiz(quiz));
  } catch (err) {
    // Ein neuer Aufgabentyp, der hier noch nicht eingetragen ist, darf die
    // Weitergabe nicht verhindern - dann eben im alten, laengeren Format.
    console.warn('[quiz] kompaktes Format nicht moeglich:', err?.message);
    return toBase64Url(new TextEncoder().encode(
      JSON.stringify({ title: quiz.title, tasks: quiz.tasks })));
  }
}

function decodeQuiz(code) {
  if (typeof code !== 'string' || !code || code.length > MAX_LINK) return null;
  if (!/^[A-Za-z0-9\-_]+$/.test(code)) return null;
  let bytes;
  try {
    const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  } catch { return null; }
  if (!bytes.length) return null;

  // 0x7B ist '{' - ein Link aus Fassung 4 im alten JSON-Format. Verteilte
  // Links muessen weiter funktionieren.
  try {
    if (bytes[0] === 0x7b) return sanitizeQuiz(JSON.parse(new TextDecoder().decode(bytes)));
    if (bytes[0] === MAGIC) return sanitizeQuiz(unpackQuiz(bytes));
  } catch { return null; }
  return null;
}

function linkFor(quiz) {
  return window.cordova ? encodeQuiz(quiz) : MFE.ui.publicBase() + '#quiz=' + encodeQuiz(quiz);
}

/* ==========================================================================
   4 · AUFGABEN ERZEUGEN
   ========================================================================== */
function randomValues(form) {
  const out = {};
  for (const p of FUNCTIONS[form].params) {
    out[p.id] = p.pool ? pick(p.pool) : Math.round((Math.random() * (p.max - p.min) + p.min) * 2) / 2;
  }
  return out;
}

/* --------------------------------------------------------------------------
   Falsche Antworten aus Fehlvorstellungen
   Bis v6.5 wurde ein Parameter zufaellig aus seinem Pool ersetzt. Eine solche
   Falschantwort ist beliebig: wer sie waehlt, hat sich irgendwie vertan, und
   die App kann daraus nichts lernen.

   Jetzt entstehen die Ablenker aus den Fehlern, die im Unterricht
   tatsaechlich vorkommen - Vorzeichen der Verschiebung, Steigung und
   Achsenabschnitt vertauscht, Kehrwert des Streckfaktors. Wer eine solche
   Antwort waehlt, bekommt in diagnose() genau dazu die Rueckmeldung.

   Wichtig: die Ablenker muessen sich SICHTBAR unterscheiden. Ein Ablenker,
   dessen Term identisch aussieht (a = 1 statt a = 1), wird verworfen; wenn
   die Fehlvorstellungen nicht genug hergeben, fuellt der alte Zufallsweg auf.
   -------------------------------------------------------------------------- */
const paramsWith = (form, role) => FUNCTIONS[form].params.filter(p => p.role === role);

/** Erzeugt die typischen Verwechslungen als fertige Wertesaetze. */
function misconceptionCandidates(form, correct) {
  const d = FUNCTIONS[form];
  const out = [];
  const add = (values, why) => { if (values) out.push({ values, why }); };
  const flip = (id) => {
    const p = d.params.find(x => x.id === id);
    if (!p) return null;
    const v = -correct[id];
    if (v === correct[id]) return null;                         // 0 bleibt 0
    if (v < (p.hardMin ?? -Infinity) || v > (p.hardMax ?? Infinity)) return null;
    return { ...correct, [id]: v };
  };

  // 1 + 2: Verschiebung in die falsche Richtung, innen wie aussen
  for (const p of d.params) {
    if (p.role !== 'shiftX' && p.role !== 'shiftY') continue;
    add(flip(p.id), p.role === 'shiftX' ? 'innerShift' : 'shiftDir');
  }
  // 3: Steigung faellt statt zu steigen
  for (const p of paramsWith(form, 'slope')) add(flip(p.id), 'slopeSign');
  // 4: Oeffnungsrichtung / Spiegelung
  for (const p of paramsWith(form, 'stretch')) add(flip(p.id), 'sign');
  // 5: Kehrwert des Streckfaktors (Streckung und Stauchung verwechselt)
  for (const p of [...paramsWith(form, 'stretch'), ...paramsWith(form, 'freq'), ...paramsWith(form, 'base')]) {
    const v0 = correct[p.id];
    if (!Number.isFinite(v0) || Math.abs(v0) < 0.2 || Math.abs(Math.abs(v0) - 1) < 1e-9) continue;
    const v = Math.round((1 / v0) * 100) / 100;
    if (v >= (p.hardMin ?? -Infinity) && v <= (p.hardMax ?? Infinity)) {
      add({ ...correct, [p.id]: v }, 'reciprocal');
    }
  }
  // 6: zwei Parameter vertauscht - der Klassiker bei y = m\u00b7x + b
  const swappable = d.params.filter(p => ['slope', 'shiftY', 'shiftX', 'coef'].includes(p.role));
  for (let i = 0; i < swappable.length; i++) {
    for (let j = i + 1; j < swappable.length; j++) {
      const [p, q] = [swappable[i], swappable[j]];
      if (correct[p.id] === correct[q.id]) continue;
      const cand = { ...correct, [p.id]: correct[q.id], [q.id]: correct[p.id] };
      const inRange = (r, v) => v >= (r.hardMin ?? -Infinity) && v <= (r.hardMax ?? Infinity);
      if (inRange(p, correct[q.id]) && inRange(q, correct[p.id])) add(cand, 'swap');
    }
  }
  // 7: knapp daneben - trainiert genaues Ablesen
  for (const p of d.params) {
    const step = Math.max(p.step * 5, 1);
    const v = Math.round((correct[p.id] + step) * 100) / 100;
    if (v <= (p.hardMax ?? Infinity)) add({ ...correct, [p.id]: v }, 'offBy');
  }
  return out;
}

function makeDistractors(form, correct, n = 3) {
  const d = FUNCTIONS[form];
  const seen = new Set([d.rhs(correct)]);
  const out = [];

  const take = (values) => {
    const key = d.rhs(values);
    if (seen.has(key)) return false;
    // Zwei Wertesaetze koennen denselben Graphen erzeugen (a = 0 bei der
    // Parabel). Eine solche "falsche" Antwort waere nicht falsch.
    if (sameCurve(form, values, correct)) return false;
    // Streckfaktor oder Frequenz 0 ergibt eine Konstante wie "0·3ˣ + 1" -
    // kein sinnvoller Ablenker (entstand bei a = −1 durch "knapp daneben").
    if (d.params.some(p => ['stretch', 'freq', 'base'].includes(p.role) && values[p.id] === 0)) return false;
    seen.add(key);
    out.push(values);
    return true;
  };

  const cands = misconceptionCandidates(form, correct).sort(() => Math.random() - 0.5);
  for (const c of cands) {
    if (out.length >= n) break;
    take(c.values);
  }

  // Auffuellen, falls die Fehlvorstellungen nicht genug hergeben.
  let guard = 0;
  while (out.length < n && guard++ < 120) {
    const cand = { ...correct };
    const p = pick(d.params);
    const alt = (p.pool ?? [p.min, p.max]).filter(x => x !== correct[p.id]);
    if (!alt.length) continue;
    cand[p.id] = pick(alt);
    take(cand);
  }
  return out;
}

/** Liefern zwei Wertesaetze im sichtbaren Bereich praktisch denselben Graphen?
 *  Zehn Stuetzstellen genuegen; es geht nicht um einen Beweis, sondern darum,
 *  eine ununterscheidbare Antwortmoeglichkeit zu vermeiden. */
function sameCurve(form, a, b) {
  const d = FUNCTIONS[form];
  const v = viewFor(form);
  let checked = 0;
  for (let i = 0; i <= 10; i++) {
    const x = v.xMin + ((v.xMax - v.xMin) * i) / 10;
    const ya = d.f(x, a), yb = d.f(x, b);
    if (!Number.isFinite(ya) || !Number.isFinite(yb)) continue;
    checked++;
    if (Math.abs(ya - yb) > 1e-6 * Math.max(1, Math.abs(ya))) return false;
  }
  return checked > 0;
}

/* --------------------------------------------------------------------------
   Fehleranalyse - Text zu den Befunden aus diagnose.js
   --------------------------------------------------------------------------
   Die Analyse selbst steht in diagnose.js: sie ist frei von DOM und Sprache
   und laesst sich ohne Browser pruefen. Hier entsteht nur der Satz dazu.

   Frueher stand an dieser Stelle eine zweite, eigene diagnose(). Zwei
   Systeme, die dasselbe erkennen, driften auseinander - das hier ist die
   Anbindung an das gruendlichere.
   -------------------------------------------------------------------------- */

/** Ein einzelner Befund als Satz. */
function findingText(form, f) {
  const sym = (id) => host.symbolOf(id, form);
  const vars = { ...f.vars, s: sym(f.ids[0]), s2: f.ids[1] ? sym(f.ids[1]) : '' };
  return t('find.' + f.kind, vars);
}

/**
 * Vergleicht zwei Wertesaetze und benennt den Denkfehler.
 * Wird an drei Stellen gebraucht: beim Nachbauen, bei einer falsch
 * gewaehlten Kurve im Zuordnen und im Wettkampf.
 * Rueckgabe: fertiger Satz oder '' - der Aufrufer entscheidet ueber die
 * Anzeige. Hoechstens zwei Befunde, sonst wird aus der Rueckmeldung eine
 * Maengelliste, die niemand liest.
 */
function diagnose(form, chosen, correct) {
  if (!FUNCTIONS[form] || !chosen || !correct) return '';
  const res = MFE.diagnose?.analyseBuild(form, correct, chosen);
  if (!res || res.solved || !res.findings.length) return '';
  return res.findings.slice(0, 2).map(f => findingText(form, f)).join(' ');
}

const eqText = (form, v, name = 'f') => `${name}(x) = ${FUNCTIONS[form].rhs(v)}`;

/** Fuer reinen Text ohne setMath (PDF, Loesungen, Ergebnisliste): "3^x"
 *  ist Taschenrechner-Schreibweise und gehoert nicht aufs Arbeitsblatt. */
const plainMath = (s) => String(s ?? '').replace(/\^x\b/g, '\u02e3').replace(/\^2\b/g, '\u00b2').replace(/\^3\b/g, '\u00b3');

/** Zahl fuer das Loesungsblatt: hoechstens zwei Nachkommastellen, gerundete
 *  Werte mit "≈". 2,333333 hilft beim Korrigieren niemandem. */
function solNum(v) {
  const r = Math.round(v * 100) / 100;
  return Math.abs(v - r) > 1e-9 ? `\u2248 ${mfmt(r)}` : mfmt(r);
}

/** Kurzbeschreibung einer Aufgabe fuer die Liste im Editor. */
function taskLabel(task) {
  if (task.type === 'choice') return task.question;
  if (task.type === 'truefalse') return task.statement;
  if (task.type === 'value') return `${t('type.value')}: f(${mfmt(task.x0)})`;
  if (task.type === 'readoff') return `${t('type.readoff')}: ${t('poi.' + (task.what === 'yint' ? 'yint' : task.what))}`;
  return `${t('type.' + task.type)}: ${eqText(task.form, task.values)}`;
}

/* ==========================================================================
   5 · GEMEINSAME BAUSTEINE FUER EDITOR UND ABSPIELER
   ========================================================================== */
function makeBounds(form) {
  return Object.fromEntries(FUNCTIONS[form].params.map(p => [p.id, { min: p.min, max: p.max }]));
}
function defaultValues(form) {
  return Object.fromEntries(FUNCTIONS[form].params.map(p => [p.id, p.value]));
}

/** Achsenausschnitt fuer eine Aufgabe. Die Klasse bestimmt ihn mit: eine
 *  Exponentialkurve im Bereich -10 bis 10 ist nur ein senkrechter Strich,
 *  eine Sinuskurve braucht die pi-Teilung. */
const TASK_VIEW = {
  trig:        { xMin: -2 * Math.PI, xMax: 2 * Math.PI, yMin: -4, yMax: 4, piAxis: true },
  exponential: { xMin: -3, xMax: 5, yMin: -2, yMax: 12 },
  logarithm:   { xMin: -2, xMax: 10, yMin: -5, yMax: 5 },
  root:        { xMin: -3, xMax: 12, yMin: -3, yMax: 8 },
  rational:    { xMin: -8, xMax: 8, yMin: -8, yMax: 8 }
};
function viewFor(form) {
  const cat = FUNCTIONS[form]?.category;
  const base = TASK_VIEW[cat] ?? { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
  return { ...base, piAxis: !!FUNCTIONS[form]?.piAxis || !!base.piAxis };
}

const BLANK_OPTS = { helpers: false, roots: false, yint: false, vertex: false,
                     drag: false, intersections: false, derivative: false, tangent: false, trace: false };

function drawTaskGraph(graph, task, attempt, wrongValues, view) {
  if (!graph.measure()) return false;
  const curves = [];
  if (attempt) curves.push({ form: task.form, values: attempt, color: '--graph' });
  const scene = {
    curves: curves.length ? curves : [{ form: task.form, values: task.values, color: '--graph' }],
    activeIndex: 0,
    view: view ?? viewFor(task.form),
    opts: BLANK_OPTS,
    scale: host.scale()
  };
  if (attempt) scene.ghost = { form: task.form, values: task.values };
  /* Nach einer falschen Antwort die GEWAEHLTE Kurve dazuzeichnen. "Du hast
     nach rechts verschoben, richtig war links" sieht man in einer Sekunde
     und liest man in keinem Rueckmeldungstext. */
  else if (wrongValues) {
    scene.ghost = { form: task.form, values: wrongValues };
    scene.ghostLabel = t('quiz.yourAnswer');
  }
  drawScene(graph, scene);
  return true;
}

/* --------------------------------------------------------------------------
   Ausschnitt-Bedienung fuer Abspieler und Editor
   --------------------------------------------------------------------------
   Beide Canvas entstehen erst beim Anzeigen und werden bei jeder Aufgabe neu
   gebaut. Die Bedienung muss deshalb mitgebaut und beim Ersetzen wieder
   abgemeldet werden - sonst haengen nach zehn Aufgaben zehn Satz Zuhoerer an
   Elementen, die es nicht mehr gibt.

   Die Knoepfe stehen hier im Code statt im HTML, weil das Canvas selbst hier
   entsteht. Aussehen und Verhalten sind dieselben wie im Ueben-Reiter.
   -------------------------------------------------------------------------- */
const VIEW_ACTS = [['in', '+', 'btn.zoomIn'],
                   ['out', '\u2212', 'btn.zoomOut'],
                   ['home', '\u2302', 'btn.resetView']];

function attachViewControl(cv, { graph, base, get, set }) {
  if (!cv?.parentNode) return null;

  // Canvas in einen Rahmen setzen, damit die Knoepfe darauf liegen koennen.
  const wrap = document.createElement('div');
  wrap.className = 'canvas-with-view';
  cv.parentNode.insertBefore(wrap, cv);
  wrap.append(cv);

  const box = document.createElement('div');
  box.className = 'view-mini';
  for (const [act, glyph, key] of VIEW_ACTS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'map-btn';
    b.dataset.act = act;
    b.textContent = glyph;
    b.title = t(key);
    b.setAttribute('aria-label', t(key));   // die Zeichen sind nicht vorlesbar
    box.append(b);
  }
  wrap.append(box);

  const ctl = bindViewControl(cv, { graph, base, get, set, min: 0.2, max: 4, wheelKey: true });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (b) ctl.apply(b.dataset.act);
  });
  return ctl;
}

/* --------------------------------------------------------------------------
   Antwortkacheln
   Form UND Farbe, nicht nur ein Buchstabe: Kacheln lassen sich am Beamer und
   quer durch den Raum schneller ansprechen ("das Dreieck"). Traeger der
   Information ist die FORM - die Farbe ist Beiwerk, damit die Kacheln auch
   bei Farbfehlsichtigkeit unterscheidbar bleiben. Die Farben liegen bewusst
   in einer eigenen Palette (--opt1..4) und nicht bei den Parameterfarben:
   sonst lernen Schuelerinnen "blau = b".
   -------------------------------------------------------------------------- */
const OPT_SHAPES = ['\u25b2', '\u25a0', '\u25cf', '\u25c6', '\u2605', '\u2726'];

function optionButton(pos, text) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'quiz-opt';
  b.dataset.pos = String(pos);
  const mark = document.createElement('span');
  mark.className = 'opt-shape';
  mark.setAttribute('aria-hidden', 'true');
  mark.style.setProperty('--shape-color', `var(--opt${(pos % 4) + 1})`);
  mark.textContent = OPT_SHAPES[pos % OPT_SHAPES.length];
  const label = document.createElement('span');
  label.className = 'opt-text';
  setMath(label, text);
  b.append(mark, label);
  // Der Screenreader liest die Form nicht vor - er bekommt den Buchstaben.
  b.setAttribute('aria-label', `${String.fromCharCode(65 + pos)}: ${text}`);
  return b;
}

/* --------------------------------------------------------------------------
   Stand pro Funktionsklasse
   Eine Punktzahl je Sitzung sagt wenig. Interessant ist, was ueber die Zeit
   sitzt. Bleibt auf dem Geraet, ohne Namen, ohne Konto.
   -------------------------------------------------------------------------- */
const PROGRESS_KEY = 'mfe:progress';

function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    for (const [cat, e] of Object.entries(raw)) {
      if (!Object.hasOwn(CATEGORY_FORMS, cat) || !e || typeof e !== 'object') continue;
      const n = Math.max(0, Math.min(Number(e.n) || 0, 1e6));
      const ok = Math.max(0, Math.min(Number(e.ok) || 0, n));
      const best = Math.max(0, Math.min(Number(e.best) || 0, 1e7));
      out[cat] = { n, ok, best };
    }
    return out;
  } catch { return {}; }
}

function saveProgress(data) {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(data)); return true; }
  catch { return false; }        // voller oder gesperrter Speicher: kein Grund fuer eine Meldung
}

/** Ergebnis einer Aufgabe vermerken. `ok` darf 0, 0.5 oder 1 sein. */
function noteResult(form, ok) {
  const cat = FUNCTIONS[form]?.category;
  if (!cat) return;
  const data = loadProgress();
  const e = data[cat] ?? (data[cat] = { n: 0, ok: 0, best: 0 });
  e.n += 1;
  e.ok += ok === true ? 1 : ok === 'half' ? 0.5 : Number(ok) || 0;
  e.ok = Math.round(e.ok * 2) / 2;
  saveProgress(data);
}

/** Bestmarke des Wettkampfs je Klasse. Gibt zurueck, ob sie neu ist. */
function noteBest(cat, points) {
  const data = loadProgress();
  const e = data[cat] ?? (data[cat] = { n: 0, ok: 0, best: 0 });
  if (points <= e.best) return false;
  e.best = points;
  saveProgress(data);
  return true;
}
const bestOf = (cat) => loadProgress()[cat]?.best ?? 0;
const SKILL_KEY = 'mfe:skills:v1';
function loadSkills() {
  try {
    const raw = JSON.parse(localStorage.getItem(SKILL_KEY) || '{}');
    const out = {};
    for (const [form, types] of Object.entries(raw || {})) {
      if (!Object.hasOwn(FUNCTIONS, form) || !types || typeof types !== 'object') continue;
      for (const type of RANDOM_TYPES) {
        const e = types[type];
        if (!e || !Number.isFinite(e.n) || !Number.isFinite(e.ok) || e.n <= 0) continue;
        const n = Math.min(10000, Math.max(1, Math.floor(e.n)));
        (out[form] ??= {})[type] = { n, ok: clamp(e.ok, 0, n) };
      }
    }
    return out;
  } catch { return {}; }
}
function noteSkill(form, type, mark) {
  if (!Object.hasOwn(FUNCTIONS, form) || !RANDOM_TYPES.includes(type)) return;
  const data = loadSkills(), e = (data[form] ??= {})[type] ??= { n: 0, ok: 0 };
  // Bounded history; half credit reflects a successful second attempt.
  if (e.n >= 100) { e.n *= 0.9; e.ok *= 0.9; e.n = Math.round(e.n); }
  e.n++; e.ok += mark === true ? 1 : mark === 'half' ? 0.5 : 0;
  try { localStorage.setItem(SKILL_KEY, JSON.stringify(data)); } catch {}
}
function resetProgress() { try { localStorage.removeItem(PROGRESS_KEY); localStorage.removeItem(SKILL_KEY); } catch {} }
function skillRows(data = loadSkills()) {
  const rows = [];
  for (const [form, types] of Object.entries(data)) {
    const cat = FUNCTIONS[form]?.category;
    if (!cat || !licence.has('cat.' + cat)) continue;
    for (const [type, e] of Object.entries(types)) rows.push({ form, cat, type, ...e });
  }
  return rows.sort((a,b) => a.ok/a.n - b.ok/b.n);
}
function renderSkills() {
  const box = $('#skill-list'); box.replaceChildren();
  const rows = skillRows();
  if (!rows.length) { const li = document.createElement('li'); li.textContent = t('quiz.progressNone'); box.append(li); }
  for (const e of rows) {
    const li = document.createElement('li');
    li.textContent = `${t('cat.'+e.cat)} · ${plainMath(eqText(e.form, defaultValues(e.form)))} · ${t('type.'+e.type)} · ${Math.round(100*e.ok/e.n)}% (${e.n})`;
    box.append(li);
  }
  $('#skill-recommend').textContent = rows.length ? t('adaptive.recommend', { cat: t('cat.'+rows[0].cat), type: t('type.'+rows[0].type) }) : t('adaptive.new');
}
function taskKey(task) {
  return JSON.stringify([task.type,task.form,task.values,task.x0,task.what,task.statement]);
}
function adaptiveQuiz(category, count=10, data=loadSkills()) {
  count=clamp(Math.round(Number(count)||10),1,MAX_TASKS);
  const cats = category ? [category] : Object.keys(CATEGORY_FORMS);
  const forms = cats.filter(c=>Object.hasOwn(CATEGORY_FORMS,c) && licence.has('cat.'+c)).flatMap(c=>CATEGORY_FORMS[c] || []);
  const types = licence.has('practice') ? RANDOM_TYPES : ['match','value'];
  const candidates = forms.flatMap(form=>types.map(type=>({form,type, weight: 0.25 + 2*(1-(data[form]?.[type]?.ok ?? 1)/( (data[form]?.[type]?.n ?? 0)+2))})));
  if (!candidates.length) return null;
  const tasks=[], seen=new Set();
  for(let tries=0; tasks.length<count && tries<count*100; tries++) {
    let x=Math.random()*candidates.reduce((a,c)=>a+c.weight,0);
    const c=candidates.find(c=>(x-=c.weight)<0) || candidates.at(-1);
    const e=data[c.form]?.[c.type];
    const difficulty=e?.n>=4 && e.ok/e.n>=0.8 ? 'advanced' : e?.n>=4 && e.ok/e.n<0.5 ? 'easy' : 'normal';
    const task=randomTask(c.type,c.form,difficulty);
    if(task && !seen.has(taskKey(task))) {seen.add(taskKey(task));tasks.push(task);}
  }
  return tasks.length===count ? {id:uid(),title:t('adaptive.title'),created:Date.now(),tasks} : null;
}

/* Die Formen, die in der aktuellen Ausgabe zur Verfuegung stehen. */
function allowedForms() {
  const out = [];
  for (const [cat, forms] of Object.entries(CATEGORY_FORMS)) {
    if (!licence.has('cat.' + cat)) continue;
    out.push(...forms);
  }
  return out;
}

/* ==========================================================================
   6 · EDITOR
   ========================================================================== */
const builder = { quiz: null, editing: -1, draft: null, ctx: null, graph: null,
                  view: null, viewCtl: null };

function newQuiz() {
  return { id: uid(), title: '', created: Date.now(), tasks: [] };
}

function openBuilder(id) {
  if (!licence.has('quizBuilder')) { proHint(); return; }
  builder.quiz = id ? getQuiz(id) : newQuiz();
  if (!builder.quiz) builder.quiz = newQuiz();
  builder.editing = -1;
  builder.draft = null;
  $('#builder-title').value = builder.quiz.title;
  renderBuilder();
  host.showScreen('builder');
}

function renderBuilder() {
  const list = $('#builder-tasks');
  list.replaceChildren();

  if (!builder.quiz.tasks.length) {
    const p = document.createElement('p');
    p.className = 'empty-note';
    p.textContent = t('quiz.noTasks');
    list.append(p);
  }

  builder.quiz.tasks.forEach((task, i) => {
    const row = document.createElement('div');
    row.className = 'task-row';

    const n = document.createElement('span');
    n.className = 'task-no';
    n.textContent = String(i + 1);

    const label = document.createElement('span');
    label.className = 'task-label';
    label.textContent = plainMath(taskLabel(task));

    const kind = document.createElement('span');
    kind.className = 'task-kind';
    kind.textContent = t('type.' + task.type);

    const actions = document.createElement('div');
    actions.className = 'task-actions';
    for (const [act, glyph, key] of [
      ['up', '\u2191', 'quiz.moveUp'], ['down', '\u2193', 'quiz.moveDown'],
      ['edit', '\u270e', 'quiz.editTask'], ['del', '\u2715', 'quiz.delTask']
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'icon-btn small';
      b.dataset.act = act;
      b.dataset.index = String(i);
      b.textContent = glyph;
      b.setAttribute('aria-label', t(key));
      actions.append(b);
    }

    const main = document.createElement('div');
    main.className = 'task-main';
    main.append(kind, label);
    row.append(n, main, actions);
    list.append(row);
  });

  $('#builder-count').textContent = t('quiz.taskCount', { n: builder.quiz.tasks.length });
  $('#builder-editor').hidden = builder.draft === null;
  $('#btn-builder-save').disabled = builder.quiz.tasks.length === 0;
}

/** Startwerte einer neuen Aufgabe: was gerade im Explorer steht, sofern die
 *  Ausgabe diese Funktionsklasse ueberhaupt erlaubt. */
function draftDefaults(type) {
  const ex = host.explorer();
  const forms = allowedForms();
  const form = ex && forms.includes(ex.form) ? ex.form : (forms[0] || 'linear');
  const values = ex && form === ex.form ? { ...ex.values } : defaultValues(form);
  const draft = { type, form, values };
  if (type === 'value') draft.x0 = 2;
  if (type === 'readoff') draft.what = FUNCTIONS[form].vertex ? 'vertex' : 'yint';
  if (type === 'truefalse') { draft.statement = ''; draft.answer = true; }
  if (type === 'choice') { draft.question = ''; draft.options = ['', '']; draft.correct = 0; }
  return draft;
}

function startTask(type, index = -1) {
  builder.editing = index;
  // Beim Bearbeiten den gespeicherten Ausschnitt der Aufgabe uebernehmen,
  // bei einer neuen Aufgabe den Standard - sonst schleppt man den Zoom der
  // vorherigen Aufgabe mit.
  builder.view = (index >= 0 ? builder.quiz?.tasks?.[index]?.view : null) ?? null;
  builder.draft = index >= 0
    ? JSON.parse(JSON.stringify(builder.quiz.tasks[index]))
    : draftDefaults(type);
  renderEditor();
  renderBuilder();
  $('#builder-editor').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function renderEditor() {
  const d = builder.draft;
  const box = $('#editor-body');
  box.replaceChildren();
  if (!d) return;

  $('#editor-heading').textContent =
    builder.editing >= 0 ? t('quiz.editTask') : t('quiz.newTask');

  // Typ
  box.append(field(t('quiz.taskType'), selectEl(
    'editor-type',
    TYPES.map(ty => [ty, t('type.' + ty)]),
    d.type,
    (v) => { builder.view = null; builder.draft = draftDefaults(v); renderEditor(); }
  )));

  if (GRAPH_TYPES.has(d.type)) {
    const forms = allowedForms();
    box.append(field(t('lbl.form'), selectEl(
      'editor-form',
      forms.map(f => [f, t('form.' + f)]),
      d.form,
      (v) => {
        d.form = v;
        d.values = defaultValues(v);
        if (d.type === 'readoff' && d.what === 'vertex' && !FUNCTIONS[v].vertex) d.what = 'yint';
        renderEditor();
      }
    )));

    // Vorschau
    const stage = document.createElement('div');
    stage.className = 'editor-preview';
    const cv = document.createElement('canvas');
    cv.id = 'editor-canvas';
    cv.className = 'graph-canvas short';
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', t('a11y.previewCanvas'));
    stage.append(cv);
    box.append(stage);

    const eq = document.createElement('p');
    eq.className = 'editor-eq';
    eq.id = 'editor-eq';
    setMath(eq, eqText(d.form, d.values));
    box.append(eq);

    // Regler
    const sliders = document.createElement('div');
    sliders.className = 'sliders compact';
    sliders.id = 'editor-sliders';
    box.append(sliders);

    builder.ctx = {
      form: d.form, values: d.values, bounds: makeBounds(d.form),
      prefix: 'ed-', play: false,
      symbolOf: host.symbolOf,
      onChange: () => {
        setMath($('#editor-eq'), eqText(d.form, d.values));
        drawEditorPreview();
      }
    };
    renderSliderGroup(sliders, builder.ctx);

    const take = document.createElement('button');
    take.type = 'button';
    take.className = 'btn-ghost';
    take.id = 'btn-take-explorer';
    take.textContent = t('quiz.fromExplorer');
    box.append(take);
  }

  if (d.type === 'value') {
    box.append(field(t('quiz.atX'), textEl('editor-x0', fmt(d.x0, 4), (v) => {
      const n = parseLoose(v, NaN);
      if (Number.isFinite(n)) d.x0 = n;
    })));
  }

  if (d.type === 'readoff') {
    const opts = [['yint', t('poi.yint')], ['root', t('poi.root')]];
    if (FUNCTIONS[d.form].vertex) opts.push(['vertex', t('poi.vertex')]);
    box.append(field(t('quiz.readWhat'), selectEl('editor-what', opts, d.what, (v) => { d.what = v; })));
  }

  if (d.type === 'truefalse') {
    box.append(field(t('quiz.statement'), textEl('editor-statement', d.statement, (v) => { d.statement = v; })));
    box.append(field(t('quiz.correctAnswer'), selectEl(
      'editor-tf', [['true', t('quiz.true')], ['false', t('quiz.false')]],
      String(d.answer), (v) => { d.answer = v === 'true'; }
    )));
  }

  if (d.type === 'choice') {
    box.append(field(t('quiz.question'), textEl('editor-question', d.question, (v) => { d.question = v; })));
    const wrap = document.createElement('div');
    wrap.className = 'choice-editor';
    d.options.forEach((opt, i) => {
      const row = document.createElement('div');
      row.className = 'choice-row';
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'editor-correct';
      radio.checked = d.correct === i;
      radio.setAttribute('aria-label', t('quiz.markCorrect'));
      radio.addEventListener('change', () => { d.correct = i; });
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.value = opt;
      inp.maxLength = MAX_TEXT;
      inp.setAttribute('aria-label', t('quiz.option', { n: i + 1 }));
      inp.addEventListener('input', () => { d.options[i] = inp.value; });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn small';
      del.textContent = '\u2715';
      del.setAttribute('aria-label', t('quiz.delOption'));
      del.disabled = d.options.length <= 2;
      del.addEventListener('click', () => {
        d.options.splice(i, 1);
        if (d.correct >= d.options.length) d.correct = d.options.length - 1;
        renderEditor();
      });
      row.append(radio, inp, del);
      wrap.append(row);
    });
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'btn-ghost';
    add.textContent = t('quiz.addOption');
    add.disabled = d.options.length >= MAX_OPTIONS;
    add.addEventListener('click', () => { d.options.push(''); renderEditor(); });
    wrap.append(add);
    box.append(field(t('quiz.answers'), wrap));
  }

  if (GRAPH_TYPES.has(d.type)) requestAnimationFrame(drawEditorPreview);
}

function drawEditorPreview() {
  const cv = $('#editor-canvas');
  if (!cv || !builder.draft) return;
  if (!builder.graph || builder.graph.canvas !== cv) {
    builder.graph = new Graph(cv);
    builder.viewCtl?.destroy();
    builder.viewCtl = attachViewControl(cv, {
      graph: () => builder.graph,
      base: () => viewFor(builder.draft.form),
      get: () => builder.view,
      set: (v) => { builder.view = v; drawEditorPreview(); }
    });
  }
  drawTaskGraph(builder.graph, builder.draft, null, null, builder.view);
}

/* Kleine Bauhelfer, damit der Editor nicht in innerHTML endet. */
function field(labelText, control) {
  const row = document.createElement('div');
  row.className = 'form-row';
  const l = document.createElement('label');
  l.textContent = labelText;
  if (control.id) l.htmlFor = control.id;
  row.append(l, control);
  return row;
}
function selectEl(id, pairs, value, onChange) {
  const s = document.createElement('select');
  s.id = id;
  for (const [v, label] of pairs) {
    const o = document.createElement('option');
    o.value = v; o.textContent = label; o.selected = String(v) === String(value);
    s.append(o);
  }
  s.addEventListener('change', () => onChange(s.value));
  return s;
}
function textEl(id, value, onInput) {
  const i = document.createElement('input');
  i.type = 'text';
  i.id = id;
  i.value = value ?? '';
  i.maxLength = MAX_TEXT;
  i.autocomplete = 'off';
  i.addEventListener('input', () => onInput(i.value));
  return i;
}

function commitTask() {
  const d = builder.draft;
  if (!d) return;
  // Haeufigster Stolperstein: eine Stelle ausserhalb des Definitionsbereichs.
  // Vorher wurde die Aufgabe kommentarlos abgelehnt und niemand wusste,
  // warum - bei Wurzel, Logarithmus, Hyperbel und Tangens passiert das leicht.
  if (d.type === 'value' && !Number.isFinite(FUNCTIONS[d.form]?.f(d.x0, d.values))) {
    toast(t('quiz.xOutside', { x: mfmt(d.x0) }));
    return;
  }
  const prepared = { ...d };
  /* Was die Lehrkraft in der Vorschau sieht, bekommt der Schueler. Weicht
     der Ausschnitt nicht vom Standard ab, verwirft sanitizeView ihn wieder -
     dann bleibt das Quiz im alten, kleineren Format. */
  if (builder.view) prepared.view = builder.view;
  if (d.type === 'match') prepared.options = makeDistractors(d.form, d.values, 3);
  const clean = sanitizeTask(prepared);
  if (!clean) { toast(t('quiz.taskIncomplete')); return; }
  /* Ohne offenes Quiz gibt es nichts zu speichern. Bisher schlug hier ein
     Zugriff auf null fehl - erreichbar, wenn der Editor ohne vorher
     angelegtes Quiz sichtbar wird. Lieber still zurueck als ein Absturz,
     der die ganze Seite lahmlegt. */
  if (!builder.quiz) { builder.draft = null; builder.editing = -1; return; }
  if (builder.editing >= 0) builder.quiz.tasks[builder.editing] = clean;
  else {
    if (builder.quiz.tasks.length >= MAX_TASKS) { toast(t('quiz.taskLimit', { n: MAX_TASKS })); return; }
    builder.quiz.tasks.push(clean);
  }
  builder.draft = null;
  builder.editing = -1;
  renderBuilder();
}

function saveQuiz() {
  builder.quiz.title = $('#builder-title').value.trim().slice(0, MAX_TITLE) || t('quiz.untitled');
  const clean = sanitizeQuiz(builder.quiz);
  if (!clean) { toast(t('quiz.needTask')); return; }
  clean.id = builder.quiz.id;
  if (upsert(clean)) {
    toast(t('quiz.saved'));
    openList();
  }
}

/* ==========================================================================
   7 · LISTE
   ========================================================================== */
let teacherDraft = null;
function openTeacher() {
  if (!licence.has('quizBuilder') || !licence.has('randomQuiz')) { proHint(); return; }
  const sel = $('#teacher-category'); sel.replaceChildren();
  for (const cat of Object.keys(CATEGORY_FORMS)) {
    if (!licence.has('cat.' + cat)) continue;
    const o = document.createElement('option'); o.value = cat; o.textContent = t('cat.' + cat); sel.append(o);
  }
  teacherDraft = null; $('#teacher-preview').hidden = true; $('#teacher-settings').open=true; host.showScreen('teacher');
}
function generateTeacher() {
  const cat = $('#teacher-category').value;
  if (!licence.has('quizBuilder') || !licence.has('randomQuiz') || !licence.has('cat.' + cat)) { proHint(); return; }
  const count = clamp(Math.round(Number($('#teacher-count').value) || 10), 3, MAX_TASKS);
  teacherDraft = buildRandomQuiz(cat, count, QUIZ_PRESETS[$('#teacher-level').value] || QUIZ_PRESETS.mixed, $('#teacher-difficulty').value);
  $('#teacher-preview').hidden = !teacherDraft;
  if (!teacherDraft) { toast(t('quiz.rndFail')); return; }
  teacherDraft.title = cleanText($('#teacher-name').value, MAX_TITLE) || teacherDraft.title;
  $('#teacher-preview-title').textContent = teacherDraft.title;
  const list = $('#teacher-preview-list'); list.replaceChildren();
  for (const row of worksheetRows(teacherDraft)) { const li = document.createElement('li'); li.textContent = row.question; list.append(li); }
  $('#teacher-settings').open=false;
  $('#teacher-preview-title').focus({preventScroll:true});
  $('#teacher-preview').scrollIntoView?.({block:'nearest'});
}
function openList() {
  $('#random-panel').hidden = true;
  host.showScreen('quizzes');
  renderList();
}

/* Teacher worksheets: independent student and answer documents, no network. */
function worksheetRows(quiz) {
  return quiz.tasks.map(task => {
    const equation = task.form ? eqText(task.form, task.values) : '';
    const d = FUNCTIONS[task.form];
    let question = '', answer = '', options = [], graph = false;
    switch (task.type) {
      case 'choice': question = task.question; options = task.options; answer = options[task.correct]; break;
      case 'match': question = t('teacher.match'); graph = true;
        options = [task.values, ...task.options].map(v => eqText(task.form, v));
        answer = equation;
        // Shuffle without mutating the saved quiz.
        for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
        break;
      case 'build': question = t('teacher.build'); graph = true; answer = equation; break;
      case 'value': question = `${equation} — ${t('teacher.calculate')} f(${mfmt(task.x0)})`;
        answer = `f(${mfmt(task.x0)}) ${(() => { const s = solNum(d.f(task.x0, task.values)); return s.startsWith('\u2248') ? s : '= ' + s; })()}`; break;
      case 'truefalse': question = task.statement; options = [t('quiz.true'), t('quiz.false')]; graph = true;
        answer = t(task.answer ? 'quiz.true' : 'quiz.false'); break;
      case 'readoff': question = `${t('teacher.read')} ${t('poi.' + task.what)}`; graph = true;
        if (task.what === 'yint') { const y = d.f(0, task.values); answer = Number.isFinite(y) ? solNum(y) : t('teacher.undefined'); }
        else if (task.what === 'vertex') { const v = d.vertex?.(task.values); answer = v ? `(${solNum(v.x)} | ${solNum(v.y)})` : t('teacher.undefined'); }
        else { const v = task.view || viewFor(task.form); const roots = findZeros(x => d.f(x, task.values), v.xMin, v.xMax); answer = roots.length ? roots.map(x => solNum(x)).join('; ') : t('quiz.noRoot'); }
        break;
      default: throw new Error('Unsupported worksheet task');
    }
    return { question: plainMath(question), answer: plainMath(answer), options: options.map(plainMath), graph, task };
  });
}
const escapeWorksheet = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function worksheetHtml(quiz, solutions, imageFor = () => '') {
  const e = escapeWorksheet;
  const title = `${quiz.title} – ${t(solutions ? 'teacher.solutions' : 'teacher.sheet')}`;
  const rows = worksheetRows(quiz).map((r, i) => {
    const image = !solutions && r.graph ? imageFor(r.task) : '';
    if (!solutions && r.graph && !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image)) throw new Error('Missing graph');
    return `<section><h2>${i + 1}. ${e(solutions ? t('teacher.answer') : r.question)}</h2>${solutions ? `<p>${e(r.answer)}</p>` : `${image ? `<img alt="${e(t('a11y.canvas'))}" src="${image}">` : ''}${r.options.length ? `<ul>${r.options.map(o => `<li>□ ${e(o)}</li>`).join('')}</ul>` : '<div class="lines"></div>'}`}</section>`;
  }).join('');
  return `<!doctype html><html lang="${MFE.i18n.lang === 'en' ? 'en' : 'de'}"><meta charset="utf-8"><title>${e(title)}</title><style>@page{size:A4;margin:16mm}body{font:15px system-ui,sans-serif;color:#111;max-width:180mm;margin:auto;padding:12px}h1{font-size:23px}h2{font-size:16px}section{break-inside:avoid;border-top:1px solid #bbb;padding:8px 0}img{width:100%;max-width:105mm;display:block}ul{list-style:none;padding-left:0}.lines{height:45px;border-bottom:1px solid #bbb}footer{margin-top:20px;font-size:12px}</style><h1>${e(title)}</h1>${solutions ? '' : `<p>${e(t('print.name'))} ____________________ &nbsp; ${e(t('print.date'))} __________</p>`}<p>${e(t('teacher.round'))}</p>${rows}<footer>MathFunctions Explorer</footer></html>`;
}
// A4 PDF made locally from high-resolution page canvases. No external library,
// no print dialog required, and no user content interpreted as markup.
function pdfFromJpegs(pages) {
  if (!pages.length) throw new Error('Empty PDF');
  const encoder = new TextEncoder(), chunks = [], offsets = [0]; let length=0;
  const put = data => { const bytes=typeof data==='string'?encoder.encode(data):data; chunks.push(bytes); length+=bytes.length; };
  const object = (id, body, bytes) => {
    offsets[id]=length; put(`${id} 0 obj\n${body}`);
    if(bytes) { put('\nstream\n'); put(bytes); put('\nendstream'); }
    put('\nendobj\n');
  };
  put('%PDF-1.4\n');
  object(1,'<< /Type /Catalog /Pages 2 0 R >>');
  object(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`);
  for(const [i,p] of pages.entries()) {
    if(!Number.isInteger(p.width)||!Number.isInteger(p.height)||p.width<1||p.height<1||p.bytes[0]!==255||p.bytes[1]!==216) throw new Error('Invalid JPEG');
    const id=3+i*3;
    object(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);
    object(id+1,`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>`,p.bytes);
    const drawing=encoder.encode('q 595.28 0 0 841.89 0 0 cm /Im0 Do Q');
    object(id+2,`<< /Length ${drawing.length} >>`,drawing);
  }
  const xref=length; put(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for(const offset of offsets.slice(1)) put(`${String(offset).padStart(10,'0')} 00000 n \n`);
  put(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks,{type:'application/pdf'});
}
function worksheetPdf(quiz, solutions) {
  const W=1240,H=1754,M=92, right=W-M, bottom=H-105, pages=[];
  let canvas,ctx,y,page=0;
  const font=(size=29,bold=false)=>{ctx.font=`${bold?'600':'400'} ${size}px system-ui, sans-serif`;};
  function lines(text,width) {
    const result=[]; let current='';
    for(const word of String(text).split(/\s+/)) {
      if(current && ctx.measureText(current+' '+word).width>width) { result.push(current); current=''; }
      if(ctx.measureText(word).width>width) {
        if(current) {result.push(current);current='';}
        let piece=''; for(const ch of word) {if(piece&&ctx.measureText(piece+ch).width>width){result.push(piece);piece='';}piece+=ch;} current=piece;
      } else current+=(current?' ':'')+word;
    }
    if(current)result.push(current);return result.length?result:[''];
  }
  function savePage(){
    font(22);ctx.fillStyle='#444';ctx.fillText(`MathFunctions Explorer  ·  ${page}`,M,H-55);
    const data=canvas.toDataURL('image/jpeg',0.92).split(',')[1];
    pages.push({width:W,height:H,bytes:Uint8Array.from(atob(data),c=>c.charCodeAt(0))});
    canvas.width=1;canvas.height=1;
  }
  function newPage(){
    if(canvas)savePage(); page++;
    canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
    ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.fillStyle='#111';
    y=M;font(36,true);for(const l of lines(`${quiz.title} – ${t(solutions?'teacher.solutions':'teacher.sheet')}`,right-M)){ctx.fillText(l,M,y);y+=43;}
    if(!solutions && page===1){font(26);ctx.fillText(`${t('print.name')} _____________________    ${t('print.date')} __________`,M,y+10);y+=52;}
    font(24);ctx.fillText(t('teacher.round'),M,y);y+=45;
  }
  function ensure(height){if(y+height>bottom)newPage();}
  function write(text, size=29,bold=false,indent=0){font(size,bold);const wrapped=lines(text,right-M-indent);for(const l of wrapped){ensure(size+12);font(size,bold);ctx.fillStyle='#111';ctx.fillText(l,M+indent,y);y+=size+12;}}
  newPage();
  for(const [i,row] of worksheetRows(quiz).entries()){
    const title=`${i+1}. ${solutions?t('teacher.answer'):row.question}`;
    font(30,true);const heading=lines(title,right-M).length*42;
    // Avoid separating the task heading from its graph on different pages.
    // Ueberschrift, Graph und Ankreuzfelder gehoeren auf dieselbe Seite -
    // vorher landeten die letzten Antworten einer Aufgabe auf der naechsten.
    ensure(solutions ? heading+60 : heading+(row.graph?430:0)+(row.options.length?row.options.length*42:72)+20);
    ctx.strokeStyle='#bbb';ctx.beginPath();ctx.moveTo(M,y-34);ctx.lineTo(right,y-34);ctx.stroke();
    write(title,30,true);
    if(solutions)write(row.answer,29,false,15);
    else {
      if(row.graph){
        const cv=document.createElement('canvas'),g=new Graph(cv);g.bg='#fff';g.setSize(640,380,1);
        drawScene(g,{curves:[{form:row.task.form,values:row.task.values,color:'--graph'}],activeIndex:0,view:row.task.view||viewFor(row.task.form),opts:BLANK_OPTS,scale:1});
        ensure(390);ctx.drawImage(cv,M,y,640,380);y+=380+50; // fillText setzt auf die Grundlinie: Abstand fuer die erste Zeilecv.width=1;cv.height=1;
      }
      for(const opt of row.options)write(`□  ${opt}`,28,false,15);
      if(!row.options.length){ensure(72);y+=45;ctx.strokeStyle='#aaa';ctx.beginPath();ctx.moveTo(M,y);ctx.lineTo(right,y);ctx.stroke();y+=20;}
    }
    y+=28;
  }
  savePage();return pdfFromJpegs(pages);
}
function exportWorksheet(quiz, solutions) {
  if (!licence.has('quizBuilder') || !licence.has('export')) { proHint(); return; }
  const root = document.documentElement, previous = root.getAttribute('data-theme');
  try {
    root.setAttribute('data-theme', 'light'); MFE.colors.clear();
    const pdf = worksheetPdf(quiz, solutions);
    MFE.ui.saveFile(pdf, solutions ? 'MFE-Loesungen.pdf' : 'MFE-Arbeitsblatt.pdf', 'application/pdf');
  } catch (err) { console.warn('[worksheet]', err); toast(t('msg.exportFail')); }
  finally { if (previous === null) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', previous); MFE.colors.clear(); }
}

function renderList() {
  const box = $('#quiz-list');
  box.replaceChildren();
  const list = loadAll();

  if (!list.length) {
    const p = document.createElement('p');
    p.className = 'empty-note';
    p.textContent = t('quiz.noQuizzes');
    box.append(p);
    return;
  }

  for (const q of list) {
    const card = document.createElement('article');
    card.className = 'quiz-card';

    const h = document.createElement('h3');
    h.textContent = q.title;

    const meta = document.createElement('p');
    meta.className = 'quiz-meta';
    meta.textContent = t('quiz.taskCount', { n: q.tasks.length });

    const row = document.createElement('div');
    row.className = 'action-row';
    for (const [act, key, cls] of [
      ['play', 'quiz.start', 'btn-primary'],
      ['edit', 'quiz.edit', 'btn-secondary'],
      ['share', 'quiz.share', 'btn-secondary'],
      ['worksheet', 'teacher.sheet', 'btn-secondary'],
      ['solutions', 'teacher.solutions', 'btn-secondary'],
      ['del', 'quiz.delete', 'btn-ghost']
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.dataset.act = act;
      b.dataset.id = q.id;
      b.textContent = t(key);
      row.append(b);
    }

    card.append(h, meta, row);
    box.append(card);
  }
}

/* ==========================================================================
   8 · ABSPIELER
   ========================================================================== */
/* attempt: 0 = erster Versuch, 1 = zweiter. wrongValues haelt die zuerst
   gewaehlte falsche Kurve fest, damit sie im Graphen gezeigt werden kann. */
const player = { quiz: null, index: 0, score: 0, marks: [], locked: false,
                 order: [], ctx: null, graph: null, attempt: 0, wrongValues: null,
                 view: null, viewCtl: null };

/** Punktzahl kann durch den zweiten Versuch halb sein. */
const scoreText = (v) => fmt(Math.round(v * 2) / 2, 1);

let examInterval = null;
function examExpired() { if (player.exam && player.deadline && Date.now() >= player.deadline) { showSummary(); return true; } return false; }
function stopExamTimer() { if(examInterval!==null) clearInterval(examInterval); examInterval=null; }
function onScreen(which) { if(which!=='play') stopExamTimer(); else if(!player.starting && player.exam && !player.completed && player.deadline) runExamTimer(); }
function runExamTimer() {
  stopExamTimer();
  const tick = () => {
    const left=Math.max(0,Math.ceil((player.deadline-Date.now())/1000));
    $('#play-timer').textContent=`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;
    if (!left && !player.completed) showSummary();
  };
  examInterval=setInterval(tick,250); tick();
}
function startQuiz(quiz, exam = false, minutes = 0) {
  if (!quiz || !quiz.tasks.length) { toast(t('quiz.needTask')); return; }
  stopExamTimer();
  player.exam = !!exam;
  player.returnToPractice=false; player.returnToTeacher=false;
  player.completed = false;
  player.minutes = exam ? clamp(Number(minutes)||0,0,120) : 0;
  player.deadline = player.minutes ? Date.now()+player.minutes*60000 : 0;
  $('#play-timer').hidden = !player.deadline;
  $('#play-score').parentElement.hidden = player.exam;
  player.quiz = quiz;
  player.index = 0;
  player.score = 0;
  player.marks = [];        // pro Aufgabe: true = richtig
  for (const id of ['#btn-play-again', '#btn-play-wrong', '#btn-play-copy']) {
    const b = $(id); if (b) b.hidden = true;
  }
  $('#btn-play-again').hidden = true;
  $('#btn-play-copy').hidden = true;
  player.starting=true;
  host.showScreen('play');
  $('#play-title').textContent = quiz.title;
  renderTask();
  player.starting=false;
  if(player.deadline) runExamTimer();
}

function renderTask() {
  const task = player.quiz.tasks[player.index];
  const body = $('#play-body');
  body.replaceChildren();
  player.locked = false;
  player.ctx = null;
  player.attempt = 0;
  player.wrongValues = null;
  player.view = null;                     // jede Aufgabe faengt beim Standard an
  // Der alte Rahmen samt Zuhoerern verschwindet mit dem Neuaufbau des Koerpers.
  player.viewCtl?.destroy();
  player.viewCtl = null;

  $('#play-progress').textContent =
    t('quiz.progress', { i: player.index + 1, n: player.quiz.tasks.length });
  $('#play-score').textContent = scoreText(player.score);
  const fb = $('#play-feedback');
  fb.textContent = ''; fb.className = 'feedback';
  $('#btn-play-check').hidden = false;
  $('#btn-play-check').disabled = false;
  $('#btn-play-next').hidden = true;
  $('#btn-play-next').textContent =
    player.index + 1 < player.quiz.tasks.length ? t('btn.nextQuiz') : t('quiz.finish');

  const prompt = document.createElement('p');
  prompt.className = 'play-prompt';
  body.append(prompt);

  if (GRAPH_TYPES.has(task.type)) {
    const cv = document.createElement('canvas');
    cv.id = 'play-canvas';
    cv.className = 'graph-canvas short';
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', t('a11y.quizCanvas'));
    body.append(cv);
  }

  if (task.type === 'match') {
    prompt.textContent = t('quiz.title');
    // Reihenfolge pro Durchgang mischen, aber die richtige Antwort merken.
    const all = [task.values, ...task.options];
    player.order = all.map((_, i) => i).sort(() => Math.random() - 0.5);
    const grid = document.createElement('div');
    grid.className = 'options-grid';
    player.order.forEach((srcIndex, pos) => {
      grid.append(optionButton(pos, eqText(task.form, all[srcIndex])));
    });
    body.append(grid);
    $('#btn-play-check').hidden = true;      // Antwort ist der Klick selbst
  }

  if (task.type === 'build') {
    prompt.textContent = t('build.title');
    const sliders = document.createElement('div');
    sliders.className = 'sliders compact';
    body.append(sliders);
    player.ctx = {
      form: task.form, values: defaultValues(task.form), bounds: makeBounds(task.form),
      prefix: 'pl-', play: false, symbolOf: host.symbolOf,
      onChange: () => drawPlayGraph()
    };
    renderSliderGroup(sliders, player.ctx);
  }

  if (task.type === 'value') {
    setMath(prompt, `${eqText(task.form, task.values)} \u2014 ${t('quiz.computeAt', { x: mfmt(task.x0) })}`);
    body.append(answerField('play-answer', t('quiz.yourAnswer')));
  }

  if (task.type === 'readoff') {
    prompt.textContent = t('quiz.readPrompt', { what: t('poi.' + task.what) });
    if (task.what === 'vertex') {
      const pair = document.createElement('div');
      pair.className = 'answer-pair';
      pair.append(answerField('play-answer', 'x'), answerField('play-answer-2', 'y'));
      body.append(pair);
    } else {
      body.append(answerField('play-answer', t('quiz.yourAnswer')));
    }
  }

  if (task.type === 'truefalse') {
    setMath(prompt, task.statement);
    const grid = document.createElement('div');
    grid.className = 'options-grid two';
    for (const [val, key] of [['true', 'quiz.true'], ['false', 'quiz.false']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'quiz-opt is-text';
      b.dataset.tf = val;
      b.textContent = t(key);
      grid.append(b);
    }
    body.append(grid);
    $('#btn-play-check').hidden = true;
  }

  if (task.type === 'choice') {
    setMath(prompt, task.question);
    player.order = task.options.map((_, i) => i).sort(() => Math.random() - 0.5);
    const grid = document.createElement('div');
    grid.className = 'options-grid';
    player.order.forEach((srcIndex, pos) => {
      grid.append(optionButton(pos, task.options[srcIndex]));
    });
    body.append(grid);
    $('#btn-play-check').hidden = true;
  }

  if (GRAPH_TYPES.has(task.type)) requestAnimationFrame(drawPlayGraph);
}

function answerField(id, label) {
  const wrap = document.createElement('div');
  wrap.className = 'form-row';
  const l = document.createElement('label');
  l.htmlFor = id;
  l.textContent = label;
  const i = document.createElement('input');
  i.type = 'text';
  i.inputMode = 'decimal';
  i.id = id;
  i.autocomplete = 'off';
  i.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !player.locked) { e.preventDefault(); checkAnswer(); }
  });
  wrap.append(l, i);
  return wrap;
}

function drawPlayGraph() {
  const cv = $('#play-canvas');
  if (!cv || !player.quiz) return;
  const task = player.quiz.tasks[player.index];
  if (!player.graph || player.graph.canvas !== cv) {
    player.graph = new Graph(cv);
    player.viewCtl?.destroy();
    player.viewCtl = attachViewControl(cv, {
      graph: () => player.graph,
      // Hat die Lehrkraft einen Ausschnitt festgelegt, ist DAS der Standard:
      // der Haus-Knopf fuehrt dorthin zurueck, nicht zur Voreinstellung.
      base: () => task.view ?? viewFor(task.form),
      get: () => player.view,
      set: (v) => { player.view = v; drawPlayGraph(); }
    });
  }
  drawTaskGraph(player.graph, task, task.type === 'build' ? player.ctx?.values : null,
                player.wrongValues, player.view ?? task.view);
}

/** Toleranz beim Ablesen: grosszuegig genug fuer den Blick auf den Graphen,
 *  eng genug, dass Raten nicht reicht. */
const readTol = (target) => MFE.math.tolerance(target);

function checkAnswer() {
  if (player.locked || examExpired()) return;
  const task = player.quiz.tasks[player.index];
  let ok = false;
  let solution = '';
  let hint = '';

  if (task.type === 'value') {
    const target = FUNCTIONS[task.form].f(task.x0, task.values);
    const given = parseLoose($('#play-answer')?.value, NaN);
    ok = Number.isFinite(given) && Math.abs(given - target) <= readTol(target);
    solution = `f(${mfmt(task.x0)}) = ${mfmt(target)}`;
  }

  if (task.type === 'readoff') {
    const d = FUNCTIONS[task.form];
    if (task.what === 'yint') {
      const target = d.f(0, task.values);
      const given = parseLoose($('#play-answer')?.value, NaN);
      ok = Number.isFinite(given) && Math.abs(given - target) <= readTol(target);
      solution = `${t('poi.yint')}: ${mfmt(target)}`;
    } else if (task.what === 'root') {
      const v = task.view || viewFor(task.form);
      const roots = findZeros((x) => d.f(x, task.values), v.xMin, v.xMax);
      const given = parseLoose($('#play-answer')?.value, NaN);
      ok = Number.isFinite(given) && roots.some(r => Math.abs(given - r) <= readTol(r));
      solution = roots.length
        ? `${t('poi.root')}: ${roots.map(r => mfmt(r)).join(', ')}`
        : t('quiz.noRoot');
      if (!roots.length) ok = false;
    } else {
      const vx = d.vertex?.(task.values);
      const gx = parseLoose($('#play-answer')?.value, NaN);
      const gy = parseLoose($('#play-answer-2')?.value, NaN);
      ok = !!vx && Number.isFinite(gx) && Number.isFinite(gy)
        && Math.abs(gx - vx.x) <= readTol(vx.x) && Math.abs(gy - vx.y) <= readTol(vx.y);
      solution = vx ? `${t('poi.vertex')}: (${mfmt(vx.x)} | ${mfmt(vx.y)})` : '';
    }
  }

  if (task.type === 'build') {
    const d = FUNCTIONS[task.form];
    const wrong = [];
    for (const p of d.params) {
      const diff = player.ctx.values[p.id] - task.values[p.id];
      const tol = MFE.math.tolerance(task.values[p.id], p.step);
      if (Math.abs(diff) > tol) {
        wrong.push(`${host.symbolOf(p.id, task.form)} ${t(diff > 0 ? 'build.tooHigh' : 'build.tooLow')}`);
      }
    }
    ok = wrong.length === 0;
    solution = ok ? eqText(task.form, task.values) : `${t('build.close')} ${wrong.join(', ')}`;
    if (!ok) hint = diagnose(task.form, player.ctx.values, task.values);
  }

  /* Ein zweiter Versuch, bevor die Loesung steht. Beim Nachbauen bleiben die
     Regler ohnehin stehen; bei Eingabefeldern bleibt der Text erhalten,
     damit die Nutzerin sieht, was sie geschrieben hat. */
  if (!player.exam && !ok && player.attempt === 0) {
    player.attempt = 1;
    const fb = $('#play-feedback');
    fb.className = 'feedback err';
    fb.textContent = `${t('quiz.retry')} ${hint}`.trim();
    return;
  }
  finish(ok, solution, hint);
}

/**
 * Antwort per Klick auf eine Kachel.
 * Beim ERSTEN Fehlversuch wird die Aufgabe nicht abgeschlossen: die gewaehlte
 * Kachel wird gesperrt, ein Hinweis erscheint, der Rest bleibt anklickbar.
 * Das kann ein Quiz mit Zeitdruck nicht - und genau darin liegt der
 * didaktische Unterschied.
 */
function answerByClick(correct, solution, clickedEl, correctEl, hint, chosenValues) {
  if (player.locked || examExpired()) return;
  const opts = $$('#play-body .quiz-opt');
  if (!player.exam && !correct && player.attempt === 0 && opts.length > 2) {
    player.attempt = 1;
    player.wrongValues = chosenValues ?? null;
    if (clickedEl) { clickedEl.classList.add('is-wrong', 'is-tried'); clickedEl.disabled = true; }
    const fb = $('#play-feedback');
    fb.className = 'feedback err';
    fb.textContent = `${t('quiz.retry')} ${hint ?? ''}`.trim();
    if (player.wrongValues) drawPlayGraph();
    return;
  }
  opts.forEach(b => { b.disabled = true; });
  // In der Pruefung gibt es keine Richtig/Falsch-Farbe - die gewaehlte
  // Antwort muss trotzdem erkennbar sein.
  if (player.exam) clickedEl?.classList.add('is-chosen');
  if (!player.exam) correctEl?.classList.add('is-correct');
  if (!correct && !player.exam) {
    clickedEl?.classList.add('is-wrong');
    if (chosenValues) { player.wrongValues = chosenValues; drawPlayGraph(); }
  }
  finish(correct, solution, hint);
}

/**
 * Schliesst eine Aufgabe ab. Ein im zweiten Versuch gefundenes Ergebnis
 * zaehlt halb: es ist mehr als raten und weniger als koennen.
 */
function finish(ok, solution, hint) {
  player.locked = true;
  const mark = ok ? (player.attempt === 0 ? true : 'half') : false;
  // Erst hier eintragen, nicht beim Rendern: eine Aufgabe kann uebersprungen
  // werden, dann darf sie auch keinen Eintrag bekommen.
  player.marks[player.index] = mark;
  player.score += mark === true ? 1 : mark === 'half' ? 0.5 : 0;
  $('#play-score').textContent = scoreText(player.score);

  const task = player.quiz.tasks[player.index];
  if (task.form) { noteResult(task.form, mark); noteSkill(task.form, task.type, mark); }

  const fb = $('#play-feedback');
  fb.className = player.exam ? 'feedback' : 'feedback ' + (ok ? 'ok' : 'err');
  if (player.exam) { fb.textContent = t('exam.recorded'); } else if (ok) {
    fb.textContent = mark === 'half' ? t('quiz.halfPoint') : t('quiz.right');
  } else {
    fb.textContent = `${t('quiz.wrong')} ${solution ?? ''} ${hint ?? ''}`.trim();
  }
  $('#btn-play-check').hidden = true;
  $('#btn-play-next').hidden = false;
  $('#btn-play-next').focus();
}

function nextTask() {
  if (!player.locked || player.completed || examExpired()) return;
  if (player.index + 1 < player.quiz.tasks.length) {
    player.index++;
    renderTask();
  } else {
    showSummary();
  }
}

function showSummary() {
  if (player.completed) return;
  player.completed=true; player.locked=true; stopExamTimer();
  player.viewCtl?.destroy(); player.viewCtl=null;
  $('#play-timer').hidden=true; $('#play-score').parentElement.hidden=false;
  const body = $('#play-body');
  body.replaceChildren();
  const n = player.quiz.tasks.length;
  const h = document.createElement('h3');
  h.textContent = t('quiz.result', { ok: scoreText(player.score), all: n });
  const list = document.createElement('ul');
  list.className = 'result-list';
  player.quiz.tasks.forEach((task, i) => {
    const li = document.createElement('li');
    const m = player.marks[i];
    li.className = m === true ? 'is-ok' : m === false ? 'is-err' : '';
    const sign = m === 'half' ? '\u00bd ' : '';
    li.textContent = `${sign}${i + 1}. ${plainMath(taskLabel(task))}`;
    if (player.exam) {
      // "Nicht ganz. Richtig ist: — Lösung: 4" las sich doppelt. Jetzt:
      // "Falsch · Lösung: 4"
      const answer = document.createElement('p');
      answer.className = 'exam-answer';
      const status = m === undefined || m === null ? t('exam.unanswered') : m === true ? t('exam.right') : t('exam.wrong');
      answer.textContent = `${status} · ${t('teacher.answer')}: ${worksheetRows({ tasks: [task] })[0].answer}`;
      li.append(answer);
    }
    list.append(li);
  });

  const p = document.createElement('p');
  const share = Math.round((player.score / n) * 100);
  p.className = 'play-prompt';
  p.textContent = share === 100 ? t('quiz.allRight') : t('quiz.keepGoing', { p: share });
  body.append(h, p, list);
  $('#play-progress').textContent = t('quiz.done');
  $('#play-feedback').textContent = '';
  $('#play-feedback').className = 'feedback';
  $('#btn-play-check').hidden = true;
  $('#btn-play-next').hidden = true;
  $('#btn-play-again').hidden = false;
  $('#btn-play-copy').hidden = false;
  // Nur anbieten, wenn es auch etwas zu wiederholen gibt. Halb geloeste
  // Aufgaben zaehlen dabei nicht als falsch - sie wurden ja gefunden.
  $('#btn-play-wrong').hidden = !player.quiz.tasks.some((_,i)=>player.marks[i] !== true && player.marks[i] !== 'half');
}


/* ==========================================================================
   8b · ZUFALLSQUIZ
   Der groesste Zeitgewinn fuer Lehrkraefte: "zehn gemischte Aufgaben zu
   linearen Funktionen" auf Knopfdruck. Die freie Frage bleibt aussen vor -
   sie braucht einen selbst geschriebenen Text.
   ========================================================================== */
const RANDOM_TYPES = ['match', 'build', 'value', 'readoff', 'truefalse'];

/** Eine Stelle, an der die Funktion definiert ist. Bei Wurzel, Logarithmus
 *  und Hyperbel ist die Null gerade nicht immer brauchbar. */
function safeX(form, vals) {
  const d = FUNCTIONS[form];
  for (const x of [0, 1, 2, 3, 4, -1, -2, 5, 6, 0.5]) {
    const y = d.f(x, vals);
    if (Number.isFinite(y) && Math.abs(y) < 1e5) return x;
  }
  return null;
}

function randomTask(type, form, difficulty = 'normal') {
  let vals = randomValues(form);
  if (difficulty !== 'normal') {
    const complexity = v => Object.values(v).reduce((sum,x)=>sum+Math.abs(x)+(Number.isInteger(x)?0:3),0);
    for(let i=0;i<8;i++) {
      const candidate=randomValues(form);
      if ((difficulty==='easy' && complexity(candidate)<complexity(vals)) || (difficulty==='advanced' && complexity(candidate)>complexity(vals))) vals=candidate;
    }
  }
  const d = FUNCTIONS[form];

  if (type === 'match') return sanitizeTask({ type, form, values: vals, options: makeDistractors(form, vals, 3) });
  if (type === 'build') return sanitizeTask({ type, form, values: vals });

  if (type === 'value') {
    const candidates = (difficulty==='easy' ? [1,-1,2,0] : difficulty==='advanced' ? [-3,4,-2,3,2,1] : [2,-1,3,1,0]).filter(x=>Number.isFinite(d.f(x,vals)) && Math.abs(d.f(x,vals))<1e5);
    const x0 = candidates.length ? pick(candidates) : safeX(form, vals);
    return x0 === null ? null : sanitizeTask({ type, form, values: vals, x0 });
  }

  if (type === 'readoff') {
    const choices = ['yint'];
    if (d.vertex) choices.push('vertex');
    const v = viewFor(form);
    if (findZeros((x) => d.f(x, vals), v.xMin, v.xMax).length) choices.push('root');
    if (!Number.isFinite(d.f(0, vals))) {
      const i = choices.indexOf('yint');
      if (i >= 0) choices.splice(i, 1);           // ohne y-Achsenabschnitt
    }
    if (!choices.length) return null;
    return sanitizeTask({ type, form, values: vals, what: pick(choices) });
  }

  if (type === 'truefalse') {
    const x0 = safeX(form, vals);
    if (x0 === null) return null;
    const real = d.f(x0, vals);
    const wantTrue = Math.random() < 0.5;
    // Die falsche Behauptung muss deutlich danebenliegen, sonst haengt die
    // Antwort an der Rundung.
    const off = Math.max(1, Math.abs(real) * 0.35) * (Math.random() < 0.5 ? 1 : -1);
    const claim = Math.round((wantTrue ? real : real + off) * 100) / 100;
    return sanitizeTask({
      type, form, values: vals,
      statement: t('quiz.tfValueAt', { f: eqText(form, vals), x: mfmt(x0), y: mfmt(claim) }),
      answer: wantTrue
    });
  }
  return null;
}

const QUIZ_PRESETS = {
  basic: ['match', 'value'],
  mixed: RANDOM_TYPES,
  transfer: ['build', 'readoff', 'truefalse']
};

function buildRandomQuiz(category, count, types, difficulty = 'normal') {
  if (!Object.hasOwn(CATEGORY_FORMS,category) || !Array.isArray(types) || !Number.isInteger(count) || count<1 || count>MAX_TASKS) return null;
  const forms = CATEGORY_FORMS[category].filter(f => Object.hasOwn(FUNCTIONS,f));
  types=types.filter(t=>RANDOM_TYPES.includes(t));
  if (!forms.length || !types.length) return null;
  const tasks = [], seen=new Set();
  let guard = 0;
  while (tasks.length < count && guard++ < count * 100) {
    const task = randomTask(pick(types), pick(forms), difficulty);
    if (task && !seen.has(taskKey(task))) {seen.add(taskKey(task));tasks.push(task);}
  }
  if (tasks.length !== count) return null;
  return {
    id: uid(),
    title: t('quiz.rndTitle', { cat: t('cat.' + category), n: tasks.length }),
    created: Date.now(),
    tasks
  };
}

function openRandomPanel() {
  if (!licence.has('randomQuiz')) { proHint(); return; }
  const sel = $('#rnd-category');
  sel.replaceChildren();
  for (const cat of Object.keys(CATEGORY_FORMS)) {
    if (!licence.has('cat.' + cat)) continue;
    const o = document.createElement('option');
    o.value = cat; o.textContent = t('cat.' + cat);
    sel.append(o);
  }
  const list = $('#rnd-type-list');
  list.replaceChildren();
  for (const ty of RANDOM_TYPES) {
    const label = document.createElement('label');
    label.className = 'chip';
    const box = document.createElement('input');
    box.type = 'checkbox'; box.value = ty; box.checked = true;
    // Nachbauen gehoert zur Pro-Ausgabe; in Lite gaebe es sonst Aufgaben,
    // die sich nicht loesen lassen.
    if (ty === 'build' && !licence.has('practice')) { box.checked = false; box.disabled = true; }
    const span = document.createElement('span');
    span.textContent = t('type.' + ty);
    label.append(box, span);
    list.append(label);
  }
  $('#rnd-title').value = '';
  $('#rnd-preset').value = 'mixed';
  $('#random-panel').hidden = false;
  $('#random-panel').scrollIntoView({ block: 'start', behavior: 'smooth' });
}

function makeRandomQuiz() {
  const cat = $('#rnd-category').value;
  if (!licence.has('randomQuiz') || !licence.has('cat.' + cat)) { proHint(); return; }
  const count = clamp(Math.round(Number($('#rnd-count').value) || 10), 3, MAX_TASKS);
  const types = Array.from($('#rnd-type-list').querySelectorAll('input:checked')).map(b => b.value);
  if (!types.length) { toast(t('quiz.rndNoType')); return; }
  const quiz = buildRandomQuiz(cat, count, types);
  const title = cleanText($('#rnd-title').value, MAX_TITLE);
  if (quiz && title) quiz.title = title;
  if (!quiz) { toast(t('quiz.rndFail')); return; }
  if (upsert(quiz)) {
    $('#random-panel').hidden = true;
    toast(t('quiz.saved'));
    renderList();
  }
}

/* ==========================================================================
   8c · WEITERGEBEN PER QR-CODE
   Einen 600 Zeichen langen Link tippt im Klassenraum niemand ab.
   ========================================================================== */
let qrUrl = '';

function showQr(quiz) {
  const url = linkFor(quiz);
  if (url.length > MAX_LINK) { toast(t('quiz.tooLong')); return; }
  qrUrl = url;
  const dlg = $('#qr-dialog');
  if (!dlg?.showModal) { shareQuiz(quiz); return; }
  // Ueber nav: der Zurueck-Knopf schliesst den Dialog, statt den Bildschirm
  // zu wechseln.
  if (!MFE.nav.openDialog(dlg)) return;
  // Erst nach dem Oeffnen zeichnen: vorher hat das Canvas keine Breite.
  requestAnimationFrame(() => {
    // Bewusst immer schwarz auf weiss, unabhaengig vom Farbschema - ein
    // dunkler QR-Code auf dunklem Grund ist nicht lesbar.
    const code = MFE.qr?.draw($('#qr-canvas'), url, {
      ec: url.length > 800 ? 'L' : 'M', dark: '#000000', light: '#ffffff'
    });
    const note = $('#qr-note');
    if (!code) { note.textContent = t('quiz.qrTooBig'); return; }
    note.textContent = code.version >= 20
      ? t('quiz.qrDense', { v: code.version })
      : t('quiz.qrOk', { v: code.version });
  });
}

/* ==========================================================================
   8c2 · SICHERUNGSDATEI
   Selbst gebaute Quizze lagen bisher ausschliesslich im localStorage. App
   deinstallieren, Browserdaten loeschen oder Speicher voll - und die Arbeit
   war weg. Eine Datei liegt ausserhalb der App und ueberlebt beides.
   ========================================================================== */
const BACKUP_TAG = 'mathfunctions-explorer/quizzes';

function backupSave() {
  const list = loadAll();
  if (!list.length) { toast(t('quiz.noQuizzes')); return; }
  const payload = JSON.stringify({ format: BACKUP_TAG, version: 1, at: new Date().toISOString(), quizzes: list }, null, 1);
  const blob = new Blob([payload], { type: 'application/json' });
  const day = new Date().toISOString().slice(0, 10);
  MFE.ui.saveFile(blob, `mathfunctions-quizze-${day}.json`, 'application/json');
  toast(t('quiz.backupDone', { n: list.length }));
}

/**
 * Liest eine Sicherung ein. Die Datei kommt von aussen - jedes Quiz laeuft
 * einzeln durch sanitizeQuiz(), ein kaputtes reisst die anderen nicht mit.
 * Bestehende Quizze bleiben erhalten; Eingelesenes bekommt neue Kennungen,
 * damit nichts ueberschrieben wird.
 */
async function backupLoad(file) {
  if (!file) return;
  if (file.size > 4 * 1024 * 1024) { toast(t('quiz.backupTooBig')); return; }
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch { toast(t('quiz.backupBad')); return; }

  const raw = Array.isArray(data) ? data
            : (data?.format === BACKUP_TAG && Array.isArray(data.quizzes)) ? data.quizzes
            : null;
  if (!raw) { toast(t('quiz.backupBad')); return; }

  const list = loadAll();
  let added = 0, skipped = 0;
  for (const item of raw.slice(0, MAX_QUIZZES)) {
    const clean = sanitizeQuiz(item);
    if (!clean) { skipped++; continue; }
    if (list.length >= MAX_QUIZZES) { skipped++; continue; }
    clean.id = uid();
    list.unshift(clean);
    added++;
  }
  if (!added) { toast(t('quiz.backupBad')); return; }
  if (saveAll(list)) {
    renderList();
    toast(skipped ? t('quiz.backupPartly', { n: added, k: skipped }) : t('quiz.backupRead', { n: added }));
  }
}

/* ==========================================================================
   8d · ERGEBNIS ALS TEXT
   ========================================================================== */
function resultText() {
  if (!player.quiz) return '';
  const n = player.quiz.tasks.length;
  const lines = [
    player.quiz.title,
    t('quiz.result', { ok: scoreText(player.score), all: n }),
    new Date().toLocaleDateString(MFE.i18n.lang === 'de' ? 'de-DE' : 'en-GB'),
    ''
  ];
  player.quiz.tasks.forEach((task, i) => {
    const m = player.marks[i];
    const sign = m === true ? '\u2713' : m === 'half' ? '\u00bd' : m === false ? '\u2717' : '\u2013';
    lines.push(`${sign} ${i + 1}. ${plainMath(taskLabel(task))}`);
  });
  return lines.join('\n');
}

async function copyResult() {
  const text = resultText();
  if (!text) return;
  try { await navigator.clipboard.writeText(text); toast(t('msg.copied')); }
  catch { toast(t('msg.copyFail')); }
}

/* ==========================================================================
   9 · VERWEIS AUF DIE PRO-AUSGABE
   ========================================================================== */
function proHint() {
  toast(t('msg.pro'));
  const dlg = $('#pro-dialog');
  if (dlg?.showModal) { try { dlg.showModal(); } catch { /* schon offen */ } }
}

/* ==========================================================================
   10 · EREIGNISSE
   ========================================================================== */
function bind() {
  $('#btn-adaptive').addEventListener('click', () => {
    if (!licence.has('randomQuiz')) { proHint(); return; }
    const cat=FUNCTIONS[host.explorer()?.form]?.category;
    const q=adaptiveQuiz(cat); if(q) { startQuiz(q); player.returnToPractice=true; } else toast(t('quiz.rndFail'));
  });
  $('#skill-box').addEventListener('toggle', renderSkills);
  $('#btn-practice-exam').addEventListener('click', () => {
    if (!licence.has('randomQuiz')) { proHint(); return; }
    const cat=FUNCTIONS[host.explorer()?.form]?.category;
    if(!cat || !licence.has('cat.'+cat)) { proHint(); return; }
    const quiz=buildRandomQuiz(cat,10,RANDOM_TYPES);
    if(!quiz) { toast(t('quiz.rndFail')); return; }
    startQuiz(quiz,true,10); player.returnToPractice=true;
  });
  $('#btn-teacher-open').addEventListener('click', openTeacher);
  $('#btn-teacher-library').addEventListener('click', openList);
  $('#btn-teacher-generate').addEventListener('click', generateTeacher);
  $('#btn-teacher-sheet').addEventListener('click', () => { if (teacherDraft) exportWorksheet(teacherDraft, false); });
  $('#btn-teacher-solutions').addEventListener('click', () => { if (teacherDraft) exportWorksheet(teacherDraft, true); });
  $('#btn-teacher-save').addEventListener('click', () => { if (teacherDraft && licence.has('quizBuilder') && upsert(teacherDraft)) toast(t('quiz.saved')); });
  $('#btn-teacher-exam').addEventListener('click', () => { if (teacherDraft && licence.has('quizBuilder')) { startQuiz(teacherDraft, true, Number($('#teacher-minutes').value)); player.returnToTeacher=true; } });
  $('#quiz-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const q = getQuiz(b.dataset.id);
    if (!q) { renderList(); return; }
    switch (b.dataset.act) {
      case 'play': startQuiz(q); break;
      case 'edit': openBuilder(q.id); break;
      case 'share': showQr(q); break;
      case 'worksheet': exportWorksheet(q, false); break;
      case 'solutions': exportWorksheet(q, true); break;
      case 'del':
        if (confirm(t('quiz.confirmDelete', { title: q.title }))) { removeQuiz(q.id); renderList(); }
        break;
    }
  });

  $('#btn-new-quiz').addEventListener('click', () => openBuilder(null));
  $('#btn-import-quiz').addEventListener('click', openImportDialog);
  $('#btn-import-cancel').addEventListener('click', () => $('#quiz-import-dialog').close());
  $('#quiz-import-code').addEventListener('input', () => { $('#quiz-import-error').hidden = true; });
  $('#quiz-import-form').addEventListener('submit', importFromDialog);
  $('#btn-random-quiz').addEventListener('click', openRandomPanel);
  $('#rnd-preset').addEventListener('change', () => {
    const types = QUIZ_PRESETS[$('#rnd-preset').value];
    if (!types) return;
    for (const box of $('#rnd-type-list').querySelectorAll('input')) {
      box.checked = !box.disabled && types.includes(box.value);
    }
  });
  $('#rnd-type-list').addEventListener('change', () => { $('#rnd-preset').value = 'custom'; });
  $('#btn-random-make').addEventListener('click', makeRandomQuiz);
  $('#btn-random-cancel').addEventListener('click', () => { $('#random-panel').hidden = true; });
  $('#btn-qr-close').addEventListener('click', () => $('#qr-dialog').close());
  $('#btn-qr-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(qrUrl); toast(t('msg.copied')); }
    catch { toast(t('msg.copyFail')); }
  });
  $('#btn-play-copy').addEventListener('click', copyResult);

  $('#builder-tasks').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const i = Number(b.dataset.index);
    const tasks = builder.quiz.tasks;
    if (!Number.isInteger(i) || i < 0 || i >= tasks.length) return;
    if (b.dataset.act === 'up' && i > 0) { [tasks[i - 1], tasks[i]] = [tasks[i], tasks[i - 1]]; }
    else if (b.dataset.act === 'down' && i < tasks.length - 1) { [tasks[i + 1], tasks[i]] = [tasks[i], tasks[i + 1]]; }
    else if (b.dataset.act === 'del') { tasks.splice(i, 1); if (builder.editing === i) { builder.draft = null; builder.editing = -1; } }
    else if (b.dataset.act === 'edit') { startTask(tasks[i].type, i); return; }
    renderBuilder();
  });

  $('#btn-add-task').addEventListener('click', () => startTask('match', -1));
  $('#btn-editor-save').addEventListener('click', commitTask);
  $('#btn-editor-cancel').addEventListener('click', () => {
    builder.draft = null; builder.editing = -1; renderBuilder();
  });
  $('#editor-body').addEventListener('click', (e) => {
    if (!e.target.closest('#btn-take-explorer')) return;
    const ex = host.explorer();
    if (!ex) return;
    if (!allowedForms().includes(ex.form)) { proHint(); return; }
    builder.draft.form = ex.form;
    builder.draft.values = { ...ex.values };
    renderEditor();
  });

  $('#btn-builder-save').addEventListener('click', saveQuiz);
  $('#btn-builder-back').addEventListener('click', openList);

  $('#play-body').addEventListener('click', (e) => {
    const opt = e.target.closest('.quiz-opt');
    if (!opt || player.locked) return;
    const task = player.quiz.tasks[player.index];
    if (task.type === 'truefalse') {
      const given = opt.dataset.tf === 'true';
      const right = $$('#play-body .quiz-opt').find(b => (b.dataset.tf === 'true') === task.answer);
      answerByClick(given === task.answer, right?.textContent ?? '', opt, right);
      return;
    }
    const pos = Number(opt.dataset.pos);
    const src = player.order[pos];
    if (task.type === 'match') {
      const rightPos = player.order.indexOf(0);      // 0 = die richtige Kurve
      const rightEl = $(`#play-body .quiz-opt[data-pos="${rightPos}"]`);
      const all = [task.values, ...task.options];
      const chosen = all[src];
      const hint = src === 0 ? '' : diagnose(task.form, chosen, task.values);
      answerByClick(src === 0, eqText(task.form, task.values), opt, rightEl, hint,
                    src === 0 ? null : chosen);
    } else if (task.type === 'choice') {
      const rightPos = player.order.indexOf(task.correct);
      const rightEl = $(`#play-body .quiz-opt[data-pos="${rightPos}"]`);
      answerByClick(src === task.correct, task.options[task.correct], opt, rightEl);
    }
  });

  $('#btn-play-check').addEventListener('click', checkAnswer);
  $('#btn-play-next').addEventListener('click', nextTask);
  $('#btn-backup-save').addEventListener('click', backupSave);
  $('#btn-backup-load').addEventListener('click', () => $('#backup-file').click());
  $('#backup-file').addEventListener('change', (e) => {
    backupLoad(e.target.files?.[0]);
    e.target.value = '';         // sonst laesst sich dieselbe Datei nicht erneut waehlen
  });

  $('#btn-play-wrong').addEventListener('click', () => {
    const wrong = player.quiz.tasks.filter((_, i) => player.marks[i] !== true && player.marks[i] !== 'half');
    if (!wrong.length) return;
    const back=player.returnToPractice, teacher=player.returnToTeacher; startQuiz({ ...player.quiz, title: t('quiz.wrongOnly', { title: player.quiz.title }), tasks: wrong }); player.returnToPractice=back; player.returnToTeacher=teacher;
  });

  $('#btn-play-again').addEventListener('click', () => {
    $('#btn-play-again').hidden = true;
    const back=player.returnToPractice, teacher=player.returnToTeacher; startQuiz(player.quiz, player.exam, player.minutes); player.returnToPractice=back; player.returnToTeacher=teacher;
  });
  $('#btn-play-back').addEventListener('click', () => {
    $('#btn-play-again').hidden = true;
    if (player.returnToPractice) host.showScreen('app','quiz'); else if(player.returnToTeacher) host.showScreen('teacher'); else openList();
  });
}

async function shareQuiz(q) {
  const url = linkFor(q);
  if (url.length > MAX_LINK) { toast(t('quiz.tooLong')); return; }
  try { await navigator.clipboard.writeText(url); toast(t('msg.copied')); }
  catch { toast(t('msg.copyFail')); }
}

function openImportDialog() {
  $('#quiz-import-code').value = '';
  $('#quiz-import-error').hidden = true;
  MFE.nav.openDialog($('#quiz-import-dialog'));
}

function importFromDialog(e) {
  e.preventDefault();
  const raw = $('#quiz-import-code').value.trim();
  if (!raw) return;
  const m = String(raw).match(/#quiz=([A-Za-z0-9\-_]+)/) || String(raw).match(/^([A-Za-z0-9\-_]+)$/);
  const q = m && decodeQuiz(m[1]);
  if (!q) { $('#quiz-import-error').hidden = false; return; }
  q.id = uid();
  if (upsert(q)) { $('#quiz-import-dialog').close(); toast(t('quiz.imported')); renderList(); }
}

/** Wird von app.js beim Start gerufen, wenn im Hash ein Quiz steht. */
function importFromHash(code) {
  const q = decodeQuiz(code);
  if (!q) { toast(t('quiz.importFail')); return false; }
  q.id = uid();
  upsert(q);
  startQuiz(q);
  return true;
}

function init(hooks) {
  Object.assign(host, hooks);
  bind();
}

/** Nach einem Sprachwechsel muessen die offenen Ansichten neu beschriftet
 *  werden - sonst steht der Editor weiter auf Deutsch. */
function relabel() {
  if (!$('#screen-quizzes')) return;
  if ($('#screen-quizzes').classList.contains('is-active')) renderList();
  if ($('#screen-builder').classList.contains('is-active')) { renderBuilder(); if (builder.draft) renderEditor(); }
  if ($('#screen-play').classList.contains('is-active') && player.quiz && !player.completed && !player.locked && !player.exam) renderTask();
  renderSkills();
}

return {
  backupSave, backupLoad,
  init, openList, openTeacher, openBuilder, startQuiz, importFromHash, relabel,
  buildRandomQuiz, showQr, resultText, worksheetRows, worksheetHtml, worksheetPdf, pdfFromJpegs,
  loadAll, getQuiz, sanitizeQuiz, decodeQuiz, encodeQuiz, linkFor,
  randomValues, makeDistractors, eqText, TYPES,
  /* v6.6 - von app.js mitbenutzt: Ueben-Reiter / Wettkampf / Stand.
     Kein //-Kommentar und keine Kommas darin: check.mjs trennt die
     Exportliste an Kommas und uebersieht sonst den ersten Namen dahinter. */
  diagnose, optionButton, viewFor, drawTaskGraph,
  loadProgress, noteResult, noteBest, bestOf, resetProgress, noteSkill, loadSkills, skillRows, renderSkills, adaptiveQuiz, onScreen
};
})();
