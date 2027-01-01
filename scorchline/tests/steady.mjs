// Equal orders give equal battles, whatever is drawn, heard or set: node tests/steady.mjs <test page> [second page]
// A mission and a skirmish run for some minutes in a small window without frames, in a large one that draws every 10th step,
// and with every setting of comfort switched on. All numbers of the battle must match. With a second page (another build) the two
// builds are compared as well; PATCH is run in the first page, to put back values that were changed on purpose.
// The enemy of a skirmish draws its character from state.runKey, a new one for every battle; here it is fixed.
import { open, start } from './harness.mjs';
const [page, other] = process.argv.slice(2);
const TASKS = [['mission 05', 'AshCampaign.unlocked=()=>true;startMission(4)', 200], ['mission 13', 'AshCampaign.unlocked=()=>true;startMission(12)', 150], ['skirmish', 'newGame(true)', 320]];
const run = async (file, { draw = false, patch = '', set = '', ...view } = {}) => {
  const g = await open(file, { width: 640, height: 400, quality: 'low', ...view }), out = [];
  await g.t(set);
  for (const [, task, seconds] of TASKS) {
    await start(g, `${task};state.runKey='steady';state.paused=true;${patch}`);
    out.push(await g.t(`(()=>{const r=[],sum=()=>{let h=state.seed|0;for(const e of [...state.units,...state.buildings])for(const v of [e.x,e.y,e.hp,e.angle||0])h=(Math.imul(h,31)+Math.round(v*1e5))|0;return h};
      for(let i=1;i<=${seconds}*30;i++){if(i===90||i%1800===0)for(const u of state.units)if(u.team===0&&U[u.type].damage)u.order={kind:'attackmove',x:60,y:60};tick(1/30);if(${draw}&&i%${seconds * 30 / 120}===0){const m=K0();draw();drawMinimap();updateUI(true)}if(i%600===0)r.push(sum())}return r.join(' ')})()`.replace('const m=K0();', "const a=state.units.find(u=>u.team===0);if(a){const p=iso(a.x,a.y);camera.x=p.x;camera.y=p.y}")));
  }
  await g.close(); return { out, errors: g.errors };
};
let bad = 0;
const plain = run(page, { patch: process.env.PATCH || '' });
const same = async (name, job) => {
  const a = await plain, b = await job;
  TASKS.forEach(([task], i) => {
    const x = a.out[i].split(' '), y = b.out[i].split(' '), at = x.findIndex((v, k) => v !== y[k]), ok = at < 0 && x.length === y.length && !b.errors.length;
    if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', task, name, ok ? '' : `parts at ${(at + 1) * 20} s ${b.errors.slice(0, 2)}`);
  });
};
await Promise.all([
  same('is the same with a picture', run(page, { width: 1280, height: 720, quality: 'high', draw: true, patch: process.env.PATCH || '' })),
  same('is the same with every setting on', run(page, { width: 1280, height: 720, quality: 'balanced', draw: true, patch: process.env.PATCH || '', set: 'window.Access&&Access.change({size:130,safe:true,calm:true,mono:true})' })),
  ...(other ? [same('is the same as on the second page', run(other))] : []),
]);
process.exit(bad ? 1 : 0);
