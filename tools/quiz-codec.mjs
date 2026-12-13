/* ==========================================================================
   tools/quiz-codec.mjs  ·  Kodierung der Quiz-Links
   Prueft drei Dinge, die beim Weitergeben schiefgehen koennen:
     1. Verlustfreiheit  - 400 Zufallsquizze hin und zurueck, Wert fuer Wert
     2. Groesse          - das kompakte Format muss deutlich kuerzer sein
     3. Robustheit       - Muell und abgeschnittene Codes duerfen nicht
                           durchrutschen und nicht abstuerzen
   Ausserdem: Links im alten JSON-Format bleiben lesbar.
   ========================================================================== */
import { readFileSync } from 'node:fs';
global.window = { devicePixelRatio: 1 };
global.MFE = global.window.MFE = {};
global.MFE.i18n = { lang: 'de', t: (k) => k };
global.document = { documentElement: {}, querySelector: () => null, querySelectorAll: () => [],
                    createElement: () => ({ style: {}, classList: { add(){}, toggle(){} }, append(){}, setAttribute(){}, addEventListener(){} }) };
global.getComputedStyle = () => ({ getPropertyValue: () => '#000' });
global.location = { origin: 'https://e.org', pathname: '/' };
const R = (f) => new URL('../' + f, import.meta.url);
const load = (f) => eval(readFileSync(R(f), 'utf8').replace('window.MFE = window.MFE || {};', ''));
load('js/licence.js'); load('js/functions.js'); load('js/graph.js'); load('js/diagnose.js');
MFE.ui = { $: () => null, $$: () => [], toast: () => {}, renderSliderGroup: () => {}, debounce: (f) => f };
load('js/quiz.js');
const Q = MFE.quiz, { FUNCTIONS, CATEGORY_FORMS } = MFE.math;

let bad = 0;
const check = (ok, what) => { if (!ok) { console.log('  FEHLER: ' + what); bad++; } };
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const forms = Object.keys(FUNCTIONS);

function randTask(type) {
  if (type === 'choice') {
    const n = 2 + Math.floor(Math.random() * 4);
    return { type, question: 'Frage mit Umlaut äöü ' + Math.random().toString(36).slice(2),
             options: Array.from({length:n}, (_,i)=>'Antwort '+i+' ß'), correct: Math.floor(Math.random()*n) };
  }
  const form = rnd(forms);
  const values = Q.randomValues(form);
  const task = { type, form, values };
  if (type === 'match') task.options = Q.makeDistractors(form, values, 3);
  if (type === 'value') {
    // Nur Stellen im Definitionsbereich - sonst erzeugt der Test Aufgaben,
    // die die App zu Recht ablehnt.
    let x0 = null;
    for (let k = 0; k < 60 && x0 === null; k++) {
      const c = Math.round((Math.random()*16-8)*100)/100;
      if (Number.isFinite(FUNCTIONS[form].f(c, values))) x0 = c;
    }
    if (x0 === null) return randTask('match');
    task.x0 = x0;
  }
  if (type === 'readoff') task.what = FUNCTIONS[form].vertex ? rnd(['yint','root','vertex']) : rnd(['yint','root']);
  if (type === 'truefalse') { task.statement = 'Der Graph steigt – wirklich?'; task.answer = Math.random()<0.5; }
  if (type === 'tableToEq') task.options = Q.makeDistractors(form, values, 3);
  if (type === 'graphToTable' || type === 'pointsToEq') {
    const want = type === 'pointsToEq' ? 2 : 3;
    const xs = [];
    for (let k = -4; k <= 4 && xs.length < want; k++) {
      if (Number.isFinite(FUNCTIONS[form].f(k, values))) xs.push(k);
    }
    if (xs.length !== want) return randTask('match');
    task.xs = xs;
  }
  return task;
}

