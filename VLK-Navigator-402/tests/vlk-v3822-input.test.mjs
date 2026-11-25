import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseCasePoints } from '../lib/vlk-case.ts';

const dialog = readFileSync(new URL('../components/vlk/case-dialog.tsx', import.meta.url), 'utf8');

test('v38.22: dangling article and point labels remain invalid fragments, atomically', () => {
  for (const fragment of ['ст.', 'ст', 'стаття', 'статті', 'п.', 'пункт', 'пункти', 'пп.']) {
    for (const raw of [fragment, `39б, ${fragment}`, `39б; ${fragment}  `, `${fragment}, 39б`]) {
      const parsed = parseCasePoints(raw);
      assert.deepEqual(parsed.points, [], raw);
      assert.ok(parsed.errors.some(error => error.includes(fragment)), raw);
    }
  }
});

test('v38.22: complete prefixed entries and wrapped document labels still parse', () => {
  for (const raw of ['ст. 39б, п. 40в', 'стаття 39б; пункт 40в', 'СТ. 39б\nП. 40в', 'ст.\n39б, п.\t40в']) {
    assert.deepEqual(parseCasePoints(raw), {
      points: [{ article: '39', point: 'б' }, { article: '40', point: 'в' }], errors: [],
    }, raw);
  }
});

test('v38.22: separate bare articles never become article 32', () => {
  for (const separator of [' ', '\n', '\r\n', '\r', '\t', '\u2028', '\u2029']) {
    assert.deepEqual(parseCasePoints(`3${separator}2`), {
      points: [{ article: '3', point: '—' }, { article: '2', point: '—' }], errors: [],
    });
  }
});

test('v38.22: paste is intercepted before native newline sanitization, with native selection handling', () => {
  assert.match(dialog, /onPaste=\{pasteEntry\}/);
  assert.match(dialog, /event\.clipboardData\.getData\('text\/plain'\)/);
  // v38.23: межі виділення й maxLength читаються до рішення, тому `input`
  // оголошено на початку обробника. Гарантія та сама: перехоплення до
  // нативної санітизації і вставлення через нативний selection API.
  assert.match(dialog, /const input = event\.currentTarget;[\s\S]*?event\.preventDefault\(\);\s*input\.setRangeText/);
  assert.match(dialog, /const start = input\.selectionStart \?\? input\.value\.length;\s*const end = input\.selectionEnd \?\? input\.value\.length;/);
  assert.match(dialog, /input\.setRangeText\([\s\S]*?, start, end, 'end'\)/);
  assert.match(dialog, /updateEntry\(input\.value\)/);
  assert.doesNotMatch(dialog, /text\.slice\(|text\.substring\(/);
});

test('v38.22: a parent open/close transition clears only transient hint state', () => {
  const transition = dialog.match(/if \(previousOpen !== open\) \{([^}]+)\}/)?.[1];
  assert.ok(transition);
  assert.match(transition, /setPreviousOpen\(open\)/);
  assert.match(transition, /setHint\(null\)/);
  assert.doesNotMatch(transition, /setEntry|onChange|onOpenChange/);
});
