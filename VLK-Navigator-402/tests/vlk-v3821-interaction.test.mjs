import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ARTICLE_RULES } from '../lib/vlk-rules.ts';
import { parseCasePoints } from '../lib/vlk-case.ts';
import { matchesRuleFilters } from '../lib/vlk-view-filters.ts';
import { scheduleOutcome, resolveReviewContext } from '../lib/vlk-review-context.ts';
import { caseScheduleOutcomes } from '../lib/vlk-case-schedule.ts';
import { caseOverallStatus } from '../lib/vlk-case-overall.ts';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const page = read('app/page.tsx');
const dialog = read('components/vlk/case-dialog.tsx');
const css = read('app/globals.css');
const GRAPHS = ['I', 'II', 'III'];

/** v38.21: інтерактивність без зміни нормативного змісту. */

test('pasted lists survive separators, prefixes and duplicates; malformed input is still refused whole', () => {
  // Очікування записані вручну, а не обчислені тим самим розбором.
  const accepted = [
    ['39б, 40в, 13в, 28б', ['39б', '40в', '13в', '28б']],
    ['39б/40в', ['39б', '40в']],
    ['39б - 40в', ['39б', '40в']],
    ['39б\n40в\n13в', ['39б', '40в', '13в']],
    ['39б\t40в', ['39б', '40в']],
    ['ст. 39б, п. 40в', ['39б', '40в']],
    ['статті 2, 16а', ['2', '16а']],
    ['39-б', ['39б']],
    ['39.б', ['39б']],
    ['39б,,, 40в', ['39б', '40в']],
    ['  39б  ', ['39б']],
    ['39б, 39б', ['39б']],
  ];
  for (const [input, expected] of accepted) {
    const result = parseCasePoints(input);
    assert.deepEqual(result.errors, [], input);
    assert.deepEqual(result.points.map((p) => `${p.article}${p.point === '—' ? '' : p.point}`), expected, input);
  }
  // Атомарність збережена: жоден із цих рядків не дає жодного пункту.
  for (const input of ['', ', ;', '39', '99б', '0а', '039б', '40я', '40b', '39б,99б', '39б <script>',
    '2б', '-39б', '39.5', '/39б', '39б, zzz', '16a']) {
    const result = parseCasePoints(input);
    assert.equal(result.points.length, 0, input);
    assert.ok(result.errors.length, input);
  }
});

test('the schedule-degree filter reads the general Schedule text, checked against a literal oracle', () => {
  // Незалежний оракул: категорія виводиться з дослівного початку рядка Розкладу,
  // а не з classifyOutcome, яку використовує сам фільтр.
  const oracle = (text) => {
    const value = (text ?? '').trim();
    if (!value || /^результат залежить від графи/iu.test(value)) return 'literal';
    if (/^непридатн/iu.test(value)) return 'unfit';
    if (/^тимчасово непридатн/iu.test(value) || /^потребують лікування/iu.test(value)) return 'temporary';
    if (/^придатні до служби у військових частинах забезпечення/iu.test(value)) return 'limited';
    if (/^придатн/iu.test(value)) return 'fit';
    return 'literal';
  };
  let checked = 0;
  for (const [article, rules] of Object.entries(ARTICLE_RULES)) {
    for (const rule of rules) {
      for (const graph of GRAPHS) {
        const text = scheduleOutcome(article, rule, graph);
        const expected = oracle(text);
        for (const filter of ['unfit', 'temporary', 'limited', 'fit', 'literal']) {
          checked++;
          assert.equal(matchesRuleFilters(rule, 'all', filter, text), filter === expected,
            `ст. ${article}${rule.point} графа ${graph} фільтр ${filter}: «${text}»`);
        }
      }
    }
  }
  assert.ok(checked > 3000, `перевірок фільтра: ${checked}`);
  // Сторінка передає у фільтр саме загальний текст Розкладу.
  assert.match(page, /matchesRuleFilters\(rule, pointFilter, outcomeFilter, resolveReviewContext\(article\.article, rule, reviewContext\)\.scheduleText\)/);
});

test('39в for a VVNZ candidate keeps the fit Schedule result and a separate admission note', () => {
  const rule = ARTICLE_RULES['39'].find((item) => item.point === 'в');
  const context = { examineeType: 'Кандидат до ВВНЗ', scheduleGraph: 'I', tdvColumn: 9 };
  const resolved = resolveReviewContext('39', rule, context);
  assert.equal(resolved.scheduleText, 'Придатні');
  assert.notEqual(resolved.outcome, resolved.scheduleText);
  assert.match(`${resolved.label} ${resolved.scope}`, /вступ/iu);
  // Фільтр придатності не виключає цей пункт через вступну невизначеність.
  assert.equal(matchesRuleFilters(rule, 'all', 'fit', resolved.scheduleText), true);
});

