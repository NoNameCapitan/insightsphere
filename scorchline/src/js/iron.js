
/* SCORCHLINE / Iron Weather. All timers use simulation time.
   Only the active ruts and disruption deadlines live in the save. */
window.Iron=(()=>{
 'use strict';
 const fields=new WeakMap(),L=Echo.L,CAP=190,LIFE=[72,128];
 // [output of the factory, output of everything else, seconds after the haulers, seconds after the last refinery]
 const CUT={factory:.6,other:.82,haulers:32,refinery:42,window:40};
 ScorchPacks.add({id:'iron-weather',api:1,revision:1});
 const key=(x,y)=>Math.round(x)+512*Math.round(y);
 function restore(s){
  // Saves before 15 held only a cell and a deadline. They come back as plain churned ground.
  s.ruts=(Array.isArray(s.ruts)?s.ruts:[]).filter(r=>Number.isInteger(r?.i)&&r.i>=0&&r.i<262144&&Number.isFinite(r.end)&&r.end>s.time&&r.end<=s.time+LIFE[1]).slice(-CAP).map(r=>{
   const dur=Number.isFinite(r.dur)?Math.max(r.end-s.time,Math.min(LIFE[1],r.dur)):r.end-s.time;
   return Number.isFinite(r.x+r.y+r.s)&&r.s>0&&r.s<=3?{i:r.i,end:r.end,dur,x:r.x,y:r.y,s:r.s}:{i:r.i,end:r.end,dur};
  });
  s.supplyUntil=[0,1].map(t=>Number.isFinite(s.supplyUntil?.[t])?Math.min(s.time+CUT.refinery,s.supplyUntil[t]):0);
  s.haulerLoss=[0,1].map(t=>Array.isArray(s.haulerLoss?.[t])?s.haulerLoss[t].filter(v=>Number.isFinite(v)&&v>=s.time-CUT.window&&v<=s.time):[]);
  for(const u of s.units||[]){
   const b=u.braking;
   if(b&&(!Number.isFinite(b.v+b.x+b.y)||b.v>u.speed*1.15||b.v<=0||Math.hypot(b.x,b.y)>1.01))delete u.braking;
   if(u.soot!=null)u.soot=Number.isFinite(u.soot)?Math.max(0,Math.min(1,u.soot)):0;
  }
  fields.set(s,new Map(s.ruts.map(r=>[r.i,r])));
 }
 function impact(s,x,y,big=false){
  if(!fields.has(s))restore(s);
  const dur=LIFE[big?1:0],end=s.time+dur;
  ScorchPacks.emit('ground',{time:s.time,x,y,duration:dur,large:big});
  const grid=fields.get(s),list=s.ruts;
  if(list.length&&list[0].end<=s.time)for(let j=list.length-1;j>=0;j--)if(list[j].end<=s.time){grid.delete(list[j].i);list.splice(j,1)}
  const cells=big?[[0,0],[1,0],[-1,0],[0,1],[0,-1]]:[[0,0]];
  for(const [dx,dy] of cells){
   const i=key(x+dx,y+dy),old=grid.get(i);
   if(old){
    if(end>old.end){old.end=end;old.dur=dur}
    // A second shell in the same hole widens it.
    if(!dx&&!dy){if(old.s)old.s=Math.min(big?2.1:1.4,Math.max(old.s+.12,big?2:0));else Object.assign(old,{x,y,s:big?2:.92})}
    continue;
   }
   if(list.length>=CAP)grid.delete(list.shift().i);
   const r={i,end,dur};if(!dx&&!dy)Object.assign(r,{x,y,s:big?2:.92});
   list.push(r);grid.set(i,r);
  }
 }
 // Fresh craters hold a heavy hull back by a quarter; the edges crumble late and the ground recovers.
 function grip(s,u){
  if(!s.ruts?.length||u.type==='gunship'||u.type==='hover')return 1;
  const r=fields.get(s)?.get(key(u.x,u.y)),left=r?r.end-s.time:0;
  if(!(left>0))return 1;
  return 1-(AshDynamics.mass(u.type)>.2?.24:.08)*Math.min(1,left/(r.dur*.45));
 }
 const supply=(s,t,factory=true)=>s.supplyUntil?.[t]>s.time?factory?CUT.factory:CUT.other:1;
 function loss(s,e){
  const t=e.team;
  if((t!==0&&t!==1)||e.convoy||!['refinery','harvester'].includes(e.type))return;
  if(e.type==='refinery'){
   if(s.buildings.some(b=>b.team===t&&b.type==='refinery'&&b.hp>0))return;
  }else{
   if(!s.buildings.some(b=>b.team===t&&b.type==='refinery'&&b.hp>0))return;
   const live=s.units.filter(u=>u.type==='harvester'&&u.team===t&&u.hp>0&&!u.convoy).length;
   const hist=(s.haulerLoss??=[[],[]]);
   hist[t]=hist[t].filter(time=>s.time-time<CUT.window);hist[t].push(s.time);
   if(live>hist[t].length)return;
  }
  const span=e.type==='refinery'?CUT.refinery:CUT.haulers;(s.supplyUntil??=[0,0])[t]=Math.max(s.supplyUntil[t]||0,s.time+span);
  ScorchPacks.emit('supply',{time:s.time,team:t,until:s.supplyUntil[t],cause:e.type});
  return t===0?L('Зрив постачання · техніка −40%, решта −18% на '+span+' с','Supply disruption · vehicles −40%, the rest −18% for '+span+'s','Срыв поставок · техника −40%, остальное −18% на '+span+' с'):L('Постачання ворога зірвано на ','Enemy supply cut for ','Снабжение врага сорвано на ')+span+' '+L('с','s','с');
 }
 function halt(u){
  if(AshDynamics.mass(u.type)<.7||!(u.driveSpeed>.1)||!Number.isFinite(u.motionX+u.motionY))return;
  u.braking={v:u.driveSpeed,x:u.motionX,y:u.motionY};
 }
 function coast(u,dt,clear){
  const b=u.braking;if(!b)return;
  if(u.moving||u.hp<=0||u.braced||u.evacuated){delete u.braking;return}
  const v=Math.max(0,b.v-AshDynamics.profile(u.type)[1]*(u.groundGrip||1)*dt),d=(b.v+v)*.5*dt;
  const x=u.x+b.x*d,y=u.y+b.y*d;
  if(Number.isFinite(x+y)&&clear(u,x,y)){
   u.x=x;u.y=y;u.walk+=d/u.speed;u.brakePitch=v/u.speed;
   if(v>.01){b.v=v;return}
  }
  delete u.braking;u.motionX=u.motionY=0
 }
 return {CUT,LIFE,restore,grip,impact,loss,supply,halt,coast};
})();

