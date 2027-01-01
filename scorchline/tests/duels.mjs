// What a credit buys: every fighting unit against every other, equal money on both sides, the same army.
// node tests/duels.mjs <page> [money=3900] [seeds=3] [army=dawn] [json]
// A number is the value left to the row minus the value left to the column, each as a share of its start: +1 is a flawless win.
// A unit should beat something and lose to something: a row that only wins makes the others pointless, a row that only loses
// is never worth its money. Guns of the base are met by attackers worth the same as the guns.
import { open, start } from './harness.mjs';
const args = process.argv.slice(2).filter(a => a !== 'json'), page = args[0], money = +(args[1] || 3900), seeds = +(args[2] || 3), army = args[3] || 'dawn', json = process.argv.includes('json');
// The units only this army has stand in the same table.
const OWN = { dawn: ['warden', 'bastion'], legion: ['torch', 'cinder', 'squall'], spectre: ['marker', 'longshot', 'surge'] };
const TYPES = ['rifle', 'rocket', 'scout', 'tank', 'artillery', 'hover', 'mech', 'gunship', ...OWN[army]], GUNS = ['turret', 'coil'];
const LIB = `window.W={
 field(){state.over=false;state.units=[];state.buildings=state.buildings.filter(b=>b.type==='hq');state.projectiles=[];state.effects=[];state.decals=[];state.ruts=[];state.incident={v:1,seed:5,next:1e9,n:0,live:null};state.nextWave=1e9;state.weather=1e6;state.weatherActive=0;state.tacticalClock=1e9;state.nodes=[];state.clutter={v:1,list:[],down:{}};state.fires=[];state.smokes=[];state.trenches=[];state.beacons=[];state.points=[];Clutter.restore(state);Iron.restore(state);Arms.restore(state);rebuildBlocked()},
 make(type,team,x,y){const u=addUnit(type,team,x,y),d=Doctrine.stats(type,0,'${army}');u.army='${army}';u.maxHp=u.hp=Math.round(U[type].hp*d.hp);u.speed=U[type].speed*d.speed;u.range=U[type].range*d.range;u.order=null;return u},
 fight(a,b,seed,flip){
  W.field();let r=seed*7919+13;const j=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296-.5},lists=[[],[]],types=[a,b];
  for(const k of [0,1]){const t=types[k],team=flip?1-k:k,x0=team===0?31:49,dir=x0<40?1:-1;
   if(B[t]){const n=Math.max(2,Math.round(${money}/B[t].cost));for(let i=0;i<n;i++){const b=addBuilding(t,team,x0,40+Math.round((i-(n-1)/2)*3));b.built=1;b.hp=b.maxHp;lists[k].push(b)}continue}
   const n=Math.max(1,Math.round(${money}/U[t].cost)),row=Math.min(n,9);
   for(let i=0;i<n;i++){const u=W.make(t,team,x0-dir*(i/row|0)*1.5+j()*.6,40+(i%row-(row-1)/2)*1.6+j()*.6);u.angle=u.aimAngle=Dynamics.heading(dir,0);u.order={kind:'attackmove',x:x0+dir*19,y:u.y};lists[k].push(u)}}
  if(B[a]||B[b]){rebuildBlocked();const s=state.buildings.filter(x=>x.type!=='hq');for(const team of [0,1])if(s.some(x=>x.team===team))for(let i=0;i<5;i++){const p=addBuilding('power',team,team===0?8:70,20+i*7);p.built=1;p.hp=p.maxHp}}
  const cost=u=>(U[u.type]||B[u.type]).cost,worth=l=>l.reduce((m,u)=>m+(u.hp>0?cost(u)*(.35+.65*u.hp/u.maxHp):0),0),full=lists.map(worth);let t=0;
  while(t<70){tick(1/30);t+=1/30;if(lists.some(l=>!l.some(u=>u.hp>0)))break;
   if(((t*30)|0)%45===0)for(const k of [0,1])for(const u of lists[k])if(U[u.type]&&u.hp>0&&!u.order&&!u.target){const e=lists[1-k].filter(v=>v.hp>0).sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];if(e)u.order={kind:'attackmove',x:e.x,y:e.y}}}
  return worth(lists[0])/full[0]-worth(lists[1])/full[1];
 }}`;
const ARENA = `newGame(true,false,80);state.units=[];state.buildings=[];state.classic=false;state.nodes=[];addBuilding('hq',0,4,75);addBuilding('hq',1,75,4);
 state.tiles.fill(0);state.resource.fill(0);state.crystals=[];state.surfaces?.fill(0);state.mission=null;rebuildBlocked();state.paused=true;Drill.auto.add(0);`;
const jobs = [], out = {};
TYPES.forEach((a, i) => { for (const b of [...TYPES.slice(i + 1), ...GUNS]) jobs.push([a, b]); });
async function worker() {
  const g = await open(page, { width: 500, height: 320, quality: 'low' });
  await start(g, ARENA); await g.t(LIB); if (process.env.PATCH) await g.t(process.env.PATCH);
  for (let j; (j = jobs.shift());) {
    const r = JSON.parse(await g.t(`JSON.stringify(Array.from({length:${seeds}},(_, i)=>[0,1].map(f=>W.fight('${j[0]}','${j[1]}',i+1,f))).flat())`)), m = r.reduce((a, b) => a + b, 0) / r.length;
    out[j] = m; out[[j[1], j[0]]] = -m;
  }
  if (g.errors.length) { console.log('ERRORS', g.errors.slice(0, 3)); process.exitCode = 1; }
  await g.close();
}
await Promise.all([worker(), worker(), worker(), worker()]);
if (json) console.log(JSON.stringify(out));
else {
  const cols = [...TYPES, ...GUNS], cell = v => (v == null ? '·' : v.toFixed(2)).padStart(10);
  console.log(`${army}, ${money} credits a side, ${seeds * 2} fights a pair\n`.padEnd(12) + ''.padEnd(10) + cols.map(c => c.padStart(10)).join('') + '      wins');
  for (const a of TYPES) console.log(a.padEnd(10) + cols.map(b => cell(out[[a, b]])).join('') + String(TYPES.filter(b => out[[a, b]] > .1).length + '/' + (TYPES.length - 1)).padStart(10));
}
