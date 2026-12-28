// Battlefield rules in isolation: node tests/rules.mjs <test page>
// Crushing, elite crews, the enemy orbital weapon, landing units.
import { open, start } from './harness.mjs';
const page = process.argv[2];
const LIB = `window.K={run(s){state.paused=false;for(let i=0;i<Math.round(s*30);i++)tick(1/30);state.paused=true},
 // Middle of the nearest open strip, eleven cells long and five wide.
 spot(){const h=state.buildings.find(b=>b.team===0&&b.type==='hq');let best=null;for(let y=5;y<N-5;y++)for(let x=8;x<N-8;x++){const d=Math.hypot(x-h.x,y-h.y);if(best&&d>=best.d)continue;let ok=true;for(let j=-2;j<=2&&ok;j++)for(let i=-5;i<=5&&ok;i++)ok=openTile(x+i,y+j);if(ok)best={x,y,d}}return best},
 clear(){state.units=state.units.filter(u=>u.team===0&&false);state.nextWave=1e9;state.weather=1e9},
 go(u,x,y){u.order={kind:'move',x,y};u.path=[];u.pathGoal=null;u.repath=0}}`;
const cases = {
  crush: `const p=K.spot();K.clear();const t=addUnit('tank',0,p.x-4,p.y),f=addUnit('rifle',1,p.x,p.y),side=addUnit('engineer',1,p.x,p.y+1.6);f.hold=side.hold=true;t.damage=0;t.range=0;f.damage=0;K.go(t,p.x+4,p.y);K.run(9);return {front:f.hp<=0,side:side.hp>0}`,
  light: `const p=K.spot();K.clear();const t=addUnit('scout',0,p.x-4,p.y),f=addUnit('engineer',1,p.x,p.y);f.hold=true;t.damage=0;t.range=0;K.go(t,p.x+4,p.y);K.run(6);return {alive:f.hp>0}`,
  friend: `const p=K.spot();K.clear();const t=addUnit('tank',0,p.x-4,p.y),f=addUnit('rifle',0,p.x,p.y);f.hold=true;K.go(t,p.x+4,p.y);K.run(9);return {alive:f.hp===f.maxHp}`,
  elite: `const p=K.spot();K.clear();const a=addUnit('tank',0,p.x,p.y),b=addUnit('tank',0,p.x+3,p.y);a.rank=2;a.hp=a.maxHp*.5;b.hp=b.maxHp*.5;K.run(10);return {elite:a.hp>a.maxHp*.62,fresh:b.hp<=b.maxHp*.51}`,
  landing: `const p=K.spot();K.clear();const a=addUnit('tank',0,p.x,p.y);Stage.deliver(state,[a]);damage(a,1e6,null,true);const safe=a.hp===a.maxHp;const seen=visible(a);K.run(3);damage(a,1e6,null,true);return {safe,hidden:!seen,later:a.hp<=0}`,
  strike: `K.clear();state.time=600;const h=state.buildings.find(b=>b.team===0&&b.type==='hq');addBuilding('refinery',0,h.x+4,h.y);for(let i=0;i<8;i++){const p=nearestFree(h.x+5+i%3,h.y+3+i%4);addUnit('tank',0,p.x,p.y)}
   if(!state.buildings.some(b=>b.team===1&&b.type==='radar'))addBuilding('radar',1,N-20,20);K.run(2);const o=state.foe.orbit,at=o.at;const armed=at>state.time;o.at=state.time;K.run(1.2);const shot=o.shot&&{...o.shot};const hp=()=>state.units.concat(state.buildings).filter(e=>e.team===0).reduce((n,e)=>n+Math.max(0,e.hp),0),h0=hp();K.run(9);const h1=hp();
   for(const b of state.buildings)if(b.team===1&&b.type==='radar')damage(b,1e6,null,true);K.run(2);return {armed,shot:!!shot,hurt:h1<h0-300,stopped:state.foe.orbit.at===0}`,
  noStrikeEasy: `state.difficulty='easy';state.time=600;K.run(3);return {off:!(state.foe?.orbit?.at>0)}`,
  save: `Adversary.restore(state);const p=K.spot();const a=addUnit('tank',0,p.x,p.y);Stage.deliver(state,[a]);state.foe.orbit={at:state.time+50,shot:{x:20,y:20,until:state.time+5}};const s=JSON.parse(JSON.stringify(state,(k,v)=>ArrayBuffer.isView(v)?Array.from(v):v));Adversary.restore(s);const ok=s.foe.orbit.shot?.x===20;s.foe.orbit.shot={x:'z'};Adversary.restore(s);return {ok,bad:s.foe.orbit.shot===null}`,
};
let bad = 0;
await Promise.all([0, 1, 2, 3].map(async k => {
  for (const [name, code] of Object.entries(cases).filter((_, i) => i % 4 === k)) {
    const g = await open(page, { width: 700, height: 460, quality: 'low', lang: 'uk' });
    try {
      await start(g, `document.getElementById('difficulty').value='normal';document.getElementById('startStyle').value='fortified';newGame(true);state.paused=true`);
      await g.t(LIB);
      const r = JSON.parse(await g.t(`JSON.stringify((()=>{${code}})())`)), ok = Object.values(r).every(v => v === true) && !g.errors.length;
      if (!ok) bad++;
      console.log(ok ? 'ok  ' : 'FAIL', name, JSON.stringify(r), g.errors.slice(0, 2).join(' '));
    } catch (e) { bad++; console.log('FAIL', name, e.message.slice(0, 240)); } finally { await g.close(); }
  }
}));
process.exit(bad ? 1 : 0);
