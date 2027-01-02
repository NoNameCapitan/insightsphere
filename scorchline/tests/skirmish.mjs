// The same plain commander plays every army against the hard enemy: node tests/skirmish.mjs <page> [minutes=12] [games=2] [hard|normal]; FIELD=badlands or floodplain picks another map, PRESET=quick|economy|defence plays a ready battle of the menu (its infantry uses the modes by itself) and measures how long it lasts
// Reports who won, the money traded, what the enemy did and how it changed its mind after losses.
import { open, start } from './harness.mjs';
import { LIB, TACTICS } from './commander.mjs';
const page = process.argv[2], minutes = +(process.argv[3] || 12), games = +(process.argv[4] || 2), level = process.argv[5] || 'hard';
const BOT = `window.Bot={value:0,lostValue:0,wants:['power','refinery','barracks','factory','turret','power','radar','turret','refinery','lab','turret','power','factory'],
 step(){
  const hq=state.buildings.find(b=>b.team===0&&b.type==='hq')||state.buildings.find(b=>b.team===0);if(!hq)return;
  const have=t=>state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type===t).length,need={};let next=null;
  for(const t of this.wants){need[t]=(need[t]||0)+1;if(have(t)<need[t]&&(!B[t].requires||has(B[t].requires))){next=t;break}}
  if(!powerInfo(0).ok&&!state.queue.some(q=>q.type==='power'))next='power';
  const enemy=state.buildings.find(b=>b.team===1&&b.type==='hq')||state.buildings.find(b=>b.team===1),dx=enemy?Math.sign(enemy.x-hq.x):1,dy=enemy?Math.sign(enemy.y-hq.y):-1;
  // Idle money becomes a third plant, a second barracks and guns at home.
  if(!next&&state.credits>3500){if(have('factory')<3)next='factory';else if(have('barracks')<2)next='barracks';else if(have('turret')<5)next='turret'}
  if(next||state.queue[0])K.build(state.queue[0]?.type||next,hq.x+(next==='turret'?dx*6:-dx*(2+state.buildings.length%4)),hq.y+(next==='turret'?dy*6:-dy*(1+state.buildings.length%3)));
  // No room in that corner: look beside every building of ours in turn, as a person would.
  if(state.queue[0]?.ready){const own=state.buildings.filter(b=>b.team===0&&b.hp>0),b=own[Math.round(state.time*1.5)%own.length];K.build(state.queue[0].type,Math.round(b.x),Math.round(b.y))}
  const cars=state.units.filter(u=>u.team===0&&u.type==='harvester'&&u.hp>0).length+state.unitQueue.filter(q=>q.type==='harvester').length;
  if(has('refinery')&&has('factory')&&cars<3&&state.unitQueue.length<4)purchase('harvester',true);
  const f=K.fight(),cycle=['tank','rocket','tank','rifle','artillery','tank','rocket','tank','scout','mech'];
  if(state.unitQueue.length<(state.credits>4000?9:4)&&state.credits>(next?700:250)){const t=cycle[state.built%cycle.length];if(has(U[t].producer)&&(!U[t].tech||has(U[t].tech)))purchase(t,true);else if(has('barracks'))purchase(state.built%2?'rifle':'rocket',true)}
  const worth=f.reduce((n,u)=>n+U[u.type].cost*u.hp/u.maxHp,0),near=state.units.filter(u=>u.team===1&&u.hp>0&&!u.convoy&&Math.hypot(u.x-hq.x,u.y-hq.y)<24).sort((a,b)=>Math.hypot(a.x-hq.x,a.y-hq.y)-Math.hypot(b.x-hq.x,b.y-hq.y))[0];
  const e=state.incident?.live;
  if(!this.care&&this.push&&worth<this.push*.4)this.push=0;
  if(this.care)return this.care(f,hq,worth);
  if(near&&!this.push)K.go(f,near.x,near.y,3);
  else if(this.push||worth>(state.time<420?9000:11000)){this.push||=worth;const b=state.buildings.filter(b=>b.team===1&&b.hp>0&&b.type!=='wall').sort((a,b)=>{const m=K.mid(f);return Math.hypot(a.x-m.x,a.y-m.y)-Math.hypot(b.x-m.x,b.y-m.y)})[0];if(b)K.go(f,b.x,b.y,2)}
  else if(e&&e.kind!=='courier'&&worth>3000)K.go(f.slice(0,Math.ceil(f.length*.6)),e.x,e.y,2);
  else K.go(f,hq.x+dx*6,hq.y+dy*6,6);
 }}`;
