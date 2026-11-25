import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { ARTICLE_RULES } from '../lib/vlk-rules.ts';
import { classifyOutcome } from '../lib/vlk-outcomes.ts';
import { resolveReviewContext, CONTRACT, EDUCATION } from '../lib/vlk-review-context.ts';
import { schedulePresentation, scopedContextLabel } from '../lib/vlk-schedule-presentation.ts';
import { matchesRuleFilters } from '../lib/vlk-view-filters.ts';
const rule = (a, p) => ARTICLE_RULES[a].find(r => r.point === p);
const resolve = (a, p, category = 'Військовозобов’язаний', graph = 'II', tdvColumn) => resolveReviewContext(a, rule(a,p), {examineeType:category,scheduleGraph:graph,tdvColumn});
const read = p => readFileSync(new URL('../'+p, import.meta.url),'utf8');

test('39в remains fit by Schedule when admission conditions require clarification', () => {
 const r=resolve('39','в',EDUCATION,'I',9);
 assert.equal(r.scheduleText,'Придатні');
 assert.equal(schedulePresentation(r).kind,'fit');
 assert.equal(scopedContextLabel(r),'Вступ · звірте вимоги');
 assert.equal(matchesRuleFilters(rule('39','в'),'в','fit',r.scheduleText),true);
 assert.equal(classifyOutcome(r.outcome).kind,'unknown');
});
test('14б contract-only ban never replaces support-service Schedule degree or filter', () => {
 const r=resolve('14','б',CONTRACT);
 assert.equal(schedulePresentation(r).kind,'limited');
 assert.equal(scopedContextLabel(r),'Контракт · непридатний');
 assert.equal(matchesRuleFilters(rule('14','б'),'б','limited',r.scheduleText),true);
 assert.equal(matchesRuleFilters(rule('14','б'),'б','unfit',r.scheduleText),false);
 assert.equal(classifyOutcome(r.outcome).kind,'unfit');
});
test('graph-dependent 73 and genuinely empty 82 cells are never presented as fit', () => {
 assert.equal(schedulePresentation(resolve('73','б',undefined,'all')).label,'Оберіть графу');
 assert.equal(schedulePresentation(resolve('73','б',undefined,'I')).kind,'none');
 assert.equal(schedulePresentation(resolve('73','б',undefined,'II')).kind,'fit');
 for(const graph of ['II','III'])for(const point of ['а','б']) {
  const r=resolve('82',point,undefined,graph);
  assert.equal(r.scheduleText,''); assert.equal(schedulePresentation(r).kind,'none');
  assert.equal(matchesRuleFilters(rule('82',point),'all','fit',r.scheduleText),false);
 }
});
test('review, permanent unfitness and treatment retain distinct text and presentation', () => {
 const review=resolve('2','—'), unfit=resolve('16','а'), treatment=resolve('17','г');
 assert.match(review.scheduleText,/через 6 місяців/);
 assert.equal(schedulePresentation(review).tone,'warning');
 assert.equal(schedulePresentation(unfit).tone,'critical');
 assert.equal(schedulePresentation(treatment).tone,'warning');
 assert.equal(schedulePresentation(treatment).label,'Потребує лікування');
 assert.doesNotMatch(treatment.scheduleText,/\d|тимчасово/iu);
});
test('all 3312 point/category/graph states preserve the literal degree and scope', () => {
 let states=0;
 for(const [article,rules]of Object.entries(ARTICLE_RULES))for(const r of rules)
 for(const category of ['Військовозобов’язаний','Військовослужбовець',CONTRACT,EDUCATION])
 for(const graph of ['all','I','II','III']) {
  const result=resolveReviewContext(article,r,{examineeType:category,scheduleGraph:graph});
  const original=JSON.stringify(result), view=schedulePresentation(result);
  assert.equal(view.kind,classifyOutcome(result.scheduleText).kind);
  assert.equal(Boolean(scopedContextLabel(result)),result.outcome!==result.scheduleText);
  if(view.kind==='none'||view.kind==='unknown')assert.equal(view.tone,'neutral');
  assert.equal(JSON.stringify(result),original); states++;
 }
 assert.equal(states,3312);
});
test('article, search, comparison and recent presentation share Schedule semantics', () => {
 const page=read('app/page.tsx'), comparison=read('components/vlk/point-comparison-dialog.tsx');
 assert.equal((page.match(/<ScheduleOutcome result=\{contextual\}/g)||[]).length,2);
 assert.match(page,/schedulePresentation\(resolveReviewContext\(entry.article, rules\[index\], reviewContext\)\)/);
 assert.doesNotMatch(page,/matchesRuleFilters\([^\n]+\.outcome\)/);
 assert.match(comparison,/<ScheduleOutcome result=\{resolved\}/);
 assert.match(read('components/vlk/article-filters.tsx'),/Ступінь за Розкладом/);
 const summary=read('components/vlk/schedule-outcome.tsx');
 assert.match(summary,/Розклад: \{style.label\}/); assert.match(summary,/point-context-summary/);
});
test('literal details remain accessible and closed initially while Case stays compact', () => {
 const page=read('app/page.tsx'), css=read('app/globals.css'), ui=read('components/vlk/case-dialog.tsx');
 assert.match(page,/<details className="point-norm-details">\s*<summary>Деталі та підстави<\/summary>/);
 assert.doesNotMatch(page,/<details className="point-norm-details"[^>]*\bopen/);
 assert.ok(page.indexOf('<ScheduleOutcome result={contextual} />',page.indexOf('articleRules.map')) < page.indexOf('<details className="point-norm-details">'));
 assert.match(css,/\.point-norm-details > summary \{[^}]*min-height: 44px/);
 assert.match(css,/\.point-norm-details > summary:focus-visible/);
 assert.match(css,/\.case-overall-status \{[^}]*font-size: 12px/);
 assert.doesNotMatch(css,/\.case-overall-status \{[^}]*border-left:/);
 assert.equal((ui.match(/<input\b/g)||[]).length,3);
 assert.equal((ui.match(/className="case-overall-status"/g)||[]).length,1);
 assert.doesNotMatch(ui,/<table|<details|<select|<ReviewContextControls|<OutcomeBadge/);
});
