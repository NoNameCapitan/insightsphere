// Orders shared by the scripted commanders of the mission tests; injected once into the page as window.K.
// `go` sends fighters with attack-move and re-sends the idle ones.
export const LIB = `window.K={
 own:f=>state.units.filter(u=>u.team===0&&u.hp>0&&!u.convoy&&!u.evacuated&&(!f||f(u))),
 go(list,x,y,r=2.5){for(const u of list)if(!u.target&&Math.hypot(u.x-x,u.y-y)>r&&(!u.order||Math.hypot((u.order.x??x)-x,(u.order.y??y)-y)>3)){u.hold=false;u.order={kind:'attackmove',x,y};u.waypoints=[];u.path=[];u.repath=0}},
 // A plain march: no stopping to fight on the way.
 march(list,x,y,r=1.5){for(const u of list)if(Math.hypot(u.x-x,u.y-y)>r&&!(u.order?.kind==='move'&&Math.hypot(u.order.x-x,u.order.y-y)<2)){u.hold=false;u.target=null;u.order={kind:'move',x,y};u.waypoints=[];u.path=[];u.repath=0}},
 // Fight the troops around a point first, turrets aside; false when the ground is clear.
 clear(list,x,y,r){const e=state.units.filter(u=>u.team===1&&u.hp>0&&Math.hypot(u.x-x,u.y-y)<r).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];if(e)K.go(list,e.x,e.y,2);return !!e},
 mid:list=>({x:list.reduce((n,u)=>n+u.x,0)/(list.length||1),y:list.reduce((n,u)=>n+u.y,0)/(list.length||1)}),
 hit(list,id){const b=entity(id);if(!b||b.hp<=0||b.team===0)return false;for(const u of list)if(u.order?.target!==id&&u.range){u.hold=false;u.order={kind:'attack',target:id};u.path=[];u.repath=0}return true},
 fight:()=>K.own(u=>U[u.type].damage>0),
 take(f,id){const b=entity(id);if(!b||!f.length)return;const x=f.reduce((n,u)=>n+u.x,0)/f.length,y=f.reduce((n,u)=>n+u.y,0)/f.length,live=powerInfo(1).ok;let t=null,k=10.5;for(const e of [...state.units,...state.buildings]){if(e.team!==1||e.hp<=0||e.kind==='building'&&!(live&&['turret','coil'].includes(e.type)))continue;const d=Math.hypot(e.x-x,e.y-y);if(d<k){k=d;t=e}}if(t)K.go(f,t.x,t.y,2);else if(Math.hypot(b.x-x,b.y-y)>7)K.go(f,b.x,b.y,4);else K.hit(f,id)},
 buy(){if(state.time>4&&state.unitQueue.length<2&&state.credits>300)purchase(state.credits>900?'tank':'rocket',true)},
 // Order, wait and place one structure at a time, on the free cell closest to the wanted spot.
 build(type,x,y){const q=state.queue[0];if(!q){if(state.credits>B[type].cost+60)purchase(type,false);return}if(!q.ready)return;toggleProduction(q.id);for(let r=0;r<6&&placement;r++)for(let j=-r;j<=r&&placement;j++)for(let i=-r;i<=r&&placement;i++)if(canPlace(q.type,x+i,y+j))placeBuilding(x+i,y+j);placement=null},
 near:(list,x,y,r)=>list.filter(u=>Math.hypot(u.x-x,u.y-y)<=r).length,
 foe:(x,y,r)=>state.units.some(u=>u.team===1&&u.hp>0&&Math.hypot(u.x-x,u.y-y)<=r)
}`;
