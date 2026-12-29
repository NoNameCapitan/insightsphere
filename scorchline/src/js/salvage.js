
/* Follow the original chassis after a loss. The flight solution uses game time, map height
   and a launch velocity, with a short rebound at the contact point. No new gameplay entities. */
window.Salvage=(()=>{
 'use strict';
 const H=Ridge.height,{sin,cos,max,min,sqrt,hypot,exp}=Math;
 let soot=null;
 const sat=x=>min(1,max(0,x)),air=t=>t==='gunship',split=t=>t==='tank'||t==='artillery';
 function bind(d,u,from,s){
  if(d.kind!=='unit'||!AshModels.supports(u.type))return;
  const a=air(u.type),throwPart=split(u.type),r=(u.id*7919%1021)/1021;
  const dir=from&&Number.isFinite(from.x+from.y)?Math.atan2(u.y-from.y,u.x-from.x):r*6.28;
  const angle=dir+(r<.5?-1:1)*(.43+r*.9);
  const speed=(throwPart?.98:a?.51:.16)+.34*r,carry=a?.96:throwPart?.23:.24;
  let vx=(u.vxSim||0)*carry+speed*cos(angle),vy=(u.vySim||0)*carry+speed*sin(angle);
  const k=min(1,(a?3.2:throwPart?1.91:.78)/(hypot(vx,vy)||1));
  vx*=k;vy*=k;
  const z=a?40:throwPart?19:0,lift=a?8:throwPart?89+35*r:0,g=144,base=H(u.x,u.y);
  let at=.27;
  if(z){
   let lo=.05,hi=1.6;
   for(let j=0;j<12;j++){
    const t=(lo+hi)/2;
    if(base+z+lift*t-g*t*t>H(u.x+vx*t,u.y+vy*t))lo=t;else hi=t
   }at=hi
  }
  const edge=(x,v)=>v>0?(s.mapSize-.6-x)/v:v<0?(.1-x)/v:99;
  const limit=max(0,min(1,edge(u.x,vx)/(at+.07),edge(u.y,vy)/(at+.07)));
  d.fall={vx:vx*limit,vy:vy*limit,at,z,lift,seed:r,delay:throwPart?.36:0,aim:u.aimAngle??u.angle??0};
 }
 function landing(d,s,r,seen,play){
  const f=d.fall;if(!f||f.done||120-d.life<f.at+f.delay)return;
  f.done=true;
  const x=d.x+f.vx*f.at,y=d.y+f.vy*f.at;
  if(!seen({x,y})||r?.reducedMotion)return;
  if(air(d.type)){
   Burst.hit(s,{x,y,scale:1.23,type:'shell'},{above:1,where:'armor',dx:f.vx,dy:f.vy},r);
   play('explosion',{x,y,team:d.team,size:1.2},.7)
  }else if(split(d.type))play('turretland',{x,y,team:d.team},.65);
  s.effects.push({kind:'groundpuff',x,y,life:.56,max:.56,amount:.72,size:f.z?1.3:.71,seed:d.wreckSeed});
 }
 // Cache charred atlas components rather than re-painting or filtering each frame.
 const frames=new Map();
 function part(c,d,which,angle,team,side){
  const a=Math.round((angle||0)*16/Math.PI),key=[d.type,which,a,team,side].join('/');
  let image=frames.get(key);
  if(!image){
   image=document.createElement('canvas');image.width=304;image.height=260;
   const ctx=image.getContext('2d');ctx.scale(2.1,2.1);ctx.translate(72,88);
   if(!AshModels.piece(ctx,d.type,team,side,a*Math.PI/16,which))return;
   ctx.globalCompositeOperation='source-atop';ctx.fillStyle='#1e1713a7';ctx.fillRect(-72,-88,145,124);
   for(let i=1;i<=27;i++){
    ctx.fillStyle=i%3?'#0a0c0e99':'#e09c4780';ctx.fillRect((i*137%57)-28,-(i*73%33),i%5+1,i%3+.45)
   }
   if(frames.size>=72)frames.delete(frames.keys().next().value);frames.set(key,image)
  }
  c.drawImage(image,-72,-88,304/2.1,260/2.1);Optics.sprite(c,image,0,0,image.width,image.height,-72,-88,304/2.1,260/2.1,'scrap')
 }
 function draw(c,d,s,r,team,side,seen){
  const f=d.fall;
  if(!f||!AshModels.ready||d.kind!=='unit')return false;
  const calm=r?.reducedMotion||r?.resolvedQuality==='low'||!seen;
  const age=calm?3:120-d.life,m=age-f.delay,t=max(0,min(f.at,m)),q=t/f.at,b=max(0,m-f.at);
  const a=air(d.type),body=split(d.type),burn=f.seed-.5;
  const slide=t+.07*(1-exp(-b*13)),dx=f.vx*slide,dy=f.vy*slide;
  const x=(dx-dy)*30,y=(dx+dy)*15+H(d.x,d.y)-H(d.x+dx,d.y+dy);
  const z=b>0?max(0,b*((a?23:body?37:0)-144*b)):max(0,f.z+f.lift*t-144*t*t+H(d.x,d.y)-H(d.x+dx,d.y+dy));
  const roll=(d.type==='mech'?.75:burn*.43)*sat(age*2.4);
  c.save();c.globalAlpha=min(.99,d.life/12);
  function shadow(u,v,w,h){
   if(!soot){soot=document.createElement('canvas');soot.width=soot.height=64;const g=soot.getContext('2d'),k=g.createRadialGradient(32,32,2,32,32,32);k.addColorStop(0,'#070708e6');k.addColorStop(.5,'#0a0908b8');k.addColorStop(.8,'#0d0a0852');k.addColorStop(1,'#0d0a0800');g.fillStyle=k;g.fillRect(0,0,64,64)}
   c.drawImage(soot,u-w*1.3,v-h*1.35,w*2.6,h*2.7)
  }
  if(!a){
   c.save();if(!body)c.translate(x,y);
   shadow(1,2,24,10);c.rotate(roll);c.scale(1,d.type==='mech'?.62:.89);
   part(c,d,'base',d.angle,team,side);
   if(body){shadow(0,-11,9,4);}
   c.restore()
  }
  if(a||body){
   c.save();c.translate(x,y);
   shadow(0,1,a?21:11,a?7:5);
   c.translate(0,-z);c.rotate((burn<0?-1:1)*(a?1.1:3.5)*q+min(.3,b)*burn);
   if(body){c.scale(1,.76);c.translate(0,19)}
   part(c,d,body?'top':'base',(a?d.angle:f.aim)+q*burn*(a?5:2.8),team,side);c.restore()
  }
  if(seen){
   if(!body)c.translate(x,y-z);
   AshFeel.wreckFire(c,d,s.time)
  }
  c.restore();return true
 }
 return {bind,landing,draw}
})();

