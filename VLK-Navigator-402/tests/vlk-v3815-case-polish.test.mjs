import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { emptyCaseDraft, evaluateCase, parseCasePoints } from '../lib/vlk-case.ts';
import { caseCardView, caseRowReason } from '../lib/vlk-case-presentation.ts';
import { caseScheduleOutcomes, scopeCaseDestination } from '../lib/vlk-case-schedule.ts';
import { TDV_RULES } from '../lib/vlk-tdv.ts';
import { ARTICLE_RULES } from '../lib/vlk-rules.ts';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const draft=(code,extras={})=>({...emptyCaseDraft(),points:parseCasePoints(code).points,height:'180',weight:'90',...extras});
const get=(d,n)=>{const column=evaluateCase(d)[n-1],view=caseCardView(column,d);return{column,view,scoped:scopeCaseDestination(view,caseScheduleOutcomes(d.points,{examineeType:'Військовозобов’язаний',scheduleGraph:'II'}))};};

test('KRP other is precisely neutral despite passed height bound and fit schedule; matching/unknown remain red/yellow',()=>{
 const {column,view,scoped}=get(draft('46в',{harmfulFactor:'other'}),8);
 assert.equal(column.status,'no-detected-restriction');assert.ok(column.findings.some(f=>f.kind==='within-bound'));assert.ok(column.findings.some(f=>f.kind==='not-applicable'));
 for(const v of [view,scoped]){assert.equal(v.tone,'neutral');assert.equal(v.heading,'Умова КРП не застосовується');assert.match(v.summary,/не підтверджує допуск/);assert.equal(caseRowReason(column,v),'Умова КРП не застосовується');}
 assert.equal(get(draft('46в',{harmfulFactor:'krp'}),8).view.tone,'restriction');assert.equal(get(draft('46в',{harmfulFactor:'unknown'}),8).view.tone,'attention');
 assert.equal(get(draft('46в',{harmfulFactor:'other',height:'149.99'}),8).view.tone,'restriction');assert.equal(get(draft('46в',{harmfulFactor:'other',height:'150'}),8).view.tone,'neutral');
});

test('all opposite driver and KRP contexts retain literal findings without green promotion',()=>{
 let driver=0,krp=0;
 for(const [key,marks]of Object.entries(TDV_RULES)){
  const [article,point]=key.split('-');if(!point)continue;
  for(const [column,field,opposite,mark,heading]of [[1,'vehicleRole','crew','водії - НП','Умова для водія не застосовується'],[8,'harmfulFactor','other','КРП-НП','Умова КРП не застосовується']])if(marks[column]===mark){
   const d={...draft('',{[field]:opposite}),points:[{article,point}]};const a=get(d,column);const before=JSON.stringify(a.column);
   assert.equal(a.view.tone,'neutral',key);assert.equal(a.scoped.tone,'neutral',key);assert.equal(a.view.heading,heading);assert.equal(caseRowReason(a.column,a.view),heading);
   assert.equal(JSON.stringify(evaluateCase(d)[column-1]),before);assert.equal(a.column.findings.find(f=>f.key===`point:${key}`).mark,mark);
   if(column===1)driver++;else krp++;
  }
 }
 assert.equal(driver,15);assert.equal(krp,5);
 for(const [extra,tone]of [[{vehicleRole:'crew'},'neutral'],[{vehicleRole:'driver'},'restriction'],[{vehicleRole:'unknown'},'attention'],[{vehicleRole:'crew',height:'180.01'},'restriction'],[{vehicleRole:'crew',weight:'90.01'},'restriction']])assert.equal(get(draft('31в',extra),1).view.tone,tone);
});

test('real restrictions, missing source and missing metrics keep precedence over non-applicable conditions',()=>{
 const mixed=get(draft('14б31в',{vehicleRole:'crew'}),1);assert.equal(mixed.view.tone,'restriction');assert.ok(mixed.column.findings.some(f=>f.kind==='not-applicable'));
 const gap=get(draft('31в40в',{vehicleRole:'crew'}),1);assert.equal(gap.view.tone,'neutral');assert.equal(gap.view.heading,'Звірте висновок Розкладу');assert.match(gap.view.sourceNote,/40в/);
 const metric=get(draft('31в',{vehicleRole:'crew',weight:''}),1);assert.equal(metric.view.tone,'attention');assert.ok(metric.view.prompts.some(p=>p.target==='weight'));
});

