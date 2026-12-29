// Act IV. Three operations on one idea: the objective is physical, the way to it is yours.
// All mutable state lives in the story slot, exactly as in Act III.
(()=>{
'use strict';
const E=window.Echo,old={...E},C=window.AshCampaign,L=E.L,BASE=11;
const pick=s=>L(...s.split('|'));
E.chapter4=pick('Зворотний рейс|Return run|Обратный рейс');
const IDS=['hill73','low_water','return_run'];
const text=[
 ['Висота 73|Hill 73|Высота 73','Солончаки  /  Гребінь|Salt flats  /  The ridge|Солончаки  /  Гребень',
  'Імена оголосили на світанку. До полудня Легіон підняв батарею на висоту 73 і почав бити по станції. Лада не вимикає мікрофон: поки вона говорить, люди йдуть на голос.|The names were read at dawn. By noon the Legion had hauled a battery up Hill 73 and opened fire on the station. Lada keeps the microphone on: as long as she talks, people walk towards her voice.|Имена объявили на рассвете. К полудню Легион поднял батарею на высоту 73 и начал бить по станции. Лада не выключает микрофон: пока она говорит, люди идут на голос.',
  'Змусьте батарею замовкнути, поки станція ще стоїть.|Silence the battery while the station still stands.|Заставьте батарею замолчать, пока станция ещё стоит.',
  'Три шляхи: знищити гармати G, обидва реактори P або втримати гребінь H трьома бійцями 15 с. На вершині гармати вас не дістануть. Кожна знищена гармата послаблює обстріл і скорочує утримання на 3 с. Після першого удару ворог кидає туди резерв.|Three ways: destroy the guns G, both reactors P, or hold crest H with three fighters for 15 s. The guns cannot reach you at the very top. Every gun lost weakens the shelling and shortens the hold by 3 s. After your first blow the enemy sends a reserve there.|Три пути: уничтожить орудия G, оба реактора P или удержать гребень H тремя бойцами 15 с. На вершине орудия вас не достанут. Каждое потерянное орудие ослабляет обстрел и сокращает удержание на 3 с. После первого удара враг бросает туда резерв.',
  'Останній снаряд ліг за двадцять метрів від антени. Лада дочитала список і почала спочатку, для тих, хто щойно прийшов.|The last shell landed twenty metres from the mast. Lada finished the list and started again for those who had just arrived.|Последний снаряд лёг в двадцати метрах от антенны. Лада дочитала список и начала сначала для тех, кто только что пришёл.'],
 ['Низька вода|Low water|Низкая вода','Заплава  /  Укриття 4|Floodplain  /  Shelter 4|Пойма  /  Убежище 4',
  'Під станцією затопило укриття. Три реактори крутять помпи, грошей вистачить на один серйозний загін. Орлов уперше виходить на зв’язок сам і називає напрямок удару.|The shelter under the station is flooding. Three reactors drive the pumps and there is money for one proper squad. For the first time Orlov calls in himself and names the direction of the next attack.|Под станцией затопило убежище. Три реактора крутят помпы, денег хватит на один серьёзный отряд. Орлов впервые выходит на связь сам и называет направление удара.',
  'Відкачайте воду. Дві помпи мають працювати весь час.|Pump the shelter dry. Two pumps must keep running.|Откачайте воду. Две помпы должны работать всё время.',
  'Менше двох помп довше 20 с — поразка. Реактор можна відбудувати біля старого місця. Шлюз V на висоті (8 с) прискорює відкачування в півтора раза. Поки він закритий, з четвертої атаки ворог іде з двох боків.|Fewer than two pumps for 20 s means defeat. A reactor can be rebuilt near its old site. Sluice V on the hill (8 s) speeds pumping by half. While it stays shut, the enemy comes from two sides from the fourth attack on.|Меньше двух помп дольше 20 с — поражение. Реактор можно отстроить рядом со старым местом. Шлюз V на высоте (8 с) ускоряет откачку в полтора раза. Пока он закрыт, с четвёртой атаки враг идёт с двух сторон.',
  'Вода пішла о четвертій ранку. З укриття вивели сто двадцять людей. Орлов дослухав перекличку до кінця й не поклав трубку.|The water was gone by four in the morning. A hundred and twenty people walked out. Orlov listened to the whole roll call and did not hang up.|Вода ушла в четыре утра. Из убежища вывели сто двадцать человек. Орлов дослушал перекличку до конца и не положил трубку.'],
 ['Зворотний рейс|Return run|Обратный рейс','Ливарня  /  Західні ворота|Foundry  /  West gate|Литейная  /  Западные ворота',
  'Чотири машини везуть людей додому, назустріч фронту. На їхньому шляху ворота Легіону. Орлов знає, як вони зачиняються, і вперше каже, як їх відчинити.|Four trucks are taking people home, straight towards the front. The Legion gate stands in the way. Orlov knows how it locks, and for once he tells us how it opens.|Четыре машины везут людей домой, навстречу фронту. На пути ворота Легиона. Орлов знает, как они закрываются, и впервые говорит, как их открыть.',
  'Відчиніть ворота й доведіть 3 з 4 машин до R за 5 хвилин.|Open the gate and get 3 of 4 trucks to R within 5 minutes.|Откройте ворота и доведите 3 из 4 машин до R за 5 минут.',
  'Важіль L (10 с) — тихо, погоня мала, зате друга застава встигне підсилитися. Реактор P — застава гасне, погоня середня. Пролом у воротах W — швидко, але піднімає всіх. Без прикриття поруч водії зупиняються.|Lever L (10 s) is quiet and brings a small pursuit, but the second outpost has time to dig in. Reactor P blacks that outpost out and brings a fair pursuit. Breaching gate W is fast but wakes everyone. Drivers stop without cover nearby.|Рычаг L (10 с) — тихо, погоня мала, зато вторая застава успеет усилиться. Реактор P — застава гаснет, погоня средняя. Пролом в воротах W — быстро, но поднимает всех. Без прикрытия рядом водители останавливаются.',
  'Машини стали біля старої прохідної. Хтось увімкнув світло у вікні, потім ще в одному. Мір спитав Орлова, де той зараз. «Іду пішки, — відповів Орлов. — Тримайте ворота відчиненими».|The trucks stopped at the old checkpoint. Someone lit a window, then another. Mir asked Orlov where he was. “Walking,” said Orlov. “Keep the gate open.”|Машины встали у старой проходной. Кто-то зажёг свет в окне, потом ещё в одном. Мир спросил Орлова, где он сейчас. «Иду пешком, — ответил Орлов. — Держите ворота открытыми».']
];
text.forEach((t,i)=>{
 const [name,region,brief,goal,intel,debrief]=t.map(pick);
 C.missions.push({id:IDS[i],type:'echo',theatre:['badlands','floodplain','foundry'][i],tint:['dust','ash','industrial'][i],credits:[0,3200,0][i],radio:[],name,region,label:region,brief,goal,intel,debrief,
  duration:String(BASE+i+1)+'  /  '+['3–4','4–5','3–5'][i]+' '+pick('хв|min|мин')});
});
const unlocked=C.unlocked;C.unlocked=i=>i===BASE||unlocked(i);

// Extra lines for missions 08-11 (see tell() in echo-act3.js).
E.ext=E.lines.length;
[
 [0,'З висоти видно всі три дозори. Обирайте, кого обійти.|From here we see all three patrols. Pick the one to avoid.|С высоты видны все три дозора. Выбирайте, кого обойти.'],
 [1,'Батареї сідають. Хвилина, і записи зникнуть.|The batteries are dying. One minute and the tapes are gone.|Батареи садятся. Минута, и записи исчезнут.'],
 [0,'Стрілку переведено. Решта піде північною дорогою.|Switch thrown. The rest will take the northern road.|Стрелка переведена. Остальные пойдут северной дорогой.'],
 [1,'Щогла наша. Сигнал удвічі чистіший, передаємо швидше.|The mast is ours. The signal is clean, we can send faster.|Мачта наша. Сигнал чище, передаём быстрее.'],
 [1,'Ще трохи тиші, і диспетчери закриють канал!|A little more silence and dispatch will close the channel!|Ещё немного тишины, и диспетчеры закроют канал!'],
 [0,'Машини стали. Без прикриття водії не поїдуть.|The trucks have stopped. The drivers will not move without cover.|Машины встали. Без прикрытия водители не поедут.']
].forEach(([k,t])=>E.lines.push([k,pick(t)]));
const first=E.lines.length;
[
 // 12
 [1,'Станцію трясе, але антена стоїть. Лада читає далі.|The station is shaking but the mast holds. Lada keeps reading.|Станцию трясёт, но антенна стоит. Лада читает дальше.'],
 [0,'Одна гармата замовкла. Продовжуйте.|One gun is down. Keep going.|Одно орудие замолчало. Продолжайте.'],
 [1,'Реактор вибухнув. Вони заряджають удвічі довше.|That reactor is gone. They need twice as long to reload.|Реактор взорван. Они заряжают вдвое дольше.'],
 [0,'Ми на гребені. Стояти, поки обслуга не здасться.|We are on the crest. Stand until the crews give up.|Мы на гребне. Стоять, пока расчёты не сдадутся.'],
 [1,'Стеля пішла тріщинами. Ще кілька залпів, і станції не буде.|The roof is cracking. A few more salvoes and the station is gone.|Потолок пошёл трещинами. Ещё несколько залпов, и станции не будет.'],
 [0,'До батареї йде підмога зі сходу.|Reinforcements are heading for the battery from the east.|К батарее идёт подмога с востока.'],
 // 13
 [1,'Помпи працюють. Вода стоїть, але вже не піднімається.|The pumps are running. The water is high but no longer rising.|Помпы работают. Вода стоит, но уже не поднимается.'],
 [2,'Говорить Орлов. Колона зі сходу, долиною. Вірити чи ні — ваша справа.|Orlov here. A column from the east, through the valley. Believe me or not.|Говорит Орлов. Колонна с востока, долиной. Верить или нет — ваше дело.'],
 [2,'Тепер південь. Вони йдуть низом, повз воду.|South this time. They are coming low, along the water.|Теперь юг. Идут низом, вдоль воды.'],
 [2,'Захід. Я їх туди й посилав. Колись.|West. I used to send them that way myself.|Запад. Я сам их туда посылал. Когда-то.'],
 [1,'Шлюз відкрито. Вода падає на очах.|The sluice is open. The water is dropping fast.|Шлюз открыт. Вода падает на глазах.'],
 [1,'Помпу втрачено. Лишилося дві, далі відступати нікуди.|We lost a pump. Two left and no room for another mistake.|Помпа потеряна. Осталось две, отступать некуда.'],
 [1,'Помпи стоять! Відбудуйте реактор, у них двадцять секунд!|The pumps have stopped! Rebuild a reactor, they have twenty seconds!|Помпы стоят! Отстройте реактор, у них двадцать секунд!'],
 [0,'Половину відкачали. Чутно голоси.|Halfway there. We can hear voices.|Половину откачали. Слышны голоса.'],
 // 14
 [2,'Важіль на висоті, над воротами. Десять секунд, і вони самі роз’їдуться.|The lever is on the hill above the gate. Ten seconds and it opens by itself.|Рычаг на высоте, над воротами. Десять секунд, и они сами разъедутся.'],
 [0,'Ворота відчинено без пострілу. Рушаємо.|The gate opened without a shot. Moving out.|Ворота открыты без выстрела. Выдвигаемся.'],
 [1,'Реактор ліг. Друга застава теж без світла.|The reactor is down. The second outpost went dark as well.|Реактор лёг. Вторая застава тоже без света.'],
 [0,'Пролом є. Тепер про нас знають усі.|We have a breach. Now everybody knows we are here.|Пролом есть. Теперь о нас знают все.'],
 [0,'Машини стоять. Вони не поїдуть без прикриття.|The trucks have stopped. They will not move without cover.|Машины стоят. Без прикрытия они не поедут.'],
 [0,'Погоня ззаду. Лишіть комусь замикати колону.|Pursuit behind us. Leave someone to close the column.|Погоня сзади. Оставьте кого-то замыкать колонну.'],
 [1,'Втратили машину. Більше права на помилку немає.|We lost a truck. There is no margin left.|Потеряли машину. Больше права на ошибку нет.'],
 [1,'Перша машина вдома.|The first truck is home.|Первая машина дома.'],
 [2,'Хвилина. Далі я їх не втримаю.|One minute. After that I cannot hold them.|Минута. Дальше я их не удержу.']
].forEach(([k,t])=>E.lines.push([k,pick(t)]));

// Short confirmations added in 19.0. They stay at the end of the list, so older checkpoints keep their numbering.
const more=E.more=E.lines.length;
[
 // 08-11: 0..7
 [0,'Другий запис у нас. Виходимо.|Second tape secured. We are leaving.|Вторая запись у нас. Уходим.'],
 [0,'Першого кур’єра зупинено.|First courier stopped.|Первый курьер остановлен.'],
 [1,'Двох зупинено. Ще один, і потяги підуть правильною колією.|Two stopped. One more and the trains take the right track.|Двоих остановили. Ещё один, и поезда пойдут верным путём.'],
 [1,'Глушник вимкнено. Чую вас краще.|Jammer down. I hear you better now.|Глушилка отключена. Слышу вас лучше.'],
 [1,'Половину маршруту прийнято. Не змовкайте.|Half the route is through. Keep talking.|Половина маршрута принята. Не умолкайте.'],
 [0,'Половину дороги пройдено.|Halfway down the road.|Половина дороги пройдена.'],
 [0,'Атаку відбито. Лінія стоїть.|Attack beaten off. The line holds.|Атака отбита. Линия стоит.'],
 [1,'Помпу відновлено. Три з трьох.|The pump is back. Three out of three.|Помпа восстановлена. Три из трёх.'],
 // 12: 8..11
 [0,'Дві гармати мовчать. Лишилася одна.|Two guns silent. One to go.|Два орудия молчат. Осталось одно.'],
 [2,'Другий реактор ще працює, і резерв уже їде до нього.|The second reactor still runs, and their reserve is driving to it.|Второй реактор ещё работает, и резерв уже едет к нему.'],
 [0,'Половину часу вистояли. Обслуга відходить від гармат.|Halfway. The crews are leaving the guns.|Половину времени выстояли. Расчёты отходят от орудий.'],
 [2,'Вони йдуть зняти вас із гребеня. Не сходьте з місця.|They are coming to throw you off the crest. Stay where you are.|Они идут сбросить вас с гребня. Не сходите с места.'],
 // 13: 12..13
 [2,'Дві колони одразу. Вони знають, що шлюз закритий і ви прив’язані до помп.|Two columns at once. They know the sluice is shut and you are tied to the pumps.|Две колонны сразу. Они знают, что шлюз закрыт и вы привязаны к помпам.'],
 [0,'Три чверті. Перші вже виходять по сходах.|Three quarters. The first ones are on the stairs.|Три четверти. Первые уже выходят по лестнице.'],
 // 14: 14..17
 [0,'Колона пройшла ворота.|The column is through the gate.|Колонна прошла ворота.'],
 [0,'Погоню відбито.|Pursuit beaten off.|Погоня отбита.'],
 [1,'Другу заставу пройдено. Далі тільки дорога.|Past the second outpost. Nothing but road now.|Вторая застава позади. Дальше только дорога.'],
 [2,'Важіль тихий, але друга застава почула мотори. Там додали машин.|The lever is quiet, but the second outpost heard the engines. They have added vehicles.|Рычаг тихий, но вторая застава услышала моторы. Там добавили машин.']
].forEach(([k,t])=>E.lines.push([k,pick(t)]));
const near=(u,p,r)=>Math.hypot(u.x-p.x,u.y-p.y)<=r,alive=e=>!!e&&e.hp>0;
const mine=s=>IDS.includes(s.mission?.id);
const fighter=u=>u.team===0&&u.hp>0&&!u.convoy&&!u.evacuated&&!['engineer','mcv','gunship','harvester'].includes(u.type);
const S=()=>L('с','s','с');
function say(d,a,n,again=false){
 const k=first+n;if(!again&&d.history.includes(k))return;
 if(!d.history.includes(k))d.history.push(k);const [i,t]=E.lines[k];a.voice(C.characters[i].name,t,k);
}
const ok=(d,a,n,again=false)=>say(d,a,more-first+n,again);
// True once, when the last raider of the latest attack is gone.
function beaten(s,d){const n=s.units.reduce((n,u)=>n+(u.act4&&u.team===1&&u.hp>0?1:0),0),was=d.foes||0;d.foes=n;return was>1&&n===0}
// A point is held while our troops stand on it and no enemy soldier does.
function held(s,p,r,need){
 let n=0;for(const u of s.units){if(u.hp<=0||!near(u,p,r))continue;if(u.team===1&&u.type!=='gunship')return 0;if(fighter(u))n++}
 return n>=need?n:0;
}
function pave(s,a,points,w=1.5){
 for(let i=1;i<points.length;i++){
  const p=points[i-1],q=points[i],n=Math.ceil(Math.hypot(q.x-p.x,q.y-p.y));
  for(let j=0;j<=n;j++){const x=Math.round(p.x+(q.x-p.x)*j/n),y=Math.round(p.y+(q.y-p.y)*j/n);a.clear(x,y,w);if(s.surfaces)s.surfaces[y*s.mapSize+x]=2}
 }
}
const post=(a,x,y,types)=>types.split(' ').forEach((t,j)=>{const u=a.unit(t,1,x+j%3*1.4,y+Math.floor(j/3)*1.4);u.post={x:u.x,y:u.y}});
function squad(a,x,y,types,pickN=8){types.split(' ').forEach((t,j)=>{const u=a.unit(t,0,x+j%4*1.35,y+Math.floor(j/4)*1.4);if(j<pickN)a.select(u.id)})}
function raid(s,a,from,to,types,extra=true){
 const list=types.split(' ');
 if(s.difficulty==='hard'){if(extra)list.push('tank')}else if(s.difficulty==='easy')list.pop();
 list.forEach((t,k)=>{const q=a.free(from.x+k%3,from.y+Math.floor(k/3));if(!q)return;const u=a.spawn(t,1,q.x,q.y);u.order={kind:'attackmove',x:to.x,y:to.y};u.act4=true});
 s.wave++;a.alarm(from);
}
const step=(s,d,phase,route)=>{d.phase=phase;ScorchPacks.emit('objective',{time:s.time,id:s.mission.id,phase,route});Front.note(s,'goal')};

// ---- 12. Hill 73 --------------------------------------------------------
const HILL={start:{x:55,y:80},station:{x:49,y:75},crest:{x:84,y:76},guns:[{x:82,y:73},{x:87,y:75},{x:83,y:80}],power:[{x:70,y:88},{x:90,y:66}],relief:{x:97,y:80},need:d=>15-3*Math.min(2,d.lost||0)};
// Each way has one answer: the second reactor and the last guns get a reserve, the crest gets a counter-attack.
const ANSWER={power:['scout rocket',{x:97,y:72}],guns:['tank rocket',{x:97,y:80}],crest:['scout rifle rifle',{x:97,y:80}]};
const hill={
 setup(s,a,d){
  const h=HILL;a.clear(h.start.x,h.start.y,5);a.clear(h.station.x,h.station.y,3);a.clear(h.crest.x,h.crest.y,3);
  pave(s,a,[h.start,{x:66,y:78},{x:75,y:76},h.crest],1.6);pave(s,a,[{x:66,y:78},{x:69,y:67},{x:81,y:65},h.power[1]],1.5);pave(s,a,[{x:66,y:78},{x:70,y:88},{x:77,y:85},{x:83,y:80}],1.5);pave(s,a,[h.crest,h.relief],1.5);
  const b=a.building('lab',0,h.station.x,h.station.y);b.maxHp=b.hp=2400;b.offGrid=true;d.station=b.id;
  d.guns=h.guns.map(p=>{const g=a.building('turret',1,p.x,p.y);g.maxHp=g.hp=1700;return g.id});d.power=h.power.map(p=>a.building('power',1,p.x,p.y).id);
  const easy=s.difficulty==='easy';
  post(a,74,75,'tank rifle rocket');post(a,71,85,easy?'scout rifle rocket':'scout rifle rocket tank');post(a,88,68,easy?'hover rocket':'tank hover rocket');post(a,83,76,easy?'tank rifle rocket':s.difficulty==='hard'?'tank mech rifle rocket':'tank mech rocket');post(a,78,85,'rocket rifle scout');
  squad(a,h.start.x,h.start.y-2,'tank tank tank mech scout rocket rocket artillery artillery rifle rifle hover',9);
  for(const p of [...h.guns,...h.power,h.crest])s.scans.push({...p,radius:3.2,life:1e8});
  d.next=9;d.hold=0;d.relief=0;d.salvo=0;d.lost=0;
 },
 tick(s,a,d,dt){
  const h=HILL,station=a.entity(d.station),guns=d.guns.map(a.entity).filter(b=>alive(b)&&b.team===1),power=d.power.map(a.entity).filter(b=>alive(b)&&b.team===1);
  if(!alive(station)){d.fail='station';return -1}
  if(s.time>2)say(d,a,0);
  const reply=way=>{if(s.difficulty==='easy'||d.answer)return;d.answer=way;const [list,from]=ANSWER[way],to=way==='power'?power[0]:way==='guns'?guns[0]:h.crest;if(to)raid(s,a,from,to,way==='crest'&&s.difficulty!=='hard'?'scout rifle':list,false)};
  if(3-guns.length>d.lost){d.lost=3-guns.length;if(guns.length)d.lost>1?ok(d,a,8):say(d,a,1);step(s,d,d.phase,'gun');if(guns.length&&power.length>1)reply('guns')}
  if(power.length===1&&!d.history.includes(first+2)){say(d,a,2);step(s,d,d.phase,'reactor');reply('power')}
  if(d.answer==='power'&&d.answerAt==null)d.answerAt=s.time+4;if(d.answerAt&&s.time>=d.answerAt)ok(d,a,9);
  if(!guns.length){d.route='guns';return 1}
  if(!power.length){d.route='power';return 1}
  if(!s.units.some(fighter)){d.fail='army';return -1}
  if(held(s,h.crest,3.6,3)){const need=h.need(d);d.hold=Math.min(need,d.hold+dt);say(d,a,3);if(d.hold>=3&&!d.answer){reply('crest');if(d.answer)ok(d,a,11)}if(d.hold>=need*.5+2)ok(d,a,10);if(d.hold>=need){d.route='crest';return 1}}else d.hold=Math.max(0,d.hold-dt);
  if(station.hp<station.maxHp*.35)say(d,a,4);
  // Salvo. The remaining guns fire in turn; a lost reactor halves the rate.
  if(s.time>=d.next){
   const k=d.salvo++%guns.length,g=guns[k],x=station.x+Math.sin(d.salvo*2.1)*1.4,y=station.y+Math.cos(d.salvo*3.7)*1.4;
   g.attackAt=s.time;g.recoil=1;a.blast(g.x,g.y,.7);a.blast(x,y,1.5);a.crater(x,y,true);
   a.hit(station,{easy:42,normal:66,hard:78}[s.difficulty]||66,g);
   d.next=s.time+14/guns.length*(power.length<2?2:1);
  }
  if(d.relief<2&&s.time>=[80,165][d.relief]){d.relief++;say(d,a,5,true);raid(s,a,h.relief,h.crest,d.relief>1?'tank tank rocket rifle':'tank rocket rifle')}
  return 0;
 },
 marks(s,a,d){
  const v=[];d.guns.forEach((id,i)=>{const b=a.entity(id);if(alive(b)&&b.team===1)v.push({x:b.x,y:b.y,id,label:'G'+(i+1),focus:true})});
  d.power.forEach((id,i)=>{const b=a.entity(id);if(alive(b)&&b.team===1)v.push({x:b.x,y:b.y,id,label:'P'+(i+1),focus:true})});
  v.push({...HILL.crest,label:'H '+Math.floor(d.hold)+'/'+HILL.need(d),focus:true});
  const b=a.entity(d.station);if(alive(b))v.push({x:b.x,y:b.y,label:L('СТАНЦІЯ','STATION','СТАНЦИЯ')+' '+Math.ceil(b.hp/b.maxHp*100)+'%'});return v;
 },
 status(s,a,d){
  const n=l=>l.filter(id=>{const b=a.entity(id);return alive(b)&&b.team===1}).length,b=a.entity(d.station);
  return L('Гармати','Guns','Орудия')+' '+n(d.guns)+'  ·  '+L('реактори','reactors','реакторы')+' '+n(d.power)+'  ·  '+L('гребінь','crest','гребень')+' '+Math.floor(d.hold)+'/'+HILL.need(d)+'  ·  '+L('станція','station','станция')+' '+(alive(b)?Math.ceil(b.hp/b.maxHp*100):0)+'%';
 },
 fail:{station:'Станцію розбито. Найшвидший шлях — послабити обстріл уже на першій хвилині.|The station is gone. Weaken the shelling within the first minute.|Станция разбита. Ослабьте обстрел уже на первой минуте.',army:'Загін втрачено. Гармати на висоті б’ють далі, ніж ви бачите: заходьте з флангу.|The squad is lost. Guns on high ground outrange you: come in from the flank.|Отряд потерян. Орудия на высоте бьют дальше, чем вы видите: заходите с фланга.'}
};

// ---- 13. Low water ------------------------------------------------------
const TOTAL=215,WATER={hq:{x:57,y:44},pumps:[{x:49,y:51},{x:68,y:46},{x:60,y:56}],valve:{x:73,y:64},axes:[{x:94,y:46,to:1,line:7},{x:52,y:76,to:2,line:8},{x:39,y:47,to:0,line:9}]};
const pumpsOf=(s,d)=>s.buildings.filter(b=>b.team===0&&b.type==='power'&&b.hp>0&&WATER.pumps.some(p=>near(b,p,5)));
const pincer=(s,d)=>!d.open&&d.waves>=3&&s.difficulty!=='easy';
const water={
 setup(s,a,d){
  const w=WATER;a.clear(w.hq.x,w.hq.y,6);
  for(const p of w.pumps)a.clear(p.x,p.y,3);
  pave(s,a,[w.axes[0],{x:80,y:45},w.pumps[1],w.hq],1.7);pave(s,a,[w.axes[1],{x:52,y:65},w.pumps[2],w.hq],1.7);pave(s,a,[w.axes[2],{x:46,y:50},w.pumps[0],w.hq],1.7);pave(s,a,[w.pumps[2],w.valve],1.5);a.clear(w.valve.x,w.valve.y,2.5);
  for(const [t,x,y] of [['hq',57,44],['factory',52,42],['barracks',57,49],['turret',65,44],['turret',57,59]])a.building(t,0,x,y);
  w.pumps.forEach(p=>a.building('power',0,p.x,p.y));
  squad(a,58,51,'tank tank scout rocket rocket rifle rifle engineer',7);
  post(a,73,63,'tank tank rifle');post(a,77,66,s.difficulty==='hard'?'rifle rocket':'rifle rocket mech');
  s.scans.push({...w.valve,radius:4,life:1e8});for(const p of w.axes)s.scans.push({x:p.x,y:p.y,radius:3,life:1e8});
  d.level=0;d.valve=0;d.open=false;d.waves=0;d.next=34;d.warn=-1;d.dry=0;d.pumps=3;
 },
 tick(s,a,d,dt){
  const w=WATER,n=Math.min(3,pumpsOf(s,d).length);
  if(!s.buildings.some(b=>b.team===0&&b.type==='hq'&&b.hp>0)){d.fail='hq';return -1}
  if(s.time>2)say(d,a,6);
  if(n<d.pumps&&n===2)say(d,a,11,true);if(n===3&&d.pumps===2)ok(d,a,7,true);if(beaten(s,d)&&s.time-(d.saidAt||-99)>45){d.saidAt=s.time;ok(d,a,6,true)}if(n<2&&d.pumps>=2)say(d,a,12,true);d.pumps=n;
  if(n<2){d.dry+=dt;if(d.dry>=20){d.fail='pumps';return -1}}
  else{d.dry=Math.max(0,d.dry-dt*.5);d.level=Math.min(TOTAL,d.level+dt*n/3*(d.open?1.5:1))}
  if(!d.open){
   if(held(s,w.valve,3,1)){d.valve+=dt;if(d.valve>=8){d.open=true;say(d,a,10);step(s,d,1,'sluice')}}else d.valve=Math.max(0,d.valve-dt);
  }
  if(d.level>=TOTAL/2)say(d,a,13);if(d.level>=TOTAL*.75)ok(d,a,13);
  if(d.level>=TOTAL)return 1;
  // Orlov names the axis twelve seconds ahead, so the reserve can be moved in time.
  const axis=w.axes[(d.waves*2+(d.waves>2?1:0))%3];
  if(d.warn<d.waves&&s.time>=d.next-12){d.warn=d.waves;if(pincer(s,d)&&!d.history.includes(more+12))ok(d,a,12);else say(d,a,axis.line,true)}
  if(s.time>=d.next){
   const list=['scout rifle rocket','tank rifle rocket','hover scout rocket rifle','tank tank rocket rifle','tank mech rocket','tank tank hover rocket rifle','tank mech artillery rocket','tank tank mech rocket rocket'][Math.min(7,d.waves)];
   raid(s,a,axis,w.pumps[axis.to],list,!pincer(s,d)&&d.waves!==1);
   // Sitting at the pumps has a price too: with the sluice still shut, the later attacks come from two sides.
   if(pincer(s,d)){const side=w.axes[(w.axes.indexOf(axis)+1)%3];raid(s,a,side,w.pumps[side.to],d.waves>3&&s.difficulty!=='hard'?'scout rifle rocket':'scout rifle',false)}
   d.waves++;d.next=s.time+({easy:47,normal:40,hard:43}[s.difficulty]||40);
  }
  // Raiders that lost their target move on to the nearest pump.
  for(const u of s.units)if(u.act4&&u.team===1&&u.hp>0&&!u.order&&!u.target){const list=pumpsOf(s,d);let best=null,k=1e9;for(const b of list){const q=Math.hypot(b.x-u.x,b.y-u.y);if(q<k){k=q;best=b}}const p=best||w.hq;u.hold=false;u.order={kind:'attackmove',x:p.x,y:p.y}}
  return 0;
 },
 marks(s,a,d){
  const v=pumpsOf(s,d).map((b,i)=>({x:b.x,y:b.y,label:L('ПОМПА','PUMP','ПОМПА')+' '+Math.ceil(b.hp/b.maxHp*100)+'%'}));
  if(!d.open)v.push({...WATER.valve,label:'V '+Math.floor(d.valve)+'/8',focus:true});
  if(d.warn>=d.waves){const k=(d.waves*2+(d.waves>2?1:0))%3,list=[WATER.axes[k]];if(pincer(s,d))list.push(WATER.axes[(k+1)%3]);for(const p of list)v.push({x:p.x,y:p.y,label:'! '+Math.max(0,Math.ceil(d.next-s.time))+' '+S(),focus:true})}
  return v;
 },
 status(s,a,d){
  const base=L('Відкачано','Pumped','Откачано')+' '+Math.floor(d.level/TOTAL*100)+'%  ·  '+L('помпи','pumps','помпы')+' '+d.pumps+'/3'+(d.open?'  ·  ×1.5':'');
  return d.pumps<2?base+'  ·  '+L('ПОМПИ СТОЯТЬ','PUMPS STOPPED','ПОМПЫ СТОЯТ')+' '+Math.ceil(20-d.dry)+' '+S():base;
 },
 fail:{pumps:'Помпи зупинилися, і вода забрала укриття. Тримайте резерв посередині та зважайте на попередження.|The pumps stopped and the water took the shelter. Keep a reserve in the middle and act on the warnings.|Помпы остановились, и вода забрала убежище. Держите резерв посередине и слушайте предупреждения.',hq:'Втрачено штаб.|HQ lost.|Штаб потерян.'}
};

// ---- 14. Return run -----------------------------------------------------
const LIMIT=300,RUN={start:{x:49,y:58},gate:[{x:60,y:31},{x:60,y:32},{x:60,y:33},{x:60,y:34},{x:60,y:35},{x:60,y:36}],lever:{x:60,y:44},power:{x:62,y:27},exit:{x:95,y:66},
 path:[{x:49,y:48},{x:51,y:36},{x:57,y:33},{x:69,y:34},{x:71,y:42},{x:79,y:46},{x:80,y:55},{x:83,y:64},{x:95,y:66}]};
const run={
 setup(s,a,d){
  const r=RUN;a.clear(r.start.x,r.start.y,5);
  pave(s,a,[r.start,...r.path],2);pave(s,a,[{x:49,y:48},{x:55,y:45},r.lever],1.4);pave(s,a,[{x:57,y:33},{x:57,y:28},r.power],1.4);
  for(const p of [r.lever,r.exit])a.clear(p.x,p.y,3);
  // The gate closes the whole cutting: rock on both sides, plates in the middle.
  for(let y=20;y<44;y++)for(const x of [60,61])if(y<31||y>36)if(!(y>=24&&y<=30&&x>=60)&&!near({x,y},r.lever,3.4))s.tiles[y*s.mapSize+x]=1;
  for(let y=20;y<=30;y++)for(const x of [64,65])s.tiles[y*s.mapSize+x]=1;for(let x=60;x<66;x++){s.tiles[20*s.mapSize+x]=1;s.tiles[21*s.mapSize+x]=1;s.tiles[30*s.mapSize+x]=1}
  d.gate=r.gate.map(p=>a.building('wall',1,p.x,p.y).id);d.plant=a.building('power',1,r.power.x,r.power.y).id;
  a.building('turret',1,63,32);a.building('turret',1,63,36);a.building('turret',1,82,52);a.building('turret',1,78,57);
  post(a,57,43,'rifle rocket');post(a,61,45,'tank rifle');post(a,59,26,'tank rifle rifle');post(a,64,34,'tank rocket rifle');post(a,80,49,'tank rocket');post(a,84,58,'hover rocket rifle');
  squad(a,r.start.x+3,r.start.y-5,'tank tank tank mech scout rocket rocket artillery hover rifle rifle rifle',9);
  d.cars=[];for(let j=0;j<4;j++){const u=a.unit('harvester',0,r.start.x-1+j%2*2,r.start.y+1+Math.floor(j/2)*2);u.order=null;u.convoy=true;u.leg=0;u.speed=1.2;u.hp=u.maxHp=Math.round(u.maxHp*({easy:1.5}[s.difficulty]||1.3));d.cars.push(u.id)}
  for(const p of [r.lever,r.power,r.gate[2],r.exit,r.path[6]])s.scans.push({...p,radius:3.4,life:1e8});
  d.saved=[];d.lever=0;d.route='';d.raids=0;d.depart=0;d.lostCars=0;
 },
 open(s,a,d,route,line){
  d.route=route;d.depart=s.time+2;step(s,d,1,route);say(d,a,line);
  if(route!=='breach')for(const id of d.gate){const b=a.entity(id);if(alive(b))a.hit(b,1e5,null)}
  a.alarm(RUN.gate[2]);
 },
 tick(s,a,d,dt){
  const r=RUN,left=LIMIT-s.time,fleet=d.cars.filter(id=>!d.saved.includes(id)).map(a.entity).filter(alive);
  if(left<=0){d.fail='time';return -1}
  if(s.time>2)say(d,a,14);if(left<60)say(d,a,22);
  const gone=4-fleet.length-d.saved.length;if(gone>d.lostCars){d.lostCars=gone;if(gone===1)say(d,a,20)}
  if(gone>1){d.fail='cars';return -1}
  if(!d.phase){
   if(!s.units.some(fighter)){d.fail='army';return -1}
   const plates=d.gate.map(a.entity).filter(alive).length,plant=a.entity(d.plant);
   if(plates<=3){run.open(s,a,d,'breach',17)}
   else if(!alive(plant)||plant.team!==1)run.open(s,a,d,'power',16);
   else if(held(s,r.lever,3,2)){d.lever+=dt;if(d.lever>=10)run.open(s,a,d,'lever',15)}else d.lever=Math.max(0,d.lever-dt);
   return 0;
  }
  let stalled=false;
  for(const u of fleet){
   if(near(u,r.exit,3)){u.evacuated=true;u.order=null;u.path=[];d.saved.push(u.id);a.evacuate(u);say(d,a,21);if(d.saved.length>=3)return 1;continue}
   if(s.time<d.depart+d.cars.indexOf(u.id)*2.4)continue;
   if(!E.cover(s,u)){stalled=true;continue}
   if(u.leg<r.path.length-1&&near(u,r.path[u.leg],2.4)){u.leg++;u.order=null;u.path=[];u.repath=0}
   if(!u.order){u.hold=false;u.order={kind:'move',...r.path[u.leg]}}
  }
  if(stalled)say(d,a,18);
  if(fleet.some(u=>u.leg>=4)||d.saved.length)ok(d,a,14);if(fleet.some(u=>u.leg>=7&&u.y>60)||d.saved.length)ok(d,a,16);
  if(beaten(s,d)&&s.time-(d.saidAt||-99)>30){d.saidAt=s.time;ok(d,a,15,true)}
  // A quiet gate leaves the road ahead awake.
  if(d.route==='lever'&&!d.picket&&s.time-d.depart>=6){d.picket=1;if(s.difficulty!=='easy'){for(const t of ['rifle','rifle','scout']){const q=a.free(94,46);if(q){const u=a.spawn(t,1,q.x,q.y);u.order={kind:'attackmove',x:80,y:51}}}ok(d,a,17)}}
  const wake={lever:[[26,'scout rocket'],[70,'tank rocket']],power:[[22,'scout rocket rifle'],[66,'tank rocket']],breach:[[14,'tank scout rocket'],[46,'tank rocket scout'],[82,'tank hover rocket']]}[d.route]||[];
  if(d.raids<wake.length&&s.time-d.depart>=wake[d.raids][0]&&fleet.length){
   const tail=fleet.at(-1),from=d.raids%2?{x:97,y:44}:{x:44,y:44};say(d,a,19);raid(s,a,from,tail,wake[d.raids][1],d.raids>0);d.raids++;
  }
  for(const u of s.units)if(u.act4&&u.team===1&&u.hp>0&&!u.order&&!u.target&&fleet.length){const t=fleet.at(-1);u.hold=false;u.order={kind:'attackmove',x:t.x,y:t.y}}
  return 0;
 },
 marks(s,a,d){
  const v=[];
  if(!d.phase){const p=a.entity(d.plant);v.push({...RUN.lever,label:'L '+Math.floor(d.lever)+'/10',focus:true},{...RUN.gate[2],label:'W',focus:true});if(alive(p)&&p.team===1)v.push({x:p.x,y:p.y,id:p.id,label:'P',focus:true})}
  else for(const id of d.cars){const u=a.entity(id);if(alive(u)&&!u.evacuated)v.push({x:u.x,y:u.y,id,label:u.waits?'517 !':'517',focus:!!u.waits})}
  v.push({...RUN.exit,label:'R'});return v;
 },
 status(s,a,d){
  const t=Math.max(0,Math.ceil(LIMIT-s.time)),clock=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  return (d.phase?L('Машини','Trucks','Машины')+' '+d.saved.length+'/3'+(d.lostCars?'  ·  '+L('втрачено','lost','потеряно')+' '+d.lostCars:''):L('Відчиніть ворота: L, P або W','Open the gate: L, P or W','Откройте ворота: L, P или W'))+'  ·  '+clock;
 },
 fail:{time:'Ворота зачинилися знову. Рушайте раніше.|The gate has closed again. Move out sooner.|Ворота снова закрылись. Выдвигайтесь раньше.',cars:'Втрачено дві машини. Тримайте прикриття впритул до колони.|Two trucks lost. Keep the escort close to the column.|Потеряны две машины. Держите прикрытие вплотную к колонне.',army:'Прикриття втрачено, колона не вирушила.|The escort is lost and the column never left.|Прикрытие потеряно, колонна не выехала.'}
};
const OPS=[hill,water,run];

E.setup=(s,a)=>{
 if(!mine(s))return old.setup(s,a);
 const i=IDS.indexOf(s.mission.id),d=s.mission.echo={third:true,fourth:true,v:1,i,phase:0,history:[],fail:'',route:''};
 s.mission.start={...[HILL.start,{x:58,y:50},{x:51,y:55}][i]};s.classic=i===1;s.nextWave=1e9;s.weather=[210,150,1e9][i];
 OPS[i].setup(s,a,d);
};
E.tick=(s,a,dt)=>mine(s)?OPS[s.mission.echo.i].tick(s,a,s.mission.echo,dt):old.tick(s,a,dt);
E.marks=(s,a)=>mine(s)?OPS[s.mission.echo.i].marks(s,a,s.mission.echo):old.marks(s,a);
E.status=(s,a)=>mine(s)?OPS[s.mission.echo.i].status(s,a,s.mission.echo):old.status(s,a);
E.result=(d,won)=>!d.fourth?old.result(d,won):won?C.missions[BASE+d.i].debrief:pick(OPS[d.i].fail[d.fail]||Object.values(OPS[d.i].fail)[0]);
// Fields added in 19.0 are optional: a checkpoint without them simply has not reached that point yet.
const EXTRA=['foes','saidAt','answerAt','picket'];
const SHAPE=[{n:['next','hold','relief','salvo','lost','station'],l:[['guns',3],['power',2]]},{n:['level','valve','waves','next','dry','pumps'],l:[]},{n:['lever','raids','depart','lostCars','plant'],l:[['gate',6],['cars',4]]}];
E.validate=(m,s)=>{
 if(!IDS.includes(m.id)&&!m.echo?.fourth)return old.validate(m,s);
 const d=m.echo,i=IDS.indexOf(m.id),bad=()=>{throw Error('Invalid act IV checkpoint')};
 if(i<0||m.index!==BASE+i||!d?.fourth||!d.third||d.v!==1||d.i!==i||![0,1].includes(d.phase))bad();
 if(!SHAPE[i].n.every(k=>Number.isFinite(d[k])&&d[k]>=0)||!SHAPE[i].l.every(([k,n])=>Array.isArray(d[k])&&d[k].length===n&&d[k].every(Number.isInteger)))bad();
 if(!Array.isArray(d.history)||d.history.length>32||d.history.some(k=>!Number.isInteger(k)||!E.lines[k]))bad();
 if(typeof d.fail!=='string'||typeof d.route!=='string')bad();
 if(EXTRA.some(k=>d[k]!=null&&!(Number.isFinite(d[k])&&d[k]>=0))||d.answer!=null&&!ANSWER[d.answer])bad();
 if(i===1&&(!Number.isFinite(d.warn)||typeof d.open!=='boolean'))bad();
 if(i===2&&(!Array.isArray(d.saved)||d.saved.length>4||d.saved.some(id=>!d.cars.includes(id))||s.units.some(u=>d.cars.includes(u.id)&&(u.type!=='harvester'||u.team!==0||!Number.isInteger(u.leg)||u.leg<0||u.leg>=RUN.path.length))))bad();
};
// The siege guns of Hill 73 cannot be lowered onto troops who already stand on the crest between them.
const under=(s,g,u)=>g.kind==='building'&&s.mission?.id===IDS[0]&&u.kind==='unit'&&near(u,HILL.crest,3.6)&&!!s.mission.echo?.guns?.includes(g.id);
E.act4={HILL,WATER,RUN,TOTAL,LIMIT,under};
})();
