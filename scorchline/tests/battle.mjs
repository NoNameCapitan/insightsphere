// node tests/battle.mjs <page>
// The 17.0 rules one by one in the real game: armour sides, pressure, cover, fire, rams, clutter, incidents, crews.
import { open, start } from './harness.mjs';
const g = await open(process.argv[2], { width: 700, height: 460, quality: 'low' });
await start(g, 'newGame(true);state.paused=true');
await g.t(`document.getElementById('briefing').hidden=true;window.X={
 clear(){state.over=false;state.units=[];state.buildings=[];addBuilding('hq',0,12,88);addBuilding('hq',1,88,12);state.projectiles=[];state.decals=[];state.incident={v:1,seed:5,next:1e9,n:0,live:null};state.nextWave=1e9;for(let y=36;y<50;y++)for(let x=18;x<40;x++){state.tiles[y*N+x]=0;state.resource[y*N+x]=0}rebuildBlocked();state.clutter={v:1,list:[],down:{}};Clutter.restore(state)},
 unit(t,team,x,y,a=0){const u=addUnit(t,team,x,y);u.angle=u.aimAngle=a;u.hold=true;u.cooldown=99;return u},
 run(sec){for(let i=0;i<sec*30;i++)tick(1/30)}}`);
const CASES = {
  // The same shell from the front, the side and the rear of one tank.
  sides: [`(()=>{X.clear();const hit=x=>{const e=X.unit('tank',1,28,42,0),f=X.unit('tank',0,x[0],x[1]),h=e.hp;damage(e,100,f);const lost=h-e.hp;state.units=[];return Math.round(lost)};const a=AshDynamics.heading(1,0);return {a,front:hit([28+5*Math.cos(0),42]),east:hit([33,42]),west:hit([23,42]),north:hit([28,37]),south:hit([28,47])}})()`,
    r => new Set([r.east, r.west, r.north, r.south]).size > 1 && Math.max(r.east, r.west, r.north, r.south) / Math.min(r.east, r.west, r.north, r.south) > 1.35],
  bounce: [`(()=>{X.clear();const tags={};for(let i=0;i<24;i++){const e=X.unit('tank',1,28,42,i*Math.PI/12),f=X.unit('tank',0,34,42);const q=Arms.strike(state,e,f,{hit:e,round:{weapon:'tank'},dx:-1,dy:0});tags[q.tag||'front']=(tags[q.tag||'front']||0)+1;state.units=[]}return tags})()`,
    r => r.bounce > 0 && r.rear > 0 && r.side > 0],
  pinned: [`(()=>{X.clear();const u=X.unit('rifle',1,28,42);Arms.scare(state,u,1);const at=u.pinned;X.run(6);return {at,later:!!u.pinned}})()`, r => r.at === true && r.later === false],
  cover: [`(()=>{X.clear();const u=X.unit('rifle',1,28,42),f=X.unit('tank',0,34,42),open=Arms.covered(state,u,f);state.tiles[42*N+29]=1;const wall=Arms.covered(state,u,f);state.tiles[42*N+29]=0;return {open,wall}})()`, r => !r.open && r.wall],
  fire: [`(()=>{X.clear();const e=X.unit('tank',0,28,42),f=X.unit('tank',1,34,42);f.army='legion';const h=e.hp;Arms.ignite(state,e,f,100);X.run(4);return {lost:Math.round((h-e.hp)*10)/10,out:!Arms.burning(state,e)}})()`, r => r.lost > 11 && r.lost < 20 && r.out],
  tree: [`(()=>{X.clear();state.clutter={v:1,list:[[0,2800,4200]],down:{}};Clutter.restore(state);const u=X.unit('tank',0,24,42,AshDynamics.heading(1,0));u.hold=false;u.order={kind:'move',x:33,y:42};X.run(7);return {down:Object.keys(state.clutter.down).length,x:Math.round(u.x)}})()`, r => r.down === 1 && r.x > 28],
  drums: [`(()=>{X.clear();state.clutter={v:1,list:[[11,2800,4200],[11,2900,4200],[11,3700,4700]],down:{}};Clutter.restore(state);const u=X.unit('rifle',1,28.6,42.6),far=X.unit('rifle',1,34,42),h=u.hp,fh=far.hp;Clutter.nick(state,28,42,{team:0,type:'rifle'},clutterApi);X.run(1.5);return {hurt:u.hp<h*.5,chain:!!state.clutter.down[1],third:!!state.clutter.down[2],far:far.hp===fh}})()`, r => r.hurt && r.chain && !r.third && r.far],
  ram: [`(()=>{X.clear();const a=X.unit('tank',0,24,42,AshDynamics.heading(1,0)),b=X.unit('scout',1,28,42.1,0),h=b.hp;a.hold=false;a.order={kind:'move',x:34,y:42};let hit=0;for(let i=0;i<30*5;i++){tick(1/30);if(b.hp<h)hit=1}return {hit,x:Math.round(a.x)}})()`, r => r.hit === 1 && r.x > 28],
  // Nine soldiers, three engineers and four tanks sent to one point: every order ends, and nobody stops far from it.
  // Own troops pass an enemy wall and open it on order; the enemy shoots a wall only when nothing else is in reach.
  gate: [`(()=>{X.clear();const w=addBuilding('wall',1,30,40);rebuildBlocked();state.visible.fill(1);const u=X.unit('tank',0,24,43);u.hold=false;u.cooldown=0;u.order={kind:'attackmove',x:36,y:43};X.run(9);const pass=w.hp===w.maxHp;u.order={kind:'attack',target:w.id};u.path=[];X.run(6);const order=w.hp<w.maxHp;X.clear();const own=addBuilding('wall',0,30,40);rebuildBlocked();const e=X.unit('tank',1,28,42);e.cooldown=0;const q=X.unit('scout',0,30,43);q.range=0;q.hp=q.maxHp=9000;X.run(3);const better=own.hp===own.maxHp&&q.hp<9000;state.units=state.units.filter(z=>z!==q);X.run(6);return {pass,order,better,last:own.hp<own.maxHp}})()`, r => r.pass && r.order && r.better && r.last],
  crowd: [`(()=>{X.clear();const L=[];for(const [t,n,y] of [['rifle',9,38],['engineer',3,42],['tank',4,46]])for(let i=0;i<n;i++){const u=X.unit(t,0,20+i%5*1.2,y+Math.floor(i/5)*1.2);u.hold=false;u.order={kind:'move',x:33.4,y};L.push([u,33.4,y])}X.run(16);return {open:L.filter(q=>q[0].order).length,far:Math.round(Math.max(...L.map(([u,x,y])=>Math.hypot(u.x-x,u.y-y)))*10)/10}})()`, r => r.open === 0 && r.far < 2.7],
  planted: [`(()=>{newGame(true);const f=Clutter.field(state),bad=f.filter(e=>state.tiles[Math.round(e.y)*N+Math.round(e.x)]||state.surfaces[Math.round(e.y)*N+Math.round(e.x)]===2||state.resource[Math.round(e.y)*N+Math.round(e.x)]>0).length;const kinds=new Set(f.map(e=>e.k)).size;return {n:f.length,bad,kinds}})()`, r => r.n > 60 && r.n <= 960 && r.bad === 0 && r.kinds > 7],
  broken: [`(()=>{newGame(true);const u=state.units.find(u=>u.team===0);u.crew=999;u.tally='x';u.press=NaN;u.pinned='yes';u.burn=-4;state.clutter={v:1,list:[[99,1,1]],down:{}};state.incident={v:1,seed:'z',next:NaN,live:{kind:'nope'}};state.fallenCrews='q';hydrateExpansion();X.run(1);return {crew:u.crew??null,tally:u.tally??null,press:u.press??null,pin:!!u.pinned,burn:u.burn??null,clutter:Clutter.field(state).length>20,next:Number.isFinite(state.incident.next),live:state.incident.live}})()`,
    r => r.crew === null && r.tally === null && r.press === null && !r.pin && !(r.burn < 0) && r.clutter && r.next && !r.live],
  incident: [`(()=>{newGame(true);addBuilding('hq',0,9,32);rebuildBlocked();state.nextWave=1e9;state.incident=null;state.time=136;Incidents.tick(state,1/30,incidentApi);const e=state.incident.live;if(!e||e.kind==='courier')return {kind:e?.kind,won:true};const c=state.credits,n=state.units.filter(u=>u.team===0).length,p=nearestFree(e.x,e.y);const u=addUnit('tank',0,p.x,p.y);u.hold=true;for(let i=0;i<30*9;i++)Incidents.tick(state,1/30,incidentApi);return {kind:e.kind,won:!state.incident.live&&(state.credits>c||state.units.filter(u=>u.team===0).length>n+1)}})()`, r => !!r.kind && r.won],
  // Mission 12: the siege guns hit the slope and cannot reach the very top.
  crest: [`(()=>{const was=AshCampaign.unlocked;AshCampaign.unlocked=()=>true;startMission(11);AshCampaign.unlocked=was;state.units=[];const u=addUnit('tank',0,84,76);u.range=0;u.hold=true;const go=(x,y)=>{u.hp=u.maxHp=5000;state.projectiles=[];for(let i=0;i<150;i++){u.x=x;u.y=y;tick(1/30)}return Math.round(5000-u.hp)};return {top:go(84,76),slope:go(79,75)}})()`, r => r.top === 0 && r.slope > 100],
  crews: [`(()=>{localStorage.setItem('scorchline-crews-v1',JSON.stringify({v:1,lost:0,list:[{n:0,t:'tank',r:2,x:300,k:9,m:2,from:0}]}));const w=AshCampaign.unlocked;AshCampaign.unlocked=()=>true;startMission(2);const u=state.units.find(u=>u.crew===0),got=u&&u.rank===2&&u.type==='tank';if(u)damage(u,1e6,null,true);const told=state.fallenCrews?.length;finish(true);AshCampaign.unlocked=w;const left=Crews.read().list.some(c=>c.n===0);localStorage.removeItem('scorchline-crews-v1');return {got,told,left}})()`, r => r.got && r.told === 1 && !r.left]
};
let bad = 0;
for (const [name, [code, ok]] of Object.entries(CASES)) {
  let r; try { r = await g.t(code); } catch (e) { r = { error: String(e).slice(0, 300) }; }
  const pass = !r.error && ok(r); if (!pass) bad++;
  console.log((pass ? 'ok   ' : 'FAIL ') + name, JSON.stringify(r));
}
if (g.errors.length) { bad++; console.log('ERRORS', g.errors.slice(0, 4)); }
await g.close();
console.log(bad ? 'FAILED ' + bad : 'PASS');
process.exit(bad ? 1 : 0);
