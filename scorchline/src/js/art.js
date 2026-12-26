
/* Scorchline original procedural art. All coordinates are local ground anchors. */
(function(){'use strict';
const TAU=Math.PI*2;
const hash=(a,b=0)=>{let n=Math.imul((a|0)+741,374761393)^Math.imul((b|0)+193,668265263);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296;};
const iso=(x,y,z=0)=>[30*(x-y),15*(x+y)-z];
function poly(c,p,f,s,w=.7){c.beginPath();p.forEach((v,i)=>i?c.lineTo(v[0],v[1]):c.moveTo(v[0],v[1]));c.closePath();if(f){c.fillStyle=f;c.fill();}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke();}}
function line(c,x,y,u,v,s,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=s;c.lineWidth=w;c.stroke();}
function el(c,x,y,rx,ry,f,s){c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,TAU);if(f){c.fillStyle=f;c.fill();}if(s){c.strokeStyle=s;c.lineWidth=.8;c.stroke();}}
function grad(c,x,y,x2,y2,a,b){const g=c.createLinearGradient(x,y,x2,y2);g.addColorStop(0,a);g.addColorStop(1,b);return g;}
function palette(team,faction){return team===0?(faction==='spectre'?{top:'#a6b3a0',mid:'#596d5d',dark:'#29382e',edge:'#c4ccae',accent:'#78875b',glow:'#a7dd75'}:{top:'#b2bbb6',mid:'#687b7c',dark:'#303f48',edge:'#d2d9ca',accent:'#d4a34a',glow:'#b0d782'}):{top:'#bd9990',mid:'#795953',dark:'#392c32',edge:'#d9b6a4',accent:'#ca634a',glow:'#ff8368'};}
function box(c,x,y,w,d,z,h,p,top){const a=iso(x-w/2,y-d/2,z+h),b=iso(x+w/2,y-d/2,z+h),f=iso(x+w/2,y+d/2,z+h),e=iso(x-w/2,y+d/2,z+h),fb=iso(x+w/2,y+d/2,z),eb=iso(x-w/2,y+d/2,z),bb=iso(x+w/2,y-d/2,z);
poly(c,[e,f,fb,eb],grad(c,e[0],e[1],fb[0],fb[1],p.mid,p.dark),'#182027');poly(c,[f,b,bb,fb],grad(c,b[0],b[1],fb[0],fb[1],p.dark,'#161e25'),'#151b20');poly(c,[a,b,f,e],top||grad(c,a[0],a[1],f[0],f[1],p.top,p.mid),p.edge,.65);line(c,e[0],e[1],f[0],f[1],p.edge,.8);
 if(w>.7&&d>.65&&h>10){
  // Roof panels, hairline scratches and oxidation are stable across frames.
  c.save();c.beginPath();[a,b,f,e].forEach((v,i)=>i?c.lineTo(...v):c.moveTo(...v));c.closePath();c.clip();
  for(let j=0;j<20;j++){const q=iso(x+(hash(j,Math.round(w*31))-0.5)*w,y+(hash(j,Math.round(d*47))-0.5)*d,z+h);line(c,q[0],q[1],q[0]+2+hash(j,8)*4,q[1]+1,'#17252d24',.6);}
  for(let j=1;j<Math.ceil(w/.55);j++){const xx=x-w/2+j*.55;if(xx>=x+w/2)break;const q=iso(xx,y-d/2,z+h),r=iso(xx,y+d/2,z+h);line(c,...q,...r,'#273b403e',.6);}
  c.restore();
  const n=Math.max(2,Math.floor(w*3));for(let j=1;j<n;j++){const xx=e[0]+(f[0]-e[0])*j/n,yy=e[1]+(f[1]-e[1])*j/n;line(c,xx,yy+3,xx,yy+h-2,'#1b2a3447',.6);el(c,xx,yy+3,.6,.7,'#d3d7c5');}
  line(c,e[0]+2,e[1]+4,f[0]-2,f[1]+4,p.accent,1.4);
 }
 return [a,b,f,e];}
