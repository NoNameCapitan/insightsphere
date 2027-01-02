// The 22.0 rules in the real game: node tests/states.mjs <test page> [filter]
// States of the infantry, machines of one army, burning ground, silence, repairs, smoke, research, opponents, saves, words.
import { open, start } from './harness.mjs';
const g = await open(process.argv[2]);
await g.t(`document.getElementById('startStyle').value='fortified'`);
await start(g, 'newGame(true);state.paused=true');
await g.t(`window.X={
 clear(army='dawn'){chooseFaction(army);newGame(true);document.getElementById('briefing').hidden=true;state.tiles.fill(0);state.resource.fill(0);state.crystals=[];state.units=[];state.buildings=[];state.nodes=[];state.projectiles=[];state.effects=[];state.decals=[];state.clutter=null;state.incident=null;state.guns=null;state.nextWave=1e9;state.enemyRebuildTimer=1e9;state.weather=1e9;state.ruts=[];state.fires=[];state.smokes=[];state.trenches=[];state.beacons=[];state.points=[];Iron.restore(state);rebuildBlocked();Arms.restore(state);addBuilding('hq',0,6,120);addBuilding('hq',1,120,6);state.time=30;Drill.auto.clear()},
 unit(t,team,x,y,army,a=0){const u=addUnit(t,team,x,y);if(army)u.army=army;u.angle=u.aimAngle=a;u.hold=true;u.cooldown=99;return u},
 run(s){for(let i=0;i<Math.round(s*30)&&!state.over;i++)tick(1/30)},
 key(...u){selected=new Set(u.map(v=>v.id));state.paused=false;activateSignature()},
 // Damage one shot from that side does to the unit.
 shot(from,e,n=40){const h=e.hp;damage(e,n,from);const d=h-e.hp;e.hp=h;return d/n}}`);