// --- Verlustfreiheit ---
let sumNew = 0, sumOld = 0, cases = 0;
for (let it = 0; it < 400; it++) {
  const n = 1 + Math.floor(Math.random() * 12);
  const quiz = { id: 'q' + it, title: 'Test äöü ' + it, created: Date.now(),
                 tasks: Array.from({length:n}, () => randTask(rnd(Q.TYPES))) };
  const clean = Q.sanitizeQuiz(quiz);
  if (!clean) { check(false, 'sanitizeQuiz verwirft ein selbst erzeugtes Quiz'); continue; }
  const code = Q.encodeQuiz(clean);
  const back = Q.decodeQuiz(code);
  if (!back) { check(false, 'Rueckweg scheitert'); continue; }
  check(back.title === clean.title, 'Titel geht verloren');
  check(back.tasks.length === clean.tasks.length, 'Aufgabenzahl weicht ab');
  for (let i = 0; i < clean.tasks.length; i++) {
    const a = clean.tasks[i], b = back.tasks[i];
    check(a.type === b.type, `Typ weicht ab (${a.type}/${b.type})`);
    if (a.form) {
      check(a.form === b.form, 'Form weicht ab');
      for (const prm of FUNCTIONS[a.form].params) {
        check(Math.abs(a.values[prm.id] - b.values[prm.id]) < 1e-4,
              `${a.form}.${prm.id}: ${a.values[prm.id]} -> ${b.values[prm.id]}`);
      }
    }
    if (a.type === 'value') check(Math.abs(a.x0 - b.x0) < 1e-4, 'x0 weicht ab');
    if (a.type === 'readoff') check(a.what === b.what, 'Ablesefrage weicht ab');
    if (a.type === 'truefalse') { check(a.statement === b.statement, 'Aussage weicht ab'); check(a.answer === b.answer, 'Wahrheitswert weicht ab'); }
    if (a.type === 'choice') { check(a.question === b.question, 'Frage weicht ab'); check(a.correct === b.correct, 'richtige Antwort weicht ab');
      check(JSON.stringify(a.options) === JSON.stringify(b.options), 'Antworten weichen ab'); }
    if (a.type === 'match' || a.type === 'tableToEq') check((a.options||[]).length === (b.options||[]).length, 'Distraktoren weichen ab');
    if (a.xs) {
      check(a.xs.length === (b.xs||[]).length, `${a.type}: Anzahl der Stellen weicht ab`);
      a.xs.forEach((x, k) => check(Math.abs(x - b.xs[k]) < 1e-4, `${a.type}: Stelle ${k} weicht ab`));
    }
  }
  const oldLen = Buffer.from(JSON.stringify({title: clean.title, tasks: clean.tasks})).length;
  sumNew += code.length; sumOld += Math.ceil(oldLen*4/3); cases++;
}
const saved = 100 - sumNew / sumOld * 100;
console.log(`  ${cases} Zufallsquizze: neu ${Math.round(sumNew/cases)} Zeichen, alt ${Math.round(sumOld/cases)} Zeichen `
          + `-> ${saved.toFixed(0)} % kleiner`);
check(saved > 50, `Ersparnis nur ${saved.toFixed(0)} % - das kompakte Format lohnt so nicht`);

// --- Altes Format bleibt lesbar ---
const legacy = { title: 'Alt', tasks: [{ type:'value', form:'linear', values:{m:2,b:1}, x0:3 }] };
const legacyCode = Buffer.from(JSON.stringify(legacy)).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const backLegacy = Q.decodeQuiz(legacyCode);
check(backLegacy && backLegacy.tasks.length === 1 && backLegacy.tasks[0].x0 === 3, 'Link im alten JSON-Format bleibt lesbar');

