/* ==========================================================================
   tools/schule-test.mjs  ·  Schulversion pruefen, ohne macOS-Laeufer
   --------------------------------------------------------------------------
   Aufruf:  node tools/schule-test.mjs      (npm run schule)

   1. Kopiert das Repo in einen Temp-Ordner (ohne .git, node_modules, dist,
      build; node_modules wird verlinkt).
   2. Baut die Kopie mit tools/make-schule.mjs zur Schulversion um.
   3. Ein zweiter Aufruf MUSS abbrechen (Ersetzungen greifen genau einmal).
   4. tools/check.mjs mit MFE_EDITION=schule, tools/smoke.mjs schule,
      tools/build-www.mjs - und dist/ wird nachgeprueft.
   Das Repo selbst bleibt unangetastet.
   ========================================================================== */
import { cpSync, mkdtempSync, rmSync, symlinkSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['.git', 'node_modules', 'dist', 'build', 'store']);
const tmp = mkdtempSync(path.join(os.tmpdir(), 'mfe-schule-'));
let ok = false;

function run(args, env = {}) {
  return execFileSync(process.execPath, args, {
    cwd: tmp, env: { ...process.env, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
  });
}

try {
  cpSync(ROOT, tmp, {
    recursive: true,
    filter: (src) => !SKIP.has(path.relative(ROOT, src).split(path.sep)[0])
  });
  if (existsSync(path.join(ROOT, 'node_modules'))) {
    symlinkSync(path.join(ROOT, 'node_modules'), path.join(tmp, 'node_modules'), 'dir');
  }

  const fails = [];
  const { makeSchule, SCHUL_ID } = await import(path.join(tmp, 'tools/make-schule.mjs'));
  makeSchule(tmp);

  // Zweiter Lauf: muss scheitern, sonst koennte ein Teil doppelt oder gar
  // nicht ersetzt worden sein, ohne dass es auffiele.
  let second = false;
  try { makeSchule(tmp); second = true; } catch { /* erwartet */ }
  if (second) fails.push('make-schule.mjs laeuft ein zweites Mal ohne Fehler durch');

  try { process.stdout.write(run(['tools/check.mjs'], { MFE_EDITION: 'schule' })); }
  catch (e) { fails.push('check.mjs (Schulversion):\n' + (e.stdout || '') + (e.stderr || '')); }

  try { process.stdout.write(run(['tools/smoke.mjs', 'schule'])); }
  catch (e) { fails.push('smoke.mjs schule:\n' + (e.stdout || '') + (e.stderr || '')); }

  try {
    run(['tools/build-www.mjs']);
    const lic = readFileSync(path.join(tmp, 'dist/js/licence.js'), 'utf8');
    if (!lic.includes("const EDITION = 'schule';")) fails.push('dist/js/licence.js ist nicht die Schulversion');
    const cfg = readFileSync(path.join(tmp, 'config.xml'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    if (!cfg.includes(`<widget id="${SCHUL_ID}"`)) fails.push('config.xml: Bundle-ID der Schulversion fehlt');
    if (cfg.includes('cordova-plugin-mfe-store')) fails.push('config.xml: Kauf-Plugin noch eingebunden');
  } catch (e) { fails.push('build-www.mjs:\n' + (e.stdout || '') + (e.stderr || '')); }

  // Das Repo selbst muss die normale App bleiben.
  if (!readFileSync(path.join(ROOT, 'js/licence.js'), 'utf8').includes("const EDITION = 'standard';")) {
    fails.push('Im Repo steht nicht mehr die normale App (EDITION)');
  }

  if (fails.length) {
    console.error('Schulversion: FEHLER');
    for (const f of fails) console.error('  · ' + f);
  } else {
    console.log('Schulversion: Umbau, Selbsttest, Klickdurchlauf und Build bestanden.');
    ok = true;
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(ok ? 0 : 1);
