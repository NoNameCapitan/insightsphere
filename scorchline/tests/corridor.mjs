// The northern corridor: node tests/corridor.mjs <page>
// Every mission has a foothold that can be reached; two fighters there at the victory hold it; the same people stand on the next
// map; an empty one brings an enemy post; the ledger, the people and the three endings follow from that.
import { open, start } from './harness.mjs';
const page = process.argv[2], IDS = 'beachhead blackout iron_line zero_protocol carrier night_train open_mic glass switchyard firstlight last_mile hill73 low_water return_run cold_trail rampart two_lamps'.split(' ');
let bad = 0; const ok = (name, yes, info = '') => { if (!yes) bad++; if (!yes || !process.env.QUIET) console.log((yes ? 'ok      ' : 'FAILED  ') + name + (info !== '' ? '  ' + info : '')); };
const done = n => JSON.stringify({ completed: Object.fromEntries(IDS.slice(0, n).map(k => [k, 300])) });
const ledger = (h, n) => JSON.stringify({ v: 1, m: Object.fromEntries(IDS.slice(0, n).map((k, i) => [k, { h, c: h ? [{ t: 'tank', n: 2, r: 1 }, { t: 'rocket', n: 9, r: 0 }] : [] }])) });
const begin = (g, i) => start(g, `startMission(${i});state.paused=true`);
async function maps(from, to) {
  for (const h of [1, 0]) {
    const g = await open(page, { quality: 'low', width: 700, height: 460, lang: h ? 'uk' : 'en', storage: { 'ashfall-campaign-v1': done(17), 'scorchline-corridor-v1': ledger(h, 17) } });
    for (let i = from; i < to; i++) {
      await begin(g, i);
      const r = JSON.parse(await g.t(`(()=>{const f=state.foothold,near=t=>state.units.filter(u=>u.team===t&&u.hp>0&&u.outpost&&Math.hypot(u.x-f.x,u.y-f.y)<4),u=state.units.find(u=>u.team===0&&!u.outpost&&!U[u.type].flying&&u.hp>0&&sameGround(u,f));
        return JSON.stringify({id:state.mission.id,f:!!f,open:openTile(Math.round(f.x),Math.round(f.y)),reach:!!u,ours:near(0).map(u=>u.type+':'+Crews.tag(u)),foes:near(1).map(u=>u.type),foeNear:Math.min(...state.units.filter(u=>u.team===1&&!u.outpost).map(u=>Math.hypot(u.x-f.x,u.y-f.y)),...state.buildings.filter(b=>b.team===1&&b.damage).map(b=>Math.hypot(b.x-f.x,b.y-f.y))).toFixed(1),line:Corridor.status(state)})})()`));
      const first = i === 0, good = r.f && r.open && r.reach && (first ? !r.ours.length && !r.foes.length : h ? r.ours.length === 2 && !r.foes.length : r.foes.length >= 2 && !r.ours.length);
      ok(`${String(i + 1).padStart(2, '0')} ${r.id.padEnd(14)} ${h ? 'held' : 'lost'}`, good && r.foeNear > 5, JSON.stringify([r.ours, r.foes, 'nearest enemy ' + r.foeNear]));
    }
    ok('no errors', !g.errors.length, g.errors.slice(0, 2).join(' | ')); await g.close();
  }
}
async function story() {
  const g = await open(page, { quality: 'low', lang: 'uk', storage: { 'ashfall-campaign-v1': done(0) } });
  await begin(g, 0);
  const put = `(()=>{const f=state.foothold,l=state.units.filter(u=>u.team===0&&(u.type==='tank'||u.type==='scout')).slice(0,2);l.forEach((u,i)=>{u.x=f.x+i;u.y=f.y;u.order=null;u.path=[];if(u.crew==null)u.crew=10+i;u.rank=1});state.units=state.units.filter(u=>u.team===0||Math.hypot(u.x-f.x,u.y-f.y)>9);return l.map(u=>u.crew).join()})()`;
  const crews = await g.t(put); await g.t('state.paused=false;for(let i=0;i<30*7;i++)tick(1/30);state.paused=true;updateUI(true)');
  ok('two fighters hold it', /тримаєте ✓/.test(await g.t('Corridor.status(state)')) && await g.t('state.foothold.own===1'));
  const save = await g.t("(()=>{const keep=JSON.stringify(state.foothold);saveGame(true);const s=JSON.parse(localStorage.getItem(SAVE_KEY));return !!s&&JSON.stringify(s).includes('\"foothold\"')&&keep.length>20})()"); ok('the foothold is in the save', save);
  await g.t('finish(true)'); const card = await g.t("document.querySelector('.corridor-card')?.innerText||''");
  ok('the card names the crews and counts the people', /180 із 4/.test(card) && /зустрінуть вас/.test(card) && /Волкова/.test(card), card.replace(/\s+/g, ' '));
  await begin(g, 1); ok('the same crews wait on the next map', await g.t("state.units.filter(u=>u.outpost&&u.team===0).map(u=>u.crew).sort((a,b)=>a-b).join()") === crews.split(',').sort((a, b) => a - b).join(), crews);
  ok('no crew name twice', await g.t("(()=>{const n=state.units.filter(u=>u.crew!=null).map(u=>u.crew);return new Set(n).size===n.length})()"));
  await g.t("state.units.forEach(u=>{if(u.outpost)u.hp=0});state.units=state.units.filter(u=>u.hp>0);finish(true)");
  const lost = await g.t("document.querySelector('.corridor-card').innerText"); ok('an empty foothold is lost and Myr says so', /Мир/.test(lost) && /стоятиме ворог/.test(lost), lost.replace(/\s+/g, ' '));
  await begin(g, 2); ok('an enemy post waits on the next map', await g.t("state.units.filter(u=>u.outpost&&u.team===1).length>=2"));
  await begin(g, 1); await g.t(put); await g.t("finish(true)"); ok('a replay wins it back', await g.t("Corridor.read().blackout.h===1"));
  await begin(g, 1); await g.t("state.units=state.units.filter(u=>!u.outpost);finish(true)"); ok('the best result stays', await g.t("Corridor.read().blackout.h===1&&/минулий успіх/.test(document.querySelector('.corridor-card').innerText)"));
  ok('a defeat changes nothing', await g.t("(()=>{const a=JSON.stringify(Corridor.read());return a})()").then(async a => { await begin(g, 1); await g.t('finish(false)'); return a === await g.t('JSON.stringify(Corridor.read())') && !await g.t("!!document.querySelector('.corridor-card')"); }));
  // Endings.
  for (const [n, k] of [[17, 'open'], [9, 'narrow'], [3, 'shut']]) { const e = await g.t(`(()=>{localStorage.setItem('scorchline-corridor-v1',${JSON.stringify(ledger(1, n))});return Corridor.ending(Corridor.tally())})()`); ok('ending with ' + n + ' footholds: ' + k, e === k); }
  await g.t(`localStorage.setItem('ashfall-campaign-v1',${JSON.stringify(done(17))});localStorage.setItem('scorchline-corridor-v1',${JSON.stringify(ledger(1, 17))})`); ok('all seventeen bring out everybody', await g.t('Corridor.people()===Corridor.TOTAL'));
  const broken = await g.t("['{','[]','{\"v\":1,\"m\":{\"blackout\":{\"h\":5}}}','{\"v\":1,\"m\":{\"blackout\":{\"h\":1,\"c\":[{\"t\":7},{\"t\":\"tank\",\"n\":999,\"r\":9}]}}}'].map(t=>{localStorage.setItem('scorchline-corridor-v1',t);return JSON.stringify(Corridor.read())}).join(' ')"); ok('a broken ledger is read safely', broken === '{} {} {} {"blackout":{"h":1,"c":[{"t":"tank","n":null,"r":0}]}}', broken);
  ok('a save without a foothold loads', await g.t("(()=>{const s={mission:{id:'blackout',index:1},mapSize:128,units:[],buildings:[]};Corridor.restore(s);const a=s.foothold===undefined;s.foothold={v:1,x:'q'};Corridor.restore(s);return a&&s.foothold===undefined&&Corridor.status(s)===''})()"));
  for (const lang of ['uk', 'en', 'ru']) { const h = await open(page, { lang, quality: 'low', width: 500, height: 400 }); const l = JSON.parse(await h.t('JSON.stringify(Corridor.lines())')); ok('lines in ' + lang, l.length === 40 && l.every(([w, t]) => t && t.length > 15 && t.length < 190), l.length + ', longest ' + Math.max(...l.map(v => v[1].length))); await h.close(); }
  ok('no errors', !g.errors.length, g.errors.slice(0, 2).join(' | ')); await g.close();
}
await Promise.all([story(), maps(0, 9), maps(9, 17)]);
console.log(bad ? bad + ' FAILED' : 'PASS'); process.exit(bad ? 1 : 0);
