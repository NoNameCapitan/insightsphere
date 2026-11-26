// Тонкий шар наскрізних перевірок: шість шляхів, якими лікар справді ходить.
// Перевіряє поведінку в браузері, а не текст сирців — на відміну від решти tests/.
// Запуск: npm run test:e2e (scripts/run-e2e.mjs піднімає зібраний застосунок).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test, { after, before } from 'node:test';

const BASE = process.env.VLK_E2E_URL ?? 'http://127.0.0.1:3399';

let chromium = null;
try {
  const mod = await import('playwright');
  chromium = mod.chromium ?? mod.default?.chromium ?? null;
} catch {
  // ESM не бачить NODE_PATH, тому глобально встановлений Playwright
  // (образ CI, машина розробника) дістаємо через CJS-резолвер.
  try { chromium = createRequire(import.meta.url)('playwright').chromium ?? null; }
  catch { /* Playwright не встановлено: шар пропускається, решта тестів не залежить від нього. */ }
}

const skip = chromium ? false : 'Playwright недоступний — встановіть playwright, щоб прогнати e2e';

let browser = null;
before(async () => { if (chromium) browser = await chromium.launch(); });
after(async () => { if (browser) await browser.close(); });

/** Нова вкладка з чистим сховищем: кожен шлях починається з того самого стану. */
async function open(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    // 503 від /api/edition-status очікуваний там, де сховище статусу не налаштоване.
    if (message.type() === 'error' && !/edition-status|503/.test(message.text())) errors.push(`console: ${message.text()}`);
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.specialty-card', { timeout: 20000 });
  return { context, page, errors };
}

test('1. пошук за кодом МКХ-10 веде до статті, пункту й дослівного Розкладу', { skip }, async () => {
  const { context, page, errors } = await open();
  await page.fill('#vlk-search', 'I10');
  await page.waitForSelector('[data-article-row]', { timeout: 15000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-point-row]', { timeout: 15000 });

  const header = await page.locator('.article-header').first().textContent();
  assert.match(header ?? '', /I10-I15/, 'у шапці статті видно діапазон МКХ-10, за яким шукали');

  const current = page.locator('[data-article-row][aria-current="true"]').first();
  assert.equal(await current.count(), 1, 'відкрита стаття позначена в реєстрі');
  assert.ok(await current.isVisible(), 'позначений рядок прокручено у видиму зону — лікар бачить, де він');

  await page.locator('[data-point-row]').first().click();
  const result = page.locator('[data-schedule-result]').first();
  await result.waitFor({ state: 'visible', timeout: 10000 });
  const text = (await result.textContent() ?? '').trim();
  assert.ok(text.length > 0, 'дослівний результат Розкладу видно одразу, без додаткового кліку');
  assert.equal(await page.locator('.point-norm-details[open]').count(), 0, 'деталі лишаються згорнутими');
  assert.deepEqual(errors, [], 'сторінка без помилок');
  await context.close();
});

test('2. вибір графи змінює підпис і дослівну клітинку Розкладу', { skip }, async () => {
  const { context, page, errors } = await open();
  await page.getByRole('button', { name: /^Терапевт/ }).first().click();
  await page.waitForSelector('[data-point-row]', { timeout: 15000 });
  await page.locator('[data-point-row]').first().click();
  const label = page.locator('[data-schedule-result] p').first();
  await label.waitFor({ state: 'visible', timeout: 10000 });
  assert.match((await label.textContent()) ?? '', /графу не обрано/, 'доки графи немає, це сказано прямо');

  const fold = page.locator('summary', { hasText: 'Параметри огляду' }).first();
  if (await fold.count()) await fold.click();
  const trigger = page.locator('#schedule-graph').first();
  await trigger.click();
  await page.getByRole('option', { name: /Графа I\b/ }).first().click();
  await page.waitForFunction(() => /графа I/.test(document.querySelector('[data-schedule-result] p')?.textContent ?? ''), null, { timeout: 10000 });

  const body = (await page.locator('[data-schedule-result] p').nth(1).textContent() ?? '').trim();
  assert.ok(body.length > 0, 'клітинка обраної графи має дослівний текст або явну позначку порожньої');
  assert.deepEqual(errors, [], 'сторінка без помилок');
  await context.close();
});

test('3. таблиця ТДВ відкривається й закривається Escape', { skip }, async () => {
  const { context, page, errors } = await open();
  await page.getByRole('button', { name: /^ТДВ$/ }).first().click();
  // Ім'я діалогу — частина перевірки: відкритися має саме Додаток 3, а не будь-яке вікно.
  const dialog = page.getByRole('dialog', { name: /Таблиця додаткових вимог/ });
  await dialog.waitFor({ state: 'visible', timeout: 15000 });
  assert.equal(await dialog.count(), 1, 'відкрито саме таблицю додаткових вимог');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached', timeout: 10000 }).catch(async () => {
    assert.equal(await page.getByRole('dialog').count(), 0, 'Escape закриває таблицю');
  });
  assert.deepEqual(errors, [], 'сторінка без помилок');
  await context.close();
});

test('4. випадок зводить пункти з двох статей', { skip }, async () => {
  const { context, page, errors } = await open();
  await page.getByRole('button', { name: /Відкрити випадок/ }).click();
  await page.waitForSelector('.case-dialog input', { timeout: 15000 });
  await page.fill('.case-dialog input', '39б, 16а');
  await page.waitForFunction(() => /Розклад:/.test(document.querySelector('.case-dialog')?.textContent ?? ''), null, { timeout: 10000 });

  const dialog = page.locator('.case-dialog');
  assert.equal(await page.inputValue('.case-dialog input'), '39б, 16а', 'введений перелік не переписано');
  assert.ok(await dialog.locator('[data-overall-kind]').count() >= 1, 'показано сукупний стан випадку');
  assert.match(((await dialog.textContent()) ?? '').slice(0, 800), /Розклад:/, 'зведення називає стан за Розкладом');
  assert.deepEqual(errors, [], 'сторінка без помилок');
  await context.close();
});

