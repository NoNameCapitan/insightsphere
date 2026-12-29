// node tests/missions.mjs <page> [name filter] [easy|normal|hard] [commander delay, seconds: 0 or a list 0,1,2]
// Plays Act III and IV missions with simple scripted commanders: every advertised route must win,
// and the specific mistake must lose. Each case runs in its own page; pages run a few at a time.
import { open, start } from './harness.mjs';
import { LIB } from './commander.mjs';
const [page, filter = '', level = 'normal', delays = '0'] = process.argv.slice(2);

const seq = (pts, done) => `const P=${JSON.stringify(pts)};const f=K.fight();const p=P[Math.min(P.length-1,window.leg||0)];K.go(f,p[0],p[1],p[2]||2.5);if((window.leg||0)<P.length-1&&K.near(f,p[0],p[1],4.5)>=Math.min(4,f.length*.5)&&!K.foe(p[0],p[1],5))window.leg=(window.leg||0)+1;${done || ''}`;
const CASES = [
  ['08 two tapes', 7, 300, 1, `const d=state.mission.echo,f=K.fight(),M=d.marks;const j=[1,0,2].find(k=>!d.picked.includes(k));const t=d.phase?M[3]:M[j];K.go(f,t.x,t.y,1.8)`],
  ['08 no action', 7, 330, -1, ``],
  ['09 hold X', 8, 190, 1, `const f=K.fight(),cars=state.mission.echo.cars.map(entity).filter(u=>u&&u.hp>0&&Math.hypot(u.x-67,u.y-60)<9);if(cars[0])K.hit(f.filter(u=>!u.target||u.target!==cars[0].id),cars[0].id);else K.go(f,67,60,2.5)`],
  ['09 switch K', 8, 190, 1, `const d=state.mission.echo,f=K.fight(),cars=d.cars.map(entity).filter(u=>u&&u.hp>0&&f.some(v=>Math.hypot(u.x-v.x,u.y-v.y)<10));if(cars[0])K.hit(f,cars[0].id);else if(!d.x?.open)K.go(f,79,66,2);else K.go(f,78,61,2.5)`],
  ['09 no action', 8, 200, -1, ``],
  ['10 broadcast', 9, 330, 1, `K.buy();const f=K.fight();K.go(f,73,46,2.4)`],
  ['10 mast', 9, 330, 1, `K.buy();const f=K.fight(),X=state.mission.echo.x;if(X&&!X.up&&!window.far){K.go(f,87,49,1.8)}else{window.far=1;K.go(f.slice(2),73,46,2.4)}`],
  ['10 silence', 9, 330, -1, `const f=K.fight(),d=state.mission.echo,m=state.mission.start;if(d.clock<8&&!window.away)K.go(f,73,46,2.4);else{window.away=1;for(const u of f)if(!u.order||u.order.kind!=='move'){u.order={kind:'move',x:m.x,y:m.y};u.path=[];u.repath=0}}`],
  ['11 route A', 10, 245, 1, `const d=state.mission.echo,f=K.fight();if(!d.phase)K.go(f,63,69,2);else{const c=d.cars.map(entity).filter(u=>u&&u.hp>0&&!u.evacuated);const p=entity(d.plant);if(p&&p.hp>0&&p.team===1&&state.time<110)K.take(f,d.plant);else if(c[0])K.go(f,Math.min(90,c[0].x+4),c[0].y,3)}`],
  ['11 route B', 10, 245, 1, `const d=state.mission.echo,f=K.fight();if(!d.phase)K.go(f,57,84,2);else{const c=d.cars.map(entity).filter(u=>u&&u.hp>0&&!u.evacuated);if(c[0])K.go(f,Math.min(90,c[0].x+4),c[0].y,3)}`],
  ['12 guns', 11, 330, 1, `const d=state.mission.echo,f=K.fight();if((window.leg||0)<2){${seq([[66, 78], [75, 76], [80, 76]])}}else{const g=d.guns.find(id=>{const b=entity(id);return b&&b.hp>0&&b.team===1});if(g)K.take(f,g)}`, 'guns'],
  ['12 reactors', 11, 330, 1, `const d=state.mission.echo,f=K.fight(),m=K.mid(f);const a=entity(d.power[0]),b=entity(d.power[1]);if(a&&a.hp>0)K.take(f,a.id);else if(b&&!K.clear(f,m.x,m.y,9)){const L=[[66,78],[69,67],[80,63]],q=L[window.leg||0];if(q){K.go(f,q[0],q[1],3);if(K.near(f,q[0],q[1],5)>=Math.min(4,f.length*.5))window.leg=(window.leg||0)+1}else K.hit(f,b.id)}`, 'power'],
  ['12 crest', 11, 330, 1, `const f=K.fight(),m=K.mid(f),L=[[66,78],[75,76]],q=L[window.leg||0];if(K.near(f,84,76,3.6)<3&&K.clear(f,m.x,m.y,8));else if(q){K.go(f,q[0],q[1],3);if(K.near(f,q[0],q[1],5)>=Math.min(4,f.length*.5))window.leg=(window.leg||0)+1}else K.march(f,84,76,1.8)`, 'crest'],
  ['12 no action', 11, 345, -1, ``],
  ['13 defend', 12, 360, 1, `const d=state.mission.echo,f=K.fight();K.buy();const w=Echo.act4.WATER,foe=state.units.filter(u=>u.team===1&&u.hp>0&&u.act4).sort((a,b)=>Math.hypot(a.x-57,a.y-48)-Math.hypot(b.x-57,b.y-48))[0];if(foe&&Math.hypot(foe.x-57,foe.y-48)<24)K.go(f,foe.x,foe.y,3);else{const ax=w.axes[(d.waves*2+(d.waves>2?1:0))%3];const p=w.pumps[ax.to];K.go(f,d.warn>=d.waves?p.x:58,d.warn>=d.waves?p.y:49,3)}`],
  ['13 sluice', 12, 360, 1, `const d=state.mission.echo,f=K.fight();K.buy();const w=Echo.act4.WATER,foe=state.units.filter(u=>u.team===1&&u.hp>0&&u.act4).sort((a,b)=>Math.hypot(a.x-57,a.y-48)-Math.hypot(b.x-57,b.y-48))[0];if(!d.open&&state.time<60)K.go(f,w.valve.x,w.valve.y,1.8);else if(foe&&Math.hypot(foe.x-57,foe.y-48)<24)K.go(f,foe.x,foe.y,3);else K.go(f,58,49,3)`],
  // Spends like a player: a lost pump first, then a turret beside each pump, then troops.
  ['13 builder', 12, 360, 1, `const d=state.mission.echo,f=K.fight(),w=Echo.act4.WATER,has=(t,p,r)=>state.buildings.some(b=>b.team===0&&b.hp>0&&b.type===t&&Math.hypot(b.x-p.x,b.y-p.y)<=r),lost=w.pumps.find(p=>!has('power',p,5)),bare=w.pumps.find(p=>!has('turret',p,4.6));if(lost)K.build('power',lost.x,lost.y);else if(bare)K.build('turret',bare.x+2,bare.y+2);if(!lost&&(!bare||state.credits>1300))K.buy();const foe=state.units.filter(u=>u.team===1&&u.hp>0&&u.act4).sort((a,b)=>Math.hypot(a.x-57,a.y-48)-Math.hypot(b.x-57,b.y-48))[0];if(foe&&Math.hypot(foe.x-57,foe.y-48)<20)K.go(f,foe.x,foe.y,3);else{const p=w.pumps[w.axes[(d.waves*2+(d.waves>2?1:0))%3].to];K.go(f,d.warn>=d.waves?p.x:58,d.warn>=d.waves?p.y:49,3)}`],
  ['13 no action', 12, 300, -1, ``],
  ['14 lever', 13, 360, 1, `const d=state.mission.echo,f=K.fight();if(!d.phase){${seq([[49, 48], [55, 45], [60, 44, 1.8]])}}else{const c=d.cars.map(entity).filter(u=>u&&u.hp>0&&!u.evacuated);const far=c.find(u=>u.waits)||c[0];if(far){const r=Echo.act4.RUN.path[Math.min(8,far.leg)];const k=Math.hypot(r.x-far.x,r.y-far.y)||1,s=Math.min(5,k);K.go(f,far.x+(r.x-far.x)/k*s,far.y+(r.y-far.y)/k*s,3)}}`, 'lever'],
  ['14 reactor', 13, 360, 1, `const d=state.mission.echo,f=K.fight();if(!d.phase){if((window.leg||0)<2){${seq([[49, 46], [53, 35], [56, 32]])}}else K.take(f,d.plant)}else{const c=d.cars.map(entity).filter(u=>u&&u.hp>0&&!u.evacuated);const far=c.find(u=>u.waits)||c[0];if(far){const r=Echo.act4.RUN.path[Math.min(8,far.leg)];const k=Math.hypot(r.x-far.x,r.y-far.y)||1,s=Math.min(5,k);K.go(f,far.x+(r.x-far.x)/k*s,far.y+(r.y-far.y)/k*s,3)}}`, 'power'],
  ['14 breach', 13, 360, 1, `const d=state.mission.echo,f=K.fight();if(!d.phase){if((window.leg||0)<2){${seq([[49, 46], [53, 35], [55, 33]])}}else{const g=d.gate.find(id=>{const b=entity(id);return b&&b.hp>0});if(g)K.take(f,g)}}else{const c=d.cars.map(entity).filter(u=>u&&u.hp>0&&!u.evacuated);const far=c.find(u=>u.waits)||c[0];if(far){const r=Echo.act4.RUN.path[Math.min(8,far.leg)];const k=Math.hypot(r.x-far.x,r.y-far.y)||1,s=Math.min(5,k);K.go(f,far.x+(r.x-far.x)/k*s,far.y+(r.y-far.y)/k*s,3)}}`, 'breach'],
  ['14 no action', 13, 315, -1, ``],
  // Rules in isolation: the event alone must open the advertised route (last column).
  ['12 rule power', 11, 15, 1, `if(!window.z){window.z=1;for(const id of state.mission.echo.power)damage(entity(id),1e6,null,true)}`, 'power'],
  ['12 rule crest', 11, 30, 1, `if(!window.z){window.z=1;state.units=state.units.filter(u=>u.team===0);for(const u of K.fight().slice(0,5)){u.x=84+Math.random();u.y=76+Math.random();u.maxHp=u.hp=9000;u.order=null}}`, 'crest'],
  ['12 rule gun', 11, 15, 1, `if(!window.z){window.z=1;for(const id of state.mission.echo.guns)damage(entity(id),1e6,null,true)}`, 'guns'],
  ['14 rule power', 13, 15, 0, `if(!window.z){window.z=1;damage(entity(state.mission.echo.plant),1e6,null,true)}`, 'power'],
  ['14 rule breach', 13, 15, 0, `if(!window.z){window.z=1;for(const id of state.mission.echo.gate.slice(0,3))damage(entity(id),1e6,null,true)}`, 'breach'],
  ['14 rule cars', 13, 15, -1, `if(!window.z){window.z=1;for(const id of state.mission.echo.cars.slice(0,2))damage(entity(id),1e6,null,true)}`, 'cars'],
].filter(c => c[0].includes(filter));

