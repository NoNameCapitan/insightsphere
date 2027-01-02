// Is there room to manoeuvre? node tests/room.mjs <page>
// For every mission and every skirmish map: how many separate approaches lead from the first units of the player
// to the enemy's post (a tank and its neighbour pass side by side; an enemy wall can be broken, so it does not count as closed),
// how long each one is, and which share of the field is open. Two approaches of comparable length are the least a map owes.
import { open } from './harness.mjs';
const g = await open(process.argv[2], { width: 500, height: 320, quality: 'low' }); let bad = 0;
const MEASURE = `(()=>{const n=N,free=new Uint8Array(n*n),wide=new Uint8Array(n*n);let open=0,inner=0;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)free[y*n+x]=state.blocked[at(x,y)]?0:1;for(const b of state.buildings)if(b.team===1&&b.type==='wall')free[Math.round(b.y)*n+Math.round(b.x)]=1;
 for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){wide[y*n+x]=free[y*n+x]&free[y*n+x+1]&free[(y+1)*n+x]&free[(y+1)*n+x+1]}

 const near=(x,y)=>{let b=null,d=1e9;for(let j=2;j<n-2;j++)for(let i=2;i<n-2;i++)if(wide[j*n+i]){const q=Math.hypot(i-x,j-y);if(q<d){d=q;b=[i,j]}}return b};
 const mine=state.units.filter(u=>u.team===0&&u.hp>0),foe=[...state.buildings.filter(b=>b.team===1&&b.type==='hq'),...state.buildings.filter(b=>b.team===1),...state.units.filter(u=>u.team===1)];
 const o=mine.length?mine.reduce((p,u)=>[p[0]+u.x/mine.length,p[1]+u.y/mine.length],[0,0]):[8,35],s=near(...o);
 const t=foe.length?foe.sort((a,b)=>(b.type==='hq')-(a.type==='hq')||Math.hypot(b.x-o[0],b.y-o[1])-Math.hypot(a.x-o[0],a.y-o[1]))[0]:null;if(!t)return null;const e=near(t.x,t.y);
 const go=()=>{const d=new Float32Array(n*n).fill(1e9),from=new Int32Array(n*n).fill(-1),B=[[]];const S=s[1]*n+s[0],E=e[1]*n+e[0];d[S]=0;B[0].push(S);
  for(let c=0;c<B.length;c++)for(const i of B[c]||[]){if(d[i]<c-1)continue;if(i===E)break;const x=i%n,y=i/n|0;for(const [a,b]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const j=(y+b)*n+x+a;if(!wide[j])continue;const q=d[i]+Math.hypot(a,b);if(q<d[j]-1e-4){d[j]=q;from[j]=i;const k=Math.ceil(q);(B[k]??=[]).push(j)}}}
  if(d[E]>1e8)return null;const way=[];for(let i=E;i>=0;i=from[i])way.push(i);return {len:d[E],way}};
 const lens=[];for(let r=0;r<4;r++){const w=go();if(!w)break;lens.push(Math.round(w.len));
  for(const i of w.way){const x=i%n,y=i/n|0;if(Math.hypot(x-s[0],y-s[1])<11||Math.hypot(x-e[0],y-e[1])<11)continue;for(let b=-3;b<4;b++)for(let a=-3;a<4;a++){const X=x+a,Y=y+b;if(X>=0&&Y>=0&&X<n&&Y<n)wide[Y*n+X]=0}}}
 const m=8;for(let y=m;y<n-m;y++)for(let x=m;x<n-m;x++){inner++;open+=free[y*n+x]}
 return {lens,open:Math.round(open/inner*100)}})()`;
const say = (name, r) => { if (!r) return console.log('--  ', name.padEnd(26), 'no enemy on the map yet'); const ways = r.lens.filter(l => l <= r.lens[0] * 1.9), ok = ways.length >= 2 && r.open >= 45; if (!ok) bad++; console.log(ok ? 'ok  ' : 'TIGHT', name.padEnd(26), 'approaches', ways.length, r.lens.join(' / '), 'cells, open ground', r.open + '%'); };
const n = await g.t('AshCampaign.missions.length');
for (let i = 0; i < n; i++) { await g.t(`AshCampaign.unlocked=()=>true;startMission(${i});state.paused=true`).catch(() => 0); await g.page.waitForFunction(i => window.__t(`$('mapLoading').hidden&&state.mission?.index===${i}`), i, { timeout: 60000 }); await g.t('state.paused=true'); say(await g.t(`AshCampaign.missions[${i}].id`), await g.t(MEASURE)); }
for (const map of ['foundry', 'badlands', 'floodplain']) { await g.t(`startSkirmish(Skirmish.tidy({preset:'own',start:'fortified',map:'${map}',seed:'2222'}))`); await g.page.waitForFunction(m => window.__t(`$('mapLoading').hidden&&!!state.skirmish&&state.theatre==='${m}'`), map, { timeout: 60000 }); await g.t('state.paused=true'); say('skirmish ' + map, await g.t(MEASURE)); }
console.log(bad ? 'TIGHT ' + bad : 'PASS', g.errors.slice(0, 2).join(' ')); await g.close(); process.exitCode = bad ? 1 : 0;