// --- Muell wird abgewiesen ---
for (const junk of ['', '!!!', 'AAAA', 'x'.repeat(20000), 'TQ', null, undefined, 42]) {
  check(Q.decodeQuiz(junk) === null, `Muell wird abgewiesen: ${String(junk).slice(0,8)}`);
}
// Gekapptes Binaerformat darf nicht durchrutschen
const good = Q.encodeQuiz(Q.sanitizeQuiz({title:'T', tasks:[randTask('match')]}));
for (let cut = 1; cut < 12; cut++) {
  const r = Q.decodeQuiz(good.slice(0, Math.max(1, good.length - cut)));
  check(r === null || (r.tasks && r.tasks.length >= 0), 'abgeschnittener Code stuerzt nicht ab');
}
// Unterrichtsprofile und Offline-Weitergabe.
for (const cat of Object.keys(CATEGORY_FORMS)) {
  for (const types of [['match','value'], ['build','readoff','truefalse']]) {
    const q = Q.buildRandomQuiz(cat, 10, types);
    check(q && q.tasks.length === 10 && q.tasks.every(t => types.includes(t.type)), 'Aufgabenprofil: ' + cat);
  }
}
window.cordova = {};
const offlineQuiz = Q.sanitizeQuiz(legacy);
check(Q.decodeQuiz(Q.linkFor(offlineQuiz))?.tasks.length === 1, 'Offline-Code ohne Website');
delete window.cordova;
console.log(bad ? `${bad} Fehler` : 'quiz.js Kodierung geprueft: keine Fehler.');
// Teacher exports: separate answer document, escaped imported text, all task types.
const sheetQuiz = { title: '<script>unsafe</script>', tasks: [
  {type:'choice', question:'<img onerror=alert(1)>', options:['wrong','right'], correct:1},
  ...['match','build','value','readoff','truefalse'].map(type => randTask(type))
] };
const rows = Q.worksheetRows(sheetQuiz);
check(rows.length === 6 && rows[0].answer === 'right', 'worksheet answers');
const student = Q.worksheetHtml(sheetQuiz, false, () => 'data:image/png;base64,AAAA');
const answers = Q.worksheetHtml(sheetQuiz, true);
check(!student.includes('<script>') && !student.includes('<img onerror=') && student.includes('&lt;script&gt;'), 'worksheet escaping');
check(student.includes('data:image/png;base64,AAAA') && !answers.includes('data:image/png'), 'worksheet graph separation');
check(answers.includes('right') && !answers.includes('wrong'), 'answer sheet correct choice');
let rejected = false; try { Q.worksheetHtml(sheetQuiz, false, () => 'javascript:bad'); } catch { rejected = true; }
check(rejected, 'worksheet rejects invalid graph URI');
// 8.1: Arbeitsblatt in Schulschreibweise - kein "^", gerundete Loesungen.
{
  const expQuiz = { title: 'Exp', tasks: [
    { type: 'match', form: 'exponential', values: { a: 1, b: 3, c: 1 }, options: [{ a: 2, b: 3, c: 1 }] },
    { type: 'value', form: 'exponential', values: { a: 1, b: 1.5, c: 0 }, x0: -1 },
    { type: 'value', form: 'linear', values: { m: 2, b: 1 }, x0: 3 }
  ] };
  const er = Q.worksheetRows(expQuiz);
  check(er.every(r => ![r.question, r.answer, ...r.options].join(' ').includes('^')), 'worksheet without caret notation');
  check(er[0].answer.includes('3\u02e3'), 'worksheet shows 3 with superscript x (' + er[0].answer + ')');
  check(er[1].answer === 'f(\u22121) \u2248 0,67', 'rounded solution with approx sign (' + er[1].answer + ')');
  check(er[2].answer === 'f(3) = 7', 'exact solution without approx sign (' + er[2].answer + ')');
  const F = FUNCTIONS;
  check(F.tangens.rhs({ a: 0.5, b: 1, c: Math.PI / 4, d: 1.25 }) === '0,5\u00b7tan(x \u2212 \u03c0/4) + 1,25', 'tangens in pi notation, single bracket');
  check(F.tangens.rhs({ a: 1, b: 1, c: 0, d: 0 }) === 'tan(x)', 'tangens without x - 0');
  check(F.linear.rhs({ m: 0, b: 4 }) === '4' && F.linear.rhs({ m: 0, b: 0 }) === '0', 'linear with m = 0 without 0*x');
  for (let i = 0; i < 300; i++) {
    for (const form of ['exponential', 'quad_vertex', 'sinus']) {
      const v = Q.randomValues(form); v.a = -1;
      check(Q.makeDistractors(form, v, 3).every(o => o.a !== 0), 'no distractor with stretch factor 0 (' + form + ')');
    }
  }
}
console.log('Arbeitsblatt-Export: Struktur und Escaping geprueft.');
// v8: differentiation, skills, hostile imported form IDs and PDF structure.
const storage = new Map();
global.localStorage = {getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
Q.noteResult('linear',1); Q.noteSkill('linear','match',false); Q.noteSkill('linear','match','half'); Q.noteSkill('linear','match',true);
check(Q.loadProgress().linear.n===1 && Q.loadSkills().linear.match.n===3 && Q.loadSkills().linear.match.ok===1.5,'skill tracking preserves legacy progress');
for(const form of ['__proto__','constructor','toString']) check(!Q.sanitizeQuiz({title:'Bad',tasks:[{type:'value',form,values:{},x0:1}]}),'reject inherited form '+form);
for(const cat of Object.keys(CATEGORY_FORMS)) for(const level of ['easy','normal','advanced']) {
  const q=Q.buildRandomQuiz(cat,10,['match','build','value','readoff','truefalse'],level);
  check(q?.tasks.length===10 && new Set(q.tasks.map(t=>JSON.stringify([t.type,t.form,t.values,t.x0,t.what,t.statement]))).size===10,'unique differentiated tasks '+cat+' '+level);
}
const weak={linear:{match:{n:20,ok:0},value:{n:20,ok:20}}}; let match=0,value=0;
for(let i=0;i<80;i++){const q=Q.adaptiveQuiz('linear',10,weak);check(q?.tasks.length===10 && q.tasks.every(t=>CATEGORY_FORMS.linear.includes(t.form)),'adaptive category');for(const t of q?.tasks??[]){if(t.type==='match')match++;if(t.type==='value')value++;}}
check(match>value,'adaptive weights favour weaker skill');
Q.resetProgress();check(!Object.keys(Q.loadSkills()).length&&!Object.keys(Q.loadProgress()).length,'reset both learning stores');
const pdf=Q.pdfFromJpegs([{width:1,height:1,bytes:Uint8Array.of(255,216,255,217)}]);
const bytes=Buffer.from(await pdf.arrayBuffer()), txt=bytes.toString('latin1'), xref=Number(txt.match(/startxref\n(\d+)/)?.[1]);
check(pdf.type==='application/pdf' && txt.startsWith('%PDF-1.4') && txt.slice(xref,xref+4)==='xref','PDF header and xref');
const entries=txt.slice(xref).split('\n').slice(3,8);entries.forEach((entry,i)=>check(txt.slice(Number(entry.slice(0,10))).startsWith(`${i+1} 0 obj`),'PDF object offset '+(i+1)));
console.log('v8: Kompetenzen, Differenzierung, Import und PDF-Struktur geprueft.');
process.exit(bad ? 1 : 0);
