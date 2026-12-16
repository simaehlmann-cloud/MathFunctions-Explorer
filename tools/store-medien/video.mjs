// App-Vorschauvideos: Bildfolge aus der echten App (Seite schrittweise
// gesteuert), Untertitel als Einblendung, danach ffmpeg (H.264 + stummes AAC).
import { mkdirSync, writeFileSync, linkSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { launch, open, statusBar } from './lib.mjs';
import * as S from './scenes.mjs';
import { EDITIONS } from './shots.mjs';

const FPS = 30;
const DEV = {
  iphone: { w: 402, h: 872, dpr: 2.2, W: 886, H: 1920, dir: 'iPhone-6.3' },
  ipad: { w: 1032, h: 1376, dpr: 1.1628, W: 1200, H: 1600, dir: 'iPad-13' }
};
const TXT = {
  home: { de: 'Lernpfade und freier Explorer', en: 'Learning paths and a free explorer' },
  lesson: { de: 'Vermuten, entdecken – am Graphen prüfen', en: 'Guess, explore – check it on the graph' },
  calculus: { de: 'Ableitung und Tangente live', en: 'Derivative and tangent, live' },
  table: { de: 'Wertetabelle mit Quotienten', en: 'Table of values with ratios' },
  trap: { de: 'Fehlersuche: typische Denkfehler erkennen', en: 'Spot the error: typical misconceptions' },
  code: { de: 'Ergebniscode für die Lehrkraft', en: 'A result code for the teacher' },
  trig: { de: 'Bis in die Oberstufe – auch im Dunkelmodus', en: 'Up to upper secondary – dark mode too' },
  endStd: { de: 'Kostenlos starten · Pro einmalig freischalten', en: 'Start free · unlock Pro once' },
  endSchool: { de: 'Schulversion · alle Funktionen inklusive', en: 'School edition · every feature included' }
};

class Film {
  constructor(page, dir) { this.page = page; this.dir = dir; this.n = 0; }
  async settle() { await this.page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); }
  async shot() { await this.settle(); const f = `${this.dir}/${String(this.n++).padStart(5, '0')}.jpg`;
    await this.page.screenshot({ path: f, type: 'jpeg', quality: 92 }); return f; }
  async hold(sec) { const f = await this.shot(); const k = Math.round(sec * FPS) - 1;
    for (let i = 0; i < k; i++) linkSync(f, `${this.dir}/${String(this.n++).padStart(5, '0')}.jpg`); }
  get seconds() { return this.n / FPS; }
}

async function overlay(page, text, dev) {
  await page.evaluate(({ text, ipad }) => {
    let el = document.getElementById('mfe-cap');
    if (!el) {
      const st = document.createElement('style');
      st.textContent = `#mfe-cap{position:fixed;inset:auto auto ${ipad ? 40 : 34}px 50%;margin:0;border:0;transform:translateX(-50%);z-index:10000;
        width:max-content;max-width:88%;padding:${ipad ? '14px 26px' : '11px 18px'};border-radius:16px;background:rgba(15,26,51,.88);color:#fff;
        font:700 ${ipad ? 26 : 19}px/1.25 "Inter Display","Inter",sans-serif;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.3);transition:none}
        #mfe-cap:empty{display:none}
        #mfe-touch{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(120,120,120,.35);
        border:2px solid rgba(255,255,255,.8);z-index:10001;pointer-events:none;display:none}`;
      document.head.append(st);
      el = document.createElement('div'); el.id = 'mfe-cap'; el.popover = 'manual'; document.body.append(el);
      const t = document.createElement('div'); t.id = 'mfe-touch'; document.body.append(t);
    }
    el.textContent = text;
    // Ueber geoeffnete Dialoge legen (oberste Ebene): neu anzeigen.
    try { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } catch {}
  }, { text, ipad: dev === 'ipad' });
}
async function touch(page, x, y) {
  await page.evaluate(({ x, y }) => { const t = document.getElementById('mfe-touch');
    if (x == null) { t.style.display = 'none'; return; } t.style.display = 'block'; t.style.left = x + 'px'; t.style.top = y + 'px'; }, { x, y });
}
async function thumbPos(page, sel) {
  return page.evaluate((sel) => { const r = document.querySelector(sel); const b = r.getBoundingClientRect();
    const f = (r.value - r.min) / (r.max - r.min); return { x: b.left + 10 + f * (b.width - 20), y: b.top + b.height / 2 }; }, sel);
}
/** Regler sichtbar ziehen: von aktuellem Wert nach to, in sec Sekunden. */
async function drag(film, sel, to, sec) {
  const page = film.page;
  await page.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: 'nearest' }), sel);
  const from = await page.evaluate((sel) => parseFloat(document.querySelector(sel).value), sel);
  const frames = Math.round(sec * FPS);
  for (let i = 1; i <= frames; i++) {
    const u = i / frames, e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    await page.evaluate(({ sel, v, last }) => { const r = document.querySelector(sel); r.value = String(v);
      r.dispatchEvent(new Event('input', { bubbles: true })); if (last) r.dispatchEvent(new Event('change', { bubbles: true })); },
      { sel, v: from + (to - from) * e, last: i === frames });
    const p = await thumbPos(page, sel); await touch(page, p.x, p.y);
    await film.shot();
  }
  await touch(page, null);
}
async function tap(film, sel) {
  const page = film.page;
  const b = await page.locator(sel).first().boundingBox();
  await touch(page, b.x + b.width / 2, b.y + b.height / 2);
  await film.hold(0.35);
  await page.locator(sel).first().click();
  await touch(page, null);
}

