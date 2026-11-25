import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { caseOverallStatus } from '../lib/vlk-case-overall.ts';
import { caseScheduleOutcomes } from '../lib/vlk-case-schedule.ts';
import { parseCasePoints } from '../lib/vlk-case.ts';
import { ARTICLE_RULES } from '../lib/vlk-rules.ts';
import { classifyOutcome } from '../lib/vlk-outcomes.ts';
const ctx={examineeType:'Військовозобов’язаний',scheduleGraph:'II'};
const points=raw=>parseCasePoints(raw).points;
const status=(raw,context=ctx,validation={})=>caseOverallStatus(caseScheduleOutcomes(points(raw),context),validation);
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');

test('2 retains exact six-month review wording in yellow, 16а is red, and 17г is treatment-only without invented duration',()=>{
 const a=status('2');assert.equal(a.kind,'unfit-review');assert.equal(a.tone,'warning');assert.equal(a.label,ARTICLE_RULES['2'][0].outcome);assert.match(a.label,/через 6 місяців/);assert.equal(a.canShowTdvGreen,false);
 const b=status('16а');assert.equal(b.kind,'unfit');assert.equal(b.tone,'critical');assert.equal(b.label,'Непридатні до військової служби');assert.equal(b.canShowTdvGreen,false);
 const c=status('17г');assert.equal(c.kind,'treatment');assert.equal(c.tone,'warning');assert.equal(c.label,'Потребують лікування');assert.match(c.detail,/відпустки, звільнення від виконання службових обов’язків/);assert.doesNotMatch(c.label,/тимчасово|місяц|тижн|відстроч/iu);assert.equal(c.canShowTdvGreen,false);
 assert.match(status('77б').label,/через 6-12 місяців/);
});

test('all 207 point selections over all four graph states use actual Schedule text and retain exact source evidence',()=>{
 let total=0;
 for(const graph of ['all','I','II','III'])for(const [article,rules] of Object.entries(ARTICLE_RULES))for(const rule of rules){
  const schedule=caseScheduleOutcomes([{article,point:rule.point}],{...ctx,scheduleGraph:graph});
  const before=JSON.stringify(schedule),a=caseOverallStatus(schedule),text=schedule[0].result.scheduleText,k=classifyOutcome(text).kind;
  assert.equal(JSON.stringify(schedule),before);assert.ok(a.detail.includes(text||'Результат цієї графи не наведено.'));
  if(k==='unfit')assert.equal(a.kind,'unfit');
  else if(k==='unfit-review'){assert.equal(a.kind,'unfit-review');assert.equal(a.label,text);}
  else if(k==='temporary'){assert.equal(a.tone,'warning');assert.equal(a.kind,/^тимчасово/iu.test(text)?'temporary':'treatment');}
  else if(k==='limited'){assert.equal(a.kind,'limited');assert.doesNotMatch(a.label,/лікуван|тимчас|обмежено придатн/iu);}
  else if(k==='fit'){assert.equal(a.kind,'fit');assert.equal(a.canShowTdvGreen,true);}
  else {assert.equal(a.tone,'neutral');assert.equal(a.canShowTdvGreen,false);}
  total++;
 }
 assert.equal(total,828);
});

test('every unordered pair across four graphs is deterministic, retains both norms and cannot suppress definite adverse or turn unknown into green',()=>{
 const all=Object.entries(ARTICLE_RULES).flatMap(([article,rules])=>rules.map(rule=>({article,point:rule.point})));
 let pairs=0;
 for(const graph of ['all','I','II','III']){
  const single=all.map(point=>caseScheduleOutcomes([point],{...ctx,scheduleGraph:graph})[0]);
  for(let i=0;i<single.length;i++)for(let j=i;j<single.length;j++){
   const selected=i===j?[single[i]]:[single[i],single[j]],reverse=[...selected].reverse();
   const a=caseOverallStatus(selected),b=caseOverallStatus(reverse),kinds=selected.map(x=>classifyOutcome(x.result.scheduleText).kind);
   assert.deepEqual(a,b);for(const item of selected)assert.ok(a.detail.includes(item.result.scheduleText||'Результат цієї графи не наведено.'));
   if(kinds.includes('unfit'))assert.equal(a.kind,'unfit');
   else if(kinds.includes('unfit-review'))assert.equal(a.kind,'unfit-review');
   else if(kinds.includes('temporary'))assert.equal(a.tone,'warning');
   else if(kinds.some(k=>['none','unknown'].includes(k)))assert.equal(a.tone,'neutral');
   if(a.canShowTdvGreen)assert.ok(kinds.every(k=>'fit'===k));
   if(single[i].point.article===single[j].point.article&&single[i].point.point!==single[j].point.point)assert.equal(a.canShowTdvGreen,false);
   pairs++;
  }
 }
 assert.equal(pairs,86112);
});

