
/* Scorchline: finite opening assistance and grounded unit abilities. No runtime dependencies. */
(()=>{'use strict';
const ballistic=new Set(['rifle','scout','tank','artillery','mech','gunship','turret']);
function openingOrder(type,isUnit,base,mission,field,has,unitQueue){
 if(!mission?.openingBoost)return {time:base};
 if(isUnit){const reserved=unitQueue.filter(q=>q.openingRush).length;
  if(['tank','scout'].includes(type)&&(mission.openingUnitsBuilt||0)+reserved<3)return {time:Math.round(base*.7),openingRush:true};
 }else if(['power','refinery','barracks','factory'].includes(type)&&!has(type)&&field.first[type]===undefined)return {time:Math.round(base*.7)};
 return {time:base};
}
function unbrace(u){if(!u.braced)return;u.range-=u.braceRangeBonus||0;u.braceRangeBonus=0;u.braced=false;u.braceTime=0;}
function special(u){
 if(u.type==='mech'){if(u.braced){unbrace(u);return'unbraced';}u.braced=true;u.braceTime=.8;u.braceLanded=false;u.driveSpeed=0;u.braceRangeBonus=1.2;u.range+=1.2;u.order=null;u.target=null;u.path=[];u.pathGoal=null;u.waypoints=[];u.hold=true;return'braced';}
 if(u.type==='hover'&&(u.pulseCooldown||0)<=0){u.pulseArmed=5;u.pulseCooldown=22;u.pulseWindup=.32;return'armed';}
 return null;
}
function tick(u,dt){u.pulseCooldown=Math.max(0,(u.pulseCooldown||0)-dt);u.pulseArmed=Math.max(0,(u.pulseArmed||0)-dt);u.pulseWindup=Math.max(0,(u.pulseWindup||0)-dt);u.braceTime=Math.max(0,(u.braceTime||0)-dt);if(u.braced&&['move','attackmove','patrol'].includes(u.order?.kind))unbrace(u);}
function incomingScale(target,source){return target.type==='mech'&&target.braced&&!(target.braceTime>0)&&ballistic.has(source?.type) ? .7 : 1;}
function pulse(from,target){if(from.type!=='hover'||!(from.pulseArmed>0)||target.kind!=='unit'||['gunship'].includes(target.type)||target.team===from.team)return false;from.pulseArmed=0;target.stunned=Math.max(target.stunned||0,1.4);return true;}
window.AshSpearhead={openingOrder,unbrace,special,tick,incomingScale,pulse};
})();

