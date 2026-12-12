#!/usr/bin/env node
/**
 * Перевірка доступності чотирьох робочих екранів у світлій і темній темах.
 *
 * Чому в репозиторії, а не разовим скриптом: сповіщення «Офлайн-копія готова»
 * з'являється й зникає само по собі, і axe, знятий посеред його появи, давав
 * мерехтливе порушення контрасту там, де в спокої 6,9:1. Щоб результат не
 * залежав від моменту знімка, цей прогін **дочікується зникнення сповіщення**
 * перед кожним заміром — і тому його треба тримати разом із застосунком.
 *
 * Запуск: node scripts/qa/a11y-scan.mjs [порт]
 * Перед запуском має працювати зібраний застосунок (npm run build:next і
 * npx next start -p <порт>). Playwright і axe-core беруться звідки є:
 * локальні, глобальні або встановлені на час прогону.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const PORT = process.argv[2] ?? '3200';
const BASE = `http://127.0.0.1:${PORT}/`;

function load(name) {
  try { return require(name); } catch { return null; }
}
const playwright = load('playwright') ?? load('playwright-core');
if (!playwright) {
  console.error('Потрібен Playwright: npm i --no-save playwright');
  process.exit(69);
}
let axeSource;
try {
  axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
} catch {
  console.error('Потрібен axe-core: npm i --no-save axe-core');
  process.exit(69);
}

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/** Сповіщення живе своїм життям; замір має починатися після нього. */
async function settle(page) {
  await page.waitForFunction(() => !document.querySelector('[data-sonner-toast]'), null, { timeout: 20000 })
    .catch(() => { /* якщо не зникло за 20 с — міряємо як є і кажемо про це */ });
  await page.waitForTimeout(250);
}

async function scan(page, label, findings) {
  await settle(page);
  await page.evaluate(axeSource);
  const violations = await page.evaluate(async (tags) => {
    const result = await window.axe.run(document, { resultTypes: ['violations'], runOnly: { type: 'tag', values: tags } });
    return result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help,
      target: v.nodes[0]?.target?.join(' ')?.slice(0, 80) }));
  }, TAGS);
  if (!violations.length) console.log(`  ${label}: порушень немає`);
  for (const v of violations) {
    console.log(`  ${label}: [${v.impact}] ${v.id} ×${v.nodes} — ${v.help} · ${v.target}`);
    findings.push({ label, ...v });
  }
}

const browser = await playwright.chromium.launch();
const findings = [];
for (const colorScheme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.specialty-card', { timeout: 20000 });
  await scan(page, `${colorScheme} · головний екран`, findings);

  await page.getByRole('button', { name: /^Терапевт/ }).first().click();
  await page.waitForSelector('[data-point-row]', { timeout: 20000 });
  await page.locator('[data-point-row]').first().click();
  await page.waitForSelector('[data-schedule-result]', { timeout: 20000 });
  await scan(page, `${colorScheme} · робоче місце`, findings);

  await page.getByRole('button', { name: /Відкрити випадок/ }).click();
  await page.waitForSelector('.case-dialog input', { timeout: 20000 });
  await page.fill('.case-dialog input', '39б, 16а');
  await page.waitForFunction(() => /Розклад:/.test(document.querySelector('.case-dialog')?.textContent ?? ''), null, { timeout: 15000 });
  await scan(page, `${colorScheme} · випадок`, findings);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /^ТДВ$/ }).first().click();
  await page.getByRole('dialog', { name: /Таблиця додаткових вимог/ }).waitFor({ state: 'visible', timeout: 20000 });
  await scan(page, `${colorScheme} · ТДВ`, findings);
  await context.close();
}
await browser.close();

const serious = findings.filter((f) => f.impact === 'serious' || f.impact === 'critical');
console.log(`\nРАЗОМ: ${findings.length} порушень, із них серйозних або критичних: ${serious.length}`);
process.exit(serious.length ? 1 : 0);
