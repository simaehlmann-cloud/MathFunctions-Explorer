// Erzeugt alle Store-Screenshots: Ausgabe x Sprache x Geraet x Szene.
// Aufruf siehe store/README.md. Filter als Argumente: standard|schule, de|en, iphone|ipad, Szenenname.
import { mkdirSync, readFileSync } from 'node:fs';
import { launch, open, statusBar } from './lib.mjs';
import * as S from './scenes.mjs';
import { SCENES, CAP, CHIP, PRO_TAG } from './captions.mjs';

export const DEVICES = {
  iphone: { w: 402, h: 874, dpr: 3, W: 1206, H: 2622, dir: 'iPhone-6.3' },
  ipad: { w: 1032, h: 1376, dpr: 2, W: 2064, H: 2752, dir: 'iPad-13' }
};
export const EDITIONS = { standard: 'http://localhost:8000', schule: 'http://localhost:8001' };
const OUT = process.env.OUT || new URL('../../store/medien/screenshots', import.meta.url).pathname;

function frameHtml({ dev, img, cap, lang, edition, idx }) {
  const D = DEVICES[dev];
  const ipad = dev === 'ipad';
  const [h1, sub] = cap[lang];
  const scale = ipad ? 0.74 : 0.76;
  const iw = Math.round(D.W * scale), ih = Math.round(D.H * scale);
  const top = Math.round(D.H - ih - (ipad ? 0 : 0) + (ipad ? 60 : 90));
  const chip = idx === 0 ? `<div class="chip">${CHIP[edition][lang]}</div>`
    : (edition === 'standard' && cap.pro ? `<div class="chip pro">${PRO_TAG[lang]}</div>` : '');
  const f = ipad ? 1.25 : 1;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:${D.W}px;height:${D.H}px;overflow:hidden}
  body{background:linear-gradient(165deg, ${cap.accent} 0%, ${cap.accent} 38%, #0f1a33 100%);font-family:"Inter Display","Inter",sans-serif;color:#fff;position:relative}
  .cap{position:absolute;left:0;right:0;top:${Math.round(120 * f)}px;text-align:center;padding:0 ${Math.round(70*f)}px}
  h1{margin:0;font-weight:800;font-size:${Math.round(96 * f)}px;line-height:1.06;letter-spacing:-.02em}
  p{margin:${Math.round(30*f)}px 0 0;font-weight:500;font-size:${Math.round(46 * f)}px;line-height:1.25;opacity:.92}
  .chip{display:inline-block;margin-top:${Math.round(30*f)}px;padding:${Math.round(12*f)}px ${Math.round(30*f)}px;border-radius:999px;background:rgba(255,255,255,.18);border:2px solid rgba(255,255,255,.45);font-weight:700;font-size:${Math.round(38*f)}px}
  .chip.pro{background:#fbbf24;color:#3b2500;border-color:#fbbf24}
  .shot{position:absolute;left:${Math.round((D.W - iw) / 2)}px;top:${D.H - ih + Math.round(ipad ? 40 : 60)}px;width:${iw}px;height:${ih}px;
    border-radius:${ipad ? 56 : 90}px;overflow:hidden;box-shadow:0 30px 90px rgba(0,0,0,.45);outline:${ipad ? 14 : 16}px solid #111;background:#000}
  .shot img{width:100%;height:100%;display:block}
  </style></head><body><div class="cap"><h1>${h1}</h1><p>${sub}</p>${chip}</div>
  <div class="shot"><img src="data:image/png;base64,${img}"></div></body></html>`;
}

export async function shootRaw(browser, { edition, lang, dev, scene }) {
  const D = DEVICES[dev];
  const pro = edition === 'standard' ? scene !== 'home' : true;
  const { page, ctx } = await open(browser, { w: D.w, h: D.h, dpr: D.dpr, lang, pro, base: EDITIONS[edition] });
  await S.seedProgress(page, !pro);
  await S[scene](page, dev === 'ipad');
  await statusBar(page, dev, lang);
  const buf = await page.screenshot({ type: 'png' });
  await ctx.close();
  return buf;
}

export async function compose(browser, { dev, raw, scene, lang, edition, idx }) {
  const D = DEVICES[dev];
  const ctx = await browser.newContext({ viewport: { width: D.W, height: D.H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.setContent(frameHtml({ dev, img: raw.toString('base64'), cap: CAP[scene], lang, edition, idx }));
  await page.waitForTimeout(150);
  const buf = await page.screenshot({ type: 'png' });
  await ctx.close();
  return buf;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.slice(2);
  const { writeFileSync } = await import('node:fs');
  const b = await launch();
  for (const edition of Object.keys(EDITIONS)) for (const lang of ['de', 'en']) for (const dev of Object.keys(DEVICES)) {
    if (only.length && !only.every(o => [edition, lang, dev].includes(o) || SCENES.includes(o) )) continue;
    const dir = `${OUT}/${edition === 'standard' ? 'Normal' : 'Schule'}/${lang.toUpperCase()}/${DEVICES[dev].dir}`;
    mkdirSync(dir, { recursive: true });
    for (const [i, scene] of SCENES.entries()) {
      if (only.some(o => SCENES.includes(o)) && !only.includes(scene)) continue;
      const raw = await shootRaw(b, { edition, lang, dev, scene });
      const fin = await compose(b, { dev, raw, scene, lang, edition, idx: i });
      writeFileSync(`${dir}/${String(i + 1).padStart(2, '0')}-${scene}.png`, fin);
      console.log(dir, scene);
    }
  }
  await b.close();
}
