import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ARTICLE_RULES } from '../lib/vlk-rules.ts';
import { ARTICLES } from '../lib/vlk-sample-data.ts';
import { emptyCaseDraft } from '../lib/vlk-case.ts';
import { CASE_DRAFT_KEY, caseDraftHasContent, readCaseDraft, serializeCaseDraft } from '../lib/vlk-case-storage.ts';
import { SESSION_DATA_KEYS } from '../lib/vlk-local-storage.ts';
import { REVIEW_PRESETS, activePreset, presetIsConsistent, presetMatches } from '../lib/vlk-review-presets.ts';
import { contextProblem } from '../lib/vlk-review-context.ts';
import { buildCaseReferenceText, buildPointWordingText } from '../lib/vlk-report.ts';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const page = read('app/page.tsx');
const caseDialog = read('components/vlk/case-dialog.tsx');

/** Перші справжні пункти корпусу: тести не вигадують ні статей, ні літер. */
const realPoints = Object.entries(ARTICLE_RULES)
  .flatMap(([article, rules]) => rules.map((rule) => ({ article, point: rule.point })))
  .slice(0, 3);

test('v38.29: чернетка випадку відновлюється лише з того, що існує в корпусі', () => {
  const draft = { ...emptyCaseDraft(), points: realPoints, height: '172', weight: '68' };
  const restored = readCaseDraft(serializeCaseDraft(draft));
  assert.deepEqual(restored, draft, 'повний оберт без втрат');

  // Чужий, пошкоджений або порожній запис дає порожню чернетку, а не виняток.
  for (const raw of [null, '', 'не json', '[]', '{"points":"не масив"}', 'null', '{}']) {
    assert.deepEqual(readCaseDraft(raw), emptyCaseDraft(), `безпечно читає ${JSON.stringify(raw)}`);
  }
  // Пункт, якого немає в цій редакції, не відновлюється.
  const foreign = JSON.stringify({ points: [{ article: '9999', point: 'я' }, realPoints[0]] });
  assert.deepEqual(readCaseDraft(foreign).points, [realPoints[0]], 'вигаданий пункт відкинуто');
  // Повтори й задовгі показники не проходять.
  const noisy = JSON.stringify({ points: [realPoints[0], realPoints[0]], height: '1'.repeat(40), weight: 7 });
  const clean = readCaseDraft(noisy);
  assert.deepEqual(clean.points, [realPoints[0]], 'повтор прибрано');
  assert.equal(clean.height, '', 'задовгий зріст не відновлюється');
  assert.equal(clean.weight, '', 'нерядкова вага не відновлюється');
  // Невідомі значення переліків повертаються до «невідомо».
  const enums = readCaseDraft(JSON.stringify({ vehicleRole: 'tank', harmfulFactor: 'щось' }));
  assert.equal(enums.vehicleRole, 'unknown');
  assert.equal(enums.harmfulFactor, 'unknown');
});

test('v38.29: ключ чернетки стирається разом з іншими локальними даними', () => {
  assert.equal(CASE_DRAFT_KEY, 'vlk-402-case-v1');
  assert.ok(SESSION_DATA_KEYS.includes(CASE_DRAFT_KEY), '«Очистити локальні дані» прибирає й випадок');
  assert.equal(caseDraftHasContent(emptyCaseDraft()), false);
  assert.equal(caseDraftHasContent({ ...emptyCaseDraft(), height: '170' }), true);
});

test('v38.29: жоден пресет не лишає параметри в суперечливому стані', () => {
  assert.ok(REVIEW_PRESETS.length >= 4);
  for (const preset of REVIEW_PRESETS) {
    // Оракул — contextProblem, тобто та сама перевірка, що показує лікарю конфлікт.
    assert.equal(contextProblem(preset.context), null, `${preset.id} без суперечності`);
    assert.equal(presetIsConsistent(preset), true, `${preset.id} несуперечливий`);
    // Усі три поля задані явно, інакше кнопка не збігалася б сама із собою.
    assert.ok(Object.hasOwn(preset.context, 'tdvColumn'), `${preset.id} явно задає ТДВ`);
    assert.ok(preset.summary.length > 0, `${preset.id} пояснює, що виставляє`);
    assert.equal(presetMatches(preset, preset.context), true, `${preset.id} впізнає власний стан`);
    assert.equal(activePreset(preset.context)?.id, preset.id, `${preset.id} стає активним`);
  }
  // Пресети не вигадують зіставлень: графу отримує лише контракт (п. 18.5).
  for (const preset of REVIEW_PRESETS) {
    if (preset.context.scheduleGraph !== 'all') {
      assert.match(preset.source, /18\.5/, `${preset.id} посилається на підставу для графи`);
    }
  }
  assert.equal(activePreset({ examineeType: 'Військовослужбовець', scheduleGraph: 'II' }), undefined);
});