// The careful commander (MIND=care): a home guard, relays first, spotters next, then bounds towards the base in open order,
// tubes ahead of tanks against guns, back to the last relay when a third of the group is gone.
const CARE = `Bot.leg=0;Bot.home=new Set();Bot.care=function(f,hq,worth){
 const q=Ops.salvo(state);if(q)for(const u of f)if(!(u.dodge>state.time)&&Math.hypot(u.x-q.x,u.y-q.y)<4.6){const a=Math.atan2(u.y-q.y,u.x-q.x)+(u.id%3-1)*.3,p=nearestFree(q.x+Math.cos(a)*6.4,q.y+Math.sin(a)*6.4);if(p){u.dodge=q.until+.3;u.hold=false;u.target=null;u.waypoints=[];u.order={kind:'move',x:p.x,y:p.y};u.path=[];u.repath=0}}
 for(const id of [...this.home])if(!entity(id)||entity(id).hp<=0)this.home.delete(id);
 for(const u of f)if(this.home.size<(state.time>200?7:4)&&!this.home.has(u.id)&&u.type!=='artillery'&&Math.hypot(u.x-hq.x,u.y-hq.y)<16)this.home.add(u.id);
 const H=f.filter(u=>this.home.has(u.id)),A=f.filter(u=>!this.home.has(u.id)&&!(u.order?.back));
 const near=state.units.filter(u=>u.team===1&&u.hp>0&&!u.convoy&&Math.hypot(u.x-hq.x,u.y-hq.y)<22).sort((a,b)=>Math.hypot(a.x-hq.x,a.y-hq.y)-Math.hypot(b.x-hq.x,b.y-hq.y))[0];
 near?K.go(H,near.x,near.y,3):Ct.form(H,hq.x+7,hq.y-3,{face:[.8,-.6]});
 for(const u of f)if(u.order?.back&&(u.hp>u.maxHp*.8||Math.hypot(u.x-hq.x,u.y-hq.y)<9)){u.order=null;u.path=[]}
 Ct.save(A.filter(u=>u.maxHp>200),hq.x+3,hq.y-4,.3);
 const v=A.reduce((n,u)=>n+U[u.type].cost*u.hp/u.maxHp,0),R=state.nodes.slice().sort((a,b)=>Math.hypot(a.x-hq.x,a.y-hq.y)-Math.hypot(b.x-hq.x,b.y-hq.y));
 if(this.peak&&v<this.peak*.5){this.peak=0;this.back=state.time+45}if(this.back>state.time){Ct.form(A,33,42);return}
 this.peak=Math.max(this.peak||0,v);
 const eye=state.units.filter(u=>u.team===1&&u.eye&&u.hp>0).sort((a,b)=>Math.hypot(a.x-48,a.y-39)-Math.hypot(b.x-48,b.y-39))[0],r=R.slice(0,4).find(n=>n.owner!==0);
 if(v<1200)return Ct.form(A,hq.x+10,hq.y-4);
 if(r&&(R.indexOf(r)<2||v>3600)){Ct.form(A,r.x,r.y,{gap:1.9});return}
 if(eye&&v>4200){const m=K.mid(A);Math.hypot(m.x-eye.x,m.y-eye.y)<9?K.hit(A,eye.id):Ct.form(A,eye.x,eye.y);return}
 if(v<8200&&!this.push){Ct.form(A,50,37,{face:[.9,-.4]});return}
 if(!this.push){this.push=v;this.leg=0}if(v<this.push*.42){this.push=0;this.leg=0;return}
 const m=K.mid(A),b=state.buildings.filter(b=>b.team===1&&b.hp>0&&b.type!=='wall').map(b=>({b,d:Math.hypot(b.x-m.x,b.y-m.y)-(b.type==='turret'||b.type==='coil'?6:0)})).sort((a,c)=>a.d-c.d)[0]?.b;if(!b)return;
 if(b.type==='turret'||b.type==='coil'){const d=Math.hypot(m.x-b.x,m.y-b.y)||1;Ct.siege(A,b.id,b.x+(m.x-b.x)/d*9,b.y+(m.y-b.y)/d*9)}else Ct.raze(A,b.id);
}`;
// Ready battles: in the quick one the army goes for the three relays and stays there, in the defence it never leaves home.
const READY = { quick: `Bot.care=function(f,hq,worth){const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),R=state.nodes.filter(n=>!n.frontier).sort((a,b)=>d(a,hq)-d(b,hq)),foes=state.units.filter(u=>u.team===1&&u.hp>0&&!u.convoy);
 // One fist and a pair of guards on every relay that is ours: the way a person plays it.
 const free=f.slice().sort((a,b)=>a.id-b.id),lost=R.find(n=>n.owner!==0),hot=R.find(n=>n.owner===0&&foes.some(e=>d(e,n)<11)),aim=hot||lost||R[1];
 for(const n of R)if(n!==aim&&n.owner===0){const g=free.splice(0,2);if(g.length)K.go(g,n.x,n.y,1.5)}
 if(worth<1800&&state.time>60)return K.go(free,hq.x+5,hq.y-3,4);K.go(free,aim.x,aim.y,1.8)}`,
 defence: `Bot.wants.push('turret','turret','turret','power','turret','turret');Bot.care=function(f,hq){const near=state.units.filter(u=>u.team===1&&u.hp>0&&!u.convoy&&Math.hypot(u.x-hq.x,u.y-hq.y)<26).sort((a,b)=>Math.hypot(a.x-hq.x,a.y-hq.y)-Math.hypot(b.x-hq.x,b.y-hq.y))[0];near?K.go(f,near.x,near.y,3):K.go(f,hq.x+6,hq.y-2,5)}`, economy: `{const step=Bot.step;Bot.step=function(){const v=state.units.find(u=>u.team===0&&u.type==='mcv'&&u.hp>0);if(v&&!has('hq')){deploySelected(v);return}step.call(this)}}
 // What the card of this battle says: five harvesters, guns at the gate, the army at home until it is a real column.
 Bot.wants.push('turret','turret','power');Bot.care=function(f,hq,worth){const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),foes=state.units.filter(u=>u.team===1&&u.hp>0&&!u.convoy&&d(u,hq)<26).sort((a,b)=>d(a,hq)-d(b,hq))[0],e=state.buildings.find(b=>b.team===1&&b.type==='hq')||hq,dx=Math.sign(e.x-hq.x),dy=Math.sign(e.y-hq.y);
  const cars=state.units.filter(u=>u.team===0&&u.type==='harvester'&&u.hp>0).length+state.unitQueue.filter(q=>q.type==='harvester').length;if(has('factory')&&cars<5&&state.unitQueue.length<3)purchase('harvester',true);
  // Money in the vault wins nothing: guns at the gate, then a third barracks and a fourth plant.
  const n=t=>state.buildings.filter(b=>b.team===0&&b.hp>0&&b.type===t).length;if(state.credits>4500&&!state.queue.length&&this.wants.every(w=>n(w)>=this.wants.filter(v=>v===w).length||B[w].requires&&!has(B[w].requires))){const t=n('turret')<10?'turret':n('barracks')<3?'barracks':n('factory')<5?'factory':null,k=n('turret');if(t)K.build(!powerInfo(0).ok?'power':t,hq.x+(t==='turret'?dx*(4+k%4)+(k%3-1)*2:-dx*3),hq.y+(t==='turret'?dy*(7-k%4)-(k%3-1)*2:-dy*3))}
  if(this.push&&worth<this.push*.4)this.push=0;
  if(foes&&!this.push)return K.go(f,foes.x,foes.y,3);
  if(this.push||worth>15000){this.push||=worth;const m=K.mid(f),b=state.buildings.filter(b=>b.team===1&&b.hp>0&&b.type!=='wall').sort((a,b)=>d(a,m)-d(b,m))[0];if(b)K.go(f,b.x,b.y,2);return}
  K.go(f,hq.x+dx*6,hq.y+dy*6,6)}` };
