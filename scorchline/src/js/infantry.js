/* Infantry of three armies: 16 facings, 22 poses. Rendered by tools/art/troops.py. */
(()=>{'use strict';
 const TAU=Math.PI*2,types=['rifle','rocket','engineer'],DIRS=16,K=.43,PX=54;
 const poses=['idle','run0','run1','run2','run3','run4','run5','run6','run7','aim','kick','kneel','kneelkick','prone','pronekick','crawl','fall0','fall1','fall2','fall3'],at=Object.fromEntries(poses.map((p,i)=>[p,i]));
 // Weapon tip by stance: forward, side, up in metres.
 const TIP={rifle:{aim:[1.02,-.10,1.44],kneel:[.98,-.10,1.04],prone:[1.60,-.09,.24]},rocket:{aim:[.86,-.15,1.46],kneel:[.83,-.15,1.06],prone:[1.35,-.10,.32]},engineer:{aim:[.9,-.1,1.4],kneel:[.88,-.1,1.03],prone:[1.4,-.1,.22]}};
 const dir=a=>((Math.round(a/TAU*DIRS)%DIRS)+DIRS)%DIRS;
 function pose(c,name,key,angle,dx=0,dy=0){return SpriteBank.blit(c,name,'all',(at[key]||0)*DIRS+dir(angle),K,dx,dy,AshModels.detail||undefined)}
 const keyOf=(stance,run,kick,t,recoil)=>stance==='prone'?(run&&!kick?(Math.floor(Math.abs(t)*3)&1?'crawl':'prone'):kick?'pronekick':'prone'):run?'run'+(((Math.floor(t*8)%8)+8)%8):stance==='kneel'?(kick?'kneelkick':'kneel'):stance==='aim'||recoil>0?(kick?'kick':'aim'):'idle';
 function shade(c,name,type,angle,t=0,recoil=0,stance=api.stance){if(!Number.isFinite(angle))angle=0;return SpriteBank.shade(c,name,'all',(at[keyOf(stance,t!==0,recoil>.72,t,recoil)]||0)*DIRS+dir(angle),K*2)}
 // t is the run cycle in full strides; stance: aim, kneel, prone.
 function draw(c,type,team=0,faction='dawn',angle=0,t=0,recoil=0,stance=api.stance){
  if(!types.includes(type))return false;const name=AshModels.armyOf(team,faction)+'-'+type;
  if(!SpriteBank.has(name)){SpriteBank.need(name);return false}
  if(!Number.isFinite(angle))angle=0;const run=t!==0,kick=recoil>.72;
  const key=keyOf(stance,run,kick,t,recoil);
  c.imageSmoothingEnabled=true;return pose(c,name,key,angle)
 }
 // A body falls, then lies where it fell. age in seconds since the hit.
 function fallen(c,type,team,faction,angle,age){const name=AshModels.armyOf(team,faction)+'-'+type;if(!SpriteBank.has(name))return false;return pose(c,name,age<.10?'fall0':age<.24?'fall1':age<.40?'fall2':'fall3',angle)}
 function muzzle(type,angle,stance='aim'){const p=TIP[type]?.[stance]||TIP[type]?.aim;if(!p)return null;const ca=Math.cos(angle),sa=Math.sin(angle),k=PX*K;return {x:(p[0]*ca+p[1]*sa)*k,y:(p[0]*sa-p[1]*ca)*.6*k,height:p[2]*.8*k}}
 const api={frames:DIRS,poses:poses.length,poseNames:poses,supports:type=>types.includes(type),load:()=>AshModels.load(),draw,shade,fallen,muzzle,stance:null,get ready(){return SpriteBank.revision>0}};
 window.AshInfantry=api
})();
