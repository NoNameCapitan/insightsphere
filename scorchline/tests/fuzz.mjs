// node tests/fuzz.mjs <page> [cases=300] [seed=1]
// Damaged saves: one good checkpoint is broken in a different place each time and loaded through the real loader.
// The game may refuse it (and keep the battle or menu that was there) or load it and keep playing; it may not throw,
// hang, run code from the file or go on with values that are not numbers.
import { open, start } from './harness.mjs';
const [page, cases = 300, seed = 1] = process.argv.slice(2);
const WORK = `window.fuzz=(cases,seed)=>{
 let q=seed*7919;const r=()=>{q=q+0x6D2B79F5|0;let t=Math.imul(q^q>>>15,1|q);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},pick=a=>a[Math.floor(r()*a.length)];
 const good=localStorage.getItem(SAVE_KEY),out={refused:0,played:0,problems:[]};window.__hacked=0;
 // The ground is painted once: the same picture for every case, and most of the time of a load.
 loadGame();const paint=renderTerrain;let painted=0;renderTerrain=()=>{if(painted++%20===0)paint()};
 const VALUES=[null,-1,0,1e9,-1e9,1.5,'','x','<img src=x onerror="window.__hacked=1">',[],{},true,[null],{x:1,y:1},'__proto__',1e308];
 for(let n=0;n<cases;n++){
  const s=JSON.parse(good);let where='';
  if(n%25===0){localStorage.setItem(SAVE_KEY,good.slice(0,Math.floor(good.length*r())));where='cut short'}
  else{
   for(let k=0;k<(n%5===0?3:1);k++){let o=s;const path=[];
    for(let d=0;d<7;d++){const keys=Object.keys(o);if(!keys.length)break;const key=pick(keys);path.push(key);if(o[key]&&typeof o[key]==='object'&&(d===0||r()<.8)&&Object.keys(o[key]).length)o=o[key];else{if(r()<.18)delete o[key];else o[key]=pick(VALUES);break}}
    where+=(where?' + ':'')+path.join('.')+'='+JSON.stringify(path.reduce((a,b)=>a?.[b],s))?.slice(0,40)}
   localStorage.setItem(SAVE_KEY,JSON.stringify(s))}
  localStorage.removeItem(BACKUP_KEY);
  try{
   const t0=performance.now();
   if(!loadGame()){out.refused++;continue}
   out.played++;state.paused=false;for(let i=0;i<150&&!state.over;i++)tick(1/30);state.paused=true;updateUI(true);renderCards();draw();
   const e=[...state.units,...state.buildings].find(e=>![e.x,e.y,e.hp].every(Number.isFinite));if(e)out.problems.push([where,'not a number in '+e.type]);
   if(!Number.isFinite(state.credits))out.problems.push([where,'credits '+state.credits]);
   if(performance.now()-t0> 20000)out.problems.push([where,'took '+Math.round(performance.now()-t0)+' ms']);
  }catch(e){out.problems.push([where,String(e).slice(0,160)+' '+String(e.stack).split('\\n').slice(1,3).map(l=>l.trim().replace(/\\(?file:.*?:(\\d+:\\d+).*/,'$1')).join(' < ')])}
 }
 renderTerrain=paint;if(window.__hacked)out.problems.push(['text from the save','was run as code']);localStorage.setItem(SAVE_KEY,good);return JSON.stringify(out)}`;
const JOBS = [['skirmish', 'newGame(true)', 1500], ['mission 05', 'AshCampaign.unlocked=()=>true;startMission(4)', 900], ['mission 12', 'AshCampaign.unlocked=()=>true;startMission(11)', 900], ['mission 16', 'AshCampaign.unlocked=()=>true;startMission(15)', 900]];
let bad = 0;
await Promise.all(JOBS.map(async ([name, begin, ticks], i) => {
  const g = await open(page, { width: 500, height: 320, quality: 'low' });
  await start(g, begin);
  await g.t(`(()=>{state.paused=false;for(let i=0;i<${ticks}&&!state.over;i++)tick(1/30);saveGame(true);state.paused=true})()`);
  await g.t(WORK);
  const r = JSON.parse(await g.t(`fuzz(${Math.ceil(cases / JOBS.length)},${+seed + i * 100})`));
  await g.page.waitForTimeout(300);
  const late = await g.t('window.__hacked'), kinds = {};
  for (const [w, e] of r.problems) (kinds[e] ??= []).push(w);
  if (late) kinds['text from the save was run as code'] = ['later'];
  bad += Object.keys(kinds).length + g.errors.length;
  console.log(Object.keys(kinds).length || g.errors.length ? 'FAIL' : 'PASS', name, `refused ${r.refused}, played on ${r.played}, problems ${r.problems.length}`);
  for (const [e, w] of Object.entries(kinds)) console.log('    ', e, '\n         x' + w.length, w.slice(0, 3).join(' | '));
  for (const e of new Set(g.errors)) console.log('     page error', e.slice(0, 300));
  await g.close();
}));
process.exitCode = bad ? 1 : 0;
