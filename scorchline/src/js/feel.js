
/* Scorchline 10.2 feel layer: weight, dirt and life over the existing simulation.
   Visual and audio only. It reads entities, appends short-lived effects and decals,
   and never changes hit points, orders, paths, economy or AI decisions. */
(()=>{'use strict';
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const noise=(n,s)=>{const v=Math.sin(n*127.1+s*311.7)*43758.5453;return v-Math.floor(v);};
const HEAVY=new Set(['tank','artillery','harvester','mcv','mech']),TURRET=new Set(['tank','scout','artillery','hover']),INFANTRY=new Set(['rifle','rocket','engineer']);
const KEY_KILLS=new Set(['mech','mcv','artillery','harvester','gunship']);
let shakeAmp=0,shakePhase=0,flash=0,flashColor='255,190,120',reduced=false,quality='high',shakeEnabled=true;
const idle=new Map(),motion=new Map(),shoves=new Map(),running=new Map(),kills=[],volley=[];let lastEngineCalc=0;
const fight={kills:0,lastCombat:-99,announced:true};
// Smoke is the most expensive layer: keep a budget so a big battle never drowns the frame or the view.
let sootCount=0;const sootCap=()=>low()?14:quality==='balanced'?24:36;
function pushSoot(state,e){if(sootCount>=sootCap())return;sootCount++;state.effects.push(e);}
const KICK={tank:1.7,artillery:3.4,mech:2.6,turret:0,scout:.5,hover:.8};
function oval(c,x,y,rx,ry,color,alpha){if(alpha<=0)return;c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);c.fill();}
function seg(c,x,y,x2,y2,color,w,alpha){if(alpha<=0)return;c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();}
function configure(opts={}){reduced=!!opts.reducedMotion;quality=opts.quality||'high';shakeEnabled=opts.shake!==false;if(reduced||!shakeEnabled)shakeAmp=0;}
const low=()=>quality==='low'||quality==='minimal';
/* ---------- camera shake & flash (screen space, bounded) ---------- */
function shake(amount){if(reduced||!shakeEnabled)return;shakeAmp=Math.min(4,Math.max(shakeAmp,amount));}
function flashScreen(amount,color){if(reduced)return;flash=Math.min(.22,Math.max(flash,amount));if(color)flashColor=color;}
function frame(dt){shakePhase+=dt*55;shakeAmp*=Math.exp(-dt*7.5);if(shakeAmp<.05)shakeAmp=0;flash=Math.max(0,flash-dt*.55);}
function offset(){if(!shakeAmp)return {x:0,y:0};return {x:Math.sin(shakePhase*1.13)*shakeAmp,y:Math.cos(shakePhase*.91)*shakeAmp*.7};}
function overlay(c,w,h){if(flash<=0)return;c.save();const g=c.createRadialGradient(w/2,h/2,Math.min(w,h)*.25,w/2,h/2,Math.max(w,h)*.75);g.addColorStop(0,'rgba('+flashColor+',0)');g.addColorStop(1,'rgba('+flashColor+','+flash+')');c.fillStyle=g;c.fillRect(0,0,w,h);c.restore();}
/* ---------- event hooks the game calls ---------- */
// near(x,y) -> 0..1 how central the point is on screen (1 = centre, 0 = off-screen).
function impact(state,x,y,size,near,{air=false,shell=false}={}){
 const n=near(x,y);if(n>0)shake((shell?1.8:1)*size*1.6*n);
 if(air||!state)return;
 state.decals.push({kind:'scorch',x:x+(Math.random()-.5)*.15,y:y+(Math.random()-.5)*.15,r:clamp(size,.45,2.4),seed:Math.random()*999,life:shell?80:55,max:shell?80:55});
 if(n<=0)return;
 const clods=low()?1:Math.round(2+size*2.5);for(let i=0;i<clods;i++){const a=Math.random()*TAU,v=.6+Math.random()*1.5*size;state.effects.push({kind:'clod',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,lift:24+Math.random()*30*size,life:.6+Math.random()*.4,max:1,seed:Math.random()*99});}
 const puffs=low()?1:Math.round(1+size*1.5);for(let i=0;i<puffs;i++)pushSoot(state,{kind:'soot',x:x+(Math.random()-.5)*.3,y:y+(Math.random()-.5)*.3,size:.6+size*.45,rise:30+Math.random()*30,life:2.4+Math.random()*1.4,max:3.8,seed:Math.random()*999,delay:.12+i*.12,dark:shell?.85:.65});
}
function death(state,e,{size=1,infantry=false,building=false,air=false},near,sound){
 const n=near(e.x,e.y);
 if(infantry){sound('casualty',e);return;}
 if(building){
  shake(4.6*n+.6);flashScreen(.14*n,'255,170,100');sound('collapse',e);state.effects.push({kind:'dustwave',x:e.x,y:e.y,life:1.9,max:1.9,size:Math.max(1,size)});state.effects.push({kind:'settle',x:e.x,y:e.y,life:6,max:6,size:Math.max(1,size)});pall(state,e.x,e.y,26,1.5);
  const count=low()?2:2+size*2;for(let i=0;i<count;i++){const a=Math.random()*TAU,r=Math.random()*size*.55;state.effects.push({kind:'secondary',x:e.x+Math.cos(a)*r,y:e.y+Math.sin(a)*r,life:.2+i*.32+Math.random()*.25,max:2,size:.6+Math.random()*.6,team:e.team,army:e.army});}
 }else{const heavy=HEAVY.has(e.type);shake(2.6*n*(heavy?1.5:1));sound('explosion',{x:e.x,y:e.y,size:heavy?1.6:1,team:e.team,army:e.army,vehicle:true});
  // Heavy hulls cook off: a second, deeper blast a beat later and the turret thrown clear.
  if(heavy&&!air)pall(state,e.x,e.y,15,1);
  if(heavy&&n>0&&!air){state.effects.push({kind:'secondary',x:e.x,y:e.y,life:.42,max:2,size:1.3,team:e.team,army:e.army,cook:true});if(!['tank','artillery','harvester','mcv'].includes(e.type))state.effects.push({kind:'turretpop',x:e.x,y:e.y,vx:(Math.random()-.5)*1.4,vy:(Math.random()-.5)*1.1,life:1.4,max:1.4,seed:Math.random()*99,team:e.team,army:e.army});flashScreen(.07*n,'255,190,120');}}
 if(n<=0&&!building)return;
 // Dark column: the residue that hangs over a kill for a few seconds.
 const puffs=low()?2:building?7:4;for(let i=0;i<puffs;i++)pushSoot(state,{kind:'soot',x:e.x+(Math.random()-.5)*.4*size,y:e.y+(Math.random()-.5)*.4*size,size:(building?1.6:1.05)+Math.random()*.5,rise:55+Math.random()*55,life:3.4+Math.random()*1.6,max:5,seed:Math.random()*999,delay:.2+i*.18,dark:1});
 const embers=low()?3:building?16:9;for(let i=0;i<embers;i++){const a=Math.random()*TAU,v=.5+Math.random()*2.2;state.effects.push({kind:'ember',x:e.x,y:e.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,lift:air?44:8,up:40+Math.random()*70,life:.9+Math.random()*.9,max:1.8,seed:Math.random()*99});}
}
// The aftertaste of a big kill: a broad, faint smoke pall that drifts off over half a minute.
function pall(state,x,y,life,size){if(reduced||low())return;let n=0;for(const e of state.effects)if(e.kind==='pall'&&++n>=6)return;state.effects.push({kind:'pall',x,y,life,max:life,size,seed:Math.random()*99});}
function kill(state,e,from,near){
 if(!from||from.team!==0||e.team===0)return;const now=state.time,n=Math.max(.35,near(e.x,e.y));if(e.kind==='unit'||e.kind==='building'){fight.kills++;fight.announced=false;fight.lastCombat=now;}
 kills.push(now);while(kills.length&&now-kills[0]>2.2)kills.shift();
 if(kills.length>=3&&now-(kill.last||-9)>2.5){kill.last=now;shake(3.2*n);flashScreen(.1,'255,214,150');return 'multi';}
 if(e.kind==='building'||KEY_KILLS.has(e.type)){shake(3*n);return 'key';}
 return null;
}
function fired(state,from,near,target){
 if(!from)return false;if(from.team===0||target?.team===0)fight.lastCombat=state.time;
 const k=KICK[from.type];if(k&&from.kind==='unit'&&window.AshDynamics)window.AshDynamics.kick(from,-k);
 if((from.type==='tank'||from.type==='artillery'||from.type==='mech')&&!low()&&near(from.x,from.y)>0)state.effects.push({kind:'blastdust',x:from.x,y:from.y,angle:from.aimAngle??from.angle??0,life:.55,max:.55,big:from.type!=='tank'});
 if(from.team!==0||!HEAVY.has(from.type))return false;const now=state.time;volley.push(now);while(volley.length&&now-volley[0]>.35)volley.shift();
 if(volley.length>=4&&now-(fired.last||-9)>1.2){fired.last=now;shake(1.4*Math.max(.4,near(from.x,from.y)));return true;}return false;
}
function hit(state,e,amount,blocked,near,from){
 if(e&&(e.team===0||from?.team===0))fight.lastCombat=state.time;
 if(!e||e.kind!=='unit'||INFANTRY.has(e.type))return;
 if(from&&amount>=22&&!reduced){const dx=e.x-from.x,dy=e.y-from.y,l=Math.hypot(dx,dy)||1,sx=(dx-dy)/l,sy=(dx+dy)*.5/l,m=Math.min(1.7,amount/55)*(blocked?.5:1)*2.3;shoves.set(e.id,{x:sx*m,y:sy*m,t:performance.now()/1000});}
 if(amount>=40&&near(e.x,e.y)>0&&!low())pushSoot(state,{kind:'soot',x:e.x,y:e.y,size:.5,rise:28,life:1.6,max:1.6,seed:Math.random()*999,dark:1});
 if(window.AshDynamics&&amount>=18)window.AshDynamics.kick(e,-clamp(amount/90,.15,1)*2.2);

}
function spurts(state,target,from){
 // Small-arms fire made readable: dust jets around soft targets, sparks off armour.
 if(!target||target.kind==='building'||low())return null;
 if(target.kind==='unit'&&!INFANTRY.has(target.type)){state.effects.push({kind:'tinkspark',x:target.x,y:target.y,life:.18,max:.18,seed:Math.random()*99});return 'tink';}
 for(let i=0;i<2;i++)state.effects.push({kind:'spurt',x:target.x+(Math.random()-.5)*.7,y:target.y+(Math.random()-.5)*.7,life:.35,max:.35,delay:i*.05,seed:Math.random()*99});return null;
}
function brace(state,u,sound){state.effects.push({kind:'bracering',x:u.x,y:u.y,life:.9,max:.9,seed:u.id});if(window.AshDynamics)window.AshDynamics.kick(u,5);shake(2.4);sound('brace',u);}
function selected(state,units){if(reduced)return;for(const u of units.slice(0,12)){state.effects.push({kind:'selectpulse',x:u.x,y:u.y,life:.32,max:.32,big:HEAVY.has(u.type),air:u.type==='gunship',type:u.type});if(window.AshDynamics&&!INFANTRY.has(u.type)&&!u.moving)window.AshDynamics.kick(u,-1.2);}}
function ordered(state,units,sound){
 for(const u of units.slice(0,16)){if(window.AshDynamics&&!INFANTRY.has(u.type)&&!u.moving)window.AshDynamics.kick(u,-2.2);}
 const lead=units.find(u=>HEAVY.has(u.type)&&!u.moving)||units.find(u=>ENGINE_CLASS[u.type]&&!u.moving);if(lead)sound('launch',{x:lead.x,y:lead.y,cls:ENGINE_CLASS[lead.type],weight:Math.min(1.4,.7+units.filter(u=>HEAVY.has(u.type)).length*.12)});
}
/* ---------- per-tick bookkeeping (simulation clock, visual output only) ---------- */
function tick(state,dt,{visible,near,sound,explode,say}){
 // Delayed secondary blasts inside a dying structure.
 sootCount=0;for(const e of state.effects){if(e.kind==='soot')sootCount++;if(e.kind==='turretpop'&&!e.landed&&e.life<.12){e.landed=true;sound('turretland',{x:e.x+e.vx*.3,y:e.y+e.vy*.3});}if(e.kind==='secondary'&&!e.done&&e.life<=.05){e.done=true;e.life=0;explode(e.x,e.y,e.size);sound(e.cook?'cookoff':'secondary',e);if(near(e.x,e.y)>0)shake((e.cook?2.6:1.6)*near(e.x,e.y));}}
 // Burning wrecks keep smoking for their first ~25 s.
 let smokers=0;for(const d of state.decals){if((d.kind!=='unit'&&d.kind!=='building')||d.life<95||INFANTRY.has(d.type))continue;if(++smokers>14)break;d.smokeT=(d.smokeT??Math.random()*.5)-dt;if(d.smokeT<=0){d.smokeT=d.kind==='building'?.45:.7;if(visible(d))pushSoot(state,{kind:'soot',x:d.x+(Math.random()-.5)*.3,y:d.y+(Math.random()-.5)*.3,size:d.kind==='building'?1.3:.75,rise:45+Math.random()*35,life:3+Math.random(),max:4,seed:Math.random()*999,dark:clamp((d.life-95)/25,.35,1)});}}
 // Launch and halt cues for heavy hulls, mech footfalls.
 for(const u of state.units){if(u.hp<=0||INFANTRY.has(u.type)||u.type==='gunship')continue;
  const m=motion.get(u.id)||{moving:false,phase:0};
  if(visible(u)){
   if(HEAVY.has(u.type)&&u.type!=='mech'&&m.moving!==!!u.moving&&!low()){
    if(u.moving){state.effects.push({kind:'groundpuff',x:u.x,y:u.y,angle:u.angle,back:true,life:.7,max:.7,size:u.type==='mcv'||u.type==='harvester'?1.3:1});pushSoot(state,{kind:'soot',x:u.x,y:u.y,size:.42,rise:42,life:1.5,max:1.5,seed:Math.random()*999,dark:1});}
    else if((m.speed||0)>.5){state.effects.push({kind:'groundpuff',x:u.x,y:u.y,angle:u.angle,back:false,life:.6,max:.6,size:u.type==='mcv'||u.type==='harvester'?1.2:.9});if(near(u.x,u.y)>.2)sound('halt',{x:u.x,y:u.y,cls:'heavy',weight:u.type==='tank'?.8:1.1});}
   }
   if(u.type==='mech'&&u.moving){const ph=((u.walk||0)*1.1)%1,prev=m.phase;if((prev<.5&&ph>=.5)||(ph<prev)){const n=near(u.x,u.y);state.decals.push({kind:'stepmark',x:u.x,y:u.y,angle:u.angle||0,side:ph>=.5?1:-1,life:16,max:16});if(n>0){sound('step',{x:u.x,y:u.y,weight:1,team:u.team});shake(.75*n);}}m.phase=ph;}
   if(u.hp<u.maxHp*.62){m.smoke=(m.smoke??0)-dt;if(m.smoke<=0){m.smoke=u.hp<u.maxHp*.25?.3:.55;pushSoot(state,{kind:'soot',x:u.x,y:u.y,size:u.hp<u.maxHp*.25?.7:.5,rise:34,life:1.8,max:1.8,seed:Math.random()*999,dark:1});}}
  }
  m.moving=!!u.moving;m.speed=u.driveSpeed||0;motion.set(u.id,m);
 }
 if(motion.size>400){const alive=new Set(state.units.map(u=>u.id));for(const id of motion.keys())if(!alive.has(id))motion.delete(id);}
 // A local fight is won when at least three enemies fell and the guns have been quiet for a few seconds.
 if(!fight.announced&&fight.kills>=3&&state.time-fight.lastCombat>4.5){fight.announced=true;fight.kills=0;say&&say('clear');}
 if(fight.kills>0&&state.time-fight.lastCombat>30){fight.kills=0;fight.announced=true;}
}
/* ---------- engine bed ---------- */
const ENGINE_CLASS={tank:'heavy',artillery:'heavy',harvester:'heavy',mcv:'heavy',scout:'light',hover:'hover',gunship:'rotor',mech:'walker'};
function engines(state,now,{visible,near,selected,dist}){
 if(now-lastEngineCalc<.12)return null;lastEngineCalc=now;
 const sum={heavy:0,light:0,hover:0,rotor:0,walker:0,legion:0},rev={heavy:0,light:0,hover:0},cnt={heavy:0,light:0,hover:0};
 for(const u of state.units){let cls=ENGINE_CLASS[u.type];if(!cls||u.hp<=0||!visible(u))continue;const n=near(u.x,u.y);if(n<=0)continue;const own=u.team===0&&selected.has(u.id);
  // Legion armour gets its own harsher engine bed so the two sides sound different on the move.
  if(u.army==='legion'&&(cls==='heavy'||cls==='light'))cls='legion';
  const frac=clamp((u.driveSpeed||0)/Math.max(.1,u.speed));
  if(cls==='walker'){sum.walker+=(u.moving?.5+.5*frac:0)*n;continue;}
  const drive=u.moving?.35+.65*frac:cls==='hover'||cls==='rotor'?.45:own?.18:0;sum[cls]+=drive*n*(own?1.25:1);
  if(cls==='heavy'||cls==='light'||cls==='hover'){rev[cls]+=(u.moving?frac:0)*n;cnt[cls]+=n;}}
 const out={};for(const k in sum)out[k]=1-Math.exp(-sum[k]*.75);out.revHeavy=cnt.heavy?rev.heavy/cnt.heavy:0;out.revLight=cnt.light?rev.light/cnt.light:0;out.revHover=cnt.hover?rev.hover/cnt.hover:0;
 // Burning wrecks: heard from a little beyond the screen edge, fading with distance and with the fire.
 let fire=0;for(const d of state.decals){if((d.kind!=='unit'&&d.kind!=='building')||d.life<96||INFANTRY.has(d.type)||!visible(d))continue;const r=dist?dist(d.x,d.y):1;fire+=clamp(1-(r-.6)/1.8)*clamp((d.life-96)/20)*(d.kind==='building'?1.6:1);}
 out.fire=1-Math.exp(-fire*.6);out.ambience=1;const far=state.buildings.filter(b=>b.team===1&&b.hp>0&&visible(b));if(far.length){const b=far[Math.floor(Math.random()*far.length)];out.distantX=b.x;out.distantY=b.y;}
 return out;
}
/* ---------- idle turret life: a slow look-around, never while engaged ---------- */
function aim(e,aimAngle,time){
 if(!TURRET.has(e.type)||reduced)return aimAngle;
 const rec=idle.get(e.id)||{since:time};const busy=e.moving||e.target||(e.attackAt!=null&&e.attackAt>(rec.attack??-1))||(e.order&&e.order.kind!=='guard'&&e.order.kind!=='harvest');
 if(busy){rec.since=time;rec.attack=e.attackAt;}idle.set(e.id,rec);
 const w=clamp((time-rec.since-2.5)/2.2);if(w<=0)return aimAngle;
 if(idle.size>500){idle.clear();}
 return aimAngle+w*(Math.sin(time*.23+e.id*1.7)*.55+Math.sin(time*.61+e.id)*.18);
}
/* ---------- chassis pose: visual-only translate/rotate from the dynamics spring ---------- */
function pose(c,e,time=0,sel=false){
 if(reduced)return;const p=e.pitch||0,a=e.angle||0,ca=Math.cos(a),sa=Math.sin(a);
 // Weight thrown forward dips the nose: the sprite slides a touch along the hull and tilts.
 if(p){c.translate(ca*p*1.3,sa*p*.75+Math.abs(p)*.35);c.rotate(p*.028*(ca>=0?1:-1));}
 // Shoved by an incoming round, then the suspension pulls it back.
 const sh=shoves.get(e.id);if(sh){const age=performance.now()/1000-sh.t,k=Math.exp(-age*8)*Math.cos(age*14);if(age>.7)shoves.delete(e.id);else c.translate(sh.x*k,sh.y*k);}
 // Heavy engines idling: a faint shiver while the crew keeps them running.
 if(HEAVY.has(e.type)&&e.type!=='mech'){if(e.moving)running.set(e.id,time);const last=running.get(e.id);if(!e.moving&&(sel||(last!=null&&time-last<10)))c.translate(Math.sin(time*63+e.id)*.22,Math.cos(time*71+e.id)*.14);}
 // Legion drivers throw their hulls into turns; Dawn crews hold them steady.
 if(e.type==='gunship'||e.type==='hover'){c.rotate((e.bank||0)*(e.type==='gunship'?.075:.035));c.translate(0,(e.pitchDrive||0)*(e.type==='gunship'?1.5:.6));}if(INFANTRY.has(e.type)&&e.moving)c.translate(0,-Math.abs(Math.sin((e.stride||0)*Math.PI))*.7);if(e.turnLean)c.rotate(e.turnLean*(e.army==='legion'?.011:-.004));
 if(running.size>600)running.clear();
}
function damageOverlay(c,e,time){
 if(INFANTRY.has(e.type)||!e.maxHp||e.hp>=e.maxHp*.76)return;
 const severity=1-clamp(e.hp/e.maxHp),a=e.angle||0,ca=Math.cos(a),sa=Math.sin(a),heavy=HEAVY.has(e.type),w=heavy?21:15;
 c.save();c.globalAlpha=Math.min(.88,severity*.95);const count=severity>.65?5:severity>.42?3:1;
 for(let i=0;i<count;i++){const x=(noise(i,e.id)-.5)*w*1.4,y=-11+(noise(i+9,e.id)-.5)*12;
  c.fillStyle='#171712';c.beginPath();c.ellipse(x,y,3+i*.3,1.4+i*.2,(i+e.id)%3,0,TAU);c.fill();seg(c,x-3,y+2,x+2,y,'#a09779',.7,.6);
 }
 if(severity>.55){const side=e.id%2?1:-1,xx=-sa*w*side,yy=ca*w*.42*side-4;seg(c,xx-4,yy-3,xx+3,yy+2,'#161713',3,.9);seg(c,xx+3,yy+2,xx+6,yy+5,'#9b8b69',1,.7);}
 if(e.type==='mech'&&severity>.7){seg(c,-12,3,-17,10,'#242822',3,.9);seg(c,-17,10,-9,12,'#8a8066',1,.7);}
 c.restore();
}
function unitOverlay(c,e,time){
 if(e.stunned>0&&!reduced){c.save();c.globalCompositeOperation='lighter';const air=e.type==='gunship'?-38:0,big=HEAVY.has(e.type)?1.25:1;for(let i=0;i<4;i++){if(Math.sin(time*37+i*2.1+e.id)<-.35)continue;c.beginPath();let a=noise(i+Math.floor(time*14),e.id)*TAU;c.moveTo(Math.cos(a)*22*big,Math.sin(a)*9*big-14+air);for(let j=0;j<6;j++){a+=.45+noise(j+i*4,Math.floor(time*20))*.7;const r=(12+noise(j,i+Math.floor(time*20))*14)*big;c.lineTo(Math.cos(a)*r,Math.sin(a)*r*.42-14-(noise(j+2,i)-.5)*14+air);}c.strokeStyle='#7fd6ff';c.globalAlpha=.35;c.lineWidth=3.2;c.stroke();c.strokeStyle='#e4fbff';c.globalAlpha=.95;c.lineWidth=1.3;c.stroke();}oval(c,0,-14+air,16*big,9*big,'#7fd6ff',.12+.06*Math.sin(time*30));c.restore();}
 if(e.kind==='unit'&&!INFANTRY.has(e.type)&&e.type!=='gunship'&&e.maxHp>0&&e.hp<e.maxHp*.25&&!reduced){c.save();c.globalCompositeOperation='lighter';for(let k=0;k<4;k++){const ph=((time*2.3+k/4+e.id*.13)%1),lr=3.2*(1-ph*.6);tongue(c,-6+Math.sin(time*5+k)*2,-18-ph*14,lr,lr*2.8,ph,e.id+k,ph<.3?'#ffcf7a':ph<.6?'#f2862f':'#a8401c',(1-ph)*.5);}c.restore();}
 c.globalAlpha=1;
}
/* ---------- drawing new effect kinds ---------- */
function draw(c,e,iso){
 const k=e.kind;if(!(k in DRAW))return false;if(k==='secondary')return true;
 const t=clamp(1-e.life/e.max);if(e.delay&&e.max-e.life<e.delay)return true;
 const q=iso(e.x,e.y);c.save();c.translate(q.x,q.y);DRAW[k](c,e,t);c.restore();c.globalAlpha=1;return true;
}
function puff(c,x,y,r,sy,seed,color,alpha){if(alpha<.01)return;c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();for(let j=0;j<14;j++){const a=j/14*TAU,rr=r*(.8+noise(j,seed)*.27+Math.sin(a*3+seed)*.10),xx=x+Math.cos(a)*rr,yy=y+Math.sin(a)*rr*sy;j?c.lineTo(xx,yy):c.moveTo(xx,yy);}c.closePath();c.fill();}
function tongue(c,x,y,w,h,phase,seed,color,alpha){if(alpha<.01||h<.3)return;const wind=Math.sin(phase*3.1+seed)*w*.7;c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.moveTo(x-w,y);c.bezierCurveTo(x-w*.9,y-h*.45,x+w*.45+wind,y-h*.6,x+wind*.6,y-h);c.bezierCurveTo(x+w*.3+wind,y-h*.55,x+w*1.1,y-h*.25,x+w,y);c.closePath();c.fill();}
const DRAW={
 secondary(){},
 soot(c,e,t){const d=e.delay||0,tt=clamp((e.max-e.life-d)/Math.max(.1,e.max-d)),s=e.size||1,x=tt*(10+noise(1,e.seed)*12)*s,y=-tt*(e.rise||50)-6,r=(5+tt*17)*s,dark=e.dark??.7,a=Math.pow(1-tt,1.5)*(.27+.13*dark)*Math.min(1,tt*8+.2);puff(c,x,y,r,.64,e.seed,'#282a24',a);if(!low())puff(c,x-r*.2,y-r*.23,r*.7,.70,e.seed+5,dark>.8?'#36372f':'#4a4a3f',a*.6);},

 ember(c,e,t){
  const x=e.vx*t*14,flight=e.up*t-90*t*t,z=Math.max(0,flight)+(e.lift||0)*(1-t),y=e.vy*t*8-z,col=t<.35?'#ffe3a0':t<.7?'#f19a4f':'#8b4a2c';
  seg(c,x,y,x-e.vx*1.4,y+1.2,col,1.2,(1-t)*.95);
 },
 clod(c,e,t){
  const x=e.vx*t*16,y=e.vy*t*9-Math.sin(t*Math.PI)*e.lift;c.translate(x,y);c.rotate(t*7+e.seed);c.globalAlpha=1-t*.6;c.fillStyle=e.seed%2>1?'#3b3324':'#54482f';c.fillRect(-1.8,-1.3,3.6,2.6);
 },
 metalspark(c,e,t){
  const n=e.blocked?7:5;c.translate(0,-15);for(let i=0;i<n;i++){const a=noise(i,e.seed)*TAU,v=14+noise(i+4,e.seed)*22,x=Math.cos(a)*v*t,y=Math.sin(a)*v*t*.6+18*t*t;seg(c,x,y,x-Math.cos(a)*4,y-Math.sin(a)*2.4,i%2?'#fff1c2':'#ffc673',1,(1-t));}
  if(t<.3)oval(c,0,0,4*(1-t),3*(1-t),'#fff4d0',(1-t/.3)*.9);
 },
 bracering(c,e,t){
  oval(c,0,0,16+t*50,7+t*22,'#7d7258',(1-t)*.5);c.globalAlpha=(1-t)*.7;c.strokeStyle='#d8c49a';c.lineWidth=1.6*(1-t)+.4;c.beginPath();c.ellipse(0,0,12+t*52,5+t*23,0,0,TAU);c.stroke();
  for(let i=0;i<7;i++){const a=noise(i,e.seed)*TAU,l=10+noise(i+3,e.seed)*16;seg(c,Math.cos(a)*6,Math.sin(a)*3,Math.cos(a)*(6+l*Math.min(1,t*4)),Math.sin(a)*(3+l*.45*Math.min(1,t*4)),'#1b1a14',1.2,(1-t)*.8);}
  for(let i=0;i<9;i++){const a=noise(i+9,e.seed)*TAU,r=14+t*34;oval(c,Math.cos(a)*r,Math.sin(a)*r*.45-t*10,4+t*9,2.5+t*5,'#a8986f',(1-t)*.42);}
 },
 selectpulse(c,e,t){
  const s=e.big?30:INFANTRY.has(e.type)?10:22,y=e.air?-38:1;c.globalAlpha=(1-t)*.75;c.strokeStyle='#e6f0b8';c.lineWidth=1.4;c.beginPath();c.ellipse(0,y,s+t*14,(s+t*14)*.5,0,0,TAU);c.stroke();
 },
 turretpop(c,e,t){
  const x=e.vx*t*22,y=e.vy*t*12-Math.sin(t*Math.PI)*58-10;for(let j=1;j<6;j++){const tt=Math.max(0,t-j*.05);oval(c,e.vx*tt*22,e.vy*tt*12-Math.sin(tt*Math.PI)*58-10,2+j*1.4,1.6+j,'#2a2924',(1-t)*.3*(1-j/6));}
  c.translate(x,y);c.rotate(t*9+e.seed);c.globalAlpha=1;c.fillStyle='#3a3b33';c.fillRect(-6,-3.5,12,7);c.fillStyle=e.army==='legion'?'#5a2a22':'#5a5236';c.fillRect(-4,-2,8,4);c.fillStyle='#24241f';c.fillRect(4,-1,9,2);
  if(t<.5)oval(c,0,0,5,4,'#ff9a4a',(.5-t)*1.2);
 },
 pall(c,e,t){
  const age=e.max-e.life,fadeIn=Math.min(1,age/1.4),fadeOut=t>.55?(1-t)/.45:1,a=.13*fadeIn*fadeOut,s=(e.size||1)*(1+t*.7);if(a<=.005)return;
  for(let i=0;i<3;i++){const ox=(noise(i,e.seed)-.5)*50*s+t*46+i*14,oy=-30-t*34-i*9+(noise(i+3,e.seed)-.5)*12;oval(c,ox,oy,(46+i*12)*s,(20+i*5)*s,i===1?'#2b2a25':'#1f1e1a',a*(1-i*.18));}
 },
 settle(c,e,t){const s=e.size||1,a=Math.pow(1-t,2)*.22;oval(c,0,4+t*6,(64+t*30)*s,(24+t*9)*s,'#8f7f60',a);oval(c,10*s,t*4,(36+t*18)*s,(13+t*5)*s,'#a39272',a*.6);},
 dustwave(c,e,t){
  const s=e.size||1,r=(24+t*98)*s,count=low()?7:11,seed=e.seed??e.x*17+e.y*23;
  for(let i=0;i<count;i++){const a=i/count*TAU+noise(i,seed)*.45,rr=r*(.75+noise(i+3,seed)*.35),w=(7+t*15)*s*(.65+noise(i+9,seed)*.5),x=Math.cos(a)*rr,y=Math.sin(a)*rr*.45-t*(4+noise(i+1,seed)*8);puff(c,x,y,w,.44,seed+i,i%2?'#88795b':'#6f6853',Math.pow(1-t,1.6)*.22);}
 },
 blastdust(c,e,t){
  const a=e.angle||0,ca=Math.cos(a),sa=Math.sin(a)*.58,s=e.big?1.4:1,seed=e.seed??e.x*17+e.y*23,count=low()?2:4;
  for(let i=0;i<count;i++){const off=(20+t*(9+noise(i,seed)*13))*s,side=(i-(count-1)*.5)*8*s*(.65+noise(i+5,seed)*.5),x=ca*off-sa*side*1.4,y=sa*off+ca*side*.45-t*(3+noise(i+3,seed)*5),r=(2+t*10)*s*(.7+noise(i+9,seed)*.5);puff(c,x,y,r,.4,seed+i,'#a18f6c',Math.pow(1-t,1.6)*.22);}
 },
 spurt(c,e,t){const h=6+noise(1,e.seed)*7;seg(c,0,0,(noise(2,e.seed)-.5)*3,-h*Math.sin(Math.min(1,t*2.5)*Math.PI/2),'#a8956c',1.4,(1-t)*.8);oval(c,0,0,1.5+t*4,.8+t*1.6,'#9d8a63',(1-t)*.5);},
 tinkspark(c,e,t){c.translate(0,-14);for(let i=0;i<3;i++){const a=noise(i,e.seed)*TAU,v=8+noise(i+3,e.seed)*10;seg(c,Math.cos(a)*v*t,Math.sin(a)*v*t*.6,Math.cos(a)*v*t-Math.cos(a)*2.5,Math.sin(a)*v*t*.6-Math.sin(a)*1.5,'#fff0c0',.8,1-t);}},
 groundpuff(c,e,t){
  const a=e.angle||0,dir=e.back?-1:1,s=e.size||1,ca=Math.cos(a)*dir,sa=Math.sin(a)*dir*.58;
  for(let i=0;i<4;i++){const off=(e.back?18:20)*s+t*(e.back?14:10),side=(i-1.5)*6*s,x=ca*off-sa*side*1.6,y=sa*off+ca*side*.5;puff(c,x,y-t*(4+noise(i,e.x)*4),(3+t*9)*s,.45,e.x*17+e.y*23+i,'#9a8968',Math.pow(1-t,1.5)*.24);}
 }
};
/* ---------- decals ---------- */
const scorchCache=[];let emberCache=null;
function scorchSprite(v){if(scorchCache[v])return scorchCache[v];const cv=document.createElement('canvas');cv.width=96;cv.height=48;const c=cv.getContext('2d');c.translate(48,24);const g=c.createRadialGradient(0,0,0,0,0,44);g.addColorStop(0,'#0c0b08');g.addColorStop(.55,'#17150fcc');g.addColorStop(1,'#1b190f00');c.fillStyle=g;c.scale(1,.5);c.beginPath();for(let i=0;i<12;i++){const ang=i/12*TAU,rr=44*(.75+noise(i,v*37+5)*.35);i?c.lineTo(Math.cos(ang)*rr,Math.sin(ang)*rr):c.moveTo(Math.cos(ang)*rr,Math.sin(ang)*rr);}c.closePath();c.fill();
 c.fillStyle='#0a0907';for(let i=0;i<9;i++){const ang=noise(i+20,v)*TAU,rr=20+noise(i+30,v)*26;c.beginPath();c.ellipse(Math.cos(ang)*rr,Math.sin(ang)*rr,2+noise(i,v)*3,1.5+noise(i+1,v)*2,0,0,TAU);c.globalAlpha=.5;c.fill();}
 scorchCache[v]=cv;return cv;}
function emberSprite(){if(emberCache)return emberCache;const cv=document.createElement('canvas');cv.width=40;cv.height=24;const c=cv.getContext('2d');const h=c.createRadialGradient(20,12,0,20,12,18);h.addColorStop(0,'#ffb35e');h.addColorStop(1,'#a3401000');c.fillStyle=h;c.fillRect(0,0,40,24);emberCache=cv;return cv;}
function decal(c,d,time){
 if(d.kind==='scorch'){const r=(d.r||1),a=Math.min(.62,d.life/(d.max||55)*.9),img=scorchSprite(Math.floor(d.seed||0)%4);c.globalAlpha=a;c.drawImage(img,-24*r,-12*r,48*r,24*r);
  const age=(d.max||55)-d.life;if(age<2.2){c.globalAlpha=(1-age/2.2)*.7;c.drawImage(emberSprite(),-10*r,-6*r,20*r,12*r);}
  return true;}
 if(d.kind==='stepmark'){const a=Math.min(.45,d.life/(d.max||16)*.6),ca=Math.cos(d.angle),sa=Math.sin(d.angle)*.58,px=-sa*7*d.side*1.5,py=ca*7*d.side*.5;c.globalAlpha=a;c.fillStyle='#16140e';c.beginPath();c.ellipse(px,py,5,2.3,0,0,TAU);c.fill();c.fillStyle='#2a261b';c.beginPath();c.ellipse(px+ca*4,py+sa*4,2.2,1.2,0,0,TAU);c.fill();return true;}
 return false;
}
function polyWreck(c,p,color){c.fillStyle=color;c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
function wreckFire(c,d,time){
 if((d.kind!=='unit'&&d.kind!=='building')||INFANTRY.has(d.type))return false;
 if(d.kind==='unit'&&!INFANTRY.has(d.type)){
  c.save();c.rotate((d.angle||0)*.12);const t=d.type;c.globalAlpha=Math.min(.9,d.life/35);
  if(t==='mech'){seg(c,-17,2,2,-5,'#191d18',6);seg(c,2,-5,20,5,'#20251f',5);seg(c,20,5,25,3,'#726953',1.5);}
  else if(t==='hover'){polyWreck(c,[[-19,1],[-8,-7],[11,-6],[20,2],[0,9]],'#232b28');seg(c,-14,0,12,3,'#676659',1);}
  else if(t==='gunship'){seg(c,-26,0,19,6,'#232822',4);seg(c,-10,9,7,-12,'#353c32',4);}
  else{for(const side of [-1,1]){const y=side*6+1;seg(c,-17,y,14,y+side*2,'#161b16',4);for(let i=0;i<4;i++)seg(c,-13+i*7,y-1,-11+i*7,y+2,'#5c5a49',1);}}
  c.restore();
 }
 if(d.life<88)return true;
 // Flame tongues on a fresh wreck, then a slow ember glow. Drawn at ground level over the hulk.
 if((d.kind!=='unit'&&d.kind!=='building')||INFANTRY.has(d.type))return false;const b=d.kind==='building',burn=clamp((d.life-100)/20),glow=clamp((d.life-88)/32),seed=(d.x*13+d.y*7)%10;
 const n=b?5:3;for(let i=0;i<n;i++){const x=(noise(i,seed)-.5)*(b?60:24),y=(noise(i+5,seed)-.5)*(b?20:9)-(b?14:9),f=Math.sin(time*11+i*2.3+seed)*.5+.5,g=Math.sin(time*17.3+i*1.7)*.5+.5,h=(b?17:10)*(.55+f*.55)*burn*(.7+noise(i+11,seed)*.5),w=(b?5:3.2)*(.8+g*.3),sway=Math.sin(time*6+i*1.9+seed)*w*.45;
  oval(c,x,y+1,w*1.9,w*.8,'#ff8a3d',glow*.4*(.7+f*.3));
  if(burn>0){const licks=low()?2:4;c.globalCompositeOperation='lighter';for(let k=0;k<licks;k++){const ph=((time*(1.9+noise(i+k,seed)*.8)+k/licks+i*.31)%1+1)%1,ly=y-ph*h*1.35,lr=w*(.62-ph*.42),lx=x+sway*ph*1.6+(noise(k+i*7,seed)-.5)*w*1.1;
    const col=ph<.25?'#ffcf7a':ph<.55?'#f2862f':ph<.8?'#b8421f':'#5a2414';tongue(c,lx,ly,lr,lr*(2.5+noise(k,seed)*1.4),ph,seed+k,col,(1-ph)*.55*burn);}
   oval(c,x,y-2,w*.45,w*.7,'#ffd99a',.3*burn*(.6+f*.4));c.globalCompositeOperation='source-over';
   if(!low()&&g>.7){c.globalAlpha=burn*.8;c.fillStyle='#ffe2a0';c.fillRect(x+sway*1.4,y-h*(1.25+g*.3),1.2,1.2);}}}
 c.globalAlpha=1;return true;
}
/* ---------- industrial life on working structures ---------- */
function building(c,e,time,working,size=2){
 if(reduced)return;const seed=e.id||1;
 if(e.type==='factory'&&working){const ph=(time*2.8+seed*.3)%1,slot=Math.floor(time*2.8+seed);if(ph<.4){const x=(noise(slot,seed)-.5)*size*22,y=-14-noise(slot+7,seed)*16,k=(.4-ph)/.4,fl=.6+.4*Math.sin(time*90);c.save();c.globalCompositeOperation='lighter';oval(c,x,y,12,8,'#8fd2ff',.28*k*fl);oval(c,x,y,4.5,3.4,'#f2fbff',.95*k*fl);for(let i=0;i<7;i++){const a=noise(i+slot,seed)*Math.PI*1.2-Math.PI*.1,v=6+ph*48,gy=ph*ph*60;seg(c,x+Math.cos(a)*v*.45,y+Math.sin(a)*v*.22+gy,x+Math.cos(a)*v*.45-Math.cos(a)*3,y+Math.sin(a)*v*.22+gy-2.2,i%2?'#ffe6a8':'#fff6d8',1,k);}c.restore();}}
 if(e.type==='refinery'&&working){for(let j=0;j<3;j++){const ph=((time*.55+j/3+seed*.1)%1);puff(c,-18+ph*8,-46-ph*30,4+ph*10,.7,seed+j,'#c4c8bb',(1-ph)*.18);}}
 if(e.type==='power'){const ph=(time*.9+seed*.37)%3.2;if(ph<.12){c.save();c.globalCompositeOperation='lighter';seg(c,8,-58,14+Math.sin(time*80)*3,-68,'#c8f0ff',1.2,.8);seg(c,14,-68,10,-74,'#c8f0ff',.9,.6);c.restore();}}
 c.globalAlpha=1;
}
/* ---------- contaminated ground: spores lifting off crystal fields ---------- */
function ambient(c,crystals,iso,time,show){
 if(reduced||!crystals)return;const cap=low()?24:quality==='balanced'?48:80;let n=0;
 for(const cr of crystals){if(n>=cap)break;if(!show(cr))continue;const s=(cr.x*31+cr.y*17)%97;
  const cycle=((time*.22+s*.071)%1),q=iso(cr.x,cr.y),drift=Math.sin(time*.7+s)*5;n++;
  oval(c,q.x+drift+(noise(1,s)-.5)*26,q.y-6-cycle*34,1.1+cycle*.6,1,'#b7f08a',(1-cycle)*.38*Math.min(1,cycle*5));
  if(!low()&&s%3===0)oval(c,q.x+(noise(2,s)-.5)*30,q.y-2,14+Math.sin(time*1.3+s)*4,6,'#8fd46a',.05+Math.sin(time*1.1+s)*.02);
  // Now and then a crystal flares, as if the field were breathing.
  if(s%7===0){const f=((time*.17+s*.13)%1);if(f<.06){c.save();c.globalCompositeOperation='lighter';oval(c,q.x,q.y-10,9,7,'#c9ff9a',(.06-f)*6);c.restore();}}}
 c.globalAlpha=1;
}
function reset(){idle.clear();motion.clear();shoves.clear();running.clear();kills.length=0;volley.length=0;shakeAmp=0;shakePhase=0;flash=0;sootCount=0;lastEngineCalc=-1;fight.kills=0;fight.lastCombat=-99;fight.announced=true;kill.last=-9;fired.last=-9;}
window.AshFeel={reset,engineClass:t=>ENGINE_CLASS[t]||(INFANTRY.has(t)?'infantry':null),configure,shake,flashScreen,frame,offset,overlay,impact,death,kill,fired,hit,spurts,brace,selected,ordered,tick,engines,aim,pose,unitOverlay,damageOverlay,building,draw,decal,wreckFire,ambient,version:12};
})();

