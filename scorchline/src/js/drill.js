/* SCORCHLINE / Drill. One key, one change of state. Infantry of each army has its own way to fight from where it is:
   Dawn digs in, Legion storms, Spectre fixes its aim. Six machines of the armies answer the same key with one plain act.
   Everything runs on simulation time; what stands on the ground (trenches, beacons, repair points) is saved with the battle. */
window.Drill=(()=>{
 'use strict';
 const L=Echo.L,num=Number.isFinite,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const KIND={dawn:'dig',legion:'storm',spectre:'lock'},ELITE=new Set(['warden','torch','marker']),HIGH_ANGLE=new Set(['artillery','squall','cinder']);
 // Seconds to take up a state and to leave it.
 const TIME={dig:[1.2,.8],storm:[.4,.3],lock:[.9,.35],post:[.9,.7]},REUSE=.4;
 const DIG={hp:130,elite:175,front:1.2,side:1.95,k:[.45,.72,1],splash:.82,above:.9,range:1.25,tube:1.08,reload:.75,hit:.76,stay:75,ruin:32,near:.72,screen:26};
 const STORM={haste:1.45,sprint:3.5,from:7.6,rest:14,range:.92,reload:.82,close:3,far:.55,hurt:1.08,flame:1.3,throwFrom:1.3,throwTo:3.5,grenade:7.5,elite:5,step:.55};
 const LOCK={shake:.5,range:1.22,rifle:5.5,tube:1.5,aim:[2.8,3.1],mark:8,bonus:1.18,hide:3.9,shown:2.6,beacon:[52,27],apart:4.5,life:[16,24],reach:1.95,shock:3.5};
 const LONG={aim:6.2,halt:1.7,k:1.7,range:1.14,post:4.6};
 const MEND={pulse:{r:3.8,share:.1,flat:34,foot:38,wait:30},point:{r:2.7,rate:15,life:22,wait:42,hands:5},weld:{reach:1.4,look:7.5,fast:60,slow:14,burst:2.6,rest:20,cost:.14},aid:2.7};
 const VOLLEY={cinder:{n:2,gap:.2,wait:16},squall:{n:4,gap:.17,pause:.75,wait:25}},RING={r:4.3,time:3.2,charge:22,dark:.3},FUEL={r:1.02,big:1.28,life:6.5,long:8.5,power:11.5};
 const CAP={trenches:150,beacons:24,points:12};
 const SKILL=new Set(['bastion','sapphire','cinder','squall','longshot','surge']);
 const own=s=>{s.trenches??=[];s.beacons??=[];s.points??=[];return s};
 const soldier=u=>Arms.foot(u.type)&&u.type!=='engineer';
 const modeOf=u=>u.type==='longshot'?'post':u.kind==='unit'&&soldier(u)?KIND[u.army]||'dig':null;
 const can=u=>!!modeOf(u)||SKILL.has(u.type);
 const rooted=u=>!!u.mode&&u.mode!=='storm',set=(u,m)=>u.mode===m&&u.phase==='on',dug=u=>set(u,'dig');
 const trenchOf=(s,u)=>u.trench!=null&&s.trenches?.find(t=>t.id===u.trench)||null;
 const vacant=(s,u,r=DIG.near)=>{let best=null,at=r;for(const t of s.trenches||[])if(t.by==null&&!t.ruin){const d=D(t,u);if(d<at){at=d;best=t}}return best};

 // The way a hull faces on the map: the reverse of AshDynamics.heading.
 const ahead=a=>{const x=Math.cos(a),y=Math.sin(a)*1.2,l=Math.hypot(x,y)*Math.SQRT2||1;return {x:(x+y)/l,y:(y-x)/l}};

 // ---- Taking up and leaving a state ----------------------------------------
 function begin(s,u,api,auto=false){
  const m=modeOf(u);if(!m||u.mode||u.hp<=0||u.stunned>0||u.evacuated||u.convoy)return null;own(s);
  u.mode=m;u.phase='in';u.phaseAt=s.time;let wait=TIME[m][0];u.after=null;
  if(m==='dig'){const old=vacant(s,u);if(old){old.by=u.id;u.trench=old.id;wait=REUSE}}
  u.phaseEnd=s.time+wait;
  if(m!=='storm'){if(auto&&u.order&&['attackmove','patrol'].includes(u.order.kind))u.after={...u.order};AshDynamics.stop(u);if(u.order?.kind!=='attack'&&u.order?.kind!=='forcefire')u.order=null;u.path=[];u.pathGoal=null;u.navRequest=null;u.guard=null;const f=facing(s,u,api);u.face=Math.atan2(f.y,f.x);if(!auto)u.waypoints=[]}
  api.cue(m==='dig'?'dig':m==='storm'?'storm':'lockin',u,.8);return m;
 }
 // A trench looks at the enemy: the target first, then whoever fired last, then the nearest contact, then straight ahead.
 function facing(s,u,api){
  let t=api.entity(u.target)||s.time-(u.heatAt??-99)<8&&api.entity(u.lastFrom)||null;
  if(!t){let at=14;for(const e of s.units)if(e.team!==u.team&&e.hp>0&&(u.team!==0||api.visible(e))){const d=D(e,u);if(d<at){at=d;t=e}}}
  return t?{x:t.x-u.x,y:t.y-u.y}:ahead(u.angle||0);
 }
 function leave(s,u,api){
  if(!u.mode||u.phase==='out')return;u.phase='out';u.phaseAt=s.time;u.phaseEnd=s.time+TIME[u.mode][1];
  if(u.mode==='storm'){u.haste=1;u.sprintEnd=0}
  if(u.mode==='dig'&&u.type==='warden'&&s.time-(u.smokedAt??-99)>DIG.screen&&(s.time-(u.heatAt??-99)<7||api.entity(u.target))){
   u.smokedAt=s.time;const a=u.face||0;Blaze.screen(s,u.x+Math.cos(a)*1.3,u.y+Math.sin(a)*1.3,{r:1.55,life:11,team:u.team});api.cue('smokescreen',u,.8);api.say('smoke',u);
  }
 }
 function clear(s,u){const t=trenchOf(s,u);if(t&&t.by===u.id){t.by=null;t.end=s.time+DIG.stay}u.trench=null;u.mode=null;u.phase=null;u.haste=1;u.sprintEnd=0;if(u.after&&!u.order&&u.hp>0){u.order=u.after;u.path=[];u.repath=0}u.after=null}
 function enter(s,u,api){
  u.phase='on';u.phaseAt=s.time;
  if(u.mode==='dig'){
   let t=trenchOf(s,u);const full=u.type==='warden'?DIG.elite:DIG.hp;
   if(!t){if(s.trenches.length>=CAP.trenches){const i=s.trenches.findIndex(q=>q.by==null);if(i>=0)s.trenches.splice(i,1)}t={id:s.trenchNo=(s.trenchNo||0)+1,x:u.x,y:u.y,face:u.face,hp:full,max:full,team:u.team,army:u.army,by:u.id,at:s.time,end:null};s.trenches.push(t);u.trench=t.id}
   else{t.by=u.id;t.end=null;t.hp=Math.min(Math.max(t.hp,t.max*.5),t.max);t.team=u.team;u.x=t.x;u.y=t.y;t.face=u.face}
   s.effects.push({kind:'dust',x:u.x,y:u.y,life:.9,max:.9,amount:.7,seed:u.id});api.cue('mgset',u,.9);
  }else if(u.mode==='storm'&&u.driveSpeed>.3&&u.target)sprint(s,u,api);
  else{u.aimAt=Math.max(u.aimAt||0,s.time+.05);u.cooldown=Math.min(u.cooldown,.15);if(u.mode==='lock')plant(s,u,api);api.cue('locked',u,.7);api.say('locked',u)}
 }
 function sprint(s,u,api){u.sprintEnd=s.time+STORM.sprint;u.sprintAt=s.time;u.haste=STORM.haste;u.trailX=u.x;u.trailY=u.y;if(u.pinned){u.pinned=false;u.press=.2}}
 function plant(s,u,api){
  const k=u.type==='marker'?1:0;if(s.time<(u.beaconAt||0)||s.beacons.length>=CAP.beacons)return;
  const a=u.face||0,x=u.x+Math.cos(a)*.95,y=u.y+Math.sin(a)*.95;if(!api.open(Math.round(x),Math.round(y))||s.beacons.some(b=>b.team===u.team&&D(b,{x,y})<LOCK.apart))return;
  u.beaconAt=s.time+LOCK.beacon[k];u.plantAt=s.time;s.beacons.push({x,y,team:u.team,army:u.army,at:s.time,end:s.time+LOCK.life[k]});api.cue('beacon',u,.8);
 }
 // The trench gives way: bags slide, the squad is buried to the waist for a moment.
 function collapse(s,t,api){
  if(t.ruin)return;t.ruin=true;t.hp=0;t.end=s.time+DIG.ruin;const u=t.by!=null?api.entity(t.by):null;t.by=null;s.effects.push({kind:'dust',x:t.x,y:t.y,life:.9,max:.9,amount:.8,seed:t.id});
  if(u?.mode==='dig'){u.trench=null;u.mode=null;u.phase=null;u.after=null;u.press=1.1;u.pressAt=s.time;u.pinned=true;api.cue('cavein',u,.9);api.say('cavein',u)}
 }

 // ---- One unit on the fixed step -------------------------------------------
 const LEAVES=new Set(['move','attackmove','patrol','capture','captureBuilding','repair','harvest','deploy']);
 // Returns true when the state itself takes the whole step: nobody shoots while digging or getting up.
 function step(s,u,dt,api){
  if(!u.mode)return false;const o=u.order;
  if(u.mode!=='storm'&&u.phase!=='out'&&o&&(LEAVES.has(o.kind)||(o.kind==='attack'||o.kind==='forcefire')&&!api.reach(u,o)))leave(s,u,api);
  if(s.time>=u.phaseEnd){if(u.phase==='in')enter(s,u,api);else if(u.phase==='out'){clear(s,u);return false}}
  if(u.mode==='storm'){if(u.phase==='on')storm(s,u,api);return false}
  if(u.phase!=='on'){AshDynamics.stop(u);return true}
  // Under heavy fire the aim settles at half the pace; it is not lost for good.
  if(u.mode==='lock'&&u.pinned)u.aimAt=Math.max(u.aimAt||0,s.time)+dt*LOCK.shake;
  return false;
 }
 function storm(s,u,api){
  // Asked before the unit takes its step, when `moving` is not known yet: speed tells who runs.
  const live=s.time<(u.sprintEnd||0),runs=u.driveSpeed>.3;u.haste=live?STORM.haste:1;const t=api.entity(u.target);
  if(live&&Math.hypot(u.x-(u.trailX??u.x),u.y-(u.trailY??u.y))>STORM.step){
   const big=u.type==='torch';Blaze.kindle(s,u.trailX,u.trailY,{r:big?.52:.36,life:big?6:2.8,power:big?8:5,team:u.team,army:u.army});u.trailX=u.x;u.trailY=u.y;
  }
  // On the way to a fight the breath is kept for the last stretch: spent at the start of the march it would end short of the trench. A plain move is a dash.
  if(!live&&runs&&(t&&t.hp>0&&t.team!==u.team?D(t,u)<STORM.from:u.order?.kind==='move')&&s.time-(u.sprintAt??-99)>STORM.rest)sprint(s,u,api);
  if(!t||t.hp<=0||t.team===u.team||t.type==='gunship'||u.type==='rocket'||s.time<(u.throwAt||0))return;
  const d=D(t,u)-(t.kind==='building'?api.size(t)*.45:0);if(d<STORM.throwFrom||d>STORM.throwTo||u.team===0&&!api.visible(t))return;
  u.throwAt=s.time+(u.type==='torch'?STORM.elite:STORM.grenade);u.threwAt=s.time;api.throw(u,t,u.type==='torch'?34:26);api.cue('grenade',u,.7);
 }

 // ---- What a state changes in a firefight ----------------------------------
 const tube=u=>u.type==='rocket';
 // While the breath of the rush lasts the men run past their own firing range, up to where a bottle reaches the trench.
 const rush=(s,u,t,d)=>set(u,'storm')&&u.type!=='rocket'&&s.time<(u.sprintEnd||0)&&!u.hold&&t.type!=='gunship'&&d>STORM.throwTo-.5;
 const range=u=>u.phase!=='on'?1:u.mode==='dig'?tube(u)?DIG.tube:DIG.range:u.mode==='storm'?STORM.range:u.mode==='lock'?LOCK.range:u.mode==='post'?LONG.range:1;
 function reload(s,u){
  if(u.phase!=='on')return 1;if(u.mode==='dig')return tube(u)?.9:DIG.reload;if(u.mode==='storm')return STORM.reload;
  return 1;
 }
 // Seconds until the next aimed shot, when the state sets its own rhythm instead of the weapon's.
 const rhythm=u=>set(u,'lock')?LOCK.aim[tube(u)?1:0]:null;
 const aimed=(s,u)=>set(u,'lock')&&s.time>=(u.aimAt||0)||u.type==='longshot'&&!u.moving&&s.time>=Math.max(u.aimAt||0,(u.stillAt??s.time)+LONG.halt);
 const hold=(s,u)=>set(u,'lock')&&s.time<(u.aimAt||0);
 // Called once for every trigger pull: strength of this shot and what it does besides damage.
 function shot(s,u,t){
  const q={k:1,pierce:false,mark:false,press:1,ignite:false};
  if(dug(u)&&!tube(u)){q.k=DIG.hit;q.press=2.1}
  else if(set(u,'storm')){const d=D(u,t);q.k=tube(u)?1.05:d<STORM.close?1.18:Math.max(STORM.far,1.18-(d-STORM.close)*.36);q.ignite=true;q.press=1.3}
  else if(set(u,'lock')&&aimed(s,u)){q.k=tube(u)?LOCK.tube:LOCK.rifle;q.pierce=true;q.mark=u.type==='marker';u.aimAt=s.time+rhythm(u);u.lostAim=s.time}
  else if(u.type==='longshot'&&aimed(s,u)){q.k=LONG.k;q.pierce=true;u.aimAt=s.time+(set(u,'post')?LONG.post:LONG.aim);u.lostAim=s.time}
  return q;
 }
 function volley(u,doubled=u.doubled){const v=VOLLEY[u.type];if(!v)return null;return doubled?{...v,n:v.n*2,half:v.n}:v}
 // Damage of one tube out of the salvo, and how far its rounds stray.
 const share=type=>VOLLEY[type]?1/VOLLEY[type].n:1,spread=type=>type==='squall'?.95:type==='cinder'?.42:0;
 // Damage that reaches the unit behind its state; what the parapet takes wears the parapet down.
 function shield(s,e,from,hit,amount,api){
  let k=1;if(e.markedUntil>s.time&&from?.team===e.markedBy)k*=LOCK.bonus;
  if(e.kind!=='unit'||!Arms.foot(e.type)||!from?.type||!num(from.x+from.y))return k;
  if(set(e,'storm'))return k*STORM.hurt;
  const t=dug(e)?trenchOf(s,e):e.mode?null:vacant(s,e,.5);if(!t||from.type==='radiation'||from.type==='fire')return k;
  const off=Math.abs(wrap(Math.atan2(from.y-e.y,from.x-e.x)-t.face)),held=dug(e);let g;
  if(hit?.splash)g=DIG.splash;else if(HIGH_ANGLE.has(from.type))g=DIG.above;else g=off<DIG.front?DIG.k[0]:off<DIG.side?DIG.k[1]:DIG.k[2];
  if(!held)g=1-(1-g)*.5;const round=hit?.round,heavy=hit?.splash||round&&!round.short;
  if(hit)wear(s,t,amount*(1-g+(hit.splash?.25:0))*(heavy?1.5:.8),api);return k*g;
 }
 function wear(s,t,amount,api){if(t.ruin||!(amount>0))return;t.hp-=amount;t.hitAt=s.time;if(t.hp<=0)collapse(s,t,api)}
 // Burning fuel in a trench: the timber goes first, then nobody can stay.
 function fire(s,fires,dt,api){for(const t of s.trenches||[])if(!t.ruin)for(const f of fires)if(Math.hypot(t.x-f.x,t.y-f.y)<f.r+.15){wear(s,t,f.power*(f.team===t.team?.3:1.6)*Blaze.heat(s,f)*dt,api);if(t.ruin)Lesson.burnt(s,t);break}}
 const flammable=u=>set(u,'storm')?STORM.flame:dug(u)?1.15:1;
 const calm=u=>dug(u)?.4:set(u,'storm')?.35:1;
 // A fixed marksman is hard to make out until the shot gives him away.
 const hidden=(s,u)=>set(u,'lock')&&s.time-(u.attackAt??-99)>LOCK.shown;
 const unseen=(s,e,d)=>d>LOCK.hide&&hidden(s,e);
 function mark(s,e,by,api){if(e.hp<=0||e.team===by.team)return;const fresh=!(e.markedUntil>s.time);e.markedUntil=s.time+LOCK.mark;e.markedBy=by.team;if(fresh){s.effects.push({kind:'marked',x:e.x,y:e.y,life:.8,max:.8});api.cue('marked',e,.7)}}
 // A round of a special kind has landed: fire stays where fuel fell, a heavy blast tears beacons out.
 function landed(s,p,api){
  if(p.weapon==='grenade')Blaze.kindle(s,p.x,p.y,{r:p.big?.95:.72,life:p.big?7:5,power:p.big?12:10,team:p.team,army:p.army});
  else if(p.weapon==='cinder')Blaze.kindle(s,p.x,p.y,{r:p.big?FUEL.big:FUEL.r,life:p.big?FUEL.long:FUEL.life,power:FUEL.power,team:p.team,army:p.army});
  if(p.weapon==='grenade'||p.weapon==='cinder')api.cue('ignite',{x:p.x,y:p.y,team:p.team,army:p.army},p.weapon==='cinder'?.75:.5);
  if(!p.short&&s.beacons?.length)s.beacons=s.beacons.filter(b=>b.team===p.team||Math.hypot(b.x-p.x,b.y-p.y)>.45+p.splash*.5);
  if(!p.short&&s.trenches)for(const t of s.trenches)if(t.by==null&&!t.ruin&&Math.hypot(t.x-p.x,t.y-p.y)<.5+p.splash*.4)wear(s,t,p.damage*.9,api);
 }

 // ---- Machines -------------------------------------------------------------
 const ready=(s,u)=>u.type==='surge'?(u.charge??.5)>=1:s.time>=(u.skillAt||0);
 const wait=(s,u)=>u.type==='surge'?Math.ceil((1-(u.charge??.5))*RING.charge):Math.max(0,Math.ceil((u.skillAt||0)-s.time));
 function act(s,u,api){
  if(u.hp<=0||u.stunned>0)return null;own(s);
  if(u.type==='longshot')return u.mode?(leave(s,u,api),'unpost'):begin(s,u,api)&&'post';
  if(!SKILL.has(u.type)||!ready(s,u))return null;
  if(u.type==='bastion'){
   const q=MEND.pulse;u.skillAt=s.time+q.wait;
   for(const e of s.units)if(e.team===u.team&&e.hp>0&&e.type!=='gunship'&&D(e,u)<q.r)Blaze.mend(s,e,Arms.foot(e.type)?q.foot:q.flat+e.maxHp*q.share,u,true);
   for(const t of s.trenches)if(t.team===u.team&&!t.ruin&&D(t,u)<q.r)t.hp=t.max;
   u.weldAt=s.time+.5;s.effects.push({kind:'mendring',x:u.x,y:u.y,r:q.r,life:.9,max:.9});api.cue('mendpulse',u,1);return 'mendpulse';
  }
  if(u.type==='sapphire'){
   const q=MEND.point;u.skillAt=s.time+q.wait;const f=ahead((u.angle||0)+Math.PI),px=u.x+f.x*1.05,py=u.y+f.y*1.05,ok=api.open(Math.round(px),Math.round(py));
   if(s.points.length>=CAP.points)s.points.shift();s.points.push({x:ok?px:u.x,y:ok?py:u.y,team:u.team,army:u.army,at:s.time,end:s.time+q.life});api.cue('point',u,.9);return 'point';
  }
  if(u.type==='surge'){
   u.charge=0;let n=0;for(const e of [...s.units,...s.buildings])if(e.team!==u.team&&e.hp>0){const d=D(e,u)-(e.kind==='building'?api.size(e)*.45:0);if(d<RING.r){if(Blaze.jolt(s,e,RING.time,u))n++;else Arms.scare(s,e,.5)}}
   s.effects.push({kind:'empring',x:u.x,y:u.y,r:RING.r,life:.85,max:.85});api.cue('emp',u,1);return n?'emp':'empempty';
  }
  u.doubled=true;u.skillAt=s.time+VOLLEY[u.type].wait;u.cooldown=Math.min(u.cooldown,.12);api.cue('charge',u,.7);return 'double';
 }
 // The welder finds work by itself: the worst hurt friend in reach, or the one it was sent to.
 function welder(s,u,dt,api){
  const q=MEND.weld,o=u.order;
  if(o&&o.kind!=='repair'){if(api.move(u,o,dt)){u.order=null;u.path=[]}return}
  let t=o?api.entity(o.target):api.entity(u.patient);const fit=e=>e&&e.hp>0&&e.team===u.team&&e!==u&&e.hp<e.maxHp-.5&&e.type!=='gunship'&&!e.evacuated;
  if(o&&(!t||t.hp<=0||t.team!==u.team)){u.order=null;t=null}if(o&&t&&!fit(t)){if(D(u,t)>2.2)api.move(u,t,dt);else if(u.type==='sapphire')u.order=null;return}
  if(!o&&(!fit(t)||D(u,t)>q.look+1))t=null;
  if(!o&&!t&&s.time>=(u.lookAt||0)){
   u.lookAt=s.time+.5;let best=1e9;const reach=u.hold?q.reach+.4:q.look;
   for(const e of s.units){if(!fit(e)||e.hp>e.maxHp*.96||Math.abs(e.x-u.x)>reach||Math.abs(e.y-u.y)>reach)continue;const d=D(e,u),k=e.hp/e.maxHp*6+d*.5+(Arms.foot(e.type)?4:0);if(d<reach&&k<best){best=k;t=e}}
   u.patient=t?.id??null;
  }
  if(!t){if(u.guard&&D(u,u.guard)>.6)api.move(u,u.guard,dt);return}
  const gap=D(u,t)-(t.kind==='building'?api.size(t)*.5:0);AshDynamics.aim(u,t,dt);
  if(gap>q.reach){if(!u.hold||o)api.move(u,t,dt);return}
  u.path=[];if(u.team===0&&api.credits()<=0)return;
  if(s.time-(t.patchAt??-99)>q.rest){t.patchAt=s.time;if(!Arms.foot(t.type)&&t.hp<t.maxHp*.75)api.cue('weldstart',u,.8)}
  const fast=s.time-t.patchAt<q.burst,done=Blaze.mend(s,t,(Arms.foot(t.type)?12:fast?q.fast:q.slow)*dt,u,fast);if(u.team===0)api.pay(done*q.cost);
 }
 // Things on the ground and slow processes, four times a second.
 function tick(s,dt,api){
  own(s);s.drillT=(s.drillT||0)+dt;if(s.drillT<.25)return;const step=s.drillT;s.drillT=0;
  for(const u of s.units){
   if(u.hp<=0)continue;if(u.type==='surge')u.charge=clamp((u.charge??.5)+step/RING.charge*(u.stunned>0?0:api.power(u.team)?1:RING.dark));
   if(u.type==='longshot'&&u.moving)u.aimAt=Math.max(u.aimAt||0,s.time+LONG.halt);
   if(u.mode==='lock'||u.masked)u.masked=hidden(s,u)&&!s.units.some(e=>e.team!==u.team&&e.hp>0&&D(e,u)<LOCK.hide);
   if(AUTO.has(u.team))think(s,u,api);
  }
  for(const t of s.trenches){
   const u=t.by!=null?api.entity(t.by):null;if(t.by!=null&&(!u||u.hp<=0||u.trench!==t.id)){t.by=null;t.end=s.time+DIG.stay}
   if(u){
    let aid=null;for(const e of s.units)if(e.team===t.team&&e.hp>0&&(e.type==='engineer'||e.type==='sapphire'||e.type==='bastion')&&D(e,t)<MEND.aid){aid=e;break}
    if(aid&&(t.hp<t.max||u.hp<u.maxHp)&&s.time-(t.hitAt??-9)>.6){t.hp=Math.min(t.max,t.hp+14*step);Blaze.mend(s,u,9*step,aid)}
   }else if(!t.ruin)for(const e of s.units)if(e.hp>0&&e.moving&&e.type!=='gunship'&&e.type!=='hover'&&AshDoctrine.mass(e.type)>=5&&D(e,t)<.55){collapse(s,t,api);break}
  }
  if(s.trenches.some(t=>t.end!=null&&t.end<=s.time))s.trenches=s.trenches.filter(t=>t.end==null||t.end>s.time);
  for(const b of s.beacons){
   if(s.time-b.at<.7)continue;let hit=null,at=LOCK.reach;for(const e of s.units)if(e.team!==b.team&&e.hp>0&&!Arms.foot(e.type)&&e.type!=='gunship'&&!(e.stunned>0)){const d=D(e,b);if(d<at){at=d;hit=e}}
   if(hit){Blaze.jolt(s,hit,LOCK.shock,b);b.end=0;s.effects.push({kind:'empring',x:b.x,y:b.y,r:LOCK.reach,life:.6,max:.6});api.cue('emp',{x:b.x,y:b.y,team:b.team,army:b.army},.8);api.say('beacon',b)}
  }
  if(s.beacons.some(b=>b.end<=s.time))s.beacons=s.beacons.filter(b=>b.end>s.time);
  for(const p of s.points){let n=MEND.point.hands;for(const e of s.units)if(n&&e.team===p.team&&e.hp>0&&e.hp<e.maxHp&&e.type!=='gunship'&&D(e,p)<MEND.point.r){Blaze.mend(s,e,MEND.point.rate*(Arms.foot(e.type)?.5:1)*step);n--}}
  if(s.points.some(p=>p.end<=s.time))s.points=s.points.filter(p=>p.end>s.time);
 }

 // ---- Crews that decide by themselves --------------------------------------
 // The enemy uses the same states by the same rules. The share of squads that know how grows with the difficulty.
 const AUTO=new Set([1]),SKILLED={easy:3,normal:7,hard:10};
 // The campaign teaches: in the first missions few enemy squads know the trick, later more, and a skirmish has all that the level allows.
 const skilled=s=>{const k=SKILLED[s.difficulty]??7,i=s.mission?.index;return i>=0?Math.round(k*(i<4?.2:i<9?.3:.5)):k};
 function think(s,u,api){
  if(s.time<(u.thinkAt||0)||u.evacuated||u.convoy||u.stunned>0)return;u.thinkAt=s.time+.45+(u.id%5)*.05;
  const t=api.entity(u.target),foe=t&&t.hp>0&&t.team!==u.team?t:null,d=foe?D(foe,u):99,hot=s.time-(u.heatAt??-99)<4;if(foe||hot)u.busyAt=s.time;
  const m=modeOf(u);
  if(m){
   if(u.mode){if(!u.entrenched&&s.time-(u.busyAt??-99)>5.5&&u.phase==='on')leave(s,u,api);return}
   if(!foe||u.team===1&&(u.id*7+3)%10>=skilled(s)||s.time<(u.restAt||0))return;
   if(m==='storm'){if(d<8.5)begin(s,u,api,true);return}
   if(!u.moving&&d>2.3&&d<api.range(u)*1.25&&u.tactic!=='withdraw'&&!(foe.kind==='building'&&!hot))begin(s,u,api,true);return;
  }
  if(!SKILL.has(u.type)||!ready(s,u))return;
  if(u.type==='surge'){let n=0;for(const e of s.units)if(e.team!==u.team&&e.hp>0&&!Arms.foot(e.type)&&e.type!=='gunship'&&!(e.stunned>0)&&D(e,u)<RING.r*.9)n+=AshDoctrine.mass(e.type)>=5?1:.6;if(n>=1.6||n>=1&&u.hp<u.maxHp*.5)act(s,u,api);return}
  if(u.type==='bastion'||u.type==='sapphire'){let n=0;const r=u.type==='bastion'?MEND.pulse.r:3.4;for(const e of s.units)if(e.team===u.team&&e.hp>0&&!Arms.foot(e.type)&&e.hp<e.maxHp*.72&&D(e,u)<r)n++;if(n>=2||n&&u.hp<u.maxHp*.5)act(s,u,api);return}
  if(foe&&d<api.range(u))act(s,u,api);
 }

 // ---- Orders of the player -------------------------------------------------
 // One press: everyone takes up the state; if all are in it already, everyone leaves.
 function activate(s,units,api){
  const foot=units.filter(u=>modeOf(u)),rest=units.filter(u=>!modeOf(u)&&SKILL.has(u.type)),said=[];
  if(foot.length){const idle=foot.filter(u=>!u.mode);if(idle.length){for(const u of idle){const m=begin(s,u,api);if(m)said.push([m,u])}}else for(const u of foot){leave(s,u,api);said.push(['leave',u])}}
  let waits=null;for(const u of rest){const r=act(s,u,api);if(r)said.push([r,u]);else waits=waits==null?wait(s,u):Math.min(waits,wait(s,u))}
  return {said,wait:said.length?null:waits};
 }
 const NAME={dig:['Окоп','Dig in','Окоп'],storm:['Штурм','Storm','Штурм'],lock:['Фіксація','Fix aim','Фиксация'],post:['На позицію','Hold and aim','На позицию'],bastion:['Ремонтний імпульс','Repair pulse','Ремонтный импульс'],sapphire:['Ремонтна точка','Repair point','Ремонтная точка'],cinder:['Подвійний залп','Double salvo','Двойной залп'],squall:['Подвійний залп','Double salvo','Двойной залп'],surge:['ЕМІ-розряд','EMP discharge','ЭМИ-разряд'],mech:['Упор','Brace','Упор'],hover:['Імпульс','Pulse','Импульс'],up:['Піднятись','Get up','Подняться'],calm:['Зупинити штурм','End the storm','Прекратить штурм'],free:['Знятися','Release','Сняться']};
 // What the key will do for this selection, and whether it is on already.
 function label(s,units){
  const u=units.find(can)||units.find(u=>u.type==='mech'||u.type==='hover');if(!u)return null;const m=modeOf(u);
  if(m){const all=units.filter(modeOf),on=all.every(v=>v.mode);return {text:L(...NAME[on?m==='storm'?'calm':m==='dig'?'up':'free':m]),on,wait:0}}
  const left=SKILL.has(u.type)?Math.min(...units.filter(v=>v.type===u.type).map(v=>wait(s,v))):Math.ceil(u.pulseCooldown||0);return {text:L(...NAME[u.type]),on:!!u.braced,wait:left};
 }
 function badge(s,u){
  const sec=x=>Math.max(1,Math.ceil(x))+' '+L('с','s','с');
  if(u.stunned>0)return L('Двигун глухий: ','Engine dead: ','Двигатель глухой: ')+sec(u.stunned)+' · ';
  if(u.markedUntil>s.time&&u.markedBy!==u.team)return L('Підсвічено ворогом: +18% шкоди','Marked by the enemy: +18% damage','Подсвечено врагом: +18% урона')+' · ';
  if(!u.mode){
   if(u.type==='longshot')return aimed(s,u)?L('Приціл готовий: постріл пробиває лоб','Aim ready: the shot goes through the front','Прицел готов: выстрел пробивает лоб')+' · ':L('Приціл збитий','Aim lost','Прицел сбит')+' · ';
   if(u.type==='surge')return L('Заряд ','Charge ','Заряд ')+Math.round(100*(u.charge??.5))+'% · ';
   return SKILL.has(u.type)&&!ready(s,u)?L(...NAME[u.type])+': '+sec(wait(s,u))+' · ':''
  }
  if(u.phase==='in')return {dig:L('Копають','Digging','Копают'),storm:L('До штурму','Going in','К штурму'),lock:L('Наводяться','Taking aim','Наводятся'),post:L('Стають на упори','Setting up','Становятся на упоры')}[u.mode]+' · ';
  if(u.phase==='out')return L('Знімаються з позиції','Leaving the position','Снимаются с позиции')+' · ';
  if(u.mode==='dig'){const t=trenchOf(s,u);return L('В окопі: лоб −55% шкоди, окоп ','Dug in: −55% damage in front, trench ','В окопе: лоб −55% урона, окоп ')+Math.round(100*(t?t.hp/t.max:0))+'% · '}
  if(u.mode==='storm')return (s.time<u.sprintEnd?L('Ривок ','Rush ','Рывок ')+sec(u.sprintEnd-s.time):L('Штурм: підпал, +8% отриманої шкоди','Storm: incendiary, takes +8% damage','Штурм: поджог, +8% получаемого урона'))+' · ';
  return (aimed(s,u)?L('Ціль у фіксації: постріл готовий','Aim fixed: shot ready','Цель в фиксации: выстрел готов'):L('Приціл збитий: ','Aim lost: ','Прицел сбит: ')+sec((u.aimAt||0)-s.time))+' · ';
 }

 // ---- Saves ----------------------------------------------------------------
 const NUMBERS=['phaseAt','phaseEnd','trench','face','aimAt','lostAim','sprintAt','sprintEnd','trailX','trailY','throwAt','threwAt','smokedAt','beaconAt','plantAt','markedUntil','markedBy','skillAt','charge','patchAt','patient','lookAt','thinkAt','busyAt','restAt','haste'];
 const LATEST=new Set(['phaseEnd','aimAt','sprintEnd','throwAt','beaconAt','markedUntil','skillAt']);
 function restore(s){
  const size=s.mapSize||48,place=q=>num(q?.x+q?.y)&&q.x>=0&&q.y>=0&&q.x<size&&q.y<size,ids=new Map((s.units||[]).map(u=>[u.id,u])),list=(k,f)=>{s[k]=(Array.isArray(s[k])?s[k]:[]).filter(q=>place(q)&&f(q)).slice(-CAP[k])};
  const seen=new Set();list('trenches',t=>num(t.id+t.face+t.hp+t.max)&&t.max>0&&t.max<=DIG.elite&&t.hp<=t.max&&!seen.has(t.id)&&seen.add(t.id));
  list('beacons',b=>num(b.at+b.end)&&b.end-s.time<40);list('points',p=>num(p.at+p.end)&&p.end-s.time<40);
  if(!num(s.trenchNo)||s.trenches.some(t=>t.id>s.trenchNo))s.trenchNo=s.trenches.reduce((n,t)=>Math.max(n,t.id),0);if(!num(s.drillT)||s.drillT<0||s.drillT>1)s.drillT=0;
  for(const u of s.units||[]){
   for(const k of NUMBERS)if(k in u&&u[k]!=null&&(!num(u[k])||LATEST.has(k)&&u[k]>s.time+120))delete u[k];
   if(u.haste!=null&&!(u.haste>=1&&u.haste<=STORM.haste))u.haste=1;if(u.charge!=null)u.charge=clamp(u.charge);
   if(u.mode&&(u.mode!==modeOf(u)||!['in','on','out'].includes(u.phase)||!num(u.phaseEnd))){u.mode=null;u.phase=null;u.trench=null;u.haste=1}
   if(u.mode==='dig'&&u.phase==='on'&&!trenchOf(s,u)){u.mode=null;u.phase=null;u.trench=null}
   if(u.after&&!(typeof u.after==='object'&&num(u.after.x+u.after.y)))u.after=null;if('doubled'in u)u.doubled=u.doubled===true;
  }
  for(const t of s.trenches){const u=t.by!=null?ids.get(t.by):null;if(t.by!=null&&(!u||u.trench!==t.id))t.by=null;if(t.by==null&&!num(t.end))t.end=s.time+DIG.stay}
 }

 // ---- Pictures -------------------------------------------------------------
 const turn=f=>AshDynamics.heading(Math.cos(f),Math.sin(f));
 const depthOf=(s,u)=>u.mode!=='dig'?0:u.phase==='on'?1:u.phase==='in'?clamp((s.time-u.phaseAt)/Math.max(.1,u.phaseEnd-u.phaseAt)):1-clamp((s.time-u.phaseAt)/Math.max(.1,u.phaseEnd-u.phaseAt));
 // How far the soldier stands below the rim, in game pixels.
 const sunk=(s,u)=>u.mode==='dig'?6.5*depthOf(s,u):0;
 const workName=(army,kind)=>(army==='spectre'?'spectre':'dawn')+'-'+kind;
 function shades(s,iso,cast,inFrame){
  for(const t of s.trenches||[]){const p=iso(t.x,t.y);if(inFrame(p.x,p.y,50))cast(p.x,p.y,g=>AshModels.worksShade(g,'dawn-trench',t.ruin?'ruin':'pit',turn(t.face)))}
  for(const q of s.points||[]){const p=iso(q.x,q.y);if(inFrame(p.x,p.y,50))cast(p.x,p.y,g=>AshModels.worksShade(g,'dawn-station','body'))}
  for(const q of s.beacons||[]){const p=iso(q.x,q.y);if(inFrame(p.x,p.y,30))cast(p.x,p.y,g=>AshModels.worksShade(g,'spectre-beacon','body'))}
 }
 function ground(c,s,iso,seen,known,inFrame,o){
  for(const t of s.trenches||[]){
   const p=iso(t.x,t.y);if(!known(t.x,t.y)||!inFrame(p.x,p.y,50))continue;c.save();c.translate(p.x,p.y);if(t.end!=null)c.globalAlpha=clamp((t.end-s.time)/8);AshModels.works(c,'dawn-trench',t.ruin?'ruin':'pit',turn(t.face));c.restore();
  }
  for(const u of s.units){if(u.mode!=='dig'||u.phase!=='in'||u.trench!=null||u.hp<=0||!seen(u.x,u.y))continue;const p=iso(u.x,u.y);if(!inFrame(p.x,p.y,50))continue;c.save();c.translate(p.x,p.y);c.globalAlpha=clamp(depthOf(s,u)*2.2);AshModels.works(c,'dawn-trench','half',turn(u.face||0));c.restore();
   // Earth flies off the shovels.
   if(!o.reduced){const near=o.quality==='low'?3:6;c.save();c.fillStyle='#4a3824';for(let i=0;i<near;i++){const k=(o.t*1.9+i/near+u.id*.13)%1,b=i*2.4+u.id,x=p.x+Math.cos(b)*(4+15*k),y=p.y-5+Math.sin(b)*(2+7*k)-Math.sin(k*Math.PI)*17;c.globalAlpha=(1-k)*.95;c.fillRect(x-1.3,y-1.3,2.6,2.6)}c.restore()}
   if(!o.reduced&&Swarm.live&&Math.random()<Swarm.dt*16)Swarm.roll(u.x+(Math.random()-.5)*.5,u.y+(Math.random()-.5)*.5,(Math.random()-.5)*.4,(Math.random()-.5)*.4,11,.5,.9)}
  for(const q of s.points||[]){if(!seen(q.x,q.y))continue;const p=iso(q.x,q.y);if(!inFrame(p.x,p.y,110))continue;const k=clamp((q.end-s.time)/2)*clamp((s.time-q.at)*2),R=MEND.point.r*42.4,a=.5+.5*Math.sin(o.t*3);
   c.save();c.translate(p.x,p.y);c.save();c.scale(1,.5);c.globalAlpha=k*(.24+.12*a);c.strokeStyle='#ffcf7a';c.lineWidth=2.4;c.setLineDash([11,9]);c.lineDashOffset=o.reduced?0:-o.t*12;c.beginPath();c.arc(0,0,R,0,Math.PI*2);c.stroke();c.restore();c.globalAlpha=Math.min(1,k*1.5);AshModels.works(c,'dawn-station','body');c.restore();o.light?.(q.x,q.y,16,54,'#ffc46a',.3*k)}
  for(const q of s.beacons||[]){if(!seen(q.x,q.y)||q.team!==0&&!o.near?.(q))continue;const p=iso(q.x,q.y);if(!inFrame(p.x,p.y,70))continue;const k=clamp((q.end-s.time)/1.5)*clamp((s.time-q.at)*2),beat=(o.t*.7+q.x)%1;
   c.save();c.translate(p.x,p.y);c.save();c.scale(1,.5);c.globalAlpha=k*(1-beat)*.5;c.strokeStyle='#7fdcff';c.lineWidth=1.6;c.beginPath();c.arc(0,0,LOCK.reach*42.4*beat,0,Math.PI*2);c.stroke();c.restore();c.globalAlpha=k;AshModels.works(c,'spectre-beacon','body');c.restore();o.light?.(q.x,q.y,10,26,'#7fd8ff',.3*k)}
 }
 // The near side of the parapet is drawn over the man who stands behind it.
 function front(c,s,u){if(u.mode!=='dig'||u.phase==='in')return;const t=trenchOf(s,u);if(t&&!t.ruin)AshModels.works(c,'dawn-trench','lip',turn(t.face))}
 function stance(s,u){
  if(!u.mode||!soldier(u))return null;const t=s.time-(u.phaseAt||0);
  if(u.mode==='dig')return u.phase==='on'?'mg':u.phase==='in'?'dig':null;
  if(u.mode==='storm')return s.time-(u.threwAt??-9)<.55?'throw':u.moving?null:u.target||s.time-(u.attackAt??-9)<2?'hip':null;
  return s.time-(u.plantAt??-9)<.5?'plant':u.phase==='on'||u.phase==='in'&&t>.35?'lock':null;
 }
 // Cold line of sight of a fixed aim; it thins out when the shot has shaken the sight.
 function beam(c,s,u,iso,o){
  const fixed=set(u,'lock')||u.type==='longshot'&&!u.moving;if(!fixed||u.hp<=0)return;const t=o.entity(u.order?.kind==='attack'?u.order.target:u.target);if(!t||t.hp<=0||!o.seen(t))return;
  const k=aimed(s,u)?1:clamp(1-((u.aimAt||0)-s.time)/2.6)*.45;if(k<.03)return;const a=u.aimAngle??u.angle??0,m=Arms.foot(u.type)?AshInfantry.muzzle(u.type,a,'lock'):AshModels.muzzle(u.type,u.army||'spectre',a,0),p=iso(u.x,u.y),q=iso(t.x,t.y),x=p.x+(m?.x||0),y=p.y+(m?m.y-m.height:-12),h=U_air(t)?48:Arms.foot(t.type)?8:13;
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';const pulse=o.reduced?.8:.72+.28*Math.sin(o.t*17+u.id);
  for(const [w,al,col] of [[3.2,.12,'#4fb4ff'],[.9,.62,'#c9f1ff']]){c.globalAlpha=al*k*pulse;c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(q.x,q.y-h);c.stroke()}
  c.globalAlpha=.9*k;c.fillStyle='#eafaff';c.beginPath();c.arc(q.x,q.y-h,1.5,0,7);c.fill();c.restore();
 }
 const U_air=e=>e.type==='gunship';
 // Small signs over a unit: how far the change of state has gone, and the brackets round a marked target.
 function sign(c,s,u,t){
  if(u.mode&&u.phase!=='on'&&u.team===0){const k=clamp((s.time-u.phaseAt)/Math.max(.1,u.phaseEnd-u.phaseAt));c.globalAlpha=.9;c.lineWidth=2;c.strokeStyle='#10181299';c.beginPath();c.arc(0,-31,5,0,Math.PI*2);c.stroke();c.strokeStyle={dig:'#f3cf74',storm:'#ff9152',lock:'#8fe2ff',post:'#8fe2ff'}[u.mode];c.beginPath();c.arc(0,-31,5,-Math.PI/2,-Math.PI/2+Math.PI*2*(u.phase==='in'?k:1-k));c.stroke();c.globalAlpha=1}
  if(u.markedUntil>s.time){const r=Arms.foot(u.type)?10:19,y=Arms.foot(u.type)?-9:-14,a=clamp((u.markedUntil-s.time)/1.5)*(.7+.3*Math.sin(t*6));c.globalAlpha=a;c.strokeStyle='#8fe6ff';c.lineWidth=1.6;c.beginPath();for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){c.moveTo(i*r,y+j*r*.72-j*4.5);c.lineTo(i*r,y+j*r*.72);c.lineTo(i*r-i*5,y+j*r*.72)}c.stroke();c.globalAlpha=1}
 }
 return {modeOf,can,rooted,dug,rush,on:set,begin,leave,step,tick,activate,act,welder,range,reload,rhythm,aimed,hold,shot,volley,share,spread,shield,fire,flammable,calm,hidden,unseen,mark,landed,collapse,label,badge,restore,ready,wait,auto:AUTO,trenchOf,sunk,shades,ground,front,stance,beam,sign,DIG,STORM,LOCK,LONG,MEND,RING,FUEL,VOLLEY}
})();