test('v38.29: текст випадку складається з блоків пунктів і нічого не вигадує', () => {
  assert.equal(buildCaseReferenceText([], 'all'), '', 'порожній випадок не дає тексту');
  const entries = realPoints.map(({ article, point }) => ({
    article: ARTICLES.find((item) => item.article === article),
    rule: ARTICLE_RULES[article].find((rule) => rule.point === point),
  })).filter((entry) => entry.article && entry.rule);
  assert.ok(entries.length >= 2, 'є на чому перевіряти зведення');

  const text = buildCaseReferenceText(entries, 'II');
  assert.match(text, new RegExp(`^Випадок — позицій: ${entries.length} \\(`), 'заголовок називає кількість позицій');
  for (const entry of entries) {
    // Кожен блок — дослівно той самий текст, що й для окремого пункту.
    assert.ok(text.includes(buildPointWordingText(entry.article, entry.rule, 'II')), `блок ст. ${entry.article.article} дослівний`);
  }
  assert.equal(text.split('Не є постановою ВЛК').length - 1, entries.length, 'застереження стоїть при кожній позиції');
});

test('v38.29: кнопка «Скопіювати для протоколу» стоїть у пункті й у випадку', () => {
  assert.match(page, /<CopyForProtocol text=\{buildReferenceText\(selected, rule, scheduleGraph\)\} \/>/);
  assert.match(caseDialog, /<CopyForProtocol text=\{protocolText\}/);
  assert.match(caseDialog, /buildCaseReferenceText\(draft\.points\.flatMap/);
  const component = read('components/vlk/copy-for-protocol.tsx');
  // Відмова браузера в доступі до буфера не лишає лікаря без тексту.
  assert.match(component, /copyPlainText\(text\)/);
  assert.match(component, /data-manual-protocol-copy/);
  assert.match(component, /Автоматичне копіювання недоступне/);
  assert.doesNotMatch(component, /Стаття |МКХ-10|постанов/, 'жодного формулювання поза lib/vlk-report');
});

test('v38.29: збережена чернетка названа чесно і прибирається однією кнопкою', () => {
  assert.doesNotMatch(caseDialog, /Дані лише в пам’яті вкладки/, 'стара обіцянка прибрана, бо стала б неправдою');
  assert.match(caseDialog, /Чернетка зберігається лише на цьому пристрої/);
  assert.match(caseDialog, /data-case-clear/);
  assert.match(caseDialog, /onChange\(emptyCaseDraft\(\)\)/);
  // Чернетка читається після гідратації й зберігається лише після неї.
  assert.match(page, /setCaseDraft\(readCaseDraft\(readStored\(CASE_DRAFT_KEY\)\)\)/);
  assert.match(page, /writeStored\(CASE_DRAFT_KEY, serializeCaseDraft\(caseDraft\)\)/);
  assert.match(page, /if \(!hydrated\) return;\s*\n\s*writeStored\(CASE_DRAFT_KEY/);
});

test('v38.29: окремий запит прибирається з історії поодинці', () => {
  assert.match(page, /data-history-remove/);
  assert.match(page, /aria-label=\{`Прибрати запит «\$\{item\}» з історії`\}/);
  assert.match(page, /setHistory\(\(current\) => current\.filter\(\(entry\) => entry !== item\)\)/);
  // Повне очищення лишається на місці як окрема дія.
  assert.match(page, /Очистити історію/);
  assert.match(page, /data-history-query/);
});