const tally = {};
async function play([name, index, limit, want, plan, route, delay]) {
  const g = await open(page, { width: 700, height: 460, quality: 'low', lang: 'uk' });
  try {
    await start(g, `AshCampaign.unlocked=()=>true;document.getElementById('difficulty').value='${level}';startMission(${index});state.paused=true`);
    await g.t(LIB);
    let out;
    for (let t = 0; t < limit; t += 15) {
      out = JSON.parse(await g.t(`(()=>{state.paused=false;for(let i=0;i<450&&!state.over;i++){if(i%15===0&&state.time>=${delay}){${plan}}tick(1/30)}const o=state.over;if(!o)state.paused=true;return JSON.stringify({level:state.difficulty,over:o,won:!!state.mission.completed,t:Math.round(state.time),status:Echo.status(state,echoApi),left:K.fight().length,harm:(d=>d?.station?Math.round(100-100*Math.max(0,entity(d.station)?.hp||0)/2400):d?.cars&&d.gate?d.lostCars:d?.pumps!=null?3-d.pumps:null)(state.mission.echo),why:state.mission.echo.fail||state.mission.echo.why||state.mission.echo.route||'',said:state.mission.echo.history.length,hash:state.units.reduce((h,u)=>(h*31+Math.round(u.x*1e4)+Math.round(u.y*1e4)*7+Math.round(u.hp*10))%4294967291,7)+'/'+state.seed,saved:(()=>{try{Echo.validate(JSON.parse(JSON.stringify(state.mission)),JSON.parse(JSON.stringify(state)));return true}catch(e){return String(e)}})()})})()`));
      if (out.over) break;
    }
    // A checkpoint taken at the end of play must survive validation.
    const ok = (out.over ? out.won ? 1 : -1 : 0) === want && out.saved === true && !g.errors.length && (!route || out.why === route) && out.level === level;
    (tally[name] ??= []).push({ win: !!out.won, t: out.t, left: out.left, harm: out.harm });
    console.log((ok ? 'PASS ' : 'FAIL ') + name.padEnd(14), delay ? '+' + delay + 's' : '', JSON.stringify(out), g.errors.length ? 'ERRORS ' + g.errors.slice(0, 3) : '');
  } catch (e) { console.log('FAIL ' + name, String(e).slice(0, 300), g.errors.slice(0, 2)); }
  await g.close();
}
// The game is paused in the same turn the mission starts, so equal orders give equal battles. A commander who hesitates a little shows how much luck a route needs.
const queue = delays.split(',').flatMap(d => CASES.map(c => [...c.slice(0, 5), c[5], Number(d)]));
await Promise.all(Array.from({ length: +(process.env.JOBS || 5) }, async () => { while (queue.length) await play(queue.shift()); }));

// Several commanders per route: how often it wins, how long it takes, what it costs. Routes of one mission should be close.
if (delays.includes(',')) for (const [name, r] of Object.entries(tally).filter(([n]) => !/rule|no action/.test(n))) {
  const w = r.filter(x => x.win), avg = k => w.length ? (w.reduce((n, x) => n + (x[k] || 0), 0) / w.length).toFixed(1) : '-';
  console.log('ROUTE ' + name.padEnd(14), `wins ${w.length}/${r.length}  time ${avg('t')}  units left ${avg('left')}  harm ${avg('harm')}`);
}
