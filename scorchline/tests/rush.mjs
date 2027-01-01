// node tests/rush.mjs <page> [name filter, 'a|b'] [easy|normal|hard] [delays 0,1,2]
// The commander every mission has to punish: the whole army in one crowd, straight at the marked objective,
// everything the treasury can buy sent after it. Reports how often the rush wins and what it costs.
import { open, start } from './harness.mjs';
import { LIB } from './commander.mjs';
const [page, filter = '', level = 'normal', delays = '0,2,5'] = process.argv.slice(2);

export const RUSH = `(()=>{
 const f=K.fight(),d=state.mission.echo;if(!f.length&&!state.buildings.some(b=>b.team===0&&b.hp>0))return;
 if(state.buildings.some(b=>b.team===0&&b.type==='factory'&&b.hp>0))K.buy();
 const marks=Echo.marks(state,echoApi).filter(m=>{const e=m.id!=null&&entity(m.id);return !(e&&e.team===0&&e.kind==='building')});
 const focus=marks.filter(m=>m.focus);const list=focus.length?focus:marks;if(!list.length)return;
 const at=K.mid(f),key=m=>Math.round(m.x)+':'+Math.round(m.y);
 let goal=list.find(m=>window.rk===key(m));
 if(!goal){goal=list.slice().sort((a,b)=>Math.hypot(a.x-at.x,a.y-at.y)-Math.hypot(b.x-at.x,b.y-at.y))[0];window.rk=key(goal)}
 const e=goal.id!=null?entity(goal.id):null;
 // Trucks and engineers do what a hurried player tells them: go now.
 for(const u of state.units)if(u.team===0&&u.convoy&&u.hp>0&&state.mission.id==='night_train'&&!u.order){const l=Echo.marks(state,echoApi).at(-1);u.hold=false;u.order={kind:'move',x:l.x,y:l.y};u.path=[];u.repath=0}
 const node=e&&(e.kind==='node'||e.type==='power'&&K.own(u=>u.type==='engineer').length&&e.echoTower);
 const eng=K.own(u=>u.type==='engineer');
 if(e&&e.team!==0&&(e.kind==='node'||e.echoTower)&&eng.length&&K.near(f,e.x,e.y,5)>=2&&!K.foe(e.x,e.y,4)){for(const u of eng.slice(0,2))if(u.order?.target!==e.id){u.hold=false;u.order=e.kind==='node'?{kind:'move',x:e.x,y:e.y}:{kind:'captureBuilding',target:e.id};u.path=[];u.repath=0}}
 if(e&&e.kind==='building'&&e.team===1&&!e.echoTower){if(Math.hypot(at.x-e.x,at.y-e.y)<8)K.hit(f,e.id);else K.go(f,e.x,e.y,3)}
 else K.go(f,goal.x,goal.y,2);
})()`;
const NAMES = ['05 dead frequency', '06 unlisted service', '07 a voice', '08 glass memory', '09 switch 12', '10 first light', '11 last mile', '12 hill 73', '13 low water', '14 return run', '15 cold trail', '16 three ramparts', '17 two lamps'];
if (process.argv[1].endsWith('rush.mjs')) {
  const cases = NAMES.map((n, i) => [n, i + 4]).filter(([n]) => filter.split('|').some(f => n.includes(f))), tally = {};
  if (!cases.length) { console.log('no mission matches: ' + filter); process.exit(1); }
  const queue = delays.split(',').flatMap(d => cases.map(c => [...c, Number(d)]));
  const play = async ([name, index, delay]) => {
    const g = await open(page, { width: 700, height: 460, quality: 'low', lang: 'uk' });
    try {
      if (await g.t('AshCampaign.missions.length') <= index) return await g.close();
      await start(g, `AshCampaign.unlocked=()=>true;document.getElementById('difficulty').value='${level}';startMission(${index});state.paused=true`);
      await g.t(LIB); let out; const begin = JSON.parse(await g.t('JSON.stringify(K.fight().length)'));
      for (let t = 0; t < 900; t += 15) {
        out = JSON.parse(await g.t(`(()=>{state.paused=false;for(let i=0;i<450&&!state.over;i++){if(i%15===0&&state.time>=${delay}){${RUSH}}tick(1/30)}const o=state.over;if(!o)state.paused=true;return JSON.stringify({over:o,won:!!state.mission.completed,t:Math.round(state.time),status:Echo.status(state,echoApi),left:K.fight().length,why:state.mission.echo.fail||state.mission.echo.why||''})})()`));
        if (out.over) break;
      }
      (tally[name] ??= []).push({ win: out.won, t: out.t, left: out.left, begin });
      console.log((out.won ? 'WON  ' : out.over ? 'LOST ' : 'STUCK'), name, '+' + delay + 's', JSON.stringify(out), g.errors.slice(0, 2).join(' | '));
    } catch (e) { console.log('ERROR ' + name, String(e).slice(0, 300)); }
    await g.close();
  };
  await Promise.all(Array.from({ length: +(process.env.JOBS || 4) }, async () => { while (queue.length) await play(queue.shift()); }));
  for (const [n, r] of Object.entries(tally)) { const w = r.filter(x => x.win), a = (l, k) => l.length ? Math.round(l.reduce((s, x) => s + x[k], 0) / l.length) : '-'; console.log('RUSH ' + n.padEnd(20), `wins ${w.length}/${r.length}  time ${a(w, 't')}  left ${a(r, 'left')} of ${r[0].begin}`); }
}
