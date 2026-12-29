// The 19.0 rules in the real game: node tests/nineteen.mjs <test page>
// Army traits, the enemy command under losses, energy and supply, craters, prizes, intercepts, old saves of these parts.
import { open, start } from './harness.mjs';
const g = await open(process.argv[2]);
await g.t(`document.getElementById('startStyle').value='fortified'`);
await start(g, 'newGame(true);state.paused=true');
await g.t(`window.X={
 clear(){newGame(true);document.getElementById('briefing').hidden=true;state.tiles.fill(0);state.resource.fill(0);state.crystals=[];state.units=[];state.buildings=[];state.nodes=[];state.projectiles=[];state.effects=[];state.decals=[];state.clutter=null;state.incident=null;state.nextWave=1e9;state.enemyRebuildTimer=1e9;state.weather=1e9;state.ruts=[];Iron.restore(state);rebuildBlocked();Ridge.build(state);Arms.restore(state)},
 unit(t,team,x,y,a=0,army){const u=addUnit(t,team,x,y);if(army)u.army=army;u.angle=u.aimAngle=a;u.hold=true;u.cooldown=99;return u},
 run(s){for(let i=0;i<s*30;i++)tick(1/30)},
 base(level='hard'){document.getElementById('difficulty').value=level;document.getElementById('startStyle').value='fortified';newGame(true);document.getElementById('briefing').hidden=true;Adversary.restore(state)},
 mine:t=>state.buildings.find(b=>b.team===0&&b.type===t&&b.hp>0),foe:t=>state.buildings.find(b=>b.team===1&&b.type===t&&b.hp>0)}`);
