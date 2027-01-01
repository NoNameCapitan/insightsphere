/* Vehicles of three armies. Each army has its own machines; no sheet is shared or recoloured. */
(function(){'use strict';
 const TAU=Math.PI*2,K=.405,UNIT=24.5*K,ARMIES=['dawn','legion','spectre'];
 const parts={tank:['body','turret','barrel'],scout:['body','turret'],artillery:['body','turret'],hover:['body','turret'],harvester:['body','full'],mcv:['body'],mech:['body','walk1','walk2','walk3','walk4'],gunship:['body'],bastion:['body','turret'],sapphire:['body','turret'],cinder:['body','turret'],squall:['body','turret'],longshot:['body','turret'],surge:['body','turret']};
 const FOOT=Roster.list(['rifle','rocket','engineer']),turrets=new Set(['tank','scout','artillery','hover','bastion','sapphire','cinder','squall','longshot','surge']);
 // Machines whose turret comes off when they blow up, and the field works an army digs or sets up.
 const SPLIT=new Set(['tank','artillery','bastion','squall','longshot']),WORKS={dawn:['trench','station'],spectre:['beacon']};
 const armyOf=(team,faction)=>ARMIES.includes(team)?team:team===1?'legion':faction==='spectre'?'spectre':'dawn';
 // Gun muzzles in model space: x forward, y to the side, z up. Several entries fire in turn.
 const MUZZLE={
  dawn:{tank:[[5.02,0,1.99]],scout:[[2.35,0,2.10]],artillery:[[5.42,0,3.47]],hover:[[2.56,0,1.61]],mech:[[3.06,1.42,3.76]],gunship:[[.80,2.05,1.62],[.80,-2.05,1.62]],bastion:[[4.67,0,2.31]],sapphire:[[2.91,0,2.15]]},
  legion:{tank:[[4.85,.30,1.87],[4.85,-.30,1.87]],scout:[[1.62,.15,2.68],[1.62,-.15,2.68]],artillery:[[1.55,.70,2.95],[1.45,-.35,3.25],[1.55,-.70,2.95],[1.45,.35,3.25],[1.5,0,3.1]],hover:[[2.75,0,1.68]],mech:[[2.76,.98,2.83],[2.76,-.98,2.83]],gunship:[[1.2,.98,1.72],[1.2,-.98,1.72]],cinder:[[1.3,.33,2.55],[1.3,-.33,2.55]],squall:[[2.1,-.75,3.5],[2.1,.75,3.5],[2.1,-.25,3.5],[2.1,.25,3.5]]},
  spectre:{tank:[[5.36,0,1.82]],scout:[[1.42,.47,1.67],[1.42,-.47,1.67]],artillery:[[5.28,0,3.24]],hover:[[2.45,0,1.76]],mech:[[3.25,1.14,3.86]],gunship:[[1.12,1.05,1.74],[1.12,-1.05,1.74]],longshot:[[6.6,0,2.26]],surge:[[1.2,0,2.66]]}
 };
 // Exhaust openings in the same space. Spectre hulls are electric: they only shed heat.
 const STACKS={
  dawn:{tank:[[-2.75,.45,1.3],[-2.75,-.45,1.3]],scout:[[-2.45,-1.16,1.5]],artillery:[[-2.9,-1.1,1.35]],harvester:[[.9,1.18,2.95]],mcv:[[1.0,1.2,2.5]],mech:[[-1.35,.5,4.9],[-1.35,-.5,4.9]],bastion:[[-3.86,1.36,1.36],[-3.86,-1.36,1.36]],sapphire:[[-2.1,.8,2]]},
  legion:{tank:[[-2.95,.74,2.2],[-2.95,-.74,2.2],[-3.06,.38,2.04],[-3.06,-.38,2.04]],scout:[[-2.2,.4,2.1],[-2.2,-.4,2.1]],artillery:[[-2.85,1.34,2.12],[-2.85,-1.34,2.12]],harvester:[[.46,1.16,3.05],[.46,-1.16,3.05]],mcv:[[-3.05,.62,4],[-3.05,-.62,4]],mech:[[-1.55,.5,3],[-1.55,-.5,3]],cinder:[[-2.5,.94,2.06],[-2.5,-.94,2.06]],squall:[[.7,1.04,2.6],[.7,-1.04,2.6]]},
  spectre:{tank:[[-2.5,0,1.2]],artillery:[[-2.5,0,1.4]],harvester:[[-2.4,0,1.6]],mcv:[[-2.6,0,1.8]],longshot:[[-2.5,0,1.4]],surge:[[-2.3,0,1.5]]}
 };
 function stacks(type,army,angle){return (STACKS[army]?.[type]||[]).map(([x,y,z])=>project(x,y,z,angle))}
 const FANS={legion:[[-.05,2.18,2.45,.98],[-.05,-2.18,2.45,.98]],spectre:[[-.15,1.72,2.27,.70],[-.15,-1.72,2.27,.70]]};
 const supports=type=>Object.prototype.hasOwnProperty.call(parts,type);
 const frame=(a,n)=>((Math.round((a%TAU)/TAU*n)%n)+n)%n,count=type=>type==='tank'?64:32;
 const project=(x,y,z,a)=>[(x*Math.cos(a)+y*Math.sin(a))*UNIT,((x*Math.sin(a)-y*Math.cos(a))*.6-z*.8)*UNIT];
 function muzzle(type,army,angle,shot=0){const list=MUZZLE[army]?.[type];if(!list)return null;const [x,y,z]=list[shot%list.length],ca=Math.cos(angle),sa=Math.sin(angle);return {x:(x*ca+y*sa)*UNIT,y:(x*sa-y*ca)*.6*UNIT,height:z*.8*UNIT}}
 // ---- Loading ------------------------------------------------------------
 const sheetsOf=army=>[...[...Object.keys(parts),...FOOT].filter(t=>Roster.mine(t,army)),...WORKS[army]||[]].flatMap(t=>[army+'-'+t,army+'-'+t+'-cast']).filter(n=>SpriteBank.frames[n]);
 let fielded=['dawn','legion'];
 const field=(faction='dawn')=>[faction,AshDoctrine.foe(faction)];
 function load(faction){if(faction)fielded=field(faction);return Promise.all(fielded.flatMap(a=>sheetsOf(a).map(n=>SpriteBank.need(n))))}
 function trim(){const names=fielded.flatMap(sheetsOf);SpriteBank.keep(names);Optics.keep(names)}
 // ---- Drawing ------------------------------------------------------------
 function blades(c,x,y,rx,ry,t,n,color,wide=2){
  c.fillStyle='#c8ccc01c';c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();
  c.strokeStyle=color;c.lineWidth=wide;for(let i=0;i<n;i++){const a=t+i*TAU/n;for(let j=0;j<3;j++){c.globalAlpha=.62-j*.21;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a-j*.16)*rx,y+Math.sin(a-j*.16)*ry);c.stroke()}}c.globalAlpha=1
 }
 function spin(c,army,angle,t,k=1){if(Optics.ghost)return;
  if(army==='dawn'){const p=project(-.5,0,3.9,angle),q=project(-5.45,.24,3.8,angle);blades(c,p[0]*k,p[1]*k,46*k,27.6*k,t*30,4,'#23282a',2*k);blades(c,q[0]*k,q[1]*k,4.1*k,5.4*k,t*43,3,'#2c3230',1.4*k);return}
  for(const [x,y,z,r]of FANS[army]){const p=project(x,y,z,angle);blades(c,p[0]*k,p[1]*k,r*UNIT*.93*k,r*UNIT*.56*k,t*38*(y>0?1:-1),army==='legion'?4:6,army==='legion'?'#1a1b1e':'#c6fff8',army==='legion'?2*k:1.1*k)}
 }
 function draw(c,type,team=0,faction='dawn',angle=0,t=0,aimAngle=null,recoil=0,moving=false){
  const army=armyOf(team,faction),name=army+'-'+type;if(!supports(type)||!SpriteBank.has(name)){if(supports(type)&&SpriteBank.frames[name])SpriteBank.need(name);return false}
  if(!Number.isFinite(angle))angle=0;if(aimAngle==null||!Number.isFinite(aimAngle))aimAngle=angle;
  const run=typeof moving==='number'?moving>.03:!!moving,n=count(type),part=(p,a,x=0,y=0)=>SpriteBank.blit(c,name,p,frame(a,n),K,x,y,api.detail||undefined);
  c.save();c.imageSmoothingEnabled=true;
  if(type==='hover')c.translate(0,Math.sin(t*3.2)*.8);if(type==='gunship')c.translate(0,Math.sin(t*2.4)*.5);
  if(turrets.has(type)){
   part('body',angle);const kick=type==='tank'?0:recoil*2.4,ox=-Math.cos(aimAngle)*kick,oy=-Math.sin(aimAngle)*kick*.6;
   if(type==='tank'){
    const age=(1-recoil)*.32,k=recoil>0?(age<.045?age/.045:Math.exp(-(age-.045)/.065)):0,gun=()=>part('barrel',aimAngle,-Math.cos(aimAngle)*k*5.4,-Math.sin(aimAngle)*k*3.24);
    if(Math.sin(aimAngle)<0)gun();part('turret',aimAngle);if(Math.sin(aimAngle)>=0)gun()
   }else part('turret',aimAngle,ox,oy)
  }else if(type==='mech')part(run?'walk'+((((Math.floor(t*4)%4)+4)%4)+1):'body',angle);
  else part(type==='harvester'&&api.load01>.3?'full':'body',angle);
  if(type==='gunship')spin(c,army,angle,t);
  c.restore();return true
 }
 // The shadow sheets hold the true outline of every part on the ground; a turret throws its own from its ring.
 function shade(c,type,team,faction,angle=0,t=0,aimAngle=null,recoil=0,moving=false){
  const name=armyOf(team,faction)+'-'+type;if(FOOT.includes(type))return AshInfantry.shade(c,name,type,angle,t,recoil);if(!supports(type))return false;
  if(!Number.isFinite(angle))angle=0;if(aimAngle==null||!Number.isFinite(aimAngle))aimAngle=angle;const n=count(type),part=(p,a)=>SpriteBank.shade(c,name,p,frame(a,n),K*2);
  if(type==='mech')return part((typeof moving==='number'?moving>.03:moving)?'walk'+((((Math.floor(t*4)%4)+4)%4)+1):'body',angle);
  const ok=part(type==='harvester'&&api.load01>.3?'full':'body',angle);if(turrets.has(type))part('turret',aimAngle);return ok
 }
 function piece(c,type,team,side,angle,key){
  const name=armyOf(team,side)+'-'+type;if(!SpriteBank.has(name))return false;const p=SpriteBank.parts(name),f=frame(angle,count(type)),put=q=>p[q]&&SpriteBank.blit(c,name,q,f,K,0,0,2);
  if(key==='top'){if(!p.turret)return false;put('barrel');put('turret')}
  else{put('body');if(!SPLIT.has(type))put('turret')}
  return true
 }
 // A trench, a repair point or a beacon: pictures of the ground, drawn by part.
 const works=(c,name,part,angle=0,x=0,y=0)=>SpriteBank.has(name)?SpriteBank.blit(c,name,part,part==='body'?0:frame(angle,32),K,x,y):(SpriteBank.frames[name]&&SpriteBank.need(name),false);
 const worksShade=(c,name,part,angle=0)=>SpriteBank.frames[name+'-cast']?SpriteBank.shade(c,name,part,part==='body'?0:frame(angle,32),K*2):false;
 const api={load,trim,draw,piece,shade,works,worksShade,splits:t=>SPLIT.has(t),turreted:t=>turrets.has(t),supports,muzzle,stacks,blades,spin,armyOf,load01:0,detail:0,get ready(){return SpriteBank.revision},framesFor:count,UNIT};
 window.AshModels=api
})();
