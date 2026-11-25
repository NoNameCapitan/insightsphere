import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { emptyCaseDraft, evaluateCase, parseCasePoints } from '../lib/vlk-case.ts';
import { caseCardView } from '../lib/vlk-case-presentation.ts';
import { caseScheduleOutcomes, scopeCaseDestination } from '../lib/vlk-case-schedule.ts';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const context={examineeType:'Військовозобов’язаний',scheduleGraph:'II'};
const evaluate=codes=>{const draft={...emptyCaseDraft(),points:parseCasePoints(codes).points,height:'175',weight:'70',vehicleRole:'crew',harmfulFactor:'other'};const schedule=caseScheduleOutcomes(draft.points,context);return {schedule,columns:evaluateCase(draft).map(c=>({c,view:scopeCaseDestination(caseCardView(c,draft),schedule)}))};};

test('the requested minimal case contains only three inputs and one numeric row, with details in accessible labels',()=>{
 const ui=read('components/vlk/case-dialog.tsx');
 assert.match(ui,/<DialogTitle>Випадок — ТДВ<\/DialogTitle>/);
 assert.equal((ui.match(/className="case-tdv-strip"/g)??[]).length,1);
 assert.equal((ui.match(/<input\b/g)??[]).length,3);
 assert.match(ui,/columns.map\(\(column, index\)/);
 assert.doesNotMatch(ui,/className="case-result-group"|className="case-scope-note"|className="case-empty-result"|Спочатку додайте критерії/);
 assert.match(ui,/<DialogDescription className="sr-only">[^<]*Не постанова ВЛК/);
 assert.doesNotMatch(ui,/case-schedule-summary-badges|case-provenance|case-card-title|<OutcomeBadge|<ReviewContextControls/);
  // v38.21: на прохання користувача номер став кнопкою підказки (натискання,
 // дотик, клавіатура). Доступна назва лишилася повним описом, Escape закриває
 // лише підказку, постійного блоку пояснень немає.
 assert.match(ui,/<button type="button" className="case-tdv-number"[\s\S]*?aria-label=\{description\} aria-expanded=\{hint === column\.column\} aria-controls="case-tdv-hint"/);
 assert.match(ui,/onClick=\{\(\) => toggleHint\(column\.column\)\}>\{column\.column\}<\/button>/);
 assert.doesNotMatch(ui,/title=\{description\}/);
 assert.equal((ui.match(/className="case-tdv-hint"/g)??[]).length,1);
 assert.match(ui,/id="case-tdv-hint" role="status"/);
});

test('fit schedule badges do not paint absent TDV source rows green, and explicit unfit schedule cannot disappear',()=>{
 const fit=evaluate('40в13в');assert.ok(fit.schedule.every(item=>item.classification.kind==='fit'));
 assert.equal(fit.columns.length,12);for(const {c,view}of fit.columns){assert.equal(view.tone,'neutral');assert.equal(c.findings.filter(f=>f.kind==='no-row').length,2);}
 const unfit=evaluate('39а');assert.equal(unfit.schedule[0].classification.kind,'unfit');assert.ok(unfit.columns.every(({view})=>view.tone==='neutral'));
 const mixed=evaluate('39а40в');assert.deepEqual(mixed.schedule.map(i=>i.classification.kind),['unfit','fit']);
});

test('the aggregate retains exact evidence when points are reordered, added or removed',()=>{
 const a=evaluate('39б40в13в28б'),b=evaluate('28б13в40в39б');
 assert.equal(a.columns.length,12);assert.equal(b.columns.length,12);
 for(let i=0;i<12;i++){
  assert.equal(a.columns[i].view.tone,b.columns[i].view.tone);
  assert.deepEqual(a.columns[i].c.findings.map(f=>f.key).sort(),b.columns[i].c.findings.map(f=>f.key).sort());
  assert.equal(a.columns[i].c.findings.filter(f=>f.kind==='no-row').length,2);
 }
 const reduced=evaluate('40в13в');assert.ok(reduced.columns.every(({view})=>view.tone==='neutral'));
});

test('workspace gains text space without shrinking touch targets or hiding the clinical content',()=>{
 const page=read('app/page.tsx'),css=read('app/globals.css').split('/* v38.16')[1];
 assert.match(page,/!showDashboard \? <div className="workspace-meta"><EditionTicker \/><\/div>/);
 assert.match(page,/Корпус: редакція від \{EDITION\}/);
 assert.doesNotMatch(page,/className="point-start-hint"|className="article-tools-hint"/);
 assert.match(css,/\.header-inner \{ padding-block: 4px; max-width: 1920px;/);
 assert.match(css,/\.brand-command-button \{ width: 44px; height: 44px;/);
 assert.match(css,/\.therapist-tools \{ padding: 2px 8px;/);
 assert.match(css,/\.case-aggregate \.case-card-open \{ min-height: 62px;/);
 assert.match(css,/@media \(max-width: 760px\)/);
 assert.doesNotMatch(css,/\.vlk-normative[^}]*display:\s*none|\.article-content[^}]*overflow:\s*hidden/);
});


test('same scoped label with distinct severity remains intact internally regardless of input order',()=>{
 const summarize=points=>caseScheduleOutcomes(parseCasePoints(points).points,{examineeType:'Кандидат до ВВНЗ',scheduleGraph:'II',tdvColumn:9});
 const forward=summarize('1а, 2, 3'),reverse=summarize('3, 2, 1а');
 assert.equal(forward.length,3);assert.equal(reverse.length,3);
 assert.deepEqual(forward.map(item=>item.classification.kind).sort(),['temporary','unfit','unfit-review']);
 assert.deepEqual(forward.map(item=>item.classification.kind).sort(),reverse.map(item=>item.classification.kind).sort());
 const ui=read('components/vlk/case-dialog.tsx');
 assert.match(ui,/scopeCaseDestination\(caseCardView\(column, evaluatedDraft\), schedule\)/);
 assert.doesNotMatch(ui,/new Map\(schedule.map/);
});
