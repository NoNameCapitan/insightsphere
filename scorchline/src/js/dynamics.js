
/* Scorchline vehicle locomotion. Deterministic, responsive, and independent of render rate. */
(()=>{'use strict';
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const heading=(dx,dy)=>Math.atan2((dx+dy)*5/6,dx-dy);
const wrap=v=>((v+Math.PI)%TAU+TAU)%TAU-Math.PI;
const profiles=Roster.table({rifle:[12,14,12],rocket:[9,12,10],engineer:[11,13,11],scout:[7.8,8.5,4.8],tank:[1.10,1.72,1.98],artillery:[.80,1.36,1.52],harvester:[.96,1.56,1.72],mcv:[.60,1.12,1.26],mech:[1.25,2.45,1.50],hover:[6.8,8,4.6],gunship:[4.6,6.2,3.2]},{bastion:[.72,1.5,1.34],sapphire:[2.1,2.8,2.5],cinder:[7.2,8.2,4.7],squall:[1.3,2.0,1.9],longshot:[.9,1.5,1.5],surge:[4.2,5.4,3.6]});
function profile(type){return profiles[type]||profiles.tank;}
const masses=Roster.table({rifle:0,rocket:0,engineer:0,scout:.3,hover:.24,gunship:.12,tank:.75,mech:1,artillery:.88,harvester:.95,mcv:1.05},{bastion:1,sapphire:.6,surge:.45});
const mass=type=>masses[type]||0;
function kick(u,amount){if(mass(u.type))u.pitchV=(Number.isFinite(u.pitchV)?u.pitchV:0)+amount*mass(u.type);}
const TRACKED=Roster.set(['tank','artillery','harvester','mcv']);
// A heavy hull keeps the momentum it had: `braking` rolls out in Iron.coast. `hard` is for walls and wrecks.
function stop(u,hard=false){
 const v=u.driveSpeed||0;
 if(v>.05)kick(u,Math.min(1,v/Math.max(.1,u.speed))*5.5);
 u.brakePitch=Math.min(1,v/Math.max(.1,u.speed));
 if(!hard&&v>.6&&mass(u.type)>=.7&&!u.braced&&Number.isFinite(u.motionX+u.motionY))u.braking={v,x:u.motionX,y:u.motionY};
 else if(hard)delete u.braking;
 u.driveSpeed=0;u.slip=0;u.moving=false;u.reversing=false;
}
// Speed that still lets a tracked hull take the next bend of its route.
function bend(u,angle,d){
 if(!TRACKED.has(u.type)&&u.type!=='mech')return Infinity;
 const v=u.speed*clamp(1.12-angle*.92,.3,1);
 return Math.sqrt(v*v+2*profile(u.type)[1]*.85*Math.max(0,d-.35));
}
function step(u,dx,dy,distance,remaining,dt,limit=Infinity){
 // Orders that interrupt a roll-out inherit whatever speed is left along the hull.
 if(u.braking){u.driveSpeed=Math.max(u.driveSpeed||0,u.braking.v);delete u.braking;}
 const [baseAccel,baseBrake,turn]=profile(u.type),accel=baseAccel*(1+(((Number(u.id)||0)*.6180339%1)-.5)*.12),travel=heading(dx,dy),angle=Number.isFinite(u.angle)?u.angle:travel,heavy=TRACKED.has(u.type)||u.type==='mech',wheeled=Roster.of(u.type)==='scout',ground=heavy||wheeled;
 const grade=clamp(u.grade||0,-1,1),sensitivity=heavy?.35:wheeled?.25:.18,road=clamp(u.groundGrip??1,.65,1.09);
 const brake=baseBrake*road*(1+.28*grade),surface=road*(1-sensitivity*grade),cargo=u.type==='harvester'?1-clamp((u.cargo||0)/400,0,1)*.16:1;
 const raw=wrap(travel-angle),reverse=ground&&(!TRACKED.has(u.type)||u.reversing||!(u.driveSpeed>.12))&&u.type!=='mech'&&remaining<2.7&&Math.abs(raw)>2.12;
 const desired=travel+(reverse?Math.PI:0),delta=wrap(desired-angle),army=u.army||'dawn',turnScale=army==='legion'?1.12:1;
 const tracked=TRACKED.has(u.type),steer=turn*turnScale*Math.sqrt(road)/(tracked?1+Math.max(0,u.driveSpeed||0)*.80:wheeled?1+Math.max(0,u.driveSpeed||0)*.15:1);
 const angularAccel=tracked?7/(1+.60*(u.driveSpeed||0)):heavy?7:wheeled?12:22,wantedTurn=Math.sign(delta)*Math.min(steer,Math.sqrt(2*angularAccel*Math.abs(delta)));
 u.turnRate=(u.turnRate||0)+clamp(wantedTurn-(u.turnRate||0),-angularAccel*dt,angularAccel*dt);let rotation=u.turnRate*dt;
 if(Math.sign(rotation)===Math.sign(delta)&&Math.abs(rotation)>Math.abs(delta)){rotation=delta;u.turnRate=0;}
 u.reversing=reverse;u.travelAngle=travel;u.angle=wrap(angle+rotation);u.pivoting=(tracked||u.type==='mech')&&Math.abs(delta)>.35;
 // A heavy hull crawls through a pivot instead of sliding at full speed across its tracks.
 const alignment=tracked?Math.abs(delta)>.85?0:Math.pow(Math.max(0,Math.cos(delta)),3):ground?Math.max(.08,Math.cos(delta)):.45+.55*Math.max(0,Math.cos(delta)),corner=reverse?(heavy?.43:.64):1,stopping=Math.sqrt(2*brake*Math.max(.015,remaining-.08)),wanted=Math.min(u.speed*(u.haste||1)*corner*alignment*surface*cargo,stopping,limit);
 const prior=Number.isFinite(u.driveSpeed)?u.driveSpeed:0;
 // Tracks scrub sideways in a fast turn and bleed a little speed; loose ground lets the tail go further.
 const slipGoal=tracked||wheeled?clamp(-u.turnRate*prior*(tracked?.15:.05)/(road*road),tracked?-.36:-.2,tracked?.36:.2):0;
 u.slip=(Number.isFinite(u.slip)?u.slip:0);u.slip+=(slipGoal-u.slip)*Math.min(1,dt*(tracked?5.5:10));
 u.driveSpeed=Math.max(0,prior+clamp(wanted-prior,-brake*dt,accel*surface*cargo*dt)-Math.abs(u.slip)*prior*.55*dt);
 // Residual forward travel during a sharp pivot.
 const coast=tracked&&Math.abs(delta)>.85?.42:1;
 const amount=Math.min(distance,Math.max(0,u.driveSpeed)*dt*coast);const drift=u.slip;const ca=Math.cos(u.angle+drift)*(reverse?-1:1),sa=Math.sin(u.angle+drift)*(reverse?-1:1),vx=ca+1.2*sa,vy=-ca+1.2*sa,vl=Math.hypot(vx,vy);u.motionX=(tracked||wheeled||u.type==='gunship')?vx/vl:dx/Math.max(.0001,distance);u.motionY=(tracked||wheeled||u.type==='gunship')?vy/vl:dy/Math.max(.0001,distance);if(u.pivoting){u.walk=(u.walk||0)+dt*.23*Math.sign(delta);if(u.type==='mech')u.stride=(u.stride||0)+dt*.8;}
 // A walk cycle follows distance, not wall time; weight shifts stop when a foot is planted.
 u.moving=amount>.00001;u.walk=(u.walk||0)+amount/Math.max(.1,u.speed);u.stride=(u.stride||0)+amount/(u.type==='mech'?.94:.42);
 u.bank=(u.bank||0)+(clamp(u.turnRate/Math.max(.1,turn),-1,1)*Math.min(1,u.driveSpeed/u.speed)-(u.bank||0))*Math.min(1,dt*4);
 u.pitchDrive=dt>0?clamp(-(u.driveSpeed-prior)/dt/Math.max(1,accel),-1,1):0;u.turnLean=clamp(delta,-1,1)*Math.min(1,u.driveSpeed/u.speed);u.driveLoad=clamp((u.driveSpeed-prior)/Math.max(.01,dt*accel),-1,1);
 return amount;
}
function settle(u,dt,visual=dt){u.hitKick=Math.max(0,(u.hitKick||0)-dt*12);u.brakePitch=Math.max(0,(u.brakePitch||0)-dt*5);if(!u.moving){u.driveSpeed=Math.max(0,(u.driveSpeed||0)-profile(u.type)[1]*dt);u.turnLean=(u.turnLean||0)*Math.max(0,1-dt*10);u.bank=(u.bank||0)*Math.max(0,1-dt*5);u.turnRate=(u.turnRate||0)*Math.max(0,1-dt*8);u.pitchDrive=0;}if(!visual)return;dt=visual;const m=mass(u.type);if(!m){u.pitch=u.pitchV=0;return;}const target=(u.pitchDrive||0)*m*1.1,p=Number.isFinite(u.pitch)?u.pitch:0,v=Number.isFinite(u.pitchV)?u.pitchV:0;u.pitchV=clamp(v+((target-p)*70-v*9)*dt,-12,12);u.pitch=clamp(p+u.pitchV*dt,-1.6,1.6);}
const TURRETS=Roster.set(['tank','scout','artillery','hover','harvester']);TURRETS.delete('harvester');
const AIM=Roster.table({scout:3.7,hover:3.1,artillery:1.25},{bastion:1.35,sapphire:2.6,longshot:1.05});
function aim(u,target,dt){
 if(!TURRETS.has(u.type))return false;
 const current=Number.isFinite(u.aimAngle)?u.aimAngle:u.angle||0;
 const goal=target?heading(target.x-u.x,target.y-u.y):u.moving||u.pivoting||['move','attackmove','patrol'].includes(u.order?.kind)?u.angle:current;
 const err=wrap(goal-current),max=AIM[u.type]||1.9,accel=max*5;
 const desired=Math.sign(err)*Math.min(max,Math.sqrt(2*accel*Math.abs(err)));
 u.turretRate=(u.turretRate||0)+clamp(desired-(u.turretRate||0),-accel*dt,accel*dt);
 let turn=u.turretRate*dt;if(Math.sign(turn)===Math.sign(err)&&Math.abs(turn)>Math.abs(err)){turn=err;u.turretRate=0;}
 u.aimAngle=wrap(current+turn);u.aimError=wrap(goal-u.aimAngle);return Math.abs(u.aimError)<.1;
}
const RECOIL=Roster.table({artillery:.48,mech:.38,tank:.32,turret:.32,rocket:.28},{squall:.2,longshot:.6});
function recoilDuration(type){return RECOIL[type]||.20;}
window.AshDynamics={step,stop,bend,tracked:t=>TRACKED.has(t),settle,profile,mass,kick,recoilDuration,heading,aim,wrap,turret:t=>TURRETS.has(t)};
})();

