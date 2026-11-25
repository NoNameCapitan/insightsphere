import assert from 'node:assert/strict';
import test from 'node:test';
import { loadArticleExplanation } from '../lib/vlk-explanations.ts';
import { articleExplanationParagraphs } from '../lib/vlk-explanation-view.ts';
import { explanationBlocks, explanationTables } from '../lib/vlk-explanation-tables.ts';
import { explanationPlainText } from '../lib/vlk-explanation-sections.ts';

const source = await loadArticleExplanation('38');
const paragraphs = articleExplanationParagraphs(source);
const table10 = () => explanationTables('38', paragraphs).find(table => table.number === 10);

// Official table 10, amendment No. 686 of 14.10.2024:
// https://zakon.rada.gov.ua/laws/show/z1674-24
// The text already existed at source index 319; only its cell ownership changes.
test('table 10 places the complete СН III row under its four matching column headings', () => {
  const table = table10();
  assert.ok(table);
  assert.equal(table.start, 294);
  assert.equal(table.end, 319);
  assert.equal(table.columns, 4);
  assert.deepEqual(table.head[0].map(cell => cell.indices), [[296], [297], [298], [299]]);
  assert.equal(paragraphs[296], 'Стадія СН');
  assert.equal(paragraphs[297], 'Клінічні прояви');
  assert.match(paragraphs[298], /^6-хвилинний тест-ходьба/);
  assert.match(paragraphs[299], /^Порогова потужність фізичного навантаження/);
  assert.deepEqual(table.body.at(-1).map(cell => cell.indices), [[316], [317], [318], [319]]);
  assert.deepEqual(table.body.at(-1).map(cell => cell.indices.map(index => paragraphs[index]).join('\n')), [
    'СН III', paragraphs[317], 'Менше ніж 150', 'Не проводиться',
  ]);
  assert.match(paragraphs[317], /^Скарги на задишку або задуху/);
});

test('continuous blocks own source 319 inside table 10 rather than as an orphan paragraph', () => {
  const blocks = explanationBlocks('38', paragraphs);
  const table = blocks.find(block => block.kind === 'table' && block.table.number === 10)?.table;
  assert.ok(table);
  assert.ok(table.body.at(-1)[3].indices.includes(319));
  assert.equal(blocks.some(block => block.kind === 'paragraph' && block.index === 319), false);
  const covered = blocks.flatMap(block => block.kind === 'paragraph' ? [block.index]
    : [block.table.start, block.table.start + 1, ...[...block.table.head, ...block.table.body].flatMap(row => row.flatMap(cell => cell.indices))]);
  assert.deepEqual(covered, paragraphs.map((_, index) => index));
});

test('table 10 copy keeps Не проводиться in the fourth column of the СН III row', () => {
  const text = explanationPlainText('38', paragraphs);
  const expectedRow = paragraphs.slice(316, 320).join('\t');
  assert.ok(text.endsWith(expectedRow));
  assert.equal(text.endsWith('\n\nНе проводиться'), false);
  const excerpt = explanationBlocks('38', paragraphs, [paragraphs[319]]);
  assert.equal(excerpt.length, 1);
  assert.equal(excerpt[0].kind, 'table');
  assert.equal(excerpt[0].table.number, 10);
});

test('table 10 signature covers the formerly orphaned final cell without rewriting source data', () => {
  const before = JSON.stringify(source);
  assert.ok(table10());
  const changed = [...paragraphs];
  changed[319] += ' changed';
  assert.equal(explanationTables('38', changed).some(table => table.number === 10), false);
  assert.ok(explanationBlocks('38', changed).some(block => block.kind === 'paragraph' && block.index === 319));
  assert.equal(explanationTables('38', paragraphs.slice(0, 319)).some(table => table.number === 10), false);
  assert.equal(JSON.stringify(source), before);
});