async function prep(b, { edition, lang, dev, pro, scene }) {
  const D = DEV[dev];
  const { page, ctx } = await open(b, { w: D.w, h: D.h, dpr: D.dpr, lang, pro, base: EDITIONS[edition] });
  await S.seedProgress(page, !pro);
  if (scene) await scene(page);
  await statusBar(page, dev, lang);
  return { page, ctx };
}

export async function makeVideo(b, { edition, lang, dev, out }) {
  const D = DEV[dev], ipad = dev === 'ipad';
  const tmp = `/tmp/frames-${edition}-${lang}-${dev}`; rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  const L = (k) => TXT[k][lang];
  let film, s;

  // 1 Startseite (normale App: wie beim ersten Start, mit PRO-Abzeichen)
  s = await prep(b, { edition, lang, dev, pro: edition !== 'standard', scene: S.home });
  film = new Film(s.page, tmp);
  await overlay(s.page, L('home'), dev); await film.hold(2.2);
  await s.page.evaluate(() => window.scrollBy({ top: 260, behavior: 'instant' })); await film.hold(1.0);
  await s.ctx.close();

  // Ab hier gekauft bzw. Schulversion
  const next = async (scene) => { const r = await prep(b, { edition, lang, dev, pro: true, scene }); film.page = r.page; return r; };

  // 2 Lernpfad
  s = await next(async (p) => {
    await p.evaluate(() => MFE.paths.openLesson('quadratic', 3)); await S.wait(p, 300);
    await p.locator('#lesson-panel .quiz-opt').nth(0).click(); await S.wait(p, 300);
    await p.evaluate(() => window.scrollTo(0, 0));
  });
  await overlay(s.page, L('lesson'), dev); await film.hold(0.8);
  if (!ipad) await s.page.evaluate(() => window.scrollTo(0, 330));
  await drag(film, '#lesson-sliders input[id$="slider-d"]', 2, 1.4);
  await drag(film, '#lesson-sliders input[id$="slider-e"]', -1, 1.2);
  await s.page.evaluate(() => window.scrollTo(0, 0)); await film.hold(1.6);
  await s.ctx.close();

  // 3 Ableitung
  s = await next(S.calculus);
  await overlay(s.page, L('calculus'), dev); await film.hold(0.6);
  await drag(film, '#slider-c', 0, 1.8);
  await drag(film, '#slider-c', -3, 1.4);
  await film.hold(0.4);
  await s.ctx.close();

  // 4 Wertetabelle (exponentiell)
  s = await next(async (p) => { await S.explorer(p, '#f=exponential&a=0.5&b=2&c=0&vx=-4,5&vy=-1,9', ['opt-helpers', 'opt-quot']); });
  await overlay(s.page, L('table'), dev); await film.hold(0.5);
  await drag(film, '#slider-b', 3, 1.2);
  if (ipad) { await tap(film, '#btn-gen-table'); }
  else { await tap(film, '#tab-btn-table'); await film.hold(0.3); await tap(film, '#btn-gen-table'); }
  await film.hold(1.6);
  await s.ctx.close();

  // 5 Fehlersuche
  s = await next(S.trap);
  await overlay(s.page, L('trap'), dev); await film.hold(1.2);
  const opts = s.page.locator('#tab-quiz .view-mini[data-mode="trap"] .quiz-opt, #trap-options .quiz-opt');
  const cnt = await opts.count();
  if (cnt > 1) {
    await s.page.evaluate(() => { const o = document.querySelectorAll('.view-mini[data-mode="trap"] .quiz-opt, #trap-options .quiz-opt'); o[1]?.scrollIntoView({ block: 'center' }); });
    const bb = await opts.nth(0).boundingBox(); await touch(s.page, bb.x + bb.width / 2, bb.y + bb.height / 2); await film.hold(0.35);
    await opts.nth(0).click(); await touch(s.page, null);
    // Rueckmeldung ueber die Einblendung schieben
    await s.page.evaluate(() => { const f = document.querySelector('.view-mini[data-mode="trap"] .feedback, #trap-feedback');
      if (f) window.scrollBy(0, Math.max(0, f.getBoundingClientRect().top - innerHeight * 0.42)); });
  }
  await film.hold(2.4);
  await s.ctx.close();

  // 6 Ergebniscode
  s = await next(async (p) => { await p.evaluate(() => MFE.paths.openOverview('linear')); await S.wait(p, 300); });
  await overlay(s.page, L('code'), dev); await film.hold(0.8);
  await tap(film, '#btn-lp-code'); await overlay(s.page, L('code'), dev); await film.hold(2.2);
  await s.ctx.close();

  // 7 Trigonometrie dunkel
  s = await next(S.trigDark);
  await overlay(s.page, L('trig'), dev); await film.hold(0.4);
  await drag(film, '#slider-b', 2, 1.5);
  await film.hold(0.4);
  await s.ctx.close();

  // 8 Schluss: Startseite mit Hinweis
  s = await prep(b, { edition, lang, dev, pro: edition !== 'standard', scene: S.home }); film.page = s.page;
  await overlay(s.page, L(edition === 'standard' ? 'endStd' : 'endSchool'), dev); await film.hold(2.2);
  await s.ctx.close();

  const secs = film.seconds;
  if (secs < 15.5 || secs > 29.5) throw new Error(`Laenge ${secs.toFixed(1)} s ausserhalb 15-30 s`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${tmp}/%05d.jpg`,
    '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
    '-vf', `scale=${D.W}:${D.H}:flags=lanczos,format=yuv420p,setsar=1`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-profile:v', 'high', '-level:v', '4.0',
    '-b:v', '11M', '-minrate', '10M', '-maxrate', '12M', '-bufsize', '12M', '-x264-params', 'nal-hrd=cbr:force-cfr=1', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2', '-shortest', '-movflags', '+faststart', out]);
  rmSync(tmp, { recursive: true, force: true });
  return secs;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.slice(2);
  const b = await launch();
  for (const edition of ['standard', 'schule']) for (const lang of ['de', 'en']) for (const dev of ['iphone', 'ipad']) {
    if (only.length && !only.every(o => [edition, lang, dev].includes(o))) continue;
    const dir = `${process.env.OUT_VIDEO || new URL('../../store/medien/vorschauvideos', import.meta.url).pathname}/${edition === 'standard' ? 'Normal' : 'Schule'}/${lang.toUpperCase()}`;
    mkdirSync(dir, { recursive: true });
    const out = `${dir}/MathFunctions-${edition === 'standard' ? 'Normal' : 'Schule'}-${lang.toUpperCase()}-${DEV[dev].dir}.mp4`;
    const t0 = Date.now();
    const secs = await makeVideo(b, { edition, lang, dev, out });
    console.log(out, secs.toFixed(1) + ' s', ((Date.now() - t0) / 1000).toFixed(0) + ' s Rechenzeit');
  }
  await b.close();
}
