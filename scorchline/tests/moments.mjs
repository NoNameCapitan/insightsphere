// Situations of missions 01-04: node tests/moments.mjs <page> [part]
// Each one is played from the moment it begins: by a commander who does what the card says and by one who never touches the
// infantry key. The places (repair hub, switchboard, fuel depot) answer once; a save in the middle goes on from there.
import { open, start } from './harness.mjs';
import { LIB, TACTICS } from './commander.mjs';
const [page, only = ''] = process.argv.slice(2);
let bad = 0; const ok = (name, yes, info = '') => { if (!yes) bad++; if (!yes || !process.env.QUIET) console.log((yes ? 'ok      ' : 'FAILED  ') + name + (info !== '' ? '  ' + info : '')); };

// The field as it stands when the situation begins.
const STAGE = {
  hold: [0, `state.nextWave=1e9;state.mission.frontline.phase=1;state.mission.frontline.phaseAt=state.time;state.units=state.units.filter(u=>u.team===0);for(let i=0;i<3;i++)addUnit('rifle',0,14+i,33);addUnit('rocket',0,15,35)`],
  aim: [1, `{const d=state.mission.frontline;d.phase=2;d.phaseAt=state.time;d.chaseAt=state.time+44;const c=addUnit('engineer',0,57,22);c.hold=true;c.maxHp=c.hp=Math.round(c.maxHp*2.4);d.ids.courier=c.id;for(const e of [...state.units,...state.buildings])if(e.team===1&&e.x>45&&e.type!=='lab')e.hp=0;state.units.forEach((u,i)=>{if(u.team===0&&u!==c){u.x=56+i%5;u.y=26+(i>>2)%4}})}`],
  mend: [2, '0'],
  storm: [3, `for(const e of [...state.buildings,...state.units])if(e.team===1&&e.x<45)e.hp=0;state.mission.frontline.phase=1;state.mission.frontline.phaseAt=state.time;state.nextWave=1e9`]
};
const live = "l=>(l||[]).map(entity).filter(u=>u&&u.hp>0)";
const to = `(u,e,r)=>{if(!u.order||Math.hypot((u.order.x??1e3)-e.x,(u.order.y??1e3)-e.y)>r){u.hold=false;u.order={kind:'attackmove',x:e.x,y:e.y};u.path=[];u.repath=0}}`;
// What the commander does four times a second. `key` = he presses J as the card says.
const PLAN = {
  hold: key => `const m=state.moment,go=${to};if(m&&!m.res){const foe=(${live})(m.n.foes),l=state.units.filter(u=>u.team===0&&!u.convoy&&Arms.foot(u.type)&&u.type!=='engineer'&&u.hp>0);l.forEach((u,i)=>{
    if(faction==='legion'&&m.stage===1&&foe.length){if(${key}&&!u.mode)Drill.begin(state,u,drillApi);go(u,foe[0],1.5);return}
    const p={x:m.n.x+1.5+i%2*1.2,y:m.n.y-2.5+(i>>1)*1.3};if(Math.hypot(u.x-p.x,u.y-p.y)>1.1&&!u.mode)go(u,p,.5);else if(${key}&&!u.mode&&m.stage===1&&faction!=='legion')Drill.begin(state,u,drillApi)})}`,
  aim: key => `const m=state.moment,d=state.mission.frontline;if(m){const o=(${live})(m.n.ours);if(${key})for(const u of o)if(!u.mode&&!(u.landing>state.time))Drill.begin(state,u,drillApi);
    const c=entity(d.ids.courier),n=Moments.boon(state,'pulse'),f=K.fight().filter(u=>!o.includes(u));if(${key}&&m.stage>=2&&n.owner!==0)K.step(K.own(u=>u.type==='engineer'&&u!==c)[0]||f.shift(),n.x,n.y+1,1);K.go(f,59,34,3);if(c)Moments.gate(state)?K.step(c,59,33):K.step(c,61,43)}`,
  mend: () => `const n=Moments.boon(state,'mend'),f=K.fight(),e=state.units.find(u=>u.team===1&&u.hp>0&&Math.hypot(u.x-17,u.y-31)<13);e?K.go(f,e.x,e.y,2):K.go(f,17,31,4);if(n&&n.owner!==0)K.step(K.own(u=>u.type==='engineer')[0]||f[0],n.x,n.y+1,1)`,
  storm: key => `const m=state.moment,go=${to};if(m){const o=(${live})(m.n.ours),n=Moments.boon(state,'blaze'),foe=(${live})(m.n.foes);if(m.stage===0)for(const u of o){if(${key}&&!u.mode)Drill.begin(state,u,drillApi);if(foe[0])go(u,foe[0],2)}
    else if(n.owner!==0)K.go(o.length?o:K.fight(),n.x,n.y+1,1);else K.go([...o,...K.fight()],n.x-10,n.y,2)}`
};
const HELP = `K.step=(u,x,y,r=1.2)=>{if(u&&Math.hypot(u.x-x,u.y-y)>r&&(!u.order||Math.hypot((u.order.x??1e3)-x,(u.order.y??1e3)-y)>1)){u.hold=false;u.waypoints=[];u.order={kind:'move',x,y};u.path=[];u.repath=0}}`;
const run = (g, id, key, sec) => g.t(`(()=>{state.paused=false;for(let i=0;i<${sec * 30}&&!state.over;i++){if(i%8===0){${PLAN[id](key)}}tick(1/30)}if(!state.over)state.paused=true;updateUI(true);lessonUI();const m=state.moment,n=m?.n||{},al=${live};
  return JSON.stringify({t:Math.round(state.time),on:m?.id,stage:m?.stage,res:m?.res??null,ours:al(n.ours).length,foes:al(n.foes).length,col:al(n.column).length,truck:n.truck?Math.round(entity(n.truck)?.hp||0):null,done:n.done,boon:state.nodes.find(q=>q.boon)?.boon||null,card:$('lessonCard').hidden?'':$('lessonTitle').textContent,over:state.over,won:!!state.mission.completed})})()`).then(JSON.parse);

