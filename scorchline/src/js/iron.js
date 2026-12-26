
/* SCORCHLINE / Iron Weather. All timers use simulation time.
   Only the active ruts and disruption deadlines live in the save. */
window.Iron=(()=>{
 'use strict';
 const fields=new WeakMap(),L=Echo.L;
 ScorchPacks.add({id:'iron-weather',api:1,revision:1});
 const key=(x,y)=>Math.round(x)+512*Math.round(y);
 function restore(s){
  s.ruts=(Array.isArray(s.ruts)?s.ruts:[]).filter(r=>Number.isInteger(r?.i)&&r.i>=0&&r.i<262144&&Number.isFinite(r.end)&&r.end>s.time&&r.end<=s.time+36).slice(-96);
  s.supplyUntil=[0,1].map(t=>Number.isFinite(s.supplyUntil?.[t])?Math.min(s.time+30,s.supplyUntil[t]):0);
  s.haulerLoss=[0,1].map(t=>Array.isArray(s.haulerLoss?.[t])?s.haulerLoss[t].filter(v=>Number.isFinite(v)&&v>=s.time-25&&v<=s.time):[]);
  for(const u of s.units||[]){
   const b=u.braking;
   if(b&&(!Number.isFinite(b.v+b.x+b.y)||b.v>u.speed*1.15||b.v<=0||Math.hypot(b.x,b.y)>1.01))delete u.braking;
   if(u.soot!=null)u.soot=Number.isFinite(u.soot)?Math.max(0,Math.min(1,u.soot)):0;
  }
  fields.set(s,new Map(s.ruts.map(r=>[r.i,r])));
 }
 function impact(s,x,y,big=false){
  if(!fields.has(s))restore(s);
  ScorchPacks.emit('ground',{time:s.time,x,y,duration:big?32:18,large:big});
  const grid=fields.get(s),list=s.ruts;
  for(let j=list.length-1;j>=0;j--)if(list[j].end<=s.time){grid.delete(list[j].i);list.splice(j,1)}
  const cells=big?[[0,0],[1,0],[-1,0],[0,1],[0,-1]]:[[0,0]];
  for(const [dx,dy] of cells){
   const i=key(x+dx,y+dy),end=s.time+(big?32:18);
   const old=grid.get(i);
   if(old){old.end=Math.max(old.end,end);continue}
   if(list.length===96)grid.delete(list.shift().i);
   const r={i,end};list.push(r);grid.set(i,r);
  }
 }
 function grip(s,u){
  if(!s.ruts?.length||u.type==='gunship'||u.type==='hover')return 1;
  const end=fields.get(s)?.get(key(u.x,u.y))?.end;
  if(!(end>s.time))return 1;
  return 1-(AshDynamics.mass(u.type)>.2?.25:.09)*Math.min(1,(end-s.time)/5);
 }
 const supply=(s,t)=>s.supplyUntil?.[t]>s.time?.74:1;
 function loss(s,e){
  const t=e.team;
  if((t!==0&&t!==1)||e.convoy||!['refinery','harvester'].includes(e.type))return;
  if(e.type==='refinery'){
   if(s.buildings.some(b=>b.team===t&&b.type==='refinery'&&b.hp>0))return;
  }else{
   if(!s.buildings.some(b=>b.team===t&&b.type==='refinery'&&b.hp>0))return;
   const live=s.units.filter(u=>u.type==='harvester'&&u.team===t&&u.hp>0&&!u.convoy).length;
   const hist=(s.haulerLoss??=[[],[]]);
   hist[t]=hist[t].filter(time=>s.time-time<25);hist[t].push(s.time);
   if(live>hist[t].length)return;
  }
  (s.supplyUntil??=[0,0])[t]=s.time+25;
  ScorchPacks.emit('supply',{time:s.time,team:t,until:s.supplyUntil[t],cause:e.type});
  return t===0?L('Зрив постачання · випуск бойових машин −26% на 25 с','Supply disruption · combat vehicle production −26% for 25s','Срыв поставок · выпуск боевых машин −26% на 25 с'):L('Удар по постачанню ворога','Enemy supply disrupted','Снабжение противника нарушено');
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
 return {restore,grip,impact,loss,supply,halt,coast};
})();

