// node tests/release.mjs <index.html>
// The shipped file, untouched, driven only through its own buttons: menu -> skirmish -> orders -> pause tabs -> save -> continue.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
// Served locally: headless Chromium sometimes hands an empty localStorage to any file:// page after a reload,
// even a blank one, which would hide what this test is about.
const html = readFileSync(resolve(process.argv[2]));
const server = createServer((q, r) => { r.writeHead(q.url === '/' ? 200 : 204, { 'content-type': 'text/html; charset=utf-8' }); r.end(q.url === '/' ? html : undefined); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const home = `http://127.0.0.1:${server.address().port}/`;
await Promise.all([['uk', 'high'], ['en', 'balanced'], ['ru', 'low']].map(async ([lang, quality]) => {
  const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), errors = [], outside = [];
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('request', r => /^https?:/.test(r.url()) && !r.url().startsWith(home) && outside.push(r.url()));
  await page.addInitScript(([l, q]) => { if (!localStorage.getItem('ashfall-language-v1')) { localStorage.setItem('ashfall-language-v1', l); localStorage.setItem('ashfall-graphics-v1', q); } }, [lang, quality]);
  const steps = [];
  try {
    await page.goto(home);
    await page.locator('#sorties button:visible').nth(2).click();
    await page.locator('button:visible', { hasText: /До бою|Deploy|В бой|Почати|Start|Начать/i }).last().click();
    await page.waitForFunction(() => document.getElementById('mapLoading').hidden && document.getElementById('briefing').hidden, null, { timeout: 60000 }); steps.push('battle');
    await page.waitForTimeout(2500);
    await page.keyboard.press('f'); await page.mouse.click(520, 330, { button: 'right' }); await page.waitForTimeout(2500); steps.push('orders');
    await page.keyboard.press('p');
    for (const tab of ['graphics', 'controls', 'radio', 'sound']) { await page.click('#pauseTab-' + tab); if (!await page.isVisible('#pausePane-' + tab)) throw Error('pause tab ' + tab); }
    steps.push('pause tabs');
    const versions = () => page.evaluate(() => Object.keys(localStorage).map(k => { try { const o = JSON.parse(localStorage[k]); return Array.isArray(o.units) ? o.version : null; } catch { return null; } }).filter(Boolean));
    await page.locator('#pauseModal button:visible', { hasText: /Зберегти|Save|Сохранить/ }).first().click(); await page.waitForTimeout(400);
    const v = await versions(); if (!v.includes(3)) throw Error('save version ' + v); steps.push('saved v' + v);
    await page.reload(); await page.waitForTimeout(1200);
    await page.locator('button:visible', { hasText: /Продовжити|Continue|Продолжить/ }).first().click();
    await page.waitForFunction(() => document.getElementById('briefing').hidden, null, { timeout: 60000 }); await page.waitForTimeout(1500); steps.push('continued');
  } catch (e) { errors.push('STOPPED ' + String(e).split('\n')[0]); }
  if (process.argv[3]) await page.screenshot({ path: `${process.argv[3]}/release-${lang}.png` });
  console.log(errors.length || outside.length ? 'FAIL' : 'PASS', lang, quality, steps.join(' > '), errors.slice(0, 3).join(' | '), outside.length ? 'NETWORK ' + outside.slice(0, 2) : 'no network requests');
  await browser.close();
}));
server.close();
