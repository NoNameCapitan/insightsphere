/* SCORCHLINE / Bastion. How the enemy holds ground in a skirmish.
   Pickets stand on relays and heights, spotters serve a battery behind the base, and a column on its way to the base
   is met before it arrives: part of the reserve blocks the road, part goes round it, a raid visits the home it has left. */
window.Bastion=(()=>{
 'use strict';
 const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),L=Echo.L;
 const CAP={easy:3,normal:7,hard:10},PAY={easy:.4,normal:.72,hard:.95},ALERT={easy:5200,normal:3000,hard:2300};
 const ANSWER={armor:['rocket','tank','rocket','hover'],infantry:['scout','rifle','tank','artillery'],light:['tank','rifle','rocket'],air:['rocket','rocket','rifle']};
 const EYES=[[61,16],[59,45],[72,62]];
 const alive=e=>!!e&&e.hp>0,num=(v,d,a,b)=>Number.isFinite(v)?clamp(v,a,b):d;
 const seat=s=>s.buildings.find(b=>b.team===1&&b.type==='hq'&&b.hp>0)||s.buildings.find(b=>b.team===1&&b.hp>0);
 const camp=s=>s.buildings.find(b=>b.team===0&&b.type==='hq'&&b.hp>0)||s.buildings.find(b=>b.team===0&&b.hp>0);
 function restore(s){
  if(s.mission){delete s.bastion;return null}
  const f=s.bastion,t=s.time||0;
  return s.bastion={v:1,picket:num(f?.picket,Math.max(25,t+10),0,t+90),muster:num(f?.muster,0,0,t+90),eye:num(f?.eye,0,0,t+200),raid:num(f?.raid,0,0,t+200),called:num(f?.called,0,0,t+80),lost:Array.isArray(f?.lost)?f.lost.filter(q=>Number.isFinite(q?.x+q?.y+q?.until)&&q.until<t+200).slice(-8).map(q=>({x:q.x,y:q.y,until:q.until})):[]};
 }
 const box=s=>s.bastion?.v===1?s.bastion:restore(s);
 // Relays first, then heights and passes on the enemy's half of the field.
 function stations(s){
  const h=seat(s),c=camp(s),list=[];if(!h)return list;
  const near=p=>!c||D(p,h)<D(p,c)+8;
  for(const n of s.nodes||[])if(near(n))list.push({x:n.x,y:n.y,v:n.owner===0?D(n,h)*.02+1:D(n,h)*.02});
  for(const p of Lands.names(s))if(p.kind!=='site'&&near(p)&&D(p,h)<46&&D(p,h)>12)list.push({x:p.x,y:p.y,v:1.4+D(p,h)*.02});
  return list.sort((a,b)=>a.v-b.v);
 }
 const kinds=s=>{const m={armor:0,infantry:0,light:0,air:0};for(const u of s.units)if(u.team===0&&u.hp>0&&U_COST(u)>0)m[AshFieldCommand.targetClass(u)]=(m[AshFieldCommand.targetClass(u)]||0)+1;return m};
 let U_COST=()=>0;
 function hire(s,api,list,i){
  for(let k=0;k<list.length;k++){const t=list[(i+k)%list.length],cost=api.cost(t)*.85;if(s.enemyReserve<cost)continue;const u=api.recruit(t);if(u){s.enemyReserve-=cost;return u}}
  return null;
 }
 const go=(s,u,points)=>{u.hold=false;u.path=[];u.pathGoal=null;u.repath=0;u.target=null;u.navRequest=null;const q=points.map(p=>({kind:'attackmove',x:p.x,y:p.y}));u.order=q[0];u.waypoints=q.slice(1)};
 function pickets(s,b,api){
  if(s.time<b.picket)return;b.picket=s.time+(s.difficulty==='hard'?14:s.difficulty==='easy'?34:20);
  b.lost=b.lost.filter(q=>q.until>s.time);
  const men=s.units.filter(u=>u.team===1&&u.hp>0&&u.stand);if(men.length>=CAP[s.difficulty]||s.enemyReserve<900)return;
  for(const p of stations(s)){
   if(b.lost.some(q=>D(q,p)<6))continue;const here=men.filter(u=>D(u.post||u,p)<4).length;if(here>=2)continue;
   const u=hire(s,api,here?['rifle','rocket']:['rocket','rifle'],0);if(!u)return;
   const q=api.free(p.x+(here?1.2:-1),p.y+(here?.8:-.6),u)||p;u.stand=true;u.opGarrison=true;u.post={x:q.x,y:q.y};go(s,u,[q]);u.tactic='picket';return;
  }
 }
 // A point that has just been lost is not fed one man at a time.
 function loss(s,e){if(s.mission||e.team!==1||!e.stand||!e.post)return;const b=box(s);b.lost.push({x:e.post.x,y:e.post.y,until:s.time+110});b.lost=b.lost.slice(-8)}
 // The largest group of the player's troops that has left home and is closer to the enemy's base than to its own.
 function column(s,h,c,api){
  const out=s.units.filter(u=>u.team===0&&u.hp>0&&!u.convoy&&api.armed(u.type)&&!api.flying(u.type)&&(!c||D(u,c)>26)&&D(u,h)<46);
  let best=null;for(const u of out){let v=0,x=0,y=0,n=0;for(const w of out)if(D(u,w)<10){v+=api.cost(w.type)*w.hp/w.maxHp;x+=w.x;y+=w.y;n++}if(!best||v>best.v)best={v,n,x:x/n,y:y/n}}
  // The rest of the march is counted as well: the head of a column is not the whole of it.
  if(best){let all=0;for(const u of s.units)if(u.team===0&&u.hp>0&&!u.convoy&&api.armed(u.type)&&(!c||D(u,c)>20))all+=api.cost(u.type)*u.hp/u.maxHp;best.v=Math.max(best.v,all*.85)}
  return best;
 }
 function muster(s,b,api){
  if(s.time<b.muster||s.time<70)return;const h=seat(s),c=camp(s);if(!h)return;
  const q=column(s,h,c,api);if(!q||q.v<ALERT[s.difficulty])return;
  // Somebody has to see it: a radar, a picket or a building in reach.
  if(!Adversary.sees(s)&&!s.units.some(u=>u.team===1&&u.hp>0&&D(u,q)<13)&&!s.buildings.some(e=>e.team===1&&e.hp>0&&D(e,q)<15))return;
  b.muster=s.time+(s.difficulty==='hard'?15:s.difficulty==='easy'?45:20);
  const own=s.units.filter(u=>u.team===1&&u.hp>0&&api.armed(u.type)&&!u.convoy&&!u.eye&&!u.stand&&!(u.tactic==='race'&&u.order)&&D(u,h)<30),have=own.reduce((n,u)=>n+api.cost(u.type)*u.hp/u.maxHp,0);
  const m=kinds(s),order=Object.keys(m).sort((x,y)=>m[y]-m[x]),want=[...ANSWER[order[0]]||ANSWER.armor,...m[order[1]]>2?ANSWER[order[1]]||[]:[]];
  let gap=q.v*PAY[s.difficulty]-have;const fresh=[];
  for(let i=0;i<14&&gap>0;i++){const u=hire(s,api,want,i);if(!u)break;gap-=api.cost(u.type);fresh.push(u)}
  const dx=q.x-h.x,dy=q.y-h.y,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d,side=b.side=-(b.side||(Math.round(s.time)%2?1:-1)),m1=s.mapSize-6;
  const stop=api.free(clamp(h.x+ux*Math.min(11,d*.5),5,m1),clamp(h.y+uy*Math.min(11,d*.5),5,m1))||h;
  const wing=api.free(clamp(h.x+ux*d*.62-uy*side*13,5,m1),clamp(h.y+uy*d*.62+ux*side*13,5,m1)),tail=api.free(clamp(q.x+ux*4,5,m1),clamp(q.y+uy*4,5,m1))||q;
  const all=[...own.filter(u=>!(u.busyUntil>s.time&&u.target)),...fresh],round=s.difficulty!=='easy'&&all.length>=6&&wing&&api.reach(wing,tail);
  all.forEach((u,i)=>{
   const flank=round&&Roster.of(u.type)!=='artillery'&&i%3===0,p=api.free(stop.x+((i%5)-2)*1.5*-uy+ux*(i>>2)*-1.2,stop.y+((i%5)-2)*1.5*ux+uy*(i>>2)*-1.2,u)||stop;
   if(flank)go(s,u,[wing,tail]);else{go(s,u,[p]);u.post={x:p.x,y:p.y}}
   u.tactic=flank?'flank':'reinforce';u.busyUntil=s.time+(flank?16:9);
  });
  s.nextWave=Math.max(s.nextWave,s.time+18);
  if(all.length>3&&s.time>(b.called||0)){b.called=s.time+70;Front.note(s,'muster');api.log(L('Ворог піднімає резерв назустріч нашій колоні','The enemy raises its reserve against our column','Враг поднимает резерв навстречу нашей колонне'),'warning');Herald.report('reserve')}
  // Everybody has gone to the attack? Then somebody visits the base.
  const army=s.units.filter(u=>u.team===0&&u.hp>0&&api.armed(u.type)),stay=c?army.filter(u=>D(u,c)<18).length:0;
  if(c&&s.difficulty!=='easy'&&s.time>=b.raid&&stay*5<army.length){
   b.raid=s.time+(s.difficulty==='hard'?85:120);const party=[];for(let i=0;i<(s.difficulty==='hard'?5:3);i++){const u=hire(s,api,['scout','rocket','scout'],i);if(u)party.push(u)}
   if(party.length>1){
    const aim=s.buildings.filter(e=>e.team===0&&e.hp>0&&['refinery','power','radar'].includes(e.type)).sort((x,y)=>guns(s,x)-guns(s,y)||x.id-y.id)[0]||c,cx=c.x-h.x,cy=c.y-h.y,l=Math.hypot(cx,cy)||1,k=-Math.sign(dx*cy-dy*cx)||1;
    const by=api.free(clamp(h.x+cx*.5-cy/l*k*22,5,m1),clamp(h.y+cy*.5+cx/l*k*22,5,m1));
    for(const u of party){go(s,u,by&&api.reach(by,aim)?[by,aim]:[aim]);u.tactic='raid';u.skirmisher=true;u.busyUntil=0}
    Front.note(s,'raid');Front.say(s,'raid',api);
   }
  }
 }
 const guns=(s,p)=>s.buildings.filter(b=>b.team===0&&b.hp>0&&(b.type==='turret'||b.type==='coil')&&D(b,p)<9).length;
 // A battery without a spotter gets a new one, on another hill.
 function eyes(s,b,api){
  const g=s.guns?.bat?.[0];if(!g||!g.blind||s.enemyReserve<600||!g.tubes.some(id=>alive(api.entity(id)))){b.eye=0;return}
  if(!b.eye){b.eye=s.time+(s.difficulty==='hard'?70:105);return}if(s.time<b.eye)return;
  const spots=EYES.filter(p=>!s.units.some(u=>u.team===0&&u.hp>0&&D(u,{x:p[0],y:p[1]})<12)),p=spots[Math.floor(s.time/10)%(spots.length||1)];if(!p){b.eye=s.time+20;return}
  const u=hire(s,api,['rifle'],0);if(!u){b.eye=s.time+20;return}const q=api.free(p[0],p[1],u)||{x:p[0],y:p[1]};
  u.eye=true;u.opGarrison=true;u.post={x:q.x,y:q.y};go(s,u,[q]);u.order.kind='move';g.eyes=[u.id];g.blind=false;g.next=s.time+18;b.eye=0;
 }
 let clock=0;
 function tick(s,dt,api){
  if(s.mission||s.over)return;clock-=dt;if(clock>0)return;clock=1;U_COST=u=>api.armed(u.type)?api.cost(u.type):0;
  const b=box(s);if((s.foe?.stall||0)>s.time)return;pickets(s,b,api);muster(s,b,api);eyes(s,b,api);
 }
 return {tick,restore,loss,stations,EYES};
})();
