// Movement and performance numbers for one build.  node tests/metrics.mjs <test-build.html>
import { open, start } from './harness.mjs';
const file = process.argv[2], out = { file };
const g = await open(file, { quality: 'balanced' });
const ARENA = `newGame(true,false,80);state.units=[];state.buildings=[];state.classic=false;state.nodes=[];addBuilding('hq',0,4,75);addBuilding('hq',1,75,4);
 state.tiles.fill(0);state.resource.fill(0);state.crystals=[];state.surfaces?.fill(0);state.weather=1e6;state.nextWave=1e6;state.mission=null;
 for(const k of ['wrecks','remnants','ruts'])if(Array.isArray(state[k]))state[k]=[];rebuildBlocked();state.paused=true;`;
await start(g, ARENA + 'renderTerrain();');
const run = body => g.t(`(()=>{const dt=1/30,step=n=>{for(let i=0;i<n;i++)tick(dt)},go=(u,x,y)=>{u.order={kind:'move',x,y};u.path=[];u.pathGoal=null;u.navRequest=null;u.repath=0;};${body}})()`);

out.single = {};
for (const type of ['tank', 'artillery', 'harvester', 'mcv', 'mech', 'scout', 'hover', 'rifle']) {
  out.single[type] = await run(`${ARENA}
    const u=addUnit('${type}',0,10,40);u.order=null;u.angle=u.aimAngle=Dynamics.heading(1,0);go(u,60,40);
    let t=0,v90=null,top=0;const x0=u.x;while(t<25&&u.x<45){tick(dt);t+=dt;top=Math.max(top,u.driveSpeed||0);if(v90==null&&u.driveSpeed>=.9*u.speed*(u.type==='harvester'?1:1))v90={t:+t.toFixed(2),d:+(u.x-x0).toFixed(2)}}
    // order a hard right at speed
    const at0={x:u.x,y:u.y},v=u.driveSpeed;go(u,Math.round(u.x),66);let over=0,slip=0,done=null;
    for(let i=0;i<30*9;i++){const px=u.x,py=u.y;tick(dt);over=Math.max(over,u.x-at0.x);const mx=u.x-px,my=u.y-py;if(Math.hypot(mx,my)>.004)slip=Math.max(slip,Math.abs(Dynamics.wrap(Dynamics.heading(mx,my)-u.angle)));if(done==null&&u.y-at0.y>3)done=+((i+1)*dt).toFixed(2)}
    // stop command
    const b=addUnit('${type}',0,10,20);b.order=null;b.angle=b.aimAngle=Dynamics.heading(1,0);go(b,70,20);step(30*7);const bx=b.x;selected=new Set([b.id]);state.paused=false;stopUnits();state.paused=true;let s=0;for(;s<120;s++){const q=b.x;tick(dt);if(Math.abs(b.x-q)<1e-4)break}
    return {v90,top:+top.toFixed(2),turnOvershoot:+over.toFixed(2),slipDeg:+(slip*57.3).toFixed(1),turnTo3:done,stopDist:+(b.x-bx).toFixed(2),stopTime:+(s*dt).toFixed(2)}`);
}
// Mixed column through a two-tile gap.
// Four starting layouts, because one straggler can decide a single run.
const choke = [];
for (const seed of [0, 1, 2, 3]) choke.push(await run(`${ARENA}
  for(let y=0;y<80;y++)for(let x=34;x<44;x++)if(y<39||y>40)state.tiles[at(x,y)]=1;rebuildBlocked();
  const mix=['tank','tank','rifle','scout','tank','rifle','artillery','rifle','rocket','scout','tank','rifle'],list=[];
  for(let i=0;i<36;i++){const u=addUnit(mix[i%mix.length],0,20+(i%6)*1.2+Math.sin(i*7.1+${seed}*2.3)*.22*${seed ? 1 : 0},36+Math.floor(i/6)*1.2+Math.cos(i*5.3+${seed}*3.1)*.22*${seed ? 1 : 0});u.order=null;u.hold=false;list.push(u)}
  step(2);selected=new Set(list.map(u=>u.id));state.paused=false;executeOrder(60,40,null,{moveOnly:true,exact:true});state.paused=true;
  let t=0,stuck=0,half=null,most=null,heavyWait=0,overlap=0,air=0,airN=0;
  while(t<90){tick(dt);t+=dt;let n=0;for(const u of list){if(u.x>45)n++;else if(!u.moving||u.driveSpeed<.12){stuck+=dt;if(Motion.mass(u)>=5)heavyWait+=dt}}
   for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const r=Crowd.radius(list[i])+Crowd.radius(list[j]);if(Math.hypot(list[i].x-list[j].x,list[i].y-list[j].y)<r*.8)overlap+=dt}
   // Air between neighbours inside the passage: 1 = touching, 1.2 = a fifth of a hull to spare.
   for(const u of list){if(u.x<33||u.x>45)continue;let m=9;for(const v of list)if(v!==u)m=Math.min(m,Math.hypot(u.x-v.x,u.y-v.y)/(Crowd.radius(u)+Crowd.radius(v)));if(m<4){air+=m;airN++}}
   if(half==null&&n>=18)half=+t.toFixed(1);if(n>=35){most=+t.toFixed(1);break}}
  return {half,most,stuckUnitSec:+stuck.toFixed(1),heavyStuck:+heavyWait.toFixed(1),overlapSec:+overlap.toFixed(1),air:+(air/airN).toFixed(3),through:list.filter(u=>u.x>45).length}`));
