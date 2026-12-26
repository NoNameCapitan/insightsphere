
/* Animated, state-driven machinery over the retained industrial architecture. */
(()=>{'use strict';const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function poly(c,p,fill,stroke){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=.8;c.stroke();}}
function line(c,x,y,xx,yy,color,w=1){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();}
function tick(state,dt,api){for(const b of state.buildings){if(b.type!=='factory'||b.hp<=0)continue;const power=api.power(b.team),job=api.job(b),same=job&&b.bayJob===job.id,prior=same?(b.bayLastProgress||0):0;
 const elapsed=job&&!job.paused&&!job.ready?Math.min(dt*1.5,Math.max(0,job.progress-prior)*(job.time||14)):0,working=elapsed>1e-7;
 b.bayJob=job?.id??null;b.bayLastProgress=job?.progress||0;b.workPhase=(Number.isFinite(b.workPhase)?b.workPhase:0)+elapsed;b.bayProgress=job?.progress||0;b.bayProduct=job?.type||null;b.bayWorking=working;
 const rolling=(b.rolloutUntil||0)>state.time,target=job?.paused||job&&!working?(b.doorOpen||0):rolling?1:working?job.progress>.8?1:.48:power?0:b.doorOpen||0,rate=rolling?(power?1:.5):job?Math.min(1.5,elapsed/Math.max(.001,dt)):power?1:0;
 b.doorOpen=clamp((b.doorOpen||0)+clamp(target-(b.doorOpen||0),-dt*.8*rate,dt*.95*rate));b.bayPowered=power;b.fanPhase=(b.fanPhase||0)+dt*5.5*(job?Math.min(1,elapsed/Math.max(.001,dt)):power?1:0);
}}
function draw(c,b,time,options={}){
 if(b.type!=='factory')return false;const enemy=options.enemy===true,accent=enemy?'#ca5e43':'#d6b357',edge=enemy?'#68716b':'#7e876c',door=options.reducedMotion?(b.bayWorking?.48:0):clamp(b.doorOpen||0),phase=options.reducedMotion?0:b.workPhase||0;
 c.save();
 // Replace the immobile vehicle painted into the inherited sprite with a worn service apron.
 // Real queued units are drawn inside the aperture below; idle factories contain no fake tank.
 poly(c,[[-43,-13],[5,5],[-17,19],[-65,1]],'#676b5c','#81836b');c.save();poly(c,[[-43,-13],[5,5],[-17,19],[-65,1]]);c.clip();
 for(let i=0;i<85;i++){const x=-66+(i*13.713%73),y=-14+(i*7.317%35);c.fillStyle=i%4?'#202a2254':'#b6ac8140';c.fillRect(x,y,i%9===0?3:1,.7);}
 for(let i=0;i<5;i++){const x=-43+i*12,y=-13+i*4.5;line(c,x,y,x-22,y+14,'#313d325f',.6);}line(c,-50,-3,-2,15,'#baa87877',.8);line(c,-45,-6,-63,5,'#353e3080',2.3);line(c,-12,6,-30,17,'#353e3080',2.3);c.restore();
 // The opening follows the existing left-front wall, with its own depth, jamb and roll-up shutter.
 const opening=[[-43,-41],[5,-24],[5,5],[-43,-13]];poly(c,opening,'#0b100e','#4f5645');c.save();poly(c,opening);c.clip();
 const glow=b.bayWorking?.13+Math.max(0,Math.sin(phase*12.7))*.10:0;c.fillStyle=enemy?'#5d221c':'#4b4b2a';c.globalAlpha=.2+glow;c.fillRect(-45,-43,55,54);c.globalAlpha=1;
 for(let i=0;i<7;i++)line(c,-50+i*10,-9,-4+i*10,8,'#48503a',.8);
 if(b.bayProduct&&options.unit){c.save();c.translate(-17,-5);c.scale(.57,.57);c.globalAlpha=b.bayWorking?.40+.6*clamp(b.bayProgress):.95;options.unit(c,b.bayProduct,enemy?1:0,2.45);c.restore();}
 if(b.bayWorking){
  // Two hydraulic welding manipulators articulate around the chassis, rather than flashing a lamp.
  for(const side of [-1,1]){const x=side<0?-39:2,y=side<0?-22:-8,xx=x+Math.sin(phase*1.8+side)*6,yy=y-9-Math.cos(phase*1.3+side)*4,tx=-17+Math.sin(phase*2.3+side)*9,ty=-13+Math.cos(phase*1.7+side)*4;line(c,x,y,xx,yy,'#151b16',4);line(c,x,y,xx,yy,edge,1.7);line(c,xx,yy,tx,ty,'#242d23',3);line(c,xx,yy,tx,ty,'#8b9479',1);c.fillStyle='#a1a58b';c.fillRect(xx-1.6,yy-1.6,3.2,3.2);
   if(!options.reducedMotion&&Math.sin(phase*29+side)>-.1){c.save();c.globalCompositeOperation='lighter';c.fillStyle='#c6e8ed';c.globalAlpha=.9;c.fillRect(tx-1,ty-1,2.4,2.4);c.globalAlpha=.16;c.beginPath();c.ellipse(tx,ty,10,6,0,0,TAU);c.fill();for(let j=0;j<4;j++){const a=phase*7+j*1.8,r=3+(phase*17+j*2)%8;line(c,tx,ty,tx+Math.cos(a)*r,ty+Math.sin(a)*r*.6+2,'#f4c67a',.65);}c.restore();}}
 }
 c.save();c.translate(0,-door*43);poly(c,opening,enemy?'#303831':'#414b3b','#a0a78a');
 for(let j=0;j<13;j++){const y=-44+j*4.2;line(c,-46,y,11,y+19,'#171f18',1.5);line(c,-46,y+1.1,11,y+20.1,edge,.5);for(let k=0;k<4;k++){const x=-42+k*14,yy=y+(x+45)*19/54;line(c,x,yy+2,x+3,yy+3.1,j%3?'#272e2455':'#b8ab783d',.6);}}
 for(let i=0;i<130;i++){const x=-43+(i*17.137%48),y=-43+(i*11.713%55);c.fillStyle=i%3?'#171d1640':'#b5ad7833';c.fillRect(x,y,i%5===0?2.5:1,.6);}line(c,-43,-13,5,5,accent,1.6);for(let j=0;j<6;j++){const x=-42+j*9,y=-9+(x+45)*19/54;line(c,x,y,x+5,y+1.8,j%2?'#1c231a':accent,3);}c.restore();c.restore();
 // Heavy side guides and a moving crane hook tie the mechanism to the original gantry.
 line(c,-44,-41,-44,-12,'#1b241b',2);line(c,6,-24,6,6,'#252d22',2);line(c,-44,-41,6,-23,edge,1.1);line(c,-44,-41,-44,-12,accent,.5);
 const hx=-34+Math.sin(phase*.65)*14,hy=-63+(hx+34)*.35;line(c,hx,hy,hx,hy+12+(b.bayWorking?Math.sin(phase*.8)*4:0),'#1b211a',1);line(c,hx,hy+12,hx-2,hy+15,edge,1.6);line(c,hx-2,hy+15,hx+2,hy+16,edge,1.6);
 if(enemy){
  // Legion's factory receives an armored roof cowl and canted blast baffles, a different outline.
  poly(c,[[-13,-67],[12,-78],[47,-61],[22,-48]],'#222c28','#6c7769');poly(c,[[22,-48],[47,-61],[47,-51],[22,-38]],'#17231f','#536052');
  for(let i=0;i<5;i++)line(c,-4+i*8,-64+i*3,11+i*8,-69+i*3,'#101a16',3);line(c,22,-46,45,-57,accent,2.5);
  for(const x of [-69,61]){poly(c,[[x-8,15],[x+6,9],[x+4,-12],[x-6,-7]],'#202d27','#65725f');line(c,x-5,8,x+4,4,accent,2);}
 }else{
  for(const [x,y]of [[7,-58],[30,-49]]){c.fillStyle='#1c271e';c.beginPath();c.ellipse(x,y,8,4.2,0,0,TAU);c.fill();c.strokeStyle='#9aab85';c.lineWidth=.8;c.stroke();for(let j=0;j<4;j++){const a=(options.reducedMotion?0:(b.fanPhase||0))+j*Math.PI/2;line(c,x,y,x+Math.cos(a)*6,y+Math.sin(a)*3.1,'#647454',1.8);}}
  line(c,-62,-57,-62,-32,accent,1.3);line(c,-62,-57,-34,-48,accent,1.3);
 }
 // Status is an actual machine state: offline, idle, assembly, rollout.
 c.fillStyle=!b.bayPowered?'#703b2e':b.bayWorking?'#f0c45e':(b.rolloutUntil||0)>options.simTime?'#a8d688':'#71865c';c.fillRect(17,-21,3,4);c.fillRect(22,-19,3,4);c.restore();return true;
}
window.ScorchFoundry={tick,draw};
})();