const CASES = {
  // Spectre: ready after a quiet halt; any hit spoils it; a shot fired spends it.
  aim: [`(()=>{X.clear();const u=X.unit('tank',0,30,40,0,'spectre'),f=X.unit('tank',1,60,60);X.run(1.5);const early=Arms.steady(state,u);X.run(1.5);const ready=Arms.steady(state,u);damage(u,20,f);const hit=Arms.steady(state,u);X.run(2);const calm=Arms.steady(state,u);u.attackAt=state.time;X.run(3);const spent=Arms.steady(state,u);X.run(4.5);return {early,ready,hit,calm,spent,again:Arms.steady(state,u),bonus:Arms.AIM.bonus}})()`,
    r => !r.early && r.ready && !r.hit && r.calm && !r.spent && r.again && r.bonus <= 1.15],
  // Dawn: the same front is worth more once the hull has settled and is not attacking.
  front: [`(()=>{X.clear();const a=AshDynamics.heading(1,0),e=X.unit('tank',0,30,40,a,'dawn'),f=X.unit('tank',1,40,40,0,'legion'),take=()=>{const h=e.hp;damage(e,50,f);const n=h-e.hp;e.hp=e.maxHp;return Math.round(n*10)/10};X.run(.5);e.angle=a;const fresh=take();X.run(3);const set=take();e.order={kind:'attackmove',x:30,y:40};const march=take();e.order=null;e.army='legion';const other=take();return {fresh,set,march,other}})()`,
    r => r.set < r.fresh * .85 && Math.abs(r.march - r.fresh) < .2 && r.set < r.other],
  // A standing hull turns its nose to the enemy it fights.
  square: [`(()=>{X.clear();const e=X.unit('tank',0,30,40,0),f=X.unit('tank',1,36,40);f.range=0;f.hp=f.maxHp=9e4;e.target=f.id;const want=AshDynamics.heading(1,0);e.angle=want+2.4;X.run(6);return {off:Math.round(Math.abs(AshDynamics.wrap(e.angle-AshDynamics.heading(f.x-e.x,f.y-e.y)))*100)/100}})()`, r => r.off < .3],
  // Legion: the fire is announced once, and the bar knows what it will take.
  burn: [`(()=>{X.clear();const e=X.unit('tank',0,30,40),f=X.unit('tank',1,36,40,0,'legion'),a=Arms.ignite(state,e,f,120),b=Arms.ignite(state,e,f,120),left=Arms.ember(state,e)*e.maxHp,h=e.hp;X.run(4.5);return {a,b,left:Math.round(left),lost:Math.round(h-e.hp),out:!Arms.burning(state,e)}})()`, r => r.a && !r.b && Math.abs(r.left - r.lost) < 3 && r.out],
  // A fallen factory: production stops, crews break contact, then the recall comes.
  shock: [`(()=>{X.base();X.run(3);const b=X.foe('factory'),q=nearestFree(b.x+3,b.y+4);for(let i=0;i<5;i++){const u=addUnit('tank',1,q.x+i%3,q.y+(i>>1));u.hold=false}const r0=state.enemyReserve;damage(b,1e7,null,true);const p=state.foe,panic=state.units.filter(u=>u.tactic==='panic').length,stall=p.stall-state.time,shaken=Adversary.shaken(state);const r1=state.enemyReserve;X.run(5);const idle=Math.round(state.enemyReserve-r1);X.run(3);return {panic,stall:Math.round(stall),shaken,idle,after:Adversary.shaken(state),called:!!p.alarm?.called,wave:Math.round(state.nextWave-state.time)}})()`,
    r => r.panic > 0 && r.stall >= 12 && r.shaken && r.idle <= 1 && !r.after && r.called && r.wave > 4],
  // Harvesters: a picket answers, a replacement is bought, the second loss is paid back.
  hauler: [`(()=>{X.base();state.nextWave=1e9;const h=()=>state.units.filter(u=>u.team===1&&u.type==='harvester'&&u.hp>0);X.run(4);const n0=h().length,r=X.foe('refinery'),q=nearestFree(r.x+3,r.y+3);while(h().length<2)addUnit('harvester',1,q.x,q.y);for(let i=0;i<5;i++)addUnit('tank',1,q.x+4+i%2,q.y+3+i);state.enemyReserve=5000;const [a,b]=h();damage(a,1e6,null,true);const sent=state.units.filter(u=>u.tactic==='avenge').length;X.run(1);damage(b,1e6,null,true);const plan=state.foe.next?.type+':'+state.foe.next?.goal,cause=state.foe.cause,soon=Math.round(state.nextWave-state.time);state.nextWave=1e9;X.run(40);return {sent,plan,cause,soon,back:h().length}})()`,
    r => r.sent > 1 && /^raid:(harvester|refinery)$/.test(r.plan) && r.cause === 'haulers' && r.soon <= 20 && r.back > 0],
  // A column that bled on one road leaves it, and the next one is built against the winner.
  turn: [`(()=>{X.base();state.nextWave=1e9;X.run(125);const base=X.foe('hq'),f=addUnit('tank',0,...(p=>[p.x,p.y])(nearestFree(50,50)));state.units=state.units.filter(u=>u.team===0);const L=[];for(let i=0;i<9;i++){const p=nearestFree(48+i%3*2,46+(i/3|0)*2),u=addUnit(i%3?'tank':'rocket',1,p.x,p.y);u.axis='centre';u.tactic='assault';u.order={kind:'attackmove',x:20,y:60};L.push(u)}state.foe.axis='centre';state.foe.turnAt=-99;for(const u of L.slice(0,7)){u.lastFrom=f.id;damage(u,1e6,null,true)}X.run(2.2);const p=state.foe;return {avoid:p.avoid?.axis,axis:p.next?.axis,mix:p.mix,cause:p.cause,rest:L.slice(7).map(u=>u.axis+':'+u.tactic)}})()`,
    r => r.avoid === 'centre' && r.axis !== 'centre' && r.mix?.k === 'armor' && r.cause === 'setback'],
  // Guards of a normal or hard enemy stand on high ground when there is any.
  heights: [`(()=>{let high=0,n=0;for(const m of ['hard','normal']){X.base(m);state.enemyReserve=6000;const hq=X.foe('hq');for(let i=0;i<10;i++){const p=nearestFree(hq.x+4+i%4,hq.y+5+i%3);addUnit('tank',1,p.x,p.y)}X.run(1);Adversary.wave(state,frontApi);for(const u of state.units)if(u.team===1&&u.post){n++;if(Ridge.height(u.post.x,u.post.y)>=30)high++}}return {n,high}})()`, r => r.n > 1 && r.high > 0],
  // Short words on the radio: a dark base, a lost prize, an ambush that worked because the plan was overheard.
  words: [`(()=>{const out={},heard=[],on=Herald.report,said=[],sp=audioBus.speak;Herald.report=k=>(heard.push(k),on(k));audioBus.speak=(t,l,c,p,k)=>(said.push(k),false);
   const go=n=>{for(let i=0;i<n*3;i++){X.run(.34);updateFieldUI()}};
   try{X.base();state.nextWave=1e9;go(2);for(const p of state.buildings.filter(b=>b.team===0&&b.type==='power'))damage(p,1e7,null,true);go(5);out.dark=heard.includes('dark')&&state.field.ack?.key;
    X.base();go(1);const q=nearestFree(46,46);state.units=[addUnit('tank',0,q.x+4,q.y)];state.incident={v:1,seed:5,next:0,n:1,live:{kind:'lifter',x:q.x,y:q.y,at:state.time,until:state.time+99,side:1,p:.99,sent:true,again:999,tries:9,angle:0,units:[]}};addUnit('scout',1,q.x,q.y).range=0;Incidents.tick(state,.2,incidentApi);out.gone=!state.incident.live;go(5);out.prize=state.field.ack?.key;
    X.base();state.nextWave=1e9;go(2);const f=addUnit('tank',0,q.x,q.y);state.foe.heard=state.time;state.foe.turnAt=-99;state.lastEvent={x:q.x,y:q.y,time:state.time};state.units=state.units.filter(u=>u.team===0);for(let i=0;i<7;i++){const p=nearestFree(48+i%3*2,46+(i/3|0)*2),u=addUnit('tank',1,p.x,p.y);u.axis='centre';u.tactic='assault';u.lastFrom=f.id;damage(u,1e6,null,true)}X.run(2.2);out.front=Object.keys(state.front.said).join();go(5);out.caught=state.field.ack?.key;
    out.clips=said.filter(k=>k?.startsWith('say.')).every(k=>RadioBank[AshI18n.language][k]);out.n=said.length}finally{Herald.report=on;audioBus.speak=sp}return out})()`,
    r => r.dark === 'v19.crew.dark' && r.gone && r.prize === 'v19.crew.prizelost' && /caught/.test(r.front) && r.caught === 'v19.crew.caught' && r.n > 0 && r.clips],
  // The grid: a shortage bites, a blackout silences guns at once, the radar needs time after it.
  grid: [`(()=>{X.base();X.run(1);const a=Front.power(state,0,60,100),b=Front.power(state,0,90,100);for(const p of state.buildings.filter(b=>b.team===0&&b.type==='power'))damage(p,1e7,null,true);const d=powerInfo();const t=X.mine('turret');let shots=0;if(t){t.cooldown=0;const q=nearestFree(t.x+3,t.y);const e=addUnit('tank',1,q.x,q.y);e.range=0;e.hold=true;state.visible.fill(1);const h=e.hp;X.run(4);shots=h-e.hp}return {half:Math.round(a.ratio*100),near:Math.round(b.ratio*100),dark:d.dark,ratio:d.ratio,shots:Math.round(shots)}})()`,
    r => r.half <= 25 && r.near < 45 && r.dark && r.ratio < .05],
  warm: [`(()=>{X.base();X.run(1.5);const f=state.front;const had=!!X.mine('radar');const p=nearestFree(20,60);if(!had)addBuilding('radar',0,p.x,p.y);state.front.dark[0]=state.time+3;X.run(4.5);const blind=Front.blind(state);X.run(6);return {blind,later:Front.blind(state)}})()`, r => r.blind && !r.later],
  // Supply: last refinery and lost haulers cost more and longer, both sides alike.
  supply: [`(()=>{X.base();X.run(1);for(const r of state.buildings.filter(b=>b.team===0&&b.type==='refinery'))damage(r,1e7,null,true);const a=[Iron.supply(state,0),Iron.supply(state,0,false),Math.round(state.supplyUntil[0]-state.time)];X.base();for(const u of state.units.filter(u=>u.team===0&&u.type==='harvester'))damage(u,1e7,null,true);return {a,b:Math.round((state.supplyUntil[0]||0)-state.time)}})()`,
    r => r.a[0] < .65 && r.a[1] < .9 && r.a[2] >= 40 && r.b >= 30],
  crater: [`(()=>{X.clear();const u=X.unit('tank',0,30,40),s=X.unit('rifle',0,40,40);Iron.impact(state,30,40);Iron.impact(state,40,40);const h=Iron.grip(state,u),l=Iron.grip(state,s);state.time+=60;const late=Iron.grip(state,u);state.time+=20;return {h,l,late:Math.round(late*100)/100,gone:Iron.grip(state,u)}})()`, r => r.h < .78 && r.l > .9 && r.late < .97 && r.gone === 1],
  // The race for a prize goes on: a second group follows when the first one is beaten.
// A racer that goes round the guard is labelled "flank" and still belongs to the squad sent for the prize.
  prize: [`(()=>{X.base();state.nextWave=1e9;state.time=136;state.incident=null;state.enemyReserve=9000;for(let i=0;i<8&&(!state.incident?.live||state.incident.live.kind==='courier');i++){state.incident=null;state.seed=i;state.runKey='r'+i;Incidents.tick(state,1/30,incidentApi)}const e=state.incident?.live;if(!e||e.kind==='courier')return {kind:e?.kind};const p=nearestFree(e.x+5,e.y),m=addUnit('tank',0,p.x,p.y);m.hp=m.maxHp=1e6;m.range=0;m.hold=true;const count=()=>state.units.filter(u=>u.team===1&&['race','flank'].includes(u.tactic)).length;X.run(6);const first=count();for(const u of state.units)if(u.team===1&&['race','flank'].includes(u.tactic))u.hp=0;state.units=state.units.filter(u=>u.hp>0);X.run(22);return {kind:e.kind,first,second:count()}})()`,
    r => r.first >= 2 && r.second >= 2],
  // The intercept names the size, the arms and the reason.
  intel: [`(()=>{X.base('normal');state.enemyReserve=3000;X.run(20);const a=Adversary.intel(state,frontApi),t=Signals.intel(a);state.foe.stall=state.time+12;const b=Signals.intel(Adversary.intel(state,frontApi));state.foe.stall=0;state.foe.cause='haulers';return {n:a.force?.n,arms:a.force?.arms.length,t,b,c:Signals.intel(Adversary.intel(state,frontApi))}})()`,
    r => r.n > 0 && r.arms > 0 && /~\d+–\d+/.test(r.t) && /~1[23]/.test(r.b) && r.c.length > r.t.length],
  // Saves without the new fields, and saves with damaged ones, give a calm commander.
  saves: [`(()=>{X.base();X.run(3);const f=state.foe;for(const k of ['stall','panic','avoid','mix','bled','hauls','rebuy','turnAt','cause'])delete f[k];hydrateExpansion();X.run(2);const calm=!Adversary.shaken(state)&&Adversary.output(state)>0;Object.assign(state.foe,{stall:NaN,panic:1e9,avoid:{axis:'up',until:5},mix:{k:'x',until:'q'},bled:[{t:'a'}],hauls:'no',rebuy:-4,turnAt:1e9,cause:'zzz'});state.supplyUntil=[1e9,NaN];hydrateExpansion();X.run(2);const p=state.foe;return {calm,stall:p.stall,panic:p.panic<=state.time+12,avoid:p.avoid,mix:p.mix,cause:p.cause,supply:state.supplyUntil[0]-state.time<=43}})()`,
    r => r.calm && r.stall === 0 && r.panic && !r.avoid && !r.mix && !r.cause && r.supply]
};
let bad = 0; const only = process.argv[3];
for (const [name, [code, ok]] of Object.entries(CASES)) {
  if (only && !name.includes(only)) continue;
  let r; try { r = await g.t(code); } catch (e) { r = { error: String(e).slice(0, 300) }; }
  const pass = !r.error && ok(r); if (!pass) bad++;
  console.log((pass ? 'ok   ' : 'FAIL ') + name, JSON.stringify(r));
}
if (g.errors.length) { bad++; console.log('ERRORS', g.errors.slice(0, 4)); }
await g.close();
console.log(bad ? 'FAILED ' + bad : 'PASS');
process.exit(bad ? 1 : 0);
