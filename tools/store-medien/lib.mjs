// Playwright ist bewusst KEINE Abhaengigkeit des Repos (nur fuer die Store-Medien
// noetig). Pfad ueber PLAYWRIGHT setzen, falls nicht global installiert.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
export async function launch() {
  return chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update', '--disable-sync'] });
}
export async function open(browser, { w, h, dpr = 1, lang = 'de', pro = true, base = 'http://localhost:8000', theme = 'light', seed = true }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, serviceWorkers: 'block', bypassCSP: true, isMobile: w < 900, hasTouch: true, colorScheme: theme, locale: lang === 'de' ? 'de-DE' : 'en-US' });
  await ctx.addInitScript(({ lang, pro, theme }) => {
    window.cordova = { platformId: 'ios' };
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.clear();
      localStorage.setItem('mfe:pro', pro ? '1' : '0');
      localStorage.setItem('mfe:v3', JSON.stringify({ lang, theme, display: 'normal', snap: true, split: true, symbols: {}, rev: 2 }));
    }
    // iOS zeigt system-ui als SF Pro; Inter kommt dem am naechsten. Unter
    // Linux loest system-ui sonst je nach Element unterschiedlich auf.
    document.addEventListener('DOMContentLoaded', () => {
      const st = document.createElement('style');
      st.textContent = ':root{--ff-ui:"Inter",-apple-system,sans-serif !important} dialog,button,input,select,textarea{font-family:inherit}';
      document.head.append(st);
    });
  }, { lang, pro, theme });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('pageerror:', e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text()); });
  await page.goto(base + '/index.html');
  await page.waitForTimeout(400);
  return { ctx, page };
}

/** iOS-Statusleiste nachstellen (im Browser ist safe-area 0). */
export async function statusBar(page, device, lang) {
  await page.evaluate(({ device, lang }) => {
    const dark = document.documentElement.dataset.theme === 'dark';
    const fg = dark ? '#fff' : '#000';
    const ipad = device === 'ipad';
    const H = ipad ? 24 : 54;
    const st = document.createElement('style');
    st.textContent = `.app-header{padding-top:calc(.6rem + ${H}px)!important}
      #mfe-sb{position:fixed;left:0;right:0;top:0;height:${H}px;z-index:9999;pointer-events:none;
        font:600 ${ipad ? 13 : 17}px/1 "Inter","Helvetica Neue",Arial,sans-serif;color:${fg};letter-spacing:-.01em}
      #mfe-sb .t{position:absolute;left:${ipad ? 20 : 52}px;top:${ipad ? 6 : 19}px}
      #mfe-sb .r{position:absolute;right:${ipad ? 18 : 28}px;top:${ipad ? 6 : 19}px;display:flex;gap:${ipad ? 6 : 6}px;align-items:center}
      #mfe-sb .di{position:absolute;left:50%;top:11px;width:124px;height:36px;margin-left:-62px;border-radius:20px;background:#000}`;
    document.head.append(st);
    const sb = document.createElement('div'); sb.id = 'mfe-sb';
    const date = lang === 'de' ? 'Mi. 16. Dez.' : 'Wed 16 Dec';
    const bars = `<svg width="18" height="12" viewBox="0 0 18 12"><g fill="${fg}"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></g></svg>`;
    const wifi = `<svg width="16" height="12" viewBox="0 0 16 12"><g fill="none" stroke="${fg}" stroke-width="2" stroke-linecap="round"><path d="M1.5 4.3a9.5 9.5 0 0 1 13 0"/><path d="M4.2 7.1a5.6 5.6 0 0 1 7.6 0"/></g><circle cx="8" cy="10.2" r="1.6" fill="${fg}"/></svg>`;
    const batt = `<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="${fg}" stroke-opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2" fill="${fg}"/><rect x="24.5" y="4.3" width="1.8" height="4.4" rx=".9" fill="${fg}" fill-opacity=".4"/></svg>`;
    sb.innerHTML = `<span class="t">9:41${ipad ? '&nbsp;&nbsp;' + date : ''}</span>${ipad ? '' : '<span class="di"></span>'}<span class="r">${ipad ? '' : bars}${wifi}${ipad ? '<span style="font-size:12px">100 %</span>' : ''}${batt}</span>`;
    document.body.append(sb);
  }, { device, lang });
  await page.waitForTimeout(150);
}
