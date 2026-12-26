// Enemy behaviour in a skirmish: node tests/foe.mjs <test page> [minutes]
import { open, start } from './harness.mjs';
const page=process.argv[2],minutes=+(process.argv[3]||9);
const run=async(kind,difficulty)=>{
 const g=await open(page);
 await g.t(`document.getElementById('difficulty').value='${difficulty}';document.getElementById('startStyle').value='fortified'`);
 await start(g,'newGame(true);state.paused=true');
 const r=JSON.parse(await g.t(`(()=>{
  Adversary.restore(state);state.foe.kind='${kind}';state.foe.next=null;
  const hq=state.buildings.find(b=>b.team===0&&b.type==='hq'),out=[],T0=performance.now();
  for(const b of state.buildings)if(b.team===0){b.maxHp*=6;b.hp=b.maxHp}
  // A static but armed player: the test watches what the enemy does, not who wins.
  for(let i=0;i<7;i++){const p=nearestFree(hq.x+6+i%3,hq.y-5+i*1.6);addUnit(['tank','rocket','tank','artillery','tank','rocket','rifle'][i],0,p.x,p.y)}
  let last=0,switched=[];
  for(let i=0;i<30*60*${minutes}&&!state.over;i++){
   if(i%900===0)for(const u of state.units)if(u.team===0)u.hp=u.maxHp;
   const next=state.foe.next;const k=state.foe.kind;
   tick(1/30);
   if(state.wave!==last){last=state.wave;const g=state.units.filter(u=>u.team===1&&u.axis&&u.order&&(u.tactic==='raid'||u.tactic==='assault')),c={};for(const u of g)c[u.type]=(c[u.type]||0)+1;out.push([Math.round(state.time),next.type,next.axis,next.goal,g.length,c,Math.round(state.enemyReserve)])}
   if(state.foe.kind!==k)switched.push([Math.round(state.time),k+'>'+state.foe.kind]);
  }
  return JSON.stringify({out,switched,kills:state.kills,lost:state.lost,over:state.over,t:Math.round(state.time),ms:Math.round((performance.now()-T0)/state.time/30*100)/100,said:Object.keys(state.front.said),story:Front.story(state,6)})})()`));
 console.log('\n##',difficulty,kind,'kills',r.kills,'lost',r.lost,'t',r.t,'over',r.over,'ms/tick',r.ms,'errors',g.errors.slice(0,3));
 for(const w of r.out)console.log('  ',JSON.stringify(w));
 if(r.switched.length)console.log('  switched',JSON.stringify(r.switched));
 console.log('  said',r.said.join(' '));console.log('  story',r.story.map(e=>e.t+' '+e.text).join(' | '));
 await g.close();
};
await Promise.all([['economy','normal'],['counter','normal'],['harass','normal'],['counter','hard']].map(a=>run(...a)));
