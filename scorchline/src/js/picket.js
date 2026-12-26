
/* Scorchline: the first strike. Every fresh mission (except holding actions) names the nearest enemy
   picket on the approach as an optional early target. Breaking it pays salvage and opens the road:
   a reason to roll out in the first minutes instead of only building. Old saves have no record and
   keep their rules; the record is validated on load. */
(()=>{'use strict';
const T=(k,p)=>window.AshI18n.t('scorch.picket.'+k,p),REWARD=350,live=e=>!!e&&e.hp>0;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function anchor(state){const m=state.mission;if(m?.start&&Number.isFinite(m.start.x))return m.start;const own=state.buildings.find(b=>b.team===0&&b.type==='hq')||state.units.find(u=>u.team===0);return own?{x:own.x,y:own.y}:null;}
function setup(state,api){
 const m=state.mission;if(!m||m.picket||api.type==='defend'||(state.mapSize||80)<80)return null;const home=anchor(state);if(!home)return null;
 // 1) An existing forward garrison close enough to reach in the first minutes.
 const pool=state.units.filter(u=>u.team===1&&u.hp>0&&u.type!=='harvester'&&!u.opReserve&&(u.hold||u.opGarrison)&&!['artillery','mech'].includes(u.type));
 const near=pool.map(u=>({u,d:dist(u,home)})).filter(o=>o.d>=7&&o.d<=24).sort((a,b)=>a.d-b.d);
 let ids=[];if(near.length){const lead=near[0].u;ids=pool.filter(u=>dist(u,lead)<=4.5).slice(0,6).map(u=>u.id);}
 // 2) Otherwise post a small picket a third of the way toward the enemy.
 if(ids.length<2){const foe=state.buildings.filter(b=>b.team===1&&b.hp>0).sort((a,b)=>dist(a,home)-dist(b,home))[0];if(!foe)return null;
  const d=dist(foe,home),k=Math.max(9,Math.min(16,d*.38))/Math.max(1,d),cx=home.x+(foe.x-home.x)*k,cy=home.y+(foe.y-home.y)*k;ids=[];
  for(const [t,dx,dy]of [['rifle',0,0],['rifle',.8,.5],['rocket',-.6,.8],['scout',.4,-.9]]){const p=api.free(cx+dx,cy+dy);if(!p)continue;const u=api.unit(t,1,p.x,p.y);u.hold=true;u.opGarrison=true;ids.push(u.id);}
  if(ids.length<2)return null;}
 const units=ids.map(api.entity).filter(Boolean),cx=units.reduce((s,u)=>s+u.x,0)/units.length,cy=units.reduce((s,u)=>s+u.y,0)/units.length;
 m.picket={v:1,ids,x:Math.round(cx*10)/10,y:Math.round(cy*10)/10,reward:REWARD,done:false,told:false,hit:false,doneAt:null};return m.picket;
}
function hydrate(state){const m=state?.mission;if(!m||m.picket==null)return;const p=m.picket;
 const ok=p&&p.v===1&&Array.isArray(p.ids)&&p.ids.length<=8&&p.ids.every(Number.isInteger)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&typeof p.done==='boolean';
 if(!ok){delete m.picket;return;}p.reward=REWARD;p.told=!!p.told;p.hit=!!p.hit;if(!Number.isFinite(p.doneAt))p.doneAt=null;}
function tick(state,api){const p=state.mission?.picket;if(!p||p.done)return;
 if(!p.told&&state.time>=7){p.told=true;api.alert(T('intel',{reward:p.reward}));api.log(T('intel',{reward:p.reward}),'warning');}
 const alive=p.ids.map(api.entity).filter(u=>live(u)&&u.team===1);
 if(!p.hit&&alive.some(u=>u.hp<u.maxHp)){p.hit=true;api.intercept('picket');}
 if(alive.length)return;
 p.done=true;p.doneAt=state.time;api.credits(p.reward);api.effect({kind:'income',x:p.x,y:p.y,amount:p.reward,life:2.4,max:2.4});
 const goal=api.next?.()||null;if(goal){const dx=goal.x-p.x,dy=goal.y-p.y,l=Math.hypot(dx,dy)||1;api.scan({x:p.x+dx/l*7,y:p.y+dy/l*7,radius:5,life:14});}
 api.ack('picket');api.log(T('done',{reward:p.reward}),'success');
}
function objective(state){const p=state.mission?.picket;if(!p)return '';if(!p.done)return T('objective',{reward:p.reward});return state.time-(p.doneAt??-99)<25?T('cleared',{reward:p.reward}):'';}
function marker(state){const p=state.mission?.picket;return p&&!p.done?{x:p.x,y:p.y}:null;}
window.ScorchPicket={setup,hydrate,tick,objective,marker,reward:REWARD};
})();

