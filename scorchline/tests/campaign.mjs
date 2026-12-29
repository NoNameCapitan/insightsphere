// node tests/campaign.mjs <page> [name filter] [easy|normal|hard]
// Plays missions 01 to 07 and the first operation from the opening order to the result screen with
// plain scripted commanders: build, gather, train, attack. Each case must end in a victory in time.
import { open, start } from './harness.mjs';
import { LIB } from './commander.mjs';
const [page, filter = '', level = 'normal'] = process.argv.slice(2);

const MORE = `Object.assign(K,{
 has:(t,x=-1,n=1)=>state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type===t&&b.x>=x).length>=n,
 // Structures in order: [type, x, y, how many of this type must stand, only those east of x].
 yard(list){for(const [t,x,y,n=1,east=-1] of list)if(!K.has(t,east,n)){const q=state.queue[0];if(q&&q.type!==t&&q.ready)toggleProduction(q.id);K.build(t,x,y);return false}return true},
 train(types,cap=16){const f=K.fight();if(f.length>=cap||state.unitQueue.length>1)return;const t=types[(window.tn=(window.tn||0))%types.length];if(state.credits>U[t].cost+150){purchase(t,true);window.tn++}},
 one(type,n=1){if(K.own(u=>u.type===type).length+state.unitQueue.filter(q=>q.type===type).length<n&&state.credits>U[type].cost)purchase(type,true)},
 grab(id,count=1){const b=entity(id);if(!b||b.team===0)return;const list=K.own(u=>u.type==='engineer'&&(!u.order||u.order.target===id)).sort((a,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(c.x-b.x,c.y-b.y)).slice(0,count);for(const u of list)if(u.order?.target!==id){u.hold=false;u.order={kind:'captureBuilding',target:id};u.path=[];u.repath=0}},
 step(u,x,y,r=1.2){if(u&&Math.hypot(u.x-x,u.y-y)>r&&(!u.order||Math.hypot((u.order.x??1e3)-x,(u.order.y??1e3)-y)>1)){u.hold=false;u.waypoints=[];u.order={kind:'move',x,y};u.path=[];u.repath=0}},
 open:()=>{const m=K.own(u=>u.type==='mcv')[0];if(m&&!K.has('hq'))deploySelected(m)},
 // Stay home and answer attacks until the group is large enough, then go; fall back only when nearly wiped out.
 ready(n){const f=K.fight();if(f.length>=n)window.out=true;if(f.length<n*.35)window.out=false;return !!window.out},
 guard(x,y,r=13){const f=K.fight(),e=state.units.filter(u=>u.team===1&&u.hp>0&&Math.hypot(u.x-x,u.y-y)<r).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];e?K.go(f,e.x,e.y,2):K.go(f,x,y,4)},
 mend(){for(const b of state.buildings)if(b.team===0&&b.hp>0&&b.hp<b.maxHp*.7)b.repairing=true}
})`;
const CASES = [
  ['01 beachhead', 'startMission(0)', 900, `const d=state.mission.frontline,m=state.mission;K.open();K.mend();
    const home=[['power',12,32],['refinery',13,36],['barracks',8,31],['factory',15,31],['power',5,33,2]];
    if(!d.phase){K.yard(home);K.guard(13,33);K.train(['rifle','rocket'],10)}
    else{const f=K.fight(),n=entity(m.director.cache);if(K.yard(home)&&d.phase===2)K.yard([['power',23,30,1,25],['refinery',26,30,1,25],['factory',28,27,1,25]]);K.train(['tank','rocket','tank'],18);
     if(d.phase===1){if(n.owner!==0)K.go(f,n.x,n.y,1.6);else if(K.ready(8))K.take(f,d.ids.blockade);else K.guard(n.x,n.y)}else K.guard(26,29)}`],
  ['02 blackout', 'startMission(1)', 600, `const d=state.mission.frontline,m=state.mission,f=K.fight(),sub=entity(m.director.substation),n=K.own(u=>u.type==='engineer');
    const rest=(x,y)=>{for(const u of n)if(!u.order)K.step(u,x,y,3)};
    if(d.phase===0){if(sub&&sub.hp>0&&sub.team===1)K.take(f,sub.id);else{K.go(f,entity(m.target).x,entity(m.target).y+2,3);if(!K.foe(33,13,7))K.grab(m.target)}rest(f[0]?.x-4||9,f[0]?.y+3||36)}
    else if(d.phase===1){const s=entity(d.ids.sentry),p=entity(d.ids.archivePower);if(p&&p.hp>0&&p.team===1&&!window.far){K.take(f,p.id);rest(f[0]?.x-5||30,f[0]?.y||16)}else{window.far=1;K.go(f,55,22,3);if(!K.foe(55,20,6))K.grab(d.ids.archive);else rest(50,18)}}
    else{const u=entity(d.ids.courier);const near=K.near(f,u.x,u.y,7);if(!window.led)K.go(f,57,31,2.5);if(K.near(f,57,31,4)>2&&!K.foe(58,28,8))window.led=1;if(window.led){K.go(f,60,41,3);if(K.near(f,60,41,5)>2&&!K.foe(60,38,8))K.step(u,61,43)}}`],
  ['02 north road', 'startMission(1)', 600, `const d=state.mission.frontline,m=state.mission,f=K.fight(),sub=entity(m.director.substation),n=K.own(u=>u.type==='engineer');
    const rest=(x,y)=>{for(const u of n)if(!u.order)K.step(u,x,y,3)};
    if(d.phase===0&&!window.up){const w=[[11,24],[12,9],[21,7.5],[29,8]],p=w[window.leg||0];for(const u of f){const q={x:p[0]+(u.id%4-1.5)*1.6,y:p[1]+((u.id>>2)%3-1)*1.6};if(!u.order||Math.hypot(u.order.x-q.x,u.order.y-q.y)>1){u.hold=false;u.waypoints=[];u.order={kind:'attackmove',x:q.x,y:q.y};u.path=[];u.repath=0}}rest(...(w[(window.leg||0)-1]||[8,30]));if(K.near(f,p[0],p[1],5)>=f.length*.7){window.leg=(window.leg||0)+1;if(window.leg>=w.length)window.up=1}}
    else if(d.phase===0){if(sub&&sub.hp>0&&sub.team===1)K.take(f,sub.id);else{K.go(f,entity(m.target).x,entity(m.target).y+2,3);if(!K.foe(33,13,7))K.grab(m.target)}rest(f[0]?.x-4||9,f[0]?.y+3||36)}
    else if(d.phase===1){const s=entity(d.ids.sentry),p=entity(d.ids.archivePower);if(p&&p.hp>0&&p.team===1&&!window.far){K.take(f,p.id);rest(f[0]?.x-5||30,f[0]?.y||16)}else{window.far=1;K.go(f,55,22,3);if(!K.foe(55,20,6))K.grab(d.ids.archive);else rest(50,18)}}
    else{const u=entity(d.ids.courier);const near=K.near(f,u.x,u.y,7);if(!window.led)K.go(f,57,31,2.5);if(K.near(f,57,31,4)>2&&!K.foe(58,28,8))window.led=1;if(window.led){K.go(f,60,41,3);if(K.near(f,60,41,5)>2&&!K.foe(60,38,8))K.step(u,61,43)}}`],
  ['03 iron line', 'startMission(2)', 560, `const d=state.mission.frontline,m=state.mission,f=K.fight(),b=entity(d.ids.battery),c=d.convoys.map(entity).filter(u=>u&&u.hp>0&&!u.evacuated);K.mend();K.yard([['turret',20,30,3],['power',6,30,3]]);K.train(['tank','rocket','tank','rifle'],20);
    if(!b||b.hp<=0||b.team===0)window.clear=1;
    if(!window.clear&&K.ready(13))K.take(f,b.id);else if(c[0]&&window.clear){K.go(f,c[0].x>30?Math.min(47,c[0].x+3):Math.max(18,c[0].x+3),c[0].x>30?43:39,3)}else K.guard(18,31);
    if(window.clear)for(const u of c)if(!K.foe(u.x+3,u.y,7))K.step(u,47,44,1);else{u.order=null;u.path=[]}`],
  ['04 zero protocol', 'startMission(3)', 1200, `const d=state.mission.frontline,m=state.mission,f=K.fight();K.open();K.mend();
    const built=K.yard([['power',12,32],['refinery',13,36],['barracks',8,31],['factory',15,31],['power',5,33,2],['turret',18,31],['refinery',16,39,2],['radar',4,37],['power',4,30,3],['turret',18,35,2],['factory',11,28,2]]);
    K.one('harvester',3);K.train(['tank','rocket','tank','tank','artillery'].filter(t=>t!=='artillery'||K.has('radar')),26);
    if(!K.ready(d.phase?12:18))K.guard(15,32);
    else if(!d.phase){const g=m.director.generators.map(entity).filter(e=>e&&e.hp>0&&e.team===1),down=m.director.generators.length-g.length;K.take(f,down<2&&g[0]?g[0].id:m.director.command)}
    else{const t=['coolant','rearFactory','archive'].map(k=>d.ids[k]).find(id=>{const e=entity(id);return e&&e.hp>0&&e.team===1});if(t)K.take(f,t)}`],
  ['05 masts', 'startMission(4)', 700, `const d=state.mission.echo,f=K.fight(),M=d.marks.map(entity),n=K.own(u=>u.type==='engineer');K.mend();K.train(['tank','rocket','tank','rifle'],26);K.one('engineer',2);
    const t=M.find(e=>e.team!==0);if(t){K.go(f,t.x,t.y,2);if(!K.foe(t.x,t.y,7))for(const u of n)K.step(u,t.x+1,t.y+1)}
    else f.forEach((u,i)=>K.go([u],M[i%2].x,M[i%2].y,2.5))`],
  ['06 night train', 'startMission(5)', 560, `const d=state.mission.echo,f=K.fight(),M=d.marks.map(entity),n=K.own(u=>u.type==='engineer'),c=d.cars.map(entity).filter(u=>u&&u.hp>0&&!u.evacuated);
    if(d.picked.length<2){const t=M.find(e=>!d.picked.includes(e.id));K.go(f,t.x,t.y,2);if(!K.foe(t.x,t.y,7))for(const u of n)K.step(u,t.x+1,t.y+1)}
    else{const front=c.sort((a,b)=>b.x-a.x)[0];if(front){const p=!window.a?[48,76]:!window.b?[58,80]:[67,84];K.go(f,p[0],p[1],3);if(K.near(f,p[0],p[1],5)>=Math.min(4,f.length*.5)&&!K.foe(p[0],p[1],8))window.a?window.b=1:window.a=1;for(const u of c)K.step(u,window.b?68:window.a?50:u.x,window.b?84:window.a?77:u.y,1)}}`],
  ['07 tower', 'startMission(6)', 900, `const d=state.mission.echo,f=K.fight(),M=d.marks.map(entity),off=e=>!e||e.hp<=0||e.team===0;K.mend();K.train(['tank','mech','rocket','tank','hover'],24);K.one('engineer',2);
    if(!K.ready(14)&&d.phase<2)K.guard(63,45);else if(!d.phase)K.take(f,off(M[0])?M[1].id:M[0].id);
    else{if(d.phase===1){K.go(f,90,25,3);if(K.near(f,90,25,7)>3&&!K.foe(91,24,8))K.grab(M[2].id,2);else for(const u of K.own(u=>u.type==='engineer'))if(!u.order)K.step(u,82,33,4)}else K.go(f,91,25,3)}`],
  ['00 corridor', 'startOperation()', 1500, `const m=state.mission,d=m.steel,f=K.fight(),live=id=>{const e=entity(id);return e&&e.hp>0&&e.team===1};K.mend();
    K.yard([['factory',13,29],['power',5,34,2],['refinery',15,39,2],['turret',16,30]]);if(d.phase>1&&K.has('refinery',-1,1))K.yard([['power',25,30,1,24],['refinery',28,31,1,24],['factory',29,26,1,24]]);
    K.one('harvester',3);K.train(['tank','rocket','tank','tank'],22);const c=entity(d.checkpoint);
    if(d.phase===0)K.guard(15,31);
    else if(d.phase===1){if(K.ready(8))K.go(f,c.x,c.y,1.8);else K.guard(17,31)}
    else if(d.phase===2)K.guard(28,28);
    else if(!K.ready(14))K.guard(28,28);
    else if(d.phase===3){K.take(f,live(d.plant)?d.plant:d.defenses.find(live))}
    else if(d.phase===4)K.take(f,[m.target,d.factory,d.command].find(live));
    else if(d.phase===5){const a=entity(d.archiveTarget);K.one('engineer',2);if(K.near(f,a.x,a.y,7)<4||K.foe(a.x,a.y,8))K.go(f,a.x-2,a.y,3);else K.grab(d.archiveTarget,2)}
    else if(d.phase===6){const id=d.battery.find(live);if(id)K.take(f,id)}
    else{const cars=d.convoy.map(entity).filter(u=>u&&u.hp>0);K.go(f,cars[0]?.x>45?70:cars[0]?.x+5||30,cars[0]?.x>45?13:cars[0]?.y-1||28,4);for(const u of cars)K.step(u,73,11,1)}`],
].filter(c => c[0].includes(filter));