async function play(id, army, key, { level = 'normal', save = 0, lang = 'uk' } = {}) {
  const g = await open(page, { quality: 'low', width: 500, height: 320, lang }), [index, setup] = STAGE[id];
  try {
    await start(g, `AshCampaign.unlocked=()=>true;chooseFaction('${army}');$('difficulty').value='${level}';startMission(${index});state.paused=true`);
    await g.t([LIB, TACTICS, HELP, setup].join(';'));
    let r, seen = '', fired = 0, was = '', loaded = null;
    for (let t = 0; t < (id === 'mend' ? 260 : 190); t += 5) {
      r = await run(g, id, key, 5); if (r.card && !seen.includes(r.card)) seen += r.card + ';';
      if (r.boon) { if (r.boon.st === 'spent' && was !== 'spent') fired++; if (was === 'spent' && r.boon.st !== 'spent') fired = 99; was = r.boon.st; }
      if (save && !loaded && r.on && !r.res && t >= save) {
        loaded = JSON.parse(await g.t(`(()=>{saveGame(true);const a=JSON.stringify(state.moment),b=JSON.stringify(state.nodes.find(n=>n.boon)?.boon||null),c=state.lesson?.id+':'+state.lesson?.step;const good=loadGame();state.paused=true;return JSON.stringify({good,same:a===JSON.stringify(state.moment)&&b===JSON.stringify(state.nodes.find(n=>n.boon)?.boon||null),diff:[a,JSON.stringify(state.moment),b,JSON.stringify(state.nodes.find(n=>n.boon)?.boon||null)],card:c,now:state.lesson?.id+':'+state.lesson?.step})})()`));
        loaded.on = r.on; await g.t([LIB, TACTICS, HELP].join(';'));
      }
      if (r.over || r.res && id !== 'aim') break;
    }
    return { ...r, seen, fired, loaded, errors: g.errors.slice(0, 2), name: `${id} ${army} ${key ? 'with J' : 'without J'} ${level}` };
  } finally { await g.close(); }
}
const brief = r => JSON.stringify({ t: r.t, res: r.res, ours: r.ours, foes: r.foes, col: r.col, truck: r.truck, boon: r.boon?.st, hit: r.boon?.hit && Math.round(r.boon.hit), over: r.over, won: r.won });
const clean = r => ok(r.name + ': no errors, a card is shown', !r.errors.length && r.seen.length > 4, r.errors.join(' | ') || r.seen);
const JOBS = {
  async hold1() { const a = await play('hold', 'dawn', true); clean(a); ok(a.name + ' saves the truck', a.res === 'won', brief(a)); },
  async hold2() { const a = await play('hold', 'dawn', false); ok(a.name + ' loses it, the mission goes on', a.res === 'lost' && !a.over, brief(a)); },
  async hold3() { const a = await play('hold', 'spectre', true, { save: 25 }); clean(a); ok(a.name + ' saves the truck', a.res === 'won', brief(a)); ok('hold: a save in the middle goes on', a.loaded?.good && a.loaded.same && a.loaded.card === a.loaded.now, JSON.stringify(a.loaded)); },
  async hold4() { const a = await play('hold', 'spectre', false); ok(a.name + ' loses it', a.res === 'lost' && !a.over, brief(a)); },
  async hold5() { const a = await play('hold', 'legion', true, { level: 'hard' }); clean(a); ok(a.name + ' saves the truck', a.res === 'won', brief(a)); },
  async aim1() { const a = await play('aim', 'dawn', true, { save: 50 }); clean(a); ok(a.name + ': the board stops the column, the archive gets out', a.res === 'won' && a.boon.st === 'spent' && a.boon.hit >= 2 && a.fired === 1 && a.over && a.won, brief(a)); ok('aim: a save in the middle goes on', a.loaded?.good && a.loaded.same && a.loaded.card === a.loaded.now, JSON.stringify(a.loaded)); },
  async aim2() { const a = await play('aim', 'spectre', true, { level: 'hard', lang: 'en' }); clean(a); ok(a.name + ': the archive gets out', a.won, brief(a)); },
  async mend1() { const a = await play('mend', 'dawn', true, { save: 45 }); clean(a); ok(a.name + ': the hub repairs once', a.res === 'won' && a.fired === 1 && a.boon.hit > 500, brief(a)); ok('mend: a charged hub survives a save', a.loaded?.good && a.loaded.same, JSON.stringify(a.loaded)); },
  async storm1() { const a = await play('storm', 'dawn', true, { lang: 'ru' }); clean(a); ok(a.name + ': the trench burns, the depot takes the reserve', a.res === 'won' && a.boon.hit >= 4 && a.fired === 1, brief(a)); },
  async storm2() { const a = await play('storm', 'legion', false); const b = await play('storm', 'legion', true, { save: 12 }); ok('storm: the trench costs more without J', b.ours > a.ours || b.t < a.t, brief(a) + ' / ' + brief(b)); ok('storm: a save in the middle goes on', b.loaded?.good && b.loaded.same, JSON.stringify(b.loaded)); },
  // Saves from before 23.0 have no mark: nothing new begins in them. Broken data is dropped, the battle loads.
  async old() {
    const g = await open(page, { quality: 'low', width: 500, height: 320 });
    await start(g, `AshCampaign.unlocked=()=>true;startMission(0);state.paused=true`);
    await g.t(STAGE.hold[1] + ';delete state.fresh23;saveGame(true);loadGame();state.paused=false;for(let i=0;i<30*25;i++)tick(1/30);state.paused=true');
    ok('an old save starts no situation', await g.t('!state.moment&&!state.over'));
    ok('broken data is dropped', await g.t(`[{v:1,id:'hold',stage:9,at:1,res:null,n:{}},{v:1,id:'aim',stage:0,at:1,res:null,n:{}},{v:2},7,{v:1,id:'hold',stage:1,at:1,res:null,n:{foes:['a']}}].every(m=>{const s={fresh23:true,mission:{id:'beachhead'},time:5,nodes:[{boon:{kind:'q',st:'idle',at:0}},{boon:{kind:'mend',st:'ready',at:99}}],moment:m};Moments.restore(s);return s.moment===undefined&&s.nodes.every(n=>!n.boon)})`));
    await start(g, `startMission(1);state.paused=true`);
    const lab = phase => g.t(`(()=>{const d=state.mission.frontline;d.phase=${phase};if(${phase}===2&&!d.ids.courier)d.ids.courier=addUnit('engineer',0,20,22).id;entity(d.ids.archive).hp=0;state.paused=false;for(let i=0;i<5;i++)tick(1/30);state.paused=true;return !!state.over})()`);
    ok('once the courier has left, the laboratory may fall', !await lab(2)); await start(g, `startMission(1);state.paused=true`); ok('before that it may not', await lab(1));
    ok('no errors', !g.errors.length, g.errors.slice(0, 2).join(' | ')); await g.close();
  },
  async words() { const n = []; for (const lang of ['uk', 'en', 'ru']) { const g = await open(page, { lang, quality: 'low', width: 500, height: 320 }), l = JSON.parse(await g.t('JSON.stringify(Moments.lines())')); n.push(l.length); ok('lines in ' + lang, l.length > 14 && l.every(([w, t]) => w && t && t.length > 14 && t.length < 170), l.length + ', longest ' + Math.max(...l.map(v => v[1].length))); await g.close(); } ok('as many lines in every language', new Set(n).size === 1); }
};
const list = Object.keys(JOBS).filter(k => k.startsWith(only));
await Promise.all(Array.from({ length: +(process.env.JOBS || 4) }, async () => { while (list.length) { const k = list.shift(); try { await JOBS[k](); } catch (e) { ok(k, false, String(e).slice(0, 300)); } } }));
console.log(bad ? bad + ' FAILED' : 'PASS'); process.exit(bad ? 1 : 0);
