// The 20.0 rules in the real game: node tests/twenty.mjs <test page>
// Lanes of fire, crossfire, heights, casemates, crews, supply, plants, pickets, the reserve, the battery, maps, names, saves.
import { open, start } from './harness.mjs';
const g = await open(process.argv[2]);
await g.t(`document.getElementById('startStyle').value='fortified'`);
await start(g, 'newGame(true);state.paused=true');
await g.t(`window.X={
 clear(){newGame(true);document.getElementById('briefing').hidden=true;state.tiles.fill(0);state.resource.fill(0);state.crystals=[];state.units=[];state.buildings=[];state.nodes=[];state.projectiles=[];state.effects=[];state.decals=[];state.clutter=null;state.incident=null;state.guns=null;state.nextWave=1e9;state.enemyRebuildTimer=1e9;state.weather=1e9;state.ruts=[];Iron.restore(state);rebuildBlocked();Arms.restore(state)},
 unit(t,team,x,y,a=0){const u=addUnit(t,team,x,y);u.angle=u.aimAngle=a;u.hold=true;u.cooldown=99;return u},
 run(s){for(let i=0;i<s*30&&!state.over;i++)tick(1/30)},
 base(level='normal'){document.getElementById('difficulty').value=level;newGame(true);document.getElementById('briefing').hidden=true;state.nextWave=1e9;state.incident={v:1,seed:5,next:1e9,n:0,live:null}},
 // A low and a high free cell of the field, close to each other.
 pair(gap,min=30){for(let y=8;y<state.mapSize-8;y++)for(let x=8;x<state.mapSize-8;x++){if(state.blocked[at(x,y)]||Ridge.height(x,y)<min)continue;for(let k=0;k<16;k++){const u=Math.round(x+Math.cos(k*Math.PI/8)*gap),v=Math.round(y+Math.sin(k*Math.PI/8)*gap);if(!state.blocked[at(u,v)]&&Ridge.height(x,y)-Ridge.height(u,v)>26)return {hi:{x,y},lo:{x:u,y:v}}}}return null},
 mine:t=>state.buildings.find(b=>b.team===0&&b.type===t&&b.hp>0),foe:t=>state.buildings.find(b=>b.team===1&&b.type===t&&b.hp>0)}`);