test('review plus treatment preserves distinct normative durations instead of selecting or inventing one',()=>{
 const a=status('2,77б,17г');assert.equal(a.tone,'warning');assert.match(a.label,/через 6 місяців/);assert.match(a.label,/через 6-12 місяців/);assert.match(a.label,/Потребують лікування/);
 assert.equal(a.detail,status('17г,77б,2,2').detail);assert.equal(a.label,status('17г,77б,2,2').label);
 for(const raw of ['3','7','17г','24','4б'])assert.doesNotMatch(status(raw).label,/\d+\s*(міся|тиж|дн)|відстроч/iu);
});

test('contract or admission-only exclusion does not become general unfitness and invalid context cannot hide independent article2',()=>{
 const contract={...ctx,examineeType:'Кандидат на контракт'};
 assert.equal(caseScheduleOutcomes(points('14б'),contract)[0].classification.kind,'unfit');
 assert.equal(status('14б',contract).kind,'limited');assert.match(status('14б',contract).detail,/Контракт · непридатний/);
 assert.equal(status('73б',contract).kind,'fit');assert.match(status('73б',contract).detail,/Контракт · не приймаються/);assert.equal(status('73б',contract).scopeLabel,'Контракт: не приймаються');assert.equal(status('73б',contract).tone,'warning');assert.equal(status('73б',contract).canShowTdvGreen,false);
 const school={...ctx,examineeType:'Кандидат до ВВНЗ',tdvColumn:9};
 assert.equal(status('13б',school).kind,'limited');
 for(const context of [contract,school])assert.equal(status('2',context).kind,'unfit-review');
 assert.equal(status('2',{...contract,scheduleGraph:'I'},{contextInvalid:true}).kind,'unfit-review');
 assert.equal(status('39в',{...contract,scheduleGraph:'I'},{contextInvalid:true}).tone,'neutral');
});

test('unknown graphs, blank cells, conflicting points and invalid input cannot produce green',()=>{
 assert.equal(status('73б',{...ctx,scheduleGraph:'all'}).tone,'neutral');
 for(const graph of ['II','III'])for(const raw of ['82а','82б'])assert.equal(status(raw,{...ctx,scheduleGraph:graph}).tone,'neutral');
 assert.equal(status('39в,73б',{...ctx,scheduleGraph:'all'}).tone,'neutral');
 assert.equal(status('39б,39в').kind,'conflict');assert.equal(status('39а,39в').kind,'unfit');
 assert.equal(status('39в',ctx,{inputInvalid:true}).kind,'invalid');assert.equal(status('39в',ctx,{measurementsInvalid:true}).kind,'invalid');
 assert.equal(status('16а',ctx,{measurementsInvalid:true}).kind,'unfit');assert.equal(status('2',ctx,{measurementsInvalid:true}).kind,'unfit-review');
 assert.equal(status('17г',ctx,{measurementsInvalid:true}).kind,'treatment');assert.equal(caseOverallStatus([]).canShowTdvGreen,false);
});

test('Cyrillic and Latin cases remain explicit; ambiguous Latin is never silently reassigned or partially applied',()=>{
 for(const raw of ['39а','39А','17г','17Г'])assert.equal(parseCasePoints(raw).errors.length,0);
 for(const raw of ['39a','39A','39b','39B','39v','17g','17G','39а,17g','2а','2a']){const p=parseCasePoints(raw);assert.ok(p.errors.length,raw);assert.deepEqual(p.points,[],raw);assert.equal(caseOverallStatus([],{inputInvalid:true}).canShowTdvGreen,false);}
});

test('UI exposes exactly one compact status caption, keeps three fields and twelve numbers, and gives independent restrictions precedence over invalid metrics',()=>{
 const ui=read('components/vlk/case-dialog.tsx'),css=read('app/globals.css');
 assert.equal((ui.match(/className="case-overall-status"/g)??[]).length,1);
 assert.equal((ui.match(/<input\b/g)??[]).length,3);assert.equal((ui.match(/className="case-tdv-strip"/g)??[]).length,1);
 assert.match(ui,/data-overall-kind=\{overall.kind\} data-overall-tone=\{overall.tone\} title=\{overall.detail\}/);
 assert.match(ui,/inputInvalid \? 'neutral' : view.tone === 'restriction' \? 'restriction'/);
 assert.match(ui,/!overall.canShowTdvGreen \? 'neutral'/);
 assert.match(css,/\.case-overall-status \{[^}]*font-size: 12px/);
 assert.match(css,/\.case-overall-status\[data-overall-tone="critical"\] \{ color: #b4141e/);
 assert.doesNotMatch(ui,/<table|<details|<select|<ReviewContextControls|<OutcomeBadge/);
 assert.match(ui,/overall.scopeLabel \? <span className="case-overall-scope"> · \{overall.scopeLabel\}/);
});
