import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const css = read('app/globals.css');
const page = read('app/page.tsx');
const ticker = read('components/vlk/edition-ticker.tsx');
const block = css.slice(css.indexOf('v38.27 — коротший шлях'));

test('v38.27: порожній аркуш читання показує той самий порядок роботи, що й головний екран', () => {
  // Кроки з'являються лише тоді, коли є що відкривати: у стані «немає збігів»
  // лікарю потрібна інша порада, а не шлях.
  const empty = page.slice(page.indexOf('Оберіть спеціальність або введіть запит.'));
  const steps = empty.slice(0, empty.indexOf('</div>'));
  assert.match(steps, /listArticles\.length \? \(\s*<ol className="reader-path-steps" aria-label="Порядок роботи">/);
  for (const [n, label] of [[1, 'Знайдіть статтю'], [2, 'Оберіть пункт'], [3, 'Прочитайте пояснення']]) {
    assert.ok(steps.includes(`<li><span>${n}</span>${label}</li>`), `крок ${n} «${label}» на місці`);
  }
  // Ті самі слова, що й у плашці героя: один словник шляху на весь застосунок.
  const hero = page.slice(page.indexOf('className="start-steps"'));
  for (const label of ['Знайдіть статтю', 'Оберіть пункт', 'Прочитайте пояснення']) {
    assert.ok(hero.slice(0, 400).includes(label), `герой і аркуш називають крок однаково: ${label}`);
  }
});

test('v38.27: кроки аркуша мають власний клас — кольори темної плашки героя на них не поширюються', () => {
  const empty = page.slice(page.indexOf('Оберіть спеціальність або введіть запит.'));
  assert.doesNotMatch(empty.slice(0, empty.indexOf('</div>')), /className="start-steps"/);
  assert.match(css, /\.reader-path-steps \{[^}]*color: var\(--ink-soft\)/);
  assert.match(css, /\.reader-path-steps li > span \{[^}]*color: var\(--accent-ink-strong\)/);
  // Герой лишається з власним, темним набором.
  assert.match(css, /\.start-steps \{ color: var\(--hero-muted\)/);
});

test('v38.27: дослівний результат Розкладу стоїть поза згорнутими деталями', () => {
  const start = page.indexOf('articleRules.map');
  const result = page.indexOf('<div data-schedule-result className="point-schedule-result">', start);
  const details = page.indexOf('<details className="point-norm-details">', start);
  assert.ok(result > 0 && details > result, 'результат іде перед <details>, а не всередині них');
  assert.match(page.slice(result, details), /Розклад · \{scheduleGraph === "all" \? "графу не обрано" : `графа \$\{scheduleGraph\}`\} · дослівно/);
  assert.match(page.slice(result, details), /\{contextual\.scheduleText \|\| "— \(клітинка цієї графи порожня\)"\}/);
  assert.match(css, /\.point-schedule-result \{[^}]*border-left: 3px solid var\(--accent-ink\)/);
  // Деталі лишаються згорнутими: аркуш не розростається сам собою.
  assert.doesNotMatch(page, /<details className="point-norm-details"[^>]*\bopen/);
});

test('v38.27: посилання на офіційне джерело видно як посилання і за нього можна влучити', () => {
  assert.match(css, /\.context-help > a \{[^}]*min-height: 44px/);
  assert.match(css, /\.context-help > a \{[^}]*text-decoration: underline/);
  assert.match(css, /\.context-help > a \{[^}]*color: var\(--accent-ink-strong\)/);
  assert.match(css, /\.context-help > a:focus-visible \{[^}]*outline: 2px solid var\(--accent-ink\)/);
  assert.match(read('components/vlk/review-context.tsx'), /<a href=\{CATEGORY_SOURCE\.n7414\.url\} target="_blank" rel="noreferrer">/);
});

test('v38.27: на вузькому екрані до реєстру статей ближче — смуга розрахунків і дубльований заголовок сховані', () => {
  assert.match(block, /@media \(max-width: 1023px\) \{\s*\.app-shell:has\(#vlk-panel-list\[data-active="true"\]\) \.therapist-tools-wrap \{ display: none; \}/);
  assert.match(block, /@media \(max-width: 1023px\) \{\s*\.sidebar-heading \{ display: none; \}/);
  // Ціль для дотику не меншає: щільніша шапка лишає 44 px на грубому вказівнику.
  assert.match(block, /@media \(pointer: coarse\) \{\s*\.sidebar-fold > summary \{ min-height: 44px; \}/);
  assert.match(page, /className="sidebar-heading mb-2 flex items-center justify-between gap-2"/);
});

test('v38.27: стрічка редакції тримає дві дати нарізно, кольори — лише з палітри', () => {
  assert.match(ticker, /Корпус: редакція \{EDITION\}/);
  assert.match(ticker, /джерело звірено /);
  assert.match(css, /\.edition-ticker-edition \{[^}]*color: var\(--foreground\)/);
  // Жодного нового кольору поза токенами в усьому блоці випуску.
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i);
  assert.doesNotMatch(block, /\brgb\(|\bhsl\(/i);
});
