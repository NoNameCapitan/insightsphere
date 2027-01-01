/* SCORCHLINE / Corridor. One stake for the whole campaign: the northern corridor is the only road by which people still leave.
   Every mission has one marked foothold. Two of our fighters left there at the moment of victory hold it, and on the next map
   the same people stand at the foothold, named and ready. A foothold left empty is taken: on the next map the enemy waits there.
   The number of footholds decides how the campaign ends. It is never a condition of winning a mission. */
window.Corridor=(()=>{
 'use strict';
 const L=Echo.L,KEY='scorchline-corridor-v1',R=4.2,NEED=2,num=Number.isFinite,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const pick=t=>L(...t.split('|')),C=AshCampaign,TOTAL=4120;
 // id: [x, y, people behind this stretch of road, name, what Volkova says when it is held, what Mir says when it is not]
 const ROAD={
  beachhead:[22,36,180,'Кар’єрний з’їзд|Quarry Ramp|Карьерный съезд','З’їзд наш. Перші сто вісімдесят людей уже їдуть. Іншої дороги на північ немає, і цю ми не віддамо.|The ramp is ours. The first hundred and eighty people are on their way. There is no other road north, and we will not give this one up.|Съезд наш. Первые сто восемьдесят человек уже едут. Другой дороги на север нет, и эту мы не отдадим.','Люди проїхали, а з’їзд лишився порожнім. Легіон уже стоїть там, де ми щойно були.|The people got through, but the ramp was left empty. The Legion is already standing where we stood.|Люди проехали, а съезд остался пустым. Легион уже стоит там, где мы только что были.'],
  blackout:[16,24,90,'Ворота перевалу|Pass Gate|Ворота перевала','Ворота перевалу за нами. Тепер ми чуємо, куди вони їдуть, а вони не чують нас.|The pass gate is ours. Now we hear where they are going, and they do not hear us.|Ворота перевала за нами. Теперь мы слышим, куда они едут, а они не слышат нас.','Радар наш, а ворота ні. Завтра доведеться йти повз їхні кулемети.|We have the radar but not the gate. Tomorrow we walk past their machine guns.|Радар наш, а ворота нет. Завтра придётся идти мимо их пулемётов.'],
  iron_line:[27,37,420,'Східний роз’їзд|East Siding|Восточный разъезд','Роз’їзд вистояв. Чотириста двадцять людей за одну ніч. Запам’ятайте цю цифру.|The siding held. Four hundred and twenty people in one night. Remember that number.|Разъезд выстоял. Четыреста двадцать человек за одну ночь. Запомните эту цифру.','Транспорти пройшли, та роз’їзд спалили. Наступна колона їхатиме під вогнем.|The transports got through, but the siding is burnt. The next column will drive under fire.|Транспорты прошли, но разъезд сожгли. Следующая колонна поедет под огнём.'],
  zero_protocol:[24,32,310,'Підхід до Розлому|Rift Approach|Подход к Разлому','Розлом тримають наші. Командування Легіону втратило коридор, і воно це знає.|Our people hold the Rift. Legion command has lost the corridor, and it knows.|Разлом держат наши. Командование Легиона потеряло коридор, и оно это знает.','Мережа погасла, але Розлом порожній. Вони повернуться туди раніше за нас.|Their grid is dark, but the Rift is empty. They will be back there before we are.|Сеть погасла, но Разлом пуст. Они вернутся туда раньше нас.'],
  carrier:[52,51,60,'Північне сідло|North Saddle|Северное седло','Сідло за нами. Мир каже, що звідти добре чути ранковий стукіт. Нехай слухає.|The saddle is ours. Myr says you can hear the morning knocking well from there. Let him listen.|Седло за нами. Мир говорит, что оттуда хорошо слышен утренний стук. Пусть слушает.','Ми пішли з сідла. Я ще чую той голос з-під землі, але послати туди вже нікого.|We left the saddle. I still hear that voice from under the ground, but there is nobody left to send.|Мы ушли с седла. Я ещё слышу тот голос из-под земли, но послать туда уже некого.'],
  night_train:[78,73,240,'Насип|The Causeway|Насыпь','На насипі горить наш ліхтар. Машиністи бачать його за шість кілометрів.|Our lantern is burning on the causeway. The drivers can see it from six kilometres away.|На насыпи горит наш фонарь. Машинисты видят его за шесть километров.','Насип темний. Наступний потяг зупиниться там, де накаже Легіон.|The causeway is dark. The next train will stop where the Legion tells it to.|Насыпь тёмная. Следующий поезд остановится там, где прикажет Легион.'],
  open_mic:[53,75,380,'Південні ворота|South Gate|Южные ворота','Південні ворота відчинені з нашого боку. Дванадцять міст почули, що дорога є.|The south gate is open from our side. Twelve towns have heard that there is a road.|Южные ворота открыты с нашей стороны. Двенадцать городов услышали, что дорога есть.','Нас почули дванадцять міст. А ворота зачинені, і я не знаю, що людям відповісти.|Twelve towns heard us. And the gate is shut, and I do not know what to tell them.|Нас услышали двенадцать городов. А ворота закрыты, и я не знаю, что людям ответить.'],
  glass:[68,111,40,'Суха балка|Dry Gully|Сухая балка','Суха балка наша. Там тихо, і це перша добра новина за тиждень.|The dry gully is ours. It is quiet there, and that is the first good news in a week.|Сухая балка наша. Там тихо, и это первая хорошая новость за неделю.','Записи в нас, а балку покинули. Сіль пам’ятає довго. Легіон теж.|We have the recordings, but we left the gully. Salt remembers for a long time. So does the Legion.|Записи у нас, а балку оставили. Соль помнит долго. Легион тоже.'],
  switchyard:[61,64,260,'Середній міст|Middle Bridge|Средний мост','Середній міст тримають двоє, і цього досить. Потяги підуть сухою колією.|Two crews hold the middle bridge, and that is enough. The trains will take the dry track.|Средний мост держат двое, и этого достаточно. Поезда пойдут по сухому пути.','Міст лишили. Якщо хтось знову переведе стрілку, завадити буде нікому.|We left the bridge. If somebody throws the switch again, nobody will be there to stop them.|Мост оставили. Если кто-то снова переведёт стрелку, помешать будет некому.'],
  firstlight:[66,62,517,'Нульова колія|Track Zero|Нулевой путь','Нульова колія світиться. П’ятсот сімнадцять людей зійшли на перон живими.|Track zero is lit. Five hundred and seventeen people stepped onto the platform alive.|Нулевой путь светится. Пятьсот семнадцать человек сошли на перрон живыми.','Поїзд прийшов. Але на нульовій колії вже чужі, і другий поїзд туди не стане.|The train came in. But strangers stand on track zero now, and a second train will not stop there.|Поезд пришёл. Но на нулевом пути уже чужие, и второй поезд туда не встанет.'],
  last_mile:[36,72,210,'Старий з’їзд|Old Ramp|Старый съезд','Старий з’їзд за нами. Водії просили передати: уперше за рік їм махали з узбіччя.|The old ramp is ours. The drivers asked me to tell you: for the first time in a year somebody waved from the roadside.|Старый съезд за нами. Водители просили передать: впервые за год им махали с обочины.','Машини дійшли. Дорогу за нами закрили за годину.|The trucks made it. The road behind us was closed within the hour.|Машины дошли. Дорогу за нами закрыли через час.'],
  hill73:[50,84,190,'Нижня тераса|Lower Terrace|Нижняя терраса','Нижня тераса наша. З висоти дороги більше не видно.|The lower terrace is ours. The road can no longer be seen from the hill.|Нижняя терраса наша. С высоты дороги больше не видно.','Батарея мовчить, та тераса порожня. Нове око туди поставлять до вечора.|The battery is silent, but the terrace is empty. They will have a new spotter there by evening.|Батарея молчит, но терраса пуста. Новый глаз туда поставят к вечеру.'],
  low_water:[68,101,120,'Південна гребля|South Dam|Южная дамба','Південну греблю тримають свої. Вода спадає, дорога лишається.|Our people hold the south dam. The water is going down, and the road stays.|Южную дамбу держат свои. Вода спадает, дорога остаётся.','Вода спала. На південній греблі тепер їхній пост. Я чую його крізь труби.|The water is down. Their post is on the south dam now. I can hear it through the pipes.|Вода спала. На южной дамбе теперь их пост. Я слышу его сквозь трубы.'],
  return_run:[41,66,160,'Передвір’я воріт|Gate Yard|Двор у ворот','Передвір’я воріт за нами. Тепер цією дорогою їздять в обидва боки.|The gate yard is ours. Now this road runs both ways.|Двор у ворот за нами. Теперь по этой дороге ездят в обе стороны.','Люди вдома. А передвір’я віддали, і ворота знову можуть зачинитися.|The people are home. But we gave up the yard, and the gate can close again.|Люди дома. А двор отдали, и ворота снова могут закрыться.'],
  cold_trail:[52,60,83,'Нічия смуга|No Man’s Strip|Ничья полоса','Ар’єргард стоїть на нічийній смузі. Вона більше не нічия.|The rearguard is standing on the no man’s strip. It is somebody’s now.|Арьергард стоит на ничьей полосе. Она больше не ничья.','Ми перейшли річку. За спиною нікого з наших. Я перевірив список двічі.|We are across the river. None of ours are behind us. I checked the list twice.|Мы перешли реку. За спиной никого из наших. Я проверил список дважды.'],
  rampart:[54,68,540,'Передній вал|Forward Rampart|Передний вал','Передній вал устояв. П’ятсот сорок людей перейшли греблю, поки ви його тримали.|The forward rampart held. Five hundred and forty people crossed the dam while you stood on it.|Передний вал устоял. Пятьсот сорок человек перешли дамбу, пока вы его держали.','Вали вистояли, а передній довелося лишити. Остання дорога тепер іде під їхніми гарматами.|The ramparts stood, but the forward one had to be left. The last road now runs under their guns.|Валы выстояли, а передний пришлось оставить. Последняя дорога теперь идёт под их пушками.'],
  two_lamps:[53,66,320,'Міст лікарні|Hospital Bridge|Мост больницы','','']
 };
 const IDS=Object.keys(ROAD);
 const SAY={
  stake:[0,'Північний коридор. Єдина дорога, якою ще виходять люди. Чотири тисячі чекають. Впаде він, і вдруге їх ніхто не вивезе.|The northern corridor. The only road by which people still leave. Four thousand are waiting. If it falls, nobody will come for them a second time.|Северный коридор. Единственная дорога, по которой ещё выходят люди. Четыре тысячи ждут. Упадёт он, и второй раз их никто не вывезет.'],
  ours:[0,'Вас чекають на плацдармі. Вони тримали його всю ніч.|They are waiting for you at the foothold. They held it all night.|Вас ждут на плацдарме. Они держали его всю ночь.'],
  theirs:[1,'Плацдарм ми лишили порожнім. Тепер там їхній пост: обходьте або вибивайте.|We left the foothold empty. Their post is there now: go round it or throw it out.|Плацдарм мы оставили пустым. Теперь там их пост: обходите или выбивайте.'],
  taken:[0,'Плацдарм наш. Лишіть там двох: завтра почнемо звідти.|The foothold is ours. Leave two there: tomorrow we start from it.|Плацдарм наш. Оставьте там двоих: завтра начнём оттуда.'],
  lost:[1,'На плацдармі ворог. Якщо так і лишиться, завтра він зустріне нас там.|The enemy is on the foothold. If it stays that way, tomorrow they will meet us there.|На плацдарме враг. Если так и останется, завтра он встретит нас там.'],
  open:[0,'Коридор вистояв. Майже всі, хто чекав, уже по цей бік. Решту заберемо завтра: дорога є.|The corridor held. Almost everyone who was waiting is on this side now. We will bring the rest tomorrow: there is a road.|Коридор выстоял. Почти все, кто ждал, уже по эту сторону. Остальных заберём завтра: дорога есть.'],
  narrow:[0,'Коридор вузький, але живий. Возити людей доведеться по одній машині, і ми будемо возити.|The corridor is narrow, but it is alive. We will have to bring people out one truck at a time, and we will.|Коридор узкий, но живой. Возить людей придётся по одной машине, и мы будем возить.'],
  shut:[1,'Коридор закрився за останньою машиною. Евакуації більше не буде. Приймач я лишаю ввімкненим для тих, хто не встиг.|The corridor closed behind the last truck. There will be no more evacuation. I am leaving the receiver on for those who did not make it.|Коридор закрылся за последней машиной. Эвакуации больше не будет. Приёмник я оставляю включённым для тех, кто не успел.']
 };
 const WHO=['volkova','mir'],line=k=>({who:WHO[SAY[k][0]],text:pick(SAY[k][1])});
 const after=(id,held)=>id==='two_lamps'?line(ending(tally())):{who:held?'volkova':'mir',text:pick(ROAD[id][held?4:5])};
 const lines=()=>[...Object.values(SAY).map(v=>[WHO[v[0]],pick(v[1])]),...IDS.flatMap(id=>ROAD[id][4]?[['volkova',pick(ROAD[id][4])],['mir',pick(ROAD[id][5])]]:[])];
 // ---- The ledger the browser keeps ------------------------------------------
 const whole=v=>Number.isInteger(v)&&v>=0;
 function read(){
  const out={};try{const d=JSON.parse(localStorage.getItem(KEY));if(d?.v===1)for(const id of IDS){const e=d.m?.[id];if(e&&(e.h===0||e.h===1))out[id]={h:e.h,c:(Array.isArray(e.c)?e.c:[]).filter(c=>typeof c?.t==='string'&&/^[a-z]{2,12}$/.test(c.t)).slice(0,3).map(c=>({t:c.t,n:whole(c.n)&&c.n<Crews.names?c.n:null,r:[0,1,2].includes(c.r)?c.r:0}))}}}catch{}return out;
 }
 const write=m=>{try{localStorage.setItem(KEY,JSON.stringify({v:1,m}))}catch{}};
 const tally=()=>Object.values(read()).filter(e=>e.h).length,ending=n=>n>=13?'open':n>=7?'narrow':'shut';
 // A finished mission brings out a part of the people; its foothold brings out the rest.
 const part=id=>Math.round(ROAD[id][2]*.55);
 function people(){const d=read(),done=C.read().completed;let n=0;for(const id of IDS)if(done[id])n+=d[id]?.h?ROAD[id][2]:part(id);return n}
 const name=id=>pick(ROAD[id][3]),quote=id=>L('«'+name(id)+'»','“'+name(id)+'”','«'+name(id)+'»');
 // ---- On the map --------------------------------------------------------------
 const of=s=>s.foothold?.v===1?s.foothold:null,here=(s,f,team)=>s.units.filter(u=>u.team===team&&u.hp>0&&!u.convoy&&!u.evacuated&&u.type!=='gunship'&&D(u,f)<R);
 const able=u=>!['harvester','mcv'].includes(u.type);
 function setup(s,api){
  const id=s.mission?.id,q=ROAD[id];delete s.foothold;if(!q||s.mission.index!==IDS.indexOf(id))return;
  const [x,y]=q,f=s.foothold={v:1,x,y,own:0,t:0,from:'',said:[]},before=read()[IDS[s.mission.index-1]];api.clear(x,y,2.2);if(!before)return;
  if(before.h){
   f.from='ours';const list=before.c.length?before.c:[{t:'rifle',n:null,r:0},{t:'rifle',n:null,r:0},{t:'rocket',n:null,r:0}];
   list.forEach((c,i)=>{const t=api.fit(c.t),u=api.unit(t,0,x-1+i*1.2,y+(i%2?.9:-.4));if(!u)return;u.outpost=true;if(c.n!=null&&!s.units.some(v=>v!==u&&v.crew===c.n)){u.crew=c.n;u.rank=c.r;u.xp=c.r>1?280:c.r?100:0;u.ops=1;u.tally=0}});
  }else{f.from='theirs';for(const [i,t]of (s.difficulty==='easy'?['rifle','rifle']:s.difficulty==='hard'?['rifle','rocket','rifle','scout']:['rifle','rocket','rifle']).entries()){const u=api.unit(t,1,x-1+i%3*1.2,y+(i%2?.9:-.4));if(u){u.hold=true;u.outpost=true;u.opGarrison=true;u.post={x:u.x,y:u.y}}}}
 }
 const building=(s,f)=>s.buildings.some(b=>b.team===0&&b.hp>0&&b.type!=='wall'&&D(b,f)<R+.8);
 const held=s=>{const f=of(s);return !!f&&!here(s,f,1).length&&(here(s,f,0).filter(able).length>=NEED||building(s,f))};
 function tick(s,dt,api){
  const f=of(s);if(!f||s.over||s.mission.watch)return;f.t+=dt;
  const say=(k,tone)=>{if(f.said.includes(k)||s.radio&&!s.radio.front&&s.radio.expires>s.time)return;f.said.push(k);const l=line(k);api.radio(l.who,l.text,tone)};
  if(s.mission.index===0&&s.time>14&&f.t>14)say('stake','command');if(f.from&&s.time>11&&f.t>11)say(f.from,f.from==='ours'?'command':'warning');
  if(f.t-(f.at||0)<.5)return;f.at=f.t;
  const mine=held(s),foe=here(s,f,1).length>0;f.calm=mine?(f.calm||0)+.5:0;
  if(mine&&f.calm>=4)f.own=1;if(mine&&f.own===1&&(f.from!=='ours'||f.said.includes('lost')))say('taken','command');
  if(foe&&!mine&&f.own===1&&!here(s,f,0).filter(able).length)f.own=-1;
  if(f.own===-1&&foe)say('lost','warning');
  else if(!mine&&!foe&&f.own===1)f.own=0;
 }
 const status=s=>{const f=of(s);if(!f)return '';const n=here(s,f,0).filter(able).length,foe=here(s,f,1).length;return L('Плацдарм ','Foothold ','Плацдарм ')+quote(s.mission.id)+': '+(held(s)?L('тримаєте ✓','held ✓','держите ✓'):foe?L('там ворог','the enemy is there','там враг'):n?L('потрібно двоє, є ','two needed, now ','нужно двое, есть ')+n:L('порожній, лишіть двох','empty, leave two there','пуст, оставьте двоих'))};
 // ---- After the battle ---------------------------------------------------------
 function bank(s,won){
  const f=of(s),id=s.mission?.id;if(!won||!f||f.banked)return f?.banked||null;const before=people(),had=read()[id]?.h,ok=held(s),d=read();
  const crew=here(s,f,0).filter(able).sort((a,b)=>(b.rank||0)-(a.rank||0)||(b.tally||0)-(a.tally||0)||a.id-b.id).slice(0,3).map(u=>({t:u.type,n:u.crew??null,r:Math.min(2,u.rank||0)}));
  if(ok||!had)d[id]={h:ok?1:0,c:ok?crew:[]};write(d);return f.banked={ok,before,crew,kept:!ok&&!!had};
 }
 function restore(s){
  const f=s.foothold;if(f==null){delete s.foothold;return}const q=ROAD[s.mission?.id];
  if(f.v!==1||!q||!num(f.x)||!num(f.y)||f.x<2||f.y<2||f.x>s.mapSize-3||f.y>s.mapSize-3){delete s.foothold;return}
  s.foothold={v:1,x:f.x,y:f.y,own:[-1,0,1].includes(f.own)?f.own:0,t:num(f.t)?Math.max(0,f.t):0,at:0,calm:0,from:['ours','theirs'].includes(f.from)?f.from:'',said:(Array.isArray(f.said)?f.said:[]).filter(k=>SAY[k])};
 }
 // ---- Pictures and words outside the battle ------------------------------------
 const el=(t,c,p,x='')=>{const n=document.createElement(t);if(c)n.className=c;n.textContent=x;p?.append(n);return n};
 const fmt=n=>Math.round(n).toLocaleString(AshI18n.numberLocale);
 function strip(now){
  const d=read(),done=C.read().completed,box=el('div','corridor-strip');box.setAttribute('role','img');let h=0,l=0;
  for(const [i,id]of IDS.entries()){const e=d[id],n=el('i',e?e.h?'held':'lost':done[id]?'past':'ahead',box);if(i===now)n.classList.add('now');n.title=(i+1)+'. '+name(id)+(e?e.h?L(': тримаємо',': held',': держим'):L(': втрачено',': lost',': потерян'):'');e&&(e.h?h++:l++)}
  box.setAttribute('aria-label',L(`Плацдарми: тримаємо ${h}, втрачено ${l}, усього ${IDS.length}`,`Footholds: ${h} held, ${l} lost, ${IDS.length} in all`,`Плацдармы: держим ${h}, потеряно ${l}, всего ${IDS.length}`));return box;
 }
 const count=()=>L('Вивезено ','Brought out ','Вывезено ')+fmt(people())+L(' із ',' of ',' из ')+fmt(TOTAL);
 function outlook(index){
  const id=IDS[index],before=read()[IDS[index-1]];if(!id)return '';
  const own=L('Плацдарм на цій карті: ','The foothold on this map: ','Плацдарм на этой карте: ')+quote(id)+'. ';
  if(!before)return own+L('Двоє бійців там наприкінці бою втримають дорогу.','Two fighters there at the end of the battle hold the road.','Двое бойцов там в конце боя удержат дорогу.');
  if(!before.h)return own+L('Минулий ми втратили, тож тут стоїть ворожий пост.','We lost the last one, so an enemy post stands here.','Прошлый мы потеряли, поэтому здесь стоит вражеский пост.');
  const crews=before.c.filter(c=>c.n!=null).map(c=>Crews.quote(c.n));return own+(crews.length?L('Там уже чекають ті, хто втримав минулий: ','Those who held the last one are waiting there: ','Там уже ждут те, кто удержал прошлый: ')+crews.join(', ')+'.':L('Там уже чекають наші бійці.','Our fighters are waiting there already.','Там уже ждут наши бойцы.'));
 }
 function panel(index){
  const box=el('section','corridor-panel');el('h4','',box,L('Північний коридор','The northern corridor','Северный коридор'));
  el('p','',box,L('Єдина дорога, якою ще виходять люди. Якщо він упаде, евакуації більше не буде.','The only road by which people still leave. If it falls, there will be no more evacuation.','Единственная дорога, по которой ещё выходят люди. Если он упадёт, эвакуации больше не будет.'));
  box.append(strip(index));el('b','',box,count());el('p','corridor-next',box,outlook(index));return box;
 }
 function card(s,won){
  const f=of(s),b=bank(s,won);if(!won||!f||!b)return null;const id=s.mission.id,l=after(id,b.ok||b.kept),box=el('section','corridor-card'+(b.ok||b.kept?' held':' lost'));
  const face=el('div','corridor-face',box);face.innerHTML=Faces.svg(l.who);const text=el('div','',box),who=C.characters.find(c=>c.id===l.who);el('small','',text,who.name);el('p','',text,l.text);
  box.append(strip(s.mission.index));const now=people(),crews=b.crew.filter(c=>c.n!=null).map(c=>Crews.quote(c.n));
  el('b','',box,count()+(now>b.before?'  (+'+fmt(now-b.before)+')':''));
  el('p','corridor-next',box,id==='two_lamps'?L('Плацдармів втримано: ','Footholds held: ','Плацдармов удержано: ')+tally()+' / '+IDS.length+(tally()<IDS.length?L('. Втрачені можна відбити, перепройшовши їхні місії.','. Lost ones can be won back by replaying their missions.','. Потерянные можно отбить, перепройдя их миссии.'):'.')
   :b.ok?L('Плацдарм ','Foothold ','Плацдарм ')+quote(id)+(crews.length?L(' тримають ',' is held by ',' держат ')+crews.join(', ')+L('. Вони зустрінуть вас у наступному бою.','. They will meet you in the next battle.','. Они встретят вас в следующем бою.'):L(' наш. Ці бійці зустрінуть вас у наступному бою.',' is ours. These fighters will meet you in the next battle.',' наш. Эти бойцы встретят вас в следующем бою.'))
   :b.kept?L('Цього разу плацдарм лишився порожнім, але минулий успіх зараховано.','The foothold was left empty this time, but the earlier success counts.','В этот раз плацдарм остался пустым, но прошлый успех засчитан.')
   :L('Плацдарм ','Foothold ','Плацдарм ')+quote(id)+L(' лишився без двох бійців. У наступному бою там стоятиме ворог.',' was left without two fighters. In the next battle the enemy will stand there.',' остался без двух бойцов. В следующем бою там будет стоять враг.'));
  return {node:box,text:l.text};
 }
 // ---- The mark on the field -----------------------------------------------------
 function draw(c,s,iso,tile,time,font){
  const f=of(s);if(!f)return;const p=iso(f.x,f.y),foe=here(s,f,1).length>0,ok=held(s),col=ok?Access.tone('foothold',0):foe?Access.tone('foothold',1):Access.tone('lesson',0);
  c.save();c.translate(p.x,p.y);c.strokeStyle=col;c.lineWidth=2;c.globalAlpha=ok?.55:.85;c.setLineDash(ok?[]:[9,7]);c.lineDashOffset=ok?0:-time*9;
  c.beginPath();const w=R*tile.w,h=R*tile.h;c.moveTo(0,-h);c.lineTo(w,0);c.lineTo(0,h);c.lineTo(-w,0);c.closePath();c.stroke();c.setLineDash([]);c.globalAlpha=1;
  // A plain flag: a pole and a cloth that moves with the same wind for everybody.
  const k=Math.sin(time*3)*2;c.strokeStyle='#14180f';c.lineWidth=4;c.beginPath();c.moveTo(0,0);c.lineTo(0,-46);c.stroke();c.strokeStyle='#d9d4c2';c.lineWidth=2;c.stroke();
  c.fillStyle=col;c.strokeStyle='#14180f';c.lineWidth=1.2;c.beginPath();c.moveTo(1,-46);c.quadraticCurveTo(11,-49+k,23,-43+k);c.lineTo(23,-31+k);c.quadraticCurveTo(11,-37+k,1,-33);c.closePath();c.fill();c.stroke();
  const t=L('Плацдарм','Foothold','Плацдарм')+(ok?' ✓':foe?' ✕':'');c.font='600 '+font+'px system-ui,sans-serif';c.textAlign='center';const m=c.measureText(t).width/2+7;c.fillStyle='#10160fd9';c.fillRect(-m,8,m*2,font+8);c.fillStyle=col;c.fillText(t,0,9+font);c.restore();
 }
 const spot=s=>{const f=of(s);return f?{x:f.x,y:f.y,state:held(s)?'own':here(s,f,1).length?'foe':'free'}:null};
 return {ROAD,IDS,TOTAL,setup,tick,held,status,bank,card,panel,strip,count,people,tally,ending,outlook,read,restore,draw,spot,lines,line,name};
})();
