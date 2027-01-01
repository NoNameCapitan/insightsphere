
/* Fixed-step gameplay using grid coordinates and projected heights. */
window.Motion=(()=>{
 'use strict';
 const HEAVY=Roster.set(['tank','artillery','mech'],'squall','longshot'),sat=x=>Math.max(0,Math.min(1,x)),clamp=(x,m)=>Math.max(-m,Math.min(x,m)),H=Ridge.height;
 const SMALL=Roster.set(['rifle','scout'],'cinder','surge'),LIGHT=Roster.set(['engineer','rifle','rocket']),small=t=>SMALL.has(t),light=t=>LIGHT.has(t);
 const dimensions=Roster.table({tank:[.66,26],scout:[.52,19],mech:[.59,42],artillery:[.69,25],harvester:[.78,31],mcv:[.82,33],gunship:[.63,58],hover:[.56,23]},{bastion:[.76,30],sapphire:[.62,27],cinder:[.54,23],surge:[.60,30]});
 function muzzle(u,t){
  const aim=AshDynamics.heading(t.x-u.x,t.y-u.y),a=u.kind==='building'?aim:u.aimAngle??aim,sin=Math.sin(a),cos=Math.cos(a);
  // The shell leaves the barrel that is drawn: tables follow the model of each army.
  const m=u.kind==='building'?null:light(u.type)?AshInfantry.muzzle(u.type,a,Drill.on(u,'dig')?'mg':Drill.on(u,'storm')?'hip':Drill.on(u,'lock')?'lock':u.pinned?'prone':u.type==='rocket'||u.hold||u.id%3===0?'kneel':'aim'):AshModels.muzzle(u.type,u.army||'dawn',a,u.shots||0);
  const off=u.type==='turret'?13:8,x=m?m.x:off*cos,y=m?m.y:.6*off*sin;
  let v={x:u.x+x/60+y/30,y:u.y+y/30-x/60,height:(m?m.height:u.type==='turret'?38:23)+(u.type==='gunship'?38:0),offset:0,angle:Math.atan2(sin*.6,cos)};
  const d=Math.hypot(t.x-u.x,t.y-u.y),r=Math.hypot(v.x-u.x,v.y-u.y),k=Math.min(1,d*.64/(r||1));
  v.x=u.x+(v.x-u.x)*k;v.y=u.y+(v.y-u.y)*k;
  v.height+=H(u.x,u.y)-H(v.x,v.y);return v
 }
 function advantage(u,t){
  if(u.type==='gunship'||t.type==='gunship')return 0;
  return sat((H(u.x,u.y)-H(t.x,t.y)-3)/42);
 }
 function create(from,t,m,p,kind=from.type){
  const style=ScorchPacks.get(kind);
  // Sample once at firing time. A turn or a brake can still defeat the prediction.
  const dt0=Math.hypot(t.x-m.x,t.y-m.y)/style.speed;
  const vx=t.kind==='unit'?t.vxSim||0:0,vy=t.kind==='unit'?t.vySim||0:0;
  const shell=style.shape==='shell',distance=Math.hypot(t.x-from.x,t.y-from.y);
  const far=sat((distance-4)/6);
  const lead=Math.min(dt0*(shell?.24-.15*far:style.shape==='rocket'?.47:.56),(shell?.48-.20*far:.48)/(Math.hypot(vx,vy)||1));
  let tx=t.x+vx*lead,ty=t.y+vy*lead;
  const uphill=advantage(t,from);
  if(shell||uphill>0||p.spread){
   // Separate shooter-local sequence persists across saves.
   let seed=from.shellSeed??Math.imul(from.id||1,0x9e3779b1);
   const sample=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296};
   const angle=sample()*2*Math.PI,r=Math.sqrt(sample())*distance*Depth.aim(from)*(shell?.034+.026*far-.01*advantage(from,t)+.014*uphill:.021*uphill)+(p.spread?p.spread*Math.sqrt(sample()):0);
   tx+=r*Math.cos(angle);ty+=r*Math.sin(angle);from.shellSeed=seed;
  }
  const span=Math.hypot(tx-m.x,ty-m.y);
  const total=Math.max(style.time,span/style.speed),shape=style.shape;
  const curve=shape==='shell'?Math.min(style.arc,Math.max(19,total*total*52)):style.arc*Math.min(1,span/3);
  const z0=H(m.x,m.y)+m.height,z1=H(tx,ty)+(t.kind==='ground'?0:p.toAir?49:t.kind==='building'?24:light(t.type)?11:t.type==='mech'?25:16);
  return {...p,x:m.x,y:m.y,sx:m.x,sy:m.y,tx,ty,z0,z1,z:z0,curve,life:0,total,startHeight:m.height,endHeight:z1-H(tx,ty),type:shape,speed:style.speed,weapon:kind,source:from.id,target:t.id,team:from.team,short:kind===from.type&&small(from.type),pin:t.kind==='ground',profile:1,scale:style.radius}
 }
 function position(p,t){
  const r=p.type==='rocket'&&p.profile?t*(.72+.28*t):t;
  const x=p.sx+(p.tx-p.sx)*r,y=p.sy+(p.ty-p.sy)*r;
  const z=p.profile?p.z0+(p.z1-p.z0)*r+4*p.curve*r*(1-r):Ridge.flight(p,r);
  return {x,y,z}
 }
 function move(s,p,dt,a){
  const prev=p.life/p.total;p.life=Math.min(p.total,p.life+dt);
  const end=p.life/p.total,span=Math.hypot(p.tx-p.sx,p.ty-p.sy);
  const checks=Math.min(12,Math.max(1,Math.ceil(span*(end-prev)*5)));
  let unit=a.entity(p.target);
  if(unit&&(!unit.hp||unit.hp<=0||unit.team===p.team&&!p.force))unit=null;
  const isBuilding=unit?.kind==='building',size=isBuilding?a.size(unit):0;
  const rad=unit?(isBuilding?Math.max(.46,size*.42):dimensions[unit.type]?.[0]??.33):0;
  let hit=null,where='ground',floor=0;
  for(let i=1;i<=checks;i++){
   const time=prev+(end-prev)*i/checks,q=position(p,time);p.x=q.x;p.y=q.y;p.z=q.z;floor=H(q.x,q.y);
   if(q.z<floor+.45&&time<.999){p.z=floor;where='ridge';break}
   if(!p.toAir&&q.z<floor+21){
    let wall=a.wall(q.x,q.y);
    if(wall&&wall.hp>0&&(p.force||wall.team!==p.team)&&wall.id!==p.source){hit=wall;where='building';break}
   }
   if(unit&&time>.08){
    const k=(time-end)*p.total,ux=unit.x+(unit.vxSim||0)*k,uy=unit.y+(unit.vySim||0)*k;
    const dx=q.x-ux,dy=q.y-uy,dz=q.z-H(ux,uy);
    if((isBuilding?Math.max(Math.abs(dx),Math.abs(dy))<=rad:dx*dx+dy*dy<=rad*rad)&&dz<=(isBuilding?65:dimensions[unit.type]?.[1]??21)+2&&(!p.toAir||dz>=36)){
      hit=unit;where=isBuilding?'building':p.toAir?'air':light(unit.type)?'soft':'armor';break
    }
   }
   if(time<1)continue;
   if(!hit&&p.toAir)where='air';
   if(!hit&&!p.toAir)p.z=floor;
  }
  if(!hit&&where!=='ridge'&&end<1)return null;
  const targetX=p.tx,targetY=p.ty;
  p.dead=true;p.tx=p.x;p.ty=p.y;p.toAir=where==='air';
  const dx=targetX-p.sx,dy=targetY-p.sy;
  let skip=null;
  if(where==='armor'&&p.type==='bullet'&&hit){
   const inv=1/(Math.hypot(dx,dy)||1),a=dx*inv,b=dy*inv;
   const x=p.x-hit.x,y=p.y-hit.y,n=1/(Math.hypot(x,y)||1),nx=x*n,ny=y*n,dot=a*nx+b*ny;
   if(dot<0&&dot>-.57)skip=Math.atan2(b-2*dot*ny,a-2*dot*nx)
  }
  return {hit,where,above:Math.max(0,p.z-floor),dx,dy,skip}
 }
 // Sample the segment between a blast and the exposed side of a target.
 // A wall never shields itself. Check the incident side even when the shell hit the wall.
 function transmission(p,r,e,a,dist){
  if(p.toAir||dist<.18)return 1;
  const dx=e.x-p.x,dy=e.y-p.y,z0=H(p.x,p.y)+Math.max(1,r.above||0);
  const z1=H(e.x,e.y)+(light(e.type)?6:e.kind==='building'?14:10);
  const steps=Math.max(2,Math.ceil(dist*4));
  let cover=1;
  for(let i=1;i<steps;i++){
   const t=i/steps,x=p.x+dx*t,y=p.y+dy*t,h=H(x,y),z=z0+(z1-z0)*t;
   if(h>z+.35)cover=Math.min(cover,.32);
   if(z>=h+21)continue;
   const wall=a.wall(x,y);
   if(!wall||wall===e||wall.hp<=0)continue;
   if(wall===r.hit&&(dx*r.dx+dy*r.dy)<=0)continue;
   return .18
  }
  return cover
 }
 function apply(s,p,r,a){
  const from=a.entity(p.source)||{type:p.weapon,team:p.team,x:p.sx,y:p.sy,army:p.army};
  const size=p.scale??(p.type==='shell'?1.3:.74);
  r.round=p;if(r.hit)a.damage(r.hit,p.damage,from,false,r);
  const zone=p.short?(p.pin?.53:0):p.splash;
  // Heavy shells punish crowds: every extra hull or squad inside the blast adds to it.
  let packed=1;
  if(zone>0&&!p.short&&!p.toAir&&HEAVY.has(p.weapon)){
   let n=0;for(const e of s.units)if(e.hp>0&&e.team!==p.team&&!a.air(e)&&Math.abs(e.x-p.x)<zone&&Math.abs(e.y-p.y)<zone)n++;
   packed=1+.1*Math.max(0,Math.min(5,n-1));
  }
  if(zone>0)for(const group of [s.units,s.buildings])for(const e of group){
    if(e===r.hit||e.hp<=0||(!p.force&&e.team===p.team)||!!a.air(e)!==!!p.toAir)continue;
    const d=Math.hypot(e.x-p.x,e.y-p.y);if(d>=zone)continue;
    const w=sat(1-d/zone);a.damage(e,p.damage*packed*(p.short?1:.2+.48*w*w*(3-2*w))*transmission(p,r,e,a,d),from,false,{splash:true,above:1,x:p.x,y:p.y});
  }
  if(!p.short&&!p.toAir)for(const u of s.units){
    if(!u.hp||u.hp<0||u.braced||Drill.rooted(u)||a.air(u))continue;
    const dx=u.x-p.x,dy=u.y-p.y,dist=Math.hypot(dx,dy),q=sat(1-dist/(1.15+p.splash));if(!q)continue;
    const m=mass(u),power=(u===r.hit?1:transmission(p,r,u,a,dist))*q*q*(p.type==='shell'?4.3:1.83)*size/Math.sqrt(m);
    const along=u===r.hit||dist<.05,angle=along?Math.atan2(r.dy,r.dx):Math.atan2(dy,dx);
    u.soot=sat((u.soot||0)+Math.min(.52,power*.23));
    u.shoveX=clamp((u.shoveX||0)+Math.cos(angle)*power,3.4);u.shoveY=clamp((u.shoveY||0)+Math.sin(angle)*power,3.4);
    u.rollV=clamp((u.rollV||0)+Math.sin(Math.atan2(Math.sin(angle)+Math.cos(angle),Math.cos(angle)-Math.sin(angle))-(u.angle||0))*power*(4+Math.abs(u.grade||0)+Math.min(1,(u.driveSpeed||0)*.36)),10);AshDynamics.kick(u,power*2.4)
  }
  Arms.near(s,p,r);
  ScorchPacks.emit('impact',{time:s.time,x:p.x,y:p.y,kind:r.where,team:p.team,unit:p.weapon,target:r.hit?.id??null});
 }
 const mass=u=>AshDoctrine.mass(u.type)*(u.type==='harvester'?1+.44*sat((u.cargo||0)/400):1);
 function settle(s,u,dt,x0,y0,visual=dt){
  const x=u.x,y=u.y;
  const vx=u.vxSim||0,vy=u.vySim||0;
  u.vxSim=clamp((x-x0)/dt,6);u.vySim=clamp((y-y0)/dt,6);
  if(!dimensions[u.type]||!visual)return;
  dt=visual;const a=u.angle||0,grip=u.groundGrip??1,ca=Math.cos(a),sa=Math.sin(a);
  const air=u.type==='gunship',floating=air||u.type==='hover',speed=Math.hypot(u.vxSim,u.vySim);
  const lateral=((u.vxSim-vx)+(u.vySim-vy))*.5*ca-((u.vxSim-vx)-(u.vySim-vy))*.5*sa;
  const turn=(u.turnRate||0)*speed,heavy=mass(u)>4;
  const roll=clamp(-turn*(air?.25:heavy?.11:.17)-clamp(lateral,.32),1);
  const g=H(x,y),disturbance=floating?0:clamp(g-H(x0,y0),1.2);
  const rough=grip<.9?1.04:grip>1?.17:.45;
  u.travel=(u.travel||0)+speed*dt;
  const road=rough*Math.sin(u.travel*7.7+u.id)*Math.min(1,speed);
  const vert=floating?Math.sin(s.time*(air?2:4)+u.id)*(air?2.1:1.25)-Math.min(1,speed)*1.3:disturbance*1.26+road*(1.1+Math.max(0,1-grip)*2.4);
  const k=heavy?74:air?27:98,d=heavy?11:air?7:12;
  u.rollV=clamp((u.rollV||0)+((roll-(u.roll||0))*k-d*(u.rollV||0))*dt,12);
  u.roll=clamp((u.roll||0)+u.rollV*dt,1.2);
  u.springV=clamp((u.springV||0)+((vert-(u.heave||0))*k-d*(u.springV||0))*dt,17);
  u.heave=clamp((u.heave||0)+u.springV*dt,3.4)
 }
 function pose(c,u){if(!dimensions[u.type])return;const a=u.angle||0; c.translate(0,(u.heave||0));c.rotate((u.roll||0)*Math.sin(a)*(u.type==='gunship'?.105:.046));c.transform(1,0,(u.roll||0)*Math.cos(a)*.068,1,0,0)}
 return {advantage,create,move,apply,position,muzzle,mass,settle,pose,transmission}
})();

