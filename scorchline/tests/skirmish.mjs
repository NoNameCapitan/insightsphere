// The same plain commander plays every army against the hard enemy: node tests/skirmish.mjs <page> [minutes=12] [games=2] [hard|normal]
// Reports who won, the money traded, what the enemy did and how it changed its mind after losses.
import { open, start } from './harness.mjs';
import { LIB } from './commander.mjs';
const page = process.argv[2], minutes = +(process.argv[3] || 12), games = +(process.argv[4] || 2), level = process.argv[5] || 'hard';
const BOT = `window.Bot={value:0,lostValue:0,wants:['power','refinery','barracks','factory','turret','power','radar','turret','refinery','lab','turret','power','factory'],
 step(){
  const hq=state.buildings.find(b=>b.team===0&&b.type==='hq')||state.buildings.find(b=>b.team===0);if(!hq)return;
  const have=t=>state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type===t).length,need={};let next=null;
  for(const t of this.wants){need[t]=(need[t]||0)+1;if(have(t)<need[t]&&(!B[t].requires||has(B[t].requires))){next=t;break}}
  if(!powerInfo(0).ok&&!state.queue.some(q=>q.type==='power'))next='power';
  const enemy=state.buildings.find(b=>b.team===1&&b.type==='hq')||state.buildings.find(b=>b.team===1),dx=enemy?Math.sign(enemy.x-hq.x):1,dy=enemy?Math.sign(enemy.y-hq.y):-1;
  if(next||state.queue[0])K.build(state.queue[0]?.type||next,hq.x+(next==='turret'?dx*6:-dx*(2+state.buildings.length%4)),hq.y+(next==='turret'?dy*6:-dy*(1+state.buildings.length%3)));
  const cars=state.units.filter(u=>u.team===0&&u.type==='harvester'&&u.hp>0).length+state.unitQueue.filter(q=>q.type==='harvester').length;
  if(has('refinery')&&has('factory')&&cars<3&&state.unitQueue.length<4)purchase('harvester',true);
  const f=K.fight(),cycle=['tank','rocket','tank','rifle','artillery','tank','rocket','tank','scout','mech'];
  if(state.unitQueue.length<4&&state.credits>(next?700:250)){const t=cycle[state.built%cycle.length];if(has(U[t].producer)&&(!U[t].tech||has(U[t].tech)))purchase(t,true);else if(has('barracks'))purchase(state.built%2?'rifle':'rocket',true)}
  const worth=f.reduce((n,u)=>n+U[u.type].cost*u.hp/u.maxHp,0),near=state.units.filter(u=>u.team===1&&u.hp>0&&!u.convoy&&Math.hypot(u.x-hq.x,u.y-hq.y)<24).sort((a,b)=>Math.hypot(a.x-hq.x,a.y-hq.y)-Math.hypot(b.x-hq.x,b.y-hq.y))[0];
  const e=state.incident?.live;
  if(this.push&&worth<this.push*.4)this.push=0;
  if(near&&!this.push)K.go(f,near.x,near.y,3);
  else if(this.push||worth>(state.time<420?9000:11000)){this.push||=worth;const b=state.buildings.filter(b=>b.team===1&&b.hp>0&&b.type!=='wall').sort((a,b)=>{const m=K.mid(f);return Math.hypot(a.x-m.x,a.y-m.y)-Math.hypot(b.x-m.x,b.y-m.y)})[0];if(b)K.go(f,b.x,b.y,2)}
  else if(e&&e.kind!=='courier'&&worth>3000)K.go(f.slice(0,Math.ceil(f.length*.6)),e.x,e.y,2);
  else K.go(f,hq.x+dx*6,hq.y+dy*6,6);
 }}`;
const jobs = [];
for (let n = 0; n < games; n++) for (const army of (process.env.ARMY || 'dawn,legion,spectre').split(',')) jobs.push([army, n]);
const sum = {};
async function worker() {
  for (let j; (j = jobs.shift());) {
    const [army, n] = j, g = await open(page, { width: 500, height: 320, quality: 'low' });
    await g.t(`document.getElementById('difficulty').value='${level}';document.getElementById('startStyle').value='fortified';chooseFaction('${army}')`);
    await start(g, 'newGame(true);state.paused=true');
    if (process.env.PATCH) await g.t(process.env.PATCH);
    await g.t(LIB); await g.t(BOT);
    await g.t(`state.runKey='bot-${n * 31 + 7}';state.seed=${1000 + n * 777};state.foe=null;Adversary.restore(state);window.diary=[];window.fell=[];window.dmg=damage;`);
    let r;
    for (let k = 0; k < minutes; k++) {
      r = JSON.parse(await g.t(`(()=>{for(let i=0;i<1800&&!state.over;i++){if(i%20===0){state.paused=false;Bot.step();state.paused=true}
        const w=state.wave,k=state.foe.kind,a=state.foe.next?.axis,b0=state.buildings.filter(b=>b.team===1).map(b=>b.id+':'+b.type),inc=state.incident?.live;tick(1/30);
        if(state.wave!==w)diary.push(['w',Math.round(state.time),state.foe.prior,a]);if(state.foe.kind!==k)diary.push(['k',Math.round(state.time),k+'>'+state.foe.kind]);
        if(inc&&!state.incident.live)diary.push(['prize',Math.round(state.time),inc.kind,state.front.log.findLast(e=>e.k.startsWith('prize'))?.k])}
       const val=t=>Math.round([...state.units,...state.buildings].filter(e=>e.team===t&&e.hp>0).reduce((n,e)=>n+((e.kind==='unit'?U:B)[e.type].cost||0),0));
       return JSON.stringify({over:state.over,won:state.over?(state.audioWon??null):null,t:Math.round(state.time),kills:state.kills,lost:state.lost,mine:val(0),foe:val(1),cr:Math.round(state.credits),res:Math.round(state.enemyReserve),fell:state.front.log.filter(e=>/Kill$/.test(e.k)&&!e.k.startsWith('heavy')).map(e=>e.k.replace('Kill','')+'@'+Math.round(e.t)).join(' '),log:diary})})()`));
      if (r.over) break;
    }
    (sum[army] ??= []).push(r);
    console.log(`${army.padEnd(8)}#${n}`, r.over ? (r.won ? 'WON ' : 'LOST') : 'open', String(r.t).padStart(4) + 's', `kills ${r.kills} lost ${r.lost}  value ${r.mine} : ${r.foe}  credits ${r.cr} reserve ${r.res}`, g.errors.length ? 'ERRORS ' + g.errors.slice(0, 2) : '');
    if (process.env.LOG) console.log('   ', r.fell, '\n   ', r.log.map(e => e.join(' ')).join(' | '));
    await g.close();
  }
}
await Promise.all([worker(), worker(), worker()]);
for (const [k, l] of Object.entries(sum)) console.log(k.padEnd(8), 'kills/lost', (l.reduce((n, r) => n + r.kills, 0) / Math.max(1, l.reduce((n, r) => n + r.lost, 0))).toFixed(2), ' value share', (l.reduce((n, r) => n + r.mine / (r.mine + r.foe), 0) / l.length).toFixed(2));
