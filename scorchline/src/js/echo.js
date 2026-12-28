
/* Three new operations, persistent phase, contact and transport state. */
(()=>{
'use strict';
const L=(uk,en,ru)=>({uk,en,ru})[AshI18n.language],C=AshCampaign;
const ids=['carrier','night_train','open_mic'];
const script=[
 [L('Мертва частота','Dead Frequency','Мёртвая частота'),L('Крейдяний кряж','Chalk Ridge','Меловая гряда'),
 L('Штаб замовк. Щоранку о 05:17 дві старі щогли передають стукіт. Мир упізнав, як чергові депо колись викликали машиніста. Цього разу хтось відповів з-під землі.','HQ has gone quiet. Every morning at 05:17 two masts carry the same tapping. Myr knows the old depot call for a driver. Today someone answered from underground.','Штаб умолк. В 05:17 две мачты передают стук. Мир узнал старый вызов машиниста. Сегодня кто-то ответил из-под земли.'),
 L('Захопіть обидві щогли й передавайте сигнал 45 с.','Take both masts and transmit for 45 s.','Займите обе мачты и передавайте сигнал 45 с.'),
 L('Інженер займає вузол за 8 с. Перший сигнал приведе підкріплення. Ворог біля щогли заглушить ефір.','Engineers take a relay in 8 s. First contact brings help. Enemies at a mast interrupt the signal.','Инженер занимает узел за 8 с. Первый сигнал приведёт подкрепление. Враг у мачты прерывает связь.'),
 L('Крізь шум пробився голос дитини. «Тату, на шостій холодно». Мир зняв навушники. Його доньку викреслили зі списків три зими тому.','A small voice cut through. “Dad, it’s cold on platform six.” Myr took off his headset. His daughter had been declared dead three winters ago.','Сквозь шум пробился детский голос. «Папа, на шестой холодно». Мир снял наушники. Его дочь вычеркнули из списков три зимы назад.')],
 [L('Рейс без номера','Unlisted Service','Рейс без номера'),L('Заплава • Депо 6','Floodplain • Depot 6','Пойма • Депо 6'),
 L('У тунелі застряг нічний потяг. За списками його пасажири давно загинули. Орлов відкриє шлюз на один рейс. До настання бурі виведіть людей із двох платформ.','A night train is trapped in the tunnel. The passengers are listed as dead. Orlov can open the lock once. Get people off two platforms before the storm.','В тоннеле застрял ночной поезд. Его пассажиры числятся погибшими. Орлов откроет шлюз на один рейс. До бури вывезите людей с двух платформ.'),
 L('Займіть дві з трьох платформ. Доведіть обидва транспорти до шлюзу за 9 хв.','Take two of three platforms. Get both transports to the lock within 9 minutes.','Займите две из трёх платформ. Доведите оба транспорта до шлюза за 9 мин.'),
 L('Станьте біля платформи. Транспорт чекає вашого наказу рухатися. У разі втрати одного є третя платформа.','Stand by a platform. Each transport needs a move order. Lose one and the third platform is your reserve.','Встаньте у платформы. Транспорту нужен приказ на движение. При потере машины есть третья платформа.'),
 L('У першій машині спали діти. У другій жінка підняла руку, коли з гучномовця пролунав наказ Легіону. «Це мій голос. Дайте мені його назад».','The first truck was full of sleeping children. In the second a woman heard the Legion order over the loudspeaker. “That’s my voice. I want it back.”','В первой машине спали дети. Во второй женщина услышала приказ Легиона. «Это мой голос. Верните его мне».')],
 [L('Право голосу','A Voice of Our Own','Право голоса'),L('Ливарня • Вежа 9','Foundry • Tower 9','Литейная • Башня 9'),
 L('Серед вивезених — диспетчерка, чий голос Легіон змонтував у наказ про випалення. Вежа досі його повторює. Вона просить хвилину біля мікрофона.','One survivor is the dispatcher whose voice the Legion spliced into the burn order. The tower is still repeating it. She asks for one minute at the microphone.','Среди спасённых диспетчер, чей голос Легион смонтировал в приказ о выжигании. Башня всё ещё его повторяет. Ей нужна минута у микрофона.'),
 L('Вимкніть обидва реактори. Захопіть вежу й утримуйте 60 с або знищте її прямим наказом.','Disable both reactors. Capture the tower and hold it for 60 s, or order its destruction.','Отключите оба реактора. Захватите башню и удерживайте 60 с или прикажите её уничтожить.'),
 L('Інженер може захопити реактори й вежу. Війська не чіпають вежу самостійно. Обидва рішення завершують кампанію.','An engineer can claim reactors and tower. Squads will spare the tower unless ordered. Either choice ends the campaign.','Инженер захватывает реакторы и башню. Бойцы сами башню не трогают. Оба решения завершают кампанию.'),
 L('«Черговим усіх станцій. Людей пропускати. Я відповідаю». Спершу клацнув один замок. Потім на табло, один за одним, засвітилися назви всіх дванадцяти міст.','“All stations. Let the people through. I take responsibility.” A lock clicked. Then all twelve city names lit up on the board, one by one.','«Дежурным всех станций. Людей пропускать. Я отвечаю». Щёлкнул замок. На табло одно за другим зажглись названия всех двенадцати городов.')]];
const lines=[
 [1,L('Тихо. Знову. Два короткі, один довгий. Це ж наше депо.','Quiet. There. Two short, one long. That’s our depot.','Тихо. Снова. Два коротких, один длинный. Наше депо.')],
 [2,L('Перший канал ваш. Відправляю резерв. На гряді вже помітили сигнал.','First link up. Sending reserves. They saw the signal on the ridge.','Первый канал ваш. Высылаю резерв. На гряде заметили сигнал.')],
 [0,L('Обидва канали в ефірі. Вони йдуть від кар’єру. Тримайте щогли!','Both links live. They are coming from the quarry. Hold the masts!','Оба канала в эфире. Они идут из карьера. Держите мачты!')],
 [2,L('Дев’ять хвилин. Далі шлюз закриється, навіть якщо я лишуся зовні.','Nine minutes. Then the lock closes, even if I am still outside.','Девять минут. Потом шлюз закроется, даже если я останусь снаружи.')],
 [1,L('Пасажири на борту. Виберіть машину і дайте наказ рухатися до шлюзу.','Passengers aboard. Select the transport and order it to the lock.','Пассажиры на борту. Выберите машину и направьте её к шлюзу.')],
 [1,L('Вона тут. Спить, тримає мій старий ліхтарик. Дякую, командирко.','She is here. Asleep, holding my old torch. Thank you, Commander.','Она здесь. Спит, держит мой старый фонарик. Спасибо, командир.')],
 [0,L('Чуєте наказ? Жінка поруч зі мною зараз мовчить. Почніть з реакторів.','Hear that order? The woman next to me is silent. Start with the reactors.','Слышите приказ? Женщина рядом со мной сейчас молчит. Начните с реакторов.')],
 [2,L('Захист знято. Інженера до вежі, якщо хочете дати їй слово. Або накажіть знести вежу.','Grid down. Send an engineer to give her the air. Or order the tower down.','Защита снята. Дайте ей слово, отправив инженера. Или снесите башню.')],
 [1,L('Запис вимкнено. Відкриваю мікрофон. Прикрийте нас одну хвилину!','Recording stopped. Opening the microphone. Cover us for one minute!','Запись выключена. Открываю микрофон. Прикройте нас на минуту!')],
 [0,L('Втрачено зв’язок зі щоглою. Відновіть обидва канали.','Link interrupted. Restore both channels.','Потеряна связь с мачтой. Восстановите оба канала.')],
 [2,L('Вони перехопили частоту. Машини на підході до шлюзу!','They have our frequency. Vehicles approaching the lock!','Они перехватили частоту. Машины идут к шлюзу!')]];
script.forEach(([name,region,brief,goal,intel,debrief],i)=>C.missions.push({id:ids[i],type:'echo',name,region,brief,goal,intel,debrief,duration:'0'+(i+5)+'  /  '+['3–8','9','5–14'][i]+' '+L('хв','min','мин'),credits:[5500,0,8500][i],theatre:['badlands','floodplain','foundry'][i],tint:['dust','ash','industrial'][i],radio:[]}));
const unlocked=C.unlocked;C.unlocked=i=>i>=4&&i<7||unlocked(i);
const live=e=>e&&e.hp>0,own=e=>live(e)&&e.team===0;
function setup(s,a){
 const i=s.mission.index-4,d=s.mission.echo={v:1,i,marks:[],history:[],clock:0,wave:0,phase:0,cars:[],saved:[],picked:[],next:1e6};
 const [x,y]=[[56,73],[12,84],[61,47]][i];s.mission.start={x,y};s.classic=false;s.nextWave=1e9;s.weather=i===1?505:145;
 const mark=(name,x,y)=>{a.clear(x,y,2.3);let e={kind:'node',id:a.id(),name,x,y,type:'relay',team:2,owner:-1,hp:1,maxHp:1,captureTeam:-1,progress:0};s.nodes.push(e);d.marks.push(e.id)};
 if(i!==1){
  for(const [t,dx,dy]of [['hq',0,0],['refinery',-4,0],['power',-3,4],['power',0,4],['factory',4,1],['barracks',4,5],['radar',-7,4],['turret',2,-4]])a.building(t,0,x+dx,y+dy);
  a.unit('harvester',0,x-7,y-1);if(i===2){a.building('lab',0,x-7,y+1);a.building('power',0,x-3,y-4)}
 }
 const team=['tank tank scout mech hover rocket rifle rifle engineer engineer','tank tank tank scout hover hover rocket rocket rifle engineer engineer engineer mech','mech tank tank tank artillery scout hover rocket rocket engineer engineer'][i].split(' ');
 team.forEach((t,j)=>{let u=a.unit(t,0,x+3.6+(j%4)*1.32,y-1.9-Math.floor(j/4)*1.25);if(j<5)a.select(u.id)});
 if(i===0){mark('A • 517',67,60);mark('B • 517',84,75);a.building('power',1,87,63);a.building('turret',1,82,69)}
 if(i===1){mark('06 / A',28,78);mark('06 / B',39,90);mark('06 / C',48,71);d.exit={x:68,y:84};a.clear(68,84,3);s.scans.push({...d.exit,radius:4,life:1e8})}
 if(i===2){
  for(const [t,x,y]of [['power',76,34],['power',90,47],['radar',92,23]]){let b=a.building(t,1,x,y);if(t==='radar')b.echoTower=true;d.marks.push(b.id)}
  for(const [t,x,y]of [['turret',75,36],['turret',86,46],['coil',88,27],['factory',96,29]])a.building(t,1,x,y);d.next=85
 }
 const guards=[[['scout',69,61],['rifle',70,62],['rocket',71,58],['tank',80,74],['rifle',82,73],['rocket',85,72],['scout',75,68]],
 [['rifle',27,74],['scout',28,75],['rocket',32,79],['tank',35,86],['rocket',42,89],['rifle',39,87],['hover',48,68],['tank',51,70],['rocket',49,74],['tank',58,81],['scout',60,77],['rifle',58,76]],
 [['rifle',76,39],['tank',77,37],['rocket',78,35],['scout',78,33],['tank',86,45],['mech',90,42],['rocket',87,49],['tank',86,30],['rocket',91,28],['hover',94,24],['mech',95,20]]][i];
 for(const [t,x,y]of guards){const u=a.unit(t,1,x,y);u.hold=u.opGarrison=true}
 for(const id of d.marks){const e=a.entity(id);s.scans.push({x:e.x,y:e.y,radius:3,life:1e8})}
}
function tick(s,a,dt){
 const d=s.mission.echo,M=d.marks.map(a.entity),linked=M.filter(own).length;
 function call(n){d.history.push(n);d.history=d.history.slice(-24);let [k,t]=lines[n];a.voice(C.characters[k].name,t,n)}
 function raid(x,y,goal,types){if(s.difficulty==='hard')types.push('rocket');if(s.difficulty==='easy')types=types.slice(0,2);
  types.forEach((t,i)=>{const p=a.free(x+(i%3)*1.5,y+Math.floor(i/3)*1.5);if(p)a.spawn(t,1,p.x,p.y).order={kind:'attackmove',x:goal.x,y:goal.y}});s.wave++;a.alarm(goal)}
 if(!d.opening&&s.time>=2){d.opening=true;call(d.i*3)}
 if(d.i!==1&&!s.buildings.some(b=>own(b)&&b.type==='hq')&&!s.units.some(u=>own(u)&&u.type==='mcv'))return -1;
 if(d.i===0){
  const online=linked===2&&!s.units.some(u=>live(u)&&u.team===1&&M.some(n=>Math.hypot(u.x-n.x,u.y-n.y)<2.4));
  if(linked&&!d.phase){d.phase=1;const n=M.find(own);const list=[];for(const [j,t]of ['tank','engineer','rocket','mech'].entries()){const p=a.free(n.x-2+j,n.y+2);if(p)list.push(a.spawn(t,0,p.x,p.y))}window.Stage?.deliver(s,list);d.next=s.time+36;call(1);a.checkpoint()}
  if(online&&d.phase===1){d.phase=2;d.next=s.time+6;call(2);a.checkpoint()}
  if(d.online&&!online)call(9);d.online=online;d.clock=Math.max(0,d.clock+(online?dt:-dt*.25));
  if(s.time>=d.next){const k=d.wave++%2;raid(k?96:78,k?81:51,M[k],d.wave%3===0?['tank','rocket','scout']:['scout','rifle','rocket']);d.next=s.time+(d.phase===2?23:55)}
  return d.clock>=45?1:0
 }
 if(d.i===1){
  if(s.time>=540)return -1;
  for(const e of M)if(own(e)&&!d.picked.includes(e.id)){
   const p=a.free(e.x+1,e.y+1);if(!p)continue;d.picked.push(e.id);
   const u=a.spawn('harvester',0,p.x,p.y);u.convoy=true;u.hold=true;u.order=null;u.speed*=.81;d.cars.push(u.id);
   call(4);if(d.cars.length===1)d.next=s.time+24;a.checkpoint()
  }
  for(const id of d.cars){const u=a.entity(id);if(own(u)&&!d.saved.includes(id)&&Math.hypot(u.x-68,u.y-84)<2.8){
   d.saved.push(id);u.evacuated=true;u.hp=0;u.order=null;if(d.saved.length===2)return 1;call(5);a.checkpoint()
  }}
  const moving=d.cars.filter(id=>own(a.entity(id))).length;
  if(s.time>=d.next){call(10);raid(64,69,d.exit,d.wave++%2?['tank','rifle']:['scout','rocket','rifle']);d.next=s.time+78}
  return moving+d.saved.length+3-d.picked.length<2||!s.units.some(u=>own(u)&&!u.convoy)&&moving+d.saved.length<2?-1:0
 }
 const tower=M[2],offline=M.slice(0,2).every(e=>!live(e)||own(e));
 if(offline&&!d.phase){d.phase=1;const list=[];for(const [j,t]of ['engineer','rocket','tank'].entries()){const p=a.free(s.mission.start.x+4+j*1.4,s.mission.start.y-2);if(p)list.push(a.spawn(t,0,p.x,p.y))}window.Stage?.deliver(s,list);call(7);a.checkpoint()}
 if(!live(tower)){if(!offline||d.phase===2)return -1;d.burn=true;return 1}
 if(offline&&own(tower)&&d.phase===1){d.phase=2;d.next=s.time+3;call(8);a.checkpoint()}
 if(d.phase===2){d.clock+=dt;if(d.clock>=60)return 1}
 if(s.time>=d.next){const k=d.wave++%2,last=d.phase===2;raid(last?k?78:96:94,last?k?17:37:54,last?tower:s.mission.start,last?(k?['tank','scout','rocket']:['hover','tank','rifle']):['scout','tank','rocket']);d.next=s.time+(last?21:95)}
 return 0
}
function marks(s,a){
 const d=s.mission.echo,M=d.marks.map(a.entity),r=[];
 const add=(e,label,focus=true)=>{if(live(e)||e&&e===d.exit)r.push({x:e.x,y:e.y,label,focus,id:e.id})};
 if(d.i===0)for(const n of M)add(n,n.name+(own(n)?' ✓':''),!own(n));
 if(d.i===1){
  for(const n of M)if(!d.picked.includes(n.id))add(n,n.name,d.cars.filter(id=>live(a.entity(id))).length+d.saved.length<2);
  for(const id of d.cars)if(!d.saved.includes(id))add(a.entity(id),L('ТРАНСПОРТ','TRANSPORT','ТРАНСПОРТ'),false);
  add(d.exit,L('ШЛЮЗ','LOCK','ШЛЮЗ'))
 }
 if(d.i===2){for(const n of M.slice(0,2))if(!own(n))add(n,L('РЕАКТОР','REACTOR','РЕАКТОР'));if(d.phase)add(M[2],L('ВЕЖА 9','TOWER 9','БАШНЯ 9'))}
 return r
}
function status(s,a){
 const d=s.mission.echo,M=d.marks.map(a.entity),sec=L(' с',' s',' с'),time=Math.max(0,Math.ceil(540-s.time));
 if(!d.i)return L('Щогли','Masts','Мачты')+' '+M.filter(own).length+'/2  ·  '+L('Ефір','Signal','Эфир')+' '+Math.floor(d.clock)+'/45'+sec+(d.phase===2&&!d.online?'  ‖':'');
 if(d.i===1)return L('У шлюзі','Through','У шлюза')+' '+d.saved.length+'/2  ·  '+L('У дорозі','En route','В пути')+' '+d.cars.filter(id=>live(a.entity(id))).length+'  ·  '+Math.floor(time/60)+':'+String(time%60).padStart(2,'0');
 return d.phase===2?L('Захистіть вежу','Hold tower','Защитите башню')+'  '+Math.floor(d.clock)+'/60'+sec:d.phase===1?L('Вежа • захопіть або знищте','Tower • capture or destroy','Башня • захватите или уничтожьте'):L('Вимкніть реактори','Disable reactors','Отключите реакторы')+'  '+M.slice(0,2).filter(e=>!live(e)||own(e)).length+'/2'
}
function result(d,won){
 if(won)return d.burn?L('О 05:17 уперше запала тиша. Дорогу відкрито, але решта міст так і не почули диспетчерку. Вона бере олівець і починає писати дванадцять листів.','At 05:17 there was silence for the first time. The road is open, but the other cities never heard the dispatcher. She picks up a pencil and starts twelve letters.','В 05:17 впервые стало тихо. Дорога открыта, но города не услышали диспетчера. Она берёт карандаш и начинает писать двенадцать писем.'):script[d.i][5];
 return d.i===1?L('Шлюз закрито або втрачено транспорт. Займіть запасну платформу та рухайтеся до шлюзу з прикриттям.','The lock closed or transports were lost. Try the reserve platform and keep your escort close.','Шлюз закрыт или потеряны машины. Займите запасную платформу и прикройте транспорт.'):d.phase===2&&d.i===2?L('Ефір обірвався. Захистіть вежу й будівельний двір.','Transmission lost. Keep the tower and yard standing.','Связь оборвалась. Сохраните башню и строительный двор.'):L('Втрачено будівельний двір.','Construction yard lost.','Строительный двор потерян.')
}
function validate(m,s){
 const d=m.echo;if(!d||d.v!==1||ids[d.i]!==m.id||d.i+4!==m.index||![0,1,2].includes(d.phase)||!['clock','wave','next'].every(k=>Number.isFinite(d[k])&&d[k]>=0)||!['marks','picked','history','saved','cars'].every(k=>Array.isArray(d[k])&&d[k].length<=24&&d[k].every(Number.isSafeInteger))||d.marks.length!==(d.i?3:2)||d.history.some(i=>!lines[i])||d.i===1&&(d.exit?.x!==68||d.exit?.y!==84)||d.i<2&&d.marks.some(id=>!s.nodes?.some(n=>n.id===id)))throw Error('Invalid act II checkpoint')
}
window.Echo={L,lines,setup,tick,marks,status,result,validate}
})();

