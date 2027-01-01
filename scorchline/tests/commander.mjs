// Orders shared by the scripted commanders of the mission tests; injected once into the page as window.K.
// `go` sends fighters with attack-move and re-sends the idle ones.
export const LIB = `window.K={
 own:f=>state.units.filter(u=>u.team===0&&u.hp>0&&!u.convoy&&!u.evacuated&&(!f||f(u))),
 // The same rule as for a group order of the player: on a long march the fast ones do not run ahead.
 pace(list,x,y){const g=list.filter(u=>u.speed);if(g.length<5)return;const slow=Math.min(...g.map(u=>u.speed)),fast=Math.max(...g.map(u=>u.speed)),far=g.filter(u=>Math.hypot(u.x-x,u.y-y)>9);if(far.length*2>g.length&&fast>slow*1.3)for(const u of g)if(u.order&&u.order.kind!=='attack'&&u.speed>slow*1.22)u.order.convoy=slow*1.22},
 go(list,x,y,r=2.5){for(const u of list)if(!(u.dodge>state.time)&&!u.target&&Math.hypot(u.x-x,u.y-y)>r&&(!u.order||Math.hypot((u.order.x??x)-x,(u.order.y??y)-y)>3)){u.hold=false;u.order={kind:'attackmove',x,y};u.waypoints=[];u.path=[];u.repath=0};K.pace(list,x,y)},
 // A plain march: no stopping to fight on the way.
 march(list,x,y,r=1.5){for(const u of list)if(!(u.dodge>state.time)&&Math.hypot(u.x-x,u.y-y)>r&&!(u.order?.kind==='move'&&Math.hypot(u.order.x-x,u.order.y-y)<2)){u.hold=false;u.target=null;u.order={kind:'move',x,y};u.waypoints=[];u.path=[];u.repath=0}},
 // Fight the troops around a point first, turrets aside; false when the ground is clear.
 clear(list,x,y,r){const e=state.units.filter(u=>u.team===1&&u.hp>0&&Math.hypot(u.x-x,u.y-y)<r).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];if(e)K.go(list,e.x,e.y,2);return !!e},
 mid:list=>({x:list.reduce((n,u)=>n+u.x,0)/(list.length||1),y:list.reduce((n,u)=>n+u.y,0)/(list.length||1)}),
 hit(list,id){const b=entity(id);if(!b||b.hp<=0||b.team===0)return false;for(const u of list)if(!(u.dodge>state.time)&&u.order?.target!==id&&u.range){u.hold=false;u.order={kind:'attack',target:id};u.path=[];u.repath=0}return true},
 fight:()=>K.own(u=>U[u.type].damage>0),
 take(f,id){const b=entity(id);if(!b||!f.length)return;const x=f.reduce((n,u)=>n+u.x,0)/f.length,y=f.reduce((n,u)=>n+u.y,0)/f.length,live=powerInfo(1).ok;let t=null,k=10.5;for(const e of [...state.units,...state.buildings]){if(e.team!==1||e.hp<=0||e.kind==='building'&&!(live&&['turret','coil'].includes(e.type)))continue;const d=Math.hypot(e.x-x,e.y-y);if(d<k){k=d;t=e}}if(t)K.go(f,t.x,t.y,2);else if(Math.hypot(b.x-x,b.y-y)>7)K.go(f,b.x,b.y,4);else K.hit(f,id)},
 buy(){if(state.time>4&&state.unitQueue.length<2&&state.credits>300)purchase(state.credits>900?'tank':'rocket',true)},
 // Order, wait and place one structure at a time, on the free cell closest to the wanted spot.
 build(type,x,y){const q=state.queue[0];if(!q){if(state.credits>B[type].cost+60)purchase(type,false);return}if(!q.ready)return;toggleProduction(q.id);for(let r=0;r<6&&placement;r++)for(let j=-r;j<=r&&placement;j++)for(let i=-r;i<=r&&placement;i++)if(canPlace(q.type,x+i,y+j)&&!state.buildings.some(b=>b.team===0&&b.type==='refinery'&&q.type!=='refinery'&&Math.hypot(b.x-x-i,b.y-y-j)<4.4))placeBuilding(x+i,y+j);placement=null},
 near:(list,x,y,r)=>list.filter(u=>Math.hypot(u.x-x,u.y-y)<=r).length,
 foe:(x,y,r)=>state.units.some(u=>u.team===1&&u.hp>0&&Math.hypot(u.x-x,u.y-y)<=r)
}`;

