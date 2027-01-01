/* SCORCHLINE / Operations 05-11 on their own battlefields. Each one can be won in two or three different ways and
   lost through one plain mistake. Coordinates belong to the layouts in lands.js. */
(()=>{
 'use strict';
 const {add,alive,far,P,clock,S}=Ops,L=Echo.L,at=(e,label,focus=true)=>e&&({x:e.x,y:e.y,label,focus,id:e.id}),pt=(p,label,focus=true)=>({x:p[0],y:p[1],label,focus});
 const taken=e=>!alive(e)||e.team===0;
 const base=(o,list)=>list.forEach(([t,x,y])=>o.build(null,t,[x,y],0));
 const standing=o=>o.s.buildings.some(b=>b.team===0&&b.hp>0&&b.type==='hq')||o.s.units.some(u=>u.team===0&&u.hp>0&&u.type==='mcv');

 // ---- 05 -------------------------------------------------------------------
 const A5=[66,50],B5=[104,92];
 add({id:'carrier',air:0,theatre:'badlands',credits:5500,minutes:'5–8',start:[34,94],yard:7,
  text:[null,null,null,'Захопіть обидві щогли й передавайте сигнал 45 с. Ефір закриється за 10 хв.|Take both masts and transmit for 45 s. The channel closes in 10 min.|Займите обе мачты и передавайте 45 с. Эфир закроется через 10 мин.',
   'Щогли стоять на двох горах, між ними розвилка з резервом ворога. На Крейдяний лоб веде Північне сідло, до Кар’єрної гори — короткий Прохід під засідкою або довга південна колія. Залишену щогла без охорони ворог відбирає за 10 с.|The masts stand on two hills with the enemy reserve at the fork between them. North Saddle leads to Chalk Head; Quarry Hill has the short Gap, which is watched, or the long southern track. A mast left without guards is lost in 10 s.|Мачты стоят на двух горах, между ними развилка с резервом врага. К Меловому лбу ведёт Северное седло, к Карьерной горе — короткий Проход под засадой или длинная южная колея. Мачту без охраны враг отбирает за 10 с.',null],
  lines:{open:[1,'Тихо. Знову. Два короткі, один довгий. Це ж наше депо.','Quiet. There. Two short, one long. That’s our depot.','Тихо. Снова. Два коротких, один длинный. Наше депо.'],first:[2,'Перший канал ваш. Відправляю резерв. На гряді вже помітили сигнал.','First link up. Sending reserves. They saw the signal on the ridge.','Первый канал ваш. Высылаю резерв. На гряде заметили сигнал.'],both:[0,'Обидва канали в ефірі. Тримайте обидві гори, вони прийдуть на слабшу.','Both links live. Hold both hills, they will come for the weaker one.','Оба канала в эфире. Держите обе горы, они придут на слабую.'],cut:[0,'Щоглу відбили! Поверніть її, без неї сигнал не йде.','They took a mast back! Recover it, nothing goes out without it.','Мачту отбили! Верните её, без неё сигнал не идёт.'],half:[1,'Половина. Хтось відповідає. Не вимикайте.','Halfway. Someone is answering. Keep it on.','Половина. Кто-то отвечает. Не выключайте.']},
  fail:{base:'Штаб утрачено. Поки ви йшли до щогл, база лишилась без охорони.|HQ is lost. The base stood empty while you went for the masts.|Штаб потерян. Пока вы шли к мачтам, база осталась без охраны.'},
  limit:()=>600,alone:o=>o.s.buildings.some(b=>b.team===0&&b.hp>0&&['barracks','factory'].includes(b.type)),
  setup(o){
   const [x,y]=this.start;base(o,[['hq',x,y],['refinery',x-5,y-2],['power',x-4,y+4],['power',x,y+5],['factory',x+5,y+1],['barracks',x+5,y+6],['radar',x-8,y+3],['turret',x+2,y-5]]);o.a.unit('harvester',0,x-7,y-4);
   o.squad('tank tank mech scout hover rocket rifle rifle engineer engineer',[x+9,y-4],4);
   o.node('A','A • 517',A5);o.node('B','B • 517',B5);
   o.pack('A','tank rocket rifle rifle',[67,48],{fall:[86,66]});o.build('ta','turret',[70,53]);
   o.pack('F','tank scout rocket',[89,66]);
   o.pack('G','rocket mech rocket rifle',[79,84],{fall:[98,91]});o.build('tg','turret',[81,85]);
   o.pack('B','tank tank rocket rocket rifle',[104,89]);o.build('tb','turret',[100,94]);
   o.pack('R','tank tank scout rocket',[110,45]);
   o.battery({eyes:[[80,60],[92,85]],tubes:[[111,42],[113,45]]});
   for(const p of [A5,B5])o.scan(p);o.d.next=95;
  },
  reserve:o=>({at:[110,45],wake:70,feed:{every:80,from:110,types:'tank rocket',at:[116,40]},cap:6,ways:[[[90,66]],[[96,80]]],
   stakes:[...['A','B'].map(k=>o.id(k)).filter(n=>n.team===0).map(n=>({x:n.x,y:n.y,w:1.5})),{x:34,y:94}],keep:[A5,B5]}),
  tick(o,dt){
   const {s,a,d}=o,M=[o.id('A'),o.id('B')],linked=M.filter(n=>n.team===0).length;if(!standing(o)){d.fail='base';return -1}
   for(const [i,n]of M.entries())if(n.team===0){const lost=o.count(n,3.2,1)>0&&!o.count(n,4.5);d.n['cut'+i]=lost?o.n('cut'+i)+dt:0;if(d.n['cut'+i]>10){n.team=2;n.owner=-1;n.progress=0;d.n['cut'+i]=0;o.note('post');o.say('cut',true)}}
   if(linked&&!d.phase){o.step(1);const n=M.find(n=>n.team===0);o.help('tank engineer rocket rifle',[n.x-2,n.y+3]);o.say('first')}
   const online=linked===2&&M.every(n=>!o.count(n,2.6,1));
   if(online&&d.phase===1){o.step(2);o.say('both')}
   d.clock=Math.max(0,d.clock+(online?dt:-dt*.2));if(d.clock>22)o.say('half');
   if(s.time>=d.next){d.next=s.time+(d.phase===2?34:72);
    const goal=[...M.filter(n=>n.team===0),{x:34,y:92}].sort((p,q)=>o.count(p,9)-o.count(q,9))[0];
    const doors=[{at:[118,46],via:[[96,56]]},{at:[90,24],via:[[78,40]]},{at:[112,112],via:[[92,112],[66,118]]}];
    o.raid(d.wave%3===2?['tank','rocket','scout','tank']:['scout','rifle','rocket','tank'],goal,doors);
    if(d.phase===2&&o.lump())o.raid(['tank','rocket','rifle'],goal,doors,{quiet:true,other:true})}
   return d.clock>=45?1:0;
  },
  marks:o=>['A','B'].map(k=>{const n=o.id(k);return at(n,n.name+(n.team===0?' ✓':''),n.team!==0)}),
  status:o=>L('Щогли','Masts','Мачты')+' '+['A','B'].filter(k=>o.id(k).team===0).length+'/2  ·  '+L('Ефір','Signal','Эфир')+' '+Math.floor(o.d.clock)+'/45'+S()+'  ·  '+clock(600-o.s.time)
 });

 // ---- 06 -------------------------------------------------------------------
 const STOP=[['A','06 / A',[60,75]],['B','06 / B',[66,92]],['C','06 / C',[82,109]]],LOCK=[112,82];
 add({id:'night_train',air:1,theatre:'floodplain',minutes:'3–6',start:[17,104],yard:5,storm:505,
  text:[null,null,null,null,'Інженер відкриває платформу за 8 с, далі машина чекає вашого наказу. Насип короткий, але лежить під гарматами Батарейного горба. Дорога через село довша й тихіша. Млинова гора в центрі — очі їхньої батареї. Полюють на машини з обох боків.|An engineer opens a platform in 8 s, then the truck waits for your order. The causeway is short but lies under the guns of Battery Knoll. The road through the village is longer and quieter. Mill Hill in the middle is their battery’s eyes. Trucks are hunted from both sides.|Инженер открывает платформу за 8 с, дальше машина ждёт вашего приказа. Насыпь короткая, но лежит под орудиями Батарейного бугра. Дорога через село длиннее и тише. Мельничная гора в центре — глаза их батареи. На машины охотятся с обеих сторон.',null],
  lines:{open:[2,'Дев’ять хвилин. Далі шлюз закриється, навіть якщо я лишуся зовні.','Nine minutes. Then the lock closes, even if I am still outside.','Девять минут. Потом шлюз закроется, даже если я останусь снаружи.'],load:[1,'Пасажири на борту. Виберіть машину і дайте наказ рухатися до шлюзу.','Passengers aboard. Select the transport and order it to the lock.','Пассажиры на борту. Выберите машину и направьте её к шлюзу.'],safe:[1,'Вона тут. Спить, тримає мій старий ліхтарик. Дякую, командирко.','She is here. Asleep, holding my old torch. Thank you, Commander.','Она здесь. Спит, держит мой старый фонарик. Спасибо, командир.'],hunt:[2,'Вони перехопили частоту. Шукають машини, і не лише спереду.','They have our frequency. They are looking for the trucks, and not only ahead.','Они перехватили частоту. Ищут машины, и не только впереди.'],lost:[1,'Машину втрачено. Лишається запасна платформа.','We lost a truck. There is still the reserve platform.','Машина потеряна. Остаётся запасная платформа.']},
  fail:{cars:'Втрачено забагато машин. Не ведіть їх без прикриття й не лишайте позаду.|Too many trucks were lost. Do not move them without cover and do not leave them behind.|Потеряно слишком много машин. Не ведите их без прикрытия и не оставляйте позади.',time:'Шлюз закрито. Розділіть загін і відкривайте дві платформи одночасно.|The lock has closed. Split the squad and open two platforms at once.|Шлюз закрыт. Разделите отряд и открывайте две платформы сразу.'},
  limit:()=>540,
  setup(o){
   const [x,y]=this.start;o.squad('tank tank tank mech scout hover hover rocket rocket rifle rifle engineer engineer engineer',[x+4,y-4],4);
   for(const [k,name,p]of STOP){o.node(k,name,p);o.scan(p)}o.a.clear(...LOCK,3);o.scan(LOCK,4);
   o.pack('A','rifle rocket scout',[61,72],{fall:[84,74]});o.pack('B','tank rifle rocket',[68,90],{fall:[80,92]});o.pack('C','tank rocket rifle',[84,107],{fall:[96,102]});
   o.pack('M','rifle rocket',[78,95]);o.pack('K','rocket rifle',[90,62]);o.build('tk','turret',[87,67]);
   o.pack('L','tank rocket hover',[108,84]);o.build('tl','turret',[108,79],1,o.hard?950:620);o.pack('S',o.hard?'tank rocket rifle':'tank rocket',[97,101]);
   o.pack('R','scout hover tank',[118,90]);
   o.battery({eyes:[[77,93],[80,98],[70,76]],tubes:[[89,58],[92,59]],reach:15});o.d.next=1e6;
  },
  reserve:o=>({at:[118,90],wake:60,feed:{every:85,from:130,types:'scout rocket',at:[120,92]},cap:5,stakes:o.list('cars').map(u=>({x:u.x,y:u.y,w:2})),keep:[[97,101],[84,74]]}),
  tick(o,dt){
   const {s,a,d}=o;
   for(const [k]of STOP){const n=o.id(k);if(n.team===0&&!d.lists.picked?.includes(n.id)){(d.lists.picked??=[]).push(n.id);const p=a.free(n.x+1.5,n.y+1.5)||n,u=o.truck('cars',[p.x,p.y]);u.speed*=.86;if(d.lists.cars.length===1){d.next=s.time+(o.hard?30:42);o.step(1)}o.say('load',d.lists.cars.length<3)}}
   const cars=o.list('cars'),picked=d.lists.picked?.length||0;
   for(const u of cars)if(far(u,P(LOCK))<3){o.set('saved',o.n('saved')+1);d.lists.cars=d.lists.cars.filter(i=>i!==u.id);o.gone(u);if(o.n('saved')>=2)return 1;o.say('safe');a.checkpoint()}
   const live=o.list('cars').length,saved=o.n('saved');if(picked-live-saved>o.n('lost')){o.set('lost',picked-live-saved);o.note('car');o.say('lost',true)}
   if(s.time>=d.next&&live){d.next=s.time+(o.hard?58:72);o.say('hunt');const goal=cars.sort((p,q)=>o.count(p,8)-o.count(q,8))[0]||P(LOCK);o.raid(d.wave%2?['scout','rocket','tank']:['hover','rifle','scout'],goal,[{at:[118,96],via:[[102,97]]},{at:[118,76],via:[[98,75]]},{at:[14,92],via:[[34,97]]},{at:[60,118],via:[[66,112]]}])}
   if(saved+live+3-picked<2){d.fail='cars';return -1}return 0;
  },
  marks(o){const d=o.d,r=[],need=2-o.n('saved')-o.list('cars').length;for(const [k]of STOP){const n=o.id(k);if(n.team!==0)r.push(at(n,n.name,need>0))}for(const u of o.list('cars'))r.push(at(u,L('ТРАНСПОРТ','TRANSPORT','ТРАНСПОРТ'),false));r.push(pt(LOCK,L('ШЛЮЗ','LOCK','ШЛЮЗ'),o.list('cars').length>0));return r},
  status:o=>L('У шлюзі','Through','У шлюза')+' '+o.n('saved')+'/2  ·  '+L('У дорозі','En route','В пути')+' '+o.list('cars').length+'  ·  '+clock(540-o.s.time)
 });

 // ---- 07 -------------------------------------------------------------------
 const T9=[110,40];
 add({id:'open_mic',air:2,theatre:'foundry',credits:8500,minutes:'5–10',start:[36,66],yard:8,
  text:[null,null,null,null,'У стіні троє воріт. Північний реактор живить гармати північних воріт, південний — південних. Тунель без гармат, але вузький. Поки ваші сили за стіною, ворог б’є по базі через ті ворота, де вас немає. Біля вежі тримайте хвилину або зруйнуйте її прямим наказом.|The wall has three gates. The north reactor feeds the guns of the north gate, the south one those of the south gate. The tunnel has no guns but is narrow. While your forces are beyond the wall, the enemy strikes the base through the gate you are not at. Hold the tower for a minute or destroy it by direct order.|В стене трое ворот. Северный реактор питает орудия северных ворот, южный — южных. Тоннель без орудий, но узкий. Пока ваши силы за стеной, враг бьёт по базе через те ворота, где вас нет. Держите башню минуту или разрушьте её прямым приказом.',null],
  lines:{open:[0,'Чуєте наказ? Жінка поруч зі мною зараз мовчить. Почніть з реакторів.','Hear that order? The woman next to me is silent. Start with the reactors.','Слышите приказ? Женщина рядом со мной сейчас молчит. Начните с реакторов.'],one:[0,'Реактор згас. Гармати на його воротах мовчать.','Reactor down. The guns on its gate are silent.','Реактор погас. Орудия на его воротах молчат.'],off:[2,'Захист знято. Інженера до вежі, якщо хочете дати їй слово. Або накажіть знести вежу.','Grid down. Send an engineer to give her the air. Or order the tower down.','Защита снята. Дайте ей слово, отправив инженера. Или снесите башню.'],mic:[1,'Запис вимкнено. Відкриваю мікрофон. Прикрийте нас одну хвилину!','Recording stopped. Opening the microphone. Cover us for one minute!','Запись выключена. Открываю микрофон. Прикройте нас на минуту!'],home:[0,'База під ударом, а всі сили за стіною. Поверніть когось.','The base is under attack and everyone is beyond the wall. Send someone back.','База под ударом, а все силы за стеной. Верните кого-нибудь.']},
  fail:{base:'Базу втрачено. Лишайте на воротах заслін, коли йдете за стіну.|The base is lost. Leave a picket at the gates when you go beyond the wall.|База потеряна. Оставляйте заслон у ворот, когда уходите за стену.',tower:'Ефір обірвався. Вежу треба втримати цілою всю хвилину.|The broadcast was cut. The tower must stand for the whole minute.|Эфир оборвался. Башня должна простоять всю минуту.'},
  end:{burn:'О 05:17 уперше запала тиша. Дорогу відкрито, але решта міст так і не почули диспетчерку. Вона бере олівець і починає писати дванадцять листів.|At 05:17 there was silence for the first time. The road is open, but the other cities never heard the dispatcher. She picks up a pencil and starts twelve letters.|В 05:17 впервые стало тихо. Дорога открыта, но остальные города так и не услышали диспетчера. Она берёт карандаш и начинает писать двенадцать писем.'},
  limit:()=>900,alone:o=>o.s.buildings.some(b=>b.team===0&&b.hp>0&&['barracks','factory'].includes(b.type)),
  setup(o){
   const [x,y]=this.start;base(o,[['hq',x,y],['refinery',x-5,y-2],['power',x-4,y+4],['power',x,y+5],['power',x-4,y-7],['factory',x+5,y+1],['barracks',x+5,y+6],['radar',x-8,y+3],['lab',x-8,y+7],['turret',x+9,y-6],['turret',x+10,y+7]]);o.a.unit('harvester',0,x-7,y-5);
   o.squad('mech tank tank tank artillery scout hover rocket rocket rifle engineer engineer',[x+9,y-2],3);
   o.build('P1','power',[74,33]);o.build('P2','power',[90,84]);const t=o.build('T','radar',T9);t.echoTower=true;
   o.build('n1','turret',[62,37]);o.build('n2','turret',[62,46]);o.build('s1','turret',[62,71]);o.build('s2','coil',[62,80]);o.build('f','factory',[104,30]);o.build('t1','turret',[104,46]);
   o.pack('N','tank rifle rocket',[65,41],{fall:[80,42]});o.pack('Z','tank mech rocket',[66,76],{fall:[84,78]});o.pack('U','rocket rifle',[63,96]);
   o.pack('P','rocket rifle tank rocket',[75,36]);o.pack('Q','tank rocket scout rocket',[90,81]);o.pack('T','mech tank rocket rocket hover',[107,43]);
   o.pack('R','tank hover scout rocket',[98,58]);
   o.battery({eyes:[[86,57],[74,41],[84,80]],tubes:[[101,36],[103,38]],reach:15});
   for(const p of [[74,33],[90,84],T9])o.scan(p);o.d.next=85;
  },
  reserve:o=>({at:[98,58],wake:100,feed:{every:75,from:140,types:'tank rocket',at:[103,34]},cap:7,ways:[[[70,41],[52,42]],[[70,76],[52,70]],[[62,96],[48,90]]],stakes:[{x:36,y:66,w:2}],keep:[[74,33],[90,84],T9]}),
  tick(o,dt){
   const {s,a,d}=o,p1=taken(o.id('P1')),p2=taken(o.id('P2')),tower=o.id('T');if(!standing(o)){d.fail='base';return -1}
   o.dark(['n1','n2'],p1);o.dark(['s1','s2'],p2);if((p1||p2)&&o.once('one')){o.say('one');o.step(d.phase,p1?'north':'south')}
   if(o.ours.length>4&&o.ours.every(u=>u.x>58)&&o.foes.some(u=>u.x<56))o.say('home');
   if(p1&&p2&&!d.phase){o.step(1);o.help('engineer rocket tank',[46,60]);o.say('off')}
   if(!alive(tower)){if(!d.phase||d.phase===2){d.fail='tower';return -1}d.route='burn';return 1}
   if(d.phase&&tower.team===0&&d.phase===1){o.step(2,'voice');d.next=s.time+4;o.say('mic')}
   if(d.phase===2){d.clock+=dt;if(d.clock>=60)return 1}
   const doors=[{at:[118,28]},{at:[92,30]},{at:[112,62]},{at:[88,58]}];
   if(d.phase===1&&o.lump()){const m=o.mass();if(far(m,P(T9))<24&&o.once('meet')){o.raid(['tank','rocket','rocket','tank'],m,doors);o.raid(['rocket','tank','rifle'],m,doors,{quiet:true,other:true})}}
   if(s.time>=d.next){const last=d.phase===2;d.next=s.time+(last?20:78);
    if(last){o.raid(d.wave%2?['tank','scout','rocket']:['hover','tank','rifle'],tower,doors);if(o.lump())o.raid(['tank','rocket','rocket'],tower,doors,{quiet:true,other:true})}
    else o.raid(d.wave%3===2?['tank','tank','rocket','scout']:['scout','tank','rocket','rifle'],{x:40,y:66},[{at:[72,41],via:[[56,41]]},{at:[72,76],via:[[56,75]]},{at:[70,97],via:[[56,96]]}])}
   return 0;
  },
  marks(o){const r=[];for(const [k,t]of [['P1',L('РЕАКТОР N','REACTOR N','РЕАКТОР N')],['P2',L('РЕАКТОР S','REACTOR S','РЕАКТОР S')]])if(!taken(o.id(k)))r.push(at(o.id(k),t));if(o.d.phase)r.push(at(o.id('T'),L('ВЕЖА 9','TOWER 9','БАШНЯ 9')));return r},
  status:o=>o.d.phase===2?L('Захистіть вежу','Hold tower','Защитите башню')+'  '+Math.floor(o.d.clock)+'/60'+S():o.d.phase===1?L('Вежа • захопіть або знищте','Tower • capture or destroy','Башня • захватите или уничтожьте'):L('Вимкніть реактори','Disable reactors','Отключите реакторы')+'  '+['P1','P2'].filter(k=>taken(o.id(k))).length+'/2'
 });

 // ---- 08 -------------------------------------------------------------------
 const TAPE=[['A',[54,62]],['B',[84,93]],['C',[96,43]]],R8=[18,98],TURN={P1:[[42,70],[56,58],[64,48]],P2:[[70,84],[86,94],[84,106],[70,110]]};
 add({id:'glass',air:0,theatre:'badlands',minutes:'3–6',start:R8,yard:4,
  text:[null,null,null,null,'Самописці крихкі. Навідники з Мінометної гори б’ють по скупченнях від 5 машин, і снаряд біля запису його знищить. Два розбиті записи — кінець. З Солоного горба видно всі дозори. Читайте двома малими групами: 8 с без ворогів у радіусі 3 клітинок. Батареї сядуть за 6 хв.|The recorders are fragile. Spotters on Mortar Hill call fire on groups of 5 or more, and a shell near a tape destroys it. Two broken tapes end the mission. Salt Knoll shows every patrol. Read with two small groups: 8 s with no enemy within 3 tiles. The batteries die in 6 min.|Самописцы хрупкие. Наводчики с Миномётной горы бьют по скоплениям от 5 машин, и снаряд рядом с записью её уничтожит. Две разбитые записи — конец. С Соляного бугра видны все дозоры. Читайте двумя малыми группами: 8 с без врагов в радиусе 3 клеток. Батареи сядут через 6 мин.',null],
  lines:{open:[1,'Вона завжди стукала так у двері. Два короткі, один довгий.','That was her knock. Two short, one long.','Так она стучала в дверь. Два коротких, один длинный.'],hill:[0,'З висоти видно всі три дозори. Обирайте, кого обійти.','From here we see all three patrols. Pick the one to avoid.','С высоты видны все три дозора. Выбирайте, кого обойти.'],one:[0,'Є перша плівка. Дозор розвертається до вас.','One tape secured. Patrol turning your way.','Есть первая запись. Дозор идёт к вам.'],break:[1,'Снаряд накрив самописець! Ще одного ми не втратимо.','A shell hit the recorder! We cannot lose another.','Снаряд накрыл самописец! Ещё одного терять нельзя.'],home:[1,'Це Лада. Вона жива! Назад до R, я зведу записи.','It’s Lada. She’s alive! Back to R. I’ll splice the tapes.','Это Лада. Она жива! Назад к R, я сведу записи.'],cut:[0,'Вони перерізають дорогу до R. Обходьте або проривайтеся разом.','They are cutting the road to R. Go round or break through together.','Они перерезают дорогу к R. Обходите или прорывайтесь вместе.']},
  fail:{few:'Записи прочитано, але нести їх нікому: до R мають дійти троє. Бережіть екіпажі й не повертайтеся дорогою, яку перерізали.|The tapes are read, but there is nobody left to carry them: three must reach R. Spare the crews and do not return by the road they have cut.|Записи прочитаны, но нести их некому: до R должны дойти трое. Берегите экипажи и не возвращайтесь дорогой, которую перерезали.',tapes:'Два самописці розбито снарядами. Не збирайте загін біля запису: навідники б’ють по скупченню.|Two recorders were smashed by shells. Do not gather the squad near a tape: the spotters fire on crowds.|Два самописца разбиты снарядами. Не собирайте отряд у записи: наводчики бьют по скоплению.',time:'Батареї сіли. Два малі загони встигають прочитати два записи одночасно.|The batteries died. Two small teams can read two tapes at the same time.|Батареи сели. Два малых отряда успеют прочитать две записи одновременно.'},
  limit:()=>360,
  setup(o){
   o.squad('scout scout tank tank tank hover rocket rocket rifle rifle',[R8[0]+3,R8[1]-3],3);
   for(const [k,p]of TAPE){o.a.clear(...p,2);o.scan(p)}
   o.pack('P1','scout rifle rocket',TURN.P1[0]);o.pack('P2','tank rocket rifle',TURN.P2[0]);o.pack('C','tank rocket rocket',[98,45]);o.pack('H','rocket rifle tank',[78,66]);o.pack('G','rifle rocket',[56,60]);o.pack('V','rifle rocket',[83,90]);
   o.battery({eyes:[[74,66],[88,82],[70,58],[89,47]],tubes:[[79,62],[81,64]],need:o.easy?7:5,reach:18});
  },
  slow(o){const d=o.d;for(const k of ['P1','P2']){const l=o.group(k);if(!l.length||o.n('call'+k)>o.s.time)continue;const way=TURN[k],i=o.n('leg'+k),q=P(way[i%way.length]);if(l.every(u=>far(u,q)<4.5||u.target)||!l.some(u=>u.order)){o.set('leg'+k,i+1);o.send(l,[way[(i+1)%way.length]])}}},
  shell(o,p){for(const [k,q]of TAPE)if(far(p,P(q))<2.7&&o.n('t'+k)<8&&!o.n('x'+k)){o.set('x'+k);o.set('broken',o.n('broken')+1);o.a.blast(q[0],q[1],1.4);o.note('tape');o.say('break',true)}},
  tick(o,dt){
   const {s,a,d}=o,read=TAPE.filter(([k])=>o.n('t'+k)>=8).length;
   if(o.n('broken')>1){d.fail='tapes';return -1}
   if(o.ours.some(u=>far(u,{x:50,y:88})<4.5)&&s.time>=o.n('peek')){o.set('peek',s.time+9);o.say('hill');for(const k of ['P1','P2','C','H']){const u=o.group(k)[0];if(u)s.scans.push({x:u.x,y:u.y,radius:4.5,life:9.5})}}
   if(d.phase<2)for(const [k,p]of TAPE){if(o.n('x'+k)||o.n('t'+k)>=8)continue;const was=o.n('t'+k),done=o.hold('t'+k,p,{r:3,need:1,time:8,leak:.4},dt);
    if(was<1&&o.n('t'+k)>=1&&!o.n('ring'+k)){o.set('ring'+k);const g=['P1','P2'].map(q=>[q,o.group(q)]).filter(q=>q[1].length).sort((x,y)=>far(x[1][0],P(p))-far(y[1][0],P(p)))[0];if(g){o.set('call'+g[0],s.time+30);o.send(g[1],[p])}}
    if(done){a.checkpoint();if(read===0)o.say('one')}}
   if(read>=2&&d.phase<2){o.step(2);o.say('home');d.next=s.time+10;const m=o.mass();o.raid(['tank','scout','rocket'],m,[{at:[112,68],via:[[90,68]]},{at:[58,118],via:[[66,111]]},{at:[60,24],via:[[56,42]]}])}
   if(d.phase===2){if(o.ours.length<3){d.fail='few';return -1}if(s.time>=d.next&&o.once('cut')){o.say('cut');o.raid(['rocket','rifle','scout','tank'],[30,95],[{at:[28,114],via:[[24,106]]},{at:[24,44],via:[[18,76]]}],{quiet:true})}if(o.count(R8,5)>=3)return 1}
   return 0;
  },
  marks(o){const r=[];if(o.d.phase<2)for(const [k,p]of TAPE)r.push(pt(p,o.n('x'+k)?L('РОЗБИТО','BROKEN','РАЗБИТО'):o.n('t'+k)>=8?k+' ✓':k+' '+Math.floor(o.n('t'+k))+'/8',!o.n('x'+k)&&o.n('t'+k)<8));r.push(pt(R8,'R '+(o.d.phase===2?Math.min(3,o.count(R8,5))+'/3':''),o.d.phase===2));return r},
  status:o=>L('Записи','Tapes','Записи')+' '+TAPE.filter(([k])=>o.n('t'+k)>=8).length+'/2'+(o.n('broken')?'  ·  '+L('розбито','broken','разбито')+' '+o.n('broken'):'')+'  ·  '+clock(360-o.s.time)
 });

 // ---- 09 -------------------------------------------------------------------
 const LANE={N:[[88,40],[76,32],[62,31],[44,32],[26,38],[8,40]],M:[[80,63],[61,64],[40,64],[8,64]],D:[[90,88],[78,96],[62,98],[44,96],[26,90],[8,88]]},FORK=[98,64],K9=[80,63],B9=[62,31];
 add({id:'switchyard',air:1,theatre:'floodplain',minutes:'4–5',start:[34,64],yard:4,
  text:[null,null,null,'Знищте 3 із 4 кур’єрів, перш ніж вони дістануться західних воріт.|Stop 3 of 4 couriers before they reach the western gates.|Уничтожьте 3 из 4 курьеров до западных ворот.',
   'Три переправи. На розвилці кур’єр обирає ту, де вас найменше, тож одна купа завжди стоїть не там. Стрілка K (двоє бійців, 8 с) закриває середній міст, заряд B (інженер, 6 с) — північний. Дві втечі — поразка.|Three crossings. At the fork a courier picks the one you guard least, so a single heap is always in the wrong place. Switch K (two fighters, 8 s) closes the middle bridge, charge B (an engineer, 6 s) the northern one. Two escapes end the mission.|Три переправы. На развилке курьер выбирает ту, где вас меньше всего, поэтому одна куча всегда стоит не там. Стрелка K (двое бойцов, 8 с) закрывает средний мост, заряд B (инженер, 6 с) — северный. Два побега — поражение.',null],
  lines:{open:[0,'Стрілка 12. Три мости, а вас один загін. Подумайте, які закрити.','Switch 12. Three bridges and one squad. Think about which ones to close.','Стрелка 12. Три моста, а вас один отряд. Подумайте, какие закрыть.'],order:[2,'Не відкривайте пакети. Це наказ.','Do not open the dispatches. That is an order.','Не вскрывайте пакеты. Это приказ.'],slip:[1,'Один прорвався. Далі без помилок.','One slipped through. No more mistakes.','Один прорвался. Дальше без ошибок.'],points:[0,'Стрілку переведено. Середнім мостом більше ніхто не поїде.','Switch thrown. Nobody will use the middle bridge now.','Стрелка переведена. По среднему мосту больше никто не поедет.'],bridge:[1,'Північний міст у воді. Лишається менше доріг.','The north bridge is in the water. Fewer roads left.','Северный мост в воде. Дорог осталось меньше.'],last:[0,'Двоє є. Ще один, і диспетчери не отримають наказу.','Two down. One more and the dispatchers never see the order.','Двое есть. Ещё один, и диспетчеры не получат приказа.']},
  fail:{escape:'Два кур’єри втекли. Вони йдуть туди, де вас найменше: закрийте міст або розділіть загін.|Two couriers got away. They go where you are weakest: close a bridge or split the squad.|Два курьера ушли. Они едут туда, где вас меньше: закройте мост или разделите отряд.'},
  setup(o){
   o.squad('tank tank tank scout scout hover rocket rocket rocket rifle rifle engineer engineer',[30,60],4);
   for(const p of [K9,B9,[61,64],[62,98],FORK])o.scan(p);
   o.pack('N','rocket rifle tank',[78,46]);o.pack('D','rocket rifle scout',[78,82]);o.pack('K','tank rocket rifle',[82,62],{fall:[96,62]});o.pack('F','tank rocket mech',[99,62]);
   o.battery({eyes:[[76,44],[76,79],[94,60]],tubes:[[112,60],[112,68]],reach:15});o.d.next=52;
  },
  open(o){return Object.keys(LANE).filter(k=>k==='M'?!o.n('points'):k==='N'?!o.n('bridge'):true)},
  tick(o,dt){
   const {s,a,d}=o,open=this.open(o);
   if(!o.n('points')&&o.hold('K',K9,{r:3.4,need:2,time:8},dt)){o.set('points');o.step(1,'points');o.say('points')}
   if(!o.n('bridge')){const e=s.units.some(u=>u.team===0&&u.hp>0&&u.type==='engineer'&&far(u,P(B9))<4)&&!o.count(B9,3,1);d.n.B=e?o.n('B')+dt:0;if(d.n.B>=6){o.set('bridge');o.step(1,'bridge');o.say('bridge');a.blast(62,31,2);
    for(let y=28;y<=34;y++)for(let x=60;x<=64;x++){const i=y*s.mapSize+x;if(s.surfaces[i]===2){s.tiles[i]=2;s.surfaces[i]=1}}for(const u of [...s.units])if(Math.abs(u.x-62)<2.6&&Math.abs(u.y-31)<3.6)a.hit(u,240,{x:62,y:31,type:'artillery',team:2});a.land?.()}}
   const sent=o.n('sent');
   if(sent<4&&s.time>=d.next){o.set('sent',sent+1);d.next=s.time+46;const p=a.free(121,64)||{x:121,y:64},u=a.spawn('scout',1,p.x,p.y);u.maxHp=u.hp=o.hard?620:o.easy?380:500;u.speed=2.05;u.convoy=true;u.courier=true;u.grp='Q';u.leg=0;(d.lists.run??=[]).push(u.id);
    const g=['scout','rifle','rocket','tank'].slice(0,sent?o.easy?2:3:2).map((t,i)=>{const q=a.free(122,62+i*1.4);return q&&a.spawn(t,1,q.x,q.y)}).filter(Boolean);g.forEach(v=>{v.grp='E'+sent;v.speed=Math.max(v.speed,2)});if(!sent)o.say('order');a.alarm(u)}
   // The way is chosen at the fork, by what the courier's scouts can see of us.
   for(const u of (d.lists.run||[]).map(a.entity)){
    if(!alive(u)||u.evacuated)continue;const no=(d.lists.run||[]).indexOf(u.id);
    if(u.lane==null){if(far(u,P(FORK))<3){const guard=k=>LANE[k].slice(0,4).reduce((m,p)=>m+o.count(p,7),0)+(k==='M'?.5:0)+((no*5+k.charCodeAt(0))%3)*.2;u.lane=open.sort((x,y)=>guard(x)-guard(y))[0];u.leg=0}else if(!u.order)u.order={kind:'move',x:FORK[0],y:FORK[1]}}
    if(u.lane!=null){if(!open.includes(u.lane)&&u.leg<2){u.lane=open[0];u.leg=0;u.order=null}const way=LANE[u.lane],q=P(way[u.leg]);if(far(u,q)<2.4){if(u.leg===way.length-1){u.courier=false;o.gone(u);o.set('slip',o.n('slip')+1);o.note('slip');if(o.n('slip')>1){d.fail='escape';return -1}o.say('slip');continue}u.leg++;u.order=null}const t=P(way[u.leg]);if(!u.order){u.path=[];u.order={kind:'move',x:t.x,y:t.y}}}
    const g=o.group('E'+no);for(const [i,v]of g.entries())if(!v.target&&far(v,u)>2.5&&(!v.order||far(v.order,u)>3.5)){v.hold=false;v.path=[];v.order={kind:'attackmove',x:u.x+(u.vxSim||0)*2+(i%2?1.4:-1.4),y:u.y+(u.vySim||0)*2+(i>1?1.6:-.4)}}
   }
   const live=(d.lists.run||[]).map(a.entity).filter(alive).length,kills=o.n('sent')-live-o.n('slip');if(kills>o.n('kills')){o.set('kills',kills);if(kills===2)o.say('last');if(kills>=3)return 1;a.checkpoint()}
   // Meanwhile somebody always probes the emptiest picket.
   if(s.time>=(o.n('probe')||78)){o.set('probe',s.time+55);const goal=open.map(k=>P(LANE[k][k==='M'?1:2])).filter(p=>o.count(p,8)).sort((p,q)=>o.count(p,8)-o.count(q,8))[0];if(goal)o.raid(['tank','rocket','scout'],goal,[{at:[118,40],via:[[90,40]]},{at:[118,88],via:[[90,88]]},{at:[120,64],via:[[98,64]]}])}
   return 0;
  },
  marks(o){const r=[],open=this.open(o);if(!o.n('points'))r.push(pt(K9,'K '+Math.floor(o.n('K'))+'/8'));if(!o.n('bridge'))r.push(pt(B9,'B '+Math.floor(o.n('B'))+'/6',false));if(open.includes('M'))r.push(pt([61,64],L('МІСТ','BRIDGE','МОСТ'),false));r.push(pt([62,98],L('ГРЕБЛЯ','DAM','ДАМБА')));for(const id of o.d.lists.run||[]){const u=o.a.entity(id);if(alive(u)&&!u.evacuated)r.push(at(u,L('КУР’ЄР','COURIER','КУРЬЕР')))}return r},
  status(o){const wait=o.n('sent')<4?'  ·  '+L('наступний','next','следующий')+' '+Math.max(0,Math.ceil(o.d.next-o.s.time))+S():'';return L('Зупинено','Stopped','Остановлено')+' '+o.n('kills')+'/3  ·  '+L('Втекли','Escaped','Ушли')+' '+o.n('slip')+'/2'+wait}
 });

 // ---- 10 -------------------------------------------------------------------
 const S10=[66,62],H10=[92,40],J10=[96,90];
 add({id:'firstlight',air:2,theatre:'foundry',credits:5500,minutes:'3–6',start:[36,70],yard:8,
  text:[null,null,null,'Передайте маршрут із точки S. Захистіть штаб.|Transmit the route from S. Protect HQ.|Передайте маршрут из точки S. Защитите штаб.',
   'Глушник J на горі вдвічі сповільнює передачу, щогла H прискорює її в півтора раза. Удари йдуть по черзі на S і на штаб — туди, де вас менше. Навідники з Насипу накривають скупчення біля S. 60 с тиші поспіль закривають канал.|Jammer J on its hill halves the broadcast, mast H speeds it by half. Attacks alternate between S and HQ, wherever you are weaker. Spotters on the Embankment shell crowds at S. 60 s of silence in a row closes the channel.|Глушитель J на горе вдвое замедляет передачу, мачта H ускоряет её в полтора раза. Удары идут по очереди на S и на штаб — туда, где вас меньше. Наводчики с Насыпи накрывают скопления у S. 60 с тишины подряд закрывают канал.',null],
  lines:{open:[1,'Я бачу її ліхтар. Передавач на схід від штабу.','I see her lantern. The transmitter is east of HQ.','Вижу её фонарь. Передатчик к востоку от штаба.'],live:[0,'Передача пішла. Тримайте колію!','We’re live. Hold the line!','Передача пошла. Держите путь!'],jam:[1,'Вони заглушили канал. Відтисніть їх від антени.','Signal jammed. Clear the antenna.','Канал заглушён. Очистите антенну.'],mast:[1,'Щогла наша. Сигнал чистіший, передаємо швидше.','The mast is ours. The signal is clean, we can send faster.','Мачта наша. Сигнал чище, передаём быстрее.'],clean:[0,'Глушник замовк. Канал чистий.','The jammer is silent. The channel is clear.','Глушитель замолчал. Канал чист.'],hush:[1,'Ще трохи тиші, і диспетчери закриють канал!','A little more silence and dispatch will close the channel!','Ещё немного тишины, и диспетчеры закроют канал!']},
  fail:{base:'Штаб утрачено. Не ставте всіх біля передавача: другий удар завжди йде на базу.|HQ is lost. Do not put everyone at the transmitter: every second attack goes for the base.|Штаб потерян. Не ставьте всех у передатчика: каждый второй удар идёт на базу.',silence:'Канал закрито. Біля S увесь час має лишатися хтось живий.|The channel closed. Somebody must stay alive at S all the time.|Канал закрыт. У S всё время должен оставаться кто-то живой.'},
  limit:()=>540,alone:o=>o.s.buildings.some(b=>b.team===0&&b.hp>0&&['barracks','factory'].includes(b.type)),
  setup(o){
   const [x,y]=this.start;base(o,[['hq',x,y],['refinery',x-5,y-2],['power',x-4,y+4],['power',x,y+5],['factory',x+4,y-6],['barracks',x+5,y+5],['radar',x-8,y+3],['turret',x+6,y]]);o.a.unit('harvester',0,x-7,y-5);
   o.squad('tank tank mech scout rocket rocket rifle rifle artillery engineer',[x+9,y-2],3);
   for(const p of [S10,H10,J10])o.scan(p);o.a.clear(...S10,2.4);o.a.clear(...H10,2);
   o.build('J','radar',J10,1,900);o.build('tj','turret',[91,87]);
   o.pack('J','tank rocket rocket rifle',[93,89]);o.pack('H','tank rocket rifle rifle',[90,42]);o.pack('C','tank mech rocket',[103,60]);o.pack('E','rifle rocket',[72,84]);
   o.pack('R','tank scout rocket hover',[104,64]);
   o.battery({eyes:[[71,81],[80,48],[92,63]],tubes:[[105,60],[107,62]],reach:20});o.d.next=60;
  },
  reserve:o=>({at:[104,64],wake:90,feed:{every:70,from:120,types:'tank rocket',at:[108,64]},cap:6,ways:[[[80,24],[56,24]],[[62,104],[44,90]]],stakes:[{x:36,y:70,w:1.8},{x:66,y:62}],keep:[H10,J10]}),
  tick(o,dt){
   const {s,d}=o,jam=o.up('J'),near=o.count(S10,4.2,1),here=o.count(S10,4.2);if(!standing(o)){d.fail='base';return -1}
   if(!jam&&o.once('quiet')){o.step(d.phase,'jammer');o.say('clean')}
   if(!o.n('mast')&&o.hold('H',H10,{r:3.6,need:2,time:8},dt)){o.set('mast');o.step(d.phase,'mast');o.say('mast')}
   const on=here>0&&!near;if(on&&!d.phase){o.step(1);o.say('live')}
   if(d.phase){const rate=(jam?.5:1)*(o.n('mast')?1.5:1);if(on){d.clock+=dt*rate;o.set('hush',0)}else{o.set('hush',o.n('hush')+dt);if(near&&here)o.say('jam');if(o.n('hush')>32)o.say('hush');if(o.n('hush')>=60){d.fail='silence';return -1}}if(d.clock>=75)return 1}
   if(s.time>=d.next){d.next=s.time+(d.phase?40:55);const hq={x:36,y:70},goal=d.wave%2===(o.count(hq,10)<o.count(S10,8)?0:1)?hq:P(S10),big=d.wave>3?['tank']:[];
    o.raid([...(d.wave%3===1?['tank','rocket','rifle']:['scout','tank','rocket']),...big],goal,goal===hq?[{at:[76,16],via:[[58,24]]},{at:[78,118],via:[[52,96]]},{at:[18,46]}]:[{at:[116,60],via:[[84,62]]},{at:[78,16],via:[[76,40]]},{at:[82,112],via:[[72,92]]}])}
   return 0;
  },
  marks(o){const r=[pt(S10,'S')];if(o.up('J'))r.push(at(o.id('J'),L('J • ГЛУШНИК','J • JAMMER','J • ГЛУШИТЕЛЬ')));if(!o.n('mast'))r.push(pt(H10,'H '+Math.floor(o.n('H'))+'/8'));return r},
  status:o=>L('Передача','Broadcast','Передача')+' '+Math.floor(o.d.clock)+' / 75  ·  ×'+((o.up('J')?.5:1)*(o.n('mast')?1.5:1)).toFixed(2).replace(/0$/,'')+(o.n('hush')>8?'  ·  '+L('тиша','silence','тишина')+' '+Math.floor(o.n('hush'))+'/60':'')
 });

 // ---- 11 -------------------------------------------------------------------
 const WAY={A:[[30,70],[48,61],[64,60],[80,53],[96,56],[112,64]],B:[[28,92],[44,103],[62,102],[78,102],[92,90],[102,76],[112,64]]},R11=[112,64],GATE={A:[48,61],B:[44,103]};
 add({id:'last_mile',air:0,theatre:'badlands',minutes:'3–6',start:[20,82],yard:4,
  text:[null,null,null,'Утримайте A або B протягом 7 с. Доведіть 2 з 3 машин до R за 6 хв.|Hold A or B for 7 s. Get 2 of 3 trucks to R in 6 min.|Удерживайте A или B 7 с. Доведите 2 из 3 машин до R за 6 мин.',
   'Дорога A коротка, але під двома гарматами реактора P на горі. Дорога B довга й повз Сортувальну гірку. Коли колона рушить, з тилу підуть переслідувачі, а попереду стане засідка: потрібні і голова, і хвіст. Без прикриття водії стають.|Road A is short but lies under two guns fed by reactor P on its hill. Road B is long and passes the Hump Yard. Once the column moves, pursuers come from behind and an ambush forms ahead: you need both a head and a tail. Drivers stop without cover.|Дорога A короткая, но под двумя орудиями реактора P на горе. Дорога B длинная и мимо Сортировочной горки. Когда колонна тронется, с тыла пойдут преследователи, а впереди встанет засада: нужны и голова, и хвост. Без прикрытия водители стоят.',null],
  lines:{open:[1,'Почуєте два короткі й один довгий — це наші. Прикрийте переїзд.','Two short blasts and one long. That’s our convoy. Cover the crossing.','Два коротких и один длинный — это наши. Прикройте переезд.'],A:[0,'Їдемо через греблю. Реактор P живить обидві гармати.','Taking the dam. Reactor P feeds both guns.','Едем через дамбу. Реактор P питает обе пушки.'],B:[0,'Йдемо об’їздом. Лада бачить фари позаду.','Taking the detour. Lada sees headlights behind us.','Идём в обход. Лада видит фары позади.'],lame:[0,'У крайньої машини тріснув міст, вона відстає. Чекати її чи везти дві — вирішуйте ви.','The last truck has a cracked axle and is falling behind. Wait for it or bring two: your call.','У крайней машины треснул мост, она отстаёт. Ждать её или везти две — решайте вы.'],rear:[1,'Позаду колони чужі машини. Залиште когось у хвості.','Strangers behind the column. Leave someone at the tail.','За колонной чужие машины. Оставьте кого-нибудь в хвосте.'],front:[0,'Попереду засідка. Розвідайте дорогу до машин.','Ambush ahead. Scout the road before the trucks.','Впереди засада. Разведайте дорогу до машин.'],one:[1,'Перша машина на станції. Чекаємо ще одну.','First truck at the station. We need one more.','Первая машина на станции. Ждём ещё одну.'],lost:[0,'Втратили машину. Решту треба довести обидві.','One down. Both remaining trucks have to make it.','Потеряли машину. Остальные должны пройти обе.'],minute:[1,'Ще хвилина. Колію ось-ось перекриють.','One minute. They’re about to close the line.','Минута до перекрытия пути.']},
  fail:{cars:'Колону втрачено. Ворог бив там, де не було прикриття: тримайте групу попереду і групу позаду.|The column is lost. The enemy struck where there was no cover: keep one group ahead and one behind.|Колонна потеряна. Враг бил там, где не было прикрытия: держите группу впереди и группу позади.'},
  limit:()=>360,
  setup(o){
   o.squad('tank tank tank mech scout rocket rocket rocket rifle rifle hover',[22,79],4);for(let i=0;i<3;i++){const u=o.truck('cars',[13+i*1.7,84+i*.8]);if(!i&&!o.easy)u.lame=1}
   for(const p of [GATE.A,GATE.B,R11])o.scan(p);
   o.build('P','power',[62,43]);o.build('g1','turret',[72,53]);o.build('g2','turret',[86,59]);o.scan([62,43]);
   o.pack('A','tank rocket rifle',[52,60],{fall:[66,58]});o.pack('P','rocket rifle tank',[64,46]);o.pack('B','rocket rifle rifle',[48,102],{fall:[64,100]});o.pack('H','rocket rocket tank',[67,86]);o.pack('Y','scout rifle rocket',[88,97]);
   o.pack('R','tank tank rocket scout',[98,74]);
   o.battery({eyes:[[80,60],[64,84],[84,101]],tubes:[[104,47],[106,45]],reach:15});
  },
  reserve:o=>({at:[98,74],wake:60,stakes:o.d.phase?o.list('cars').map(u=>({x:u.x,y:u.y,w:2})):[],keep:[[66,59],[78,102]]}),
  tick(o,dt){
   const {s,a,d}=o,cars=o.list('cars');o.dark(['g1','g2'],!o.up('P'));
   if(!d.phase)for(const k of ['A','B'])if(o.hold(k,GATE[k],{r:3.6,need:2,time:7},dt)){o.step(1,k);o.say(k);d.next=s.time+16;break}
   if(d.phase){
    if(!o.easy&&cars.length===3&&s.time>(d.next-6))o.say('lame');
    const way=WAY[d.route];let lead=0;for(const u of cars){o.drive(u,way);lead=Math.max(lead,u.leg)}
    if(s.time>=d.next){d.next=s.time+48;const tail=cars.sort((p,q)=>p.leg-q.leg)[0];o.say('rear');if(tail)o.raid(d.wave%2?['tank','scout','rocket']:['scout','scout','rifle'],tail,[{at:[8,72],via:[[24,74]]},{at:[10,96],via:[[26,92]]}],{quiet:true})}
    if(lead>=way.length-3&&o.once('front')){o.say('front');o.raid(o.hard?['tank','rocket','rifle']:['tank','rocket','rocket','rifle'],way.at(-2),[{at:[118,52]},{at:[118,78]}],{quiet:true})}
    for(const u of cars)if(far(u,P(R11))<3){o.set('saved',o.n('saved')+1);d.lists.cars=d.lists.cars.filter(i=>i!==u.id);o.gone(u);if(o.n('saved')>=2)return 1;o.say('one');a.checkpoint()}
   }
   const lost=3-o.n('saved')-o.list('cars').length;if(lost>o.n('lost')){o.set('lost',lost);o.note('car');o.say('lost')}if(lost>1){d.fail='cars';return -1}
   if(s.time>300)o.say('minute');return 0;
  },
  marks(o){const r=[];if(!o.d.phase){for(const k of ['A','B'])r.push(pt(GATE[k],k+' '+Math.floor(o.n(k))+'/7'));if(o.up('P'))r.push(at(o.id('P'),'P',false))}else{if(o.d.route==='A'&&o.up('P'))r.push(at(o.id('P'),'P',false));for(const u of o.list('cars'))r.push(at(u,(u.waits?'‖ ':'')+L('МАШИНА','TRUCK','МАШИНА')))}r.push(pt(R11,'R',!!o.d.phase));return r},
  status:o=>(o.d.phase?o.d.route+' → R   ':'A / B   ')+o.n('saved')+'/2   ·   '+clock(360-o.s.time)
 });
})();
