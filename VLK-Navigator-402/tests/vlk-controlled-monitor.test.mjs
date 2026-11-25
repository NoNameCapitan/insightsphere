import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { edition, client, hash, save, json, check, approve, corpus, CARD, TXT, pinned } from '../scripts/edition/core.mjs';
async function fixture(t) {
 const root = await mkdtemp(join(tmpdir(),'vlk-monitor-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 await mkdir(join(root,'lib')); await writeFile(join(root,'lib/rules.ts'),'protected medical rules');
 await mkdir(join(root,'monitor/candidates'),{recursive:true});
 await save(join(root,'monitor/state.json'),{base:{edition:'2025-08-22',legalVerification:false},verifiedBase:null,latest:null,review:null,status:'unchecked'});
 return root;
}
const get = async url => url === CARD ? JSON.stringify({datred:20261009,pidstava:'z1281-26',edcnt:25}) : url === pinned('2025-08-22') ? 'old rules\n' : 'new source\n';
const now = new Date('2026-10-21T06:00:00Z');
test('strict dates reject rollover, malformed and invalid leap day',()=>{
 assert.equal(edition(20261009),'2026-10-09'); assert.equal(edition(20240229),'2024-02-29');
 for(const d of [20260229,20261301,20260431,'09.10.2026',null]) assert.throws(()=>edition(d));
});
test('304 without cache retries unconditionally and fails if no body remains',async t=>{
 const root=await fixture(t); let calls=0;
 const c=client(root,async()=>{calls++;return new Response(null,{status:304});},async()=>{});
 await assert.rejects(c(TXT),/304/); assert.equal(calls,2);
});
test('corrupt cache cannot be used on 304; recovery stores new verified body',async t=>{
 const root=await fixture(t);await save(join(root,hash(TXT)+'.json'),{url:TXT,text:'corrupt',hash:'wrong',modified:'yesterday'});
 let calls=0; const c=client(root,async(_url,options)=>{assert.equal(options.headers['If-Modified-Since'],undefined);return ++calls===1?new Response(null,{status:304}):new Response('fresh');},async()=>{});
 assert.equal(await c(TXT),'fresh');assert.equal(calls,2);
});
test('cache keys include complete URL and valid 304 uses only that body',async t=>{
 const root=await fixture(t); let calls=0; const c=client(root,async(url,options)=>{
 calls++; assert.equal(options.headers['User-Agent'],'OpenData');
 if(options.headers['If-Modified-Since']) return new Response(null,{status:304});
 return new Response(url,{headers:{'Last-Modified':'Wed, 21 Oct 2026 00:00:00 GMT'}});
 },async()=>{});
 assert.equal(await c(TXT),TXT); assert.equal(await c(pinned('2025-08-22')),pinned('2025-08-22'));assert.equal(await c(TXT),TXT);assert.equal(calls,3);
});
test('card is never conditional; requests retain six-second pacing',async t=>{
 const root=await fixture(t);const pauses=[];
 const c=client(root,async(_url,options)=>{assert.equal(options.headers['If-Modified-Since'],undefined);return new Response('{"datred":20261009}');},async ms=>pauses.push(ms));
 await c(CARD,true);await c(CARD,true);assert.ok(pauses[1]>5900);
});
test('candidate, diff and review bind exact source and corpus; never alter medical rules',async t=>{
 const root=await fixture(t), before=await corpus(root);const state=await check(root,get,now);
 assert.equal(state.latest.edition,'2026-10-09'); assert.equal(await corpus(root),before);
 const diff=await readFile(join(root,'monitor/candidates',state.latest.id,'diff.txt'),'utf8');assert.match(diff,/-old rules/);assert.match(diff,/\+new source/);
 await assert.rejects(approve(root,state.latest.id,'0'.repeat(64),'Reviewer','Checked'),/змінилися/);
 await approve(root,state.latest.id,before,'Reviewer','Compared TXT; DOCX pending');
 assert.equal(await corpus(root),before);const after=await json(join(root,'monitor/state.json'));assert.equal(after.base.edition,'2025-08-22');assert.equal(after.verifiedBase,null);assert.equal(after.base.legalVerification,false);
 await writeFile(join(root,'monitor/candidates',state.latest.id,'source.txt'),'tampered');
 await assert.rejects(approve(root,state.latest.id,before,'Reviewer','Checked'),/Пошкоджено/);
});
test('changing corpus invalidates approval',async t=>{
 const root=await fixture(t); const state=await check(root,get,now);
 await writeFile(join(root,'lib/rules.ts'),'changed rules');
 await assert.rejects(approve(root,state.latest.id,state.latest.baseHash,'Reviewer','Checked'),/змінилися/);
});
test('future edition is visible but cannot be approved',async t=>{
 const root=await fixture(t);const state=await check(root,get,new Date('2026-10-01T00:00:00Z'));
 assert.equal(state.status,'future');await assert.rejects(approve(root,state.latest.id,state.latest.baseHash,'Reviewer','Checked'),/немайбутній/);
});
test('failure retains previous baseline, source and successful timestamp; review revoked',async t=>{
 const root=await fixture(t);const before=await check(root,get,now);
 await assert.rejects(check(root,async()=>{throw new Error('HTTP 503');},now),/503/);
 const after=await json(join(root,'monitor/state.json'));assert.deepEqual(after.base,before.base);assert.deepEqual(after.latest,before.latest);assert.equal(after.checkedAt,before.checkedAt);assert.equal(after.status,'error');assert.equal(after.review,null);
});
test('mixed current/pinned editions fail closed without candidate',async t=>{
 const root=await fixture(t);await assert.rejects(check(root,url=>url===TXT?'racing change':get(url),now),/не узгоджені/);
 assert.equal((await json(join(root,'monitor/state.json'))).latest,null);
});
test('same candidate is immutable and damaged existing candidate is never repaired silently',async t=>{
 const root=await fixture(t);const first=await check(root,get,now), second=await check(root,get,now);assert.equal(first.latest.id,second.latest.id);
 await writeFile(join(root,'monitor/candidates',first.latest.id,'diff.txt'),'corrupt');await assert.rejects(check(root,get,now),/Пошкоджено/);
});
test('forged state approval without matching immutable review record is rejected on recheck',async t=>{
 const root=await fixture(t);const state=await check(root,get,now);
 state.review={candidateHash:state.latest.id,baseHash:state.latest.baseHash,reviewer:'Forged',legalVerification:false};
 await save(join(root,'monitor/state.json'),state);
 assert.equal((await check(root,get,now)).review,null);
});
test('valid approval survives unchanged recheck, source changes invalidate it',async t=>{
 const root=await fixture(t);const state=await check(root,get,now);
 await approve(root,state.latest.id,state.latest.baseHash,'Reviewer','TXT checked');
 assert.equal((await check(root,get,now)).review.reviewer,'Reviewer');
 const changed=await check(root,url=>url===CARD?get(url):url===pinned('2025-08-22')?get(url):'changed source\n',now);
 assert.equal(changed.review,null);
});
test('diff ignores only CRLF encoding while original source hashes retain exact bytes',async t=>{
 const root=await fixture(t);
 const state=await check(root,async url=>url===CARD?get(url):url===pinned('2025-08-22')?'same\nold\n':'same\r\nnew\r\n',now);
 const folder=join(root,'monitor/candidates',state.latest.id);
 assert.equal(await readFile(join(folder,'source.txt'),'utf8'),'same\r\nnew\r\n');
 const diff=await readFile(join(folder,'diff.txt'),'utf8');assert.doesNotMatch(diff,/-same|\+same/);assert.match(diff,/-old/);assert.match(diff,/\+new/);
});
test('public diff carries UTF-8 BOM for browsers without charset headers',async t=>{
 const root=await fixture(t);const state=await check(root,get,now);
 const data=await readFile(join(root,'public',state.latest.diffUrl));
 assert.deepEqual([...data.subarray(0,3)],[239,187,191]);
});