// A careful commander for the operations 05-17 (window.Ct): named groups, spaced formation, bounds, watch over wounded.
export const TACTICS = `window.Ct={g:{},l:{},w:{},
 // The rings are on the ground for three seconds: whoever stands inside drives out of them.
 dodge(){const q=state.mission.echo.salvo;if(!q)return;for(const u of state.units)if(u.team===0&&u.hp>0&&!u.convoy&&!(u.dodge>state.time)){const dx=u.x-q.x,dy=u.y-q.y,k=Math.hypot(dx,dy);if(k>4.4)continue;const a=k<.4?u.id*2.4:Math.atan2(dy,dx),p=nearestFree(q.x+Math.cos(a)*6.2,q.y+Math.sin(a)*6.2);if(!p)continue;u.dodge=q.until+1;u.hold=false;u.target=null;u.waypoints=[];u.order={kind:'move',x:p.x,y:p.y};u.path=[];u.repath=0}},
 ids:()=>new Set(Object.values(Ct.g).flat()),
 // First call names the group: 'tank tank rocket' takes one free unit per word, '*' takes everybody who is left.
 team(k,types){if(!Ct.g[k]){const used=Ct.ids(),free=K.fight().filter(u=>!used.has(u.id)),l=[];if(types==='*')l.push(...free);else for(const t of types.split(' ')){const i=free.findIndex(u=>u.type===t);if(i>=0)l.push(free.splice(i,1)[0])}Ct.g[k]=l.map(u=>u.id)}return Ct.g[k].map(entity).filter(u=>u&&u.hp>0&&!u.evacuated)},
 join(k,max=99){const used=Ct.ids(),l=Ct.team(k,'');for(const u of K.fight())if(!used.has(u.id)&&l.length<max){Ct.g[k].push(u.id);l.push(u)}return l},
 eng:()=>K.own(u=>u.type==='engineer'),
 // A lost engineer is replaced first.
 sapper(){if(!Ct.eng().length&&!state.unitQueue.some(q=>q.type==='engineer')&&state.unitQueue.length<3&&state.credits>600)purchase('engineer',true)},
 foes:(x,y,r)=>state.units.filter(u=>u.team===1&&u.hp>0&&Math.hypot(u.x-x,u.y-y)<=r).length,
 // Heavies in front, tubes behind, every vehicle more than two cells from the next one.
 form(l,x,y,o={}){const m=K.mid(l),dx=x-m.x,dy=y-m.y,k=Math.hypot(dx,dy)||1,ux=o.face?o.face[0]:k>2?dx/k:(Ct.w.ux||1),uy=o.face?o.face[1]:k>2?dy/k:(Ct.w.uy||0);Ct.w.ux=ux;Ct.w.uy=uy;const rank=u=>u.type==='tank'||u.type==='mech'?0:u.type==='rifle'||u.type==='hover'||u.type==='scout'?1:u.type==='rocket'?2:3,s=l.slice().sort((a,b)=>rank(a)-rank(b)||a.id-b.id),wide=o.wide||Math.max(3,Math.ceil(s.length/2)),g=o.gap||2.35;
  s.forEach((u,i)=>{const r=Math.floor(i/wide),c=i%wide-(Math.min(wide,s.length-r*wide)-1)/2;let q={x:x-ux*r*g-uy*c*g,y:y-uy*r*g+ux*c*g};q=nearestFree(q.x,q.y)||q;if(u.dodge>state.time||u.target&&!o.march)return;const d=Math.hypot(u.x-q.x,u.y-q.y);if(d<1.1)return;const kind=o.march?'move':'attackmove';if(!u.order||u.order.kind!==kind||Math.hypot(u.order.x-q.x,u.order.y-q.y)>1.4){u.hold=false;u.waypoints=[];u.order={kind,x:q.x,y:q.y};u.path=[];u.repath=0}});if(!o.free)K.pace(l,x,y)},
 // Moves by bounds: the next leg starts when most of the group is there and the ground is quiet. True at the end.
 walk(k,l,pts,o={}){const i=Ct.l[k]||0;if(!l.length)return false;if(i>=pts.length)return true;const p=pts[i];Ct.form(l,p[0],p[1],o);const near=l.filter(u=>Math.hypot(u.x-p[0],u.y-p[1])<(o.r||6)).length;if(near>=Math.max(1,Math.ceil(l.length*(o.part||.6)))&&(o.hurry||!Ct.foes(p[0],p[1],9)))Ct.l[k]=i+1;return Ct.l[k]>=pts.length},
 // Concentrated fire on one building, but troops nearby come first.
 raze(l,id,o={}){const b=entity(id);if(!b||b.hp<=0||b.team===0)return true;const m=K.mid(l);if(Ct.foes(m.x,m.y,o.safe??7.5)){for(const u of l)if(!u.target&&!u.order)Ct.form(l,b.x,b.y);return false}if(Math.hypot(m.x-b.x,m.y-b.y)>9)Ct.form(l,b.x,b.y);else K.hit(l,id);return false},
 // Tubes outrange the guns: they shell from afar while the rest screens them at a stand outside the guns' reach.
 siege(l,id,x,y,o={}){const b=entity(id);if(!b||b.hp<=0||b.team===0)return true;const art=l.filter(u=>u.type==='artillery');if(!art.length)return Ct.raze(l,id,o);const f=Ct.foes(x,y,8);for(const u of art)if(!(u.dodge>state.time)&&u.order?.target!==id){u.hold=false;u.waypoints=[];u.order={kind:'attack',target:id};u.path=[];u.repath=0}const rest=l.filter(u=>u.type!=='artillery');if(!f)Ct.form(rest,x,y,{gap:2.3});else for(const u of rest)if(!u.target&&!u.order){const e=state.units.filter(v=>v.team===1&&v.hp>0).sort((p,q)=>Math.hypot(p.x-u.x,p.y-u.y)-Math.hypot(q.x-u.x,q.y-u.y))[0];if(e&&Math.hypot(e.x-x,e.y-y)<8)K.go([u],e.x,e.y,3)}return false},
 cap(node){const n=typeof node==='object'?node:entity(node);if(!n||n.team===0)return true;const e=Ct.eng().sort((a,b)=>Math.hypot(a.x-n.x,a.y-n.y)-Math.hypot(b.x-n.x,b.y-n.y))[0];if(!e)return false;const kind=n.kind==='node'?'move':'captureBuilding';if(kind==='move'?!(e.order?.kind==='move'&&Math.hypot(e.order.x-n.x,e.order.y-n.y)<1.5)&&Math.hypot(e.x-n.x,e.y-n.y)>1:e.order?.target!==n.id){e.hold=false;e.order=kind==='move'?{kind,x:n.x,y:n.y}:{kind,target:n.id};e.path=[];e.repath=0}return false},
 follow(l,x,y){for(const e of l)if(Math.hypot(e.x-x,e.y-y)>4&&!(e.order&&Math.hypot(e.order.x-x,e.order.y-y)<4)){e.hold=false;e.order={kind:'move',x,y};e.path=[];e.repath=0}},
 // Badly hurt vehicles leave the line.
 save(l,x,y,k=.28){for(const u of l)if(!(u.dodge>state.time)&&u.hp<u.maxHp*k&&Math.hypot(u.x-x,u.y-y)>6&&!(u.order?.kind==='move'&&u.order.back)){u.target=null;u.hold=false;u.waypoints=[];u.order={kind:'move',x,y,back:1};u.path=[];u.repath=0}return l.filter(u=>!u.order?.back)},
 id:k=>state.mission.echo.ids[k],n:k=>state.mission.echo.n[k]||0,up:k=>{const b=entity(state.mission.echo.ids[k]);return !!b&&b.hp>0&&b.team===1},
 cars:()=>(state.mission.echo.lists.cars||[]).map(entity).filter(u=>u&&u.hp>0&&!u.evacuated),
 raid:(x,y,r)=>state.units.filter(u=>u.team===1&&u.hp>0&&['W','X','R'].includes(u.grp)&&Math.hypot(u.x-x,u.y-y)<r).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0],
 // A picket meets what comes near its post and goes back to it.
 guard(l,x,y,r=13,o){const f=Ct.raid(x,y,r);if(f)K.go(l,f.x+(x-f.x)*.35,f.y+(y-f.y)*.35,3);else Ct.form(l,x,y,o)}
}`;
