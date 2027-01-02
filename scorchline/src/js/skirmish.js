/* SCORCHLINE / Skirmish. Three ready battles and one of your own, a choice of map one can see, a difficulty that says what it
   changes, and a short code that gives a friend the same battle. Nothing here is a new rule of war: a preset only decides
   what stands on the map at the start, when the enemy comes, and what counts as a victory. */
window.Skirmish=(()=>{
 'use strict';
 const L=Echo.L,KEY='scorchline-clashes-v1',num=Number.isFinite,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const MAPS=['foundry','badlands','floodplain'],ARMIES=['dawn','legion','spectre'],LEVELS=['easy','normal','hard'],PRESETS=['quick','economy','defence','own'];
 const WAVES=10,HOLD=90,TALE=100;
 // What a preset puts on the table. `first` is the second of the first attack.
 const SET={
  quick:{start:'fortified',mode:'control',reserve:1500,credits:{easy:7000,normal:6000,hard:5000},first:{easy:80,normal:45,hard:30}},
  economy:{start:'mcv',mode:'assault',credits:{easy:12000,normal:10000,hard:8000},first:{easy:480,normal:400,hard:360},ore:1.6},
  defence:{start:'fortified',mode:'assault',credits:{easy:6500,normal:5500,hard:4800},first:{easy:120,normal:95,hard:75},guns:[['turret',14,30],['turret',17,34],['turret',13,39]]}
 };
 const words=()=>({
  quick:[L('Швидка гра','Quick battle','Быстрая игра'),L('8–12 хвилин','8–12 minutes','8–12 минут'),L('База вже стоїть. Хто першим утримає три вузли 90 секунд, той переміг.','The base already stands. Whoever holds three relays for 90 seconds first wins.','База уже стоит. Кто первым удержит три узла 90 секунд, тот победил.')],
  economy:[L('Економічна','Economy','Экономическая'),L('10–30 хвилин','10–30 minutes','10–30 минут'),L('Починаєте з одного комплексу й багатих кристалів. Перша атака не раніше 6-ї хвилини.','You start with one construction vehicle and rich crystals. No attack before minute 6.','Начинаете с одного комплекса и богатых кристаллов. Первая атака не раньше 6-й минуты.')],
  defence:[L('Оборона','Defence','Оборона'),L('12–16 хвилин','12–16 minutes','12–16 минут'),L('Відбийте 10 хвиль, кожна сильніша за попередню. Штаб має встояти.','Beat off 10 waves, each stronger than the last. The headquarters must stand.','Отбейте 10 волн, каждая сильнее предыдущей. Штаб должен устоять.')],
  own:[L('Своя гра','Your own rules','Своя игра'),L('без обмежень','no limits','без ограничений'),L('Самі обираєте старт і умову перемоги.','You choose the start and what wins.','Сами выбираете старт и условие победы.')]
 });
 const fields=()=>({
  foundry:[L('Заводський пояс','Foundry Belt','Заводской пояс'),L('Дороги й пагорби. Три рівні шляхи між базами, багато місць для засідки.','Roads and hills. Three equal ways between the bases, many places for an ambush.','Дороги и холмы. Три равных пути между базами, много мест для засады.')],
  badlands:[L('Випалені кар’єри','Scorched Quarries','Выжженные карьеры'),L('Відкрите плато. Можна зайти з будь-якого боку, сховатися важко.','An open plateau. Come from any side, there is little to hide behind.','Открытое плато. Можно зайти с любой стороны, спрятаться трудно.')],
  floodplain:[L('Затоплена низина','Drowned Lowlands','Затопленная низина'),L('Річка ділить поле: два мости, два броди. Хто тримає переправи, той тримає гру.','A river splits the field: two bridges, two fords. Who holds the crossings holds the game.','Река делит поле: два моста, два брода. Кто держит переправы, тот держит игру.')]
 });
 const armies=()=>({dawn:[L('Світанок','Dawn','Рассвет'),L('Міцна оборона, окопи, ремонт','Firm defence, trenches, repairs','Крепкая оборона, окопы, ремонт')],legion:[L('Легіон','Legion','Легион'),L('Натиск, вогонь, штурм','Pressure, fire, storm','Натиск, огонь, штурм')],spectre:[L('Спектр','Spectre','Спектр'),L('Дальність, точний постріл, глушіння','Range, precise shots, silence','Дальность, точный выстрел, глушение')]});
 const levels=()=>({
  easy:[L('Новобранець','Recruit','Новобранец'),L('Атаки на чверть менші й рідші. Ворог іде прямо, без ударів з орбіти.','Attacks are a quarter smaller and come less often. The enemy comes straight on, no orbital strikes.','Атаки на четверть меньше и реже. Враг идёт прямо, без ударов с орбиты.')],
  normal:[L('Командир','Commander','Командир'),L('Ворог добирає війська проти ваших, займає висоти, після 5-ї хвилини може вдарити з орбіти.','The enemy picks troops against yours, takes the heights and may strike from orbit after minute 5.','Враг подбирает войска против ваших, занимает высоты, после 5-й минуты может ударить с орбиты.')],
  hard:[L('Ветеран','Veteran','Ветеран'),L('Атаки на третину більші й частіші, з двох боків одразу. Кредитів на старті менше.','Attacks are a third larger and more frequent, from two sides at once. Fewer credits at the start.','Атаки на треть больше и чаще, с двух сторон сразу. Кредитов на старте меньше.')]
 });
 // ---- What the browser remembers -------------------------------------------
 const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return {}}};
 const write=v=>{try{localStorage.setItem(KEY,JSON.stringify(v))}catch{}};
 const inOr=(list,v,d)=>list.includes(v)?v:d;
 function tidy(c={}){
  const army=inOr(ARMIES,c.army,'dawn'),other=army==='legion'?'dawn':'legion';let rival=inOr(ARMIES,c.rival,other);if(rival===army)rival=other;
  return {preset:inOr(PRESETS,c.preset,'quick'),map:inOr(MAPS,c.map,'foundry'),army,rival,level:inOr(LEVELS,c.level,'normal'),start:inOr(['mcv','fortified'],c.start,'mcv'),mode:inOr(['assault','control'],c.mode,'assault'),seed:/^[0-9A-Z]{4}$/.test(c.seed||'')?c.seed:''};
 }
 const last=()=>tidy(read().last),remember=c=>{const v=read();v.last={...c,seed:''};write(v)};
 const slotOf=c=>c.preset==='own'?'':c.preset+'.'+c.map+'.'+c.level;
 const best=c=>{const t=read().best?.[slotOf(c)];return num(t)?t:null};
 // ---- The code: who, where, how hard, and a seed -----------------------------
 const DIGITS='23456789ABCDEFGHJKMNPQRSTVWXYZ',HEAD={Q:{preset:'quick'},E:{preset:'economy'},D:{preset:'defence'},A:{preset:'own',start:'mcv',mode:'assault'},C:{preset:'own',start:'mcv',mode:'control'},F:{preset:'own',start:'fortified',mode:'assault'},H:{preset:'own',start:'fortified',mode:'control'}};
 const M='FBW',R='DLS',G='123';
 const fresh=()=>Array.from({length:4},()=>DIGITS[Math.floor(Math.random()*DIGITS.length)]).join('');
 function encode(c){
  const head=Object.keys(HEAD).find(k=>{const h=HEAD[k];return h.preset===c.preset&&(h.preset!=='own'||h.start===c.start&&h.mode===c.mode)})||'Q';
  return head+M[MAPS.indexOf(c.map)]+R[ARMIES.indexOf(c.rival)]+G[LEVELS.indexOf(c.level)]+'-'+c.seed;
 }
 function decode(text){
  const t=String(text||'').toUpperCase().replace(/[^0-9A-Z]/g,''),m=/^([QEDACFH])([FBW])([DLS])([123])([0-9A-Z]{4})$/.exec(t);if(!m)return null;
  return {start:'mcv',mode:'assault',...HEAD[m[1]],map:MAPS[M.indexOf(m[2])],rival:ARMIES[R.indexOf(m[3])],level:LEVELS[G.indexOf(m[4])],seed:m[5]};
 }
 const hash=t=>{let h=2166136261;for(const c of t)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h||1};
 // ---- On the field ----------------------------------------------------------
 const of=s=>s?.skirmish?.v===1?s.skirmish:null;
 const siege=s=>of(s)?.preset==='defence',race=s=>of(s)?.preset==='quick'&&s.mode==='control';
 function apply(s,c,api){
  s.skirmish={v:1,preset:c.preset,code:encode(c),seed:c.seed,foe:0,held:false,rush:0};s.seed=hash(c.seed+c.map)%1000003;
  const p=SET[c.preset];if(!p)return;
  s.mode=p.mode;s.credits=p.credits[c.level];s.nextWave=p.first[c.level];if(p.reserve)s.enemyReserve+=p.reserve;
  if(p.ore)for(let i=0;i<s.resource.length;i++)if(s.resource[i]>0)s.resource[i]*=p.ore;
  for(const [t,x,y]of p.guns||[])api.build(t,x,y);
 }
 // A building game leaves time to build: the pauses between the attacks are longer and the enemy's own money comes a little slower.
 const calm=s=>of(s)?.preset==='economy'?{easy:1.9,normal:1.7,hard:1.45}[s.difficulty]:1;
 const press=s=>of(s)?.preset==='economy'?{easy:.75,normal:.84,hard:1}[s.difficulty]:1;
 const purse=s=>of(s)?.preset==='economy'?{easy:.7,normal:.8,hard:1}[s.difficulty]:1;
 // Strength of one wave of the siege, and the pause after it.
 // In the race for the relays the enemy refills its army up to a limit and does not pile up behind the three points.
 const LIMIT={easy:11,normal:17,hard:28},troops=s=>s.units.filter(u=>u.team===1&&u.hp>0&&!u.convoy&&u.type!=='harvester'&&u.type!=='engineer').length;
 const force=s=>race(s)?clamp(Math.min(LIMIT[s.difficulty]-troops(s),Math.round((3.4+s.wave*.5)*{easy:.65,normal:1,hard:1.25}[s.difficulty])),0,12):clamp(Math.round((3.2+s.wave*1.35)*{easy:.7,normal:1,hard:1.25}[s.difficulty]),3,24);
 const pause=s=>(race(s)?{easy:88,normal:68,hard:54}:{easy:84,normal:72,hard:62})[s.difficulty];
 // In the quick battle the enemy wants the same three relays: first those that are yours, then the free ones, then it stands guard.
 const main=s=>s.nodes.filter(n=>!n.frontier);
 function prize(s,seat){
  const d=n=>seat?Math.hypot(n.x-seat.x,n.y-seat.y):0,worth=n=>n.owner===0?0:n.owner===1?2:1;
  const n=main(s).sort((a,b)=>worth(a)-worth(b)||(worth(a)===2?d(b)-d(a):d(a)-d(b))||a.id-b.id)[0];return n?{x:n.x,y:n.y,goal:'relay'}:null;
 }
 function marched(s,ids){const q=of(s);if(!siege(s))return;if(s.wave>=WAVES){q.last=ids.slice(0,60);q.at=s.time;s.nextWave=1e9}}
 function tick(s,dt,api){
  const q=of(s);if(!q||s.over)return;
  if(s.mode==='control'&&q.preset==='quick'){
   const n=s.nodes.filter(v=>!v.frontier&&v.owner===1).length,was=q.foe;q.foe=n===3?Math.min(HOLD,q.foe+dt):Math.max(0,q.foe-dt*2);
   if(q.foe>0&&was===0||was<HOLD/2&&q.foe>=HOLD/2)api.warn(was===0?L('Ворог тримає всі три вузли. Відбийте хоча б один!','The enemy holds all three relays. Take one back!','Враг держит все три узла. Отбейте хотя бы один!'):L('Половина відліку ворога минула','Half of the enemy countdown is gone','Половина отсчёта врага прошла'));
   if(q.foe>=HOLD)api.finish(false);
   // Three relays in one hand call the other hand at once.
   const all=main(s).every(v=>v.owner===0);
   if(all&&!q.held&&s.time>(q.rush||0)){q.rush=s.time+40;if(s.nextWave>s.time+4)s.nextWave=s.time+4;api.warn(L('Усі три вузли ваші. Ворог іде їх відбивати!','All three relays are yours. The enemy is coming to take them back!','Все три узла ваши. Враг идёт их отбивать!'))}
   q.held=all;
  }
  if(siege(s)&&q.last&&(!q.last.some(id=>api.entity(id)?.hp>0)||s.time-q.at>TALE))api.finish(true);
 }
 const mmss=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 function goal(s){
  const q=of(s);if(!q)return '';const next=Math.max(0,s.nextWave-s.time),mine=s.nodes.filter(n=>!n.frontier&&n.owner===0).length,foe=s.nodes.filter(n=>!n.frontier&&n.owner===1).length;
  if(q.preset==='quick')return q.foe>0?L('Ворог тримає всі вузли: ','The enemy holds every relay: ','Враг держит все узлы: ')+Math.floor(q.foe)+' / '+HOLD+L(' с',' s',' с'):s.controlHold>0?L('Тримайте три вузли: ','Hold the three relays: ','Держите три узла: ')+Math.floor(s.controlHold)+' / '+HOLD+L(' с',' s',' с'):L('Захопіть три вузли. Ваші: ','Take the three relays. Yours: ','Захватите три узла. Ваши: ')+mine+L(', ворожі: ',', enemy: ',', вражеские: ')+foe;
  if(q.preset==='defence')return q.last?L('Остання хвиля. Добийте її','The last wave. Finish it','Последняя волна. Добейте её'):L('Хвиля ','Wave ','Волна ')+s.wave+' / '+WAVES+L('. Наступна за ','. Next in ','. Следующая через ')+mmss(next);
  if(q.preset==='economy'&&s.wave===0&&next>0)return L('Розбудовуйтесь. Перша атака за ','Build up. First attack in ','Развивайтесь. Первая атака через ')+mmss(next);
  return '';
 }
 // ---- The end ---------------------------------------------------------------
 function result(s,won){
  const q=of(s);if(!q)return null;const c={...decode(q.code)},key=slotOf(c),v=read();let record=false;const old=v.best?.[key];
  if(won&&key&&(!num(old)||s.time<old)){v.best={...v.best||{},[key]:Math.round(s.time)};write(v);record=true}
  return {code:q.code,c,record,best:num(old)?Math.min(old,won?s.time:old):won?s.time:null,line:q.preset==='defence'&&!won?L('Відбито хвиль: ','Waves beaten off: ','Отбито волн: ')+Math.max(0,s.wave-1)+' / '+WAVES:''};
 }
 // Everything a friend needs, in words: the file, the browser, the code.
 function invite(s,won,title){
  const q=of(s),head=q?words()[q.preset][0]+' · '+fields()[s.theatre][0]+' · '+levels()[s.difficulty][0]:title;
  return 'Scorchline. '+head+'. '+(won?L('Перемога за ','Won in ','Победа за '):L('Тримався ','Held out for ','Продержался '))+mmss(s.time)+'.'+(q?'\n'+L('Код бою: ','Battle code: ','Код боя: ')+q.code:'')+'\n'+how();
 }
 const how=()=>L('Гра це один файл index.html. Відкрий його у Chrome, інтернет не потрібен. Меню → Сутичка → встав код бою.','The game is one file, index.html. Open it in Chrome, no internet needed. Menu → Skirmish → paste the battle code.','Игра это один файл index.html. Открой его в Chrome, интернет не нужен. Меню → Схватка → вставь код боя.');
 function restore(s){
  const q=s.skirmish;if(q==null){delete s.skirmish;return}
  const c=q.v===1&&!s.mission&&decode(q.code);if(!c||c.preset!==q.preset){delete s.skirmish;return}
  s.skirmish={v:1,preset:c.preset,code:encode(c),seed:c.seed,foe:num(q.foe)?clamp(q.foe,0,HOLD):0,held:q.held===true,rush:num(q.rush)?clamp(q.rush,0,s.time+40):0};
  if(siege(s)&&Array.isArray(q.last)){s.skirmish.last=q.last.filter(Number.isSafeInteger).slice(0,60);s.skirmish.at=num(q.at)?Math.min(q.at,s.time):s.time}
 }
 // ---- The page ---------------------------------------------------------------
 function page(view,el,api){
  let c=last();c.seed=fresh();view.classList.add('skirmish');
  const group=(id,title,list,key,draw)=>{
   const box=el('div',id,view);box.className='pick '+id;box.setAttribute('role','radiogroup');box.setAttribute('aria-label',title);el('h3','',box,title);const row=el('div','',box);
   for(const k of list){const b=el('button',id+'-'+k,row);b.type='button';b.setAttribute('role','radio');draw(b,k);b.onclick=()=>{c[key]=k;if(key==='army'&&c.rival===k)c.rival=k==='legion'?'dawn':'legion';if(key==='rival'&&c.army===k)c.army=k==='dawn'?'legion':'dawn';c.seed=fresh();paint()};
    b.onkeydown=e=>{const d=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0;if(!d)return;e.preventDefault();const n=list[(list.indexOf(k)+d+list.length)%list.length];const t=document.getElementById(id+'-'+n);t.click();t.focus()}}
   return box;
  };
  const P=words(),F=fields(),A=armies(),D=levels();
  group('preset',L('Яка гра','What kind of game','Какая игра'),PRESETS,'preset',(b,k)=>{el('strong','',b,P[k][0]);el('em','',b,P[k][1]);el('span','',b,P[k][2]);el('small','',b).className='best'});
  group('field',L('Де','Where','Где'),MAPS,'map',(b,k)=>{const i=el('img','',b);i.src=api.picture(k);i.alt='';i.width=360;i.height=173;el('strong','',b,F[k][0]);el('span','',b,F[k][1])});
  const low=el('div','skirmishLow',view);
  const side=(id,title,key)=>low.append(group(id,title,ARMIES,key,(b,k)=>{b.dataset.army=k;el('strong','',b,A[k][0]);el('span','',b,A[k][1])}));
  side('mine',L('Ви','You','Вы'),'army');side('foe',L('Ворог','Enemy','Враг'),'rival');
  const hard=group('level',L('Складність','Difficulty','Сложность'),LEVELS,'level',(b,k)=>{el('strong','',b,D[k][0])});low.append(hard);const note=el('p','levelNote',hard);
  const own=el('div','ownRules',view);
  const pick=(key,title,list)=>{const f=el('label','',own,title),s=el('select','own-'+key,f);for(const [v,t]of list)s.add(new Option(t,v));s.value=c[key];s.onchange=()=>{c[key]=s.value;c.seed=fresh();paint()};return s};
  const pickStart=pick('start',L('Початок','Start','Начало'),[['mcv',L('Мобільний комплекс і 8 000 кредитів','Construction vehicle and 8,000 credits','Мобильный комплекс и 8 000 кредитов')],['fortified',L('Готова база','Base already built','Готовая база')]]),
   pickMode=pick('mode',L('Перемога','Victory','Победа'),[['assault',L('Розгромити базу','Destroy the base','Разгромить базу')],['control',L('Три вузли, 90 секунд','Three relays, 90 seconds','Три узла, 90 секунд')]]);
  const foot=el('div','skirmishGo',view),b=el('button','skirmishBegin',foot,L('До бою','Deploy','В бой')+'   ›');b.className='choice-line gold';
  const code=el('label','battleCode',foot);el('span','',code,L('Код бою. Той самий код дає другові той самий бій','Battle code. The same code gives a friend the same battle','Код боя. Тот же код даёт другу тот же бой'));const input=el('input','battleCodeInput',code);input.maxLength=12;input.spellcheck=false;input.autocomplete='off';
  const copy=el('button','battleCopy',foot,L('Скопіювати','Copy','Скопировать'));copy.type='button';copy.onclick=()=>api.copy('Scorchline. '+L('Код бою: ','Battle code: ','Код боя: ')+encode(c)+'\n'+how(),copy);
  input.onchange=()=>{const q=decode(input.value);if(q){c={...c,...q};if(c.army===c.rival)c.army=ARMIES.find(a=>a!==c.rival);pickStart.value=c.start;pickMode.value=c.mode}else{input.value=encode(c);input.classList.remove('wrong');void input.offsetWidth;input.classList.add('wrong')}paint()};
  input.onfocus=()=>input.select();
  if(api.resume)api.resume(foot);
  function paint(){
   for(const [id,key]of [['preset','preset'],['field','map'],['mine','army'],['foe','rival'],['level','level']])for(const n of view.querySelectorAll('#'+id+' [role=radio]')){const on=n.id===id+'-'+c[key];n.setAttribute('aria-checked',on);n.tabIndex=on?0:-1}
   for(const k of PRESETS){const t=best({...c,preset:k});view.querySelector('#preset-'+k+' .best').textContent=t==null?'':L('Найкращий час ','Best time ','Лучшее время ')+mmss(t)}
   note.textContent=D[c.level][1];own.hidden=c.preset!=='own';input.value=encode(c);api.choose?.(c);
  }
  b.onclick=()=>{remember(c);api.play({...c})};paint();return b;
 }
 const label=()=>{const c=last();return read().last?words()[c.preset][0]+'   /   '+fields()[c.map][0]:L('3 готові режими   /   3 карти','3 ready modes   /   3 maps','3 готовых режима   /   3 карты')};
 return {PRESETS,MAPS,LEVELS,WAVES,HOLD,SET,tidy,last,remember,best,fresh,encode,decode,apply,calm,purse,press,siege,race,prize,force,pause,marched,tick,goal,result,invite,how,restore,page,label,words,fields,levels};
})();
