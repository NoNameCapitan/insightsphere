// The voice of headquarters. Short spoken reports for events the player must not miss, and speech for every scripted radio line.
// Clips are looked up by a hash of the spoken text, so a changed line can never play an outdated recording.
(()=>{'use strict';
const L=(uk,en,ru)=>({uk,en,ru})[window.AshI18n?.language]||en;
// [priority, cooldown in seconds, uk|en|ru]
const LINES={
 online:[2,20,'Зв’язок зі штабом встановлено.|Command link established.|Связь со штабом установлена.'],
 assembled:[1,3,'Споруду зібрано. Вкажіть місце.|Structure assembled. Mark a site.|Сооружение собрано. Укажите место.'],
 built:[1,2.5,'Споруда в строю.|Structure online.|Сооружение в строю.'],
 unit:[0,3.2,'Підрозділ у строю.|Unit in the line.|Подразделение в строю.'],
 tech:[1,3,'Дослідження завершено.|Research finished.|Исследование завершено.'],
 funds:[1,6,'Бракує коштів.|Not enough credits.|Не хватает средств.'],
 power:[2,24,'Енергії бракує. Виробництво сповільнено.|Power is short. Production slowed.|Энергии не хватает. Производство замедлено.'],
 dark:[3,45,'Критична нестача енергії. Оборона відмовляє.|Critical power shortage. Our defences are failing.|Критическая нехватка энергии. Оборона отказывает.'],
 heard:[1,80,'Їхній план перехоплено. Напрямок на радарі.|Their plan is intercepted. Heading is on the radar.|Их план перехвачен. Направление на радаре.'],
 powerok:[1,24,'Мережу відновлено.|The grid is back.|Сеть восстановлена.'],
 base:[3,26,'Нашу базу атакують.|Our base is taking fire.|Нашу базу атакуют.'],
 hauler:[2,24,'Харвестер під вогнем.|Harvester under fire.|Харвестер под огнём.'],
 lost:[0,9,'Підрозділ втрачено.|We lost a unit.|Подразделение потеряно.'],
 razed:[2,8,'Споруду втрачено.|We lost a structure.|Сооружение потеряно.'],
 kill:[1,9,'Ворожу споруду знищено.|Enemy structure down.|Вражеское сооружение уничтожено.'],
 captured:[2,4,'Споруду захоплено.|Structure captured.|Сооружение захвачено.'],
 taken:[3,8,'Вони захопили нашу споруду.|They have taken our structure.|Они захватили наше сооружение.'],
 strike:[2,20,'Орбітальний удар готовий.|Orbital strike is ready.|Орбитальный удар готов.'],
 fire:[3,4,'Удар з орбіти. Ціль зафіксовано.|Orbital strike. Target locked.|Удар с орбиты. Цель зафиксирована.'],
 veteran:[1,12,'Екіпаж отримав звання.|A crew has been promoted.|Экипаж получил звание.'],
 sold:[1,2,'Споруду розібрано.|Structure sold.|Сооружение разобрано.'],
 repair:[1,3,'Ремонт почато.|Repairs under way.|Ремонт начат.'],
 cancel:[0,1.5,'Скасовано.|Cancelled.|Отменено.'],
 hold:[0,1.5,'Призупинено.|On hold.|Приостановлено.'],
 queue:[0,2,'Виконуємо.|Working on it.|Выполняем.'],
 site:[1,3,'Тут будувати не можна.|We cannot build there.|Здесь строить нельзя.'],
 primary:[0,2,'Головну споруду обрано.|Primary structure set.|Главное сооружение выбрано.'],
 help:[2,6,'Прибуло підкріплення.|Reinforcements have arrived.|Прибыло подкрепление.'],
 goal:[2,5,'Нове завдання.|New objective.|Новая задача.'],
 done:[2,5,'Завдання виконано.|Objective secured.|Задача выполнена.'],
 wave:[2,25,'Наближаються сили противника.|Enemy forces approaching.|Приближаются силы противника.'],
 incoming:[4,6,'Виявлено запуск. Розосередьтеся.|Launch detected. Spread out.|Обнаружен запуск. Рассредоточьтесь.'],
 storm:[1,60,'Попільна буря. Видимість падає.|Ash storm. Visibility is dropping.|Пепельная буря. Видимость падает.'],
 crate:[1,4,'Знайдено запаси.|Supplies recovered.|Найдены припасы.'],
 reserve:[4,30,'Їхній резерв іде назустріч. Тримайте фланги.|Their reserve is coming to meet us. Watch the flanks.|Их резерв идёт навстречу. Держите фланги.'],
 marked:[4,8,'Нас пристріляли. Розосередьтеся.|They have our range. Spread out.|Нас пристреляли. Рассредоточьтесь.'],
 eyes:[2,10,'Навідника збито. Батарея осліпла.|Their spotter is down. The battery is blind.|Наводчик уничтожен. Батарея ослепла.'],
 flank:[3,25,'Вони заходять з іншого боку.|They are coming from another side.|Они заходят с другой стороны.'],
 supply:[2,60,'Постачання тане. Перезаряджання довше.|Supply is running low. Reloads are slower.|Снабжение тает. Перезарядка дольше.'],
 dry:[3,60,'Снарядів майже не лишилося.|We are almost out of shells.|Снарядов почти не осталось.'],
 crew:[2,20,'Втрачено досвідчений екіпаж.|We lost a veteran crew.|Потерян опытный экипаж.'],
 won:[4,0,'Операцію завершено. Фронт наш.|Operation complete. The line is ours.|Операция завершена. Фронт наш.'],
 failed:[4,0,'Операцію провалено.|Operation failed.|Операция провалена.']
};
const at=k=>L(...LINES[k][2].split('|'));
function hash(text){let h=2166136261;for(const c of text){h^=c.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h.toString(36)}
// "Volkova: The engines are fed." is spoken without the name.
const spoken=text=>String(text).replace(/^[^\s:.!?]{3,16}:\s+/,'').trim();
const hq=(army,k)=>'hq.'+(army==='legion'?'l':'d')+'.'+k,say=text=>'say.'+hash(spoken(text));
let last={},quietUntil=0,wait=[],bus=null,on=true,army='dawn';
const clock=()=>performance.now()/1000;
function reset(side){last={};wait=[];quietUntil=0;army=side||army}
function report(k){
 const line=LINES[k];if(!line||!on)return false;
 const now=clock();if(now-(last[k]??-999)<line[1])return false;
 last[k]=now;wait.push({k,rank:line[0],until:now+(line[0]>1?6:2.4),key:hq(army,k)});
 // Under pressure only the important reports survive.
 wait.sort((a,b)=>b.rank-a.rank);wait.length=Math.min(wait.length,3);return true;
}
// 'now' breaks into what is being said, 'after' waits for its end.
function story(text,when){
 if(!on)return false;const key=say(text),now=clock();if(!bus?.has(key))return false;if(when==='now')quietUntil=0;
 wait=wait.filter(w=>!w.story&&w.rank>1);wait.push({rank:2.5,until:when==='after'?Math.max(now,quietUntil)+5:now+5,key,story:true});wait.sort((a,b)=>b.rank-a.rank);return true;
}
// A torn phrase of the other side, each army in a voice of its own.
function foe(army,event){
 const key='foe.'+army+'.'+event;if(!on||!bus?.has(key))return false;wait.push({k:key,rank:1.5,until:clock()+4,key});wait.sort((a,b)=>b.rank-a.rank);wait.length=Math.min(wait.length,3);return true
}
function tick(){
 const now=clock();if(!wait.length||now<quietUntil)return;
 wait=wait.filter(w=>w.until>now);const w=wait.shift();if(!w)return;
 const length=bus?.herald(w.key,w.story);if(length)quietUntil=now+length+.18;
}
window.Herald={LINES,line:at,hash,spoken,hq,say,report,story,foe,tick,reset,connect:b=>bus=b,set enabled(v){on=!!v;if(!on)wait=[]},get enabled(){return on},get stats(){return {wait:wait.map(w=>w.key),quiet:Math.max(0,quietUntil-clock())}}};
})();
