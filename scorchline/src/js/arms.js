/* SCORCHLINE / Arms. What decides a firefight besides numbers: armour angle, cover, pressure on infantry,
   and one plain trait per army. Dawn fronts are thick, thickest when the hull has taken its position; Legion rounds
   set hulls alight; the first Spectre shot from an undisturbed halt goes through any plate. Passive rules, simulation time. */
window.Arms=(()=>{
 'use strict';
 const L=Echo.L,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),TAU=Math.PI*2;
 const FOOT=Roster.set(['rifle','rocket','engineer']),HULLS=Roster.set(['tank','artillery','harvester','mcv','mech']),PLATED=Roster.set(['tank','mech']),HIGH_ANGLE=new Set(['artillery','squall','cinder']);
 const GUN=new Set([...Roster.list(['tank','turret','mech']),'longshot']),FIRE=Roster.set(['tank','mech','artillery','rocket','scout']);FIRE.delete('scout');
 ScorchPacks.add({id:'arms',api:1,revision:1});

 // ---- Pressure on infantry -------------------------------------------------
 const pressure=(s,u)=>u.press?u.press*Math.exp(-(s.time-(u.pressAt||0))/2.6):0;
 function scare(s,u,amount){
  if(!FOOT.has(u.type)||u.hp<=0||!(amount>0))return;
  u.press=Math.min(1.5,pressure(s,u)+amount*Drill.calm(u)*Depth.nerve(u)*(1-.22*(u.rank||0)));u.pressAt=s.time;
  if(u.press>.62)u.pinned=true;
 }
 // Every round that lands among infantry keeps their heads down, whoever it was meant for.
 function near(s,p,event){
  if(p.toAir)return;const r=p.short?.95:1.25+p.splash*.55,k=(p.short?.075:p.type==='shell'?.62:.34)*(p.press||1);
  for(const u of s.units)if(u.team!==p.team&&u.hp>0&&FOOT.has(u.type)){
   const x=u.x-p.x,y=u.y-p.y;if(Math.abs(x)>r||Math.abs(y)>r)continue;const d=Math.hypot(x,y);
   if(d<r)scare(s,u,k*(1-.55*d/r)*(u===event.hit&&p.short?1.3:1));
  }
 }
 const pace=u=>u.pinned?.42:1,reload=u=>u.pinned?1.3:1;

 // ---- Cover ----------------------------------------------------------------
 // Wrecks are indexed by cell twice a second; walls and rocks come from the map itself.
 let wrecks=new Map(),indexed=-9,owner=null;
 const key=(x,y)=>Math.round(x)+512*Math.round(y);
 const centre=d=>{const f=d.fall;if(!f||AshModels.splits(d.type))return d;const t=Math.min(f.at,Math.max(0,120-d.life));return {x:d.x+f.vx*t,y:d.y+f.vy*t}};
 function index(s){
  if(owner===s&&s.time-indexed<.5&&s.time>=indexed)return;owner=s;indexed=s.time;wrecks.clear();
  for(const d of s.decals||[])if(d.kind==='unit'&&d.life>8&&!FOOT.has(d.type)&&d.type!=='gunship'&&AshModels.supports(d.type)){const p=centre(d);wrecks.set(key(p.x,p.y),d)}
 }
 const solid=(s,x,y)=>{const n=s.mapSize,i=Math.round(y)*n+Math.round(x);return x<0||y<0||x>n-1||y>n-1?false:s.tiles[i]===1||s.tiles[i]!==2&&!!s.blocked?.[i]};
 function covered(s,e,from){
  if(e.kind!=='unit'||e.type==='gunship'||!Number.isFinite(from?.x+from?.y))return false;
  const dx=from.x-e.x,dy=from.y-e.y,d=Math.hypot(dx,dy);if(d<1.7||HIGH_ANGLE.has(from.type)||from.type==='gunship')return false;
  const x=e.x+dx/d*.95,y=e.y+dy/d*.95;if(Math.round(x)===Math.round(e.x)&&Math.round(y)===Math.round(e.y))return false;
  if(FOOT.has(e.type)&&wrecks.has(key(x,y)))return true;
  return solid(s,x,y)&&Ridge.height(from.x,from.y)-Ridge.height(e.x,e.y)<34;
 }

 // ---- Armour ---------------------------------------------------------------
 // Angle off the nose: front plates hold, a slanted front throws shells aside, flanks and rear give way.
 function face(e,from){
  if(e.kind!=='unit'||!HULLS.has(e.type)||e.braced||!Number.isFinite(from?.x+from?.y)||!from.type||from.type==='radiation'||from.type==='orbital'||from.type==='fire')return null;
  const dx=from.x-e.x,dy=from.y-e.y;if(Math.abs(dx)+Math.abs(dy)<.2)return null;
  return Math.abs(AshDynamics.wrap(AshDynamics.heading(dx,dy)-(e.angle||0)));
 }
 const plate=(army,set)=>army==='dawn'?set?PLATE.set:PLATE.dawn:PLATE.other;
 // A Dawn hull that holds its ground, squared up to the threat, is worth more than the same hull in an attack.
 const MARCH=new Set(['move','attackmove','patrol','attack']);
 const PLATE={dawn:.9,set:.68,other:.9,wait:2.4};
 const planted=(s,u)=>u.army==='dawn'&&u.kind==='unit'&&PLATED.has(u.type)&&!u.moving&&!MARCH.has(u.order?.kind)&&s.time-(u.stillAt??s.time)>PLATE.wait;
 function strike(s,e,from,shot){
  const army=e.army||'dawn',a=face(e,from),direct=shot&&shot.hit===e,p=shot?.round;let scale=1,tag=null;
  if(a!=null){
   if(a>2.25){scale=1.28;tag='rear'}
   else if(a>1.3){scale=1.1;tag='side'}
   else if(PLATED.has(e.type)&&a<.96&&!HIGH_ANGLE.has(from.type)){
    const set=planted(s,e);scale=plate(army,set)*(e.type==='bastion'?.8:1);
    const slope=army==='dawn'?set?.36:.5:.56;
    if(direct&&p&&GUN.has(p.weapon)&&!p.pierce&&a>slope){scale=.42;tag='bounce';const side=Math.sign(AshDynamics.wrap(AshDynamics.heading(from.x-e.x,from.y-e.y)-(e.angle||0)))||1;shot.skip=Math.atan2(shot.dy,shot.dx)+side*.95}
   }
   if(p?.pierce&&direct){scale=Math.max(1,scale);tag=tag==='rear'?'rear':'pierce'}
  }
  if(FOOT.has(e.type)&&e.pinned&&from?.type)scale*=direct?.72:.66;
  if(from?.type&&from.type!=='fire'&&!shot?.above&&covered(s,e,from)){scale*=FOOT.has(e.type)?.7:.86;tag=tag||'cover'}
  return {scale,tag};
 }
 // Fuel, oil and paint: part of the hit comes back as fire over the next seconds.
 // Spectre hulls run on current: there is paint to burn, but no fuel.
 const BURN={share:.16,time:3.6,dry:.5};const dry=e=>e.army==='spectre'&&!FOOT.has(e.type)?BURN.dry:1;
 // Returns true when the hull has just caught fire: the moment that is seen and heard.
 function ignite(s,e,from,amount){
  if(e.kind!=='unit'||FOOT.has(e.type)||e.hp<=0||from?.army!=='legion'||!FIRE.has(from.type)&&!Drill.on(from,'storm'))return false;
  const fresh=!burning(s,e),left=Math.max(0,(e.burnEnd||0)-s.time)*(e.burn||0);
  e.burnEnd=s.time+BURN.time;e.burn=Math.min(e.maxHp*.022,(left+amount*BURN.share*dry(e))/BURN.time);e.burnTeam=from.team;if(fresh){e.litAt=s.time;e.burnGen=0}return fresh;
 }
 // A body leaves the ground when the blast is close; it lands where the ground is open.
 function fling(s,e,from,shot,amount,open){
  if(!shot)return from&&from.type!=='radiation'?{flat:from.type!=='fire'&&!GUN.has(from.type)||undefined}:null;
  const blast=shot.splash||shot.round&&!shot.round.short;if(!blast)return null;
  const x=shot.splash?shot.x:from?.x,y=shot.splash?shot.y:from?.y;if(!Number.isFinite(x+y))return null;
  const dx=e.x-x,dy=e.y-y,d=Math.hypot(dx,dy)||1,k=clamp(.25+amount/e.maxHp*.35,.3,1.15),tx=dx/d*k,ty=dy/d*k;
  const ok=open(Math.round(e.x+tx),Math.round(e.y+ty));return ok?{x:e.x+tx,y:e.y+ty,toss:[tx,ty,7+k*22],angle:AshDynamics.heading(-tx,-ty)}:{toss:[0,0,6+k*14]};
 }
 const burning=(s,e)=>!!(e.burn&&e.burnEnd>s.time);
 // What the fire will still take, as a share of the whole hull.
 const ember=(s,e)=>burning(s,e)?Math.min(e.hp,(e.burnEnd-s.time)*e.burn)/e.maxHp:0;
 // A Spectre crew that has stood still, held its fire and has not been hit opens with an aimed shot. Whoever hits first spoils it.
 const AIM={still:2.4,quiet:7,calm:1.6,bonus:1.1};
 const steady=(s,u)=>u.army==='spectre'&&u.kind==='unit'&&GUN.has(u.type)&&u.type!=='longshot'&&!u.moving&&s.time-(u.stillAt||0)>AIM.still&&s.time-(u.attackAt??-9)>AIM.quiet&&s.time-(u.heatAt??-9)>AIM.calm;
 // Tracks turn on the spot: a standing hull brings its front round to whoever it fights.
 function square(s,u,dt,entity){
  if(!PLATED.has(u.type)||u.moving||u.braking||u.braced||u.stunned>0||s.time-(u.stillAt??s.time)<.7)return;
  const id=u.target||(s.time-(u.heatAt??-9)<3?u.lastFrom:null)||u.trackTarget,t=id!=null&&entity(id);if(!t||t.hp<=0||t.team===u.team)return;
  const off=AshDynamics.wrap(AshDynamics.heading(t.x-u.x,t.y-u.y)-(u.angle||0));if(Math.abs(off)<.07)return;
  const turn=Math.sign(off)*Math.min(Math.abs(off),(u.type==='mech'?1.1:.8)*dt);u.angle=AshDynamics.wrap((u.angle||0)+turn);u.pivoting=true;u.walk=(u.walk||0)+Math.abs(turn)*.2;
 }

 // ---- Fixed step -----------------------------------------------------------
 const rams=[];
 function bump(u,v){
  const mu=Motion.mass(u),mv=Motion.mass(v),[a,b]=mu>mv?[u,v]:[v,u],speed=a.driveSpeed||0;
  if(FOOT.has(b.type)||speed<.75||Math.max(mu,mv)<5||Math.max(mu,mv)<Math.min(mu,mv)*1.6)return;
  if(a.team===b.team&&(b.driveSpeed||0)>speed*.6)return;
  rams.push(a,b);
 }
 function tick(s,dt,api){
  index(s);
  for(const u of s.units){
   if(u.hp<=0)continue;
   if(u.moving||u.stillAt==null)u.stillAt=s.time;
   if(u.pinned&&pressure(s,u)<.27)u.pinned=false;
   square(s,u,dt,api.entity);
   if(u.burn){if(u.burnEnd>s.time)api.damage(u,u.burn*dt,{type:'fire',team:u.burnTeam??2},true);else{u.burn=0;u.burnEnd=0}}
  }
  // Collisions: the heavier hull goes through, the light one is thrown aside and pays for it.
  for(let i=0;i<rams.length;i+=2){
   const a=rams[i],b=rams[i+1];if(a.hp<=0||b.hp<=0||s.time-(b.rammedAt??-9)<.8)continue;
   const x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y)||1,fx=a.motionX||0,fy=a.motionY||0;if((x*fx+y*fy)/d<.35)continue;
   b.rammedAt=s.time;
   if(a.team===b.team){
    // Our own light vehicle in the lane is nudged off it: no damage, no lost speed.
    const side=Math.sign(x*-fy+y*fx)||(b.id&1?1:-1),k=Math.min(1.5,(a.driveSpeed||0)*.7);b.shoveX=clamp((b.shoveX||0)-fy*side*k+fx*k*.35,-2.2,2.2);b.shoveY=clamp((b.shoveY||0)+fx*side*k+fy*k*.35,-2.2,2.2);b.rollV=clamp((b.rollV||0)+k*1.4*side,-6,6);continue;
   }
   const k=Math.min(3,(a.driveSpeed||0)*Motion.mass(a)/Motion.mass(b)*.42);
   b.shoveX=clamp((b.shoveX||0)+x/d*k*1.5+fx*k*.6,-3.4,3.4);b.shoveY=clamp((b.shoveY||0)+y/d*k*1.5+fy*k*.6,-3.4,3.4);b.rollV=clamp((b.rollV||0)+k*2.6*(b.id&1?1:-1),-10,10);
   a.driveSpeed*=.8;AshDynamics.kick(a,2.4);api.clash(a,b,k);
   api.damage(b,24*k,a);
  }
  rams.length=0;
 }
 // Hulks do not stop armour: it shoves them out of the lane. Wheels have to pick their way round.
 function plough(s,u,dt,open){
  if(!u.moving||!wrecks.size||u.type==='gunship'||FOOT.has(u.type)||u.type==='hover')return;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const d=wrecks.get(key(u.x+i,u.y+j));if(!d||d.life<2)continue;const p=centre(d),x=p.x-u.x,y=p.y-u.y,q=Math.hypot(x,y);if(q>.86||q<.001)continue;
   const m=Motion.mass(u);if((x*(u.motionX||0)+y*(u.motionY||0))/q<.1)continue;
   if(m<5){u.driveSpeed*=Math.max(0,1-2.6*dt);continue}
   const w=Motion.mass(d)||5,push=(.86-q)*.55+(u.driveSpeed||0)*dt*.9,nx=x/q*push,ny=y/q*push;
   if(open(Math.round(d.x+nx),Math.round(d.y+ny))){d.x+=nx;d.y+=ny;d.angle=(d.angle||0)+((d.wreckSeed||0)&1?1:-1)*push*.5;d.scrape=s.time;d.life-=dt*3}
   u.driveSpeed*=Math.max(0,1-clamp(w/m,.2,1.6)*.8*dt);
  }
 }

 // ---- Pictures -------------------------------------------------------------
 function stance(s,u){
  if(!FOOT.has(u.type))return null;const own=Drill.stance(s,u);if(own)return own;if(u.pinned)return 'prone';if(u.moving)return null;
  if(u.type==='engineer'){const k=u.order?.kind;return k==='repair'||k==='capture'||k==='captureBuilding'&&u.captureTime>0?'kneel':null}
  const t=(s?.time??0)-(u.attackAt??-9);if(t<2.4||u.target)return u.type==='rocket'||u.hold||u.id%3===0?'kneel':'aim';
  return null;
 }
 const LABEL={bounce:['рикошет','ricochet','рикошет','#e9e3c4'],rear:['у корму','rear hit','в корму','#ffb35c'],pierce:['пробиття','pierced','пробитие','#a9f3ec'],case:['бетон','concrete','бетон','#cfd3c8']};
 function label(c,tag,t){
  const q=LABEL[tag];if(!q)return;c.globalAlpha=Math.min(1,(1-t)*2.2);c.font='700 9.5px ui-monospace,monospace';c.textAlign='center';c.lineWidth=2.6;c.lineJoin='round';c.strokeStyle='#0d120dd9';const y=-36-t*10,text=L(q[0],q[1],q[2]);c.strokeText(text,0,y);c.fillStyle=q[3];c.fillText(text,0,y);
 }
 // One plain line in the unit panel: what the ground and the enemy are doing to this unit now.
 function badge(s,u){
  if(u.pinned)return L('Притиснуті вогнем','Pinned down','Прижаты огнём')+' · ';
  if(burning(s,u))return L('Горить','On fire','Горит')+' −'+Math.max(1,Math.round(ember(s,u)*u.maxHp))+' · ';
  const t=s.time-(u.heatAt??-9)<4&&u.lastFrom?s.units.find(e=>e.id===u.lastFrom)||s.buildings.find(e=>e.id===u.lastFrom):null;
  if(t&&covered(s,u,t))return L('В укритті','In cover','В укрытии')+' · ';
  if(planted(s,u)&&(u.target||t))return L('Лоб виставлено','Front set','Лоб выставлен')+' · ';
  return steady(s,u)?L('Прицільний постріл готовий','Aimed shot ready','Прицельный выстрел готов')+' · ':''
 }
 // Old saves have none of these fields; damaged ones return to a calm unit.
 const NUMBERS=['press','pressAt','burn','burnEnd','stillAt','shots','rammedAt','burnTeam','lastFrom'];
 function restore(s){
  for(const u of s.units||[]){
   for(const k of NUMBERS)if(k in u&&!Number.isFinite(u[k]))delete u[k];
   if(u.pressAt>s.time||u.press<0||u.press>1.5){delete u.press;delete u.pressAt}
   if(u.burn&&!(u.burn>0&&u.burn<=u.maxHp*.0221&&u.burnEnd<=s.time+BURN.time+.1)){delete u.burn;delete u.burnEnd}
   if(u.stillAt>s.time)delete u.stillAt;if('pinned'in u)u.pinned=u.pinned===true&&FOOT.has(u.type);
  }
  owner=null;
 }
 return {BURN,dry,foot:t=>FOOT.has(t),pressure,scare,near,pace,reload,covered,strike,ignite,fling,burning,ember,steady,planted,AIM,PLATE,BURN,bump,tick,plough,stance,badge,label,restore,face,index}
})();