out.choke = Object.fromEntries(Object.keys(choke[0]).map(k => [k, +(choke.reduce((n, r) => n + (r[k] ?? 90), 0) / choke.length).toFixed(3)]));
// Heavy hull meeting a light crowd parked in a lane.
out.yield = await run(`${ARENA}
  for(let y=0;y<80;y++)for(let x=30;x<50;x++)if(y<39||y>40)state.tiles[at(x,y)]=1;rebuildBlocked();
  const idle=[];for(let i=0;i<10;i++){const u=addUnit(i%3?'rifle':'scout',0,36+i*.75,39+(i%2)*.9);u.order=null;idle.push(u)}
  const h=addUnit('tank',0,24,40);h.order=null;h.angle=h.aimAngle=Dynamics.heading(1,0);go(h,56,40);let t=0;while(t<60&&h.x<50){tick(dt);t+=dt}
  return {seconds:+t.toFixed(1),reached:h.x>=50}`);
// A tank driving through its own parked scouts and through hulks: seconds to cover the lane, and how much speed it keeps.
out.shove = await run(`${ARENA}
  for(let y=0;y<80;y++)for(let x=30;x<50;x++)if(y<39||y>40)state.tiles[at(x,y)]=1;rebuildBlocked();
  const clear=()=>{state.units=[];state.decals=[]};const ride=()=>{const h=addUnit('tank',0,24,40);h.order=null;h.angle=h.aimAngle=Dynamics.heading(1,0);go(h,56,40);let t=0;while(t<60&&h.x<50){tick(dt);t+=dt}return +t.toFixed(1)};
  clear();const free=ride();clear();for(let i=0;i<8;i++){const u=addUnit('scout',0,35+i*1.4,39+(i%2)*.9);u.order=null;u.hold=true}const scouts=ride();
  clear();for(let i=0;i<6;i++)state.decals.push({x:35+i*2,y:39.4+(i%2)*.5,type:i%2?'tank':'scout',team:1,angle:0,army:'legion',wreckSeed:i+1,kind:'unit',life:110,fallen:state.time-20,span:1});const wrecks=ride();
  return {free,scouts,wrecks}`);
// A column under fire is told to turn round: how soon it answers, how much it jams, what it loses.
for (const [name, gx, gy] of [['back', 18, 40], ['side', 40, 16]]) out['turn_' + name] = await run(`${ARENA}
  const mix=['tank','tank','scout','rifle','tank','artillery','rifle','rocket','mech','rifle'],list=[];
  for(let i=0;i<30;i++){const u=addUnit(mix[i%mix.length],0,20+(i%6)*1.3,37+Math.floor(i/6)*1.3);u.order=null;u.hold=false;u.maxHp=u.hp=u.hp*4;list.push(u)}
  for(let i=0;i<8;i++){const u=addUnit(i%2?'tank':'rocket',1,54+i%2,34+i*1.6);u.hold=true;u.maxHp=u.hp=1e5}
  step(1);selected=new Set(list.map(u=>u.id));state.paused=false;executeOrder(60,40,null,{moveOnly:true,exact:true});state.paused=true;step(300);
  state.paused=false;executeOrder(${gx},${gy},null,{moveOnly:true,exact:true});state.paused=true;
  let t=0,obey=null,stuck=0,overlap=0,done=null;const from=list.map(u=>[u.x,u.y]),D0=list.map(u=>Math.hypot(u.x-${gx},u.y-${gy}));
  while(t<45){tick(dt);t+=dt;let n=0,near=0;list.forEach((u,i)=>{const d=Math.hypot(u.x-${gx},u.y-${gy});if(d<D0[i]-.8||d<4)n++;if(d<7)near++;else if(!u.pivoting&&(u.driveSpeed||0)<.12)stuck+=dt});
   for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const r=Crowd.radius(list[i])+Crowd.radius(list[j]);if(Math.hypot(list[i].x-list[j].x,list[i].y-list[j].y)<r*.8)overlap+=dt}
   if(obey==null&&n>=27)obey=+t.toFixed(1);if(near>=27){done=+t.toFixed(1);break}}
  return {obey,done,stuckUnitSec:+stuck.toFixed(1),overlapSec:+overlap.toFixed(1),alive:list.filter(u=>u.hp>0).length}`);
// Large fight.
if (!process.env.MOVE) out.battle = await run(`${ARENA}
  const mix=['tank','rifle','rocket','scout','tank','artillery','rifle','mech'];
  for(let i=0;i<80;i++)for(const team of [0,1]){const u=addUnit(mix[i%8],team,30+(i%10)*1.1+(team?14:0),30+Math.floor(i/10)*1.6);u.order={kind:'attackmove',x:40,y:38};u.maxHp=u.hp=u.hp*6}
  camera.x=iso(40,36).x;camera.y=iso(40,36).y;camera.zoom=.62;updateVision();
  const ticks=[],draws=[];for(let i=0;i<30*16;i++){let a=performance.now();tick(dt);ticks.push(performance.now()-a);if(i%6===0){a=performance.now();draw();ctx.getImageData(0,0,1,1);draws.push(performance.now()-a)}}
  const q=(l,p)=>{l=[...l].sort((a,b)=>a-b);return +l[Math.floor((l.length-1)*p)].toFixed(2)};
  return {alive:state.units.length,tick50:q(ticks,.5),tick95:q(ticks,.95),draw50:q(draws,.5),draw95:q(draws,.95),effects:state.effects.length}`);
out.errors = g.errors;
console.log(JSON.stringify(out, null, 1));
await g.close();
