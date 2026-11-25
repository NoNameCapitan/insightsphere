import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { ARTICLE_RULES } from '../lib/vlk-rules.ts';
import { scheduleOutcome } from '../lib/vlk-review-context.ts';
const audit=JSON.parse(readFileSync(new URL('../review/v38.18-official-schedule-audit.json',import.meta.url),'utf8'));
test('independent official PDF oracle covers every unique point and verifies all 621 I–III Schedule outcome cells',()=>{
 assert.equal(audit.edition,'22.08.2025');assert.equal(audit.coverage.articles,87);assert.equal(audit.schedule.length,207);
 assert.equal(new Set(audit.schedule.map(x=>x.article+'-'+x.point)).size,207);
 assert.equal(new Set(audit.schedule.map(x=>x.article)).size,87);
 let count=0;
 for(const entry of audit.schedule){
  const rule=ARTICLE_RULES[entry.article]?.find(rule=>rule.point===entry.point);assert.ok(rule,`${entry.article}-${entry.point}`);
  assert.ok(entry.sourceUrl.startsWith('https://health.mvs.gov.ua/'));assert.ok(entry.pdfPage>=1);
  for(const graph of ['I','II','III']){assert.equal(scheduleOutcome(entry.article,rule,graph),entry[graph],`${entry.article}-${entry.point} ${graph}`);count++;}
 }
 assert.equal(count,621);
 assert.equal(Object.values(ARTICLE_RULES).flat().length,207);
});
