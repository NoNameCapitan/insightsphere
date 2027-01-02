// The skirmish page and its ready battles: node tests/presets.mjs <page> [shots-dir]
// A person clicks the cards; every preset must put on the table what its card promises, keep it through a save, end by its own
// rule, remember the record, start again at once, and give a friend the same battle by its code.
import { open } from './harness.mjs';
const page = process.argv[2], shots = process.argv[3];
let bad = 0; const ok = (name, yes, info = '') => { if (!yes) bad++; console.log((yes ? 'ok      ' : 'FAILED  ') + name + (info !== '' ? '  ' + info : '')); };
const ready = g => g.page.waitForFunction(() => window.__t("$('mapLoading').hidden&&state.started&&$('briefing').hidden"), null, { timeout: 60000 });
const go = async (g, cards) => { await g.page.click('#openSkirmish'); for (const id of cards) await g.page.click('#' + id); const code = await g.page.inputValue('#battleCodeInput'); await g.page.click('#skirmishBegin'); await ready(g); await g.t('state.paused=true'); return code; };
const look = g => g.t(`JSON.stringify({preset:state.skirmish?.preset,code:state.skirmish?.code,seed:state.seed,mode:state.mode,map:state.theatre,level:state.difficulty,army:faction,rival:Doctrine.rival,credits:Math.round(state.credits),first:Math.round(state.nextWave),hq:has('hq'),mcv:state.units.some(u=>u.team===0&&u.type==='mcv'),guns:state.buildings.filter(b=>b.team===0&&b.type==='turret').length,ore:Math.round(state.resource.reduce((a,b)=>a+b,0)),goal:$('objectiveText').textContent})`).then(JSON.parse);
const home = async g => { await g.t("$('resultModal').hidden=true;$('briefing').hidden=false;showHome()"); };

