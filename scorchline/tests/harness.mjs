// Shared browser harness. The test build is the real build plus one line that exposes the
// game closure as window.__t(code); shipped builds never contain it.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assemble } from '../tools/build.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const ANCHOR = 'slot(recentSlot());showHome();';
export function testBuild(out) {
  const html = assemble();
  if (html.split(ANCHOR).length !== 2) throw new Error('test hook anchor not unique');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html.replace(ANCHOR, () => ANCHOR + '\nwindow.__t=code=>eval(code);'));
  return out;
}
export async function open(file, { lang = 'uk', quality = 'balanced', width = 1440, height = 900, storage = {}, scale = 1 } = {}) {
  if (!existsSync(file)) throw new Error('missing ' + file);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e.stack || e)));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  // Settings are written from an empty page of the same origin. A script that runs before every load would be shorter, but
  // Chromium then loses the storage of a file:// page on some reloads (an empty page too; without such a script never).
  const blank = join(tmpdir(), 'scorchline-blank.html'); writeFileSync(blank, '<!doctype html><title>.</title>');
  await page.goto(pathToFileURL(blank).href);
  await page.evaluate(([lang, quality, storage]) => {
    localStorage.setItem('ashfall-language-v1', lang);
    localStorage.setItem('ashfall-graphics-v1', quality);
    for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
  }, [lang, quality, storage]);
  await page.goto(pathToFileURL(resolve(file)).href, { timeout: 90000 });
  await page.waitForFunction(() => typeof window.__t === 'function', null, { timeout: 60000 });
  const t = code => page.evaluate(c => window.__t(c), code);
  // GPU=1 runs any suite with the WebGL stage on, drawn by the processor where there is no card.
  if (process.env.GPU) await t('window.Optics&&(Optics.force=true)');
  return { browser, page, errors, t, close: () => browser.close() };
}
// Wait for art, then run `task` (an expression inside the game closure) through the real loading path.
export async function start(g, task) {
  await g.t(`prepareMap(()=>{${task}})`);
  await g.page.waitForFunction(() => window.__t("$('mapLoading').hidden&&state.started"), null, { timeout: 60000 });
}