test('a contract ban stays in its own scope and never becomes a general unfitness', () => {
  const rule = ARTICLE_RULES['14'].find((item) => item.point === 'б');
  const resolved = resolveReviewContext('14', rule, { examineeType: 'Кандидат на контракт', scheduleGraph: 'II' });
  assert.match(resolved.scheduleText, /^Придатні до служби у військових частинах забезпечення/);
  assert.equal(resolved.outcome, 'непридатний до військової служби за контрактом');
  assert.match(resolved.label, /Контракт/);
  assert.match(resolved.note, /Загальна придатність до військової служби визначається окремо/);
  // Загальний результат Розкладу лишається доступним окремо і не став непридатністю.
  assert.doesNotMatch(resolved.scheduleText, /непридатн/iu);
});

test('an unknown graph and an empty official cell stay neutral', () => {
  const graphDependent = ARTICLE_RULES['73'].find((item) => item.point === 'б');
  const withoutGraph = caseOverallStatus(caseScheduleOutcomes([{ article: '73', point: 'б' }],
    { examineeType: 'Військовозобов’язаний', scheduleGraph: 'all' }));
  assert.equal(withoutGraph.tone, 'neutral');
  assert.equal(withoutGraph.canShowTdvGreen, false);
  assert.match(scheduleOutcome('73', graphDependent, 'all'), /^Результат залежить від графи/);
  // Порожня клітинка 82а у графі II лишається порожньою.
  const empty = ARTICLE_RULES['82'].find((item) => item.point === 'а');
  assert.equal(scheduleOutcome('82', empty, 'II').trim(), '');
  const emptyStatus = caseOverallStatus(caseScheduleOutcomes([{ article: '82', point: 'а' }],
    { examineeType: 'Військовозобов’язаний', scheduleGraph: 'II' }));
  assert.equal(emptyStatus.tone, 'neutral');
  assert.equal(emptyStatus.canShowTdvGreen, false);
});

test('a measurement error never erases an independently established Schedule verdict', () => {
  const context = { examineeType: 'Військовозобов’язаний', scheduleGraph: 'II' };
  const schedule = caseScheduleOutcomes([{ article: '16', point: 'а' }], context);
  const clean = caseOverallStatus(schedule);
  const broken = caseOverallStatus(schedule, { measurementsInvalid: true });
  assert.equal(clean.label, 'Непридатні до військової служби');
  assert.equal(broken.label, clean.label);
  assert.equal(broken.tone, 'critical');
});

test('each active condition is its own chip and clears only itself', () => {
  const sidebar = page.slice(page.indexOf('<div className="command-sidebar'), page.indexOf('<section id="vlk-panel-article"'));
  assert.match(sidebar, /className="active-filters"/);
  // Зняття ступеня не чіпає пункт, пошук, статтю чи параметри огляду.
  assert.match(sidebar, /onClick=\{\(\) => setOutcomeFilter\("all"\)\}/);
  assert.match(sidebar, /onClick=\{\(\) => setPointFilter\("all"\)\}/);
  assert.match(sidebar, /onClick=\{\(\) => \{ setSearchSpecialty\("all"\); setActiveHit\(-1\); \}\}/);
  assert.match(sidebar, /onClick=\{\(\) => clearQuery\(\{ notify: true \}\)\}/);
  // Жодна позначка не скидає все одразу.
  assert.doesNotMatch(sidebar, /setOutcomeFilter\("all"\); setPointFilter\("all"\);[\s\S]{0,40}aria-label="Скинути фільтри/);
  assert.match(css, /\.active-filters button \{/);
  assert.match(css, /\.active-filters button:focus-visible \{ outline: 2px solid/);
});

test('empty states name the cause and offer an action without hiding filtered articles', () => {
  assert.match(page, /className="list-empty"/);
  assert.match(page, /className="list-empty-actions"/);
  assert.match(page, /Очистити пошук/);
  assert.match(page, /Зняти фільтри пунктів/);
  assert.match(page, /Шукати в усіх спеціальностях/);
  // Стаття поза фільтром лишається у списку під роздільником.
  assert.match(page, /listIndex === filteredCount && dimmed/);
  assert.match(page, /Інші статті · поза фільтром/);
});

test('the TDV hint answers press, touch and keyboard and closes on Escape only for itself', () => {
  assert.match(dialog, /<button type="button" className="case-tdv-number"/);
  assert.match(dialog, /aria-expanded=\{hint === column\.column\}/);
  // Escape обробляється на рівні вікна: Radix слухає keydown у фазі перехоплення,
  // тому дочірній обробник не встиг би зупинити закриття.
  assert.match(dialog, /onEscapeKeyDown=\{event => \{/);
  assert.match(dialog, /if \(hint === null\) return;\s*\n\s*event\.preventDefault\(\);\s*\n\s*closeHint\(hint\);/);
  assert.match(dialog, /requestAnimationFrame\(\(\) => stripRef\.current\?\.querySelector/);
  // Підказка стоїть після ряду номерів, тобто під полями введення.
  assert.ok(dialog.indexOf('case-minimal-inputs') < dialog.indexOf('case-tdv-strip'));
  assert.ok(dialog.indexOf('case-tdv-strip') < dialog.indexOf('className="case-tdv-hint"'));
  // Одна примітка загального статусу лишилася однією.
  assert.equal((dialog.match(/case-overall-status/g) ?? []).length, 1);
  assert.match(css, /\.case-overall-status \{[^}]*font-size: 12px;/);
});
