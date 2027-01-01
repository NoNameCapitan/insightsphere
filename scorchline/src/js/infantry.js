/* Infantry of three armies: 16 facings, 20 common poses and those of the army's own state (Drill). Rendered by tools/art/troops.py. */
(()=>{'use strict';
 const TAU=Math.PI*2,types=Roster.list(['rifle','rocket','engineer']),DIRS=16,K=.43,PX=54;
 const poses=['idle','run0','run1','run2','run3','run4','run5','run6','run7','aim','kick','kneel','kneelkick','prone','pronekick','crawl','fall0','fall1','fall2','fall3'],at=Object.fromEntries(poses.map((p,i)=>[p,i]));
 // Poses of the three states follow the common ones in the sheets of their army.
 for(const list of [['dig0','dig1','mg','mgkick'],['hip','hipkick','throw0','throw1'],['lock','lockkick','plant']])list.forEach((p,i)=>at[p]=poses.length+i);
 // Weapon tip by stance: forward, side, up in metres.
 const TIP=Roster.table({rifle:{aim:[1.02,-.10,1.44],kneel:[.98,-.10,1.04],prone:[1.60,-.09,.24],mg:[1.12,0,.82],hip:[.95,-.2,.98],lock:[1.12,-.08,.8]},rocket:{aim:[.86,-.15,1.46],kneel:[.83,-.15,1.06],prone:[1.35,-.10,.32],mg:[.84,-.1,1.02],hip:[.86,-.15,1.4],lock:[.9,-.15,1.02]},engineer:{aim:[.9,-.1,1.4],kneel:[.88,-.1,1.03],prone:[1.4,-.1,.22]}});
 const dir=a=>((Math.round(a/TAU*DIRS)%DIRS)+DIRS)%DIRS;
 const FALL={mg:'kneel',mgkick:'kneelkick',lock:'kneel',lockkick:'kneelkick',plant:'kneel',dig0:'kneel',dig1:'kneel'};
 const spot=(name,key)=>at[key]>=poses.length&&SpriteBank.count(name,'all')<=at[key]*DIRS?at[FALL[key]||'aim']:at[key]||0;
 function pose(c,name,key,angle,dx=0,dy=0){return SpriteBank.blit(c,name,'all',spot(name,key)*DIRS+dir(angle),K,dx,dy,AshModels.detail||undefined)}
 // dig and throw run by themselves: api.beat is the phase the drawing code hands over.
 const OWN={dig:()=>api.beat%1<.5?'dig0':'dig1',throw:()=>api.beat<.5?'throw0':'throw1',plant:()=>'plant',mg:k=>k?'mgkick':'mg',hip:k=>k?'hipkick':'hip',lock:k=>k?'lockkick':'lock'};
 const keyOf=(stance,run,kick,t,recoil)=>OWN[stance]&&!(run&&stance!=='throw')?OWN[stance](kick):stance==='prone'?(run&&!kick?(Math.floor(Math.abs(t)*3)&1?'crawl':'prone'):kick?'pronekick':'prone'):run?'run'+(((Math.floor(t*8)%8)+8)%8):stance==='kneel'?(kick?'kneelkick':'kneel'):stance==='aim'||recoil>0?(kick?'kick':'aim'):'idle';
 function shade(c,name,type,angle,t=0,recoil=0,stance=api.stance){if(!Number.isFinite(angle))angle=0;return SpriteBank.shade(c,name,'all',spot(name,keyOf(stance,t!==0,recoil>.72,t,recoil))*DIRS+dir(angle),K*2)}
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
 const api={frames:DIRS,poses:poses.length,poseNames:poses,supports:type=>types.includes(type),load:()=>AshModels.load(),draw,shade,fallen,muzzle,stance:null,beat:0,get ready(){return SpriteBank.revision>0}};
 window.AshInfantry=api
})();