async function cards() {
  const g = await open(page, { lang: 'uk', quality: 'low' });
  const code = await go(g, ['preset-quick', 'field-badlands', 'mine-spectre', 'foe-dawn', 'level-hard']), a = await look(g);
  ok('quick: what was clicked is what started', a.preset === 'quick' && a.map === 'badlands' && a.army === 'spectre' && a.level === 'hard' && a.mode === 'control' && a.hq && a.code === code, JSON.stringify([a.code, a.credits, a.first]));
  await g.t('for(let i=0;i<30;i++)updateUI(true)'); const line = (await look(g)).goal; ok('quick: the goal is on the screen', /три вузли/.test(line), line);
  // The enemy can win this one too, and the player is told in time.
  await g.t("for(const n of state.nodes)if(!n.frontier)n.owner=1;state.units=state.units.filter(u=>u.team===1||U[u.type].damage<=0);");
  await g.t('state.paused=false;for(let i=0;i<30*40&&!state.over;i++){for(const n of state.nodes)if(!n.frontier)n.owner=1;tick(1/30)}updateUI(true);state.paused=true');
  const mid = await look(g); ok('quick: the enemy countdown shows', /Ворог тримає всі вузли: [34]\d/.test(mid.goal), mid.goal);
  const saved = await g.t("saveGame(true);JSON.stringify(state.skirmish)"); ok('quick: the countdown is in the save', JSON.parse(saved).foe > 35);
  await g.t('state.paused=false;for(let i=0;i<30*60&&!state.over;i++){for(const n of state.nodes)if(!n.frontier)n.owner=1;tick(1/30)}');
  ok('quick: three relays for 90 s lose the battle', await g.t('state.over&&state.audioWon===false'));
  const end = await g.t("$('resultTitle').textContent+' | '+$('resultText').textContent+' | '+$('resultShare').textContent+' | '+$('playAgainButton').textContent"); ok('the end names the battle and its code', end.includes(code) && end.includes('Швидка гра') && end.includes('Ще раз'), end);
  if (shots) await g.page.screenshot({ path: shots + '/presets-lost.png' });
  await g.page.click('#playAgainButton'); await ready(g); await g.t('state.paused=true'); const b = await look(g);
  ok('again: the same battle, a new seed', b.preset === 'quick' && b.map === 'badlands' && b.army === 'spectre' && b.rival === 'dawn' && b.code !== code && b.code.slice(0, 5) === code.slice(0, 5), b.code);
  // Win and the record.
  await g.t('state.time=321;for(const n of state.nodes)if(!n.frontier)n.owner=0;state.controlHold=89.9;state.paused=false;for(let i=0;i<30&&!state.over;i++)tick(1/30)');
  const won = await g.t("state.audioWon+' '+$('resultShare').textContent"); ok('quick: three relays for 90 s win and set a record', /^true/.test(won) && /Новий рекорд: 0?5:21/.test(won), won);
  await home(g); await g.page.click('#openSkirmish'); const best = await g.page.textContent('#preset-quick .best'); ok('the card shows the best time', /5:21/.test(best), best);
  ok('the last choice is remembered', await g.page.getAttribute('#field-badlands', 'aria-checked') === 'true' && await g.page.getAttribute('#level-hard', 'aria-checked') === 'true');
  // Keys: arrows move inside a group, Tab goes to the next group.
  await g.page.focus('#field-badlands'); await g.page.keyboard.press('ArrowRight'); ok('arrows choose the map', await g.page.getAttribute('#field-floodplain', 'aria-checked') === 'true');
  await g.page.fill('#battleCodeInput', 'nonsense'); await g.page.keyboard.press('Enter'); await g.page.evaluate(() => document.activeElement.blur()); ok('a wrong code is refused', /^QWD3-/.test(await g.page.inputValue('#battleCodeInput')), await g.page.inputValue('#battleCodeInput'));
  ok('no errors', !g.errors.length, g.errors.slice(0, 2).join(' | ')); await g.close();
}
async function friend() {
  // Two people, one code: the same ground, the same plans of the enemy, the same first minutes.
  const run = async (lang, army) => {
    const g = await open(page, { lang, quality: 'low' }); await g.page.click('#openSkirmish'); await g.page.click('#mine-' + army); await g.page.fill('#battleCodeInput', 'dwl2 k7mq'); await g.page.keyboard.press('Tab');
    const code = await g.page.inputValue('#battleCodeInput'); await g.page.click('#skirmishBegin'); await ready(g);
    const r = await g.t("state.paused=false;while(state.time<150)tick(1/30);state.paused=true;JSON.stringify([state.seed,state.foe.kind,state.foe.mood,state.wave,state.foe.prior,state.theatre,state.units.filter(u=>u.team===1).map(u=>u.type).sort().join()])");
    const e = g.errors.slice(0, 2); await g.close(); return { code, r, e };
  };
  const [a, b] = await Promise.all([run('uk', 'dawn'), run('en', 'dawn')]);
  ok('a code written by hand is understood', a.code === 'DWL2-K7MQ', a.code); ok('two players get the same battle', a.r === b.r && !a.e.length && !b.e.length, a.r.slice(0, 120) + ' ' + a.e.concat(b.e).join());
}
async function others() {
  const g = await open(page, { lang: 'ru', quality: 'low' });
  const c1 = await go(g, ['preset-economy', 'field-floodplain', 'mine-legion', 'level-normal']), a = await look(g);
  ok('economy: one vehicle, more credits, a late attack', a.preset === 'economy' && a.mcv && !a.hq && a.credits >= 9900 && a.first >= 360 && a.mode === 'assault', JSON.stringify([c1, a.credits, a.first, a.ore]));
  await g.t('updateUI(true)'); ok('economy: the countdown to the first attack', /Первая атака через 6:/.test((await look(g)).goal), (await look(g)).goal);
  const plain = await g.t("$('pauseModal').hidden=true;newGame(true);state.paused=true;Math.round(state.resource.reduce((a,b)=>a+b,0))+' '+!!state.skirmish"); ok('economy: richer crystals than a plain battle', a.ore > +plain.split(' ')[0] * 1.3 && plain.endsWith('false'), a.ore + ' : ' + plain);
  await home(g); const c2 = await go(g, ['preset-defence', 'field-foundry', 'level-easy']), d = await look(g);
  ok('defence: a base with three guns more', d.preset === 'defence' && d.hq && d.guns >= 3 && d.first <= 130, JSON.stringify([c2, d.guns, d.first, d.credits]));
  const sizes = JSON.parse(await g.t(`(()=>{const out=[],due=[];state.paused=false;for(let k=0;k<10;k++){due.push(Skirmish.force({...state,wave:state.wave+1}));const before=new Set(state.units.map(u=>u.id));state.time=state.nextWave;tick(1/30);const n=state.units.filter(u=>u.team===1&&!before.has(u.id)).length;out.push(n);if(k<9)state.units=state.units.filter(u=>u.team===0||before.has(u.id))}state.paused=true;return JSON.stringify({out,due,wave:state.wave,last:state.skirmish.last?.length,next:state.nextWave})})()`));
  // Another squad may appear at the same moment, so a wave is held to its promised size, not to the one before it.
  ok('defence: ten waves, each larger than the one before', sizes.out.length === 10 && sizes.out.every((n, i) => n >= sizes.due[i] - 1 && (!i || sizes.due[i] > sizes.due[i - 1])) && sizes.last > 0 && sizes.next > 1e8, JSON.stringify(sizes));
  await g.t('updateUI(true)'); ok('defence: the last wave is announced', /Последняя волна/.test((await look(g)).goal), (await look(g)).goal);
  const kept = await g.t("(()=>{const s=JSON.parse(JSON.stringify(state.skirmish));Skirmish.restore(state);return JSON.stringify(s)===JSON.stringify(state.skirmish)})()"); ok('defence: the last wave survives a load', kept);
  await g.t('state.paused=false;for(const u of state.units)if(state.skirmish.last.includes(u.id))u.hp=0;for(let i=0;i<10&&!state.over;i++)tick(1/30)'); ok('defence: beating the tenth wave wins', await g.t('state.over&&state.audioWon===true'));
  ok('the invitation tells how to open the game', /index\.html/.test(await g.t("Skirmish.invite(state,true,'')")) && (await g.t("Skirmish.invite(state,true,'')")).includes(d.code));
  await home(g); const c3 = await go(g, ['preset-own']), o = await look(g); ok('your own rules: the plain battle as before', o.preset === 'own' && o.mcv && o.credits === 8000 && o.first >= 180, JSON.stringify([c3, o.credits, o.first]));
  const broken = await g.t("[{v:1,preset:'quick',code:'XXXX-0000'},{v:2},'x',{v:1,preset:'defence',code:'QFL2-AAAA'}].map(q=>{const s={skirmish:q,time:1};Skirmish.restore(s);return !s.skirmish}).every(Boolean)"); ok('a broken record in a save is dropped', broken);
  ok('no errors', !g.errors.length, g.errors.slice(0, 2).join(' | ')); await g.close();
}
const all = { cards, friend, others }, only = process.env.ONLY?.split(",") || Object.keys(all);
await Promise.all(only.map(k => all[k]()));
console.log(bad ? bad + ' FAILED' : 'PASS'); process.exit(bad ? 1 : 0);