const jobs = [];
for (let n = 0; n < games; n++) for (const army of (process.env.ARMY || 'dawn,legion,spectre').split(',')) jobs.push([army, n]);
const sum = {};
async function worker() {
  for (let j; (j = jobs.shift());) {
    const [army, n] = j, g = await open(page, { width: 500, height: 320, quality: 'low' });
    await g.t(`document.getElementById('difficulty').value='${level}';document.getElementById('startStyle').value='fortified';document.getElementById('theatreSelect').value='${process.env.FIELD || 'foundry'}';chooseFaction('${army}')`);
    const ready = process.env.PRESET, foe = process.env.FOE || (army === 'legion' ? 'dawn' : 'legion');
    if (ready) {
      await g.t(`startSkirmish(Skirmish.tidy({preset:'${ready}',map:'${process.env.FIELD || 'foundry'}',army:'${army}',rival:'${foe}',level:'${level}',seed:'B${'2345'[n % 4]}TS'}))`);
      await g.page.waitForFunction(() => window.__t("$('mapLoading').hidden&&!!state.skirmish"), null, { timeout: 60000 }); await g.t('state.paused=true');
    } else await start(g, 'newGame(true);state.paused=true');
    if (process.env.PATCH) await g.t(process.env.PATCH);
    await g.t(LIB); await g.t(TACTICS); await g.t(BOT); if (process.env.MIND === 'care') await g.t(CARE); if (ready) await g.t(READY[ready] + `;Drill.auto.add(0);0`);
    await g.t(`${ready ? 'state.foe||Adversary.restore(state);' : `state.runKey='bot-${n * 31 + 7}';state.seed=${1000 + n * 777};state.foe=null;Adversary.restore(state);`}window.diary=[];window.fell=[];window.dmg=damage;`);
    let r;
    for (let k = 0; k < minutes; k++) {
      r = JSON.parse(await g.t(`(()=>{for(let i=0;i<1800&&!state.over;i++){if(i%20===0){state.paused=false;Bot.step();state.paused=true}
        const w=state.wave,k=state.foe.kind,a=state.foe.next?.axis,b0=state.buildings.filter(b=>b.team===1).map(b=>b.id+':'+b.type),inc=state.incident?.live;tick(1/30);
        if(state.wave!==w)diary.push(['w',Math.round(state.time),state.foe.prior,a]);if(state.foe.kind!==k)diary.push(['k',Math.round(state.time),k+'>'+state.foe.kind]);
        if(inc&&!state.incident.live)diary.push(['prize',Math.round(state.time),inc.kind,state.front.log.findLast(e=>e.k.startsWith('prize'))?.k])}
       const val=t=>Math.round([...state.units,...state.buildings].filter(e=>e.team===t&&e.hp>0).reduce((n,e)=>n+((e.kind==='unit'?U:B)[e.type].cost||0),0));
       return JSON.stringify({over:state.over,won:state.over?(state.audioWon??null):null,t:Math.round(state.time),kills:state.kills,lost:state.lost,wave:state.wave,mine:val(0),foe:val(1),cr:Math.round(state.credits),res:Math.round(state.enemyReserve),fell:state.front.log.filter(e=>/Kill$/.test(e.k)&&!e.k.startsWith('heavy')).map(e=>e.k.replace('Kill','')+'@'+Math.round(e.t)).join(' '),log:diary})})()`));
      if (r.over) break;
    }
    (sum[army] ??= []).push(r);
    console.log(`${army.padEnd(8)}#${n}`, r.over ? (r.won ? 'WON ' : 'LOST') : 'open', String(r.t).padStart(4) + 's', `kills ${r.kills} lost ${r.lost}  wave ${r.wave}  value ${r.mine} : ${r.foe}  credits ${r.cr} reserve ${r.res}`, g.errors.length ? 'ERRORS ' + g.errors.slice(0, 2) : '');
    if (process.env.LOG) console.log('   ', r.fell, '\n   ', r.log.map(e => e.join(' ')).join(' | '));
    await g.close();
  }
}
await Promise.all([worker(), worker(), worker()]);
for (const [k, l] of Object.entries(sum)) console.log(k.padEnd(8), 'kills/lost', (l.reduce((n, r) => n + r.kills, 0) / Math.max(1, l.reduce((n, r) => n + r.lost, 0))).toFixed(2), ' value share', (l.reduce((n, r) => n + r.mine / (r.mine + r.foe), 0) / l.length).toFixed(2));