function glow(c,x,y,r,col,alpha=.2){c.save();c.globalAlpha*=alpha;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');el(c,x,y,r,r*.6,g);c.restore();}
function cyl(c,x,y,r,h,z,p,lit=false){const q=iso(x,y,z),yy=q[1]-h,rx=r*30,ry=r*15;c.fillStyle=grad(c,q[0]-rx,yy,q[0]+rx,yy,p.mid,p.dark);c.fillRect(q[0]-rx,yy,rx*2,h);el(c,q[0],q[1],rx,ry,p.dark);el(c,q[0],yy,rx,ry,p.top,p.edge);line(c,q[0]-rx,yy,q[0]-rx,q[1],p.edge,.6);for(let j=1;j<4;j++)el(c,q[0],yy+h*j/4,rx,ry,null,lit?p.glow:'#596669');if(lit){line(c,q[0]-rx*.65,yy+4,q[0]-rx*.65,q[1]-3,p.glow,2.5);glow(c,q[0],yy+h*.5,rx*2,p.glow,.17);}}
function pipe(c,x,y,u,v,col,w=5){line(c,x+1,y+2,u+1,v+2,'#161e23',w+2);line(c,x,y,u,v,col,w);line(c,x-1,y-1,u-1,v-1,'#d1d5c0',.65);}
function roofVents(c,x,y,n,p){for(let i=0;i<n;i++){const q=iso(x+i*.23,y,0);poly(c,[[q[0]-6,q[1]-3],[q[0]+2,q[1]-7],[q[0]+8,q[1]-4],[q[0],q[1]]],'#202b30','#a2aaa1',.45);line(c,q[0]-3,q[1]-3,q[0]+3,q[1]-6,p.mid,.8);}}
function windows(c,x,y,z,n,p){for(let j=0;j<n;j++){const a=iso(x,y+j*.23,z),b=iso(x,y+j*.23+.15,z);line(c,a[0],a[1],b[0],b[1],p.glow,2);line(c,a[0],a[1]+3,b[0],b[1]+3,'#172a30',.6);}}
function hazard(c,x,y,n,dir=1){for(let j=0;j<n;j++)line(c,x+j*5,y+j*2.5*dir,x+j*5+3,y+j*2.5*dir-2,j%2?'#1e2424':'#c6b45a',2.6);}
function antenna(c,x,y,z,p,h=38){const a=iso(x,y,z);line(c,a[0],a[1],a[0],a[1]-h,'#1a252b',3);line(c,a[0]-1,a[1],a[0]-1,a[1]-h,p.edge,1);line(c,a[0]-7,a[1]-h+10,a[0]+7,a[1]-h+10,p.top,1);el(c,a[0],a[1]-h,1.7,1.7,p.glow);}
function insignia(c,x,y,p){poly(c,[[x,y-7],[x+5,y],[x,y+7],[x-5,y]],p.accent,p.edge,.8);line(c,x-3,y,x+3,y,p.dark,1.5);}
function foundation(c,size,p){el(c,12,13,size*31,size*14,'#050a1058');box(c,0,0,size+.12,size+.12,0,5,{...p,top:'#606961',mid:'#3c4643',dark:'#222c2c',edge:'#77827a'});const a=iso(-size/2,size/2,6);hazard(c,a[0]+4,a[1]-1,Math.floor(size*6));for(let j=0;j<6;j++){const q=iso(size/2,-size/2+j*size/6,4);line(c,q[0],q[1],q[0],q[1]+3,'#a8b2a1',1);}}
function building(c,type,team=0,faction='dawn',t=0){const p=palette(team,faction),size=['hq','refinery','factory','airfield'].includes(type)?3:['turret','coil'].includes(type)?1:2;c.save();foundation(c,size,p);
if(type==='hq'){
 box(c,0,.08,2.6,2.45,5,24,p);box(c,-.35,-.3,1.78,1.75,29,26,p);box(c,-.35,-.3,1.92,1.85,55,6,p);box(c,-.35,-.3,1.25,1.12,61,5,p);
 const a=iso(-.4,-.3,67);insignia(c,a[0],a[1],p);windows(c,.55,-.9,46,6,p);windows(c,1.31,-.9,21,8,p);
 for(let j=0;j<5;j++){const q=iso(-1.3+j*.22,1.24,9);line(c,q[0],q[1],q[0],q[1]-14,p.top,2);}
 box(c,.65,.75,.8,.9,5,10,p);box(c,.65,.75,.55,.6,15,3,p);antenna(c,-1.05,-.95,29,p,58);antenna(c,-.8,-.65,61,p,22);
 c.save();const q=iso(-.85,.6,30);c.translate(q[0],q[1]);roofVents(c,0,0,3,p);c.restore();
 // Tall command blast door on the front face.
 const d=iso(.5,1.32,5);poly(c,[[d[0]-13,d[1]-7],[d[0]+9,d[1]-18],[d[0]+9,d[1]-3],[d[0]-13,d[1]+8]],'#18262b',p.mid);for(let j=0;j<4;j++)line(c,d[0]-12,d[1]-5+j*3,d[0]+8,d[1]-15+j*3,'#637568',.8);
}else if(type==='power'||type==='reactor'){
 box(c,-.05,0,1.72,1.7,5,12,p);cyl(c,-.2,-.28,.56,43,17,p,true);cyl(c,.62,.5,.25,24,5,p);const q=iso(-.2,-.28,62);el(c,q[0],q[1],13,6,'#253c42',p.edge);el(c,q[0],q[1],8,3,p.glow);glow(c,q[0],q[1],25,p.glow,.24);
 const a=iso(-.7,.55,17),b=iso(.6,.6,27);pipe(c,a[0],a[1],a[0],a[1]-25,p.mid,6);pipe(c,a[0],a[1]-25,b[0],b[1]-8,p.top,5);box(c,.58,-.7,.38,.38,5,21,p);antenna(c,.58,-.7,26,p,15);windows(c,.87,-.3,12,3,p);
}else if(type==='refinery'){
 box(c,-.4,-.5,2.1,1.7,5,24,p);box(c,-.4,-.5,2.2,1.8,29,4,p);cyl(c,-.75,-.65,.35,28,33,p);cyl(c,.12,-.72,.31,20,33,p,true);cyl(c,-1.05,.1,.2,48,5,p);
 box(c,.05,.9,2.45,.85,5,5,p,'#3c4f4c');const a=iso(-.8,1,11),b=iso(.9,1,11);line(c,a[0],a[1],b[0],b[1],p.glow,2);for(let j=0;j<8;j++){const q=iso(-.85+j*.25,.9,11);line(c,q[0]-9,q[1]+4,q[0]+9,q[1]-5,'#a5ac86',1.3);}hazard(c,a[0]-5,a[1]-6,9);windows(c,.66,-1,21,5,p);
 const aa=iso(-.75,-.65,53),bb=iso(.6,.2,25);pipe(c,aa[0]+10,aa[1],bb[0],bb[1],p.top,5);
}else if(type==='barracks'){
 box(c,0,.1,1.75,1.6,5,16,p);const a=iso(-.85,-.65,21),b=iso(.85,-.65,21),f=iso(.85,.83,21),e=iso(-.85,.83,21),ridge=iso(0,-.65,35),ridge2=iso(0,.83,35);poly(c,[a,ridge,ridge2,e],grad(c,a[0],a[1],ridge2[0],ridge2[1],p.top,p.mid),p.edge);poly(c,[ridge,b,f,ridge2],p.mid,p.edge);
 for(let j=0;j<6;j++){const a=iso(-.85,-.58+j*.25,22),b=iso(0,-.58+j*.25,35),d=iso(.85,-.58+j*.25,22);line(c,...a,...b,'#d3d7bd',.65);line(c,...b,...d,p.dark,1);}
 const d=iso(.8,.35,5);poly(c,[[d[0]-9,d[1]-15],[d[0]+6,d[1]-22],[d[0]+6,d[1]-2],[d[0]-9,d[1]+5]],'#182528',p.edge);line(c,d[0]-9,d[1]-15,d[0]+6,d[1]-22,p.glow,2);box(c,-.55,.72,.38,.36,5,20,p);insignia(c,-14,-18,p);antenna(c,-.6,-.6,22,p,26);
}else if(type==='factory'){
 box(c,-.1,0,2.65,2.6,5,25,p);box(c,-.5,-.4,1.8,1.8,30,13,p);box(c,-.5,-.4,1.9,1.9,43,4,p);const d=iso(1.25,.35,5);poly(c,[[d[0]-26,d[1]-15],[d[0]+13,d[1]-35],[d[0]+13,d[1]-3],[d[0]-26,d[1]+16]],'#131d23',p.edge);for(let j=0;j<6;j++)line(c,d[0]-23,d[1]-11+j*4,d[0]+10,d[1]-28+j*4,'#4b5b5c',1.2);line(c,d[0]-26,d[1]-15,d[0]+13,d[1]-35,p.glow,2.2);hazard(c,d[0]-26,d[1]-17,8,-1);
 const a=iso(-1.1,-.95,30),b=iso(1.0,-.95,72);pipe(c,a[0],a[1],a[0],a[1]-42,p.mid,6);line(c,a[0],a[1]-42,b[0],b[1],p.accent,5);line(c,a[0]-1,a[1]-49,b[0]-1,b[1]-7,p.edge,1.3);for(let j=0;j<5;j++){let x=a[0]+(b[0]-a[0])*j/5,y=a[1]-42+(b[1]-(a[1]-42))*j/5;line(c,x,y-6,x+9,y+3,p.edge,.7);}line(c,b[0],b[1],b[0],b[1]+26,p.edge,1);poly(c,[[b[0]-3,b[1]+26],[b[0]+3,b[1]+26],[b[0],b[1]+31]],'#8e9892');c.save();c.translate(-6,-43);roofVents(c,-.4,0,5,p);c.restore();cyl(c,-1,1,.2,34,5,p);windows(c,-.1,-1.3,22,4,p);
}else if(type==='radar'){
 box(c,0,.05,1.7,1.6,5,17,p);box(c,-.1,0,.6,.6,22,25,p);const q=iso(-.1,0,49);c.save();c.translate(q[0],q[1]);c.rotate(-.3+Math.sin(t*.45)*.13);poly(c,[[-26,-8],[-13,8],[11,13],[24,1]],p.dark,p.edge);c.beginPath();c.ellipse(-1,-4,28,16,.22,0,Math.PI);c.fillStyle=grad(c,-25,-15,20,15,p.edge,p.mid);c.fill();c.strokeStyle=p.edge;c.stroke();for(let j=-2;j<=2;j++)line(c,j*7,-8,j*4,8,p.dark,.6);line(c,0,9,2,-22,p.edge,2);el(c,2,-22,2,2,p.glow);c.restore();antenna(c,.7,-.6,22,p,45);windows(c,.85,-.3,17,4,p);c.save();c.translate(-22,-22);roofVents(c,0,0,2,p);c.restore();
}else if(type==='lab'){
 box(c,0,0,1.75,1.7,5,19,p);box(c,-.25,-.2,1.15,1.1,24,12,p);cyl(c,-.2,-.2,.34,36,36,p,true);const q=iso(-.2,-.2,60);for(let j=0;j<3;j++){c.save();c.translate(q[0],q[1]-j*11);c.rotate(-.25+j*.2);el(c,0,0,25-j*3,7,null,p.edge);el(c,0,0,21-j*3,5,null,p.glow);c.restore();}glow(c,q[0],q[1]-4,40,p.glow,.22);cyl(c,-.6,.65,.17,30,5,p,true);cyl(c,.7,-.55,.17,30,5,p,true);windows(c,.9,-.45,19,5,p);
}else if(type==='airfield'){
 box(c,0,0,2.95,2.95,5,3,p,'#4b5656');const pts=[iso(-1.2,-1.2,9),iso(1.2,-1.2,9),iso(1.2,1.2,9),iso(-1.2,1.2,9)];poly(c,pts,'#283239','#829391');for(let j=-1;j<1.2;j+=.35){const q=iso(j,0,10),r=iso(j+.18,0,10);line(c,...q,...r,'#b7b6a0',2);}for(let s of [-1,1]){const a=iso(-1.1,s,10),b=iso(1.1,s,10);line(c,...a,...b,'#bead68',1.5);for(let j=-1;j<=1;j+=.5){const q=iso(j,s,10);el(c,...q,1.5,1.5,p.glow);}}
 box(c,-1,-1,.5,.65,9,36,p);box(c,-1,-1,.7,.75,45,10,p);windows(c,-.63,-1.3,51,3,p);antenna(c,-1,-1,55,p,16);box(c,.85,-1,.8,.55,9,13,p);
}else if(type==='turret'){
 box(c,0,0,.88,.88,5,9,p);cyl(c,0,0,.24,12,14,p);box(c,0,0,.58,.55,26,9,p);const a=iso(.12,-.1,34);pipe(c,a[0],a[1],a[0]+25,a[1]-12,p.top,5);pipe(c,a[0]-7,a[1]+3,a[0]+18,a[1]-9,p.top,5);el(c,a[0]+25,a[1]-12,3,2,'#111c22');insignia(c,-5,-35,p);
}else if(type==='coil'){
 box(c,0,0,.9,.9,5,10,p);cyl(c,0,0,.18,40,15,p,true);for(let j=0;j<5;j++)el(c,0,-23-j*7,12-j*.65,4,p.mid,p.edge);el(c,0,-61,7,7,grad(c,-5,-66,5,-56,p.glow,p.mid),p.edge);glow(c,0,-60,25,p.glow,.3);line(c,-1,-65,8,-72,p.glow,1);line(c,8,-72,5,-76,p.glow,1);line(c,5,-76,13,-79,p.glow,.7);
}
c.restore();}
function unit(c,type,team=0,faction='dawn',angle=0,t=0){const p=palette(team,faction);c.save();
if(['rifle','rocket','engineer'].includes(type)){
 const cloth=team===0?['#a4ac7c','#68774c']:['#ac9376','#78634d'];
 const dx=Math.cos(angle),dy=Math.sin(angle)*.52,walk=Math.sin(t*9)*2.2,bob=Math.abs(Math.sin(t*9))*.4;
 el(c,3,2,8,3.2,'#0e150db0');el(c,1,0,4,1.5,'#171d1270');
 // Boots, bent knees and contrasting gaiters remain readable at normal zoom.
 for(let k of [-1,1]){const hip=k*2,knee=k*2+walk*k*.4,foot=k*3+walk*k;line(c,hip,-8,knee,-4.5,'#33392b',3.2);line(c,knee,-4.5,foot,-1,'#565e43',2.6);line(c,foot-1,-.4,foot+1.8,-.1,'#202821',2.4);line(c,hip-.6,-7,knee-.6,-4.5,'#a2a080',.6);}
 c.translate(0,-bob);
 // Radio pack behind the shoulders, fabric uniform, plate carrier and ammunition pouches.
 poly(c,[[-5,-16],[-1,-17],[0,-9],[-5,-9]],'#414c35','#252f26',.5);line(c,-4,-16,-5,-22,'#30382a',.7);
 poly(c,[[-3.5,-17],[3,-17.5],[5,-10],[3,-7],[-3,-8]],grad(c,-4,-17,4,-8,cloth[0],cloth[1]),'#303b30',.65);
 poly(c,[[-2.5,-15.5],[2.2,-16],[3.3,-10.2],[-2,-9.4]],'#525e43');line(c,-2,-15,-1.6,-9,'#c1b08a',.7);line(c,1.3,-15,2,-9,'#c1b08a',.7);
 c.fillStyle='#6d7551';c.fillRect(-2,-11,2,2.2);c.fillRect(.7,-11.5,2,2.2);line(c,-3,-8,3,-8,'#333c2d',1.2);el(c,-2.8,-15.7,1.8,1.4,p.top);el(c,3,-15.8,1.7,1.3,p.mid);line(c,-3.5,-16,-1.4,-16.6,'#d5d1ac',.5);line(c,2.3,-13.4,2.8,-10.2,'#879573',.55);el(c,-1.2,-11,.4,.4,'#d1c6a1');
 // Small visible face beneath a rounded steel helmet, with a projecting brim.
 el(c,.4,-19.1,2.7,2.8,'#bdad82');el(c,0,-21,4,2.8,grad(c,-3,-23,3,-19,p.top,p.mid),'#35422e');line(c,-4,-20.2,4,-20.8,'#263a2b',1);line(c,-2.5,-22.4,.7,-23,'#d8d5b1',.6);line(c,-2,-20,-1,-17.3,'#4d523b',.6);line(c,1,-18.3,3,-18.6,'#514e3c',.6);
 line(c,-3,-15,-4+dx*3,-12+dy*3,cloth[1],3);line(c,3,-15,3+dx*3,-11+dy*3,cloth[0],2.6);
 const wx=dx*4,wy=-12+dy*4;line(c,wx-dx*3,wy-dy*3,dx*15,-12+dy*15,'#242c26',2.1);line(c,wx,wy-.7,dx*13,-12.7+dy*13,'#747d68',.65);line(c,dx*7,-11+dy*7,dx*6,-8+dy*6,'#2b3328',1.5);el(c,dx*6,-12+dy*6,1.2,1,'#c5b18a');
 c.fillStyle=p.accent;c.fillRect(-4.1,-16,1.5,2.5);
 if(type==='rocket'){line(c,-5,-15,dx*11,-16+dy*12,'#2c392b',4.7);line(c,-5,-16,dx*11,-17+dy*12,'#8b9171',1.3);el(c,dx*11,-16+dy*12,2,2,'#1d291e');line(c,-5,-15,-7,-14,'#b4a875',3);}
 if(type==='engineer'){el(c,0,-21,4,2.8,'#c3a95b','#73633d');line(c,0,-23,0,-20,'#e5cb7f',.8);poly(c,[[3,-9],[7,-9],[7,-4],[3,-4]],'#8d794a','#383d2d',.7);line(c,4,-10,6,-10,'#c0b184',1);line(c,-3,-15,-1,-12,'#b69852',1.8);}
 c.restore();return;}
const big=type==='harvester',air=type==='gunship',hover=type==='hover',mech=type==='mech';el(c,4,5,big?25:air?28:20,air?9:8,'#06101977');
if(mech){const walk=Math.sin(t*7)*3;for(let side of [-1,1]){const x=side*8;line(c,x,-17,x+side*3,-9+walk*side,'#1b252b',6);line(c,x+side*3,-9+walk*side,x+side*2,0,'#263941',5);line(c,x,-18,x+side*3,-10+walk*side,p.mid,3);poly(c,[[x-5,-3],[x+5,-3],[x+6,1],[x-6,1]],p.top,p.dark);}poly(c,[[-12,-31],[8,-34],[14,-22],[7,-15],[-10,-17]],grad(c,-10,-32,10,-17,p.top,p.mid),p.edge);poly(c,[[-8,-30],[5,-32],[6,-26],[-7,-24]],'#152a34',p.glow);for(let s of [-1,1]){poly(c,[[s*10,-29],[s*17,-29],[s*20,-17],[s*13,-15]],p.mid,p.edge);line(c,s*16,-19,s*19+Math.cos(angle)*10,-21+Math.sin(angle)*5,p.dark,5);line(c,s*16,-20,s*19+Math.cos(angle)*10,-22+Math.sin(angle)*5,p.top,2);}insignia(c,0,-19,p);c.restore();return;}
c.translate(0,air?-5:hover?-3:0);c.scale(1,.62);c.rotate(angle);
if(air){poly(c,[[-25,-7],[-7,-9],[7,-29],[15,-29],[9,-6],[29,-2],[31,3],[7,7],[-10,27],[-18,27],[-13,7],[-25,6]],grad(c,-20,-20,20,20,p.top,p.dark),p.edge,1);poly(c,[[-23,-5],[15,-4],[25,0],[13,5],[-23,4]],p.mid,p.edge);poly(c,[[8,-4],[19,-2],[19,1],[8,3]],'#172b36',p.glow);for(let s of [-1,1]){c.fillStyle=p.dark;c.fillRect(-12,s*15-4,14,7);line(c,-11,s*15-4,1,s*15-4,p.edge,1);el(c,-13,s*15,3,3,p.glow);line(c,-2,s*23,8,s*23,p.accent,3);}line(c,-22,-4,-22,4,p.glow,2);c.restore();return;}
const w=big?45:type==='scout'?30:type==='artillery'?43:38,h=big?30:25;
if(hover){for(let s of [-1,1]){el(c,0,s*13,18,5,p.dark,p.edge);line(c,-14,s*13,13,s*13,p.glow,2);}poly(c,[[-21,-9],[5,-14],[22,-5],[22,5],[5,14],[-21,9],[-13,0]],grad(c,-20,-10,20,12,p.top,p.mid),p.edge);poly(c,[[-8,-8],[6,-9],[13,-3],[6,6],[-8,7]],p.dark,p.edge);el(c,3,-1,7,5,p.glow);line(c,5,-1,25,-1,p.mid,5);line(c,5,-2,25,-2,p.edge,1.5);c.restore();return;}
for(let s of [-1,1]){c.fillStyle='#151d24';c.fillRect(-w/2-2,s*h/2-4,w+4,8);line(c,-w/2,s*h/2-4,w/2,s*h/2-4,'#6c7878',1);for(let j=-w/2;j<w/2;j+=4){line(c,j,s*h/2-3,j,s*h/2+3,'#5b6665',1.4);el(c,j+1,s*h/2,1.1,1.8,'#a0a796');}}
poly(c,[[-w/2,-h/2+2],[w/2-5,-h/2+2],[w/2,-h/2+7],[w/2,h/2-5],[w/2-6,h/2],[-w/2,h/2]],grad(c,-20,-14,20,14,p.top,p.mid),p.edge);poly(c,[[-w/2,-h/2+2],[-w/2,h/2],[-w/2-2,h/2+3],[-w/2-2,-h/2+5]],p.dark);for(let s of [-1,1])line(c,-w/2+3,s*(h/2-4),w/2-7,s*(h/2-4),p.accent,2);
for(let j=0;j<5;j++){line(c,-w/2+4+j*4,-h/2+3,-w/2+5+j*4,-h/2+4,'#d1ccb26b',.65);el(c,-w/2+5+j*5,h/2-3,.55,.7,'#c8c6a8');}
if(big){
 // Deep armored ore hopper, raised cab and large exposed collection head.
 poly(c,[[-20,-11],[-1,-11],[4,-7],[4,12],[-20,12]],grad(c,-20,-10,4,12,'#727a52','#353e2a'),p.edge,.65);
 poly(c,[[-17,-8],[-1,-8],[1,-5],[1,8],[-17,8]],'#293d28','#a0a17d',.6);
 for(let j=0;j<11;j++){const xx=-15+hash(j,9)*14,yy=-6+hash(j,19)*12;poly(c,[[xx-2,yy+2],[xx-1,yy-3],[xx+1,yy-4],[xx+2,yy],[xx+1,yy+2]],j%2?'#7eac52':'#a4bf69');}
 for(let j=0;j<4;j++){line(c,-18+j*5,-11,-18+j*5,12,'#4b563e',1.8);line(c,-17.5+j*5,-11,-17.5+j*5,12,'#a9ad88',.6);}
 poly(c,[[5,-11],[15,-9],[20,-4],[19,11],[5,11]],grad(c,4,-10,20,10,p.top,p.mid),p.edge,.8);
 poly(c,[[8,-9],[14,-7],[17,-3],[8,-3]],'#273e36','#afb39a',.7);line(c,9,-7,13,-6,'#9cba8c',.7);poly(c,[[17,-2],[19,-1],[18,6],[16,5]],'#24392e');
 line(c,5,-10,5,9,p.accent,2);for(let j=0;j<4;j++)line(c,8,2+j*1.8,13,2+j*1.8,'#394432',.8);
 line(c,21,-9,24,-9,'#30392b',4);line(c,21,9,24,9,'#30392b',4);poly(c,[[22,-12],[29,-9],[30,8],[23,12]],'#535d43','#b0b193',.6);for(let j=0;j<6;j++)line(c,24,-9+j*3.3,28,-7+j*2.5,j%2?'#262f25':'#9d9965',1.1);
 line(c,6,9,18,9,'#d5bc67',1);line(c,-21,-8,-23,-8,'#aea375',2);line(c,-21,9,-23,9,'#aea375',2);
} 
else{el(c,-2,-2,11,8,p.dark,p.edge);poly(c,[[-12,-8],[-2,-12],[9,-8],[11,0],[5,6],[-10,5]],grad(c,-12,-12,12,6,p.top,p.mid),p.edge);const len=type==='artillery'?36:type==='scout'?22:29;line(c,4,-3,len,-3,p.dark,type==='artillery'?7:5);line(c,4,-5,len,-5,p.top,type==='artillery'?3:2);c.fillStyle='#161e23';c.fillRect(len-2,-6,5,5);poly(c,[[-8,-8],[-3,-9],[1,-6],[-3,-3],[-8,-3]],p.dark,p.edge);line(c,-7,-7,-3,-7,p.glow,1.2);if(type==='artillery'){line(c,-12,-5,-12,-15,p.edge,1);line(c,-12,-15,-9,-17,p.glow,1);}else{line(c,-w/2+3,1,-w/2+3,8,'#27382f',3);line(c,-w/2+5,2,-w/2+5,7,p.edge,.8);}}
c.restore();}
function terrainTile(c,x=0,y=0,seed=0,road=false,infected=false){
 // Sample broad continuous fields in world coordinates; adjacent diamonds share the same soil.
 const lattice=(xx,yy,scale,salt)=>{const u=xx/scale,v=yy/scale,ix=Math.floor(u),iy=Math.floor(v),fx=u-ix,fy=v-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),h=(a,b)=>hash(a*193+b*719,(seed|0)+salt);return (h(ix,iy)*(1-sx)+h(ix+1,iy)*sx)*(1-sy)+(h(ix,iy+1)*(1-sx)+h(ix+1,iy+1)*sx)*sy;};
 const field=(xx,yy)=>lattice(xx,yy,9,113)*.7+lattice(xx,yy,3.7,419)*.3;
 const n=field(x,y),warm=lattice(x,y,13,971),fine=(hash(x*71+y*397,seed)-.5)*1.2;
 const rgb=(r,g,b)=>'rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')';
 const soil=(nn,ww)=>rgb(62+nn*20+ww*12+fine,61+nn*18+ww*4+fine,43+nn*14-ww*3+fine);
 c.save();
 // A fine triangular mesh smoothly interpolates the broad terrain field across tile edges.
 const point=(u,v)=>[30*(u-v),15*(u+v)];
 poly(c,[[0,-15],[30,0],[0,15],[-30,0]],soil(n,warm));
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){const u=-.5+i/3,v=-.5+j/3,du=1/3,pp=[point(u,v),point(u+du,v),point(u+du,v+du),point(u,v+du)],nn=field(x+u+du*.5,y+v+du*.5),ww=lattice(x+u+du*.5,y+v+du*.5,13,971);poly(c,pp,soil(nn,ww),soil(nn,ww),.7);}
 c.beginPath();c.moveTo(0,-15);c.lineTo(30,0);c.lineTo(0,15);c.lineTo(-30,0);c.closePath();c.clip();
 const localSeed=(seed|0)^Math.imul(x|0,71)^Math.imul(y|0,397);
 // Sparse desaturated grass follows the same broad field as the dirt.
 if(n>.51&&warm<.7&&!road){const patch=c.createRadialGradient(0,0,0,0,0,29);patch.addColorStop(0,'#73784525');patch.addColorStop(1,'#73784500');el(c,0,0,29,14,patch);for(let j=0;j<7;j++){const xx=hash(localSeed,j+510)*46-23,yy=hash(localSeed,j+520)*20-10;line(c,xx,yy,xx-1,yy-2,'#92946b28',.65);line(c,xx,yy,xx+1.7,yy-1.3,'#3f4c2935',.7);}}
 // Low-contrast sediment, pebbles, and small wind-driven scratches.
 for(let j=0;j<12;j++){const xx=hash(localSeed,j*3)*60-30,yy=hash(localSeed,j*3+1)*30-15;c.fillStyle=j%3?'#d1bd9313':'#24291812';c.fillRect(xx,yy,1+hash(localSeed,j+99)*2.5,.5+hash(localSeed,j+301)*.6);}
 if(hash(localSeed,51)>.84){const xx=hash(localSeed,61)*40-20,yy=hash(localSeed,71)*17-8;el(c,xx+1,yy+1,2.6,1.1,'#13252455');el(c,xx,yy,2,1,'#7c81745a');}
 if(hash(localSeed,112)>.73){const xx=hash(localSeed,25)*30-15,yy=hash(localSeed,15)*12-6;line(c,xx-5,yy,xx+4,yy-2,'#16272b40',.55);line(c,xx+4,yy-2,xx+8,yy-1,'#16272b40',.55);}
 if(infected){const g=c.createRadialGradient(0,0,2,0,0,32);g.addColorStop(0,'#529c5949');g.addColorStop(.55,'#3e8f6b30');g.addColorStop(1,'#3e8f6b00');el(c,0,0,32,17,g);for(let j=0;j<5;j++){const xx=hash(localSeed,j+40)*40-20,yy=hash(localSeed,j+45)*15-7;line(c,xx,yy,xx+8,yy-2,'#8dce7a23',.8);}}
 if(road){
 // Asphalt lies as a ragged narrow ribbon across the diamond, exposing earth at its edges.
 const edge=[];for(let j=0;j<9;j++){const xx=-34+j*8.5;edge.push([xx,-5+Math.sin((x+y)*.8+j*1.6)*1.4+hash(localSeed,j+220)*1.8]);}for(let j=8;j>=0;j--){const xx=-34+j*8.5;edge.push([xx,5+Math.sin((x+y)*.8+j*1.6)*1.4-hash(localSeed,j+250)*1.6]);}poly(c,edge,grad(c,0,-8,0,8,'#323b3b','#272f33'));
 for(let j=0;j<10;j++){const xx=hash(localSeed,j+330)*60-30,yy=hash(localSeed,j+340)*10-5;line(c,xx,yy,xx+2,yy-.4,'#89928c22',.7);}if(hash(localSeed,380)>.55){const xx=hash(localSeed,381)*36-18;line(c,xx,-4,xx+3,0,'#142123aa',.8);line(c,xx+3,0,xx+1,4,'#142123aa',.8);}
 }
 c.restore();}
