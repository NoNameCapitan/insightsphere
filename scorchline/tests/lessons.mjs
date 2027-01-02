// A newcomer who knows nothing but the card: clicks what shines, clicks the mark on the field, presses the key the card names.
// node tests/lessons.mjs <page> [shots-dir]    Every army must get through the first shift's training with the real mouse and keyboard.
import { mkdirSync } from 'node:fs';
import { open, start } from './harness.mjs';
const [page, shots] = process.argv.slice(2), only = (process.env.ARMY || 'dawn legion spectre').split(' ');
if (shots) mkdirSync(shots, { recursive: true });
let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log((ok ? 'ok    ' : 'FAILED ') + what + (more ? '  ' + more : '')); };
const run = (g, sec) => g.t(`for(let i=0;i<${Math.round(sec * 30)};i++){if(state.over)break;state.paused=false;tick(1/30)}updateUI(true);null`);
const info = g => g.t(`JSON.stringify({step:state.lesson&&document.querySelector('#lessonCard').hidden===false?state.lesson.step:-1,running:!!state.lesson,over:state.over,placing:!!placement,t:state.time,
 card:$('lessonTask').textContent+' | '+$('lessonWhy').textContent,name:$('lessonTitle').textContent,
 marks:state.lesson?Lesson.marks(state,lessonApi).map(m=>{const p=toScreen(m.x,m.y),r=canvas.getBoundingClientRect();return {x:p.x+r.left,y:p.y+r.top,foe:!!m.foe,label:m.label}}):[]})`).then(JSON.parse);
// The camera must already be looking at the mark: a newcomer does not search the map.
const onField = (g, p) => g.t(`(()=>{const e=document.elementFromPoint(${p.x},${p.y});return e?.id||e?.className||'?'})()`);
async function click(g, p, button = 'left') { await g.page.mouse.move(p.x, p.y); await g.page.mouse.click(p.x, p.y, { button }); }
async function shine(g) {
  const el = g.page.locator('.lesson-hot:visible'); if (!await el.count()) return false;
  await el.first().click({ timeout: 4000 }); return true;
}
const KEYS = { uk: {}, en: {}, ru: {} };
async function play(army, lang, scheme) {
  const g = await open(page, { lang, storage: { 'ashfall-input-v1': JSON.stringify({ scheme }) } }); const log = [];
  await start(g, `chooseFaction('${army}');inputSettings.scheme='${scheme}';startWatch()`);
  check(await g.t('!!state.lesson'), army + ' ' + lang + ': a newcomer is met by the training');
  let last = -2, tries = 0, wait = 0, stuck = null;
  for (let n = 0; n < 140; n++) {
    let q = await info(g); if (!q.running || q.over) break;
    if (q.step !== last) {
      last = q.step; tries = 0; log.push(Math.round(q.t) + 's ' + q.name); await g.page.waitForTimeout(900);
      if (shots) await g.page.screenshot({ path: `${shots}/${army}-${q.step}.png` }); q = await info(g);
      const seen = q.marks.filter(m => m.x > 0 && m.x < 1220 && m.y > 50 && m.y < 880).length;
      check(!q.marks.length || seen || q.name.includes('4'), `  step ${q.step}: the mark is on the screen`, q.card);
    }
    const mark = q.marks[0];
    if (++tries > 22) { stuck = q; break }
    if (q.step === 0) { if (q.placing) { const over = await onField(g, mark); check(over === 'world' || tries > 3, '  the marked ground is not covered by a panel', over); await click(g, mark) } else await shine(g) }
    else if (q.step === 1) await click(g, mark, (await g.t('selected.size&&[...selected].map(entity).every(u=>u.type==="harvester")')) && scheme === 'modern' ? 'right' : 'left');
    else if (q.step === 2) await shine(g);
    else if (q.step === 3) await g.page.keyboard.press('f');
    else if (q.step === 4) { if (tries === 1 || tries % 9 === 0) { await g.page.keyboard.press('a'); await click(g, mark) } else await run(g, 1) }
    else if (q.step === 5) { if (tries === 1) await g.page.keyboard.press('j'); else if (tries % 4 === 0) await g.page.locator('#lessonShow').click(), await g.page.keyboard.press('j'); else await run(g, .6) }
    else if (q.step === 6) { if (army === 'legion' && mark && (tries === 1 || tries % 6 === 0)) { await g.page.keyboard.press('a'); await click(g, mark) } tries = Math.min(tries, 20); await run(g, 1.5); if (shots && ++wait === 5) { await g.page.waitForTimeout(500); await g.page.screenshot({ path: `${shots}/${army}-fight.png` }) } }
    await run(g, .5);
  }
  const end = JSON.parse(await g.t(`JSON.stringify({lesson:!!state.lesson,time:state.time,t0:state.mission.watch.t0,known:Lesson.known('shift'),foot:state.units.filter(u=>u.team===0&&Drill.modeOf(u)).length,over:state.over,said:window.__verdict||''})`));
  check(!stuck && !end.lesson && end.known, army + ' ' + lang + ' ' + scheme + ': went through the whole training', stuck ? 'stuck at ' + stuck.name + ' · ' + stuck.card : Math.round(end.time) + ' s');
  console.log('   ', log.join(' > '));
  check(end.t0 > 0 && Math.abs(end.time - end.t0) < 4, '  the clock of the shift starts after the training', end.t0?.toFixed(0) + ' s');
  await run(g, 16); check(await g.t('state.mission.watch.wave===1'), '  and the first wave comes');
  check(!g.errors.length, '  no errors', g.errors.slice(0, 2).join(' / ')); await g.close();
}
const LANG = { dawn: ['uk', 'modern'], legion: ['ru', 'classic'], spectre: ['en', 'modern'] };
// A veteran presses «Skip» in the middle: the shift starts at once, with a base that can hold it, and the card never comes back.
async function skip() {
  const g = await open(page, { lang: 'uk' }); await start(g, `chooseFaction('dawn');startWatch()`); await run(g, 2);
  const left = JSON.parse(await g.t(`JSON.stringify({n:state.buildings.filter(b=>b.team===0).length,cr:state.credits})`));
  await g.page.click('#lessonSkip'); await run(g, 1);
  const q = JSON.parse(await g.t(`JSON.stringify({lesson:!!state.lesson,card:$('lessonCard').hidden,known:Lesson.known('shift'),t0:state.mission.watch.t0,time:state.time,ref:state.buildings.some(b=>b.team===0&&b.type==='refinery'),n:state.buildings.filter(b=>b.team===0).length,placing:!!placement,hot:document.querySelectorAll('.lesson-hot').length})`));
  check(!q.lesson && q.card && q.known && q.ref && !q.placing && !q.hot, 'skip: the training leaves the screen and the base is whole', JSON.stringify([left, q]));
  await run(g, 20); check(await g.t('state.mission.watch.wave===1&&!state.over'), '  the first wave comes as usual');
  await g.t("$('briefing').hidden=false;showHome();prepareMap(()=>{startWatch()})"); await g.page.waitForFunction(() => window.__t("$('mapLoading').hidden&&state.time<5"), null, { timeout: 60000 });
  check(!await g.t('!!state.lesson'), '  the next shift starts without the training'); check(!g.errors.length, '  no errors', g.errors[0]); await g.close();
}
await Promise.all([...only.map(a => play(a, ...LANG[a])), ...process.env.ARMY ? [] : [skip()]]);
console.log(bad ? bad + ' problems' : 'training is complete for ' + only.join(', ')); process.exit(bad ? 1 : 0);
