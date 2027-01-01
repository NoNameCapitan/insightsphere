// Army against army, equal money, both sides of the field, many small variations of the start.
// node tests/armies.mjs <page> [seeds=6] [json] [own|mixed|armour]
// meet: both columns drive at each other. hold: A waits in two staggered ranks, B attacks. armour: tanks and a walker only.
// own: a common core and, for the rest of the same money, the infantry and the two machines only that army has.
// Both sides use the states of their infantry and the actions of their machines by themselves (Drill.auto).
// A number is the average share of the army value left to A minus the share left to B: +1 is a flawless win of A.
import { open, start } from './harness.mjs';
const page = process.argv[2], seeds = +(process.argv[3] || 6), json = process.argv.includes('json'), only = ['own', 'mixed', 'armour'].find(m => process.argv.includes(m));
const ARMIES = ['dawn', 'legion', 'spectre'], PAIRS = [['dawn', 'legion'], ['dawn', 'spectre'], ['legion', 'spectre']];
const MIX = { mixed: ['tank', 'tank', 'rocket', 'tank', 'rifle', 'artillery', 'rocket', 'scout', 'rifle', 'tank', 'hover', 'mech'], own: ['tank', 'tank', 'rifle', 'rocket', 'tank', 'rifle'], armour: ['tank', 'tank', 'tank', 'tank', 'mech', 'tank', 'tank', 'tank'] };
const LIB = `window.W={
 field(){state.over=false;state.units=[];state.projectiles=[];state.effects=[];state.decals=[];state.ruts=[];state.incident={v:1,seed:5,next:1e9,n:0,live:null};state.nextWave=1e9;state.weather=1e6;state.weatherActive=0;state.tacticalClock=1e9;state.nodes=[];state.clutter={v:1,list:[],down:{}};state.fires=[];state.smokes=[];state.trenches=[];state.beacons=[];state.points=[];Clutter.restore(state);Iron.restore(state);Arms.restore(state)},
 make(type,team,army,x,y){const u=addUnit(type,team,x,y),d=Doctrine.stats(type,0,army);const base=Doctrine.stats(type,team,faction);u.army=army;u.maxHp=u.hp=Math.round(U[type].hp*d.hp);u.speed=U[type].speed*d.speed;u.range=U[type].range*d.range;u.order=null;return u},
 // The same purse for everybody: own units in turn, riflemen for the change.
 column(mix,army,own){if(!own)return mix;const L=Roster.LINE[army],turn=[L.foot,L.hulls[0],L.foot,L.hulls[1],L.foot],list=[...mix];let left=4300;for(let i=0;i<20;i++){const t=turn[i%5];if(U[t].cost<=left){list.push(t);left-=U[t].cost}}while(left>=U.rifle.cost){list.push('rifle');left-=U.rifle.cost}return list},
 fight(A,B,core,plan,seed,flip,own){
  W.field();const sides=flip?[1,0]:[0,1],army=[A,B],lists=[[],[]];let r=seed*7919+13;const j=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296-.5};
  for(const k of [0,1]){const mix=W.column(core,army[k],own),n=mix.length,row=Math.ceil(n/2),team=sides[k],x0=k===0?(flip?52:28):(flip?28:52),dir=x0<40?1:-1;
   mix.forEach((t,i)=>{const long=['artillery','rocket','squall','longshot','sapphire','surge'].includes(t),u=W.make(t,team,army[k],x0-dir*((i/row|0)*(plan==='hold'&&k===0?.9:1.7)+(long?plan==='hold'&&k===0?.5:1.6:0))+j()*.7,40+(i%row-(row-1)/2+(plan==='hold'&&k===0?(i/row|0)*.5:0))*1.55+j()*.7);u.angle=u.aimAngle=Dynamics.heading(dir,0);
    if(plan==='hold'&&k===0){u.guard={x:u.x,y:u.y}}else u.order={kind:'attackmove',x:plan==='hold'?(k?x0+dir*24:x0):x0+dir*24,y:u.y};lists[k].push(u)})}
  const worth=l=>l.reduce((m,u)=>m+(u.hp>0?U[u.type].cost*(.35+.65*u.hp/u.maxHp):0),0),full=lists.map(worth);let t=0,first=null;
  while(t<75){tick(1/30);t+=1/30;if(t>4&&(!lists[0].some(u=>u.hp>0)||!lists[1].some(u=>u.hp>0)))break;
   if(first==null&&(worth(lists[0])<full[0]*.75||worth(lists[1])<full[1]*.75))first=worth(lists[0])/full[0]-worth(lists[1])/full[1];
   if(((t*30)|0)%60===0)for(const k of [0,1])for(const u of lists[k])if(u.hp>0&&!u.order&&!u.target&&!(plan==='hold'&&k===0)){const e=lists[1-k].filter(v=>v.hp>0).sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];if(e)u.order={kind:'attackmove',x:e.x,y:e.y}}}
  return {m:worth(lists[0])/full[0]-worth(lists[1])/full[1],first:first??0,t}}
}`;
const ARENA = `newGame(true,false,80);state.units=[];state.buildings=[];state.classic=false;state.nodes=[];addBuilding('hq',0,4,75);addBuilding('hq',1,75,4);
 state.tiles.fill(0);state.resource.fill(0);state.crystals=[];state.surfaces?.fill(0);state.mission=null;rebuildBlocked();state.paused=true;Drill.auto.add(0);`;
const jobs = [];
for (const [A, B] of PAIRS) for (const mix of ['own', 'mixed', 'armour']) jobs.push([A, B, mix, 'meet']);
for (const A of ARMIES) for (const B of ARMIES) for (const mix of ['own', 'mixed', 'armour']) if (A !== B) jobs.push([A, B, mix, 'hold']);
if (only) jobs.splice(0, jobs.length, ...jobs.filter(j => j[2] === only));
const out = {}, mean = l => l.reduce((a, b) => a + b, 0) / l.length;
async function worker() {
  const g = await open(page, { width: 500, height: 320, quality: 'low' });
  await start(g, ARENA); await g.t(LIB); if (process.env.PATCH) await g.t(process.env.PATCH);
  for (let j; (j = jobs.shift());) {
    const [A, B, mix, plan] = j;
    const r = JSON.parse(await g.t(`JSON.stringify(Array.from({length:${seeds}},(_, i)=>[0,1].map(f=>W.fight('${A}','${B}',${JSON.stringify(MIX[mix])},'${plan}',i+1,f,${mix === 'own'}))).flat())`));
    out[[plan, mix, A, B].join(' ')] = { margin: +mean(r.map(q => q.m)).toFixed(2), wins: +mean(r.map(q => +(q.m > 0))).toFixed(2), first: +mean(r.map(q => q.first)).toFixed(2), t: Math.round(mean(r.map(q => q.t))) };
  }
  if (g.errors.length) console.log('ERRORS', g.errors.slice(0, 3));
  await g.close();
}
await Promise.all([worker(), worker(), worker(), worker()]);
if (json) console.log(JSON.stringify(out));
else for (const k of Object.keys(out).sort()) console.log(k.padEnd(32), 'margin', String(out[k].margin).padStart(6), ' wins', out[k].wins.toFixed(2), ' first blood', String(out[k].first).padStart(6), ' ', out[k].t + 's');
