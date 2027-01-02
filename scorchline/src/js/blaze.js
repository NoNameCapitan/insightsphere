/* SCORCHLINE / Blaze. What a battle leaves on the ground and in the air: burning patches, smoke screens, the wind that
   carries them, electric shock and field welding. Rules run on the fixed step and live in the save; view() only draws. */
window.Blaze=(()=>{
 'use strict';
 const CAP={fires:96,smokes:16},STEP=.25,OWN=.3,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),num=Number.isFinite;
 const SPREAD={reach:1.08,after:1.1,rest:10,share:.55,gens:2},JOLT={guard:9,weak:.25};
 const air=u=>u.type==='gunship',near=(a,b,r)=>{const x=a.x-b.x,y=a.y-b.y;return Math.abs(x)<r&&Math.abs(y)<r&&x*x+y*y<r*r};
 ScorchPacks.add({id:'blaze',api:1,revision:1,flights:{
  cinder:{shape:'shell',speed:11,arc:46,trail:.05,radius:.95,time:.2,glow:1.3},
  squall:{shape:'rocket',speed:9.5,arc:88,trail:.11,radius:.9,time:.22,glow:.9},
  longshot:{shape:'bullet',speed:42,arc:1,trail:.05,radius:1.05,time:.09,glow:1.2},
  bastion:{shape:'bullet',speed:19,arc:3,trail:.07,radius:.95,time:.12,glow:1},
  warden:{shape:'bullet',speed:46,arc:.9,trail:.032,radius:.25,time:.079,glow:.25},
  torch:{shape:'bullet',speed:40,arc:1.2,trail:.05,radius:.27,time:.085,glow:.6},
  marker:{shape:'bullet',speed:54,arc:.5,trail:.04,radius:.26,time:.07,glow:.4},
  grenade:{shape:'shell',speed:6.5,arc:30,trail:.04,radius:.5,time:.35,glow:.6}
 }});

 // ---- Wind -----------------------------------------------------------------
 // Cells per second. It swings slowly round the south-west and is the same for rules, particles and smoke on the plain canvas.
 const wind=s=>{const t=s?.time||0,a=-.39+.44*Math.sin(t/53)+.17*Math.sin(t/17+1),k=.33+.09*Math.sin(t/11);return {x:Math.cos(a)*k,y:Math.sin(a)*k}};

 // ---- Burning ground -------------------------------------------------------
 // Fire holds longer where a shell or a tread has broken the ground: loose soil soaks up the fuel.
 const broken=(s,x,y)=>!!s.ruts?.some(r=>r.end>s.time&&r.x!=null&&Math.hypot(r.x-x,r.y-y)<(r.s||.9)*.8);
 function kindle(s,x,y,o){
  const n=s.mapSize,i=Math.round(y)*n+Math.round(x);if(!(x>.5&&y>.5&&x<n-1.5&&y<n-1.5)||s.tiles[i]===2)return null;
  const list=s.fires??=[],life=o.life*(broken(s,x,y)?1.45:1);
  for(const f of list)if(f.team===o.team&&f.end>s.time&&Math.hypot(f.x-x,f.y-y)<Math.min(f.r,o.r)*.6){f.end=Math.max(f.end,s.time+life);f.power=Math.max(f.power,o.power);f.r=Math.max(f.r,o.r);return f}
  if(list.length>=CAP.fires)list.shift();
  const f={x,y,r:o.r,at:s.time,end:s.time+life,power:o.power,team:o.team,army:o.army||'legion'};list.push(f);return f;
 }
 // Share of its strength a patch still has: it flares up, burns, and dies down over the last third.
 const heat=(s,f)=>clamp((f.end-s.time)/Math.max(.6,(f.end-f.at)*.34))*clamp((s.time-f.at)*5+.3);
 const on=(s,x,y,pad=0)=>s.fires?.find(f=>f.end>s.time&&Math.hypot(f.x-x,f.y-y)<f.r+pad)||null;
 // Drops of fuel (radius under LOW) burn boots, not armour: they never set a hull alight, or a burning tank would feed its own fire for ever.
 const LOW=.4;
 function scorch(s,u,f,step,api){
  if(air(u))return;const foot=Arms.foot(u.type),own=u.team===f.team,k=heat(s,f);
  const hurt=f.power*k*step*(own?OWN:1)*(foot?Drill.flammable(u):(u.type==='hover'?.35:.8*Arms.dry(u))*(f.r<LOW?.3:1));api.damage(u,hurt,{type:'fire',team:f.team,army:f.army,x:f.x,y:f.y},true);if(u.hp<=0)return;
  if(foot){
   if(!own)Arms.scare(s,u,.5*step);
   // Nobody lies in a fire: a squad without orders steps out of it by itself.
   if(!u.moving&&!Drill.rooted(u)){const dx=u.x-f.x||.1,dy=u.y-f.y||.1,d=Math.hypot(dx,dy);u.shoveX=clamp((u.shoveX||0)+dx/d*.9,-2,2);u.shoveY=clamp((u.shoveY||0)+dy/d*.9,-2,2)}
  }else if(!own&&f.r>=LOW)light(s,u,u.maxHp*.0058,2.4,f.team);
 }
 // A hull that already burns only burns longer.
 function light(s,u,rate,time,team,gen=0){
  if(Arms.foot(u.type)||air(u)||u.hp<=0)return false;const fresh=!Arms.burning(s,u);
  if(fresh){u.burn=Math.min(rate,u.maxHp*.022);u.burnEnd=s.time+time;u.burnTeam=team;u.litAt=s.time;u.burnGen=gen}else u.burnEnd=Math.max(u.burnEnd,s.time+time);
  return fresh;
 }
 // Fire jumps from hull to hull when they stand track to track, twice at most and weaker each time.
 function spread(s,api){
  for(const u of s.units){
   if(u.hp<=0||!Arms.burning(s,u))continue;
   if(u.moving&&s.time-(u.dripAt??-9)>1.2){u.dripAt=s.time;kindle(s,u.x,u.y,{r:.34,life:2.6,power:5,team:u.burnTeam??2,army:'legion'})}
   if((u.burnGen||0)>=SPREAD.gens||s.time-(u.litAt??s.time)<SPREAD.after)continue;
   for(const v of s.units){
    if(v===u||v.hp<=0||Arms.foot(v.type)||air(v)||!near(u,v,SPREAD.reach)||Arms.burning(s,v)||s.time-(v.singedAt??-99)<SPREAD.rest)continue;
    v.singedAt=s.time;if(light(s,v,u.burn*SPREAD.share,2.8,u.burnTeam??2,(u.burnGen||0)+1)){s.effects.push({kind:'ignite',x:v.x,y:v.y,life:.6,max:.6,seed:v.id},{kind:'leap',x:v.x,y:v.y,fx:u.x,fy:u.y,life:.7,max:.7,seed:v.id});api?.cue?.('leap',v,.9)}
   }
  }
 }

 // ---- Smoke ----------------------------------------------------------------
 function screen(s,x,y,o){const list=s.smokes??=[];if(list.length>=CAP.smokes)list.shift();const q={x,y,r:o.r,at:s.time,end:s.time+o.life,team:o.team};list.push(q);return q}
 const thick=(s,q)=>clamp((s.time-q.at)*1.4)*clamp((q.end-s.time)/2.5);
 // Does a screen stand between two points? Gunners lose whoever is behind it unless they are almost on top of him.
 function veiled(s,a,b){
  if(!s.smokes?.length)return false;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d<2)return false;
  for(const q of s.smokes){const r=q.r*.82;if(thick(s,q)<.45)continue;const t=clamp(((q.x-a.x)*dx+(q.y-a.y)*dy)/(d*d)),x=a.x+dx*t-q.x,y=a.y+dy*t-q.y;if(x*x+y*y<r*r)return true}
  return false;
 }

 // ---- Electric shock -------------------------------------------------------
 // Engines and guns die for a moment. Crews reset the breakers: a second shock soon after the first hardly bites.
 function jolt(s,e,time,from){
  if(!e||e.hp<=0||e.kind==='node'||e.kind==='unit'&&Arms.foot(e.type)||e.kind==='building'&&!['turret','coil','radar'].includes(e.type))return 0;
  const k=s.time<(e.joltGuard||0)?JOLT.weak:1,t=time*k*(e.kind==='building'?.6:AshDoctrine.mass(e.type)>=8?.75:1);
  e.stunned=Math.max(e.stunned||0,t);e.joltAt=s.time;e.joltFor=e.stunned;if(k===1)e.joltGuard=s.time+t+JOLT.guard;
  s.effects.push({kind:'jolt',x:e.x,y:e.y,life:.5,max:.5,seed:e.id,fx:from?.x,fy:from?.y});return t;
 }

 // ---- Field welding --------------------------------------------------------
 // The seam is drawn from weldAt and weldBy, so a welder at work costs no list of effects.
 function mend(s,e,amount,by,douse=false){
  if(!e||e.hp<=0)return 0;const was=e.hp;if(!(s.time-(e.weldAt??-9)<2.5))e.mendFrom=was/e.maxHp;e.hp=Math.min(e.maxHp,e.hp+amount);
  // Whole again after a real repair: worth a word to the eye and the ear.
  if(was<e.maxHp&&e.hp>=e.maxHp&&e.mendFrom<.8){e.mendFrom=1;s.effects.push({kind:'whole',x:e.x,y:e.y,r:e.kind==='building'?1.6:.9,life:.9,max:.9,id:e.id})}
  if(douse&&e.burn){e.burn=0;e.burnEnd=0}
  e.weldAt=s.time;e.weldBy=by?.id??null;if(by&&by!==e)by.workAt=s.time;return e.hp-was;
 }

 // ---- Fixed step -----------------------------------------------------------
 function tick(s,dt,api){
  const w=wind(s),smokes=s.smokes??=[],fires=s.fires??=[];
  if(smokes.length){for(const q of smokes){q.x+=w.x*dt*.75;q.y+=w.y*dt*.75;q.r+=dt*.035}if(smokes.some(q=>q.end<=s.time))s.smokes=smokes.filter(q=>q.end>s.time)}
  s.blazeT=(s.blazeT||0)+dt;if(s.blazeT<STEP)return;const step=s.blazeT;s.blazeT=0;
  spread(s,api);if(!fires.length)return;if(fires.some(f=>f.end<=s.time))s.fires=fires.filter(f=>f.end>s.time);
  for(const u of s.units){
   if(u.hp<=0||u.evacuated||u.landing>s.time)continue;let best=null,top=0;
   for(const f of s.fires)if(near(u,f,f.r+.12)){const k=f.power*heat(s,f)*(f.team===u.team?OWN:1);if(k>top){top=k;best=f}}
   if(best)scorch(s,u,best,step,api);
  }
  Drill.fire(s,s.fires,step,api);
  for(const b of s.buildings)for(const f of s.fires)if(b.hp>0&&b.team!==f.team&&near(b,f,api.size(b)*.55+f.r)){api.damage(b,f.power*.55*heat(s,f)*step,{type:'fire',team:f.team,army:f.army},true);break}
 }
 const LIMITS={fires:f=>num(f?.x+f?.y+f?.r+f?.at+f?.end+f?.power)&&f.r>0&&f.r<4&&f.power>=0&&f.power<60&&f.end-f.at<40,smokes:q=>num(q?.x+q?.y+q?.r+q?.at+q?.end)&&q.r>0&&q.r<6&&q.end-q.at<60};
 const NUMBERS=['litAt','burnGen','dripAt','singedAt','joltAt','joltGuard','joltFor','mendFrom','weldAt','workAt'];
 function restore(s){
  for(const k of ['fires','smokes'])s[k]=(Array.isArray(s[k])?s[k]:[]).filter(q=>LIMITS[k](q)&&q.end>s.time&&q.at<=s.time+.1).slice(-CAP[k]).map(q=>({...q,team:num(q.team)?q.team:2}));
  if(!num(s.blazeT)||s.blazeT<0||s.blazeT>1)s.blazeT=0;
  for(const e of [...s.units||[],...s.buildings||[]]){for(const k of NUMBERS)if(k in e&&(!num(e[k])||e[k]>s.time+30))delete e[k];if('weldBy'in e&&!num(e.weldBy))delete e.weldBy}
 }

 // ---- Pictures -------------------------------------------------------------
 const BUDGET={high:60,balanced:38,low:16};
 // Where the wind carries smoke on the screen, in pixels a second.
 const gust={x:13,y:2};
 // Charred ground and the glow on it lie under everything that stands.
 function ground(c,s,iso,seen,inFrame,o){
  const w=wind(s);gust.x=o.reduced?0:(w.x-w.y)*36;gust.y=o.reduced?0:(w.x+w.y)*18;
  let left=BUDGET[o.quality]??38;
  for(const f of s.fires||[]){
   if(left--<=0)break;if(f.end<=s.time||!seen(f.x,f.y))continue;const p=iso(f.x,f.y);if(!inFrame(p.x,p.y,70))continue;
   const k=heat(s,f),r=f.r*30*1.25;c.save();c.translate(p.x,p.y);c.scale(1,.5);
   let g=c.createRadialGradient(0,0,r*.15,0,0,r);g.addColorStop(0,'rgba(18,12,8,'+(.55*Math.min(1,(s.time-f.at)*2))+')');g.addColorStop(.7,'rgba(26,17,10,.28)');g.addColorStop(1,'rgba(26,17,10,0)');c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);
   const beat=.82+.18*Math.sin(o.t*9+f.x*7);c.globalCompositeOperation='lighter';g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'rgba(255,140,46,'+(.34*k*beat)+')');g.addColorStop(1,'rgba(200,60,12,0)');c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
  }
 }
 const TONGUES=[[0,0],[.52,.18],[-.46,.3],[.14,-.5],[-.3,-.42],[.44,-.34]];
 function flames(c,s,iso,seen,o){
  let left=BUDGET[o.quality]??38;const live=Swarm.live&&!o.reduced;
  for(const f of s.fires||[]){
   if(left--<=0)break;if(f.end<=s.time||!seen(f.x,f.y))continue;const p=iso(f.x,f.y);if(!o.inFrame(p.x,p.y,80))continue;const k=heat(s,f);if(k<.05)continue;
   const n=f.r>.8?o.quality==='low'?3:6:f.r>.5?3:1;o.light?.(f.x,f.y,10,34+52*f.r,'#ff8f3c',.34*k);
   for(let i=0;i<n;i++){const x=f.x+TONGUES[i][0]*f.r,y=f.y+TONGUES[i][1]*f.r,h=(f.r>.5?15:9)*(.65+.35*k)*(1-.09*i);
    if(live)Swarm.flame(x,y,1,h,k*(n>1?.5:.62),n>3?.45:.7);else{const q=iso(x,y);c.save();c.translate(q.x,q.y);Warpaint.flame(c,o.t,f.x*9+i*5,h/15*k,o.reduced);c.restore()}}
  }
 }
 let puff=null;
 const cloud=()=>{if(puff)return puff;puff=document.createElement('canvas');puff.width=puff.height=96;const g=puff.getContext('2d');for(let i=0;i<9;i++){const a=i*2.4,x=48+Math.cos(a)*i*2.6,y=48+Math.sin(a)*i*2.6,r=30-i*.9,q=g.createRadialGradient(x,y,1,x,y,r);q.addColorStop(0,'rgba(206,204,192,.34)');q.addColorStop(.6,'rgba(182,180,168,.2)');q.addColorStop(1,'rgba(170,168,156,0)');g.fillStyle=q;g.fillRect(0,0,96,96)}return puff};
 const SMOKE=[.80,.79,.74];
 function smoke(c,s,iso,seen,o){
  for(const q of s.smokes||[]){
   if(q.end<=s.time||!seen(q.x,q.y))continue;const p=iso(q.x,q.y);if(!o.inFrame(p.x,p.y,110))continue;const k=thick(s,q);
   if(Swarm.live&&!o.reduced){for(let i=0;i<3;i++){const a=o.t*.7+i*2.1+q.x,r=q.r*(.25+.55*((i*.37+o.t*.31)%1));Swarm.column(q.x+Math.cos(a)*r,q.y+Math.sin(a)*r,3,SMOKE,26+q.r*7,5*k,.62)}}
   const n=o.quality==='low'?5:9;c.save();c.globalAlpha=k*(Swarm.live&&!o.reduced?.34:.8);
   for(let i=0;i<n;i++){const a=i*2.4+q.at,r=q.r*30*.62*Math.sqrt(i/n),x=p.x+Math.cos(a)*r*1.25+Math.sin(o.t*.5+i)*3*(o.reduced?0:1),y=p.y+Math.sin(a)*r*.62-10-(i%3)*6,w=q.r*(30+i%4*5);c.drawImage(cloud(),x-w,y-w*.72,2*w,1.44*w)}
   c.restore();
  }
 }
 // Mist lies in the hollows. The GPU stage has a volume of its own; the plain canvas gets a few slow banks.
 const MIST={high:16,balanced:10,low:5};let hollows=null,hollowKey='';
 function lowland(s,n){
  const key=(s.theatre||'')+':'+n+':'+(s.mission?.id||'')+':'+(s.seed??'');if(key===hollowKey)return hollows;hollowKey=key;hollows=[];
  const H=Ridge.height,step=n>70?7:6;for(let y=4;y<n-3;y+=step)for(let x=4;x<n-3;x+=step){const jx=x+(x*7+y*13)%5-2,jy=y+(x*11+y*3)%5-2,h=H(jx,jy),rim=(H(jx+6,jy)+H(jx-6,jy)+H(jx,jy+6)+H(jx,jy-6))/4;if(rim-h>3||h<4&&(x*31+y*17)%4===0)hollows.push({x:jx,y:jy,k:Math.min(1,.45+(rim-h)/26),q:(x*5+y*9)%17})}
  return hollows;
 }
 function mist(c,s,iso,seen,o,n){
  if(o.reduced)return 0;let left=MIST[o.quality]??10,count=0;const im=cloud();c.save();
  for(const q of lowland(s,n)){
   if(!left)break;const t=(o.t*.05+q.q*.13)%1,x=q.x+gust.x*.05*(t-.5)*4,y=q.y+gust.y*.05*(t-.5)*4;if(!seen(q.x,q.y))continue;const p=iso(x,y);if(!o.inFrame(p.x,p.y,170))continue;
   left--;count++;c.globalAlpha=Math.sin(t*Math.PI)*.30*q.k;c.drawImage(im,p.x-135,p.y-44,270,82);
  }
  c.restore();return count;
 }
 // A welder's arc: a stream of sparks at the seam and a pale beam from whoever holds the torch.
 function weld(c,s,e,iso,t,o){
  if(!(s.time-(e.weldAt??-9)<.22))return;const p=iso(e.x,e.y),by=e.weldBy!=null&&e.weldBy!==e.id?o.entity(e.weldBy):null,r=Arms.foot(e.type)?4:13;
  const a=Math.floor(t*7)*2.4+e.id,x=p.x+Math.cos(a)*r,y=p.y-9+Math.sin(a)*r*.5,hot=.55+.45*Math.sin(t*47+e.id);
  if(by){const m=by.kind==='unit'&&AshModels.turreted(by.type)?AshModels.muzzle(by.type,by.army||'dawn',by.aimAngle??by.angle,0):null,q=iso(by.x,by.y),bx=q.x+(m?m.x:0),by_=q.y+(m?m.y-m.height:-14);c.save();c.globalCompositeOperation='lighter';c.lineCap='round';for(const [w,al] of [[4.5,.13],[1.3,.5]]){c.globalAlpha=al*(.6+.4*hot);c.strokeStyle='#bfe9ff';c.lineWidth=w;c.beginPath();c.moveTo(bx,by_);c.quadraticCurveTo((bx+x)/2,Math.min(by_,y)-7,x,y);c.stroke()}c.restore()}
  o.light?.(e.x,e.y,12,30,'#bfe4ff',.3*hot);
  if(Swarm.live&&!o.reduced){const q=Swarm.dt*26;for(let i=Math.floor(q)+(Math.random()<q%1?1:0);i--;)Swarm.spark(e.x+(x-p.x)/60,e.y-(x-p.x)/60,Ridge.height(e.x,e.y)+12,1.2,34,.45,Math.random()<.4)}
  else if(!o.reduced){c.save();c.globalCompositeOperation='lighter';c.strokeStyle='#ffe6b0';c.lineWidth=1;for(let i=0;i<(o.quality==='low'?3:6);i++){const u=(t*3+i*.19)%1,b=i*2.4+Math.floor(t*3+i*.19);c.globalAlpha=(1-u)*.9;const sx=x+Math.cos(b)*u*13,sy=y+Math.sin(b)*u*5-Math.sin(u*Math.PI)*8;c.beginPath();c.moveTo(sx,sy);c.lineTo(sx+Math.cos(b)*2.4,sy+1.6);c.stroke()}c.restore()}
  // Now and then the seam spits: a fan of long sparks that fall and bounce.
  const spit=(t*.9+e.id*.37)%1;if(!o.reduced&&o.quality!=='low'&&spit<.42){const u=spit/.42;c.save();c.globalCompositeOperation='lighter';c.lineWidth=1.3;for(let i=0;i<8;i++){const b=i*.79+e.id,v=14+i%3*7,px=x+Math.cos(b)*v*u,fall=-24*u+34*u*u,py=y+Math.sin(b)*v*.4*u+(fall>6?6-(fall-6)*.5:fall);c.globalAlpha=(1-u)*.95;c.strokeStyle=i%2?'#ffd27a':'#fff4d8';c.beginPath();c.moveTo(px,py);c.lineTo(px-Math.cos(b)*3.4,py+3.2*(1-2*u));c.stroke()}c.restore()}
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.6*hot;const g=c.createRadialGradient(x,y,0,x,y,16);g.addColorStop(0,'#ffffff');g.addColorStop(.16,'#d9f1ff');g.addColorStop(.38,'#9fd8ff66');g.addColorStop(1,'#9fd8ff00');c.fillStyle=g;c.fillRect(x-16,y-16,32,32);c.restore();
 }
 // Crooked lines between two screen points: the same seed gives the same bolt for a few frames.
 function bolt(c,x0,y0,x1,y1,seed,color,width=1.2,bend=.16){
  const n=6,d=Math.hypot(x1-x0,y1-y0)||1,nx=-(y1-y0)/d,ny=(x1-x0)/d;c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x0,y0);
  for(let i=1;i<n;i++){const k=i/n,q=(Math.sin(seed*91.7+i*47.3)*43758.5%1)*d*bend;c.lineTo(x0+(x1-x0)*k+nx*q,y0+(y1-y0)*k+ny*q)}c.lineTo(x1,y1);c.stroke();
 }
 // Lightning crawls over a dead hull until its engine starts again.
 function dead(c,e,t,o){
  if(!(e.stunned>0))return;
  // How long it will stand like this: a ring that runs out.
  if(e.joltFor>1){const k=clamp(e.stunned/e.joltFor),h=e.kind==='building'?-54:-36;c.save();if(e.type==='gunship')c.translate(0,-38);c.lineWidth=4.6;c.strokeStyle='rgba(6,14,22,.72)';c.beginPath();c.arc(0,h,7,0,Math.PI*2);c.stroke();c.lineWidth=2.4;c.strokeStyle='#9fe3ff';c.beginPath();c.arc(0,h,7,-Math.PI/2,-Math.PI/2+Math.PI*2*k);c.stroke();c.fillStyle='#eafaff';c.beginPath();c.moveTo(1.6,h-4.4);c.lineTo(-2.6,h+.9);c.lineTo(-.2,h+.9);c.lineTo(-1.6,h+4.4);c.lineTo(2.6,h-.9);c.lineTo(.2,h-.9);c.fill();c.restore()}const beat=o.reduced?1:Math.floor(t*14+e.id),r=e.kind==='building'?24:15;c.save();if(e.type==='gunship')c.translate(0,-38);c.globalCompositeOperation='lighter';
  for(let i=0;i<(o.quality==='low'?1:2);i++){const a=beat*1.9+i*2.6,b=a+1.5;c.globalAlpha=.35;bolt(c,Math.cos(a)*r,-10+Math.sin(a)*r*.45,Math.cos(b)*r*.8,-16+Math.sin(b)*r*.45,beat+i*7,'#4fb9ff',3.4,.3);c.globalAlpha=.95;bolt(c,Math.cos(a)*r,-10+Math.sin(a)*r*.45,Math.cos(b)*r*.8,-16+Math.sin(b)*r*.45,beat+i*7,'#dff6ff',1.1,.3)}
  c.restore();
 }
 function effect(c,e,iso,o){
  const t=1-e.life/e.max,p=iso(e.x,e.y);
  if(e.kind==='jolt'){
   c.save();c.translate(p.x,p.y-12);c.globalCompositeOperation='lighter';c.globalAlpha=1-t;const g=c.createRadialGradient(0,0,0,0,0,30);g.addColorStop(0,'#d9f6ffcc');g.addColorStop(.35,'#58bfff66');g.addColorStop(1,'#2a7dff00');c.fillStyle=g;c.fillRect(-30,-30,60,60);
   if(num(e.fx)){const q=iso(e.fx,e.fy);c.globalAlpha=(1-t)*.5;bolt(c,q.x-p.x,q.y-p.y,0,0,e.seed+Math.floor(t*6),'#62c4ff',3.6);c.globalAlpha=1-t;bolt(c,q.x-p.x,q.y-p.y,0,0,e.seed+Math.floor(t*6),'#eafaff',1.3)}
   c.restore();if(Swarm.live&&!e.shown){e.shown=true;Swarm.shorts(e.x,e.y,14,true)}return true;
  }
  if(e.kind==='empring'||e.kind==='mendring'){
   const blue=e.kind==='empring',R=e.r*42.4,r=R*(1-(1-t)**2.4),a=1-t;c.save();c.translate(p.x,p.y-3);c.scale(1,.5);c.globalCompositeOperation='lighter';
   for(const [w,al,col] of blue?[[16,.16,'#2f8dff'],[6,.42,'#69c8ff'],[1.8,.95,'#ecfbff']]:[[14,.12,'#ffb347'],[5,.34,'#ffd68a'],[1.5,.85,'#fff3d2']]){c.globalAlpha=al*a;c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()}
   if(blue&&!o.reduced){const k=Math.floor(e.life*18);for(let i=0;i<(o.quality==='low'?5:11);i++){const b=i/11*Math.PI*2+k*.7;c.globalAlpha=a*.8;bolt(c,Math.cos(b)*r*.55,Math.sin(b)*r*.55,Math.cos(b+.25)*r,Math.sin(b+.25)*r,k+i*3,'#a8e4ff',1.3,.2)}}
   c.restore();o.light?.(e.x,e.y,10,R*1.3,blue?'#5db8ff':'#ffc46a',.42*a);return true;
  }
  // Burning fuel flies from hull to hull in an arc and leaves a tail.
  if(e.kind==='leap'){
   const q=iso(e.fx,e.fy),k=clamp(t*1.5),n=o.quality==='low'?4:9;c.save();c.globalCompositeOperation='lighter';
   for(let i=0;i<n;i++){const u=clamp(k-i*.055);if(k>=1&&u>=1)continue;const x=q.x+(p.x-q.x)*u,y=q.y+(p.y-q.y)*u-10-Math.sin(u*Math.PI)*26,r=(7.5-i*.6)*(1-t*.5);c.globalAlpha=(1-i/n)*.85;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,i?'#ffb04acc':'#fff3c4');g.addColorStop(.45,'#ff8a2d88');g.addColorStop(1,'#d83c0800');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
   if(k>=1){const a=1-(t*1.5-1)*2;if(a>0){const r=26;c.globalAlpha=a*.8;const g=c.createRadialGradient(p.x,p.y-10,0,p.x,p.y-10,r);g.addColorStop(0,'#ffe2a0');g.addColorStop(.4,'#ff8a2d88');g.addColorStop(1,'#d83c0800');c.fillStyle=g;c.fillRect(p.x-r,p.y-10-r,2*r,2*r)}}
   c.restore();o.light?.(e.x,e.y,14,46,'#ff9a48',.4*(1-t));if(Swarm.live&&!o.reduced&&k>=1&&!e.shown){e.shown=true;for(let i=0;i<(o.quality==='low'?4:12);i++)Swarm.spark(e.x,e.y,Ridge.height(e.x,e.y)+12,1.9,52,.6,false)}return true;
  }
  // Bullets bite into the bags: two spurts of earth on the side the fire comes from.
  if(e.kind==='bags'){
   c.save();c.translate(p.x+e.dx*15,p.y+e.dy*8-7);c.globalAlpha=1-t;c.fillStyle='#b59a6c';for(let i=0;i<(o.quality==='low'?3:7);i++){const b=(e.seed*3.7+i*2.4)%6.28,v=5+(e.seed*7+i*13)%9,x=Math.cos(b)*v*t*1.5+e.dx*5*t,y=-Math.abs(Math.sin(b))*v*2*t+22*t*t,z=i%3?1.6:2.6;c.fillRect(x-z/2,y-z/2,z,z)}
   c.globalAlpha=(1-t)*.5;const r=4+9*t,g=c.createRadialGradient(0,-3,0,0,-3,r);g.addColorStop(0,'#cdb389');g.addColorStop(1,'#cdb38900');c.fillStyle=g;c.fillRect(-r,-3-r,2*r,2*r);c.restore();return true;
  }
  if(e.kind==='whole'){
   if(!e.shown){e.shown=true;api_hear?.('whole',e,.8);if(Swarm.live&&!o.reduced)for(let i=0;i<(o.quality==='low'?4:14);i++)Swarm.spark(e.x,e.y,Ridge.height(e.x,e.y)+16,1.3,48,.6,false)}
   const r=e.r*42.4*(.55+.6*(1-(1-t)**2)),a=1-t;c.save();c.translate(p.x,p.y-2);c.scale(1,.5);c.globalCompositeOperation='lighter';for(const [w,al,col]of [[7,.22,'#ffb347'],[1.8,.9,'#ffe9bd']]){c.globalAlpha=al*a;c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()}c.restore();o.light?.(e.x,e.y,14,40,'#ffd58a',.34*a);return true;
  }
  if(e.kind==='marked'){return true}
  return false;
 }
 let api_hear=null;
 return {set hear(f){api_hear=f},CAP,OWN,JOLT,wind,kindle,heat,on,light,screen,veiled,thick,jolt,mend,tick,restore,ground,flames,smoke,mist,gust,weld,dead,bolt,effect}
})();