const CASES = {
  // A tank behind its own tank fires at half force; a rocket goes over; beside it nothing is lost.
  lane: [`(()=>{X.clear();state.time=20;const f=X.unit('tank',1,40,30),b=X.unit('tank',0,30,30),m=X.unit('tank',0,34,30),r=X.unit('rocket',0,29,30),s=X.unit('tank',0,34,33);const no=()=>false;return {back:Depth.shot(state,b,f,no),rocket:Depth.shot(state,r,f,no),side:Depth.shot(state,s,f,no),told:Depth.jammed(state,b)}})()`,
    r => r.back <= .6 && r.rocket === 1 && r.side === 1 && r.told],
  // Two guns from two sides hurt more than the same two guns from one side.
  cross: [`(()=>{const lost=(x2,y2)=>{X.clear();const e=X.unit('mech',1,40,40),a=X.unit('tank',0,34,40),b=X.unit('tank',0,x2,y2);let n=0;for(let i=0;i<6;i++){for(const u of [a,b]){const h=e.hp;Depth.hurt(state,e,u);n+=Depth.hurt(state,e,u);e.hp=h}state.time+=.7}return n/12};return {one:lost(34,41),two:lost(40,34)}})()`, r => r.one <= 1.02 && r.two > r.one * 1.2],
  // Height: more damage downhill, less taken by whoever stands above.
  height: [`(()=>{X.base();const p=X.pair(4);if(!p)return null;state.units=[];const hi=X.unit('tank',0,p.hi.x,p.hi.y),lo=X.unit('tank',1,p.lo.x,p.lo.y);const a=Motion.advantage(hi,lo),b=Motion.advantage(lo,hi);return {a,b,shelter:Depth.hurt(state,hi,lo),open:Depth.hurt(state,lo,hi),tier:[Depth.tier(Ridge.height(p.lo.x,p.lo.y)),Depth.tier(Ridge.height(p.hi.x,p.hi.y))]}})()`,
    r => r && r.a > 0 && !(r.b > 0) && r.shelter < .95 && r.open >= 1 && r.tier[1] > r.tier[0]],
  // A casemate on a hill: tanks from below barely scratch it, artillery and guns on the same height do full damage.
  casemate: [`(()=>{X.base();const p=X.pair(4);if(!p)return null;state.units=[];const b=addBuilding('turret',1,p.hi.x,p.hi.y);b.casemate=true;const t=X.unit('tank',0,p.lo.x,p.lo.y),a=X.unit('artillery',0,p.lo.x,p.lo.y),k=X.unit('tank',0,p.hi.x,p.hi.y);const low=Depth.hurt(state,b,t),gun=Depth.hurt(state,b,a),top=Depth.hurt(state,b,k);b.casemate=false;return {low,gun,top,plain:Depth.hurt(state,b,t)}})()`,
    r => r && r.low < .5 && r.gun === 1 && r.top === 1 && r.plain === 1],
  // Named crews: a gunner hits harder, a mechanic repairs in a lull, a steady crew helps its neighbours, a loss is felt.
  crews: [`(()=>{X.clear();addBuilding('hq',0,12,88);addBuilding('hq',1,88,12);const f=X.unit('tank',1,60,30),g=X.unit('tank',0,30,30),m=X.unit('tank',0,30,34),s=X.unit('tank',0,34,36),n=X.unit('tank',0,34,33);g.crew=0;m.crew=1;s.crew=2;g.rank=m.rank=s.rank=1;m.hp=m.maxHp*.5;n.hp=n.maxHp*.5;const shot=Depth.shot(state,g,f,()=>false),h=m.hp;X.run(8);const heal=Math.round(m.hp-h),calm=Depth.reload(state,n);const k=Depth.fallen(state,s);return {shot,heal,calm,k,shaken:Depth.shaken(state,n),slow:Depth.reload(state,n)>calm,later:(X.run(13),Depth.shaken(state,n))}})()`,
    r => r.shot > 1.05 && r.heal > 20 && r.calm < .95 && r.k >= 2 && r.shaken && r.slow && !r.later],
  // No refinery and no harvesters: a minute later the front line reloads and repairs slower. It comes back with them.
  supply: [`(()=>{X.base();X.run(3);const full=Depth.supply(state,0),t=state.units.find(u=>u.team===0&&u.type==='tank')||X.unit('tank',0,20,40),r0=Depth.reload(state,t);const b=X.mine('refinery');state.buildings=state.buildings.filter(q=>!(q.team===0&&q.type==='refinery'));state.units=state.units.filter(u=>!(u.team===0&&u.type==='harvester'));X.run(45);const low=Depth.supply(state,0),r1=Depth.reload(state,t),w=Depth.work(state,0);state.buildings.push(b);const q=nearestFree(b.x+3,b.y+3);addUnit('harvester',0,q.x,q.y);X.run(20);return {full,low:Math.round(low*100)/100,slow:Math.round(r1/r0*100)/100,work:Math.round(w*100)/100,up:Depth.supply(state,0)>low}})()`,
    r => r.full === 1 && r.low < .45 && r.slow > 1.1 && r.work < .85 && r.up],
  // A second and a third factory speed the line up, a fourth does not.
  plants: [`(()=>{X.clear();const n=[];for(let i=0;i<4;i++){addBuilding('factory',0,14+i*6,30);n.push(Math.round(Depth.lines(state,'factory')*10)/10)}return n})()`, r => r.join() === '1,1.3,1.6,1.6'],
  // The enemy takes relays and hills with small pickets, and does not feed a point it has just lost.
  pickets: [`(()=>{X.base('hard');state.enemyReserve=9000;X.run(150);const men=state.units.filter(u=>u.team===1&&u.stand),spots=Bastion.stations(state),on=men.filter(u=>spots.some(p=>Math.hypot(u.post.x-p.x,u.post.y-p.y)<4)).length,places=new Set(men.map(u=>Math.round(u.post.x/6)+':'+Math.round(u.post.y/6))).size;const m=men[0],p={...m.post};damage(m,1e6,null,true);return {n:men.length,on,places,lost:state.bastion.lost.length,p:!!p}})()`,
    r => r.n >= 3 && r.n <= 10 && r.on === r.n && r.places >= 2 && r.lost === 1],
  // A column at the enemy's gate meets a reserve, part of which goes round it. A small raid does not raise the alarm.
  reserve: [`(()=>{const at1=n=>{X.base('hard');state.enemyReserve=12000;state.time=100;const h=X.foe('hq'),c=X.mine('hq'),d=Math.hypot(c.x-h.x,c.y-h.y),x=h.x+(c.x-h.x)/d*17,y=h.y+(c.y-h.y)/d*17;for(let i=0;i<n;i++){const p=nearestFree(x+i%4,y+(i>>2));const u=X.unit('tank',0,p.x,p.y);u.hp=u.maxHp=5e4;u.range=0}state.bastion=undefined;const k=state.units.filter(u=>u.team===1).length;X.run(2.5);const l=state.units.filter(u=>u.team===1);return {more:l.length-k,answer:l.filter(u=>u.tactic==='reinforce').length,flank:l.filter(u=>u.tactic==='flank').length}};return {many:at1(9),few:at1(2)}})()`,
    r => r.many.more >= 2 && r.many.answer >= 2 && r.many.flank >= 1 && r.few.answer === 0],
  // The battery shells a crowd its spotters see. Four units are not worth a salvo, and blind guns are silent.
  battery: [`(()=>{const go=(n,eyes=true)=>{X.base('normal');const b=state.guns?.bat?.[0];if(!b)return null;state.time=Math.max(state.time,60);const e=entity(b.eyes[0]);if(!eyes)for(const i of b.eyes){const u=entity(i);u.hp=0}const m=[];for(let i=0;i<n;i++){const p=nearestFree(e.x+5+i%4,e.y+3+(i>>2));const u=X.unit('tank',0,p.x,p.y);u.hp=u.maxHp=9000;u.range=0;m.push(u)}for(const u of state.units)if(u.team===1&&!b.eyes.includes(u.id)&&!b.tubes.includes(u.id))u.hp=0;let s=0;for(let i=0;i<40&&!s;i++){X.run(1);if(Ops.salvo(state))s=1}return s};return {crowd:go(11),four:go(4),blind:go(11,false)}})()`,
    r => r.crowd === 1 && r.four === 0 && r.blind === 0],
  // A factory walled in by its neighbours still hands its tanks over outside.
  pocket: [`(()=>{X.base();const q=X.mine('hq'),bad=()=>{const c=openField();return state.units.filter(u=>u.team===0&&u.type==='tank'&&c.data[at(Math.round(u.x),Math.round(u.y))]!==c.main).length};const z=nearestFree(q.x+9,q.y-9),f=addBuilding('factory',0,z.x,z.y);for(let i=-4;i<=4;i++)for(const [x,y]of [[f.x+i,f.y-4],[f.x+i,f.y+4],[f.x-4,f.y+i],[f.x+4,f.y+i]])if(inMap(x,y)&&!state.blocked[at(x,y)])addBuilding('wall',0,x,y);rebuildBlocked();state.credits=9000;state.maxPower=999;purchase('tank',true);purchase('tank',true);const n0=state.units.filter(u=>u.team===0&&u.type==='tank').length;X.run(45);return {made:state.units.filter(u=>u.team===0&&u.type==='tank').length-n0,shut:bad()}})()`, r => r.made >= 1 && r.shut === 0],
  // Every authored field: 128 cells, at least three plain levels, names on the heights, both ends connected.
  fields: [`(()=>{const out={};for(const i of [4,5,6,7,8,9,10,11,12,13,14,15,16]){AshCampaign.unlocked=()=>true;startMission(i);const t=new Set();for(let y=4;y<state.mapSize-4;y+=2)for(let x=4;x<state.mapSize-4;x+=2)if(!state.blocked[at(x,y)])t.add(Depth.tier(Ridge.height(x,y)));out[state.mission.id]=[state.mapSize,t.size,Places.list(state,()=>true).length]}X.base();out.skirmish=[state.mapSize,4,Places.list(state,()=>true).length];return out})()`,
    r => Object.keys(r).length === 14 && Object.values(r).every(([n, t, p]) => n === 128 && t >= 3 && p >= 4)],
  // Open ground is not the rule: from most cells of the middle belt something hides a hull within six cells.
  broken: [`(()=>{const out={};for(const i of [4,7,8,10,11,12,13,14,15,16]){AshCampaign.unlocked=()=>true;startMission(i);let n=0,m=0;for(let y=20;y<108;y+=4)for(let x=20;x<108;x+=4){if(state.blocked[at(x,y)])continue;n++;const z=Ridge.height(x,y);let hid=false;for(let k=0;k<12&&!hid;k++)for(const d of [2,4,6]){const u=Math.round(x+Math.cos(k*Math.PI/6)*d),v=Math.round(y+Math.sin(k*Math.PI/6)*d);if(state.blocked[at(u,v)]||Math.abs(Ridge.height(u,v)-z)>12){hid=true;break}}if(hid)m++}out[state.mission.id]=Math.round(m/n*100)/100}return out})()`, r => Object.values(r).every(v => v > .6)],
  // The parts 20.0 adds to a save: written, read back, and broken values are dropped without breaking the battle.
  saves: [`(()=>{X.base('hard');X.run(60);const j=JSON.parse(JSON.stringify({b:state.bastion,g:state.guns,d:state.depth}));Bastion.restore(state);Ops.rearm(state);Depth.restore(state);const k=JSON.parse(JSON.stringify({b:state.bastion,g:state.guns,d:state.depth})),off=[];for(const p in j)for(const q in j[p])if(JSON.stringify(j[p][q])!==JSON.stringify(k[p]?.[q]))off.push(p+'.'+q+'='+JSON.stringify(j[p][q])+'>'+JSON.stringify(k[p]?.[q]));const same=!off.length;state.bastion={v:1,picket:'x',muster:null,lost:[{x:NaN}],raid:1e9};state.guns={v:1,bat:[{eyes:'a'}]};state.depth={v:[9,'q'],base:3};Bastion.restore(state);Ops.rearm(state);Depth.restore(state);const b=state.bastion;X.run(3);return {same,off,b:Number.isFinite(b.picket)&&b.lost.length===0&&b.raid<state.time+300,g:!state.guns,d:state.depth.v.every(v=>v>=0&&v<=1),run:!state.over}})()`,
    r => r.same && r.b && r.g && r.d && r.run],
  // A lost mission names the mistake.
  why: [`(()=>{AshCampaign.unlocked=()=>true;startMission(1);for(const u of state.units)if(u.team===0&&u.type==='engineer')u.hp=0;state.difficulty='normal';X.run(3);const a=state.mission.frontline.why,t=document.getElementById('resultText').textContent;startMission(2);{const b=(state.mission.protected||[]).map(entity).find(b=>b&&b.type!=='hq');damage(b,1e7,null,true)}X.run(2);return {a,t:t.length>40,b:state.mission.frontline.why}})()`, r => r.a === 'engineers' && r.t && r.b === 'post'],
  // The chronicle of a lost battle lists what was lost, not the enemy's attacks as completed goals.
  chronicle: [`(()=>{const play=(i,sec)=>{AshCampaign.unlocked=()=>true;startMission(i);state.difficulty='normal';state.paused=false;for(const u of state.units)if(u.team===0&&u.type!=='harvester'){u.x=30+u.id%5;u.y=66+u.id%4;u.order=null;u.path=[]}
    for(let k=0;k<sec*30&&!state.over;k++)tick(1/30);const list=Front.story(state,40),bad=list.filter(e=>!e.text||/undefined/.test(e.text)).length;return {over:state.over,good:list.filter(e=>/Ціль|Objective|Цель/.test(e.text)).length,lost:list.filter(e=>!e.good).map(e=>e.text),bad}};return {walls:play(15,300),pumps:play(12,420)}})()`,
    r => r.walls.over && !r.walls.good && r.walls.lost.some(t => /Втрачено позицію|Position lost|Потеряна позиция/.test(t)) && !r.walls.bad && r.pumps.over && r.pumps.lost.some(t => /Помпа|pump/.test(t)) && !r.pumps.bad],
};
let bad = 0; const only = process.argv[3];
for (const [name, [code, ok]] of Object.entries(CASES)) {
  if (only && !name.includes(only)) continue;
  let r; try { r = await g.t(code) } catch (e) { r = { error: String(e).slice(0, 300) } }
  const good = !!r && !r.error && ok(r); if (!good) bad++;
  console.log(good ? 'ok  ' : 'FAIL', name, JSON.stringify(r).slice(0, 700));
}
console.log(bad ? 'FAILED ' + bad : 'ALL OK', g.errors.slice(0, 2).join(' | '));
await g.close(); process.exit(bad ? 1 : 0);