test('presentation over every point preserves evidence and never colours an inapplicable address condition green',()=>{
 for(const [article,rules]of Object.entries(ARTICLE_RULES))for(const rule of rules){
  const d={...draft('',{vehicleRole:'crew',harmfulFactor:'other',height:'175',weight:'70'}),points:[{article,point:rule.point}]};
  for(const c of evaluateCase(d)){const before=JSON.stringify(c),v=caseCardView(c,d);assert.equal(JSON.stringify(c),before);if(c.findings.some(f=>f.kind==='not-applicable'))assert.notEqual(v.tone,'checked');if(v.tone==='checked'){assert.ok(c.findings.some(f=>f.kind==='within-bound'));assert.ok(!c.findings.some(f=>['not-applicable','conditional','no-row','blank-cell','invalid-point','invalid-measurement','missing-measurement'].includes(f.kind)));}}
 }
 // Pure measurement check remains numerically valid, but the existing schedule gate keeps its overall presentation neutral.
 const numeric=get(draft('',{height:'180',weight:'90'}),1);assert.equal(numeric.view.tone,'checked');assert.equal(numeric.scoped.tone,'neutral');
});

test('minimal form retains three labeled fields, live accessibility and entry focus without visible metadata',()=>{
 const ui=read('components/vlk/case-dialog.tsx');
 for(const id of ['case-points','case-height','case-weight'])assert.ok(ui.includes(`id="${id}"`));
 for(const id of ['case-role','case-factor'])assert.ok(!ui.includes(`id="${id}"`));
 assert.match(ui,/className="sr-only" role="status" aria-live="polite" aria-atomic="true"/);
 assert.match(ui,/entryRef.current\?\.focus/);
 assert.match(ui,/returnFocusRef=\{returnFocusRef\}/);
 assert.doesNotMatch(ui,/<form|<details|<select|Додаток|Корпус:|Спочатку додайте/);
 assert.match(ui,/<DialogDescription className="sr-only">[^<]*Не постанова ВЛК/);
});

test('compact layout preserves 44px controls and reserves scrolling for content rather than adding a sticky overlay',()=>{
 // Зріз обмежено блоком v38.15: правило стосується розкладки «Випадку»,
 // а не будь-якого стилю, доданого пізніше в цьому ж файлі.
 const css=read('app/globals.css'),after=css.split('/* v38.15')[1],next=after.search(/\/\* v38\.(?!15)/),polish=next>0?after.slice(0,next):after;
 assert.match(polish,/\.case-entry-row input \{ min-height: 48px; font-size: 17px;/);assert.match(polish,/\.case-entry-row button \{ min-height: 48px;/);assert.match(polish,/\.case-conditions select \{ min-height: 44px;/);assert.match(polish,/\.case-schedule-items summary \{ min-height: 44px;/);
 assert.doesNotMatch(polish,/position:\s*(?:fixed|sticky)|overflow(?:-x)?:\s*(?:hidden|clip)/);
 assert.match(css,/\.case-layout \{[^}]*overflow-y: auto/);assert.match(css,/\.case-dialog\[data-vlk-dialog\] \{ height: fit-content !important;/);
 assert.match(polish,/\.case-heading \[data-slot="dialog-title"\] > span \{ display: inline/);
});

test('search option width subtracts its margins instead of clipping horizontal overflow or focus',()=>{
 const sheet=postcss.parse(read('app/globals.css'));let rule;
 sheet.walkRules(r=>{if(r.selector==='.header-search [role="option"]')rule=r;});
 assert.ok(rule);const d=Object.fromEntries(rule.nodes.filter(n=>n.type==='decl').map(n=>[n.prop,n.value]));
 assert.equal(d.width,'calc(100% - 8px)');assert.equal(d['margin-inline'],'4px');assert.equal(d['box-sizing'],'border-box');assert.equal(d['min-width'],'0');assert.equal(d['overflow-wrap'],'anywhere');
 assert.ok(!['hidden','clip'].includes(d.overflow));assert.ok(!['hidden','clip'].includes(d['overflow-x']));
 for(const container of [280,320,360,492,640])assert.equal(container-8+4+4,container,'border-box option plus both margins fits exactly');
});
