import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { EXPLANATION_ARTICLES, loadArticleExplanation } from '../lib/vlk-explanations.ts';
import { articleExplanationParagraphs } from '../lib/vlk-explanation-view.ts';
import { explanationPlainText } from '../lib/vlk-explanation-sections.ts';
import { explanationFindMatches, explanationPointStart } from '../lib/vlk-explanation-reader.ts';
import { explanationTables } from '../lib/vlk-explanation-tables.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = readFileSync(new URL('../components/vlk/explanation-document.tsx', import.meta.url), 'utf8');
const modal = source.slice(source.indexOf('export function FullExplanationDialog'), source.indexOf('export function InlineExplanation'));
const vite = await createServer({
  appType: 'custom', configFile: false, root,
  resolve: { alias: { '@': root } }, server: { middlewareMode: true },
});
after(async () => { await vite.close(); });
const { ExplanationDocument, CopyExplanation } = await vite.ssrLoadModule('/components/vlk/explanation-document.tsx');
const render = (article, paragraphs, extra = {}) => renderToStaticMarkup(React.createElement(ExplanationDocument, {
  article, paragraphs, comfortable: true, ...extra,
}));
const sourceIndices = html => [...html.matchAll(/data-source-index="(\d+)"/g)].map(match => Number(match[1]));
const escaped = text => renderToStaticMarkup(React.createElement(React.Fragment, null, text));

test('full explanation modal uses an unabridged continuous document without metadata or fragment controls', () => {
  const document = modal.match(/<ExplanationDocument\b[^>]*\/>/s)?.[0];
  assert.ok(document);
  assert.match(document, /paragraphs=\{paragraphs\}/);
  assert.doesNotMatch(document, /\bcollapsible\b|\bexcerpt=|\bfocusIndex=/);
  assert.match(modal, /<article className="explanation-continuous mx-auto max-w-4xl space-y-3">/);
  assert.doesNotMatch(modal, /Додаток 2|дослівно|редакці[яї]|22\.08\.2025|фрагмент|фрагм\.|Стаття без поділу на пункти|<details|<summary|Розгорнути все|Згорнути все/i);
  assert.match(modal, /<DialogDescription className="sr-only">/);
  assert.match(modal, /selectedPoint && selectedPoint !== "—"/);
  assert.match(modal, /Повне офіційне пояснення до статті \{article\}/);
});

test('continuous rendering retains every source paragraph, heading and table cell exactly once for all articles', async () => {
  for (const article of EXPLANATION_ARTICLES) {
    const explanation = await loadArticleExplanation(article);
    const before = JSON.stringify(explanation);
    const paragraphs = articleExplanationParagraphs(explanation);
    const html = render(article, paragraphs);
    assert.deepEqual(sourceIndices(html), paragraphs.map((_, index) => index), article);
    assert.doesNotMatch(html, /<details|<summary|explanation-fragment|explanation-controls/, article);
    const elements = [...html.matchAll(/<(p|div|span)\b[^>]*data-source-index="(\d+)"[^>]*>([\s\S]*?)<\/\1>/g)];
    assert.equal(elements.length, paragraphs.length, article);
    for (const [, , index, text] of elements) assert.equal(text, escaped(paragraphs[Number(index)]), `${article}:${index}`);
    assert.equal(JSON.stringify(explanation), before, `${article}: source data must stay unchanged`);
  }
});

test('all 19 tables keep captions, keyboard scrolling, header scopes, merged cells and fullscreen controls', async () => {
  let count = 0;
  for (const article of EXPLANATION_ARTICLES) {
    const paragraphs = articleExplanationParagraphs(await loadArticleExplanation(article));
    const tables = explanationTables(article, paragraphs);
    if (!tables.length) continue;
    const html = render(article, paragraphs);
    assert.equal((html.match(/<caption\b/g) ?? []).length, tables.length);
    assert.equal((html.match(/class="explanation-table-scroll[^\"]*" tabindex="0" role="region"/g) ?? []).length, tables.length);
    for (const table of tables) {
      assert.ok(html.includes(`data-explanation-table="${table.number}"`));
      assert.ok(html.includes(`aria-label="Таблиця ${table.number} на весь екран"`));
      assert.ok(html.includes(`<caption class="sr-only">${escaped(paragraphs[table.start])} · ${escaped(paragraphs[table.start + 1])}</caption>`));
      for (const cell of [...table.head, ...table.body].flat()) {
        if ((cell.colSpan ?? 1) > 1) assert.ok(html.includes(`colSpan="${cell.colSpan}"`));
        if ((cell.rowSpan ?? 1) > 1) assert.ok(html.includes(`rowSpan="${cell.rowSpan}"`));
      }
      count++;
    }
    assert.match(html, /scope="col(?:group)?"/);
  }
  assert.equal(count, 19);
  const tableDialog = source.slice(source.indexOf('function ExplanationTable'), source.indexOf('export function ExplanationDocument'));
  assert.doesNotMatch(tableDialog, /Додатк|Дослівн|редакці[яї]|22\.08\.2025/i);
  assert.match(tableDialog, /variant="fullscreen"/);
});

test('literal search and selected-point navigation retain anchors throughout the continuous document', async () => {
  const paragraphs = articleExplanationParagraphs(await loadArticleExplanation('38'));
  for (const query of ['Таблиця 5', '5', 'б', 'немає такого терміна', '[5]']) {
    const html = render('38', paragraphs, { query, literalFind: true });
    assert.deepEqual(sourceIndices(html), paragraphs.map((_, index) => index), query);
    const matches = explanationFindMatches(paragraphs, query);
    for (const index of matches) assert.ok(html.includes(`data-source-index="${index}"`));
    if (matches.length) assert.match(html, /<mark class="search-highlight">/);
    else assert.doesNotMatch(html, /<mark\b/);
  }
  for (const point of ['а', 'б', 'в', '—']) {
    const index = explanationPointStart(paragraphs, point);
    if (index !== undefined) assert.ok(sourceIndices(render('38', paragraphs)).includes(index));
  }
  for (const feature of ['onEscapeKeyDown=', 'setJumpRequest', 'scrollOffsetToReveal', 'Попередній збіг', 'Наступний збіг', 'До пункту', 'Результат ${currentMatch + 1} із ${matches.length}']) assert.ok(modal.includes(feature), feature);
  assert.match(modal, /if \(nextOpen\) \{ setFindQuery\(""\); setMatchCursor\(0\); \}/);
});

test('full explanation copy, manual fallback and official source remain available', async () => {
  for (const article of EXPLANATION_ARTICLES) {
    const paragraphs = articleExplanationParagraphs(await loadArticleExplanation(article));
    const copy = explanationPlainText(article, paragraphs);
    for (const paragraph of paragraphs) assert.ok(copy.includes(paragraph), article);
  }
  const paragraphs = articleExplanationParagraphs(await loadArticleExplanation('38'));
  const copyControl = renderToStaticMarkup(React.createElement(CopyExplanation, { article: '38', paragraphs }));
  assert.match(copyControl, /Копіювати текст пояснення/);
  assert.match(modal, /<CopyExplanation key=\{article\} article=\{article\} paragraphs=\{paragraphs\}/);
  assert.match(modal, /href=\{sourceUrl\} target="_blank" rel="noreferrer"/);
  assert.match(source, /data-manual-explanation-copy autoFocus readOnly value=\{text\}/);
  assert.match(source, /if \(await copyPlainText\(text\)\)/);
});
