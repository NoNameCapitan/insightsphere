
/* Original local unit activity details. Visual only: never mutates entities or simulation. */
(()=>{'use strict';
const TAU=Math.PI*2,TYPES=Object.assign(Object.create(null),{rifle:1,rocket:1,engineer:1,tank:1,scout:1,artillery:1,harvester:1,mech:1,hover:1,gunship:1,mcv:1});
const clamp=v=>Math.max(0,Math.min(1,v));
const number=(value,fallback=0)=>Number.isFinite(value)?value:fallback;
function oval(c,x,y,rx,ry,color,alpha=1){if(alpha<=0)return;c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();}
function stroke(c,x,y,x2,y2,color,width=1,alpha=1){c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();}
function dot(c,ca,sa,x,y,z,rx,ry,color,alpha=1){oval(c,x*ca-y*sa,(x*sa+y*ca)*.58-z,rx,ry,color,alpha);}
function dash(c,ca,sa,x,y,z,dx,dy,color,width=1,alpha=1){const px=x*ca-y*sa,py=(x*sa+y*ca)*.58-z;stroke(c,px,py,px+dx*ca-dy*sa,py+(dx*sa+dy*ca)*.58,color,width,alpha);}
// Small low-opacity exhaust flecks, not a second large smoke system.
function exhaust(c,ca,sa,clock,seed,x,y,z,low=false){
 const count=low?1:2;
 for(let j=0;j<count;j++){const a=((clock*.87+seed*.173+j*.49)%1+1)%1,r=.8+a*2.2,drift=a*4.7;dot(c,ca,sa,x-drift,y+a*.7,z+a*3.3,r,r*.62,'#a39b7c',(1-a)*.105);}
}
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
 case 'rifle':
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
 case 'tank':case 'scout':case 'artillery':
  if(active&&moving){exhaust(c,ca,sa,t,seed,-18,7,6,low);if(!low)dust(c,ca,sa,t,seed,type==='artillery');}
  if(active&&recoil>.05){const a=1-recoil,aim=number(e.aimAngle,angle),ac=Math.cos(aim),as=Math.sin(aim);dot(c,ac,as,27+a*6,0,23+a*4,1+a*3,.7+a*1.6,'#a7a38b',recoil*.2);if(type==='artillery'&&!low){for(const side of [-1,1])dot(c,ca,sa,-7,side*12,0,3+a*8,1+a*3,'#b8aa82',recoil*.15);}}
  break;
 case 'harvester':
  if(active&&moving){
   exhaust(c,ca,sa,t,seed,-22,9,9,low);if(!low)dust(c,ca,sa,t,seed,true);
  }
  if(active&&options?.harvesting===true&&!e.hold){const a=((t*2.4+seed*.21)%1+1)%1;dot(c,ca,sa,23-a*11,-2,3+a*4,.75,.55,'#abc47b',(1-a)*.5);if(!low)dot(c,ca,sa,24-a*13,3,4+a*3,.6,.45,'#c4d790',(1-a)*.35);}
  break;
 case 'mech':
  if(e.braced){const deploy=reduced?1:clamp(1-number(e.braceTime)/.8);for(const side of [-1,1]){dash(c,ca,sa,-7,side*9,13,-6*deploy,side*9*deploy,'#a9ae97',2.8,.9);dot(c,ca,sa,-7-6*deploy,side*(9+9*deploy),(1-deploy)*8,4.5,2.1,'#8a8d72',.95);dash(c,ca,sa,-7-6*deploy,side*(9+9*deploy),1+(1-deploy)*8,4,0,'#d5b862',1.5,.9);}}
  if(active&&moving&&!low){const phase=(number(e.walk)*1.1)%1;for(const side of [-1,1]){const a=(phase+(side>0?.5:0))%1;if(a<.32){dot(c,ca,sa,2,side*11,0,4+a*15,1.5+a*6,'#a69572',(.32-a)*.3);}}}
  if(active&&moving){const a=((t*1.15+seed*.13)%1+1)%1;if(a<.43){dot(c,ca,sa,-3,-8,15+a*6,1+a*1.8,.7+a,'#b5ad92',(.43-a)*.19);if(!low)dot(c,ca,sa,-3,8,15+a*6,1+a*1.8,.7+a,'#b5ad92',(.43-a)*.19);}}
  break;
 case 'hover':{
  if(e.pulseArmed>0){const color=e.army==='legion'?'#f0b48b':'#c4f3ee',charge=reduced?1:clamp(1-number(e.pulseWindup)/.32);dash(c,ca,sa,4,-5,16,11*charge,0,color,2.2,active?.65+Math.sin(t*12)*.15:.65);dot(c,ca,sa,15,-5,16,1.6+charge*1.6,1.4,color,.75);}
  const pulse=active?.45+Math.sin(t*8+seed)*.12:.40;
  dash(c,ca,sa,-15,-9,4,3,0,'#c3d79a',1.2,pulse);dash(c,ca,sa,-15,9,4,3,0,'#c3d79a',1.2,pulse);
  if(active&&moving&&!low){const a=((t*1.1+seed*.17)%1+1)%1;dash(c,ca,sa,-19-a*5,-8,2,2,0,'#9db17a',.8,(1-a)*.19);dash(c,ca,sa,-19-a*5,8,2,2,0,'#9db17a',.8,(1-a)*.19);}
  break;}
 case 'gunship':{
  // Ground-anchored API matches the existing +38 px aircraft elevation; adds no rotor/shadow.
  const lift=38+(active?-Math.sin(t*2+seed)*2:0),blink=active?((t+seed*.23)%1.4<.26?1:.25):.5;
  dot(c,ca,sa,-3,-16,lift+7,.75,.55,'#bc6d53',.8*blink);dot(c,ca,sa,-3,16,lift+7,.75,.55,'#9ec081',.8*blink);
  if(!low)dot(c,ca,sa,-20,0,lift+8,.65,.5,'#dbc689',active?(.45+Math.sin(t*4+seed)*.2):.45);
  if(active&&moving&&!low)exhaust(c,ca,sa,t,seed,-13,-7,lift+5,true);
  break;}
 case 'mcv':
  if(active&&moving){exhaust(c,ca,sa,t,seed,-23,8,12,low);if(!low)dust(c,ca,sa,t,seed,true);}
  if(e.deploying||order==='deploy'){
   for(let j=0;j<3;j++){const lit=reduced||((Math.floor(t*4)+j)%3===0);dot(c,ca,sa,-3+j*3,-4,31,.8,.7,lit?'#d9c579':'#7c8463',lit?.75:.35);}
  }
  break;
 }
 // Tiny damaged-engine warning LED; large damage smoke remains owned by the main renderer.
 if(type!=='rifle'&&type!=='rocket'&&type!=='engineer'&&number(e.maxHp)>0&&number(e.hp,e.maxHp)/e.maxHp<.30){const a=active?(.4+Math.sin(t*5+seed)*.2):.45;dot(c,ca,sa,-9,0,type==='gunship'?48:12,.7,.55,'#ba7354',a);}
 c.restore();return true;
}
window.AshMotion={draw,supports:type=>!!TYPES[type],version:1};
})();

