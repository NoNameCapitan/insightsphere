
/* Animated, state-driven machinery over the retained industrial architecture. */
(()=>{'use strict';const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function line(c,x,y,xx,yy,color,w=1){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();}
function tick(state,dt,api){for(const b of state.buildings){if(b.type!=='factory'||b.hp<=0)continue;const power=api.power(b.team),job=api.job(b),same=job&&b.bayJob===job.id,prior=same?(b.bayLastProgress||0):0;
 const elapsed=job&&!job.paused&&!job.ready?Math.min(dt*1.5,Math.max(0,job.progress-prior)*(job.time||14)):0,working=elapsed>1e-7;
 b.bayJob=job?.id??null;b.bayLastProgress=job?.progress||0;b.workPhase=(Number.isFinite(b.workPhase)?b.workPhase:0)+elapsed;b.bayProgress=job?.progress||0;b.bayProduct=job?.type||null;b.bayWorking=working;
 const rolling=(b.rolloutUntil||0)>state.time,target=job?.paused||job&&!working?(b.doorOpen||0):rolling?1:working?job.progress>.8?1:.48:power?0:b.doorOpen||0,rate=rolling?(power?1:.5):job?Math.min(1.5,elapsed/Math.max(.001,dt)):power?1:0;
 b.doorOpen=clamp((b.doorOpen||0)+clamp(target-(b.doorOpen||0),-dt*.8*rate,dt*.95*rate));b.bayPowered=power;b.fanPhase=(b.fanPhase||0)+dt*5.5*(job?Math.min(1,elapsed/Math.max(.001,dt)):power?1:0);
}}
// The gate of the hall rolls up: behind it lies the same picture with an open bay, so the crane and the yard stay in place.
const GATE=[[-42.7,-31],[-9.7,-14.4],[-9.7,9.2],[-42.7,-7.3]];
function draw(c,b,time,options={}){
 if(b.type!=='factory')return false;const door=options.reducedMotion?(b.bayWorking?.48:0):clamp(b.doorOpen||0),phase=options.reducedMotion?0:b.workPhase||0,army=options.army||0;
 const [x0,x1,x2,x3]=GATE,mix=(p,q,k)=>[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k];
 if(door>.02){
  c.save();c.beginPath();[mix(x3,x0,door),mix(x2,x1,door),x2,x3].forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
  AshBuildings.blit(c,army,'factoryopen',0,0,0,false);
  const glow=b.bayWorking?.16+Math.max(0,Math.sin(phase*12.7))*.12:.05;c.fillStyle=army===1?'#a03a1c':army===2?'#2c6f8c':'#8a6a2a';c.globalAlpha=glow;c.fillRect(-45,-33,38,44);c.globalAlpha=1;
  if(b.bayProduct&&options.unit){c.save();c.translate(-24,0);c.scale(.50,.50);c.globalAlpha=b.bayWorking?.40+.6*clamp(b.bayProgress):.95;options.unit(c,b.bayProduct,army,2.45);c.restore()}
  if(b.bayWorking)for(const side of [-1,1]){
   // Two welding arms work round the chassis.
   const x=side<0?-40:-13,y=side<0?-20:-9,xx=x+Math.sin(phase*1.8+side)*4,yy=y+3-Math.cos(phase*1.3+side)*3,tx=-25+Math.sin(phase*2.3+side)*7,ty=-5+Math.cos(phase*1.7+side)*3;
   line(c,x,y,xx,yy,'#15181a',3.2);line(c,x,y,xx,yy,'#8d9296',1.3);line(c,xx,yy,tx,ty,'#202426',2.4);line(c,xx,yy,tx,ty,'#a9adb0',.9);
   if(!options.reducedMotion&&Math.sin(phase*29+side)>-.1){c.save();c.globalCompositeOperation='lighter';c.fillStyle='#d6f0ff';c.globalAlpha=.9;c.fillRect(tx-1,ty-1,2.2,2.2);c.globalAlpha=.18;c.beginPath();c.ellipse(tx,ty,9,5.5,0,0,TAU);c.fill();for(let j=0;j<4;j++){const a=phase*7+j*1.8,r=3+(phase*17+j*2)%7;line(c,tx,ty,tx+Math.cos(a)*r,ty+Math.sin(a)*r*.6+2,'#f4c67a',.6)}c.restore()}
  }
  c.restore()
 }
 // The beacon over the gate tells the state of the line: no power, idle, assembly, rollout.
 const on=!b.bayPowered?'#5a2018':b.bayWorking?'#ffc94a':(b.rolloutUntil||0)>options.simTime?'#9dff7a':'#5f7a52';c.fillStyle='#16181a';c.fillRect(-8.6,-20.6,4.6,4.6);c.fillStyle=on;c.fillRect(-7.6,-19.6,2.6,2.6);
 if(b.bayWorking&&!options.reducedMotion&&Math.sin(time*7)>0){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.35;c.beginPath();c.arc(-6.3,-18.3,5,0,TAU);c.fill();c.restore()}
 return true
}
window.ScorchFoundry={tick,draw};
})();

