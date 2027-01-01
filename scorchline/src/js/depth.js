/* SCORCHLINE / Depth. Why ten hulls in one heap lose to six in the right places: lanes of fire, crossfire,
   high ground, named crews and supply. Passive rules on the fixed step, the same for both sides. */
window.Depth=(()=>{
 'use strict';
 const L=Echo.L,FLAT=new Set([...Roster.list(['tank','mech','scout','hover','rifle'],'cinder'),'longshot']),HULL=Roster.set(['tank','mech','scout','hover','artillery','harvester','mcv']),FOOT=Roster.set(['rifle','rocket','engineer']),HIGH_ANGLE=new Set(['artillery','squall','cinder']);
 const LANE={hull:.5,foot:.75,wide:.44,step:2.6},CROSS={angle:1.35,time:3,bonus:1.25},HIGH={damage:.2,shelter:.14};
 const MOOD={time:12,reload:1.15,reach:8},STEADY={reach:4.6,reload:.92},FIX={reach:3.2,own:.012,near:.005};
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),sat=v=>v<0?0:v>1?1:v;
 ScorchPacks.add({id:'depth',api:1,revision:1});

 // ---- Lanes of fire --------------------------------------------------------
 // A flat shot does not pass through our own hull. From a crest, or over it with a rocket or a mortar, it does.
 function blocked(s,u,t){
  if(!FLAT.has(u.type)||t.type==='gunship'||u.kind!=='unit')return null;
  const dx=t.x-u.x,dy=t.y-u.y,d=Math.hypot(dx,dy);if(d<1.5)return null;const nx=dx/d,ny=dy/d,z=Ridge.height(u.x,u.y);let best=null,at=1e9;
  for(const v of s.units){
   if(v.team!==u.team||v===u||v.hp<=0||!HULL.has(v.type))continue;const x=v.x-u.x,y=v.y-u.y;if(Math.abs(x)>d||Math.abs(y)>d)continue;
   const along=x*nx+y*ny;if(along<.62||along>d-.8||along>at)continue;const off=x*ny-y*nx;
   if(Math.abs(off)<LANE.wide&&z-Ridge.height(v.x,v.y)<8){best=off;at=along}
  }
  return best;
 }
 function shot(s,u,t,open){
  let k=u.kind==='unit'&&u.team===0&&trait(u)==='gun'?1.08:1;const off=blocked(s,u,t);
  if(off==null){if(u.laneAt)u.laneAt=0;return k}
  u.laneAt=s.time;
  // The crew looks for a gap by itself unless it was told to stand.
  if(!u.hold&&!u.braced&&!Drill.rooted(u)&&!u.moving&&s.time-(u.laneStep??-9)>LANE.step){
   u.laneStep=s.time;const d=Math.hypot(t.x-u.x,t.y-u.y)||1,side=off>0?-1:1,x=(t.y-u.y)/d*side,y=-(t.x-u.x)/d*side;
   for(const k of [1,-1])if(open(Math.round(u.x+x*k*.9),Math.round(u.y+y*k*.9))){u.shoveX=(u.shoveX||0)+x*k*2.1;u.shoveY=(u.shoveY||0)+y*k*2.1;break}
  }
  return k*(FOOT.has(u.type)?LANE.foot:LANE.hull);
 }
 const jammed=(s,u)=>!!u.laneAt&&s.time-u.laneAt<2.2;

 // ---- Crossfire and high ground --------------------------------------------
 // A gun in a concrete casemate shrugs off shots from below. High-angle shells and troops on the same height do full damage.
 function casemate(s,e,from){
  if(!e.casemate||HIGH_ANGLE.has(from.type)||from.kind!=='unit'&&from.kind!=='building'||Ridge.height(from.x,from.y)>=Ridge.height(e.x,e.y)-6)return 1;
  if(s.time-(e.tagAt??-9)>1.6){e.tagAt=s.time;s.effects.push({kind:'armorhit',x:e.x,y:e.y,angle:Math.atan2(e.y-from.y,e.x-from.x),army:e.army,life:.6,max:.6,tag:'case',blocked:true})}
  return .4;
 }
 function hurt(s,e,from){
  if(!from||!Number.isFinite(from.x+from.y)||from.team===e.team||!from.type)return 1;let k=casemate(s,e,from);
  const up=e.kind==='unit'&&e.type!=='gunship'?Motion.advantage(e,from):0;if(up>0&&!e.moving)k*=1-HIGH.shelter*up;
  if(HIGH_ANGLE.has(from.type)||from.type==='fire'||from.type==='radiation'||e.kind!=='unit')return k;
  const a=Math.atan2(from.y-e.y,from.x-e.x),fresh=s.time-(e.dirAt??-99)<CROSS.time;
  if(fresh&&Math.abs(wrap(a-e.dir))>CROSS.angle){e.crossAt=s.time;if(s.time-(e.dirAt||0)>.6){e.dir=a;e.dirAt=s.time}}
  else if(!fresh||Math.abs(wrap(a-e.dir))<.5){e.dir=a;e.dirAt=s.time}
  return crossed(s,e)?k*CROSS.bonus:k;
 }
 const crossed=(s,e)=>e.crossAt!=null&&s.time-e.crossAt<CROSS.time;
 // Four plain levels the player can count: low ground, slope, height, summit.
 const tier=z=>z<16?0:z<40?1:z<60?2:3;

 // ---- Named crews ----------------------------------------------------------
 const TRAITS=['gun','fix','steady'];
 const trait=u=>u?.crew!=null&&u.team===0&&u.rank>0?TRAITS[u.crew%3]:null;
 const TRAIT={gun:['навідник: точність і +8% шкоди','gunner: accuracy and +8% damage','наводчик: точность и +8% урона'],fix:['механік: лагодить себе й сусідів у затишші','mechanic: repairs itself and neighbours in a lull','механик: чинит себя и соседей в затишье'],steady:['витримка: сусіди заряджають швидше','steady: neighbours reload faster','выдержка: соседи заряжают быстрее']};
 const word=u=>{const t=trait(u);return t?L(...TRAIT[t]):''};
 function crews(s,step){
  for(const u of s.units)if(u.calmAt)u.calmAt=0;
  for(const u of s.units){
   const t=trait(u);if(!t||t==='gun'||u.hp<=0)continue;
   if(t==='steady'){for(const v of s.units)if(v!==u&&v.team===0&&v.hp>0&&Math.abs(v.x-u.x)<STEADY.reach&&Math.abs(v.y-u.y)<STEADY.reach)v.calmAt=s.time;continue}
   if(s.time-(u.heatAt??-99)<5)continue;
   if(u.hp<u.maxHp)u.hp=Math.min(u.maxHp,u.hp+u.maxHp*FIX.own*step);
   for(const v of s.units)if(v!==u&&v.team===0&&v.hp>0&&v.hp<v.maxHp*.8&&s.time-(v.heatAt??-99)>5&&Math.hypot(v.x-u.x,v.y-u.y)<FIX.reach)v.hp=Math.min(v.maxHp*.8,v.hp+v.maxHp*FIX.near*step);
  }
 }
 // Losing people everyone knew costs more than one hull.
 function fallen(s,e){
  if(e.kind!=='unit'||!(e.crew!=null&&e.team===0||e.rank>=2))return 0;let n=0;
  for(const u of s.units)if(u!==e&&u.team===e.team&&u.hp>0&&!u.convoy&&Math.hypot(u.x-e.x,u.y-e.y)<MOOD.reach){u.shakenUntil=s.time+MOOD.time;n++}
  return n;
 }
 const shaken=(s,u)=>u.shakenUntil>s.time;
 const aim=u=>trait(u)==='gun'?.6:1,nerve=u=>u.calmAt?.55:1;

 // ---- Supply ---------------------------------------------------------------
 // Shells and spare parts come from the refinery. Whoever loses harvesters or power feels it at the front a minute later.
 const fresh=()=>({v:[1,1],base:[false,false],at:0,said:0});
 const own=s=>s.depth??=fresh();
 const counted=(s,team)=>!!own(s).base[team];
 const supply=(s,team)=>s?.depth?.base?.[team]?s.depth.v[team]:1;
 function flow(s,power){
  const d=own(s);
  for(const team of [0,1]){
   const plant=s.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='refinery');if(plant)d.base[team]=true;if(!d.base[team])continue;
   const carts=s.units.some(u=>u.team===team&&u.hp>0&&u.type==='harvester'&&!u.convoy),dark=power(team).ratio<.999;
   const rate=(plant?0:-.016)+(carts?0:-.011)+(dark?-.007:0);d.v[team]=sat(d.v[team]+(rate||.014));
  }
  const low=d.v[0],level=low<.35?2:low<.7?1:0;
  if(level>d.said){d.said=level;return level}if(low>.92)d.said=0;
  return 0;
 }
 const reload=(s,u)=>(shaken(s,u)?MOOD.reload:1)*(u.calmAt?STEADY.reload:1)*(1+.24*(1-supply(s,u.team)));
 const work=(s,team=0)=>.62+.38*supply(s,team);
 // A second and a third plant of a kind each speed the line up: money turns into force, and a lost plant is felt.
 const lines=(s,type)=>{let n=0;for(const b of s.buildings)if(b.team===0&&b.hp>0&&b.type===type)n++;return 1+.3*Math.min(2,Math.max(0,n-1))};

 // ---- Fixed step -----------------------------------------------------------
 function tick(s,dt,api){
  const d=own(s);d.at+=dt;if(d.at<1)return;const step=d.at;d.at=0;crews(s,step);
  const level=flow(s,api.power);if(level)api.supply(level,Math.round(100*d.v[0]));
  // One lesson per battle, said when it can still help.
  if(!d.lesson){let n=0;for(const u of s.units)if(u.team===0&&u.hp>0&&jammed(s,u))n++;if(n>=4){d.lesson=true;api.lesson()}}
 }
 const LABEL={cross:['перехресний вогонь','crossfire','перекрёстный огонь']};
 // One plain line in the unit panel, most urgent first.
 function badge(s,u){
  if(u.kind!=='unit')return '';const out=[];
  if(shaken(s,u))out.push(L('Втратили своїх: вогонь повільніший','Lost a crew: slower fire','Потеряли своих: огонь медленнее'));
  if(crossed(s,u))out.push(L('Перехресний вогонь +25%','Crossfire +25%','Перекрёстный огонь +25%'));
  if(jammed(s,u))out.push(L('Сектор закрито своїми: слабший постріл','Lane blocked by friends: weaker shot','Сектор закрыт своими: слабее выстрел'));
  if(u.calmAt&&u.team===0)out.push(L('Поруч витримка','Steady crew near','Рядом выдержка'));
  return out.length?out.join(' · ')+' · ':'';
 }
 const NUMBERS=['laneAt','laneStep','dir','dirAt','crossAt','calmAt','shakenUntil'];
 function restore(s){
  const d=s.depth,ok=d&&Array.isArray(d.v)&&d.v.length===2&&d.v.every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&Array.isArray(d.base)&&d.base.length===2;
  s.depth=ok?{v:d.v.slice(),base:d.base.map(Boolean),at:Number.isFinite(d.at)?sat(d.at):0,said:[0,1,2].includes(d.said)?d.said:0,lesson:!!d.lesson}:fresh();
  for(const u of s.units||[]){for(const k of NUMBERS)if(k in u&&!Number.isFinite(u[k]))delete u[k];if(u.shakenUntil>s.time+MOOD.time+.1)delete u.shakenUntil}
 }
 return {shot,blocked,jammed,hurt,crossed,tier,trait,word,fallen,shaken,aim,nerve,supply,counted,reload,work,lines,tick,badge,restore,HIGH,LANE,CROSS,LABEL}
})();