async function play([name, begin, limit, plan]) {
  const g = await open(page, { width: 700, height: 460, quality: 'low', lang: 'uk' });
  try {
    await start(g, `AshCampaign.unlocked=()=>true;document.getElementById('difficulty').value='${level}';${begin};state.paused=true`);
    await g.t(LIB + ';' + MORE);
    let out, last = '';
    const beats = [];
    for (let t = 0; t < limit; t += 20) {
      out = JSON.parse(await g.t(`(()=>{state.paused=false;for(let i=0;i<600&&!state.over;i++){if(i%15===0&&state.time>=1){${plan}}tick(1/30)}const o=state.over,m=state.mission,k=m.frontline||m.steel||m.echo;if(!o)state.paused=true;return JSON.stringify({over:o,won:!!m.completed,t:Math.round(state.time),phase:k?.phase,army:K.fight().length,lost:state.stats?.lost,credits:Math.round(state.credits),status:campaignObjective().replace(/\\n/g,' | ').slice(0,150)})})()`));
      if (out.phase !== last) { beats.push(out.phase + '@' + out.t); last = out.phase; }
      if (process.env.TRACE) console.log('  ', name, JSON.stringify(out));
      if (out.over) break;
    }
    const ok = out.over && out.won && !g.errors.length;
    console.log((ok ? 'PASS ' : 'FAIL ') + name.padEnd(17), 'phases', beats.join(' '), JSON.stringify(out), g.errors.length ? 'ERRORS ' + g.errors.slice(0, 3) : '');
  } catch (e) { console.log('FAIL ' + name, String(e).slice(0, 400), g.errors.slice(0, 2)); }
  await g.close();
}
await Promise.all(Array.from({ length: +(process.env.JOBS || 4) }, async () => { while (CASES.length) await play(CASES.shift()); }));
