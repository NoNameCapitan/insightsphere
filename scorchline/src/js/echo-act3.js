
// Act III. Uses the shared theatre, tactical markers, archive and story slot.
(()=>{
'use strict';
const E=window.Echo,old={...E},C=window.AshCampaign,L=E.L;
const pick=(s)=>L(...s.split('|'));
E.chapter=pick('Позивний|Call sign|Позывной');
// Shared escort rule: drivers stop when enemies are close and no fighter covers them, and speed up under escort.
E.cover=(s,u)=>{
 let threat=false,cover=false;const far=u.waits?8.5:6.8;
 for(const v of s.units){
  if(v.hp<=0||v.evacuated||v.convoy||v.type==='gunship')continue;const d=Math.hypot(v.x-u.x,v.y-u.y);
  if(v.team===1){if(d<far)threat=true}else if(d<6.5&&!['engineer','mcv','harvester'].includes(v.type))cover=true;
  if(cover)break;
 }
 const was=!!u.waits;u.waits=threat&&!cover;u.speed=cover?1.36:1.13;
 if(u.waits&&!was){u.order=null;u.path=[];u.hold=true}
 return !u.waits;
};
// Extra state of missions 08-10. Checkpoints made before version 15 get it on the first tick.
const EXTRA=[()=>({see:0,seen:false}),()=>({lever:0,open:false}),()=>({mast:0,up:false,silent:0})];
const extra=d=>d.x??=EXTRA[d.i]();
const LOOK={x:60,y:84},LEVER={x:79,y:66},MAST={x:87,y:49},BATTERY=300,SILENCE=50;
const ops=[
 ['glass','badlands','Скляна пам’ять|Glass memory|Стеклянная память','Солончаки  /  Сектор 17|Salt flats  /  Sector 17|Солончаки  /  Сектор 17',
 'У записі з Вежі 9 Мір упізнає голос сестри. Рік тому вона зникла разом із потягом № 517. Три аварійні самописці досі передають частини її повідомлення.|Mir hears his sister on the Tower 9 tape. She vanished with train 517 a year ago. Three crash recorders still transmit pieces of her last message.|В записи с Башни 9 Мир узнаёт голос сестры. Год назад она исчезла с поездом № 517. Три самописца передают части её сообщения.',
 'Зчитайте будь-які два записи й поверніть трьох бійців на майданчик R.|Read any two tapes. Bring three units back to R.|Считайте две записи и верните трёх бойцов на площадку R.',
 'Утримайте запис 6 с без ворогів у радіусі 3 клітинок. Батарей самописців вистачить на 5 хв. З висоти H видно всі дозори.|Hold each tape for 6 s with no enemies within 3 tiles. The recorder batteries last 5 min. Hill H reveals every patrol.|Удержите запись 6 с без врагов в радиусе 3 клеток. Батарей самописцев хватит на 5 мин. С высоты H видны все дозоры.',
 '«Міре, я залишила світло». Під шумом рейок чути координати чотирьох машин із підробленими наказами.|“Mir, I left a light on.” Under the clatter of rails lie the coordinates of four trucks carrying forged orders.|«Мир, я оставила свет». Под стук рельсов слышны координаты четырёх машин с поддельными приказами.'],
 ['switchyard','floodplain','Стрілка 12|Switch 12|Стрелка 12','Заплава  /  Перехрестя|Floodplain  /  Junction|Пойма  /  Перекрёсток',
 'Хтось скеровує евакуаційні потяги на затоплену колію. Машини з копіями наказу вже вирушають до диспетчерів. На перехресті є один шанс їх зупинити.|Someone is diverting evacuation trains onto flooded tracks. Couriers are taking signed orders to the dispatchers. The junction is our only chance.|Эвакуационные поезда направляют на затопленный путь. Курьеры везут копии приказа диспетчерам. Нужно остановить их на перекрёстке.',
 'Знищте 3 із 4 кур’єрів, перш ніж вони дістануться воріт.|Stop 3 of 4 couriers before they reach the gates.|Уничтожьте 3 из 4 курьеров до ворот.',
 'Дві дороги сходяться в точці X. Друга втеча означає поразку. Утримайте стрілку K 8 с, і решта кур’єрів піде однією дорогою.|Both roads meet at X. Two escapes end the mission. Hold switch K for 8 s and the remaining couriers take a single road.|Две дороги сходятся в точке X. Два побега означают поражение. Удержите стрелку K 8 с, и остальные курьеры пойдут одной дорогой.',
 'Водій віддав оригінал. Орлов підписав його вже після евакуації. Тепер залишається передати справжній маршрут.|A driver gave us the original. Orlov signed it after the evacuation. Now we must broadcast the real route.|Водитель отдал оригинал. Орлов подписал его после эвакуации. Осталось передать настоящий маршрут.'],
 ['firstlight','foundry','Перше світло|First light|Первый свет','Ливарня  /  Нульова колія|Foundry  /  Track zero|Литейная  /  Нулевой путь',
 'Локомотиви чекають на сигнал. Поки диспетчерська слухає старий наказ, Лада тримає стрілку вручну. Більше хвилини вона не витримає під вогнем після початку передачі.|The engines are waiting. While dispatch obeys the old order, Lada holds the switch by hand. Once the broadcast begins she can hold for a minute under fire.|Локомотивы ждут. Пока диспетчерская слушает старый приказ, Лада держит стрелку вручную. После начала передачи ей нужно продержаться минуту.',
 'Передайте маршрут із точки S. Захистіть штаб. Втрата сигналу ставить передачу на паузу.|Transmit from S. Protect HQ. Losing the signal pauses progress.|Передайте маршрут из точки S. Защитите штаб. Потеря сигнала ставит передачу на паузу.',
 'Тримайте бійця біля S. 50 с тиші поспіль — і канал закриють. Глушник коштує 15 с передачі, щогла H на висоті прискорює її в півтора раза.|Keep a unit at S. 50 s of silence in a row closes the channel. Each jammer costs 15 s, mast H on the hill speeds the broadcast by half.|Держите бойца у S. 50 с тишины подряд — и канал закроют. Глушитель стоит 15 с передачи, мачта H на высоте ускоряет её в полтора раза.',
 'На світанку поїзд 517 нарешті прибув. На підніжці стояла Лада з ліхтарем. Мір уперше за рік вимкнув приймач.|Train 517 finally arrived at dawn. Lada stood on the step holding a lamp. For the first time in a year, Mir switched off his receiver.|На рассвете поезд 517 наконец прибыл. На подножке стояла Лада с фонарём. Мир впервые за год выключил приёмник.']
];
ops.forEach(([id,theatre,...text],i)=>{
 const [name,region,brief,goal,intel,debrief]=text.map(pick);
 C.missions.push({id,theatre,name,region,brief,goal,intel,debrief,label:region,type:'echo',duration:String(i+8).padStart(2,'0')+'  /  '+['2–5','2–3','2–6'][i]+' '+pick('хв|min|мин'),credits:i===2?5500:0,radio:[],tint:['dust','ash','industrial'][i]})
});
const unlocked=C.unlocked;C.unlocked=i=>i===7||unlocked(i);
const first=E.lines.length;
[
 [1,'Вона завжди стукала так у двері. Два короткі, один довгий.|That was her knock. Two short, one long.|Так она стучала в дверь. Два коротких, один длинный.'],
 [0,'Є перша плівка. Дозор розвертається до вас.|One tape secured. Patrol turning your way.|Есть первая запись. Дозор идёт к вам.'],
 [1,'Це Лада. Вона жива! Назад до R, я зведу записи.|It’s Lada. She’s alive! Back to R. I’ll splice the tapes.|Это Лада. Она жива! Назад к R, я сведу записи.'],
 [0,'Стрілка 12. Ставте заслін на перехресті X.|Switch 12. Block junction X.|Стрелка 12. Перекройте перекрёсток X.'],
 [2,'Не відкривайте пакети. Це наказ.|Do not open the dispatches. That is an order.|Не вскрывайте пакеты. Это приказ.'],
 [1,'Один прорвався. Далі без помилок.|One slipped through. No more mistakes.|Один прорвался. Дальше без ошибок.'],
 [1,'Я бачу її ліхтар. Передавач на схід від штабу.|I see her lantern. The transmitter is east of HQ.|Вижу её фонарь. Передатчик к востоку от штаба.'],
 [0,'Передача пішла. Тримайте колію!|We’re live. Hold the line!|Передача пошла. Держите путь!'],
 [1,'Вони заглушили канал. Відтисніть їх від антени.|Signal jammed. Clear the antenna.|Канал заглушён. Очистите антенну.']
].forEach(([k,text])=>E.lines.push([k,pick(text)]));
const routes=[[[86,61],[67,60],[49,61]],[[67,79],[67,60],[67,42]]];
const len=(u,p)=>Math.hypot(u.x-p.x,u.y-p.y),alive=e=>e&&e.hp>0;
const point=([x,y])=>({x,y});
function road(s,a,points){
 for(let k=1;k<points.length;k++){
  const [x,y]=points[k-1],[xx,yy]=points[k],n=Math.ceil(Math.hypot(xx-x,yy-y));
  for(let j=0;j<=n;j++){
   const cx=Math.round(x+(xx-x)*j/n),cy=Math.round(y+(yy-y)*j/n);
   a.clear(cx,cy,1);
   if(s.surfaces)s.surfaces[cy*s.mapSize+cx]=2;
  }
 }
}
E.setup=(s,a)=>{
 if(s.mission.index<7)return old.setup(s,a);
 const i=s.mission.index-7,d=s.mission.echo={third:true,v:1,i,phase:0,history:[],marks:[],cars:[],saved:[],picked:[],clock:0,elapsed:0,sent:0,escaped:0,next:16,progress:[0,0,0]};
 const [x,y]=[[54,79],[49,82],[58,46]][i];s.mission.start={x,y};s.classic=false;s.nextWave=1e9;s.weather=185;
 const mark=(x,y,label)=>{a.clear(x,y,2);d.marks.push({x,y,label});s.scans.push({x,y,radius:3,life:1e8})};
 const post=(x,y,types)=>types.split(' ').forEach((t,j)=>{
  const u=a.unit(t,1,x+j%3*1.3,y+Math.floor(j/3)*1.4);u.post={x:u.x,y:u.y}
 });
 a.clear(x,y,5);
 if(!i){
  mark(66,72,'A');mark(55,60,'B');mark(77,84,'C');mark(x,y,'R');
  road(s,a,[[54,79],[66,72],[55,60],[54,79],[77,84],[66,72]]);
  a.clear(LOOK.x,LOOK.y,2);post(61,85,'rifle rifle');post(67,70,'rocket scout rifle');post(54,58,'tank rifle rocket');post(78,82,'tank hover rifle');
 }else if(i===1){
  for(const route of routes)road(s,a,route);
  road(s,a,[[49,82],[67,60]]);mark(67,60,'X');mark(49,61,'I');mark(67,42,'II');
  a.clear(LEVER.x,LEVER.y,2.5);s.scans.push({...LEVER,radius:3,life:1e8});post(80,67,'rifle rocket rifle');post(72,62,'scout rocket rifle');post(65,67,'rifle rocket');
 }else{
  road(s,a,[[58,46],[73,46],[78,34],[89,45],[78,59],[73,46]]);
  mark(73,46,'S');a.clear(MAST.x,MAST.y,2.5);s.scans.push({...MAST,radius:3,life:1e8});
  for(const [t,dx,dy]of [['hq',0,0],['refinery',0,8],['turret',4,4],['factory',-4,0],['barracks',-4,4],['power',0,4],['power',-4,-4],['radar',0,-4]])a.building(t,0,x+dx,y+dy);
  a.unit('harvester',0,x+2,y+9);
  a.clear(x+5,y+10,3);
  for(let b=55;b<=57;b++)for(let c=62;c<=65;c++){
   s.resource[b*s.mapSize+c]=950;s.crystals.push({x:c,y:b,k:.5});
  }
  for(const [j,k] of [[78,34],[78,59]]){
   mark(j,k,'J'+d.marks.length);d.marks.at(-1).id=a.building('power',1,j,k).id;post(j+2,k+2,'tank rocket scout')
  }
  post(74,44,'tank rifle rocket scout');post(87,45,'artillery tank hover');
 }
 const group=['tank tank scout hover rocket rocket rifle rifle mech','tank tank tank mech rocket rocket scout hover rifle artillery','tank tank tank rocket rocket scout mech mech artillery rifle rifle engineer'][i];
 group.split(' ').forEach((t,k)=>{const u=a.unit(t,0,x+3+k%4*1.25,y-2+Math.floor(k/4)*1.25);if(k<6)a.select(u.id)});
};
const progress=(s,route)=>{ScorchPacks.emit('objective',{time:s.time,id:s.mission.id,phase:1,route});Front.note(s,'goal')};
function duration(d,a){return 60+15*d.marks.slice(1).filter(p=>{const b=a.entity(p.id);return alive(b)&&b.team===1}).length}
function call(d,a,n){
 const id=first+n;if(d.history.includes(id))return;
 d.history.push(id);const [k,text]=E.lines[id];a.voice(C.characters[k].name,text,id)
}
// Lines added later sit at the end of the list, so older checkpoints keep their numbering.
function tell(d,a,n){
 const id=E.ext+n;if(d.history.includes(id))return;
 d.history.push(id);const [k,text]=E.lines[id];a.voice(C.characters[k].name,text,id)
}
// Confirmations of a step already won; listed in echo-act4.js.
function note(d,a,n){const id=E.more+n;if(d.history.includes(id))return;d.history.push(id);const [k,text]=E.lines[id];a.voice(C.characters[k].name,text,id)}
function raid(s,a,x,y,p,types){
 const list=types.split(' ');
 if(s.difficulty==='hard')list.push('rocket');else if(s.difficulty==='easy')list.pop();
 list.forEach((type,k)=>{const q=a.free(x+k%3,y+Math.floor(k/3));if(q){const u=a.spawn(type,1,q.x,q.y);u.order={kind:'attackmove',x:p.x,y:p.y}}});
 a.alarm(p);s.wave++;
}
E.tick=(s,a,dt)=>{
 const d=s.mission.echo;if(!d.third)return old.tick(s,a,dt);
 const M=d.marks,ours=s.units.filter(u=>!u.team&&alive(u)&&!u.evacuated),fight=ours.filter(u=>!['harvester','mcv','engineer','gunship'].includes(u.type));
 const n=p=>fight.filter(u=>len(u,p)<=3).length,clear=p=>n(p)>0&&!s.units.some(u=>u.team===1&&alive(u)&&len(u,p)<=3);
 const X=extra(d);
 if(s.time>1)call(d,a,d.i*3);
 if(d.i!==2&&fight.length<(d.i?1:3))return -1;
 if(!d.i){
  if(!X.seen){
   if(clear(LOOK)){X.see+=dt;if(X.see>=4){X.seen=true;for(const p of M.slice(0,3))s.scans.push({x:p.x,y:p.y,radius:8,life:1e8});tell(d,a,0);progress(s,'hill')}}else X.see=Math.max(0,X.see-dt);
  }
  if(d.picked.length===2){if(s.time-(X.second??=s.time)>9)note(d,a,0);return n(M[3])>=3?1:0}
  if(s.time>=BATTERY){d.why='battery';return -1}
  if(s.time>BATTERY-60)tell(d,a,1);
  for(let j=0;j<3;j++)if(!d.picked.includes(j)&&clear(M[j])){
   d.progress[j]+=dt;
   if(d.progress[j]>=6){
    d.picked.push(j);call(d,a,d.picked.length);progress(s,'tape');
    if(d.picked.length===1)raid(s,a,76,64,M[j],'hover scout rocket');
    else {d.phase=1;a.alarm(M[3]);return 0}
   }
  }
 }else if(d.i===1){
  if(!X.open&&d.sent<4){
   if(clear(LEVER)){X.lever+=dt;if(X.lever>=8){X.open=true;tell(d,a,2);progress(s,'switch')}}else X.lever=Math.max(0,X.lever-dt);
  }
  if(s.time>=d.next&&d.sent<4){
   const lane=X.open?0:d.sent%2,p=point(routes[lane][0]),u=a.spawn('harvester',1,p.x,p.y);
   u.convoy=true;u.lane=lane;u.leg=1;u.speed=1.22;
   d.cars.push(u.id);d.sent++;d.next+=29;
   raid(s,a,p.x+1,p.y+1,M[0],d.sent<3?'scout rifle':'hover rocket tank');
   if(d.sent===2)call(d,a,4);
  }
  for(const id of d.cars){
   if(d.saved.includes(id))continue;
   const u=a.entity(id);
   if(!alive(u)){d.saved.push(id);progress(s,'courier');const n=d.saved.length-d.escaped;if(n<3)note(d,a,n);continue}
   let p=point(routes[u.lane][u.leg]);
   if(len(u,p)<1.65){
    if(u.leg===2){u.evacuated=true;u.hp=0;d.saved.push(id);d.escaped++;call(d,a,5);continue}
    u.leg++;p=point(routes[u.lane][2]);u.order=null;
   }
   if(!u.order)u.order={kind:'move',...p};
  }
  if(d.saved.length-d.escaped>=3)return 1;
  if(d.escaped>=2||s.time>=180)return -1;
 }else{
  if(!s.buildings.some(b=>b.team===0&&b.type==='hq'&&alive(b)))return -1;
  if(clear(M[0])){
   if(!d.phase){d.phase=1;call(d,a,7);d.next=4}
   d.clock+=dt*(X.up?1.5:1);X.silent=0;
  }else if(d.phase){
   call(d,a,8);X.silent+=dt;if(X.silent>SILENCE-20)tell(d,a,4);
   if(X.silent>=SILENCE){d.why='silence';return -1}
  }
  if(!X.up){if(clear(MAST)){X.mast+=dt;if(X.mast>=6){X.up=true;d.next=Math.max(d.next,d.clock+18);tell(d,a,3);progress(s,'mast')}}else X.mast=Math.max(0,X.mast-dt)}
  else if(s.units.some(u=>u.team===1&&alive(u)&&u.type!=='gunship'&&len(u,MAST)<2.2)&&!clear(MAST)){X.up=false;X.mast=0}
  {const need=duration(d,a);if(X.need==null)X.need=need;else if(need<X.need){X.need=need;note(d,a,3)}if(d.clock>=need*.5)note(d,a,4)}
  if(d.clock>=duration(d,a))return 1;
  if(!fight.length&&d.phase)for(const v of s.units)if(v.team===1&&alive(v)&&!v.order&&len(v,M[0])<9){v.hold=false;v.order={kind:'attackmove',...s.mission.start}}

  if(d.phase&&d.next<=d.clock){
   const [x,y]=[[89,45],[82,32],[81,59]][d.sent%3];
   raid(s,a,x,y,M[0],d.sent%2?'tank rocket hover':'tank rifle scout rocket');d.sent++;d.next=d.clock+(s.difficulty==='hard'?14:16)*(X.up?1.5:1); // the mast shortens the broadcast, not the pause between raids
  }
 }
 return 0;
};
E.marks=(s,a)=>{
 const d=s.mission.echo;if(!d.third)return old.marks(s,a);
 const X=extra(d);
 if(!d.i)return d.phase?[d.marks[3]]:(X.seen?[]:[{...LOOK,label:'H '+Math.floor(X.see)+'/4'}]).concat(d.marks.slice(0,3).filter((p,j)=>!d.picked.includes(j)).map(p=>({...p,label:p.label+'  '+Math.min(6,Math.floor(d.progress[d.marks.indexOf(p)]))+'/6'})));
 if(d.i===1)return [...d.cars.filter(id=>!d.saved.includes(id)).map(a.entity).filter(alive).map(u=>({x:u.x,y:u.y,id:u.id,label:'517  →  '+(u.lane?'II':'I'),focus:true})),...d.marks,...(X.open||d.sent>3?[]:[{...LEVER,label:'K '+Math.floor(X.lever)+'/8'}])];
 return [...d.marks.filter(p=>!p.id||alive(a.entity(p.id))&&a.entity(p.id).team===1),{...MAST,label:X.up?'H ×1.5':'H '+Math.floor(X.mast)+'/6'}];
};
const clock=t=>{t=Math.max(0,Math.ceil(t));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
E.status=(s,a)=>{
 const d=s.mission.echo;if(!d.third)return old.status(s,a);
 if(!d.i)return d.phase?pick('На майданчик R|Return to R|На площадку R')+'  '+s.units.filter(u=>!u.team&&alive(u)&&len(u,d.marks[3])<=3).length+'/3':pick('Записи|Tapes|Записи')+'  '+d.picked.length+'/2   ·   '+pick('Батарея|Battery|Батарея')+' '+clock(BATTERY-s.time);
 if(d.i===1)return pick('Зупинено|Stopped|Остановлено')+' '+(d.saved.length-d.escaped)+'/3   ·   '+pick('Втекли|Escaped|Ушли')+' '+d.escaped+'/2  ·  '+Math.ceil(180-s.time)+' '+pick('с|s|с');
 const X=extra(d);return pick('Передача|Broadcast|Передача')+'  '+Math.floor(d.clock)+' / '+duration(d,a)+' '+pick('с|s|с')+(X.up?'  ·  ×1.5':'')+(d.phase&&X.silent>4?'  ·  '+pick('ТИША|SILENCE|ТИШИНА')+' '+Math.ceil(SILENCE-X.silent)+' '+pick('с|s|с'):'');
};
E.result=(d,won)=>!d.third?old.result(d,won):won?C.missions[d.i+7].debrief:d.why==='battery'?pick('Батареї самописців сіли. Почніть із двох найближчих записів.|The recorder batteries died. Start with the two nearest tapes.|Батареи самописцев сели. Начните с двух ближайших записей.'):d.why==='silence'?pick('Канал мовчав надто довго, і диспетчери його закрили. Не лишайте точку S.|The channel was silent too long and dispatch closed it. Do not leave S.|Канал молчал слишком долго, и диспетчеры его закрыли. Не оставляйте точку S.'):pick(['Для евакуації потрібно троє.|Three units needed to extract.|Для эвакуации нужны трое.','Перехоплення зірвано. Займіть точку X раніше.|Interception failed. Get to X sooner.|Перехват сорван. Займите X раньше.','Втрачено штаб.|HQ lost.|Штаб потерян.'][d.i]);
E.validate=(m,s)=>{
 if(m.index<7&&!m.echo?.third)return old.validate(m,s);
 const d=m.echo;
 if(!d?.third||d.v!==1||!Number.isInteger(d.i)||m.index!==7+d.i||ops[d.i]?.[0]!==m.id||![0,1].includes(d.phase)||
 !['clock','sent','next','escaped'].every(k=>Number.isFinite(d[k])&&d[k]>=0)||
 !['cars','saved','picked','history'].every(k=>Array.isArray(d[k])&&d[k].length<=16&&d[k].every(Number.isSafeInteger))||
 d.x!=null&&(typeof d.x!=='object'||Object.values(d.x).some(v=>typeof v!=='boolean'&&!(Number.isFinite(v)&&v>=0)))||
 !Array.isArray(d.progress)||d.progress.length!==3||d.progress.some(x=>!Number.isFinite(x)||x<0)||
 !Array.isArray(d.marks)||d.marks.length!==(d.i?3:4)||d.marks.some(p=>!Number.isFinite(p.x+p.y)||typeof p.label!=='string')||
 d.history.some(id=>!E.lines[id])||d.cars.some(id=>{const u=s.units.find(v=>v.id===id);return u&&(!routes[u.lane]||![1,2].includes(u.leg))}))throw Error('Invalid act III checkpoint');
};
})();

