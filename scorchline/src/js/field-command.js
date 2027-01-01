
/* Small, deterministic RTS advice and counter rules. No rendering or network dependency. */
(()=>{'use strict';
const infantry=Roster.set(['rifle','rocket','engineer']);
const armored=Roster.set(['tank','artillery','harvester','mcv','mech','hover']);
const profiles=Roster.table({
 rifle:{infantry:1,armor:.5,structure:.35},
 scout:{infantry:1.5,armor:.65,structure:.65},
 rocket:{infantry:.45,armor:1.44,structure:1},
 tank:{infantry:.72,armor:1,structure:1.3,light:1.22},
 artillery:{infantry:1.05,armor:.95,structure:1.4},
 hover:{infantry:.7,armor:1.32,structure:.85},
 mech:{infantry:.94,armor:1,structure:1.18},
 gunship:{infantry:1,armor:1,structure:1}
},{
 torch:{infantry:1.05,armor:.55,structure:.6},
 bastion:{infantry:.72,armor:1,structure:1.3,light:1.15},
 cinder:{infantry:1.2,armor:.8,structure:1.25,light:1.05},
 squall:{infantry:1.15,armor:.8,structure:1.3,light:1.1},
 longshot:{infantry:.5,armor:1.3,structure:.8,light:1.15},
 surge:{infantry:.8,armor:.8,structure:.4}
});
function targetClass(e){return e.kind==='building'?'structure':infantry.has(e.type)?'infantry':armored.has(e.type)?'armor':'light';}
// Plasma burns through fighting vehicles. Trucks, harvesters and the mobile base are hit as by any other gun,
// or a raid on a convoy would be over before the escort turns round.
const fighting=Roster.set(['tank','artillery','mech','hover']);
function multiplier(type,target){if(type==="rocket"&&Roster.of(target.type)==="tank")return 1.6;if(type==="hover"&&fighting.has(target.type)&&!target.convoy)return 1.85;if(type==="scout"&&target.type==="rocket")return 1.68;return profiles[type]?.[targetClass(target)]??1;}
function fresh(){return {version:1,seen:{},first:{},trained:0,orders:0,deliveries:0,ackSerial:0,quietUntil:0};}
function hydrate(saved){const p=fresh();if(!saved||typeof saved!=='object')return p;for(const k of ['trained','orders','deliveries','ackSerial'])if(Number.isFinite(saved[k]))p[k]=Math.max(0,Math.floor(saved[k]));for(const k of Object.keys(saved.seen||{}))if(saved.seen[k]===true)p.seen[k]=true;for(const [k,v]of Object.entries(saved.first||{}))if(Number.isFinite(v)&&v>=0)p.first[k]=v;if(Number.isFinite(saved.quietUntil))p.quietUntil=Math.max(0,saved.quietUntil);if(saved.advisor&&typeof saved.advisor.key==='string'&&Number.isFinite(saved.advisor.shownAt))p.advisor={key:saved.advisor.key,shownAt:Math.max(0,saved.advisor.shownAt),read:!!saved.advisor.read};if(Number.isFinite(saved.veteran))p.veteran=Math.max(0,Math.min(100,Math.floor(saved.veteran)));if(saved.pending&&typeof saved.pending.key==='string'&&Number.isFinite(saved.pending.since))p.pending={key:saved.pending.key,since:Math.max(0,saved.pending.since),shown:!!saved.pending.shown};if(Number.isFinite(saved.underFireAt))p.underFireAt=saved.underFireAt;if(saved.firstArmor===true)p.firstArmor=true;return p;}
function mark(p,event,time){if(p.first[event]===undefined)p.first[event]=time;}
function advice(p,candidate,time){
 if(!candidate){p.advisor=null;p.pending=null;return null;}
 if(!candidate.warning&&p.orders>=3&&p.trained>0&&p.deliveries>0&&['orders','training','tank','assault','hold','building'].includes(candidate.id))return null;
 if(!candidate.warning&&time<(p.quietUntil||0))return null;
 const key=candidate.id+':'+JSON.stringify(candidate.focus);
 // 10.2: a non-urgent hint waits a few seconds. Players who already know the step act first
 // and never see it; after two such steps the wait doubles. Warnings still appear at once.
 if(!candidate.warning&&p.advisor?.key!==key){
  if(p.pending?.key!==key){if(p.pending&&!p.pending.shown)p.veteran=(p.veteran||0)+1;p.pending={key,since:time,shown:false};}
  if(time-p.pending.since<((p.veteran||0)>=2?16:7))return null;p.pending.shown=true;
 }
 if(p.advisor?.key!==key)p.advisor={key,shownAt:time};
 if(!candidate.warning&&p.advisor.read&&time-p.advisor.shownAt>=35){p.seen[candidate.id]=true;p.advisor=null;p.quietUntil=time+12;return null;}
 return candidate;
}
function hint(c){
 const {p,buildings,units,queue,unitQueue,missionType,power}=c;
 const has=t=>buildings.some(b=>b.type===t),own=t=>units.find(u=>u.type===t);
 const result=(id,focus,warning=false)=>!p.seen[id]?{id,focus,warning}:null;
 const build=t=>{const q=queue.find(q=>q.type===t);return q?.ready?result('place',{queueId:q.id,type:t}):q?result('building',{type:t}):result(t,{build:t});};
 if(!power.ok){const advice=build('power');if(advice)return {...advice,warning:true};}
 if(!has('hq')&&own('mcv')){const a=result('deploy',{entity:own('mcv').id});if(a)return a;}
 if(missionType==='capture'){
  if(!p.orders){const a=result('escort',{army:true});if(a)return a;}
  if(p.first.capture===undefined){const a=result('capture',{entity:own('engineer')?.id});if(a)return a;}
  return null;
 }
 if(!has('hq'))return null;
 if(!has('power')){const a=build('power');if(a)return a;}
 if(!has('refinery')){const a=build('refinery');if(a)return a;}
 if(!own('harvester')&&has('refinery')){const a=has('factory')?result('harvester',{unit:'harvester'},true):build('factory');if(a)return a;}
 if(missionType==='defend'&&p.first.orders===undefined){const a=result('defend',{army:true});if(a)return a;}
 if(missionType!=='economy'&&!p.orders){const a=result('orders',{army:true});if(a)return a;}
 if(missionType==='economy'&&!has('barracks')){const a=build('barracks');if(a)return a;}
 if(missionType==='economy'&&p.deliveries===0){const a=result('harvest',{entity:own('harvester')?.id});if(a)return a;}
 if(missionType==='economy')return null;
 if(!has('factory')){const a=build('factory');if(a)return a;}
 if(!p.trained){const q=unitQueue.find(q=>q.type==='tank');const a=q?result('training',{type:'tank'}):result('tank',{unit:'tank'});if(a)return a;}
 if(p.first.engagement===undefined){const a=result(missionType==='defend'?'hold':'assault',{army:true});if(a)return a;}
 if(!has('radar')){const a=build('radar');if(a)return a;}
 return null;
}
function queueReason(q,c){if(q.ready)return'ready';if(q.paused)return'paused';const cfg=q.isResearch?null:q.isUnit?c.U[q.type]:c.B[q.type];if(q.isResearch?!c.has('lab'):q.isUnit?(!c.has(cfg.producer)||cfg.tech&&!c.has(cfg.tech)):!c.has('hq'))return'producer';if(!q.isResearch&&c.classic&&c.credits<1)return'funds';if(!c.power.ok)return'power';return'working';}
window.AshFieldCommand={fresh,hydrate,mark,hint,advice,multiplier,targetClass,queueReason,profiles};
})();

