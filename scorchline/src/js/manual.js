/* SCORCHLINE / Manual. The field manual: what wins a battle, then the keys that work now. */
window.Manual=(()=>{
 'use strict';
 const L=(uk,en,ru)=>({uk,en,ru})[AshI18n.language];
 const CARDS=[
  [L('Одна клавіша: свій бій','One key: your own way to fight','Одна клавиша: свой бой'),
   L('{j} змінює стан вибраної піхоти. «Світанок» за 1,2 с зариється: кулемет, далі й частіше, чоло окопу тримає кулі. «Легіон» кидається на штурм: швидше, з вогнем, але влучає лише зблизька. «Спектр» завмирає: далекий постріл крізь броню, потім 3 с на новий приціл. Ще раз {j} або наказ рухатись: стан знято.',
     '{j} changes the state of selected infantry. Dawn digs in within 1.2 s: a machine gun, longer reach, and a parapet that stops bullets from the front. Legion storms: faster, with fire, but accurate only up close. Spectre freezes: one long shot through armour, then 3 s to aim again. {j} again or an order to move ends it.',
     '{j} меняет состояние выбранной пехоты. «Рассвет» за 1,2 с окапывается: пулемёт, дальше и чаще, бруствер держит пули в лоб. «Легион» идёт на штурм: быстрее, с огнём, но метко лишь вблизи. «Спектр» замирает: дальний выстрел сквозь броню, затем 3 с на новый прицел. Ещё раз {j} или приказ двигаться: состояние снято.')],
  [L('Свої машини','Machines of your own','Свои машины'),
   L('Дослідіть їх у лабораторії. «Бастіон»: товстий лоб і ремонтний імпульс. «Сапфір» сам зварює пошкоджених і ставить ремонтну точку. «Жар» заливає землю вогнем. «Шквал» дає подвійний залп. «Приціл» із місця пробиває лоб. «Імпульс» глушить техніку кільцем розряду. Дія та сама: {j}.',
     'Research them in the laboratory. Bastion: a thick front and a repair pulse. Sapphire welds the wounded by itself and sets a repair point. Cinder covers the ground with fire. Squall fires a double salvo. Longshot pierces a front from a halt. Impulse silences machines with a ring of discharge. The key is the same: {j}.',
     'Исследуйте их в лаборатории. «Бастион»: толстый лоб и ремонтный импульс. «Сапфир» сам заваривает повреждённых и ставит ремонтную точку. «Жар» заливает землю огнём. «Шквал» даёт двойной залп. «Прицел» с места пробивает лоб. «Импульс» глушит технику кольцом разряда. Действие то же: {j}.')],
  [L('Вогонь, дим і розряд','Fire, smoke and discharge','Огонь, дым и разряд'),
   L('Палаюча земля ранить усіх, хто стоїть або їде крізь неї, і перекидається на сусідні машини. Сильний вогонь розбирає окоп. Дим ховає від прицілу, його зносить вітром. Заглушена машина не їде й не стріляє 3 секунди: бийте в цю мить.',
     'Burning ground hurts everyone who stands or drives in it and spreads to machines nearby. Heavy fire takes a trench apart. Smoke hides from aim and drifts with the wind. A silenced machine neither drives nor fires for 3 seconds: strike then.',
     'Горящая земля ранит всех, кто стоит или едет в ней, и перекидывается на соседние машины. Сильный огонь разбирает окоп. Дым прячет от прицела, его сносит ветром. Заглушённая машина не едет и не стреляет 3 секунды: бейте в этот миг.')],
  [L('Не їдьте купою','Do not drive in one heap','Не езжайте кучей'),
   L('Танк не стріляє крізь свій танк: шкода вдвічі менша, у піхоти на чверть. Розведіть машини, поставте частину вище або пустіть ракети й гармати позаду: їхній вогонь іде навісом.',
     'A tank cannot fire through its own tank: half the damage, a quarter less for infantry. Spread the hulls, put some higher, or keep rockets and guns behind: their fire goes over.',
     'Танк не стреляет сквозь свой танк: урон вдвое меньше, у пехоты на четверть. Разведите машины, поставьте часть выше или пустите ракеты и пушки позади: их огонь идёт навесом.')],
  [L('Бийте з двох боків','Strike from two sides','Бейте с двух сторон'),
   L('Ціль під вогнем з різних напрямків отримує на 25% більше шкоди. Лоб броні тримає удар, скошений лоб дає рикошет, борт і корма слабкі.',
     'A target under fire from different directions takes 25% more damage. Front armour holds, a slanted front throws shells aside, flanks and rear are weak.',
     'Цель под огнём с разных направлений получает на 25% больше урона. Лоб держит удар, скошенный лоб даёт рикошет, борт и корма слабые.')],
  [L('Займайте висоту','Take the high ground','Занимайте высоту'),
   L('Згори шкода до 20% більша, огляд ширший, а нерухома машина на висоті ще й краще захищена. Підйом повільніший, дорога швидша.',
     'From above, damage is up to 20% higher and you see farther; a hull standing on a height is also harder to hurt. Climbing is slower, roads are faster.',
     'Сверху урон до 20% выше, обзор шире, а неподвижная машина на высоте ещё и лучше защищена. Подъём медленнее, дорога быстрее.')],
  [L('Прикриття і вогонь','Cover and fire','Укрытие и огонь'),
   L('Стіни, скелі й остови зупиняють постріли. Піхота під вогнем лягає: стріляє рідше, але живе довше. Бочки вибухають і підривають сусідні.',
     'Walls, rocks and wrecks stop shots. Infantry under fire drops flat: it shoots less often but lives longer. Fuel drums explode and set off their neighbours.',
     'Стены, скалы и остовы останавливают выстрелы. Пехота под огнём ложится: стреляет реже, но живёт дольше. Бочки взрываются и подрывают соседние.')],
  [L('Бережіть екіпажі','Keep crews alive','Берегите экипажи'),
   L('Екіпаж зі званням має ім’я й одну рису: влучність, ремонт у затишші або витримка. Коли він гине, сусіди 12 секунд стріляють повільніше. Уцілілі йдуть з вами в наступну операцію кампанії.',
     'A crew with a rank has a name and one trait: accuracy, repairs in a lull, or a steady hand. When it dies, neighbours fire slower for 12 seconds. Survivors go with you to the next campaign operation.',
     'Экипаж со званием носит имя и имеет одну черту: меткость, ремонт в затишье или выдержка. Когда он гибнет, соседи 12 секунд стреляют медленнее. Уцелевшие идут с вами в следующую операцию кампании.')],
  [L('Постачання','Supply','Снабжение'),
   L('Без переробника, комбайнів або енергії запас снарядів тане: приблизно за хвилину армія стріляє, а база будує повільніше. Те саме стається з ворогом. Другий і третій завод одного виду прискорюють виробництво.',
     'Without a refinery, harvesters or power, supplies run down: within about a minute the army fires and the base builds more slowly. The same happens to the enemy. A second and a third plant of a kind speed production up.',
     'Без переработчика, комбайнов или энергии запас снарядов тает: примерно за минуту армия стреляет, а база строит медленнее. То же происходит с врагом. Второй и третий завод одного вида ускоряют производство.')],
  [L('Чого чекати від ворога','What to expect from the enemy','Чего ждать от врага'),
   L('Він стоїть на вузлах і висотах, збирає резерв проти великої колони, заходить збоку й навідується на базу, яку ви лишили без охорони. Батарея б’є, поки живий її навідник.',
     'It holds relays and heights, raises a reserve against a large column, comes round the side and visits a base you left unguarded. A battery fires as long as its spotter lives.',
     'Он стоит на узлах и высотах, собирает резерв против большой колонны, заходит сбоку и навещает базу, которую вы оставили без охраны. Батарея бьёт, пока жив её наводчик.')],
  [L('Три армії','Three armies','Три армии'),
   L('«Світанок»: товстий лоб і ремонт, найсильніший в обороні. «Легіон»: швидкий, підпалює техніку, подвійні ракетні залпи. «Спектр»: перший прицільний постріл з місця пробиває будь-який лоб, але влучання збиває приціл.',
     'Dawn: thick fronts and repairs, strongest when it holds. Legion: fast, sets vehicles on fire, double rocket salvos. Spectre: the first aimed shot from a halt goes through any front, but a hit spoils the aim.',
     '«Рассвет»: толстый лоб и ремонт, сильнее всего в обороне. «Легион»: быстрый, поджигает технику, двойные ракетные залпы. «Спектр»: первый прицельный выстрел с места пробивает любой лоб, но попадание сбивает прицел.')],
  [L('Кампанія','Campaign','Кампания'),
   L('17 місій у п’яти розділах. До цілі ведуть щонайменше два шляхи: розвідайте, де менше гармат. Перемоги й поточний бій зберігаються окремо.',
     '17 missions in five acts. At least two ways lead to a goal: scout where there are fewer guns. Victories and the current battle are saved separately.',
     '17 миссий в пяти главах. К цели ведут как минимум два пути: разведайте, где меньше пушек. Победы и текущий бой сохраняются отдельно.')]];
 const lmb=L('ЛКМ','LMB','ЛКМ'),rmb=L('ПКМ','RMB','ПКМ');
 const MOUSE=[
  [lmb+' / '+L('рамка','drag','рамка'),L('Вибрати війська','Select troops','Выбрать войска')],['Shift + '+lmb,L('Додати або прибрати з вибору','Add to or remove from the selection','Добавить или убрать из выбора')],
  [L('Тримати ','Hold ','Держать ')+rmb,L('Рухати карту','Move the map','Двигать карту')],['Ctrl + Shift + '+lmb,L('Атака в русі','Attack move','Атака в движении')],
  ['Ctrl / Alt + '+lmb,L('Стріляти примусово / їхати й давити','Force fire / force move and crush','Стрелять принудительно / ехать и давить')],['← ↑ → ↓',L('Камера; коліщатко змінює масштаб','Camera; the wheel zooms','Камера; колесо меняет масштаб')],
  ['Ctrl + 1…0 / 1…0',L('Записати / вибрати групу','Save / select a group','Записать / выбрать группу')],['Alt + Q W E R…',L('Замовити з відкритої вкладки','Order from the open tab','Заказать с открытой вкладки')],
  ['F1 / Esc',L('Довідка / скасувати або пауза','Manual / cancel or pause','Справка / отмена или пауза')],['F2',L('Камера бою та знімок','Battle camera and photo','Камера боя и снимок')],['Tab',L('Згорнути панель','Collapse the panel','Свернуть панель')],['Ctrl + S',L('Зберегти бій','Save the battle','Сохранить бой')]];
 const make=(tag,parent,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;parent?.append(e);return e};
 function table(el,rows){el.replaceChildren();for(const [k,t]of rows){make('dt',el,k);make('dd',el,t)}}
 function fill(){
  const cards=document.getElementById('manualCards'),j=Access.label('j');cards.replaceChildren();for(const [h,t]of CARDS){const s=make('section',cards);make('h3',s,h);make('p',s,t.replaceAll('{j}',j))}
  table(document.getElementById('manualMouse'),MOUSE);table(document.getElementById('manualKeys'),Access.list());
 }
 window.addEventListener('scorchline-keys',fill);
 return {fill};
})();
