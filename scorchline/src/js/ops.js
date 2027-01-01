/* SCORCHLINE / Ops. The commander on the other side of missions 05-17 and the tools those missions are written with.
   Spotters call a battery on crowds, garrisons fall back to a second line, a mobile reserve strikes what the player
   left alone, raids come from the side the player is not on. Everything it knows is saved in the story slot. */
window.Ops=(()=>{
 'use strict';
 const E=window.Echo,C=window.AshCampaign,L=E.L,old={...E},pick=s=>L(...s.split('|'));
 const DEFS={},LINE={};
 const alive=e=>!!e&&e.hp>0,far=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),P=q=>Array.isArray(q)?{x:q[0],y:q[1]}:q;
 const CIVIL=Roster.set(['engineer','mcv','gunship','harvester']),HEAVY=Roster.set(['tank','mech','artillery','hover']);
 const fighter=u=>u.team===0&&u.hp>0&&!u.convoy&&!u.evacuated&&!CIVIL.has(u.type);
 const running=m=>m?.echo?.v===2;
 const S=()=>L('с','s','с');
 const RULE={easy:{need:8,every:19,shells:4,hurt:58},normal:{need:6,every:11,shells:7,hurt:96},hard:{need:6,every:9,shells:8,hurt:100}};
 const FUSE=3.3,REACH=17;
 // A truck never overtakes its escort into a fight: it stops until somebody of ours stands closer to the enemy than it does.
 const screen=(s,u)=>{
  let foe=null,near=u.shy?10:8.5;for(const v of s.units)if(v.team===1&&v.hp>0&&!v.eye&&!v.evacuated){const r=far(u,v);if(r<near){near=r;foe=v}}
  let ok=!foe;if(foe)for(const v of s.units)if(v.team===0&&v.hp>0&&!v.convoy&&v.range&&!v.evacuated&&far(v,foe)<near+.6){ok=true;break}
  if(!ok&&!u.shy){u.order=null;u.path=[];u.hold=true}u.shy=!ok;if(!ok)u.waits=true;return ok;
 };

 // ---- The toolbox handed to a mission -------------------------------------
 let kit=null;
 function tools(s,a){
  if(kit?.s===s&&kit.a===a)return kit;const d=s.mission.echo,def=DEFS[s.mission.id];
  const o=kit={s,a,d,def,easy:s.difficulty==='easy',hard:s.difficulty==='hard',ours:[],foes:[]};
  o.look=()=>{o.ours.length=o.foes.length=0;for(const u of s.units)if(u.hp>0){if(u.team===1){if(u.type!=='gunship')o.foes.push(u)}else if(fighter(u))o.ours.push(u)}};
  o.n=k=>d.n[k]||0;o.set=(k,v=1)=>d.n[k]=v;o.once=k=>d.n[k]?false:(d.n[k]=1,true);
  o.id=k=>a.entity(d.ids[k]);o.up=k=>{const e=o.id(k);return alive(e)&&e.team===1};o.list=k=>(d.lists[k]||[]).map(a.entity).filter(alive);
  o.say=(key,again=false)=>{const k=LINE[s.mission.id+'.'+key]??LINE[key];if(k==null||!again&&d.history.includes(k))return;if(!d.history.includes(k))d.history.push(k);const [i,t]=E.lines[k];a.voice(C.characters[i].name,t,k)};
  o.count=(p,r,team=0)=>{p=P(p);let n=0;for(const u of team?o.foes:o.ours)if(far(u,p)<=r)n++;return n};
  o.note=k=>Front.note(s,k); // a line of the battle chronicle
  o.step=(phase,route)=>{d.phase=phase;if(route)d.route=route;ScorchPacks.emit('objective',{time:s.time,id:s.mission.id,phase,route:d.route});Front.note(s,'goal');a.checkpoint()};
  // A point is taken by standing on it with nobody of theirs around. The count drains when the troops leave.
  o.hold=(k,p,{r=3.4,need=2,time=8,leak=.7},dt)=>{const v=o.n(k);if(v>=time)return true;d.n[k]=!o.count(p,r,1)&&o.count(p,r)>=need?Math.min(time,v+dt):Math.max(0,v-leak*dt);return d.n[k]>=time};
  o.build=(k,type,p,team=1,hp=0)=>{p=P(p);const b=a.building(type,team,p.x,p.y);if(hp)b.maxHp=b.hp=hp;if(k)d.ids[k]=b.id;return b};
  o.scan=(p,radius=3)=>{p=P(p);s.scans.push({x:p.x,y:p.y,radius,life:1e8})};
  o.node=(k,name,p)=>{p=P(p);a.clear(p.x,p.y,2.2);const e={kind:'node',id:a.id(),name,x:p.x,y:p.y,type:'relay',team:2,owner:-1,hp:1,maxHp:1,captureTeam:-1,progress:0};s.nodes.push(e);d.marks.push(e.id);d.ids[k]=e.id;return e};
  const scale=types=>{const l=Array.isArray(types)?[...types]:types.split(' ');if(o.easy&&l.length>2)l.pop();if(o.hard&&l.length>2)l.push(l.includes('rocket')?'rifle':'rocket');return l};
  // A garrison: every member has a post and comes back to it. `fall` is the second line it withdraws to.
  o.pack=(grp,types,p,opt={})=>{p=P(p);const list=scale(types);list.forEach((t,i)=>{const u=a.unit(t,1,p.x+(i%3-1)*1.4,p.y+(Math.floor(i/3)-.5)*1.4);u.grp=grp;u.post={x:u.x,y:u.y};u.hold=true;if(opt.rank)u.rank=opt.rank});const g=d.grp[grp]??={n:0,fall:null,out:false};g.n+=list.length;if(opt.fall)g.fall=P(opt.fall);return list.length};
  o.group=grp=>o.foes.filter(u=>u.grp===grp);
  o.squad=(types,p,wide=5)=>{p=P(p);types.split(' ').forEach((t,i)=>{const u=a.unit(t,0,p.x+i%wide*1.3,p.y+Math.floor(i/wide)*1.35);if(!CIVIL.has(t))a.select(u.id)})};
  o.send=(units,points,kind='attackmove')=>{const q=points.map(P),end=q.at(-1);units.forEach((u,i)=>{const dx=(i%3-1)*1.15,dy=(Math.floor(i/3)-.5)*1.15;u.hold=false;u.target=null;u.path=[];u.navRequest=null;u.repath=0;u.order={kind,x:q[0].x+dx,y:q[0].y+dy};u.waypoints=q.slice(1).map(p=>({kind,x:p.x+dx,y:p.y+dy}));u.post={x:end.x+dx,y:end.y+dy};u.busyUntil=0})};
  // Fresh troops for our side come by air where the stage allows it.
  o.help=(types,p)=>{p=P(p);const list=[];types.split(' ').forEach((t,i)=>{const q=a.free(p.x+i%3*1.4,p.y+Math.floor(i/3)*1.4);if(q)list.push(a.spawn(t,0,q.x,q.y))});window.Stage?.deliver(s,list);return list};
  o.truck=(k,p)=>{p=P(p);const u=a.unit('harvester',0,p.x,p.y);u.convoy=true;u.hold=true;u.order=null;u.leg=0;(d.lists[k]??=[]).push(u.id);return u};
  // Where the main body stands, and what share of the troops is in it.
  o.mass=()=>{let best=null,most=0;for(const u of o.ours){let n=0,x=0,y=0;for(const v of o.ours)if(far(u,v)<8){n++;x+=v.x;y+=v.y}if(n>most){most=n;best={x:x/n,y:y/n}}}return best?{...best,n:most,share:most/o.ours.length}:{...P(s.mission.start),n:0,share:0}};
  // An army that holds ground in one heap invites a second raid from another side.
  o.lump=()=>{const m=o.mass();return !o.easy&&m.n>4&&m.share>=.6};
  // The mix answers the army it will meet: rockets against steel, quick guns against infantry.
  o.adapt=types=>{if(o.easy)return types;let h=0;for(const u of o.ours)if(HEAVY.has(u.type))h++;const k=h/(o.ours.length||1),l=[...types];if(k>.62){const i=l.findIndex(t=>t==='scout'||t==='rifle');if(i>=0)l[i]='rocket'}else if(k<.34){const i=l.indexOf('rocket');if(i>=0)l[i]='scout'}return l};
  o.path=(door,goal)=>[...(door.via||[]),goal];
  // Doors are ways into the field. A raid prefers the one far from our main body and drops a side where it has just been beaten.
  o.raid=(types,goal,doors,{grp='W',quiet=false,other=false}={})=>{
   goal=P(goal);const m=o.mass(),dir=d.dir;let best=0,top=-1e9;
   doors.forEach((q,i)=>{const way=[q.at,...(q.via||[])].map(P);let near=1e9;for(const p of way)near=Math.min(near,far(p,m));const v=(o.easy?.3:1)*Math.min(near,40)-(dir.burnt===i?18:0)+(dir.door===i?other?-60:-5:0)+((d.wave*7+i*5)%6);if(v>top){top=v;best=i}});
   const door=doors[best],at=P(door.at),list=o.adapt(scale(types)),made=[];
   list.forEach((t,i)=>{const p=a.free(at.x+i%3*1.3,at.y+Math.floor(i/3)*1.3);if(!p)return;const u=a.spawn(t,1,p.x,p.y);u.grp=grp;made.push(u)});
   o.send(made,o.path(door,goal));s.wave++;d.wave++;dir.door=best;dir.raid=made.length;dir.at=s.time;
   if(!quiet){a.alarm(goal);if(m.n&&far(at,m)>26&&o.ours.length>3)Herald.report('flank')}return door
  };
  // A battery sees through its spotters. No spotter or no gun: no shells.
  o.battery=({eyes,tubes=[],guns=[],need=0,reach=REACH,self=0,pace=1})=>{const spot=eyes.map(p=>{p=P(p);const u=a.unit('rifle',1,p.x,p.y);u.eye=true;u.hold=true;u.grp='EYE';return u.id});const barrels=tubes.map(p=>{p=P(p);const u=a.unit('artillery',1,p.x,p.y);u.hold=true;u.post={x:u.x,y:u.y};u.grp='BAT';return u.id});d.bat.push({eyes:spot,tubes:[...barrels,...guns],need,reach,self,pace,next:20,blind:false})};
  // Trucks roll while somebody covers them; without cover near an enemy they stop.
  o.drive=(u,path)=>{const leg=P(path[Math.min(u.leg||0,path.length-1)]);if(far(u,leg)<2.3&&u.leg<path.length-1){u.leg++;u.order=null;u.path=[]}const go=E.cover(s,u)&&screen(s,u);if(u.lame)u.speed*=.74;if(!go)return false;const to=P(path[u.leg]);if(!u.order||u.order.x!==to.x||u.order.y!==to.y){u.hold=false;u.path=[];u.order={kind:'move',x:to.x,y:to.y}}return true};
  o.gone=u=>{u.evacuated=true;u.order=null;a.evacuate(u)};
  o.dark=(keys,on)=>{for(const k of keys){const b=o.id(k);if(alive(b)&&b.team===1&&on)b.stunned=Math.max(b.stunned||0,1.5)}};
  o.weak=()=>!o.ours.length;
  o.look();return o;
 }

 // ---- The other commander ---------------------------------------------------
 function crowd(o,b,rule){
  let best=null,most=0;const eyes=b.eyes.map(o.a.entity).filter(alive),need=b.need||rule.need;if(b.self)for(const id of b.tubes){const g=o.a.entity(id);if(alive(g)&&g.team===1)eyes.push(g)}if(!eyes.length)return null;
  for(const u of o.ours){if(!eyes.some(e=>far(e,u)<b.reach))continue;let n=0,x=0,y=0,vx=0,vy=0;for(const v of o.ours)if(far(u,v)<2.7){n++;x+=v.x;y+=v.y;vx+=v.vxSim||0;vy+=v.vySim||0}if(n>most){most=n;best={x:x/n+vx/n*1.6,y:y/n+vy/n*1.6}}}
  return most>=need?best:null;
 }
 function battery(o,dt){
  const {s,a,d}=o,rule=RULE[d.soft?(o.hard?'normal':'easy'):s.difficulty]||RULE.normal;
  for(const b of d.bat){
   const eyes=b.self||b.eyes.some(id=>alive(a.entity(id))),guns=b.tubes.filter(id=>{const g=a.entity(id);return alive(g)&&g.team===1&&!(g.stunned>2)});
   if(!b.blind&&(!eyes||!guns.length)){b.blind=true;Herald.report('eyes');a.warn(eyes?L('Батарею знищено. Обстрілу більше не буде.','The battery is gone. No more shelling.','Батарея уничтожена. Обстрела больше не будет.'):L('Навідника збито. Батарея вас не бачить.','Their spotter is down. The battery cannot see you.','Наводчик уничтожен. Батарея вас не видит.'));o.def.blind?.(o,b)}
   if(b.blind||d.salvo||s.time<b.next)continue;
   const p=crowd(o,b,rule);if(!p||o.def.safe?.(p)){b.next=s.time+.8;continue}
   b.next=s.time+rule.every*(b.pace||1)*(guns.length>2?.72:guns.length<2?1.4:1);d.salvo={x:p.x,y:p.y,until:s.time+FUSE,n:rule.shells};o.set('salvos',o.n('salvos')+1);Herald.report('marked');
   a.warn(L('Нас пристріляли! Розведіть машини ('+Access.label('x')+') або збийте навідника.','They have our range! Spread out ('+Access.label('x')+') or take down the spotter.','Нас пристреляли! Разведите машины ('+Access.label('x')+') или уничтожьте наводчика.'));
   for(const id of guns){const g=a.entity(id);g.attackAt=s.time;g.recoil=1;a.blast(g.x,g.y,.5)}
  }
  if(d.salvo&&s.time>=d.salvo.until){const q=d.salvo;for(let i=0;i<q.n;i++){const r=i?2.2*Math.sqrt((i*.618)%1):0,t=i*2.4+d.wave;d.rain.push({x:q.x+r*Math.cos(t),y:q.y+r*Math.sin(t),t:s.time+i*.17})}d.salvo=null}
  if(d.rain.length){const keep=[];for(const q of d.rain){if(q.t>s.time){keep.push(q);continue}shell(o,q.x,q.y,rule.hurt)}d.rain=keep}
 }
 function shell(o,x,y,hurt){
  const {s,a}=o,p={x,y,type:'artillery',team:1};a.blast(x,y,1.15);a.crater(x,y,false);
  for(const u of [...s.units])if(u.hp>0&&u.type!=='gunship'){const q=far(u,p);if(q<1.9)a.hit(u,hurt*(u.convoy?.45:1)*(1-.5*q/1.9),p)}
  o.def.shell?.(o,p);
 }
 function direct(o){
  const {s,d,def}=o,dir=d.dir;
  // A beaten garrison leaves the point and digs in further back.
  for(const [k,g]of Object.entries(d.grp)){if(!g.fall||g.out||k==='W'||k==='R')continue;const l=o.group(k);if(l.length&&l.length<=g.n*.5){g.out=true;o.send(l,[g.fall],'move')}}
  // How the last raid ended decides the next one.
  if(dir.raid>1&&o.group('W').length<=dir.raid*.25){dir.burnt=s.time-dir.at<70?dir.door:-1;dir.raid=0;Front.note?.(s,'beaten');o.def.beaten?.(o)}
  const R=o.group('R');if(!def.reserve)return;const q=def.reserve(o);if(!q)return;
  if(q.feed&&s.time>=(dir.feed||q.feed.from||60)){dir.feed=s.time+q.feed.every*(o.hard?.85:o.easy?1.4:1);if(R.length<(q.cap||7)){const at=P(q.feed.at||q.at);for(const t of o.adapt(q.feed.types.split(' '))){const p=o.a.free(at.x,at.y);if(p){const u=o.a.spawn(t,1,p.x,p.y);u.grp='R';R.push(u)}}o.send(R.slice(-q.feed.types.split(' ').length),[q.at])}}
  if(R.length<2||s.time<(dir.busy||0)||s.time<(q.wake||0))return;
  const m=o.mass(),home=P(q.at);
  if(dir.full&&R.length<=dir.full*.4){dir.full=0;dir.busy=s.time+26;o.send(R,[home],'move');return}
  // What did the player leave alone?
  let best=null,top=0;for(const t of q.stakes||[]){const p=P(t),guard=o.count(p,8),gap=far(p,m);if(guard>2||gap<13)continue;const v=(t.w||1)*(4-guard)*Math.min(1.6,gap/20);if(v>top){top=v;best=p}}
  if(best){dir.busy=s.time+(o.easy?44:30);dir.full=R.length;const way=(q.ways||[]).map(w=>w.map(P)).filter(w=>w.every(p=>far(p,m)>11)),via=way.sort((x,y)=>far(x.at(-1),best)-far(y.at(-1),best))[0]||[];o.send(R,[...via,best]);o.a.alarm(best);if(o.ours.length>3)Herald.report('flank');return}
  // Otherwise it helps the place that is under attack.
  let hot=null;for(const t of q.keep||[]){const p=P(t);if(o.count(p,10)>1&&o.count(p,7,1)>0&&(!hot||far(p,home)<far(hot,home)))hot=p}
  if(hot){dir.busy=s.time+24;dir.full=R.length;const dx=hot.x-m.x,dy=hot.y-m.y,l=Math.hypot(dx,dy)||1,side=d.wave%2?1:-1,w=P([Math.round(m.x+dy/l*7*side),Math.round(m.y-dx/l*7*side)]),p=o.a.free(w.x,w.y);o.send(R,o.hard&&p&&far(p,w)<3?[p]:[hot])}
 }

 // ---- Story hooks -----------------------------------------------------------
 E.setup=(s,a)=>{
  const def=DEFS[s.mission.id];if(!def)return old.setup(s,a);
  s.mission.echo={v:2,third:true,i:def.air,phase:0,clock:0,wave:0,next:0,marks:[],history:[],n:{},ids:{},lists:{},grp:{},bat:[],salvo:null,rain:[],dir:{t:0,door:-1,burnt:-1},fail:'',route:''};
  s.classic=false;s.nextWave=1e9;s.weather=def.storm||1e6;const p=P(def.start);s.mission.start={...p};a.clear(p.x,p.y,def.yard||4);kit=null;def.setup(tools(s,a));
  // A side without a single plant runs its field posts on their own generators; otherwise its turrets would never fire.
  for(const t of [0,1]){const l=s.buildings.filter(b=>b.team===t&&b.hp>0);if(!l.some(b=>b.type==='power'||b.type==='hq'))for(const b of l)if(b.type==='turret'||b.type==='coil')b.offGrid=true}
 
 };
 E.tick=(s,a,dt)=>{
  if(!running(s.mission))return old.tick(s,a,dt);const o=tools(s,a),d=o.d,def=o.def;o.look();
  if(s.time>1.6&&o.once('hello'))o.say('open');
  battery(o,dt);d.dir.t-=dt;if(d.dir.t<=0){d.dir.t=1;direct(o);def.slow?.(o)}
  const r=def.tick(o,dt);if(r)return r;
  if(def.limit&&s.time>=def.limit(o)){d.fail='time';return -1}
  if(o.weak()&&!def.alone?.(o)){d.fail='army';return -1}
  return 0;
 };
 const seen=(s,u)=>!!s.visible?.[Math.round(u.y)*s.mapSize+Math.round(u.x)];
 E.marks=(s,a)=>{
  if(!running(s.mission))return old.marks(s,a);const o=tools(s,a),d=o.d,v=o.def.marks(o).filter(m=>m&&Number.isFinite(m.x+m.y));
  for(const b of d.bat)if(!b.blind)for(const id of b.eyes){const u=a.entity(id);if(alive(u)&&seen(s,u))v.push({x:u.x,y:u.y,id,label:L('НАВІДНИК','SPOTTER','НАВОДЧИК')})}
  return v;
 };
 E.status=(s,a)=>running(s.mission)?tools(s,a).def.status(tools(s,a)):old.status(s,a);
 const clock=t=>{t=Math.max(0,Math.ceil(t));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
 const DEF_FAIL={time:'Час вийшов. Розвідайте коротший шлях або діліть загін, щоб робити дві справи одразу.|Time ran out. Scout a shorter way or split the squad to do two things at once.|Время вышло. Разведайте более короткий путь или разделите отряд, чтобы делать два дела сразу.',army:'Загін втрачено. Не ведіть усіх однією купою: батарея б’є по натовпу, а резерв іде туди, де вас немає.|The squad is lost. Do not lead everyone in one heap: the battery hits crowds and the reserve goes where you are not.|Отряд потерян. Не ведите всех одной кучей: батарея бьёт по толпе, а резерв идёт туда, где вас нет.'};
 E.result=(d,won)=>{
  if(d?.v!==2)return old.result(d,won);const def=kit?.d===d?kit.def:null,cfg=def&&C.missions.find(m=>m.id===def.id);
  if(won)return def?.end?.[d.route]?pick(def.end[d.route]):cfg?.debrief||'';return pick(def?.fail?.[d.fail]||DEF_FAIL[d.fail]||DEF_FAIL.army);
 };
 const num=v=>Number.isFinite(v),ints=l=>Array.isArray(l)&&l.length<=64&&l.every(Number.isSafeInteger),flat=(o,f)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length<=64&&Object.values(o).every(f);
 E.validate=(m,s)=>{
  if(!running(m))return old.validate(m,s);const d=m.echo,def=DEFS[m.id],bad=()=>{throw Error('Invalid operation checkpoint')};
  if(!def||C.missions[m.index]?.id!==m.id||d.i!==def.air||![d.phase,d.clock,d.wave,d.next].every(v=>num(v)&&v>=0)||!ints(d.marks)||!ints(d.history)||d.history.some(k=>!E.lines[k]))bad();
  if(!flat(d.n,num)||!flat(d.ids,Number.isSafeInteger)||!flat(d.lists,ints)||!flat(d.grp,g=>g&&num(g.n)&&(g.fall===null||num(g.fall?.x+g.fall?.y))&&typeof g.out==='boolean')||!flat(d.dir,num)||typeof d.fail!=='string'||typeof d.route!=='string')bad();
  if(!Array.isArray(d.bat)||d.bat.length>4||d.bat.some(b=>!ints(b?.eyes)||!ints(b.tubes)||![b.need,b.reach,b.next,b.self,b.pace].every(num)||typeof b.blind!=='boolean'))bad();
  if(d.salvo!==null&&![d.salvo?.x,d.salvo?.y,d.salvo?.until,d.salvo?.n].every(num)||!Array.isArray(d.rain)||d.rain.length>32||d.rain.some(q=>!num(q?.x+q?.y+q?.t)))bad();
  if(s.units.some(u=>u.leg!=null&&!(Number.isInteger(u.leg)&&u.leg>=0&&u.leg<64)))bad();kit=null;
 };
 // ---- The same battery in the two assault missions of the first act ----------
 // The record lives in mission.guns. Checkpoints made before 20.0 have none and play as they did.
 const FIELD={blackout:{eyes:[[25,24],[30,20]],tubes:[[42,38],[40,40]],need:6,reach:11,soft:1},zero_protocol:{eyes:[[27,21],[31,24]],tubes:[[42,12],[40,16]],need:8,reach:13},
  skirmish:{eyes:[[61,16],[59,45]],tubes:[[81,8],[87,20]],need:8,reach:12,pace:1.5}};
 const guns=s=>s?.mission?s.mission.guns:s?.guns;
 const post=(s,a,d)=>{const o={s,a,d,def:{},easy:s.difficulty==='easy',hard:s.difficulty==='hard',ours:s.units.filter(fighter)};o.n=k=>d.n[k]||0;o.set=(k,v=1)=>d.n[k]=v;return o};
 function arm(s,a){
  const f=FIELD[s.mission?s.mission.id:'skirmish'];if(!f||guns(s)||!s.mission&&(s.difficulty==='easy'||Lands.of(s)?.core!==true))return;const d=(s.mission||s).guns={v:1,n:{},bat:[],salvo:null,rain:[],wave:0,soft:f.soft||0},put=(t,p)=>{const u=a.unit(t,1,p[0],p[1]);u.hold=true;u.opGarrison=true;return u};
  const eyes=f.eyes.map(p=>{const u=put('rifle',p);u.eye=true;return u.id});d.bat.push({eyes,tubes:f.tubes.map(p=>put('artillery',p).id),need:f.need+(s.difficulty==='easy'?2:0),reach:f.reach,self:0,pace:f.pace||1.25,next:12,blind:false});
 }
 function shelling(s,a,dt){const d=guns(s);if(d)battery(post(s,a,d),dt)}
 const sane=d=>!!d&&d.v===1&&Array.isArray(d.bat)&&d.bat.every(b=>Array.isArray(b?.eyes)&&Array.isArray(b.tubes)&&[...b.eyes,...b.tubes].every(Number.isInteger)&&Number.isFinite(b.next)&&Number.isFinite(b.reach))&&(d.salvo===null||Number.isFinite(d.salvo?.x+d.salvo?.y+d.salvo?.until))&&Array.isArray(d.rain)&&d.rain.length<40&&d.rain.every(q=>Number.isFinite(q?.x+q?.y+q?.t))&&!!d.n&&typeof d.n==='object';
 const rearm=s=>{if(guns(s)&&!sane(guns(s)))delete (s.mission||s).guns;if(s.mission)delete s.guns};
 const spotters=(s,a)=>{const r=[];for(const b of guns(s)?.bat||[])if(!b.blind)for(const id of b.eyes){const u=a.entity(id);if(alive(u)&&seen(s,u))r.push({x:u.x,y:u.y,label:L('НАВІДНИК','SPOTTER','НАВОДЧИК')})}return r};
 const salvo=s=>{const q=running(s?.mission)?s.mission.echo.salvo:guns(s)?.salvo;return q?{x:q.x,y:q.y,until:q.until,r:3.4,time:FUSE}:null};
 // Registers a mission: texts replace the briefing of an old operation or add a new one.
 function add(def){
  DEFS[def.id]=def;const i=C.missions.findIndex(m=>m.id===def.id),was=i<0?[]:[C.missions[i].name,C.missions[i].region,C.missions[i].brief,C.missions[i].goal,C.missions[i].intel,C.missions[i].debrief],[name,region,brief,goal,intel,debrief]=def.text.map((t,k)=>t?pick(t):was[k]),cfg={id:def.id,type:'echo',theatre:def.theatre,tint:['dust','ash','industrial'][def.air],credits:def.credits||0,radio:[],name,region,label:region,brief,goal,intel,debrief};
  const no=i<0?C.missions.length:i;cfg.duration=String(no+1).padStart(2,'0')+'  /  '+def.minutes+' '+pick('хв|min|мин');if(i<0)C.missions.push(cfg);else Object.assign(C.missions[i],cfg);
  for(const [k,q]of Object.entries(def.lines)){const text=L(...q.slice(1)),n=E.lines.findIndex(l=>l[1]===text);if(n>=0)LINE[def.id+'.'+k]=n;else{LINE[def.id+'.'+k]=E.lines.length;E.lines.push([+q[0],text])}}
 }
 return {add,DEFS,salvo,arm,shelling,rearm,spotters,fighter,alive,far,P,clock,S,pick,running,FUSE,RULE,get kit(){return kit}};
})();
