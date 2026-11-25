import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseCasePoints } from '../lib/vlk-case.ts';

const dialog = readFileSync(new URL('../components/vlk/case-dialog.tsx', import.meta.url), 'utf8');

/**
 * v38.23: вставлення довше за межу поля не обрізається мовчки.
 *
 * Відтворення дефекту у браузері: вставлення «39б, » ×119 + «29б, 16а» (603 символи)
 * без переносів рядків браузер різав по maxLength=600 і прибирав останній пункт 16а.
 * Перелік виглядав повним, а висновок змінювався з непридатності на придатність
 * до визначених підрозділів. Вставлення з переносами цього дефекту не мало.
 */

test('a paste longer than the field limit is handled by the parser, not silently cut', () => {
  // Повне вставлення доходить до розбору, а він відмовляє цілому переліку.
  const overLimit = `${'39б, '.repeat(119)}29б, 16а`;
  assert.ok(overLimit.length > 600);
  const parsed = parseCasePoints(overLimit);
  assert.deepEqual(parsed.points, []);
  assert.deepEqual(parsed.errors, ['Додайте коротший перелік статей і пунктів.']);
  // Обрізаний варіант дав би інший, частковий і хибно повний результат.
  const truncated = parseCasePoints(overLimit.slice(0, 600));
  assert.ok(truncated.points.length > 0);
  assert.ok(!truncated.points.some((point) => point.article === '16'),
    'обрізання прибирає останній пункт, тому його не можна лишати мовчазним');
});

test('the paste handler intercepts line breaks and over-limit length alike', () => {
  assert.match(dialog, /const breaks = \/\[\\r\\n\\t\\u2028\\u2029\]\/u\.test\(text\)/);
  assert.match(dialog, /const overLimit = input\.maxLength > 0 && input\.value\.length - \(end - start\) \+ text\.length > input\.maxLength/);
  assert.match(dialog, /if \(!breaks && !overLimit\) return;/);
  // Вставлення лишається однією дією: текст, курсор і миттєвий перерахунок.
  assert.match(dialog, /input\.setRangeText\([\s\S]*?, start, end, 'end'\);/);
  assert.match(dialog, /updateEntry\(input\.value\);/);
  assert.equal((dialog.match(/onPaste=\{pasteEntry\}/g) ?? []).length, 1);
});
