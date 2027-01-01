/* SCORCHLINE / Lesson. Learning by doing: one sentence what to do, one sentence why, a mark on the field and on the panel.
   A step ends when the thing is done on the battlefield, never by a «next» button. What a step measured (fire taken by a
   trench, ground cleared by flames, hits that went through) is counted by the battle itself and shown with real numbers.
   The same card carries the key moments of the first missions. Progress lives in the save; what has been learnt, in the browser. */
window.Lesson=(()=>{
 'use strict';
 const L=Echo.L,KEY='scorchline-lessons-v1',SETS={},SLOW=15;
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),num=Number.isFinite,round=Math.round;
 const meter=()=>({took:0,would:0,hits:0,fire:0,gun:0,holes:0,bit:0,dug:0});
 const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return {}}};
 const known=id=>read()[id]===1;
 function learn(id){const v=read();v[id]=1;try{localStorage.setItem(KEY,JSON.stringify(v))}catch{}}
 function forget(){try{localStorage.removeItem(KEY)}catch{}}
 const keep=s=>set(s)?.keep||[];
 const set=s=>s?.lesson?SETS[s.lesson.id]:null,step=s=>set(s)?.steps[s.lesson.step]||null;
 // What a step may look at and touch.
 function view(s,a){
  const l=s.lesson;return {s,a,l,n:l.n,m:l.m,army:a.army(),clock:s.time-l.at,
   own:f=>s.units.filter(u=>u.team===0&&u.hp>0&&!u.convoy&&(!f||f(u))),
   foot:()=>s.units.filter(u=>u.team===0&&u.hp>0&&!u.convoy&&Drill.modeOf(u)&&u.type!=='longshot'),
   army_:()=>s.units.filter(u=>u.team===0&&u.hp>0&&!u.convoy&&!['harvester','engineer','mcv'].includes(u.type)),
   foes:()=>(l.n.foes||[]).map(a.entity).filter(u=>u&&u.hp>0&&u.team===1)};
 }
 function begin(s,id,a,n={}){
  if(!SETS[id])return false;s.lesson={v:1,id,step:-1,at:s.time,n,m:meter()};advance(s,a);return true;
 }
 function advance(s,a){
  const l=s.lesson,def=set(s);
  for(l.step++;l.step<def.steps.length&&def.steps[l.step].when&&!def.steps[l.step].when(view(s,a));l.step++);
  l.at=s.time;const now=def.steps[l.step];if(!now)return end(s,a,true);
  const o=view(s,a);now.enter?.(o);const say=now.say?.(o);if(say)a.say(...say);if(now.look){const p=now.look(o);if(p)a.look(p.x,p.y)}
 }
 function end(s,a,done){const def=set(s),id=s.lesson?.id,o=s.lesson&&view(s,a);s.lesson=null;if(!def)return;if(done)learn(id);def.end?.(o,done);a.after?.()}
 function skip(s,a){const def=set(s);if(!def)return;def.drop?.(view(s,a));learn(s.lesson.id);end(s,a,false)}
 function tick(s,a){
  const now=step(s);if(!now){if(s.lesson)s.lesson=null;return}
  const o=view(s,a);now.tick?.(o);if(!s.lesson)return;
  if(now.done(o)){if(!now.quiet)a.cue('ready');s.lesson.good=s.time;advance(s,a)}
 }
 // Called for every hit. `guard` is what the parapet let through, `tag` what the armour said.
 function hurt(s,e,from,a,guard,tag,pierce){
  const m=s.lesson?.m;if(!m||!from||!(a>0))return;
  if(e.team===0&&guard<1&&Drill.dug(e)){m.took+=a;m.would+=a/guard;m.hits++}
  else if(e.team===1){if(from.type==='fire')m.fire+=a;else m.gun+=a;if(pierce&&from.team===0&&Drill.on(from,'lock')&&!Arms.foot(e.type)){m.holes++;m.bit+=a}}
 }
 function burnt(s,t){const m=s.lesson?.m;if(m&&t.team===1)m.dug++}
 // ---- What the card shows --------------------------------------------------
 function card(s,a){
  const now=step(s);if(!now)return null;const def=set(s),o=view(s,a),text=now.text(o),parts=def.parts||1;
  return {title:def.title(o),part:now.part||1,parts,name:now.name?.(o)||'',task:text[0],why:text[1]||'',bar:now.bar?clamp(now.bar(o)):null,slow:!now.calm&&o.clock>SLOW,last:!!now.calm,fresh:num(s.lesson.good)&&s.time-s.lesson.good<1.2,show:!!now.show};
 }
 const marks=(s,a)=>{const now=step(s);return now?.marks?now.marks(view(s,a)).filter(p=>p&&num(p.x+p.y)):[]};
 const hot=(s,a)=>{const now=step(s);return now?.hot?now.hot(view(s,a)).filter(Boolean):[]};
 function show(s,a){const now=step(s);if(!now)return;const o=view(s,a);now.show?.(o);const p=now.look?.(o)||marks(s,a)[0];if(p)a.look(p.x,p.y)}
 function restore(s){
  const l=s.lesson;if(l==null){delete s.lesson;return}
  const def=SETS[l.id];if(l.v!==1||!def||!Number.isInteger(l.step)||!def.steps[l.step]||!num(l.at)||!l.n||typeof l.n!=='object'||Array.isArray(l.n)){delete s.lesson;return}
  const m=meter();for(const k in m)if(num(l.m?.[k])&&l.m[k]>=0)m[k]=l.m[k];
  s.lesson={v:1,id:l.id,step:l.step,at:Math.min(l.at,s.time),n:l.n,m};
 }
 const add=(id,def)=>{SETS[id]=def};

 // ---- The first shift: base, crystals, column, one state of infantry --------
 const k=key=>Access.label(key),YARD={x:14,y:35},PASS={x:28,y:29},DEN={x:36,y:27},EAST={x:39,y:28};
 const V='volkova';
 const LINES={
  base:[V,'Спершу дах над кристалами. Ставте переробник на позначене місце.','First a roof over the crystals. Put the refinery on the marked ground.','Сначала крыша над кристаллами. Ставьте переработчик на отмеченное место.'],
  ore:[V,'Комбайн чекає наказу. Відправте його до кристалів.','The harvester waits for an order. Send it to the crystals.','Комбайн ждёт приказа. Отправьте его к кристаллам.'],
  tank:[V,'Гроші пішли. Тепер замовте танк.','The money is coming. Now order a tank.','Деньги пошли. Теперь закажите танк.'],
  column:[V,'Зберіть усіх і ведіть колоною до проїзду. Разом, не поодинці.','Gather everyone and bring them to the pass in one column. Together, not one by one.','Соберите всех и ведите колонной к проезду. Вместе, не поодиночке.'],
  dawn:[V,'Вони вже їдуть. Піхоті окопатися!','They are on their way. Infantry, dig in!','Они уже едут. Пехоте окопаться!'],
  legion:[V,'Вони засіли в окопі. Викуріть їх вогнем.','They sit in a trench. Burn them out.','Они засели в окопе. Выкурите их огнём.'],
  spectre:[V,'Дорогою йде важка броня. Зафіксуйте приціл і бийте наскрізь.','Heavy armour on the road. Fix your aim and shoot straight through it.','По дороге идёт тяжёлая броня. Зафиксируйте прицел и бейте насквозь.'],
  done:[V,'Бачите різницю? Запам’ятайте її. Зміна починається.','See the difference? Remember it. The shift begins.','Видите разницу? Запомните её. Смена начинается.']
 };
 const say=id=>{const [who,...t]=LINES[id];return [who,L(...t)]};
 const click=o=>o.a.scheme()==='modern'?L('правою кнопкою','right-click','правой кнопкой'):L('лівою кнопкою','left-click','левой кнопкой');
 const wounded=o=>o.foes().reduce((n,u)=>n+u.hp/u.maxHp,0),left=o=>1-wounded(o)/Math.max(1,o.n.total||1);
 const states={dawn:['окопатися','dig in','окопаться'],legion:['на штурм','storm','на штурм'],spectre:['зафіксувати приціл','fix the aim','зафиксировать прицел']};
 add('shift',{
  parts:4,keep:[[YARD.x,YARD.y,4.2],[DEN.x,DEN.y,2.4]],
  title:()=>L('Навчання','Training','Обучение'),
  steps:[
   {id:'place',part:1,name:()=>L('База','Base','База'),say:()=>say('base'),look:()=>({x:YARD.x+3,y:YARD.y-3}),
    text:()=>[L('Переробник готовий. Натисніть його картку, потім позначене місце.','The refinery is ready. Press its card, then the marked ground.','Переработчик готов. Нажмите его карточку, затем отмеченное место.'),L('Він перетворює кристали на кредити. Без нього база стоїть.','It turns crystals into credits. Without it the base stands still.','Он превращает кристаллы в кредиты. Без него база стоит.')],
    marks:()=>[{...YARD,r:2,label:L('ПЕРЕРОБНИК','REFINERY','ПЕРЕРАБОТЧИК')}],hot:o=>o.a.placing()?[]:o.a.tabNow()==='buildings'?['card:refinery']:['tab:buildings'],show:o=>o.a.tab('buildings'),
    done:o=>o.s.buildings.some(b=>b.team===0&&b.type==='refinery'&&b.hp>0),
    // The cart waits for the first order of its life.
    tick:()=>{}},
   {id:'mine',part:2,name:()=>L('Кристали','Crystals','Кристаллы'),say:()=>say('ore'),
    enter:o=>{const c=o.own(u=>u.type==='harvester')[0];if(c){c.order=null;c.hold=true;c.path=[];c.harvestTarget=null;o.n.cart=c.id}},
    look:o=>{const c=o.a.entity(o.n.cart);return c&&{x:(c.x+10)/2,y:(c.y+38)/2}},
    text:o=>[L('Виберіть комбайн, потім клацніть '+click(o)+' по кристалах.','Select the harvester, then '+click(o)+' the crystals.','Выберите комбайн, затем щёлкните '+click(o)+' по кристаллам.'),L('Далі він возитиме сам. Втратите його, втратите дохід.','From there it works alone. Lose it and you lose the income.','Дальше он возит сам. Потеряете его, потеряете доход.')],
    marks:o=>{const c=o.a.entity(o.n.cart);return c&&!o.a.selected(c.id)?[{x:c.x,y:c.y,r:1,label:L('КОМБАЙН','HARVESTER','КОМБАЙН')}]:[{x:10,y:38,r:2.6,label:L('КРИСТАЛИ','CRYSTALS','КРИСТАЛЛЫ')}]},
    show:o=>{if(o.n.cart)o.a.select([o.n.cart])},
    done:o=>{const c=o.own(u=>u.type==='harvester');return !c.length||c.some(u=>u.order?.kind==='harvest'||u.cargo>0)}},
   {id:'tank',part:2,name:()=>L('Кристали','Crystals','Кристаллы'),say:()=>say('tank'),
    enter:o=>{o.n.was=o.a.ordered('tank')},
    text:()=>[L('Відкрийте вкладку «Техніка» ('+k('v')+') і замовте танк.','Open the Vehicles tab ('+k('v')+') and order a tank.','Откройте вкладку «Техника» ('+k('v')+') и закажите танк.'),L('Кредити списуються, поки машина будується. Завод не має простоювати.','Credits are spent while the machine is being built. Never let the factory idle.','Кредиты списываются, пока машина строится. Завод не должен простаивать.')],
    hot:o=>o.a.tabNow()==='vehicles'?['card:tank']:['tab:vehicles'],show:o=>o.a.tab('vehicles'),
    done:o=>o.a.ordered('tank')>(o.n.was||0)},
   {id:'gather',part:3,name:()=>L('Колона','Column','Колонна'),say:()=>say('column'),look:()=>({x:21,y:25}),
    text:()=>[L('Натисніть '+k('f')+': вибрати всю армію.','Press '+k('f')+' to select the whole army.','Нажмите '+k('f')+': выбрать всю армию.'),L('Один наказ для всіх: швидкі підлаштуються під повільних.','One order for all: the fast ones keep pace with the slow.','Один приказ для всех: быстрые подстроятся под медленных.')],
    marks:o=>{const u=o.army_(),x=u.reduce((n,e)=>n+e.x,0)/u.length,y=u.reduce((n,e)=>n+e.y,0)/u.length;return u.length?[{x,y,r:3,label:k('f')}]:[]},
    show:o=>o.a.select(o.army_().map(u=>u.id)),hot:()=>['key:mobileAll'],
    done:o=>{const u=o.army_();return !u.length||u.filter(e=>o.a.selected(e.id)).length>=u.length*.7}},
   {id:'march',part:3,name:()=>L('Колона','Column','Колонна'),look:()=>({x:25,y:27}),
    text:o=>[L('Натисніть '+k('a')+', потім клацніть позначку на дорозі.','Press '+k('a')+', then click the mark on the road.','Нажмите '+k('a')+', затем щёлкните отметку на дороге.'),L('Атака на ходу: колона відповість, щойно побачить ворога. Поодинці машини гинуть.','Attack-move: the column answers the moment it sees the enemy. Alone, machines die.','Атака на ходу: колонна ответит, как только увидит врага. Поодиночке машины гибнут.')],
    marks:()=>[{...PASS,r:3,label:L('ПРОЇЗД','THE PASS','ПРОЕЗД')}],hot:o=>o.a.aiming()?[]:['order:orderAttack'],
    bar:o=>{const u=o.army_();return u.length?u.filter(e=>D(e,PASS)<5.5).length/u.length/.6:1},
    done:o=>{const u=o.army_();return !u.length||u.filter(e=>D(e,PASS)<5.5).length>=u.length*.6}},
   {id:'state',part:4,name:()=>L('Режим піхоти','Infantry state','Режим пехоты'),say:o=>say(o.army),look:o=>o.army==='legion'?{x:31,y:28}:{x:29,y:29},
    enter:o=>{
     if(o.foot().length<3)o.a.spawn(['rifle','rifle','rifle'],0,PASS.x-1,PASS.y);
     // Legion learns against men in a trench; the others wait for the blow.
     if(o.army==='legion'){o.n.foes=o.a.spawn(['rifle','rocket','rifle','rifle'],1,DEN.x,DEN.y,'dawn',u=>{u.hold=true;u.opGarrison=true});o.n.total=4;for(const id of o.n.foes)o.a.drill(id,DEN.x-4,DEN.y+2)}
    },
    text:o=>[o.army==='legion'?L('Натисніть '+k('j')+': піхота готова до штурму.','Press '+k('j')+': the infantry gets ready to storm.','Нажмите '+k('j')+': пехота готова к штурму.'):o.army==='spectre'?L('Натисніть '+k('j')+': піхота зафіксує приціл.','Press '+k('j')+': the infantry fixes its aim.','Нажмите '+k('j')+': пехота зафиксирует прицел.'):L('Натисніть '+k('j')+': піхота окопається.','Press '+k('j')+': the infantry digs in.','Нажмите '+k('j')+': пехота окопается.'),
     o.army==='legion'?L('На бігу вона підпалює землю. У вогні окоп не тримається.','On the run it sets the ground on fire. A trench does not last in flames.','На бегу она поджигает землю. В огне окоп не держится.'):o.army==='spectre'?L('Зафіксований постріл проходить крізь лобову броню. Рухатися не можна.','A fixed shot goes through frontal armour. They must not move.','Зафиксированный выстрел проходит сквозь лобовую броню. Двигаться нельзя.'):L('Окоп бере на себе вогонь спереду. Наказ руху знімає людей з місця.','The trench takes the fire from the front. A move order lifts the men out.','Окоп принимает огонь спереди. Приказ движения снимает людей с места.')],
    marks:o=>o.foot().slice(0,8).map((u,i)=>({x:u.x,y:u.y,r:.8,label:i?'':k('j')})),hot:()=>['special'],
    show:o=>o.a.select(o.foot().map(u=>u.id)),
    done:o=>{const f=o.foot();return f.length&&f.filter(u=>u.mode).length>=Math.min(3,f.length)||o.clock>4&&!f.length}},
   {id:'fight',part:4,name:()=>L('Режим піхоти','Infantry state','Режим пехоты'),
    enter:o=>{
     if(o.army!=='legion'){const list=o.army==='spectre'?['tank','tank']:['rifle','rifle','scout','rifle','rifle'];o.n.foes=o.a.spawn(list,1,EAST.x,EAST.y,null,u=>{u.order={kind:'attackmove',...PASS};u.watchRaider=true});o.n.total=list.length}
     o.a.cue('horn');
    },
    look:o=>o.army==='legion'?{x:32,y:27}:{x:31,y:29},
    text:o=>o.army==='legion'?[L('Тепер '+k('a')+' і клік по ворожому окопу.','Now '+k('a')+' and a click on the enemy trench.','Теперь '+k('a')+' и щелчок по вражескому окопу.'),L('Вони підуть бігом і закидають окоп вогнем.','They will go in at a run and throw fire into the trench.','Они пойдут бегом и забросают окоп огнём.')]
     :o.army==='spectre'?[L('Не рухайте піхоту. Вона сама візьме танк.','Do not move the infantry. It will take the tank itself.','Не двигайте пехоту. Она сама возьмёт танк.'),L('Кільце над бійцем показує, коли приціл готовий.','The ring over a soldier shows when the aim is ready.','Кольцо над бойцом показывает, когда прицел готов.')]
     :[L('Тримайте проїзд. Піхоту з окопів не виводьте.','Hold the pass. Leave the infantry in its trenches.','Держите проезд. Пехоту из окопов не выводите.'),L('Мішки з піском приймають кулі замість людей.','The sandbags take the bullets instead of the men.','Мешки с песком принимают пули вместо людей.')],
    marks:o=>o.foes().map(u=>({x:u.x,y:u.y,r:1,foe:true,label:''})),bar:left,
    done:o=>!o.foes().length||o.clock>70},
   {id:'sum',part:4,name:()=>L('Ось навіщо','This is why','Вот зачем'),say:()=>say('done'),quiet:true,calm:true,
    text:o=>[verdict(o.m,o.army),L('Ця клавіша працює в кожному бою. Починається зміна.','This key works in every battle. The shift begins.','Эта клавиша работает в каждом бою. Начинается смена.')],
    done:o=>o.clock>8.5}
  ],
  end:(o,done)=>o?.a.shift(done),
  // Whoever leaves early gets the plant all the same.
  drop:o=>{o.a.finishYard(YARD);for(const u of o.foes())u.hold=false;for(const u of o.own(u=>u.type==='harvester'))if(!u.order){u.hold=false;u.order={kind:'harvest',x:10,y:38}}}
 });
 // One plain sentence with the numbers this battle has just produced.
 function verdict(m,army){
  if(army==='dawn'||army==='dig'){const p=m.would>0?round(100*(1-m.took/m.would)):0;return p>0?L('Окоп прийняв '+p+'% вогню: '+round(m.took)+' шкоди замість '+round(m.would)+'.','The trench took '+p+'% of the fire: '+round(m.took)+' damage instead of '+round(m.would)+'.','Окоп принял '+p+'% огня: '+round(m.took)+' урона вместо '+round(m.would)+'.'):L('Вони не дійшли до окопів. Так теж можна.','They never reached the trenches. That works too.','Они не дошли до окопов. Так тоже можно.')}
  if(army==='legion'||army==='storm'){return m.dug||m.fire>0?L((m.dug?'Вогонь спалив окопів: '+m.dug+'. ':'')+'Без укриття вони не втримались.',(m.dug?'Trenches burnt out: '+m.dug+'. ':'')+'Without cover they could not hold.',(m.dug?'Огонь сжёг окопов: '+m.dug+'. ':'')+'Без укрытия они не удержались.'):L('Окоп узято. Наступного разу підпустіть вогонь ближче.','The trench is taken. Next time bring the fire closer.','Окоп взят. В следующий раз подведите огонь ближе.')}
  return m.holes?L('Пострілів наскрізь: '+m.holes+'. Рикошетів: 0. Броня втратила '+round(m.bit)+'.','Shots straight through: '+m.holes+'. Ricochets: 0. The armour lost '+round(m.bit)+'.','Выстрелов насквозь: '+m.holes+'. Рикошетов: 0. Броня потеряла '+round(m.bit)+'.'):L('Танк спинили раніше, ніж піхота встигла вистрілити.','The tank was stopped before the infantry fired.','Танк остановили раньше, чем пехота успела выстрелить.');
 }
 const lines=()=>Object.values(LINES).map(([who,...t])=>[who,L(...t)]);
 return {begin,keep,tick,skip,show,card,marks,hot,hurt,burnt,restore,known,learn,forget,add,verdict,lines,say,view,states,running:s=>!!set(s),YARD,PASS};
})();
