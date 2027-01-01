
/* Original local unit activity details. Visual only: never mutates entities or simulation. */
(()=>{'use strict';
const TAU=Math.PI*2,TYPES=Object.assign(Object.create(null),{rifle:1,rocket:1,engineer:1,tank:1,scout:1,artillery:1,harvester:1,mech:1,hover:1,gunship:1,mcv:1,warden:1,torch:1,marker:1,bastion:1,sapphire:1,cinder:1,squall:1,longshot:1,surge:1});
const clamp=v=>Math.max(0,Math.min(1,v));
const number=(value,fallback=0)=>Number.isFinite(value)?value:fallback;
function oval(c,x,y,rx,ry,color,alpha=1){if(alpha<=0)return;c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();}
function stroke(c,x,y,x2,y2,color,width=1,alpha=1){c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();}
function dot(c,ca,sa,x,y,z,rx,ry,color,alpha=1){oval(c,x*ca-y*sa,(x*sa+y*ca)*.58-z,rx,ry,color,alpha);}
function dash(c,ca,sa,x,y,z,dx,dy,color,width=1,alpha=1){const px=x*ca-y*sa,py=(x*sa+y*ca)*.58-z;stroke(c,px,py,px+dx*ca-dy*sa,py+(dx*sa+dy*ca)*.58,color,width,alpha);}
function dust(c,ca,sa,clock,seed,wide=false){for(let side=-1;side<=1;side+=2){const a=((clock*.93+seed*.137+(side+1)*.23)%1+1)%1;dot(c,ca,sa,-15-a*5,side*(wide?13:10),-.3,.9+a*3.1,.35+a*.55,'#b9a475',(1-a)*.105);}}
function sparks(c,ca,sa,clock,seed,low=false){
 const count=low?1:3;
 for(let j=0;j<count;j++){const a=((clock*2.6+seed*.17+j*.33)%1+1)%1;if(a>.7)continue;const theta=j*2.1+seed*.2,x=8+Math.cos(theta)*a*5,y=Math.sin(theta)*a*3,z=9+Math.sin(a*Math.PI)*3;dash(c,ca,sa,x,y,z,Math.cos(theta)*1.7,Math.sin(theta),j%2?'#e6d59b':'#c9d79a',.7,(1-a)*.6);}
}
function draw(c,e,time=0,options={}){
 if(!c||!e||!TYPES[e.type]||(Number.isFinite(e.hp)&&e.hp<=0))return false;
 const quality=options&&options.quality||'high',low=quality==='low'||quality==='minimal',reduced=!!(options&&options.reducedMotion),t=number(time),seed=number(e.id,1),angle=number(e.angle),ca=Math.cos(angle),sa=Math.sin(angle),moving=!!e.moving&&!(number(e.stunned)>0),recoil=clamp(number(e.recoil)),order=e.order&&typeof e.order==='object'?e.order.kind:'',active=!reduced&&!(number(e.stunned)>0),type=e.type;
 c.save();
 switch(type){
 case 'rifle':case 'warden':case 'torch':case 'marker':
  // The shot animation comes from the atlas. This is only the spent brass leaving the port.
  if(active&&recoil>.06&&recoil<.94){const a=1-recoil,side=4+a*8,x=4-a*3,z=16+Math.sin(a*Math.PI)*4-a*5;dot(c,ca,sa,x,side,z,.8,.35,'#d1b16c',.75*(1-a*.45));}
  break;
 case 'rocket':
  if(active&&recoil>.24){const a=1-recoil;dot(c,ca,sa,-9-a*7,3,17+a*2,.7+a*2.3,.6+a*.9,'#b3a385',recoil*.15);}
  break;
 case 'engineer':{
  const working=options?.working===true&&!moving;
  if(working){dot(c,ca,sa,7,0,10,.8,.55,'#d6c183',.52);if(active)sparks(c,ca,sa,t,seed,low);}
  break;}
 case 'tank':case 'scout':case 'artillery':case 'bastion':case 'sapphire':case 'cinder':case 'squall':case 'longshot':case 'surge':
  if(active&&moving&&!low)dust(c,ca,sa,t,seed,type==='artillery'||type==='bastion');
  if(active&&recoil>.05&&(type==='artillery'||type==='longshot')&&!low){const a=1-recoil;for(const side of [-1,1])dot(c,ca,sa,-7,side*12,0,3+a*8,1+a*3,'#b8aa82',recoil*.15);}
  break;
 case 'harvester':
  if(active&&moving){
   if(!low)dust(c,ca,sa,t,seed,true);
  }
  if(active&&options?.harvesting===true&&!e.hold){const a=((t*2.4+seed*.21)%1+1)%1;dot(c,ca,sa,23-a*11,-2,3+a*4,.75,.55,'#abc47b',(1-a)*.5);if(!low)dot(c,ca,sa,24-a*13,3,4+a*3,.6,.45,'#c4d790',(1-a)*.35);}
  break;
 case 'mech':
  // Braced to fire. Dawn drops two rams from the hips, Legion drives its four claws into the soil, Spectre locks itself with a field.
  if(e.braced){const deploy=reduced?1:clamp(1-number(e.braceTime)/.8),army=options?.army||'dawn';
   if(army==='legion'){for(const [fx,fy] of [[1,1],[1,-1],[-1,1],[-1,-1]]){dot(c,ca,sa,fx*19.3,fy*19.3,-.6,6.2*deploy,2.9*deploy,'#1a130d',.6);for(let k=0;k<(low?3:6);k++){const a=k*1.05+seed+fx,r=4.6*deploy;dot(c,ca,sa,fx*19.3+Math.cos(a)*r,fy*19.3+Math.sin(a)*r,.6,1.5,.9,k%2?'#6d5a42':'#4c3f30',.95);}}
    if(!low)dot(c,ca,sa,13,0,19,3.2,1.6,'#ff6a35',(active?.24+Math.sin(t*9+seed)*.08:.24)*deploy);}
   else if(army==='spectre'){const R=20*deploy;c.lineCap='round';for(let k=0;k<6;k++){const a=angle+k*TAU/6+(active?t*.35:0);c.globalAlpha=.62*deploy;c.strokeStyle='#5fe4dc';c.lineWidth=1.1;c.beginPath();c.ellipse(0,0,R,R*.56,0,a,a+.62);c.stroke();}
    for(const side of [-1,1])dot(c,ca,sa,1,side*7.2,.3,5.2,2.4,'#7ff3ea',.26*deploy);}
   else for(const side of [-1,1]){
   const hx=-3,hy=side*8,hz=17,gx=-3-7*deploy,gy=side*(8+11*deploy),gz=17*(1-deploy),X=(x,y)=>x*ca-y*sa,Y=(x,y,z)=>(x*sa+y*ca)*.58-z;
   dot(c,ca,sa,gx,gy,gz,4.6,2.3,'#16130d',.55*deploy);
   stroke(c,X(hx,hy),Y(hx,hy,hz),X(gx,gy),Y(gx,gy,gz),'#24251f',2.8,.95);stroke(c,X(hx,hy)-.5,Y(hx,hy,hz),X(gx,gy)-.5,Y(gx,gy,gz),'#9a9c8c',.9,.9);
   dot(c,ca,sa,gx,gy,gz+.6,3.4,1.6,'#4c4d44',1);dot(c,ca,sa,gx,gy,gz+1.1,2.2,.9,'#85867a',.9);}}
  break;
 case 'hover':{
  if(e.pulseArmed>0){const color=options?.army==='legion'?'#ffb27a':'#c4f3ee',charge=reduced?1:clamp(1-number(e.pulseWindup)/.32),m=options?.muzzle;if(m){const px=m.x,py=m.y-m.height;oval(c,px,py,3+charge*6,2.4+charge*4.6,color,.2+charge*.2);oval(c,px,py,1.2+charge*1.8,1+charge*1.5,'#ffffff',active?.7+Math.sin(t*12)*.15:.7);}}
  break;}
 case 'gunship':{
  // Ground-anchored API matches the existing +38 px aircraft elevation; adds no rotor/shadow.
  const lift=38+(active?-Math.sin(t*2+seed)*2:0),blink=active?((t+seed*.23)%1.4<.26?1:.25):.5;
  dot(c,ca,sa,-3,-16,lift+7,.75,.55,'#bc6d53',.8*blink);dot(c,ca,sa,-3,16,lift+7,.75,.55,'#9ec081',.8*blink);
  if(!low)dot(c,ca,sa,-20,0,lift+8,.65,.5,'#dbc689',active?(.45+Math.sin(t*4+seed)*.2):.45);
  break;}
 case 'mcv':
  if(active&&moving&&!low)dust(c,ca,sa,t,seed,true);
  if(e.deploying||order==='deploy'){
   for(let j=0;j<3;j++){const lit=reduced||((Math.floor(t*4)+j)%3===0);dot(c,ca,sa,-3+j*3,-4,31,.8,.7,lit?'#d9c579':'#7c8463',lit?.75:.35);}
  }
  break;
 }
 // Tiny damaged-engine warning LED; large damage smoke remains owned by the main renderer.
 if(!AshInfantry.supports(type)&&number(e.maxHp)>0&&number(e.hp,e.maxHp)/e.maxHp<.30){const a=active?(.4+Math.sin(t*5+seed)*.2):.45;dot(c,ca,sa,-9,0,type==='gunship'?48:12,.7,.55,'#ba7354',a);}
 c.restore();return true;
}
window.AshMotion={draw,supports:type=>!!TYPES[type],version:1};
})();