test('5. офлайн: перезавантаження лишає робоче місце доступним', { skip }, async () => {
  const { context, page } = await open();
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker?.getRegistration())?.active), null, { timeout: 20000 });
  // Друге відкриття — вже під керуванням service worker: це й є стан лікаря,
  // який користувався застосунком раніше, а тепер лишився без мережі.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller), null, { timeout: 20000 });
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.specialty-card', { timeout: 20000 });
  assert.equal(await page.locator('#welcome-title').count(), 1, 'головний екран відкривається без мережі');
  assert.ok(await page.locator('.specialty-card').count() >= 8, 'перелік спеціальностей доступний офлайн');
  await context.setOffline(false);
  await context.close();
});

test('6. клавіатура: Enter розкриває пункт, Escape повертає фокус', { skip }, async () => {
  const { context, page, errors } = await open();
  await page.getByRole('button', { name: /^Терапевт/ }).first().click();
  await page.waitForSelector('[data-point-row]', { timeout: 15000 });

  const row = page.locator('[data-point-row]').first();
  await row.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('[data-point-row]')?.getAttribute('aria-expanded') === 'true', null, { timeout: 10000 });
  assert.equal(await row.getAttribute('aria-expanded'), 'true', 'пункт розкривається з клавіатури');

  const opener = page.getByRole('button', { name: /Відкрити випадок/ });
  await opener.click();
  await page.getByRole('dialog').waitFor({ state: 'visible', timeout: 15000 });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelectorAll('[role="dialog"]').length === 0, null, { timeout: 10000 });
  const focused = await page.evaluate(() => document.activeElement?.textContent ?? '');
  assert.match(focused, /Випадок/, 'після Escape фокус повертається на кнопку, якою відкривали');
  assert.deepEqual(errors, [], 'сторінка без помилок');
  await context.close();
});

test('7. швидкий пресет виставляє всі параметри огляду одним дотиком', { skip }, async () => {
  const { context, page, errors } = await open();
  await page.getByRole('button', { name: /^Терапевт/ }).first().click();
  await page.waitForSelector('[data-point-row]', { timeout: 15000 });
  const fold = page.locator('summary', { hasText: 'Параметри огляду' }).first();
  if (await fold.count()) await fold.click();
  await page.locator('[data-review-preset="contract-ii"]').first().click();
  await page.waitForFunction(() => document.querySelector('[data-review-preset="contract-ii"]')?.getAttribute('aria-pressed') === 'true', null, { timeout: 10000 });

  assert.match((await page.locator('.review-preset-summary').first().textContent()) ?? '', /контракт, графа II/i, 'підпис називає виставлений стан');
  assert.match((await page.locator('#examinee-type').first().textContent()) ?? '', /Кандидат на контракт/);
  assert.match((await page.locator('#schedule-graph').first().textContent()) ?? '', /Графа II/);
  // Пресет не має лишати суперечності, про яку застосунок сам попереджає.
  assert.equal(await page.locator('.context-problem, [data-context-problem]').count(), 0, 'без попередження про суперечність');
  assert.deepEqual(errors, [], 'сторінка без помилок');
  await context.close();
});

test('8. текст для протоколу копіюється, чернетка випадку переживає перезавантаження', { skip }, async () => {
  const { context, page, errors } = await open({ permissions: ['clipboard-read', 'clipboard-write'] });
  await page.getByRole('button', { name: /^Терапевт/ }).first().click();
  await page.waitForSelector('[data-point-row]', { timeout: 15000 });
  await page.locator('[data-point-row]').first().click();
  await page.locator('[data-copy-for-protocol]').first().click();
  await page.waitForFunction(async () => (await navigator.clipboard.readText()).includes('Наказ МОУ №402'), null, { timeout: 10000 });

  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(copied, /^Стаття \d+/, 'текст починається зі статті');
  assert.match(copied, /МКХ-10 за Розкладом хвороб:/, 'код МКХ усередині');
  assert.match(copied, /Не є постановою ВЛК/, 'застереження на місці');

  await page.getByRole('button', { name: /Відкрити випадок/ }).click();
  await page.waitForSelector('.case-dialog input', { timeout: 15000 });
  await page.fill('.case-dialog input', '39б, 16а');
  await page.fill('#case-height', '172');
  await page.waitForFunction(() => /Розклад:/.test(document.querySelector('.case-dialog')?.textContent ?? ''), null, { timeout: 10000 });
  await page.keyboard.press('Escape');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.specialty-card', { timeout: 20000 });
  await page.getByRole('button', { name: /Відкрити випадок/ }).click();
  await page.waitForSelector('.case-dialog input', { timeout: 15000 });
  await page.waitForFunction(() => document.querySelector('.case-dialog input')?.value === '39б, 16а', null, { timeout: 10000 });
  assert.equal(await page.inputValue('#case-height'), '172', 'показник відновлено разом із пунктами');

  await page.locator('[data-case-clear]').first().click();
  await page.waitForFunction(() => document.querySelector('.case-dialog input')?.value === '', null, { timeout: 10000 });
  assert.equal(await page.inputValue('#case-height'), '', 'очищення прибирає й показники');
  assert.deepEqual(errors, [], 'сторінка без помилок');
  await context.close();
});