const CASES = {
  // Dawn: 1.2 s to dig, a machine gun with a longer reach, a parapet in front, 0.8 s to get out; the trench stays.
  dig: [`(()=>{const reach=u=>drillApi.range(u);X.clear();const u=X.unit('rifle',0,40,40),f=X.unit('rifle',1,46,40),b=X.unit('rifle',1,34,40);const r0=reach(u),front0=X.shot(f,u);X.key(u);X.run(1);const early=u.phase;X.run(.3);const t=state.trenches[0],far=reach(u)/r0,front=X.shot(f,u)/front0,back=X.shot(b,u)/front0;u.hold=false;u.order={kind:'move',x:44,y:40};X.run(.6);const still=!!u.mode;X.run(.4);return {early,on:!!t,far,front,back,still,out:!u.mode,left:state.trenches.length,face:Math.abs(t.face)<.3}})()`,
    r => r.early === 'in' && r.on && r.far > 1.2 && r.front < .6 && r.back > .9 && r.still && r.out && r.left === 1 && r.face],
  // What the player sees of it: bags that take a round, fire on its way to the next hull, a hull made whole, a clock over a silent machine.
  signs: [`(()=>{const has=k=>state.effects.filter(e=>e.kind===k).length;X.clear();const u=X.unit('rifle',0,40,40),f=X.unit('rifle',1,46,40);X.key(u);X.run(1.5);for(let y=38;y<43;y++)for(let x=38;x<48;x++)state.visible[at(x,y)]=1;for(let i=0;i<9;i++)damage(u,2,f);const bags=has('bags');
    X.clear('legion');const a=X.unit('tank',1,40,40,'legion'),b=X.unit('tank',1,41,40,'legion');Blaze.light(state,a,3,12,0);let leap=0,ring=0;for(let i=0;i<300&&!leap;i++){tick(1/30);leap=has('leap')}
    X.clear();const t=X.unit('tank',0,40,40);t.hp=t.maxHp*.5;for(let i=0;i<400&&!ring;i++){Blaze.mend(state,t,2,null);ring=has('whole')}t.hp=t.maxHp-1;state.effects=[];Blaze.mend(state,t,2,null);const scratch=has('whole');Blaze.jolt(state,t,4);return {bags,leap,ring,scratch,clock:t.joltFor>0}})()`,
    r => r.bags === 1 && r.leap === 1 && r.ring === 1 && !r.scratch && r.clock],
  // An empty trench still helps whoever lies in it, and a new squad takes it over at once.
  reuse: [`(()=>{X.clear();const u=X.unit('rifle',0,40,40),f=X.unit('rifle',1,46,40);X.key(u);X.run(1.4);u.x=60;u.y=60;u.mode=null;u.phase=null;u.trench=null;state.trenches[0].by=null;state.trenches[0].end=state.time+50;const v=X.unit('rifle',0,40.2,40);const half=X.shot(f,v);X.key(v);X.run(.5);return {half,on:v.phase,n:state.trenches.length}})()`, r => r.half < .85 && r.half > .4 && r.on === 'on' && r.n === 1],
  // Heavy fire and burning ground take the trench apart; the squad is pinned, not killed.
  cavein: [`(()=>{const go=f=>{X.clear();const u=X.unit('warden',0,40,40);X.unit('rifle',1,46,40);X.key(u);X.run(1.4);u.hp=u.maxHp=9999;f(u);X.run(9);return {gone:!u.mode,ruin:state.trenches[0]?.ruin===true}};
    return {shells:go(u=>{const t=X.unit('tank',1,47,41);for(let i=0;i<9;i++)damage(u,60,t,false,{splash:true})}),fire:go(u=>{for(let i=0;i<3;i++)Blaze.kindle(state,u.x+.1*i,u.y,{r:1,life:20,power:14,team:1,army:'legion'})})}})()`,
    r => r.shells.gone && r.shells.ruin && r.fire.gone && r.fire.ruin],
  // Line guards leave behind smoke, and gunners lose whoever is behind it.
  smoke: [`(()=>{X.clear();const u=X.unit('warden',0,40,40),f=X.unit('rifle',1,46,40);X.key(u);X.run(1.4);u.heatAt=state.time;X.key(u);X.run(1);const n=state.smokes.length,q=state.smokes[0],x=q.x,hid=Blaze.veiled(state,f,u);X.run(3);return {n,hid,drift:Math.hypot(q.x-x)}})()`, r => r.n === 1 && r.hid && r.drift > .2],
  // Legion: 0.4 s, a rush of 3-4 s, a burning trail, and bursts that are worth little from afar.
  // The breath of the rush is for the last stretch: none on the march, all of it in front of the trench, up to where a bottle reaches.
  charge: [`(()=>{X.clear('legion');const u=X.unit('rifle',0,30,40),v=X.unit('rifle',0,30,41),e=X.unit('rifle',1,46,40);e.maxHp=e.hp=4000;e.hold=true;for(const q of [u,v]){q.hold=false;q.hp=q.maxHp=900}X.key(u);X.key(v);X.run(.4);for(const q of [u,v])q.order={kind:'attackmove',x:46,y:40};X.run(1);const march=u.haste;let best=9,burnt=0;const h=e.hp;for(let i=0;i<24;i++){X.run(.5);best=Math.min(best,Math.hypot(u.x-e.x,u.y-e.y));burnt=Math.max(burnt,e.burn||0,(state.fires||[]).filter(f=>f.team===0&&Math.hypot(f.x-e.x,f.y-e.y)<2).length)}return {march,best,burnt}})()`,
    r => r.march === 1 && r.best < 3.5 && r.burnt > 0],
  storm: [`(()=>{X.clear('legion');const u=X.unit('torch',0,40,40);u.hold=false;X.key(u);X.run(.5);const idle=u.haste;u.order={kind:'move',x:60,y:40};X.run(1);const fast=u.haste;X.run(2.6);const fires=state.fires.length;X.run(.9);const after=u.haste;const near=Drill.shot(state,u,{x:u.x+2,y:u.y}).k,far=Drill.shot(state,u,{x:u.x+5.5,y:u.y}).k;return {mode:u.mode,fast,fires,after,near,far,moving:u.x>44,idle}})()`,
    r => r.mode === 'storm' && r.idle === 1 && r.fast > 1.3 && r.fires >= 2 && r.after === 1 && r.near > 1 && r.far < .6 && r.moving],
  // Spectre: 0.9 s, the first shot goes through, then the aim has to settle again for about three seconds; being hit slows it.
  lock: [`(()=>{X.clear('spectre');const u=X.unit('marker',0,40,40),t=X.unit('tank',1,45,40,'dawn');u.target=t.id;X.key(u);X.run(.7);const early=u.phase;X.run(.3);const ready=Drill.aimed(state,u),q=Drill.shot(state,u,t),wait=u.aimAt-state.time,held=Drill.hold(state,u),second=Drill.aimed(state,u);Drill.mark(state,t,u,drillApi);const k=Drill.shield(state,t,{team:0,type:'tank',x:1,y:1},null,10,drillApi);return {early,ready,k1:q.k,pierce:q.pierce,mark:q.mark,wait,held,second,k,beacon:state.beacons.length}})()`,
    r => r.early === 'in' && r.ready && r.k1 > 3 && r.pierce && r.mark && r.wait >= 2.5 && r.wait <= 3.5 && r.held && !r.second && r.k > 1.1 && r.beacon === 1],
  // The beacon silences one vehicle, and is spent.
  beacon: [`(()=>{X.clear('spectre');const u=X.unit('marker',0,40,40);X.key(u);X.run(1);const b=state.beacons[0];const a=X.unit('tank',1,b.x+1,b.y),c=X.unit('tank',1,b.x-1.2,b.y+.6);X.run(1);return {n:[a,c].filter(t=>t.stunned>0).length,t:Math.max(a.stunned,c.stunned),left:state.beacons.length}})()`, r => r.n === 1 && r.t > 2 && r.t <= 4 && r.left === 0],
  // A silenced hull neither drives nor fires; a second shock right after hardly bites; infantry does not notice.
  silence: [`(()=>{X.clear('spectre');const s=X.unit('surge',0,40,40),t=X.unit('tank',1,42,40),f=X.unit('rifle',1,41,42);s.charge=1;X.run(.1);t.hold=false;t.cooldown=0;t.order={kind:'move',x:60,y:40};X.key(s);const first=t.stunned,x=t.x;X.run(1.5);const stood=Math.abs(t.x-x)<.2,shots=t.shots||0;const again=Blaze.jolt(state,t,3.2,s);return {first,stood,shots,again,foot:f.stunned||0,empty:s.charge<.2}})()`,
    r => r.first > 2 && r.stood && !r.shots && r.again < r.first * .6 && !r.foot && r.empty],
  // Burning ground hurts machines that stand in it, its own side far less, and sets hulls alight.
  ground: [`(()=>{const lost=(team,t)=>{X.clear('legion');const u=X.unit(t,team,40,40,'dawn'),h=u.hp;Blaze.kindle(state,40,40,{r:1,life:6,power:12,team:0,army:'legion'});X.run(4);return {lost:h-u.hp,lit:(u.burnEnd||0)>30}};return {foe:lost(1,'tank'),own:lost(0,'tank'),foot:lost(1,'rifle')}})()`,
    r => r.foe.lost > 20 && r.foe.lit && r.own.lost < r.foe.lost * .5 && r.foot.lost > 20],
  // A burning vehicle on the move must go out: its own drops of fuel used to set it alight again for ever.
  goesout: [`(()=>{X.clear();const u=X.unit('tank',0,30,40);u.hp=u.maxHp=9999;u.hold=false;u.order={kind:'move',x:70,y:40};X.run(1);u.burn=3;u.burnEnd=state.time+3.6;u.burnTeam=1;u.litAt=state.time;X.run(7);return {burning:Arms.burning(state,u),moved:u.x>34}})()`, r => !r.burning && r.moved],
  // Fire jumps to a hull that stands close, twice at most.
  spread: [`(()=>{X.clear();const l=[0,1,2,3,4].map(i=>X.unit('tank',0,40+i*1.05,40));for(const u of l)u.hp=u.maxHp=9999;const u=l[0];u.burn=3;u.burnEnd=state.time+12;u.burnTeam=1;u.litAt=state.time;u.burnGen=0;const lit=new Set();for(let i=0;i<400;i++){tick(1/30);l.forEach((v,k)=>{if(Arms.burning(state,v))lit.add(k)})}return [...lit]})()`, r => r.length >= 2 && r.length <= 3],
  // Repairs of Dawn: the pulse, the welder by itself, the point; the seam is marked for the sparks.
  repair: [`(()=>{X.clear();const b=X.unit('bastion',0,40,40),t=X.unit('tank',0,42,40),far=X.unit('tank',0,52,40);t.hp=far.hp=200;X.key(b);X.run(.3);const pulse=t.hp-200,none=far.hp-200;const w=X.unit('sapphire',0,54,40);w.hold=false;X.run(5);const weld=far.hp-200,seam=far.weldBy===w.id;const p=X.unit('sapphire',0,30,60),r=X.unit('tank',0,31.5,60);r.hp=100;p.hold=true;p.patient=null;X.key(p);return {pulse,none,weld,seam,point:state.points.length}})()`,
    r => r.pulse > 40 && !r.none && r.weld > 60 && r.seam && r.point === 1],
  // Salvos: four rockets, eight when doubled; Cinder leaves fire where it hits; the action has a pause.
  salvos: [`(()=>{const count=(t,twice)=>{X.clear('legion');const u=X.unit(t,0,40,40),e=X.unit('mech',1,45,40);e.hp=e.maxHp=99999;u.target=e.id;u.hold=false;u.cooldown=0;if(twice)X.key(u);const seen=new Set();let fires=0;for(let i=0;i<110;i++){tick(1/30);u.cooldown=Math.max(u.cooldown,i>30?50:u.cooldown);for(const p of state.projectiles)seen.add(p);fires=Math.max(fires,state.fires.length)}return {n:[...seen].filter(p=>p.source===u.id).length,fires,wait:Drill.wait(state,u)}};return {one:count('squall'),two:count('squall',true),cinder:count('cinder')}})()`,
    r => r.one.n === 4 && r.two.n === 8 && r.two.wait > 15 && r.cinder.fires >= 1],
  // Longshot: after standing still the shot goes through the front, and the next one has to wait.
  longshot: [`(()=>{X.clear('spectre');const u=X.unit('longshot',0,40,40),t=X.unit('tank',1,48,40,'dawn');u.moving=true;u.stillAt=state.time;const moving=Drill.aimed(state,u);X.run(3);const ready=Drill.aimed(state,u),q=Drill.shot(state,u,t);return {moving,ready,k:q.k,pierce:q.pierce,wait:u.aimAt-state.time}})()`, r => !r.moving && r.ready && r.k > 1.5 && r.pierce && r.wait > 4],
  // Own units need their study and never show up at another army.
  research: [`(()=>{const out={};for(const a of ['dawn','legion','spectre']){chooseFaction(a);newGame(true);state.paused=false;state.credits=99999;state.maxPower=999;for(const t of ['barracks','factory','lab','radar'])if(!has(t))addBuilding(t,0,20+Math.random()*3|0,90);const l=Roster.LINE[a],all=[l.foot,...l.hulls],other=Object.values(Roster.LINE).filter(x=>x!==l).flatMap(x=>[x.foot,...x.hulls]);const can=t=>{const n=state.unitQueue.length;purchase(t,true);return state.unitQueue.length>n};const before=all.filter(can).length;state.tech??={};state.tech.cadre=state.tech.arsenal=true;const after=all.filter(can).length;state.unitQueue.length=0;out[a]={before,after,foreign:other.filter(can).length}}return out})()`,
    r => Object.values(r).every(v => v.before === 0 && v.after === 3 && v.foreign === 0)],
  // The enemy uses the same states by the same rules; fewer squads know them in the first missions.
  enemy: [`(()=>{const many=(level,i)=>{X.clear();Drill.auto.add(1);state.difficulty=level;if(i!=null)state.mission={index:i,id:'x'};const l=[];for(let k=0;k<20;k++){const u=X.unit('rifle',1,40+k%5*4,20+Math.floor(k/5)*12,'dawn');const e=X.unit('tank',0,u.x+3.6,u.y);e.hp=e.maxHp=99999;u.target=e.id;u.hp=u.maxHp=9999;l.push(u)}const m=state.mission;for(let t=0;t<90;t++)for(const u of l){state.time+=1/2700;u.target??=0;Drill.tick(state,1/30,drillApi)}state.mission=null;return l.filter(u=>u.mode).length};const r={easy:many('easy'),hard:many('hard'),first:many('normal',0),late:many('normal',12)};Drill.auto.add(1);return r})()`,
    r => r.hard > r.easy && r.late > r.first && r.hard >= 15],
  // Any army can stand against any other in a skirmish, and the choice survives a save and a failed load.
  rival: [`(()=>{const out={};for(const [a,b] of [['dawn','spectre'],['legion','spectre'],['spectre','dawn']]){chooseFaction(a);document.getElementById('playMode').value='skirmish';document.getElementById('rivalSelect').value=b;newGame(true);document.getElementById('briefing').hidden=true;out[a+b]=[state.units.find(u=>u.team===1)?.army??addUnit('rifle',1,60,60).army,state.rival]}
    state.paused=false;tick(1/30);saveGame(true);Doctrine.rival=null;const ok=loadGame();out.loaded=[ok,AshDoctrine.rival];const s=JSON.parse(localStorage.getItem(SAVE_KEY));s.rival='legion';localStorage.setItem(SAVE_KEY,JSON.stringify(s));const reset=Warpaint.reset;Warpaint.reset=()=>{throw Error('broken half way')};out.failed=[loadGame(),AshDoctrine.rival];Warpaint.reset=reset;document.getElementById('rivalSelect').value='legion';Doctrine.rival=null;return out})()`,
    r => r.dawnspectre[0] === 'spectre' && r.legionspectre[0] === 'spectre' && r.spectredawn[0] === 'dawn' && r.loaded[0] && r.loaded[1] === 'dawn' && !r.failed[0] && r.failed[1] === 'dawn'],
  // Everything on the ground is written and read back; nonsense in it is dropped and the battle goes on.
  saves: [`(()=>{X.clear();const u=X.unit('warden',0,40,40),s=X.unit('sapphire',0,50,40);X.unit('rifle',1,46,40);X.key(u);X.run(1.4);X.key(s);Blaze.kindle(state,70,70,{r:1,life:20,power:9,team:1,army:'legion'});Blaze.screen(state,60,60,{r:1.5,life:11,team:0});state.beacons.push({x:80,y:80,team:1,army:'spectre',at:state.time,end:state.time+9});const pic=()=>JSON.stringify([state.trenches,state.fires,state.smokes,state.beacons,state.points,state.units.map(u=>[u.id,u.mode||null,u.phase||null,u.trench??null])]);const a=pic();saveGame(true);const ok=loadGame(),same=pic()===a;
    for(const k of ['trenches','fires','smokes','beacons','points'])state[k]=[{x:NaN},null,{x:5,y:'a'},{x:9,y:9,r:1e9,at:0,end:1e12,hp:5,max:1e9}];for(const u of state.units){u.mode='dig';u.phase='on';u.trench=777;u.haste=99;u.charge='x'}Blaze.restore(state);Drill.restore(state);const left=['trenches','fires','smokes','beacons','points'].reduce((n,k)=>n+state[k].length,0),wild=state.units.filter(u=>u.mode||u.haste>2).length;X.run(2);return {ok,same,left,wild,run:state.units.every(u=>Number.isFinite(u.x+u.hp))}})()`,
    r => r.ok && r.same && r.left === 0 && r.wild === 0 && r.run],
  // Crews of the campaign have names from the start; a fresh name alone changes nothing in the fight.
  crews: [`(()=>{AshCampaign.unlocked=()=>true;startMission(4);state.paused=false;document.getElementById('briefing').hidden=true;X.run(4);const l=state.units.filter(u=>u.team===0&&!Arms.foot(u.type)&&!u.convoy);const r={n:l.length,named:l.filter(u=>u.crew!=null).length,traits:l.filter(u=>!u.rank&&Depth.trait(u)).length};state.mission=null;return r})()`, r => r.n > 0 && r.named === r.n && !r.traits],
  // Every new line exists in three languages and every spoken one has its clip.
  words: [`(()=>{const C=window.AshLocaleCatalogs,keys=Object.keys(C.uk).filter(k=>/^v22\\.|^scorch\\.intercept\\./.test(k)),miss=keys.filter(k=>!C.en[k]||!C.ru[k]),same=keys.filter(k=>C.uk[k]===C.en[k]&&/[a-z]{4}/i.test(C.en[k]));return {n:keys.length,miss,same}})()`, r => r.n > 90 && !r.miss.length && !r.same.length],
  // Tracks fade in 40-70 seconds.
  tracks: [`(()=>{const l=['tank','artillery','harvester','mcv','scout','bastion','sapphire','cinder','squall','longshot','surge'].map(t=>Tracks.life(t));return [Math.min(...l),Math.max(...l)]})()`, r => r[0] >= 40 && r[1] <= 70],
  // Until it has been used, the key is named when infantry meets the enemy; after that it is silent for good.
  nudge: [`(()=>{localStorage.removeItem('scorchline-signature');keyKnown=null;nudgeAt=-1;X.clear();const u=X.unit('rifle',0,40,40),f=X.unit('rifle',1,43,40),bar=document.getElementById('alertBanner');bar.textContent='';u.target=f.id;state.paused=false;crewWatch();const said=bar.textContent;X.key(u);bar.textContent='';nudgeAt=-1;X.run(1.5);u.mode=null;u.target=f.id;crewWatch();return {said,again:bar.textContent,kept:localStorage.getItem('scorchline-signature')}})()`, r => /J/.test(r.said) && !r.again.includes(r.said) && r.kept === '1'],
};
let bad = 0; const only = process.argv[3];
for (const [name, [code, ok]] of Object.entries(CASES)) {
  if (only && !name.includes(only)) continue;
  let r; try { r = await g.t(code) } catch (e) { r = { error: String(e).slice(0, 300) } }
  const good = !!r && !r.error && ok(r); if (!good) bad++;
  console.log(good ? 'ok  ' : 'FAIL', name, JSON.stringify(r).slice(0, 600));
}
console.log(bad ? 'FAILED ' + bad : 'ALL OK', g.errors.slice(0, 2).join(' | '));
await g.close(); process.exit(bad ? 1 : 0);
