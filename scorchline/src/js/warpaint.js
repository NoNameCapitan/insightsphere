/* SCORCHLINE / Warpaint. Live craters, track dust, faction exhaust and broken building sections.
   Cosmetic only: reads the simulation, never changes it. Every pass has a quality budget. */
window.Warpaint=(()=>{
 'use strict';
 const TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 //           craters, crater smoke, ground dust, exhaust, sparks
 const caps={low:[18,0,26,8,0],balanced:[52,5,96,34,5],high:[120,12,190,76,14]};
 let q='high',reduced=false,zoom=1,sparks=0;
 const dust=[],plume=[],sprites=new Map(),broken=new Map(),views=new WeakMap();
 const limit=i=>(caps[q]||caps.balanced)[i];
 function begin(quality,z,reduce){q=caps[quality]?quality:'balanced';zoom=z;reduced=!!reduce;sparks=reduced?0:limit(4);worn=0}
 function reset(){dust.length=plume.length=0}
 function rnd(seed){let s=(seed>>>0)||1;return()=>{s=Math.imul(s^(s>>>15),2246822507);s=Math.imul(s^(s>>>13),3266489909);s^=s>>>16;return(s>>>0)/4294967296}}

 function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
 const tint=(hex,k)=>'#'+[1,3,5].map(i=>Math.round(clamp(parseInt(hex.slice(i,i+2),16)*k+(k>1?18:0),0,255)).toString(16).padStart(2,'0')).join('');
 function cloud(color,seed){
  const key=color+seed;let img=sprites.get(key);if(img)return img;
  img=canvas(72,72);const g=img.getContext('2d'),r=rnd(seed*7919+13),lit=tint(color,1.42),dim=tint(color,.72);
  // Overlapping lobes read as churned earth and oily smoke instead of a soft ball.
  for(let i=0;i<15;i++){
   const a=r()*TAU,d=r()*17,x=36+Math.cos(a)*d,y=37+Math.sin(a)*d*.82,s=8+r()*10,tone=x+y<66?lit:x+y>82?dim:color,f=g.createRadialGradient(x-s*.25,y-s*.3,1,x,y,s);
   f.addColorStop(0,tone+'c4');f.addColorStop(.6,tone+'5e');f.addColorStop(1,tone+'00');g.fillStyle=f;g.fillRect(0,0,72,72);
  }
  sprites.set(key,img);return img;
 }

 // ---- Craters ------------------------------------------------------------
 function pit(seed){
  const key='pit'+seed;let img=sprites.get(key);if(img)return img;
  img=canvas(200,110);const c=img.getContext('2d'),r=rnd(seed*104729+5),cx=100,cy=56;
  const ring=(rx,ry,k,fill,alpha,ox=0,oy=0)=>{
   c.globalAlpha=alpha;c.fillStyle=fill;c.beginPath();
   for(let i=0;i<26;i++){const a=i/26*TAU,j=1-k+r()*k*2;c.lineTo(cx+ox+Math.cos(a)*rx*j,cy+oy+Math.sin(a)*ry*j)}
   c.closePath();c.fill();
  };
  // Thrown soil, broken rim, shaded near wall, lit far wall, dark floor. No clean outline anywhere.
  for(let i=0;i<20;i++){
   const a=r()*TAU,l=44+r()*46,w=.04+r()*.09;c.globalAlpha=.13+r()*.2;c.fillStyle=i%3?'#231b13':'#77644a';
   c.beginPath();c.moveTo(cx+Math.cos(a-w*3)*28,cy+Math.sin(a-w*3)*15);c.lineTo(cx+Math.cos(a)*l,cy+Math.sin(a)*l*.52);c.lineTo(cx+Math.cos(a+w*3)*28,cy+Math.sin(a+w*3)*15);c.fill();
  }
  ring(47,24,.2,'#2c2319',.4);ring(40,20,.17,'#6d5b42',.42);ring(36,18,.16,'#3f3324',.75,1,1.4);
  for(let i=0;i<24;i++){
   // The rim is a heap of clods, brighter where it faces the light.
   const a=r()*TAU,x=cx+Math.cos(a)*(33+r()*6),y=cy+Math.sin(a)*(16.5+r()*3.4),z=2.6+r()*4.6,up=Math.cos(a+2.4);
   c.globalAlpha=.8;c.fillStyle=up>.25?'#8b7555':up>-.3?'#5d4d38':'#3a2f23';c.beginPath();c.ellipse(x,y,z,z*.56,a,0,TAU);c.fill();
  }
  ring(29,14.4,.13,'#1a140e',.95,0,.8);
  c.save();c.beginPath();c.ellipse(cx,cy+1,28,13.6,0,0,TAU);c.clip();
  ring(26,12,.2,'#5c4a34',.7,4,7);ring(24,10.6,.18,'#241c14',.95,1,2.6);ring(14,5.6,.26,'#0d0a07',.9,-1,1.6);
  c.restore();
  for(let i=0;i<26;i++){
   const a=r()*TAU,d=.82+r()*.75,x=cx+Math.cos(a)*41*d,y=cy+Math.sin(a)*21*d,s=1.4+r()*3.2;
   c.globalAlpha=.9;c.fillStyle='#120e0a';c.fillRect(x-s*.4,y+s*.35,s*1.4,s*.5);
   c.fillStyle=['#8f7a56','#5b4a35','#b39a6e','#403427'][i%4];c.fillRect(x-s/2,y-s/2,s,s*.8);
  }
  sprites.set(key,img);return img;
 }
 function craters(c,s,iso,seen,view){
  const list=s.ruts;if(!list?.length)return;
  let left=limit(0),smoke=reduced?0:limit(1);
  for(let i=list.length-1;i>=0&&left>0;i--){
   const r=list[i];if(!r.s||r.end<=s.time)continue;
   const p=iso(r.x,r.y);if(!view(p.x,p.y,90)||!seen(r.x,r.y))continue;
   left--;
   const rest=r.end-s.time,age=r.dur-rest,k=r.s*(.82+.18*clamp(age*9)),fade=clamp(rest/14);
   c.globalAlpha=.94*fade;c.drawImage(pit((r.i*31+Math.round(r.x*10))%6),p.x-58*k,p.y-32*k,116*k,64*k);
   if(age<9&&smoke>0&&zoom>.55){
    smoke--;if(Swarm.live){Swarm.column(r.x,r.y,3,Swarm.COL.soot,13*k,2.6*(1-age/9),.5);if(age<2.6)Swarm.flame(r.x,r.y,1,6*k,.5*(1-age/2.6),0);continue}
    if(age<2.6){c.globalAlpha=(1-age/2.6)*.7;c.drawImage(cloud('#d8601f',1),p.x-13*k,p.y-5*k,26*k,12*k)}
    for(let j=0;j<3;j++){const t=(s.time*.42+j/3+r.i*.17)%1;c.globalAlpha=.5*(1-t)*(1-age/9);const z=(9+18*t)*k;c.drawImage(cloud('#4a4239',j),p.x-z+t*13,p.y-z-t*42,z*2,z*2)}
   }
  }
  c.globalAlpha=1;
 }

 // ---- Dust and exhaust ---------------------------------------------------
 const SOIL={foundry:['#a8916c','#8f7a5a'],floodplain:['#7a7760','#5d5c4a'],badlands:['#bd8a5c','#96694a']};
 const FUME={legion:['#3a2f27',1.5,.92],dawn:['#9fb4bd',.78,.42],spectre:['#5f9d95',.85,.44]};
 function put(list,cap,e){if(cap<=0)return;while(list.length>=cap)list.shift();list.push(e)}
 // Called a few times a second for each visible moving vehicle.
 function roll(s,u,road){
  const heavy=AshDynamics.tracked(u.type),big=u.type==='mcv'||u.type==='harvester'||u.type==='artillery'||u.type==='bastion';
  if(!heavy&&Roster.of(u.type)!=='scout'&&u.type!=='mech')return;
  const f=clamp((u.driveSpeed||0)/u.speed),slip=Math.abs(u.slip||0),soil=SOIL[s.theatre]||SOIL.foundry,wet=s.theatre==='floodplain';
  const a=u.angle||0,fx=(Math.cos(a)*.5+Math.sin(a)*.5),fy=(Math.sin(a)*.5-Math.cos(a)*.5),l=Math.hypot(fx,fy)||1,dx=fx/l,dy=fy/l;
  const back=u.reversing?-1:1,n=heavy?2:1;
  if(f>.12||slip>.06)for(let i=0;i<n;i++){
   const side=(i?1:-1)*(heavy?.2:.08),amount=(road?.5:wet?.65:1.1)*(heavy?1:.62)*(.35+.65*f)+slip*2;
   if(Swarm.live){Swarm.roll(u.x-dx*.42*back-dy*side,u.y-dy*.42*back+dx*side,-dx*.22*back-dy*side*slip*9,-dy*.22*back+dx*side*slip*9,(big?20:heavy?17:11)*(.7+.5*amount),.72*amount,(big?1.7:1.35)*(wet?.7:1));continue}
   put(dust,limit(2),{x:u.x-dx*.42*back-dy*side,y:u.y-dy*.42*back+dx*side,vx:-dx*.22*back-dy*side*slip*9,vy:-dy*.22*back+dx*side*slip*9,
    at:s.time,life:(big?1.7:1.35)*(wet?.7:1),size:(big?20:heavy?17:11)*(.7+.5*amount),alpha:Math.min(.85,.72*amount),color:soil[(u.id+i)%2],seed:(u.id+dust.length)%5});
  }
  if(heavy||u.type==='mech'){
   // Engines labour hardest while gathering speed.
   const load=clamp((u.driveSpeed||0)-(u.lastDrive||0),0,.6)*2.4+(f<.98&&f>.05?.34:.12),fume=FUME[u.army]||FUME.dawn;
   if(Swarm.live)Swarm.fume(u.x-dx*.34,u.y-dy*.34,u.type==='mech'?34:17,(5+7*load)*fume[1]*1.5,fume[2]*(.35+load),fume===FUME.legion?1.9:1.1,fume===FUME.legion?[.055,.045,.038]:fume===FUME.spectre?[.20,.36,.34]:[.34,.37,.39],u.army==='legion'&&load>.5);
   else put(plume,limit(3),{x:u.x-dx*.34,y:u.y-dy*.34,h:u.type==='mech'?34:17,vx:.10,vy:-.10,at:s.time,life:fume===FUME.legion?1.9:1.1,size:(5+7*load)*fume[1],alpha:clamp(fume[2]*(.35+load)),color:fume[0],seed:u.id%5,ember:u.army==='legion'&&load>.5});
  }
  u.lastDrive=u.driveSpeed||0;
 }
 function drawList(c,list,s,iso,seen,view,rise){
  let keep=0;
  for(const e of list){
   const t=(s.time-e.at)/e.life;if(t<0||t>=1)continue;list[keep++]=e;
   const x=e.x+e.vx*e.life*t,y=e.y+e.vy*e.life*t,p=iso(x,y);if(!view(p.x,p.y,60)||!seen(x,y))continue;
   const z=e.size*(.7+1.35*t),up=(e.h||2)+rise*t*(e.h?1:.32);
   c.globalAlpha=e.alpha*(1-t)*Math.min(1,t*9+.25);c.drawImage(cloud(e.color,e.seed),p.x-z,p.y-up-z*(e.h?1:.72),z*2,z*(e.h?2:1.44));
   if(e.ember&&sparks>0&&t<.45){sparks--;c.globalAlpha=1-t*2;c.fillStyle='#ff9c42';c.fillRect(p.x+Math.sin(e.at*50+t*9)*5,p.y-up-7-t*22,1.6,1.6)}
  }
  list.length=keep;c.globalAlpha=1;
 }
 const ground=(c,s,iso,seen,view)=>drawList(c,dust,s,iso,seen,view,16);
 const air=(c,s,iso,seen,view)=>drawList(c,plume,s,iso,seen,view,30);

 // ---- Broken sections ----------------------------------------------------
 const stageOf=b=>{const h=b.hp/b.maxHp;return h>.76?0:h>.51?1:h>.26?2:3};
 // Cut the silhouette itself: a missing corner reads at any zoom, a decal does not.
 function wreck(sprite,key,size,stage,variant){
  const id=key+':'+stage+':'+variant;let hit=broken.get(id);
  if(hit){broken.delete(id);broken.set(id,hit);return hit}
  const w=240,h=190,img=canvas(480,380),c=img.getContext('2d'),flat=canvas(w,h).getContext('2d',{willReadFrequently:true}),r=rnd(variant*977+size*31+key.length*7);
  c.drawImage(sprite,0,0,480,380);c.scale(2,2);flat.drawImage(sprite,0,0,w,h);
  const px=flat.getImageData(0,0,w,h).data,top=new Int16Array(w).fill(-1),foot=new Int16Array(w).fill(-1);
  let x0=w,x1=0;
  for(let x=0;x<w;x++)for(let y=0;y<h;y++)if(px[(y*w+x)*4+3]>150){top[x]=y;x0=Math.min(x0,x);x1=Math.max(x1,x);break}
  for(let x=x0;x<=x1;x++)for(let y=h-1;y>=0;y--)if(px[(y*w+x)*4+3]>150){foot[x]=y;break}
  const holes=[],width=x1-x0,flip=variant%2;
  if(width>20){
   const spots=[flip?.68:.3,flip?.27:.72,.5].slice(0,stage);
   spots.forEach((f,n)=>{
    const cx=Math.round(x0+width*(f+(r()-.5)*.08)),half=Math.max(7,width*(.085+.035*(stage-n)));
    // Stand on the local roof line, ignore a thin mast or chimney tip.
    const line=[];for(let x=Math.round(cx-half);x<=cx+half;x++)if(top[x]>=0)line.push(top[x]);
    if(line.length<6)return;line.sort((a,b)=>a-b);
    const roof=line[Math.floor(line.length*.42)],deep=(8+7*(stage-n)+r()*5)*(size>2?1.15:.92);
    const cut=new Path2D(),inner=new Path2D(),pts=9;
    cut.moveTo(cx-half,0);cut.lineTo(cx-half,roof+deep*.18);inner.moveTo(cx-half-2,roof-3);
    for(let i=0;i<=pts;i++){
     const x=cx-half+half*2*i/pts,k=Math.sin(Math.PI*i/pts),y=roof+deep*(.2+.8*k)*(.72+r()*.5);cut.lineTo(x,y);inner.lineTo(x,y+9+r()*7);
    }
    cut.lineTo(cx+half,0);cut.closePath();inner.lineTo(cx+half+2,roof-3);inner.closePath();
    // Charred interior below the torn edge, then the missing roof itself.
    c.save();c.globalCompositeOperation='source-atop';c.fillStyle='#15110d';c.globalAlpha=.93;c.fill(inner);
    c.strokeStyle='#7e6a4a';c.lineWidth=1.3;c.globalAlpha=.7;c.stroke(inner);c.restore();
    c.save();c.globalCompositeOperation='destination-out';c.fill(cut);c.restore();
    // Bare girders bridge the gap.
    c.save();c.lineCap='round';
    for(let i=0;i<2+stage;i++){
     const x=cx-half*.8+half*1.6*(i+.5)/(2+stage),b=roof+deep*(.75+r()*.4),t=roof-(2+r()*6)+deep*.15;
     c.globalAlpha=.95;c.strokeStyle='#2a231b';c.lineWidth=2.2;c.beginPath();c.moveTo(x,b+6);c.lineTo(x+(r()-.5)*7,t);c.stroke();
     c.strokeStyle='#8b7450';c.lineWidth=.9;c.stroke();
    }
    c.strokeStyle='#4b3d2c';c.lineWidth=1.6;c.beginPath();c.moveTo(cx-half*.7,roof+deep*.62);c.lineTo(cx+half*.6,roof+deep*.3);c.stroke();c.restore();
    holes.push({x:cx-120,y:roof+deep*.78-135,w:half});
   });
   // Soot runs down from each opening; plaster and plate fall to the foot of the wall.
   c.save();c.globalCompositeOperation='source-atop';
   for(const o of holes){
    const g=c.createLinearGradient(0,o.y+135-10,0,o.y+135+46);g.addColorStop(0,'rgba(12,9,7,.82)');g.addColorStop(1,'rgba(12,9,7,0)');c.fillStyle=g;c.globalAlpha=.55+.13*stage;
    c.beginPath();c.moveTo(o.x+120-o.w,o.y+130);c.lineTo(o.x+120+o.w,o.y+130);c.lineTo(o.x+120+o.w*1.5,o.y+185);c.lineTo(o.x+120-o.w*1.4,o.y+182);c.fill();
   }
   c.globalAlpha=.1*stage;c.fillStyle='#0e0b08';c.fillRect(0,0,w,h);
   for(let i=0;i<stage*7;i++){
    const x=x0+r()*width,y=(top[Math.round(x)]||60)+18+r()*42;c.globalAlpha=.5+r()*.3;c.strokeStyle='#0f0c09';c.lineWidth=.8+r();c.beginPath();c.moveTo(x,y);c.lineTo(x+(r()-.5)*11,y+4+r()*7);c.lineTo(x+(r()-.5)*15,y+9+r()*11);c.stroke();
   }
   c.restore();
   for(const o of holes)for(let i=0;i<4+stage*3;i++){
    const x=o.x+120+(r()-.5)*o.w*3.1,b=foot[clamp(Math.round(x),0,w-1)];if(!(b>0))continue;
    const y=b-3+r()*9,s=2+r()*(3+stage);c.fillStyle='#0d0b09';c.globalAlpha=.75;c.fillRect(x-s*.6,y+s*.3,s*1.5,s*.5);
    c.globalAlpha=1;c.fillStyle=['#6f6657','#4d463b','#857860','#332d26'][i%4];c.beginPath();c.moveTo(x-s,y);c.lineTo(x-s*.2,y-s*.8);c.lineTo(x+s,y-s*.2);c.lineTo(x+s*.4,y+s*.5);c.fill();
   }
  }
  hit={img,holes};broken.set(id,hit);if(broken.size>44)broken.delete(broken.keys().next().value);
  return hit;
 }
 function building(sprite,b,key,size){
  const stage=b.type==='wall'?0:stageOf(b);if(!stage){views.delete(b);return sprite}
  const view=wreck(sprite,key,size,stage,b.id%4);views.set(b,view);return view.img;
 }
 const ruined=b=>b.type!=='wall'&&stageOf(b)>0;
 const SMOKE={legion:['#4b3c30',1.3],dawn:['#6a7070',1],spectre:['#3f5f5a',1]};
 // Animated part: smoke columns, embers and short circuits at the torn sections.
 // ---- Battle damage on hulls ---------------------------------------------
 // The sprite goes through one scratch frame, so soot, holes and bare metal follow the silhouette exactly.
 const pad=canvas(8,8),pc=pad.getContext('2d'),scars=[];let worn=0;
 function scar(k){
  if(scars[k])return scars[k];const im=canvas(150,130),g=im.getContext('2d'),r=rnd(k*5501+77);
  for(let i=0;i<26;i++){const x=r()*150,y=r()*130,s=5+r()*17,f=g.createRadialGradient(x,y,0,x,y,s);f.addColorStop(0,'#0d0b09d8');f.addColorStop(.45,'#17130f8c');f.addColorStop(1,'#1c181400');g.fillStyle=f;g.fillRect(x-s,y-s,s*2,s*2)}
  for(let i=0;i<34;i++){const x=r()*150,y=r()*130,s=.7+r()*1.3;g.fillStyle='#080706';g.beginPath();g.ellipse(x,y,s*1.5,s,r()*3,0,TAU);g.fill();g.strokeStyle='#b9ab8f';g.lineWidth=.45;g.beginPath();g.ellipse(x,y+.4,s*1.7,s*1.2,r()*3,.2,2.2);g.stroke()}
  for(let i=0;i<16;i++){const x=r()*150,y=r()*130,a=r()*TAU,l=3+r()*7;g.strokeStyle=i%2?'#a3978099':'#0b0a08c0';g.lineWidth=.7;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l*.6);g.stroke()}
  return scars[k]=im
 }
 function hull(c,e,paint,scale){
  const lost=e.maxHp?1-Math.max(0,e.hp)/e.maxHp:0,soot=Math.min(1,Math.max((lost-.18)*1.25,(e.soot||0)*.8)),flash=e.hit||0;
  if(!(soot>.04||flash>0)||worn>(q==='low'?8:q==='balanced'?22:44)){paint(c);return}
  if(Optics.live){Optics.ghost=true;paint(c);Optics.ghost=false}
  worn++;const k=Math.max(.5,Math.min(2.4,scale)),w=Math.ceil(168*k),h=Math.ceil(150*k);
  if(pad.width<w||pad.height<h){pad.width=Math.max(pad.width,w);pad.height=Math.max(pad.height,h)}
  pc.setTransform(1,0,0,1,0,0);pc.globalCompositeOperation='source-over';pc.globalAlpha=1;pc.clearRect(0,0,w,h);
  pc.setTransform(k,0,0,k,84*k,104*k);paint(pc);
  pc.setTransform(k,0,0,k,84*k,104*k);pc.globalCompositeOperation='source-atop';
  if(soot>.04){pc.globalAlpha=Math.min(.95,soot);pc.drawImage(scar(e.id%5),-75,-90)}
  if(flash>0){const f=pc.createRadialGradient(0,-14,2,0,-14,46);f.addColorStop(0,'#fff0cc');f.addColorStop(1,'#ffd08a00');pc.globalAlpha=Math.min(.5,flash*2.8);pc.fillStyle=f;pc.fillRect(-60,-70,120,100)}
  c.imageSmoothingEnabled=true;c.drawImage(pad,0,0,w,h,-84,-104,w/k,h/k)
 }
 // Open flame for burning hulls and spilled fuel.
 function flame(c,t,seed,size=1,still=false){
  if(size<=.05)return;if(Swarm.live&&!still){Swarm.burn(0,-2,15*size,1);return}c.save();
  if(!still)for(let j=0;j<(q==='high'?3:2);j++){const p=(t*.42+j*.37+seed*.13)%1,z=(5+13*p)*size;c.globalAlpha=(1-p)*.5*Math.min(1,p*5);c.drawImage(cloud('#1d1a18',j),-z+Math.sin(p*4+seed)*4+p*9,-z-p*34*size-8,z*2,z*2)}
  c.globalCompositeOperation='lighter';
  for(let j=0;j<4;j++){const beat=still?.5:.5+.5*Math.sin(t*(8+j*1.9)+j*2.3+seed),x=(j-1.5)*4.6*size+Math.sin(j*5+seed)*2,h=(7+j%2*4)*size*(.6+.6*beat);
   c.globalAlpha=.5+.25*beat;c.drawImage(cloud('#e2631c',j),x-4*size,3-h*1.6,8*size,h*1.9);c.globalAlpha=.55;c.drawImage(cloud('#ffc25a',j),x-2*size,2-h*.9,4*size,h*1.1)}
  c.restore()
 }
 function burning(c,b,t,army,powered){
  const stage=stageOf(b),holes=stage?views.get(b)?.holes:null,smoke=SMOKE[army]||SMOKE.dawn;if(!holes?.length)return;
  const steps=q==='low'?2:q==='balanced'?4:6;
  if(Swarm.live){
   holes.forEach((o,n)=>{if(stage>=2)Swarm.burn(o.x,o.y+2,Math.min(17,o.w*.55+stage*2.2),.55+.15*stage,.35);if(n<stage)Swarm.vent(o.x,o.y-2,army==='legion'?Swarm.COL.coal:army==='spectre'?[.10,.16,.15]:[.15,.15,.15],(9+stage*3.5)*smoke[1],stage>=2?3.6:1.9,stage>=2?.72:.45)});
   if(stage>=1&&['power','coil','radar','lab','factory','hq','refinery'].includes(b.type)&&Math.random()<Swarm.dt*(powered?.9:.35)*stage){const o=holes[Math.random()*holes.length|0];Swarm.short(o.x,o.y-3,army!=='legion')}
   return
  }
  holes.forEach((o,n)=>{
   if(stage>=2&&!reduced){
    const f=.5+.5*Math.sin(t*15+b.id+n*2.1);c.globalAlpha=.55+.3*f;c.drawImage(cloud('#d85a1c',n),o.x-o.w*.95,o.y-o.w*.2,o.w*1.9,o.w*1.15);
    // Tongues of flame stand inside the opening.
    c.globalCompositeOperation='lighter';
    for(let j=0;j<2+stage;j++){
     const beat=Math.sin(t*(7+j*1.7)+j*2.4+b.id),x=o.x+(j-(1+stage)/2)*o.w*.42+Math.sin(j*5.1+b.id)*2,h=(5+stage*2.6)*(.45+.55*beat);if(h<3)continue;
     c.globalAlpha=.42+.2*beat;c.drawImage(cloud('#e2631c',j),x-3.4,o.y+7-h*1.5,6.8,h*1.7);
     c.globalAlpha=.5;c.drawImage(cloud('#ffc25a',j),x-1.6,o.y+6-h*.8,3.2,h*.9);
    }
    c.globalCompositeOperation='source-over';
   }
   if(n>stage-1||q==='low'&&n)return;
   const heavy=stage>=2?1:.5,tall=26+18*stage;
   for(let j=0;j<steps;j++){
    const p=reduced?(j+.5)/steps:(t*(army==='legion'?.23:.31)+j/steps+b.id*.137+n*.31)%1,z=(6+17*p)*(.75+.25*stage)*smoke[1];
    c.globalAlpha=heavy*(1-p)*Math.min(1,p*6+.2)*.9;c.drawImage(cloud(smoke[0],(j+n)%5),o.x-z+p*p*26+Math.sin(p*5+b.id)*3,o.y-z-p*tall,z*2,z*2);
   }
  });
  // Short circuits: irregular, brief, and only where there is something to short.
  if(stage>=1&&sparks>2&&['power','coil','radar','lab','factory','hq','refinery'].includes(b.type)){
   const beat=Math.floor(t*(2+stage)),h=Math.abs(Math.sin(beat*12.9898+b.id*78.233)*43758.5453)%1;
   if(h<(powered?.17:.07)*stage){
    const o=holes[beat%holes.length],k=t*(2+stage)-beat;sparks-=3;
    c.globalAlpha=1-k;c.strokeStyle=army==='legion'?'#ffb25c':'#c7efff';c.lineWidth=1.3;c.beginPath();c.moveTo(o.x-o.w*.5,o.y-2);c.lineTo(o.x-1,o.y-7+h*20);c.lineTo(o.x+3,o.y-1);c.lineTo(o.x+o.w*.6,o.y-8);c.stroke();
    c.fillStyle='#fff0bd';for(let i=0;i<6;i++){const a=h*40+i*1.7;c.fillRect(o.x+Math.cos(a)*k*20,o.y-4+Math.sin(a)*k*8+k*k*22,1.5,1.5)}
   }
  }
  c.globalAlpha=1;
 }
 return {begin,reset,craters,roll,ground,air,building,burning,flame,hull,stageOf,ruined,get stats(){return {dust:dust.length,plume:plume.length,broken:broken.size,quality:q}},caps};
})();
