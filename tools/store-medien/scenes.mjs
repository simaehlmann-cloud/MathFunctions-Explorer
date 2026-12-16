// Szenen fuer Screenshots und Videos. Jede Funktion bringt die Seite in den
// gewuenschten Zustand (Viewport-Aufnahme danach).
export const wait = (page, ms = 250) => page.waitForTimeout(ms);

/** free: normale App ohne Kauf - dann nur die kostenlosen ersten Schritte. */
export async function seedProgress(page, free = false) {
  await page.evaluate((free) => {
    const P = MFE.paths.paths, st = {};
    const done = (pid, n) => { st[pid] = {}; P[pid].steps.slice(0, n).forEach(s => st[pid][s.id] = { s: 'done', best: 5, n: 5 }); };
    if (free) { done('linear', 1); done('quadratic', 1); }
    else { done('linear', 4); done('quadratic', 3); done('exponential', 1); }
    MFE.paths.core.saveStore(st);
  }, free);
}

export async function setSlider(page, scope, id, value, commit = true) {
  await page.evaluate(({ scope, id, value, commit }) => {
    const r = document.querySelector(`${scope} input[type=range][id$="slider-${id}"]`);
    r.value = String(value);
    r.dispatchEvent(new Event('input', { bubbles: true }));
    if (commit) r.dispatchEvent(new Event('change', { bubbles: true }));
  }, { scope, id, value, commit });
}

export async function home(page) {
  await page.evaluate(() => { window.scrollTo(0, 0); });
  await page.click('#btn-home');
  await wait(page, 300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(page);
}

export async function lesson(page) {
  await page.evaluate(() => MFE.paths.openLesson('quadratic', 3));
  await wait(page, 300);
  await page.locator('#lesson-panel .quiz-opt').nth(0).click();
  await wait(page, 300);
  await setSlider(page, '#lesson-sliders', 'd', 2);
  await setSlider(page, '#lesson-sliders', 'e', -1);
  await wait(page, 400);
  await page.evaluate(() => window.scrollTo(0, 0));
}

export async function explorer(page, hash, opts = [], tab = 'explorer') {
  await page.evaluate((hash) => { location.hash = hash; }, hash);
  await page.reload();
  await wait(page, 500);
  for (const o of opts) {
    await page.evaluate((o) => { const el = document.querySelector('#' + o); if (el && !el.checked) el.click(); }, o);
  }
  await wait(page, 300);
  await page.evaluate(() => window.scrollTo(0, 0));
}

export async function calculus(page) {
  await explorer(page, '#f=cubic&a=0.25&b=0&c=-3&d=1&vx=-6,6&vy=-7,7', ['opt-derivative', 'opt-tangent']);
}

export async function table(page, wide) {
  await explorer(page, '#f=exponential&a=0.5&b=2&c=0&vx=-4,5&vy=-1,9', ['opt-helpers', 'opt-quot']);
  if (!wide) { await page.click('#tab-btn-table'); await wait(page); }
  await page.evaluate(() => document.querySelector('#btn-gen-table')?.click());
  await wait(page, 300);
  await page.evaluate(() => window.scrollTo(0, 0));
}

export async function trap(page) {
  await explorer(page, '#f=linear&m=1&b=0&vx=-8,8&vy=-8,8');
  await page.click('#tab-btn-quiz'); await wait(page);
  await page.click('#quiz-modes [data-mode="trap"]'); await wait(page, 400);
  await page.evaluate(() => window.scrollTo(0, 0));
}

export async function code(page) {
  await page.evaluate(() => MFE.paths.openOverview ? MFE.paths.openOverview('linear') : null);
  await wait(page, 300);
  await page.evaluate(() => document.querySelector('#btn-lp-code')?.click());
  await wait(page, 500);
}

export async function trigDark(page) {
  await explorer(page, '#f=sinus&a=2&b=1&c=0.7853982&d=0&vx=-6.5,6.5&vy=-2.5,2.5&pi=1', ['opt-roots']);
  await page.evaluate(() => { const b = document.querySelector('#btn-theme'); if (document.documentElement.dataset.theme !== 'dark') b.click(); });
  await wait(page, 400);
}

export async function teacher(page) {
  await home(page);
  await page.click('#card-teacher'); await wait(page, 300);
  await page.evaluate(() => document.querySelector('#btn-teacher-generate')?.click());
  await wait(page, 400);
  await page.evaluate(() => window.scrollTo(0, 0));
}
