/* SCORCHLINE / Moments. One situation in each of the first four missions that an infantry state or an army's own machine
   really solves, and three places on the field that answer once: a repair hub (Dawn), a fuel depot (Legion), a switchboard
   (Spectre). Whoever holds such a place has loaded it; it goes off by itself when it matters most.
   Everything runs on the fixed step, lives in the save and uses the rules of the battle; the card is the card of the lessons. */
window.Moments=(()=>{
 'use strict';
 const L=Echo.L,num=Number.isFinite,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),k=key=>Access.label(key);
 const alive=e=>!!e&&e.hp>0,foot=u=>Arms.foot(u.type)&&u.type!=='engineer';
 const V='volkova',M='mir',O='orlov';

 // ---- Words ----------------------------------------------------------------
 const SAY={
  'hold.call':[M,'Мир на зв’язку. Вантажівка стала на з’їзді, але двигун живий. Дайте мені п’ятдесят секунд.','Myr here. The truck has stalled on the ramp, but the engine is alive. Give me fifty seconds.','Мир на связи. Грузовик встал на съезде, но двигатель жив. Дайте мне пятьдесят секунд.'],
  'hold.dawn':[V,'Піхота ворога розвертається до Мира. Окопайтеся біля вантажівки!','Enemy infantry is turning towards Myr. Dig in by the truck!','Пехота врага разворачивается к Миру. Окопайтесь у грузовика!'],
  'hold.spectre':[V,'На Мира йдуть танки. Піхота, зафіксуйте приціл!','Tanks are heading for Myr. Infantry, fix your aim!','На Мира идут танки. Пехота, зафиксируйте прицел!'],
  'hold.legion':[V,'Вони зариваються біля дороги, щоб розстріляти вантажівку. Штурмом їх!','They are digging in by the road to shoot up the truck. Storm them!','Они зарываются у дороги, чтобы расстрелять грузовик. Штурмом их!'],
  'hold.won':[M,'Завелася! У кузові шістдесят людей, їдемо на північ. Дякую.','It started! Sixty people on board, we are heading north. Thank you.','Завёлся! В кузове шестьдесят человек, едем на север. Спасибо.'],
  'hold.lost':[M,'Вантажівки більше немає. Людей я вивів, далі вони йдуть пішки.','The truck is gone. I got the people out, they go on foot from here.','Грузовика больше нет. Людей я вывел, дальше они идут пешком.'],
  'aim.call':[V,'Четверо стрільців Спектра прочитали архів і перейшли до нас. Тепер вони ваші.','Four marksmen of Spectre have read the archive and come over to us. They are yours now.','Четверо стрелков Спектра прочли архив и перешли к нам. Теперь они ваши.'],
  'aim.tank':[V,'За архівом іде важка машина. У лоб її візьме лише зафіксований приціл.','A heavy machine is coming for the archive. Only a fixed aim will go through its front.','За архивом идёт тяжёлая машина. В лоб её возьмёт только зафиксированный прицел.'],
  'pulse.call':[M,'Біля дороги стара щитова, вона ще під напругою. Займіть її, і колона стане.','There is an old switchboard by the road, and it is still live. Take it and their column will stop.','У дороги старая щитовая, она ещё под напряжением. Займите её, и колонна встанет.'],
  'pulse.fire':[M,'Є розряд! Двигуни мовчать. Бийте, поки вони стоять.','Discharge! Their engines are dead. Hit them while they stand still.','Есть разряд! Двигатели молчат. Бейте, пока они стоят.'],
  'aim.lift':[V,'Транспорт сів. Виводьте інженера з архівом.','The transport is down. Bring out the engineer with the archive.','Транспорт сел. Выводите инженера с архивом.'],
  'mend.call':[M,'На роз’їзді лишився ремонтний вузол Світанку. Займіть його: один раз він підніме всю лінію.','Dawn left a repair hub at the siding. Take it: once, it can put the whole line back on its feet.','На разъезде остался ремонтный узел Рассвета. Займите его: один раз он поднимет всю линию.'],
  'mend.ready':[M,'Вузол заряджено. Чекаю, поки справді припече.','The hub is charged. I am waiting for the moment you really need it.','Узел заряжен. Жду, пока действительно прижмёт.'],
  'mend.fire':[M,'Пускаю! Латаю все, що ще стоїть.','Letting it go! Patching up everything that still stands.','Пускаю! Латаю всё, что ещё стоит.'],
  'storm.call':[O,'Тут Орлов. Зі мною шестеро з Легіону. Цей окоп копали за моїм наказом, і я знаю, як його спалити.','Orlov here. Six men of the Legion are with me. That trench was dug on my order, and I know how to burn it.','Здесь Орлов. Со мной шестеро из Легиона. Этот окоп копали по моему приказу, и я знаю, как его сжечь.'],
  'blaze.call':[O,'За окопом паливний склад. Займіть його й відійдіть: вони самі зайдуть у вогонь.','There is a fuel depot behind the trench. Take it and step back: they will walk into the fire themselves.','За окопом топливный склад. Займите его и отойдите: они сами зайдут в огонь.'],
  'blaze.fire':[O,'Горить. Це останній наказ, який від мене почув Легіон.','It burns. That is the last order the Legion will ever hear from me.','Горит. Это последний приказ, который Легион от меня услышал.']
 };
 const lines=()=>Object.values(SAY).map(([who,...t])=>[who,L(...t)]);
 const say=(a,id,tone='command')=>{const [who,...t]=SAY[id];a.say(who,L(...t),tone)};

 // ---- Places that answer once ----------------------------------------------
 const BOON={
  mend:{r:19,army:'dawn',name:['Ремонтний вузол','Repair hub','Ремонтный узел'],time:6.5},
  pulse:{r:9.5,army:'spectre',name:['Щитова','Switchboard','Щитовая'],time:2},
  blaze:{r:6.2,army:'legion',name:['Паливний склад','Fuel depot','Топливный склад'],time:2.4}
 };
 const boon=(s,kind)=>(s.nodes||[]).find(n=>n.boon?.kind===kind)||null;
 const name=kind=>L(...BOON[kind].name);
 function place(s,a,kind,x,y){const n=a.node(x,y);n.name=name(kind);n.boon={kind,st:'idle',at:0,hit:0};return n}
 const foes=(s,p,r,f)=>s.units.filter(u=>u.team===1&&u.hp>0&&!u.evacuated&&D(u,p)<r&&(!f||f(u)));
 // Is this the moment? The hub waits for real damage, the board and the depot for a crowd of enemies inside the ring.
 function due(s,n){
  const b=n.boon,r=BOON[b.kind].r,want=(s.moment?.n.column||[]).filter(id=>s.units.some(u=>u.id===id&&u.hp>0)).length;
  if(b.kind==='mend'){let lack=0;for(const e of [...s.units,...s.buildings])if(e.team===0&&e.hp>0&&!e.convoy&&e.type!=='wall'&&D(e,n)<r){const q=e.maxHp-e.hp;lack+=q;if(e.kind==='building'&&e.hp<e.maxHp*.5)lack+=300}return lack>=900}
  if(b.kind==='pulse'){const c=foes(s,n,r*.8,u=>!foot(u)).length;return c>=3||c>=1&&want>0&&c>=want}
  const c=foes(s,n,r*.85).length;return c>=5||c>=3&&c>=want*.7;
 }
 function fire(s,a,n){
  const b=n.boon,d=BOON[b.kind];b.st='fired';b.at=s.time;b.hit=0;say(a,b.kind+'.fire');a.wow(b.kind,n);
  if(b.kind==='mend')s.effects.push({kind:'mendring',x:n.x,y:n.y,r:d.r,life:2.1,max:2.1});
  if(b.kind==='pulse')s.effects.push({kind:'empring',x:n.x,y:n.y,r:d.r,life:1.3,max:1.3});
  if(b.kind==='blaze')a.blast(n.x,n.y,2.2);
 }
 // What happens after the spark: a front that spreads from the place and does its one thing to all it reaches.
 function burst(s,a,n,dt){
  const b=n.boon,d=BOON[b.kind],t=s.time-b.at,front=t*(b.kind==='mend'?11:b.kind==='pulse'?13:5);
  if(t>d.time){b.st='spent';return}
  if(b.kind==='mend'){for(const e of [...s.units,...s.buildings])if(e.team===0&&e.hp>0&&e.hp<e.maxHp&&!e.convoy&&D(e,n)<Math.min(front,d.r))b.hit+=Blaze.mend(s,e,e.maxHp*(e.kind==='building'?.13:.2)*dt,null,true);return}
  if(b.kind==='pulse'){for(const e of [...s.units,...s.buildings])if(e.team===1&&e.hp>0&&!(e.joltAt>=b.at)&&D(e,n)<Math.min(front,d.r)&&Blaze.jolt(s,e,9.5,n))b.hit++;return}
  // Fuel runs along the ground in three rings.
  const ring=Math.min(3,Math.floor(t/.5));
  for(;b.ring==null||b.ring<ring;){b.ring=(b.ring??-1)+1;const c=b.ring,m=[1,7,12,17][c];for(let i=0;i<m;i++){const w=i/m*Math.PI*2+c*.4,q=c*1.62;Blaze.kindle(s,n.x+Math.cos(w)*q,n.y+Math.sin(w)*q,{r:1.05,life:11-c*.6,power:13,team:0,army:'legion'})}b.hit=Math.max(b.hit,foes(s,n,d.r).length)}
 }
 function places(s,a,dt){
  for(const n of s.nodes||[]){
   const b=n.boon;if(!b)continue;
   if(b.st==='fired'){burst(s,a,n,dt);continue}
   if(b.st==='spent')continue;
   if(n.owner!==0){if(b.st==='ready')b.st='idle';continue}
   if(b.st==='idle'){b.st='ready';b.at=s.time;a.cue('weldstart',n);if(b.kind==='mend')say(a,'mend.ready')}
   if(s.time-b.at>1.5&&due(s,n))fire(s,a,n);
  }
 }

 // ---- The four situations --------------------------------------------------
 const scale=(s,list)=>{const l=list.split(' ');return s.difficulty==='easy'&&l.length>2?l.slice(0,-1):s.difficulty==='hard'?[...l,'rifle']:l};
 const march=(u,p)=>{u.hold=false;u.order={kind:'attackmove',x:p.x,y:p.y};u.path=[];u.repath=0;return u};
 const crowd=(s,a,list,team,p,army)=>list.map((t,i)=>{const q=a.free(p.x+i%3*1.3-1.3,p.y+Math.floor(i/3)*1.3)||p;return a.unit(t,team,q.x,q.y,army)});
 const near=(s,p,r)=>s.units.filter(u=>u.team===0&&u.hp>0&&!u.convoy&&foot(u)&&D(u,p)<r);
 const REPAIR=50;
 const DEF={
  hold:{mission:'beachhead',
   due:s=>s.mission.frontline.phase>=1&&s.time-s.mission.frontline.phaseAt>11,
   begin(s,a,m){
    const f=s.foothold||{x:22,y:36},p=a.free(f.x-1.5,f.y+1)||f,n=m.n;n.x=p.x;n.y=p.y;
    const t=a.unit('harvester',0,p.x,p.y);t.convoy=true;t.hold=true;t.maxHp=760;t.hp=270;t.cargo=0;t.stalled=true;n.truck=t.id;
    const q=a.free(p.x+1.5,p.y+.9)||p,w=a.unit('engineer',0,q.x,q.y);w.convoy=true;w.hold=true;n.mir=w.id;n.done=0;
    say(a,'hold.call');
   },
   tick(s,a,m,dt){
    const n=m.n,t=a.entity(n.truck),w=a.entity(n.mir),army=a.army(),go=s.time-m.at;
    if(m.stage===0){
     // The clock starts when help has come. Nobody waits for ever.
     if(near(s,n,6.5).length>=2||go>85){m.stage=1;n.t0=s.time;n.foes=[];wave(1);say(a,'hold.'+(army==='spectre'||army==='legion'?army:'dawn'),'warning');a.cue('horn')}
     else if(!alive(t))end(s,a,m,'lost');return;
    }
    if(m.stage===1){
     if(!alive(t)){end(s,a,m,'lost');return}
     const time=s.time-n.t0;if(time>24&&n.waves<2)wave(2);
     // Under fire nobody can weld.
     if(s.time-(t.heatAt??-9)>1.1){n.done=Math.min(REPAIR,n.done+dt*(alive(w)?1:.6));Blaze.mend(s,t,9.6*dt,alive(w)?w:null,true)}
     if(army==='legion')for(const id of n.foes){const u=a.entity(id);if(alive(u)&&!u.mode&&u.post&&D(u,u.post)<1.2){u.order=null;u.hold=true;u.entrenched=true;a.drill(u)}}
     if(n.done>=REPAIR){if(alive(w)){w.evacuated=true;w.hp=0}t.stalled=false;t.hold=false;t.speed*=1.2;t.order={kind:'move',x:5,y:39};t.path=[];n.left=s.time;s.credits+=600;s.earned+=600;s.effects.push({kind:'income',x:t.x,y:t.y,amount:600,life:2,max:2});end(s,a,m,'won')}
    }
    function wave(i){
     n.waves=i;const from=a.free(41,i===1?23:27)||{x:41,y:25};
     if(army==='legion'){const at=i===1?{x:n.x+6,y:n.y-3}:{x:n.x+1,y:n.y-7};crowd(s,a,scale(s,i===1?'rifle rifle rocket rifle':'rifle rocket'),1,i===1?from:{x:30,y:20},'dawn').forEach((u,j)=>{const q=a.free(at.x+j%2*1.5,at.y+(j>>1)*1.5)||at;u.post={x:q.x,y:q.y};march(u,u.post);n.foes.push(u.id)});return}
     // As many as it takes to make a plain firefight a losing one: counted from those who have come to defend the truck.
     const p=clamp(s.units.reduce((v,u)=>v+(u.team===0&&u.hp>0&&!u.convoy&&D(u,n)<10&&a.armed(u.type)?foot(u)?1:2:0),0),3,14)*({easy:.42,hard:.7}[s.difficulty]||.66)*(army==='spectre'?s.difficulty==='hard'?.6:.46:1)*(i===1?1:army==='spectre'?1:1.15),
      cast=army==='spectre'?['tank','scout','scout','tank','rifle']:['rifle','rifle','rocket','rifle','scout'],list=[];
     for(let v=0;v<p||list.length<(army==='spectre'?2:3);)list.push(cast[list.length%5]),v+=cast[(list.length-1)%5]==='tank'?2:1;
     for(const u of crowd(s,a,list,1,from)){march(u,n);n.foes.push(u.id)}
    }
   },
   after(s,a,m){const t=a.entity(m.n.truck);if(alive(t)&&(D(t,{x:5,y:39})<2.5||s.time-m.n.left>26)){t.evacuated=true;t.hp=0}}
  },
  aim:{mission:'blackout',
   due:s=>s.mission.frontline.phase===2,
   begin(s,a,m){const n=m.n;n.t0=s.time;n.ours=crowd(s,a,['rifle','rifle','rifle','rocket'],0,{x:59,y:30},'spectre').map(u=>u.id);a.deliver(n.ours.map(a.entity));n.node=place(s,a,'pulse',65,36).id;n.column=[];say(a,'aim.call')},
   tick(s,a,m){
    const n=m.n,t=s.time-n.t0;
    if(m.stage===0&&t>17){m.stage=1;const u=crowd(s,a,['tank'],1,{x:73,y:8})[0];u.maxHp=u.hp=Math.round(u.maxHp*({easy:1.05,hard:1.7}[s.difficulty]||1.35));u.heavy=true;n.heavy=u.id;march(u,{x:59,y:34});say(a,'aim.tank','warning');a.cue('horn')}
    if(m.stage===1&&(t>46||t>22&&!alive(a.entity(n.heavy)))){m.stage=2;n.t2=s.time;say(a,'pulse.call')}
    if(m.stage===2&&s.time-n.t2>19){m.stage=3;n.column=crowd(s,a,scale(s,'scout scout tank'),1,{x:78,y:39}).map(u=>{march(u,{x:66,y:37});u.waypoints=[{kind:'attackmove',x:61,y:41}];return u.id});a.cue('horn')}
    if(!n.lift&&t>=LIFT){n.lift=1;say(a,'aim.lift')}
    if(m.stage===3&&(boon(s,'pulse')?.boon.st==='spent'||n.column.every(id=>!alive(a.entity(id)))))end(s,a,m,'won');
   }},
  mend:{mission:'iron_line',
   due:s=>s.time>34,
   begin(s,a,m){const c=s.nodes.find(n=>n.id===s.mission.director?.cache);if(!c){end(s,a,m,'none');return}c.boon={kind:'mend',st:'idle',at:0,hit:0};c.name=name('mend');m.n.node=c.id;say(a,'mend.call')},
   tick(s,a,m){if(boon(s,'mend')?.boon.st==='spent')end(s,a,m,'won')}},
  storm:{mission:'zero_protocol',
   due:s=>s.mission.frontline.phase===1&&s.time-s.mission.frontline.phaseAt>7,
   begin(s,a,m){
    const n=m.n,c=s.mission.director?.positions?.command||{x:37,y:8};
    n.ours=crowd(s,a,['rifle','rifle','torch','rifle','rocket','rifle'],0,{x:c.x+1,y:c.y+10},'legion').map(u=>u.id);
    n.foes=crowd(s,a,scale(s,'rifle rifle rocket rifle'),1,{x:52,y:22},'dawn').map(u=>{u.hold=true;u.opGarrison=true;u.entrenched=true;u.face=Math.PI;a.drill(u);return u.id});
    n.node=place(s,a,'blaze',57,23).id;n.column=[];say(a,'storm.call');
   },
   tick(s,a,m){
    const n=m.n,b=boon(s,'blaze');
    if(m.stage===0&&(n.foes.filter(id=>alive(a.entity(id))).length<=1||b?.owner===0)){m.stage=1;n.t1=s.time;say(a,'blaze.call')}
    if(m.stage===1&&b?.owner===0){n.t2??=s.time;if(s.time-n.t2>7){m.stage=2;n.column=crowd(s,a,scale(s,'rifle rifle rocket rifle scout rocket'),1,{x:71,y:20}).map(u=>march(u,b).id);a.cue('horn')}}
    if(m.stage===2&&(b.boon.st==='spent'||n.column.every(id=>!alive(a.entity(id)))))end(s,a,m,'won');
   }}
 };
 const LIFT=88,STAGES={hold:1,aim:3,mend:0,storm:2};
 function start(s,a,id){const m=s.moment={v:1,id,stage:0,at:s.time,res:null,n:{}};DEF[id].begin(s,a,m);if(!m.res){if(!s.lesson)Lesson.begin(s,'m-'+id,a.lesson);a.look?.()}}
 function end(s,a,m,res){if(m.res)return;m.res=res;m.over=s.time;if(res==='lost'||res==='won'&&m.id==='hold')say(a,m.id+'.'+res,res==='lost'?'warning':'command')}
 function tick(s,dt,a){
  if(!s.mission?.frontline||s.over)return;places(s,a,dt);
  const m=s.moment;if(m){const d=DEF[m.id];if(!m.res)d.tick?.(s,a,m,dt);else if(m.res==='won')d.after?.(s,a,m);return}
  const id=Object.keys(DEF).find(i=>DEF[i].mission===s.mission.id);if(id&&s.fresh23&&DEF[id].due(s))start(s,a,id);
 }
 // Nobody can leave mission 02 before the transport has come.
 const gate=s=>s.moment?.id==='aim'?Math.max(0,LIFT-(s.time-s.moment.n.t0)):0;
 const clock=t=>Math.floor(t/60)+':'+String(Math.ceil(t%60)%60).padStart(2,'0');
 function status(s){
  const m=s.moment,out=[];
  if(m&&!m.res&&m.id==='hold')out.push(L('Вантажівка Мира: ','Myr’s truck: ','Грузовик Мира: ')+(m.stage?clock(REPAIR-m.n.done):L('чекає на прикриття','waits for cover','ждёт прикрытия')));
  if(gate(s)>0)out.push(L('Транспорт через ','Transport in ','Транспорт через ')+clock(gate(s)));
  for(const n of s.nodes||[])if(n.boon&&n.boon.st!=='spent')out.push(name(n.boon.kind)+': '+(n.boon.st==='idle'?n.boon.kind==='pulse'?L('вільна','free','свободна'):L('вільний','free','свободен'):n.boon.st==='ready'?L('заряджено ✓','charged ✓','заряжен ✓'):L('розряд!','discharge!','разряд!')));
  return out.join('\n');
 }
 function restore(s){
  const m=s.moment;if(s.fresh23!==true)delete s.fresh23;
  for(const n of s.nodes||[])if(n.boon){const b=n.boon;if(!BOON[b.kind]||!['idle','ready','fired','spent'].includes(b.st)||!num(b.at)||b.at>s.time+.1){delete n.boon;continue}if(!num(b.hit))b.hit=0;if(b.ring!=null&&!Number.isInteger(b.ring))delete b.ring;n.name=name(b.kind)}
  if(m==null){delete s.moment;return}
  const good=m.v===1&&DEF[m.id]&&DEF[m.id].mission===s.mission?.id&&Number.isInteger(m.stage)&&m.stage>=0&&m.stage<=STAGES[m.id]&&num(m.at)&&(m.res===null||['won','lost','none'].includes(m.res))&&m.n&&typeof m.n==='object'&&!Array.isArray(m.n)&&Object.values(m.n).every(v=>num(v)||Array.isArray(v)&&v.length<20&&v.every(Number.isInteger));
  if(!good)delete s.moment;
 }

 // ---- Cards ----------------------------------------------------------------
 const own=(o,ids)=>(ids||[]).map(o.a.entity).filter(u=>alive(u)&&u.team===0),them=(o,ids)=>(ids||[]).map(o.a.entity).filter(u=>alive(u)&&u.team===1);
 const mo=o=>o.s.moment||{n:{},stage:9,res:'none'},over=o=>!o.s.moment||!!o.s.moment.res;
 const red=(o,ids)=>them(o,ids).map(u=>({x:u.x,y:u.y,r:1,foe:true,label:''}));
 const ring=(o,kind,label)=>{const n=boon(o.s,kind);return n?[{x:n.x,y:n.y,r:BOON[kind].r*.5,label:label??name(kind).toUpperCase()}]:[]};
 const near0=o=>near(o.s,mo(o).n,6.5);
 Lesson.add('m-hold',{parts:3,title:()=>L('Прикрийте Мира','Cover Myr','Прикройте Мира'),steps:[
  {id:'come',part:1,look:o=>mo(o).n,text:()=>[L('Підведіть піхоту до вантажівки Мира.','Bring infantry to Myr’s truck.','Подведите пехоту к грузовику Мира.'),L('Ремонт почнеться, щойно двоє бійців стануть поруч. За нього дадуть 600 кредитів.','Repairs begin once two soldiers stand by it. Saving it brings 600 credits.','Ремонт начнётся, как только рядом встанут двое бойцов. За спасение дадут 600 кредитов.')],
   marks:o=>[{x:mo(o).n.x,y:mo(o).n.y,r:3,label:L('ВАНТАЖІВКА','THE TRUCK','ГРУЗОВИК')}],show:()=>{},done:o=>over(o)||mo(o).stage>=1},
  {id:'state',part:2,when:o=>!over(o),look:o=>mo(o).n,
   text:o=>o.army==='legion'?[L('Виберіть піхоту, натисніть '+k('j')+' і атакуйте окоп.','Select the infantry, press '+k('j')+' and attack the trench.','Выберите пехоту, нажмите '+k('j')+' и атакуйте окоп.'),L('З окопу вони дістають до вантажівки. У вогні окоп не тримається.','From the trench they can reach the truck. A trench does not last in flames.','Из окопа они достают до грузовика. В огне окоп не держится.')]
    :o.army==='spectre'?[L('Виберіть піхоту біля вантажівки й натисніть '+k('j')+'.','Select the infantry by the truck and press '+k('j')+'.','Выберите пехоту у грузовика и нажмите '+k('j')+'.'),L('Зафіксований приціл пробиває танк у лоб ще до того, як він вистрелить.','A fixed aim goes through the front of a tank before it can fire.','Зафиксированный прицел пробивает танк в лоб ещё до его выстрела.')]
    :[L('Виберіть піхоту біля вантажівки й натисніть '+k('j')+'.','Select the infantry by the truck and press '+k('j')+'.','Выберите пехоту у грузовика и нажмите '+k('j')+'.'),L('В окопі ті самі бійці витримають удвічі більше.','In a trench the same soldiers hold out twice as long.','В окопе те же бойцы выдержат вдвое больше.')],
   marks:o=>o.army==='legion'&&them(o,mo(o).n.foes).length?red(o,mo(o).n.foes):near0(o).slice(0,8).map((u,i)=>({x:u.x,y:u.y,r:.8,label:i?'':k('j')})),hot:()=>['special'],
   show:o=>o.a.select(near(o.s,mo(o).n,9).map(u=>u.id)),bar:o=>(mo(o).n.done||0)/REPAIR,
   done:o=>over(o)||near(o.s,mo(o).n,10).filter(u=>u.mode).length>=2},
  {id:'fight',part:3,when:o=>!over(o),look:o=>mo(o).n,
   text:o=>[L('Тримайте проїзд, поки Мир лагодить.','Hold the pass while Myr works.','Держите проезд, пока Мир чинит.'),L('Залишилося ','Time left: ','Осталось ')+clock(REPAIR-(mo(o).n.done||0))+L('. Під обстрілом ремонт стоїть.','. Under fire the repairs stop.','. Под огнём ремонт стоит.')],
   marks:o=>red(o,mo(o).n.foes),bar:o=>(mo(o).n.done||0)/REPAIR,done:o=>over(o)},
  {id:'sum',part:3,quiet:true,calm:true,text:o=>[mo(o).res==='won'?Lesson.verdict(o.m,o.army):L('Вантажівку втрачено. Люди живі, місія триває.','The truck is lost. The people are alive, the mission goes on.','Грузовик потерян. Люди живы, миссия продолжается.'),L('Клавіша '+k('j')+' вирішує там, де вас менше.','The '+k('j')+' key decides where you are outnumbered.','Клавиша '+k('j')+' решает там, где вас меньше.')],done:o=>o.clock>8}]});
 Lesson.add('m-aim',{parts:3,title:()=>L('Стрільці Спектра','Marksmen of Spectre','Стрелки Спектра'),steps:[
  {id:'lock',part:1,look:o=>own(o,mo(o).n.ours)[0],text:()=>[L('Ведіть інженера до стрільців. Виберіть їх і натисніть '+k('j')+'.','Lead the engineer to the marksmen. Select them and press '+k('j')+'.','Ведите инженера к стрелкам. Выберите их и нажмите '+k('j')+'.'),L('Вони зафіксують приціл і пробиватимуть броню наскрізь. Після цього не рухайте їх.','They fix their aim and shoot straight through armour. Do not move them after that.','Они зафиксируют прицел и будут пробивать броню насквозь. После этого не двигайте их.')],
   marks:o=>own(o,mo(o).n.ours).map((u,i)=>({x:u.x,y:u.y,r:.8,label:i?'':k('j')})),hot:()=>['special'],show:o=>o.a.select(own(o,mo(o).n.ours).map(u=>u.id)),
   done:o=>{const l=own(o,mo(o).n.ours);return over(o)||!l.length||l.filter(u=>u.mode).length>=Math.min(3,l.length)||mo(o).stage>=2}},
  {id:'tank',part:2,when:o=>mo(o).stage<2,look:o=>them(o,[mo(o).n.heavy])[0],text:o=>[L('Важка машина йде дорогою з півночі. Тримайте стрільців на місці.','A heavy machine comes down the road from the north. Keep the marksmen where they are.','Тяжёлая машина идёт по дороге с севера. Держите стрелков на месте.'),L('Звичайні постріли від її лоба відскакують. Ці ні.','Ordinary shots bounce off its front. These do not.','Обычные выстрелы от её лба отскакивают. Эти нет.')],
   marks:o=>red(o,[mo(o).n.heavy]),bar:o=>{const u=them(o,[mo(o).n.heavy])[0];return u?1-u.hp/u.maxHp:0},done:o=>over(o)||mo(o).stage>=2},
  {id:'board',part:3,when:o=>!over(o),look:o=>boon(o.s,'pulse'),text:o=>boon(o.s,'pulse')?.owner===0?[L('Щитова ваша. Колона сама зайде в коло.','The switchboard is yours. The column will drive into the ring by itself.','Щитовая ваша. Колонна сама зайдёт в круг.'),L('Розряд зупинить усі їхні двигуни. Тоді бийте.','The discharge stops every engine they have. Then strike.','Разряд остановит все их двигатели. Тогда бейте.')]:[L('Поставте когось біля щитової, інженер упорається швидше.','Put someone by the switchboard, an engineer is quicker.','Поставьте кого-нибудь у щитовой, инженер справится быстрее.'),L('Зі сходу йде колона. Поки щитова вільна, зупинити її нічим.','A column is coming from the east. While the switchboard is free, nothing can stop it.','С востока идёт колонна. Пока щитовая свободна, остановить её нечем.')],
   marks:o=>[...ring(o,'pulse'),...red(o,mo(o).n.column)],bar:o=>{const n=boon(o.s,'pulse');return n&&n.owner!==0?n.progress||0:null},done:o=>over(o)},
  {id:'sum',part:3,quiet:true,calm:true,text:o=>[boon(o.s,'pulse')?.boon.hit?L('Розряд зупинив машин: ','Machines stopped by the discharge: ','Разряд остановил машин: ')+boon(o.s,'pulse').boon.hit+'.':L('Колону зупинено.','The column has been stopped.','Колонна остановлена.'),L('Виводьте інженера з архівом, щойно сяде транспорт.','Bring out the engineer with the archive as soon as the transport lands.','Выводите инженера с архивом, как только сядет транспорт.')],done:o=>o.clock>7}]});
 Lesson.add('m-mend',{parts:1,title:()=>L('Ремонтний вузол Світанку','Dawn’s repair hub','Ремонтный узел Рассвета'),steps:[
  {id:'take',part:1,look:o=>boon(o.s,'mend'),text:()=>[L('Поставте когось біля ремонтного вузла. Інженер займе його вдвічі швидше.','Put someone by the repair hub. An engineer takes it twice as fast.','Поставьте кого-нибудь у ремонтного узла. Инженер займёт его вдвое быстрее.'),L('Один раз за бій він відремонтує всю базу й армію навколо. Спрацює сам, коли стане важко.','Once per battle it repairs the whole base and the army around it. It goes off by itself when things get bad.','Один раз за бой он отремонтирует всю базу и армию вокруг. Сработает сам, когда станет тяжело.')],
   marks:o=>ring(o,'mend').map(m=>({...m,r:2.2})),bar:o=>{const n=boon(o.s,'mend');return n&&n.owner!==0?n.progress||0:null},done:o=>over(o)||boon(o.s,'mend')?.owner===0},
  {id:'sum',part:1,quiet:true,calm:true,text:()=>[L('Вузол заряджено.','The hub is charged.','Узел заряжен.'),L('Він чекає, поки база просяде. Не віддавайте його ворогові.','It waits until the base is in trouble. Do not let the enemy have it.','Он ждёт, пока базе станет плохо. Не отдавайте его врагу.')],done:o=>o.clock>7}]});
 Lesson.add('m-storm',{parts:3,title:()=>L('Люди Орлова','Orlov’s men','Люди Орлова'),steps:[
  {id:'set',part:1,look:o=>own(o,mo(o).n.ours)[0],text:()=>[L('Виберіть шістьох бійців Легіону й натисніть '+k('j')+'.','Select the six men of the Legion and press '+k('j')+'.','Выберите шестерых бойцов Легиона и нажмите '+k('j')+'.'),L('У штурмі вони біжать швидше й підпалюють землю під собою.','In a storm they run faster and set the ground on fire.','В штурме они бегут быстрее и поджигают землю под собой.')],
   marks:o=>own(o,mo(o).n.ours).map((u,i)=>({x:u.x,y:u.y,r:.8,label:i?'':k('j')})),hot:()=>['special'],show:o=>o.a.select(own(o,mo(o).n.ours).map(u=>u.id)),
   done:o=>{const l=own(o,mo(o).n.ours);return over(o)||!l.length||l.filter(u=>u.mode).length>=Math.min(3,l.length)||mo(o).stage>0}},
  {id:'burn',part:2,when:o=>mo(o).stage<1,look:()=>({x:51,y:23}),text:()=>[L('Тепер '+k('a')+' і клік по окопу в проході.','Now '+k('a')+' and a click on the trench in the gap.','Теперь '+k('a')+' и щелчок по окопу в проходе.'),L('Кулі мішки тримають, вогонь ні. Решту війська пускайте слідом.','The sandbags stop bullets, not fire. Send the rest of the army after them.','Мешки держат пули, но не огонь. Остальное войско пускайте следом.')],
   marks:o=>red(o,mo(o).n.foes),bar:o=>{const n=mo(o).n.foes||[];return 1-them(o,n).length/Math.max(1,n.length)},done:o=>over(o)||mo(o).stage>=1},
  {id:'depot',part:3,when:o=>!over(o),look:o=>boon(o.s,'blaze'),text:o=>boon(o.s,'blaze')?.owner===0?[L('Склад ваш. Відведіть військо за межу кола.','The depot is yours. Pull your troops out of the ring.','Склад ваш. Отведите войска за границу круга.'),L('Він спалахне, щойно їхня піхота зайде всередину.','It goes up as soon as their infantry is inside.','Он вспыхнет, как только их пехота войдёт внутрь.')]:[L('Займіть паливний склад за окопом.','Take the fuel depot behind the trench.','Займите топливный склад за окопом.'),L('Останній резерв піде саме через нього.','Their last reserve will come straight through it.','Последний резерв пойдёт именно через него.')],
   marks:o=>[...ring(o,'blaze'),...red(o,mo(o).n.column)],bar:o=>{const n=boon(o.s,'blaze');return n&&n.owner!==0?n.progress||0:null},done:o=>over(o)},
  {id:'sum',part:3,quiet:true,calm:true,text:o=>[boon(o.s,'blaze')?.boon.hit?L('У вогні опинилося ворогів: ','Enemies caught in the fire: ','В огне оказалось врагов: ')+boon(o.s,'blaze').boon.hit+'.':L('Резерв зупинено.','The reserve has been stopped.','Резерв остановлен.'),L('Дорога до комплексу відкрита.','The road to the complex is open.','Дорога к комплексу открыта.')],done:o=>o.clock>7}]});
 return {tick,status,gate,restore,lines,boon,BOON,DEF,start,get due(){return due}};
})();
