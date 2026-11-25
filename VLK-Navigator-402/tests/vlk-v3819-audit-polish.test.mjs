import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ARTICLE_RULES } from '../lib/vlk-rules.ts';
import { parseCasePoints } from '../lib/vlk-case.ts';
import { caseScheduleOutcomes } from '../lib/vlk-case-schedule.ts';
import { caseOverallStatus } from '../lib/vlk-case-overall.ts';
import { scheduleOutcome } from '../lib/vlk-review-context.ts';
import { classifyOutcome } from '../lib/vlk-outcomes.ts';
import { explanationTables } from '../lib/vlk-explanation-tables.ts';
import { EXPLANATION as ARTICLE_38 } from '../lib/explanations/article-38.ts';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const css = read('app/globals.css');
const controller = read('components/vlk/clinical-motion-controller.ts');
const context = { examineeType: 'Військовозобов’язаний', scheduleGraph: 'all' };

/** v38.19: аудит достовірності, виправлення вводу та полірування. Нормативний шар не змінювався. */

test('a Latin look-alike letter is named, not reported as a missing point', () => {
  // «16a» з латинською «a» виглядає як «16а» — помилку не видно оком.
  const latin = parseCasePoints('16a');
  assert.deepEqual(latin.points, []);
  assert.match(latin.errors[0], /це латинська «a»/);
  assert.match(latin.errors[0], /16а/);
  // Інша латинська літера теж названа як латинська, без вигаданого пункту.
  assert.match(parseCasePoints('39b').errors[0], /українською — а, б, в або г/);
  // Українські літери працюють як раніше, великі й малі.
  assert.deepEqual(parseCasePoints('16а').points, [{ article: '16', point: 'а' }]);
  assert.deepEqual(parseCasePoints('16А').points, [{ article: '16', point: 'а' }]);
  assert.deepEqual(parseCasePoints('39 б').points, [{ article: '39', point: 'б' }]);
});

test('an invalid entry shows its reason in the single status note and never turns green', () => {
  const parsed = parseCasePoints('16a');
  const status = caseOverallStatus(caseScheduleOutcomes(parsed.points, context),
    { inputInvalid: true, inputError: parsed.errors[0] });
  assert.equal(status.kind, 'invalid');
  assert.equal(status.tone, 'neutral');
  assert.equal(status.label, 'Перевірте код статті / пункту');
  assert.match(status.scopeLabel, /латинська «a»/);
  assert.equal(status.canShowTdvGreen, false);
  assert.match(read('components/vlk/case-dialog.tsx'), /inputError: parsed\.errors\[0\]/);
});

test('the four regression examples keep their exact official wording', () => {
  const rule = (article, point) => ARTICLE_RULES[article].find((item) => item.point === point);
  const article2 = rule('2', '—');
  assert.equal(article2.outcome, 'Непридатні до військової служби з переоглядом через 6 місяців');
  for (const graph of ['I', 'II', 'III']) assert.equal(scheduleOutcome('2', article2, graph), article2.outcome);
  assert.equal(rule('16', 'а').outcome, 'Непридатні до військової служби');
  // 17г — лікування без вигаданого строку: жодної кількості місяців чи діб.
  const treatment = rule('17', 'г');
  assert.equal(treatment.outcome, 'Потребують лікування, відпустки, звільнення від виконання службових обов’язків');
  assert.doesNotMatch(treatment.outcome, /\d+\s*(?:міс|доб|тижн|рок)/iu);
  // Таблиця 10, рядок «СН III»: четверта клітинка — «Не проводиться».
  const table = explanationTables('38', ARTICLE_38.paragraphs).find((item) => item.number === 10);
  assert.ok(table, 'таблиця 10 знайдена');
  const row = table.body.find((cells) => ARTICLE_38.paragraphs[cells[0].indices[0]] === 'СН III');
  assert.ok(row, 'рядок «СН III» знайдений');
  assert.equal(row.length, 4);
  assert.equal(ARTICLE_38.paragraphs[row[3].indices[0]], 'Не проводиться');
  assert.equal(ARTICLE_38.paragraphs[row[2].indices[0]], 'Менше ніж 150');
});

test('a Schedule result of unfitness is never lost behind the TDV numbers', () => {
  let unfit = 0;
  for (const [article, rules] of Object.entries(ARTICLE_RULES)) {
    for (const rule of rules) {
      for (const graph of ['all', 'I', 'II', 'III']) {
        const ctx = { examineeType: 'Військовозобов’язаний', scheduleGraph: graph };
        const schedule = caseScheduleOutcomes([{ article, point: rule.point }], ctx);
        const status = caseOverallStatus(schedule);
        const kind = classifyOutcome(schedule[0].result?.scheduleText).kind;
        if (kind === 'unfit') {
          unfit++;
          assert.equal(status.kind, 'unfit', `ст. ${article}${rule.point} графа ${graph}`);
          assert.equal(status.tone, 'critical');
        }
        // Зелений дозвіл ТДВ можливий лише за придатності за Розкладом.
        if (kind !== 'fit') assert.equal(status.canShowTdvGreen, false, `ст. ${article}${rule.point} графа ${graph}`);
      }
    }
  }
  assert.ok(unfit > 100, `перевірено станів непридатності: ${unfit}`);
});

test('the suppressed card motion is resumed instead of being dropped', () => {
  // Вступ емблеми не має з\'їдати перше наведення на картку.
  assert.match(controller, /if \(root\.querySelector\("\[data-snake-running\]"\)\) \{ pending = target; return; \}/);
  assert.match(controller, /function resumePending\(\)/);
  assert.match(controller, /attributeFilter: \["data-snake-running"\]/);
  assert.match(controller, /target\.matches\(":hover"\) \|\| target\.contains\(document\.activeElement\)/);
  // Контракт попередніх випусків лишається дослівним.
  assert.match(controller, /targetFor\(event\.target\) === active/);
  assert.doesNotMatch(controller, /setTimeout\(|setInterval\(/);
});

test('the polish keeps one note, the palette tokens and the existing composition', () => {
  // v38.20: user explicitly restored the compact caption; still exactly one.
  assert.match(css, /\.case-overall-status \{[^}]*font-size: 12px;/);
  assert.doesNotMatch(css, /\.case-overall-status \{[^}]*border-left:/);
  assert.match(read('components/vlk/case-dialog.tsx'), /case-overall-status/);
  assert.equal((read('components/vlk/case-dialog.tsx').match(/case-overall-status/g) ?? []).length, 1);
  // Приклади запитів і сітка стоять на одній вертикалі.
  assert.match(css, /\.welcome-screen \.home-search-examples \{ justify-content: flex-start;/);
  // Плитка іконки має тонку межу, а не нову заливку бренду.
  assert.match(css, /\.welcome-screen \.specialty-card \.specialty-icon \{\s*border: 1px solid var\(--hairline\);/);
  // Поле графи ТДВ не розтягується на всю ширину.
  assert.match(css, /\.tdv-view-picker select \{ max-width: 340px; \}/);
  // Жодного нового кольору поза палітрою: у блоці полірування лише токени.
  const block = css.slice(css.indexOf('v38.19 — полірування'));
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i);
});
