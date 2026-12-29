// Does a heap lose to the same money used with thought? One squad waits, another comes; only the arrangement changes.
// node tests/crowd.mjs <page> [seeds=4]
import { open, start } from './harness.mjs';
const page = process.argv[2], seeds = +(process.argv[3] || 4);
const g = await open(page, { width: 500, height: 320, quality: 'low' });
await start(g, `newGame(true,false,80);state.units=[];state.buildings=[];state.classic=false;state.nodes=[];addBuilding('hq',0,4,75);addBuilding('hq',1,75,4);
 state.tiles.fill(0);state.resource.fill(0);state.crystals=[];state.surfaces?.fill(0);state.mission=null;rebuildBlocked();state.paused=true;`);
await g.t(`window.C={
 field(){state.over=false;state.units=[];state.projectiles=[];state.effects=[];state.decals=[];state.ruts=[];state.incident={v:1,seed:5,next:1e9,n:0,live:null};state.nextWave=1e9;state.weather=1e6;delete state.depth;delete state.foe;state.time+=60},
 make(type,team,x,y,order){const u=addUnit(type,team,x,y);u.army='dawn';u.maxHp=u.hp=U[type].hp;if(order)u.order={kind:'attackmove',...order};else u.guard={x,y};return u},
 run(kind,seed){C.field();let r=seed*7919+13;const j=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return(r/4294967296-.5)*.5};
  const list=['tank','tank','tank','tank','rocket','rocket','rifle','rifle','tank','scout','rocket','rifle'],A=[],B=[];
  // The waiting side is a loose double rank facing west. The attackers start eight cells out, already in position.
  list.forEach((t,i)=>{const u=C.make(t,1,44+(i%2)*1.3+j(),40+(i/2-2.75)*1.15+j());u.angle=AshDynamics.heading(-1,0);B.push(u)});
  list.forEach((t,i)=>{let x,y,g={x:44,y:40};
   if(kind==='heap'){x=36-(i/2|0)*1.05;y=40+(i%2-.5)*1.05}
   if(kind==='line'){x=36-(i%2)*1.3;y=40+(i/2-2.75)*1.5;g={x:44,y}}
   if(kind==='pincer'){const q=i%2;x=q?36-(i/4|0)*1.2:44+(i/4|0)*1.2-1.2;y=q?40+((i>>1)%2-.5)*1.4:49+((i>>1)%2)*1.2}
   A.push(C.make(t,0,x+j(),y+j(),g))});
  const worth=l=>l.reduce((m,u)=>m+(u.hp>0?U[u.type].cost*(.35+.65*u.hp/u.maxHp):0),0),a=worth(A),b=worth(B);let t=0;
  while(t<60&&A.some(u=>u.hp>0)&&B.some(u=>u.hp>0)){tick(1/30);t+=1/30}
  return worth(A)/a-worth(B)/b}}`);
for (const k of ['heap', 'line', 'pincer']) {
  const r = await g.t(`Array.from({length:${seeds}},(_,i)=>C.run('${k}',i+1))`);
  console.log(k.padEnd(8), 'attacker margin', (r.reduce((a, b) => a + b, 0) / r.length).toFixed(2), r.map(v => v.toFixed(2)).join(' '));
}
if (g.errors.length) console.log('ERRORS', g.errors.slice(0, 3));
await g.close();