function rock(c,x=0,y=0,seed=1){seed=((seed|0)^Math.imul(x|0,71)^Math.imul(y|0,397));c.save();const r=10+hash(seed,1)*15,h=10+hash(seed,2)*15;el(c,4,3,r+5,r*.38,'#07151a5c');if((x<2||y<2||x>43||y>43)&&hash(seed,60)>.67){const th=h+15;line(c,-3,-3,-4,-th,'#343e2b',3);line(c,-4,-th,-5,-th-6,'#677056',1.2);for(let j=0;j<4;j++){const yy=-th+5+j*6,side=j%2?1:-1;line(c,-4,yy,-4+side*(7-j),yy-6,'#515c3b',1.4);if(j%2)el(c,-4+side*5,yy-6,5,2,'#5f6b3d90');}}
const pts=[[-r,0],[-r*.85,-h*.5],[-r*.35,-h],[r*.35,-h*.9],[r*.85,-h*.4],[r,1],[r*.25,r*.3],[-r*.45,r*.23]];poly(c,pts,grad(c,-r,-h,r,5,'#67716a','#35413e'),'#253631');poly(c,[pts[1],pts[2],pts[3],[r*.1,-h*.45],[-r*.35,-h*.3]],'#788077');poly(c,[pts[3],pts[4],pts[5],pts[6],[r*.1,-h*.45]],'#293a39');line(c,-r*.35,-h*.3,r*.1,-h*.45,'#9ca18a',.65);for(let j=0;j<3;j++){const yy=-h*.2-j*h*.2;line(c,-r*.66,yy,r*.2,yy-h*.08,'#c3b68d1b',.65);}el(c,-r*.35,0,r*.45,2,'#5c673e44');for(let j=0;j<7;j++){let xx=(hash(seed,j+7)-.5)*r,yy=-hash(seed,j+18)*h*.65;c.fillStyle='#152a2b44';c.fillRect(xx,yy,2,1);}c.restore();}
function crystal(c,k=1,amount=1,t=0){
 const seed=Math.floor((Number(k)||.5)*100003),qty=amount>1?Math.min(1,amount/950):Math.max(.1,amount),count=3+Math.floor(qty*5);
 c.save();
 // Organic dark-rooted mineral bed: clear earth contact, subdued green bounce light.
 el(c,3,4,21+qty*3,8,'#1727196b');el(c,-2,1,19,6,'#6f824c36');
 for(let j=0;j<8;j++){const x=(hash(seed,j+1)-.5)*38,y=(hash(seed,j+11)-.5)*13;el(c,x,y,1.5+hash(seed,j+99)*2,.65,'#81966255');}
 const shards=[];for(let j=0;j<count;j++)shards.push({x:(hash(seed,j+21)-.5)*30,y:(hash(seed,j+10)-.5)*13,h:9+hash(seed,j+70)*20*qty,w:3+hash(seed,j+60)*3.5});shards.sort((a,b)=>a.y-b.y);
 for(const {x,y,h,w}of shards){
  poly(c,[[x-w,y],[x-w*.7,y-h*.76],[x+w*.1,y-h],[x+w,y-h*.73],[x+w,y],[x,y+3]],'#6b913e','#8dba67',.45);
  poly(c,[[x-w*.7,y-h*.76],[x+w*.1,y-h],[x+w*.1,y-2],[x-w,y]],grad(c,x-w,y-h,x,y,'#d8e9a5','#6f9e42'));
  poly(c,[[x+w*.1,y-h],[x+w,y-h*.73],[x+w,y],[x+w*.1,y+2]],grad(c,x,y-h,x,y,'#6c9d45','#345a2c'));
  poly(c,[[x-w*.7,y-h*.76],[x+w*.1,y-h],[x+w,y-h*.73],[x+w*.1,y-h*.57]],'#b0ce77');
  line(c,x+w*.1,y-h,x+w*.1,y,'#bfd68c',.55);line(c,x-w*.65,y-h*.7,x-w*.65,y-h*.32,'#ecf2c1',.45);
  line(c,x-w*.2,y-h*.38,x+w*.6,y-h*.23,'#456c354d',.55);
 }
 // A few slow mineral motes rather than a bright neon halo.
 if(t){for(let j=0;j<3;j++){const phase=((t*.14+hash(seed,j+120))%1),x=(hash(seed,j+121)-.5)*23+Math.sin(t*.5+j)*2,y=-8-phase*25;c.globalAlpha=(1-phase)*.38;el(c,x,y,.65,.65,'#d5e6a0');}c.globalAlpha=1;}
 c.restore();
}
// Local effect sprites. progress is normalized age 0..1; all draw from local impact point.
function effect(c,type='impact',progress=0,seed=1){
 const a=Math.max(0,Math.min(1,progress));c.save();
 if(type==='muzzle'){
  c.globalAlpha=1-a;const r=3+10*(1-a);poly(c,[[0,0],[r*.35,-r*.35],[r*1.8,-r*.16],[r*.65,r*.1],[r*1.3,r*.55],[r*.25,r*.28]],'#ead18d');el(c,1,0,3*(1-a)+.1,2*(1-a)+.1,'#fff0bb');
 }else if(type==='smoke'||type==='dust'){
  for(let j=0;j<4;j++){const drift=(hash(seed,j+21)-.5)*15,xx=drift*a,yy=-a*(type==='smoke'?29:9)+j*1.8,rr=(3+j*1.4+a*13);c.globalAlpha=(1-a)*.17;const g=c.createRadialGradient(xx,yy,0,xx,yy,rr);g.addColorStop(0,type==='smoke'?'#777c69':'#a2956b');g.addColorStop(1,'transparent');el(c,xx,yy,rr,rr*(type==='dust'?.42:.86),g);}
 }else if(type==='repair'||type==='harvest'){
  for(let j=0;j<6;j++){const theta=hash(seed,j+20)*TAU,rr=4+a*12,x=Math.cos(theta)*rr,y=Math.sin(theta)*rr*.5-a*10;c.globalAlpha=(1-a)*.65;line(c,x,y,x+Math.cos(theta)*2,y-2,type==='repair'?'#e0c78d':'#bfce83',.9);}
 }else{
  const r=3+a*20;c.globalAlpha=(1-a)*.7;const g=c.createRadialGradient(0,-2,0,0,-2,r);g.addColorStop(0,a<.28?'#f3d197':'#8a8264');g.addColorStop(.3,'#a8905e77');g.addColorStop(1,'transparent');el(c,0,-2,r,r*.7,g);
  for(let j=0;j<8;j++){const theta=hash(seed,j+70)*TAU,v=8+hash(seed,j+71)*15,xx=Math.cos(theta)*v*a,yy=Math.sin(theta)*v*a*.65-12*a*(1-a);c.globalAlpha=(1-a)*.75;line(c,xx,yy,xx-Math.cos(theta)*2*(1-a),yy-1,a<.45?'#d8bd77':'#817b5f',.9);}
  c.globalAlpha=(1-a)*.24;el(c,0,3,r,r*.3,null,'#b7a77a');
 }
 c.restore();
}
// Optional screen-space atmosphere. width/height default to canvas logical dimensions.
function scene(c,time=0,width=c.canvas.width,height=c.canvas.height,strength=.22){
 c.save();const v=c.createRadialGradient(width*.43,height*.38,Math.min(width,height)*.24,width*.5,height*.5,Math.max(width,height)*.7);v.addColorStop(0,'#090f0900');v.addColorStop(1,'#13180f');c.globalAlpha=strength*.6;c.fillStyle=v;c.fillRect(0,0,width,height);
 for(let j=0;j<16;j++){const x=(hash(j,82)*width+time*(3+hash(j,45)*5))%(width+20)-10,y=(hash(j,83)*height+Math.sin(time*.13+j)*12)%height;c.globalAlpha=strength*(.08+hash(j,12)*.18);line(c,x,y,x+2,y-.7,'#d3c99d',.7);}c.restore();
}

window.AshArt={building,unit,terrainTile,rock,crystal,effect,scene};
})();

