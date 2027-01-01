
/* Hand-built bounded animation sequences: flash, pressure, fragments, fire, soot. Original artwork. */
(()=>{'use strict';const TAU=Math.PI*2,clamp=v=>Math.max(0,Math.min(1,v));
const noise=(n,s)=>{const v=Math.sin(n*127.1+s*311.7)*43758.5453;return v-Math.floor(v);};
function oval(c,x,y,rx,ry,color,alpha){const prior=c.globalAlpha;if(alpha!==undefined)c.globalAlpha=clamp(alpha);c.fillStyle=color;c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);c.fill();c.globalAlpha=prior;}
function cloud(c,x,y,rx,ry,color,seed){
 c.beginPath();for(let i=0;i<16;i++){const a=i/16*TAU,r=1+Math.sin(a*3+seed)*.12+Math.sin(a*7+seed*2)*.06,xx=x+Math.cos(a)*rx*r,yy=y+Math.sin(a)*ry*r;i?c.lineTo(xx,yy):c.moveTo(xx,yy);}c.closePath();
 const g=c.createRadialGradient(x-rx*.25,y-ry*.3,0,x,y,rx*1.12);g.addColorStop(0,color);g.addColorStop(.52,color);g.addColorStop(1,'#30332c');c.fillStyle=g;c.fill();
}
function line(c,x,y,x2,y2,color,w=1){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();}
function draw(c,e,iso,options={}){
 if(!['explosion','muzzle','shot','debris','armorhit','pulsehit','plasma','braceLand','footfall','volley'].includes(e.kind))return false;
 const q=iso(e.x,e.y),q0=q,t=clamp(1-e.life/e.max),phase=Math.floor(t*18)/18,seed=e.seed||Math.floor(e.x*43+e.y*17),low=options.quality==='low',reduced=!!options.reducedMotion;
 c.save();c.translate(q.x,q.y);
 if(['braceLand','footfall','volley'].includes(e.kind)){
  const size=e.kind==='footfall'?.45:e.kind==='braceLand'?1.2:1.5;c.scale(size,size);if(!reduced){c.globalAlpha=(1-t)*.3;c.strokeStyle='#ad9c78';c.lineWidth=1.2;c.beginPath();c.ellipse(0,2,7+t*36,3+t*14,0,0,TAU);c.stroke();for(let j=0;j<(low?2:4);j++){const a=j*1.7+seed,r=5+t*18;c.globalAlpha=(1-t)*.22;cloud(c,Math.cos(a)*r,Math.sin(a)*r*.4,3+t*7,2+t*3,'#8a8168',j+seed);}}
 }else if(e.kind==='armorhit'){
  c.translate(0,-16);const a=e.angle||0;c.globalAlpha=(1-t)*.9;if(t<.3)oval(c,0,0,4*(1-t),2*(1-t),'#fff1bd');if(!reduced)for(let j=0;j<(low?3:6);j++){const theta=a+(j-2.5)*.38,r=4+t*(14+noise(j,seed)*13);line(c,Math.cos(theta)*r*.5,Math.sin(theta)*r*.4,Math.cos(theta)*r,Math.sin(theta)*r*.65-t*5,j%2?'#d8b37b':'#e9d9a5',j%2?.8:1.3);}c.globalAlpha=(1-t)*.22;cloud(c,-t*3,-t*6,3+t*5,2+t*4,'#6f7465',seed);
  if(e.critical){c.globalAlpha=1-t;c.fillStyle='#ffe0a0';c.font='bold 9px monospace';c.textAlign='center';c.fillText(window.AshI18n.t('spearhead.critical'),0,-39);}else if(e.tag)Arms.label(c,e.tag,t);
 }else if(e.kind==='plasma'){
  const q=((v)=>({x:v.x-q0.x,y:v.y-q0.y}))(iso(e.tx,e.ty)),sy=-25,ey=q.y-(e.air?49:14),head=Math.min(1,t*2.5),tail=Math.max(0,head-.32),color=e.army==='legion'?'#f1b784':'#a0e2d7';
  c.globalAlpha=(1-t)*.85;line(c,q.x*tail,sy+(ey-sy)*tail,q.x*head,sy+(ey-sy)*head,color,e.pulse?8:5);c.globalAlpha=1-t;line(c,q.x*tail,sy+(ey-sy)*tail,q.x*head,sy+(ey-sy)*head,'#f3fff0',1.6);if(!reduced&&head<1)oval(c,q.x*head,sy+(ey-sy)*head,e.pulse?4:2.6,2.1,'#e8ffd3');
 }else if(e.kind==='pulsehit'){
  c.translate(0,-13);const color=e.army==='legion'?'#e6a27e':'#a3e3da';c.globalAlpha=(1-t)*.8;for(let j=0;j<(low?1:2);j++){c.strokeStyle=color;c.lineWidth=1.4;c.beginPath();c.ellipse(0,0,11+t*22+j*4,6+t*12+j*2,0,0,TAU);c.stroke();}if(!reduced)for(let j=0;j<4;j++){const a=j*1.57;line(c,Math.cos(a)*5,Math.sin(a)*4,Math.cos(a)*16,Math.sin(a)*11,color,1.2);}
 }else if(e.kind==='explosion'){
  const size=Math.min(3,e.size||1),h=e.air?48:5;c.translate(0,-h);c.scale(size,size);
  // Pressure skirt stays on the ground; separate ash puffs rise above the fireball.
  if(!reduced&&t<.48){c.globalAlpha=(1-t/.48)*.46;c.strokeStyle='#d8c3a0';c.lineWidth=1.5;c.beginPath();c.ellipse(0,h,6+t*65,2+t*25,0,0,TAU);c.stroke();}
  if(!reduced&&t<.7){const a=1-t/.7;for(let j=0;j<(low?3:6);j++){const d=noise(j+60,seed)*TAU,r=8+t*(26+noise(j+61,seed)*18);oval(c,Math.cos(d)*r,h+Math.sin(d)*r*.42-t*4,3+t*6,1.6+t*2.6,j%2?'#6b5a3e':'#4c4330',a*.2);oval(c,Math.cos(d)*r,h+Math.sin(d)*r*.42-t*4,1.8+t*3.5,1+t*1.6,'#5a4c34',a*.25);}}
  if(t>.22){const a=clamp((t-.22)/.2)*clamp((1-t)/.45);oval(c,1,-6-t*10,9+t*8,7+t*6,'#191712',a*.55);if(!low)oval(c,-3,-10-t*16,6+t*7,5+t*5,'#24221b',a*.4);}
  const count=low?4:7;
  for(let j=0;j<count;j++){
   const delay=noise(j,seed)*.16,a=clamp((phase-delay)/.84);if(phase<delay)continue;
   const direction=noise(j+9,seed)*TAU,spread=4+a*(9+noise(j+21,seed)*13),x=Math.cos(direction)*spread,y=-a*(18+noise(j+41,seed)*28)+Math.sin(direction)*spread*.55,r=(4+noise(j+7,seed)*5)+Math.sin(a*Math.PI*.85)*(7+noise(j+18,seed)*6);
   c.globalAlpha=clamp(1-a)*.86;cloud(c,x+2,y+3,r*1.14,r*.88,a<.25?'#88654c':a<.55?'#666257':'#474e47',seed+j);
   if(a<.52){c.globalAlpha=(1-a/.52)*.97;cloud(c,x-1,y-1,r*.84,r*.76,a<.18?'#ffd79a':'#c1814b',seed+j+3);if(a<.24)oval(c,x-1,y-2,r*.45,r*.40,'#fff1c8');}
   if(!low){const alpha=c.globalAlpha;c.globalAlpha=alpha*.22;for(let k=0;k<3;k++){const angle=noise(k+j*5,seed)*TAU,rr=r*(.4+noise(k+j*7,seed)*.32);oval(c,x+Math.cos(angle)*r*.64,y+Math.sin(angle)*r*.45,rr*.38,rr*.27,a<.35?'#eed09a':'#8b8d7a');}c.globalAlpha=alpha;}
  }
  if(t<.16){c.globalAlpha=(1-t/.16)*.95;oval(c,0,-4,7+t*29,5+t*20,'#fff2cb');}
  if(!reduced&&t>.18&&t<.8){c.globalAlpha=(1-t)*.23;cloud(c,6,-12-t*32,9+t*17,7+t*16,'#444a40',seed+23);}
  if(!reduced&&!low&&t<.72)for(let j=0;j<8;j++){const a=noise(j+80,seed)*TAU,v=18+noise(j+90,seed)*24,x=Math.cos(a)*v*t,y=Math.sin(a)*v*t*.56-Math.sin(t*Math.PI)*16;c.globalAlpha=(1-t/.72)*.9;line(c,x,y,x-Math.cos(a)*3,y-Math.sin(a)*1.5,j%3?'#d3a76b':'#eee1ab',1);}
 }else if(e.kind==='muzzle'){
  const a=e.angle||0;c.translate(Math.cos(a)*(e.offset??12),Math.sin(a)*(e.offset??12)-(e.height||13));c.rotate(a);
  const heavy=['tank','artillery','mech','turret','gunship','bastion','squall','longshot','cinder'].includes(e.weapon),length=heavy?18:10;
  const legion=e.army?e.army==='legion':e.team===1;if(heavy&&!reduced&&!low&&t<.6){c.globalAlpha=(1-t/.6)*.5;oval(c,2,-5-t*6,2+t*5,1.5+t*3,'#9d988a');oval(c,2,5+t*6,2+t*5,1.5+t*3,'#9d988a');}
  if(t<.5){c.globalAlpha=1-t*.8;c.fillStyle=t<.22?(legion?'#ffd1b0':'#fff1bd'):(legion?'#e26a3c':'#d9a35a');c.beginPath();c.moveTo(-3,-3);c.lineTo(length*(1-t*.5),-1);c.lineTo(5,4);c.lineTo(0,2);c.closePath();c.fill();oval(c,1,0,heavy?5:3,heavy?3:1.6,'#fff2cb');}
  if(!reduced){c.globalAlpha=(1-t)*.38;oval(c,4+t*9,-t*3,2+t*5,1+t*3,'#a9a48e');}
 }else if(e.kind==='shot'){
  const end=((v)=>({x:v.x-q0.x,y:v.y-q0.y}))(iso(e.tx,e.ty)),sy=e.fromHeight||14,ey=e.air?49:12;c.globalAlpha=(1-t)*.8;
  const a=Math.max(0,t-.35),b=Math.min(1,t+.56);line(c,end.x*a,(end.y-ey+sy)*a-sy,end.x*b,(end.y-ey+sy)*b-sy,(e.army?e.army==='legion':e.team===1)?'#f0a383':'#ead4a2',e.weapon==='scout'?1.25:.85);
 }else if(e.kind==='debris'){
  if(!reduced){const angle=(e.seed||seed)*.7+t*8;c.translate(0,-Math.sin(t*Math.PI)*27-3);c.rotate(angle);c.globalAlpha=1-t;c.fillStyle=t<.2?'#d9b17a':e.color||'#626459';c.fillRect(-1.5,-1,3,2);}
 }else{
  // Infantry loss: a short dust-and-fabric fall, instead of a tank fireball.
  c.globalAlpha=(1-t)*.65;oval(c,0,-2-t*4,3+t*9,2+t*3,'#92917a');if(!reduced){line(c,-2,-10*(1-t),4,-3,'#505b4d',3);line(c,1,-4,6+t*4,-1,'#343f37',2);}
 }
 c.restore();return true;
}
window.AshCombatFX={draw};
})();

