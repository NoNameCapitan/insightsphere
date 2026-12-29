/* SCORCHLINE / Front. Consequences of losses, exposure under fire, commanding ground,
   short situational radio and the battle chronicle. Simulation time only. */
window.Front=(()=>{
 'use strict';
 const L=Echo.L,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),H=(x,y)=>Ridge.height(x,y);
 const DARK=11,WARM=5,HIGH=46,KEYS=new Set(['hq','power','refinery','factory','radar','lab']);
 ScorchPacks.add({id:'front-line',api:1,revision:1});

 const fresh=()=>({v:1,dark:[0,0],blind:0,cold:false,crests:[],said:{},saidAt:-30,log:[]});
 const num=(v,d=0)=>Number.isFinite(v)?v:d;
 function restore(s){
  const f=s.front,n=fresh(),t=num(s.time);
  if(f&&typeof f==='object'){
   n.dark=[0,1].map(i=>clamp(num(f.dark?.[i]),0,t+DARK));
   n.blind=clamp(num(f.blind),0,t+20);n.cold=f.cold===true;
   n.crests=(Array.isArray(f.crests)?f.crests:[]).filter(c=>Number.isFinite(c?.x+c?.y+c?.at)).slice(0,8).map(c=>({x:c.x,y:c.y,at:c.at,held:!!c.held}));
   for(const [k,v] of Object.entries(f.said||{}))if((LINES[k]||['breachN','breakinN','pushN'].includes(k))&&Number.isFinite(v))n.said[k]=Math.min(v,t);
   n.saidAt=Math.min(num(f.saidAt,-30),t);
   n.log=(Array.isArray(f.log)?f.log:[]).filter(e=>e&&STORY[e.k]&&Number.isFinite(e.t)).slice(-60).map(e=>({k:e.k,t:e.t,n:num(e.n,1)}));
  }
  s.front=n;
  for(const u of [...s.units||[],...s.buildings||[]])if(u.heat!=null&&!(u.heat>=0&&u.heat<=2&&Number.isFinite(u.heatAt)))delete u.heat;
  return n;
 }
 const data=s=>s.front?.v===1?s.front:restore(s);

 // ---- Energy -------------------------------------------------------------
 // A shortage bites harder than its size. Losing a reactor into a deficit trips the whole grid first,
 // and the radar needs a few seconds to come up again after any outage.
 function power(s,team,supply,demand){
  const left=Math.max(0,(s.front?.dark?.[team]||0)-s.time),dark=left>0,share=demand?supply/demand:1;
  const ratio=supply>=demand?1:clamp(.46*Math.pow(share,1.35),.08,.42);
  return {supply,demand,ok:!dark&&supply>=demand,dark,left,share:Math.min(1,share),ratio:dark?.03:ratio};
 }

 // ---- Exposure -----------------------------------------------------------
 // Share of full health lost in roughly the last three seconds. Decays without a per-tick cost.
 const heat=(s,e)=>e.heat?e.heat*Math.exp(-(s.time-(e.heatAt||0))/2.6):0;
 function hurt(s,e,amount){e.heat=Math.min(1.6,heat(s,e)+Math.max(0,amount)/e.maxHp);e.heatAt=s.time;}
 function danger(s,e){
  const h=heat(s,e);if(h<.11)return 0;
  return h>.34||e.hp/e.maxHp<h*1.35?2:1;
 }

 // ---- Radio --------------------------------------------------------------
 // [priority, cooldown, speaker, tone, variants]
 const LINES={
  hauler:[2,24,0,'warning',[['Харвестер втрачено. Без руди виробництво стане.','Harvester lost. No ore, no production.','Харвестер потерян. Без руды производство встанет.'],['Вони вибили харвестер. Прикрийте рудне поле.','They took out a harvester. Cover the ore field.','Они выбили харвестер. Прикройте рудное поле.']]],
  haulerKill:[1,40,2,'command',[['Їхній харвестер горить. Наступна хвиля буде слабшою.','Their harvester is burning. The next wave will be weaker.','Их харвестер горит. Следующая волна будет слабее.']]],
  crest:[1,45,0,'command',[['Висота наша. Бачимо далі, б’ємо далі.','The high ground is ours. We see further and shoot further.','Высота наша. Видим дальше, бьём дальше.'],['Закріпились на гребені. Не віддавайте його.','We hold the ridge. Do not give it up.','Закрепились на гребне. Не отдавайте его.']]],
  crestLost:[2,45,0,'warning',[['Висоту втрачено. Тепер вони дивляться на нас згори.','We lost the high ground. They are looking down on us now.','Высота потеряна. Теперь они смотрят на нас сверху.']]],
  push:[1,70,0,'command',[['Усі машини вперед. Тримати стрій.','All units forward. Hold the formation.','Все машины вперёд. Держать строй.'],['Штурм почався. Не розтягуйте колону.','The assault is on. Keep the column tight.','Штурм начался. Не растягивайте колонну.']]],
  wave:[2,50,2,'warning',[['Велика колона противника вийшла з бази. Готуйтесь.','A large enemy column has left its base. Get ready.','Большая колонна противника вышла с базы. Готовьтесь.'],['Вони кинули у штурм усе, що мали.','They are throwing everything into this assault.','Они бросили в штурм всё, что было.']]],
  raid:[2,55,2,'warning',[['Мала група обходить фланг. Йде до слабкого місця.','A small group is slipping round the flank, heading for a weak spot.','Малая группа обходит фланг. Идёт к слабому месту.'],['Рейд на тил. Перевірте харвестери.','Raid on the rear. Check your harvesters.','Рейд в тыл. Проверьте харвестеры.']]],
  counter:[3,60,2,'warning',[['Контратака. Вони чекали, поки ми ослабнемо.','Counter-attack. They waited for us to weaken.','Контратака. Они ждали, пока мы ослабнем.']]],
  reactor:[3,20,1,'warning',[['Реактор знищено. Мережа лягла, турелі мовчать.','Reactor destroyed. The grid is down and the turrets are silent.','Реактор уничтожен. Сеть легла, турели молчат.']]],
  reactorKill:[3,20,1,'command',[['Їхній реактор вибухнув. Турелі сліпі. Вперед, поки темно.','Their reactor is gone. Turrets are down. Go while it is dark.','Их реактор взорван. Турели слепы. Вперёд, пока темно.']]],
  radarKill:[2,30,2,'command',[['Їхній радар замовк. Вони більше не бачать наших слабких місць.','Their radar is silent. They can no longer see our weak spots.','Их радар замолчал. Они больше не видят наших слабых мест.']]],
  radar:[2,30,2,'warning',[['Радар втрачено. Карта гасне, розвідки немає.','Radar lost. The map is going dark and we have no intel.','Радар потерян. Карта гаснет, разведки нет.']]],
  factoryKill:[2,30,1,'command',[['Їхній завод зупинено. Броні в наступній хвилі не буде.','Their factory is down. Expect no armour in the next wave.','Их завод остановлен. Брони в следующей волне не будет.']]],
  factory:[3,30,1,'warning',[['Завод втрачено. Нової техніки не буде.','Factory lost. No new vehicles are coming.','Завод потерян. Новой техники не будет.']]],
  refineryKill:[2,30,1,'command',[['Їхня переробка горить. Гроші в них закінчуються.','Their refinery is burning. They are running out of money.','Их переработка горит. Деньги у них заканчиваются.']]],
  refinery:[3,30,1,'warning',[['Завод переробки втрачено. Частина запасів згоріла.','Refinery lost. Part of our reserves burned with it.','Завод переработки потерян. Часть запасов сгорела.']]],
  breakin:[2,90,0,'command',[['Колона прорвалась у їхню базу. Бийте по реакторах.','The column has broken into their base. Hit the reactors.','Колонна прорвалась на их базу. Бейте по реакторам.']]],
  breach:[3,70,0,'warning',[['Вони всередині нашої бази. Всіх назад.','They are inside our base. Everyone back.','Они внутри нашей базы. Все назад.']]],
  turn:[2,75,2,'warning',[['Вони кинули цей напрямок. Удар прийде з іншого боку.','They gave up on this road. The next blow comes from another side.','Они бросили это направление. Удар придёт с другой стороны.'],['Ворог міняє склад сил. Розвідайте фланги.','The enemy is changing his forces. Scout the flanks.','Враг меняет состав сил. Разведайте фланги.']]],
  caught:[2,75,0,'command',[['Перехоплення спрацювало. Вони йшли туди, де ми чекали.','The intercept paid off. They walked right where we were waiting.','Перехват сработал. Они шли туда, где мы ждали.'],['Їхній план був у нас. Колони більше немає.','We had their plan. The column is gone.','Их план был у нас. Колонны больше нет.']]],
  avenge:[2,60,2,'warning',[['За свої харвестери вони прийдуть по наші.','They will come for our harvesters to pay for theirs.','За свои харвестеры они придут за нашими.']]],
  blackout:[1,60,2,'command',[['Противник бачить, що в нас немає енергії. Чекайте удару.','The enemy sees our power is down. Expect a strike.','Противник видит, что у нас нет энергии. Ждите удара.']]]
 };
 const speakers=['volkova','mir','orlov'];
 function say(s,kind,api){
  const line=LINES[kind],f=data(s);if(!line||!api||s.over||s.mission?.watch)return false;
  const [rank,cool,who,tone,texts]=line,since=s.time-(f.said[kind]??-999);
  if(since<cool||s.time-f.saidAt<(rank>2?3:rank>1?8:14))return false;
  const n=(f.count=(f.count||0)+1)%texts.length,text=L(...texts[n]);
  f.said[kind]=f.saidAt=s.time;
  api.radio(speakers[who],text,tone);
  return true;
 }

 // ---- Chronicle ----------------------------------------------------------
 // sign: +1 helped us, -1 hurt us. Text is built on demand, so the save stays language-neutral.
 const STORY={
  crest:[1,'Зайнято висоту','High ground taken','Занята высота'],crestLost:[-1,'Втрачено висоту','High ground lost','Потеряна высота'],
  hauler:[-1,'Втрачено харвестер','Harvester lost','Потерян харвестер'],haulerKill:[1,'Знищено харвестер ворога','Enemy harvester destroyed','Уничтожен харвестер врага'],
  power:[-1,'Втрачено реактор','Reactor lost','Потерян реактор'],powerKill:[1,'Знищено реактор ворога','Enemy reactor destroyed','Уничтожен реактор врага'],
  refinery:[-1,'Втрачено переробку','Refinery lost','Потеряна переработка'],refineryKill:[1,'Знищено переробку ворога','Enemy refinery destroyed','Уничтожена переработка врага'],
  factory:[-1,'Втрачено завод','Factory lost','Потерян завод'],factoryKill:[1,'Знищено завод ворога','Enemy factory destroyed','Уничтожен завод врага'],
  radar:[-1,'Втрачено радар','Radar lost','Потерян радар'],radarKill:[1,'Знищено радар ворога','Enemy radar destroyed','Уничтожен радар врага'],
  lab:[-1,'Втрачено лабораторію','Laboratory lost','Потеряна лаборатория'],labKill:[1,'Знищено лабораторію ворога','Enemy laboratory destroyed','Уничтожена лаборатория врага'],
  hq:[-1,'Втрачено штаб','Headquarters lost','Потерян штаб'],hqKill:[1,'Знищено штаб ворога','Enemy headquarters destroyed','Уничтожен штаб врага'],
  push:[1,'Наш штурм','Our assault','Наш штурм'],wave:[-1,'Штурм противника','Enemy assault','Штурм противника'],
  raid:[-1,'Рейд противника','Enemy raid','Рейд противника'],counter:[-1,'Контратака противника','Enemy counter-attack','Контратака противника'],
  breakin:[1,'Прорив у базу ворога','Break-in to the enemy base','Прорыв на базу врага'],breach:[-1,'Ворог прорвався до бази','Enemy broke into the base','Враг прорвался на базу'],
  heavy:[-1,'Втрачено важкі машини','Heavy vehicles lost','Потеряны тяжёлые машины'],heavyKill:[1,'Знищено важкі машини','Heavy vehicles destroyed','Уничтожены тяжёлые машины'],
  prize:[1,'Здобич наша','Prize taken','Добыча наша'],prizeLost:[-1,'Здобич дісталась ворогу','Prize lost to the enemy','Добыча досталась врагу'],
  muster:[-1,'Ворог підняв резерв назустріч колоні','Enemy raised its reserve against the column','Враг поднял резерв навстречу колонне'],
  goal:[1,'Ціль виконано','Objective complete','Цель выполнена'],beaten:[1,'Рейд відбито','Raid beaten off','Рейд отражён'],
  post:[-1,'Втрачено позицію','Position lost','Потеряна позиция'],pump:[-1,'Помпа стала','A pump stopped','Помпа остановилась'],car:[-1,'Втрачено машину колони','Convoy truck lost','Потеряна машина колонны'],
  slip:[-1,'Кур’єр утік','Courier got away','Курьер ушёл'],tape:[-1,'Запис розбито','Tape destroyed','Запись разбита']
 };
 function note(s,k){
  const f=data(s),last=f.log.findLast?.(e=>e.k===k);
  // Repeated events in one fight become a single line with a counter.
  if(last&&s.time-last.t<(k==='heavy'||k==='heavyKill'?25:12)){last.n++;return}
  f.log.push({k,t:Math.round(s.time*10)/10,n:1});if(f.log.length>60)f.log.shift();
 }
 const WEIGHT={hq:9,hqKill:9,factory:6,factoryKill:6,power:6,powerKill:6,refinery:5,refineryKill:5,radar:5,radarKill:5,breach:5,breakin:5,counter:4,goal:4,post:6,car:6,pump:5,slip:6,tape:6,crestLost:3,crest:3,hauler:3,haulerKill:3,lab:3,labKill:3,wave:2,push:2,raid:2,muster:4};
 function story(s,max=8){
  const f=data(s),rank=e=>(WEIGHT[e.k]||1)+Math.min(4,e.n*.6)*(e.k.startsWith('heavy')?1.4:.5);
  return f.log.filter(e=>!e.k.startsWith('heavy')||e.n>1).map((e,i)=>({e,i,r:rank(e)})).sort((a,b)=>b.r-a.r||b.i-a.i).slice(0,max).sort((a,b)=>a.i-b.i)
   .map(({e})=>({t:e.t,good:STORY[e.k][0]>0,text:L(...STORY[e.k].slice(1))+(e.n>1?' ×'+e.n:'')}));
 }

 // ---- Losses -------------------------------------------------------------
 function loss(s,e,api){
  const f=data(s),t=e.team;if(t!==0&&t!==1||s.mission?.watch||e.convoy)return;
  const own=t===0,k=own?'':'Kill';
  if(e.kind==='unit'){
   if(e.type==='harvester'){note(s,'hauler'+k);if(own||api.visible(e))say(s,'hauler'+k,api)}
   else if(AshDynamics.mass(e.type)>=.7)note(s,'heavy'+k);
   return;
  }
  if(!KEYS.has(e.type))return;
  note(s,e.type+k);
  if(e.type==='power'){
   const p=api.power(t);
   if(p.supply<p.demand){
    f.dark[t]=s.time+DARK;s.effects.push({kind:'gridfall',team:t,x:e.x,y:e.y,life:DARK,max:DARK});
    api.log(own?L('Аварія мережі · '+DARK+' с без турелей, радара і виробництва','Grid failure · '+DARK+'s without turrets, radar or production','Авария сети · '+DARK+' с без турелей, радара и производства')
     :L('Мережа ворога впала · турелі не стріляють '+DARK+' с','Enemy grid down · turrets silent for '+DARK+'s','Сеть врага упала · турели молчат '+DARK+' с'),own?'warning':'success');
    say(s,own?'reactor':'reactorKill',api);
   }
  }else if(e.type==='refinery'){
   if(own){const burned=Math.round(Math.min(600,s.credits*.12));s.credits-=burned;if(burned>9)api.log(L('Згоріло запасів: ','Reserves burned: ','Сгорело запасов: ')+burned+' ¤','warning')}
   else s.enemyReserve=Math.max(0,(s.enemyReserve||0)*.78);
   say(s,'refinery'+k,api);
  }else if(e.type==='factory'){
   if(own){
    if(!s.buildings.some(b=>b.team===0&&b.type==='factory'&&b.hp>0))for(const q of s.unitQueue)if(api.producer(q.type)==='factory'&&!q.ready){
     // Whatever stood on the line burned with the hall.
     const kept=.5;if(s.classic&&q.paid!==undefined)q.paid*=kept;q.progress*=kept;break;
    }
   }else s.enemyRebuildTimer=Math.max(s.enemyRebuildTimer,70);
   say(s,'factory'+k,api);
  }else if(e.type==='radar'){if(own)f.blind=s.time+14;say(s,'radar'+k,api)}
 }

 // ---- Ground, assaults and breaches --------------------------------------
 let clock=0;
 function reset(){clock=0}
 function tick(s,dt,api){
  if(s.mission?.watch)return;
  clock-=dt;if(clock>0)return;clock=1.2;
  const f=data(s),own=[],foes=[];
  if(s.buildings.some(b=>b.team===0&&b.type==='radar'&&b.hp>0)){
   const lit=api.power(0).ok;if(!lit)f.cold=true;
   else if(f.cold){f.cold=false;f.blind=Math.max(f.blind,s.time+WARM);api.log(L('Струм є · радар запускається ','Power is back · radar restarting in ','Ток есть · радар запускается ')+WARM+' '+L('с','s','с'),'')}
  }else f.cold=false;
  for(const u of s.units){
   if(u.hp<=0||u.convoy||u.evacuated||!api.armed(u.type)||api.flying(u.type))continue;
   (u.team===0?own:u.team===1?foes:[]).push(u);
  }
  const near=(list,p,r)=>list.reduce((n,u)=>n+(Math.abs(u.x-p.x)<r&&Math.abs(u.y-p.y)<r&&Math.hypot(u.x-p.x,u.y-p.y)<r),0);
  if(s.mapSize>=104&&s.time>14){
   const home=s.buildings.find(b=>b.team===0&&b.type==='hq');
   for(const u of own){
    if((u.driveSpeed||0)>1.2||H(u.x,u.y)<HIGH||home&&Math.hypot(u.x-home.x,u.y-home.y)<13)continue;
    if(f.crests.some(c=>Math.hypot(c.x-u.x,c.y-u.y)<15&&(c.held||s.time-c.at<120)))continue;
    if(own.reduce((n,v)=>n+(Math.hypot(v.x-u.x,v.y-u.y)<5&&H(v.x,v.y)>=HIGH-6),0)<3)continue;
    f.crests=f.crests.filter(c=>c.held||Math.hypot(c.x-u.x,c.y-u.y)>=15).slice(-7);
    f.crests.push({x:u.x,y:u.y,at:s.time,held:true});note(s,'crest');say(s,'crest',api);
    s.effects.push({kind:'crest',x:u.x,y:u.y,life:2.4,max:2.4});break;
   }
   for(const c of f.crests)if(c.held&&!near(own,c,8)){
    c.held=false;const long=s.time-c.at>18;c.at=s.time;
    if(long&&near(foes,c,8)>1){note(s,'crestLost');say(s,'crestLost',api)}
   }
  }
  for(const b of s.buildings){
   if(b.hp<=0||!KEYS.has(b.type)||b.team===1&&!api.visible(b))continue;
   const k=b.team===0?'breach':'breakin';if(s.time-(f.said[k+'N']??-99)<60)continue;
   if(near(b.team===0?foes:own,b,b.team===0?7:8)>=(b.team===0?4:5)){f.said[k+'N']=s.time;note(s,k);say(s,k,api)}
  }
 }
 function ordered(s,units,kind,x,y,api){
  if(!['attack','attackmove'].includes(kind)||units.length<9||s.mission?.watch)return;
  const heavy=units.filter(u=>AshDynamics.mass(u.type)>=.7).length;
  if(heavy<4||units.reduce((n,u)=>n+Math.hypot(u.x-x,u.y-y),0)/units.length<11)return;
  const f=data(s);if(s.time-(f.said.pushN??-99)<60)return;f.said.pushN=s.time;note(s,'push');say(s,'push',api);
 }
 return {LINES,restore,power,heat,hurt,danger,say,note,story,loss,tick,ordered,reset,HIGH,blind:s=>(s.front?.blind||0)>s.time||(s.front?.dark?.[0]||0)>s.time};
})();
