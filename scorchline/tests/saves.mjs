// node tests/saves.mjs <page> [old-page] [old|new: only that half]
// 1) every new mission, a skirmish and an operation: play, save, reload the browser page, load, play on;
// 2) with old-page (an instrumented 14.3 build): checkpoints written by that version must load and keep playing.
import { open, start } from './harness.mjs';
const [page, oldPage, half] = process.argv.slice(2);
const small = { width: 700, height: 460, quality: 'low', lang: 'uk' };
const run = n => `(()=>{state.paused=false;for(let i=0;i<${n}&&!state.over;i++)tick(1/30);state.paused=true})()`;
const shape = `JSON.stringify({v:state.version,t:Math.round(state.time*10),units:state.units.map(u=>[u.id,u.type,u.team,Math.round(u.hp)]),buildings:state.buildings.map(b=>[b.id,b.type,Math.round(b.hp)]),credits:Math.round(state.credits),mission:state.mission?.id||null,echo:state.mission?.echo||null,foe:state.foe?.profile||null,ruts:(state.ruts||[]).length})`;
const JOBS = [['skirmish', 'newGame(true)', 1800]];
for (const i of [1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]) JOBS.push(['mission ' + String(i + 1).padStart(2, '0'), `AshCampaign.unlocked=()=>true;startMission(${i})`, 600, i]);

async function job([name, begin, ticks, index = 0], from) {
  const g = await open(from, small);
  let h;
  try {
    if (await g.t(`(AshCampaign.missions?.length||0)<=${index}`)) { console.log('skip', name, 'not in that version'); await g.close(); return; }
    await start(g, begin);
    await g.t(run(ticks));
    const saved = await g.t('state.paused=false;saveGame(true)');
    const before = await g.t(shape);
    const storage = await g.page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
    h = await open(page, { ...small, storage });
    // Same task as the menu's "continue" button, through the real loader.
    await start(h, `window.loaded=loadGame()`);
    await h.t('state.paused=true');
    const after = await h.t(shape), loaded = await h.t('window.loaded');
    await h.t(run(from === page ? 300 : 900)); // an old mission goes on under its own rules
    const status = await h.t(`state.mission?.echo?Echo.status(state,echoApi):'-'`);
    const b = JSON.parse(before), a = JSON.parse(after);
    const same = ['units', 'buildings', 'credits', 'mission'].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
    const bad = await h.t(`state.units.filter(u=>![u.x,u.y,u.angle,u.hp,u.speed].every(Number.isFinite)).length`);
    const ok = saved && loaded && !same.length && !bad && !h.errors.length && a.v === 3;
    console.log(ok ? 'PASS' : 'FAIL', (from === page ? 'new ' : 'old ') + name, JSON.stringify({ saved, loaded, same, bad, status, size: await h.t('state.mapSize'), from: b.v, to: a.v, units: a.units.length, ruts: [b.ruts, a.ruts], foe: a.foe }), h.errors.slice(0, 2).join(' | '));
  } catch (e) { console.log('FAIL', name, String(e).slice(0, 300), g.errors.slice(0, 2), h?.errors.slice(0, 2)); }
  await g.close(); await h?.close();
}
const queue = half === 'old' ? [] : JOBS.map(j => [j, page]);
if (oldPage && half !== 'new') for (const j of JOBS.filter(j => j[3] === undefined || j[3] > 2 && j[3] < 14)) queue.push([j, oldPage]);
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await job(...queue.shift()); }));
