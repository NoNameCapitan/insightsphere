
// Local simultaneous orders. No player plans are stored in the DOM during handoff.
window.ScorchDuel=(()=>{
 function score(own,other,lane){
  const count=(a,t)=>a.filter(k=>k===t).length;
  let value=2*own.length+count(own,lane);
  for(let i=0;i<3;i++)value+=2*Math.min(count(own,i),count(other,(i+1)%3));
  return value;
 }
 function open(art,U,L){
  const box=document.createElement('dialog');box.id='duel';document.body.append(box);
  const text=s=>L(...s.split('|')),types=['tank','scout','rocket'];
  const names=['Танк|Tank|Танк','Багі|Buggy|Багги','Ракетник|Rocketeer|Ракетчик'].map(text);
  const zones=['Гребля|Dam|Плотина','Обхід|Bypass|Обход','Кар’єр|Quarry|Карьер'].map(text);
  const player=i=>text('Гравець|Player|Игрок')+' '+(i+1);
  function el(tag,cls,parent,value){
   const e=document.createElement(tag);if(cls)e.className=cls;
   if(value!==undefined)e.textContent=value;
   parent.append(e);return e;
  }
  function btn(host,cls,name,fn){
   const e=el('button',cls,host,name);e.type='button';e.onclick=fn;return e;
  }
  const exit=text('Вийти з дуелі|Exit duel|Выйти из дуэли');
  const team=[0,0,1,1,2,2];
  let plans,round,points;
  const weight=i=>i===(round+1)%3?2:1;
  function start(){points=[0,0];round=1;handoff(0)}
  function top(title){
   box.replaceChildren();
   const h=el('header','',box);
   el('span','',h,'SCORCHLINE  /  '+text('ДУЕЛЬ|DUEL|ДУЭЛЬ')+'   •   '+round+' / 3');
   el('strong','',h,'P1   '+points[0]+'  —  '+points[1]+'   P2');
   btn(h,'duel-exit','×',()=>box.close()).setAttribute('aria-label',exit);
   el('h2','',box,title);box.scrollTop=0;
  }
  function sprite(host,id,p){
   const icon=el('canvas','',host);icon.title=names[id];icon.setAttribute('aria-label',names[id]);icon.width=200;icon.height=124;
   const c=icon.getContext('2d');c.translate(100,97);const scale=[2.08,2.32,3.4][id];c.scale(scale,scale);
   art(c,types[id],p,p?Math.PI+.32:.32,0);
  }
  function handoff(p){
   if(!p)plans=[[],[]];
   top(text('Передайте керування|Pass control to|Передайте управление')+'  ·  '+player(p));
   const mask=el('div','duel-mask',box);
   el('b','',mask,'0'+(1+p));
   el('p','',mask,text('Суперник відвертається. Розподіліть шість загонів між трьома секторами. Обидва накази відкриються одночасно.|Opponent looks away. Deploy six squads across three sectors. Both orders will be revealed together.|Соперник отворачивается. Распределите шесть отрядов по трём секторам. Оба приказа откроются одновременно.'));
   btn(mask,'duel-go',text('Прийняти керування|Take control|Принять управление'),()=>draft(p)).focus();
  }
  function laneHead(parent,i){
   const lane=el('section',weight(i)===2?'double':'',parent);
   el('h3','',lane,zones[i]+'   ×'+weight(i));el('small','',lane,names[i]+'  +1');
   return lane;
  }
  function draft(p){
   const plan=plans[p];
   top(player(p)+'    /    '+text('Розставте загони|Deploy squads|Расставьте отряды'));
   el('p','',box,text('Кожен загін дає 2 сили. Бонус місцевості +1. За кожну вигідну пару +2. Сильніша сторона отримує очки сектора. Нічия дає 0.|Each squad has 2 power. Terrain adds 1. Each favorable matchup adds 2. Higher power wins the sector points. Ties score 0.|У каждого отряда 2 силы. Местность даёт +1. Выгодная пара даёт +2. Победитель получает очки сектора. Ничья даёт 0.'));
   el('p','duel-key',box,text('Перевага в парі   |Matchups   |Преимущество   ')+names.map((n,i)=>n+'  ›  '+names[(i+1)%3]).join('     /     '));
   const lanes=el('div','duel-lanes',box);
   const chosen=plan.length;
   for(let i=0;i<3;i++){
    const lane=laneHead(lanes,i);
    const rack=el('div','duel-rack',lane);
    for(let j=0;j<chosen;j++)if(plan[j]===i)sprite(rack,team[j],p);
    const n=rack.children.length;
    const b=btn(lane,'duel-place',chosen<6&&n<3?'+ '+names[team[chosen]]:n+' / 3',()=>{plan.push(i);draft(p)});
    b.disabled=chosen===6||n>=3;
   }
   const foot=el('div','duel-actions',box);
   btn(foot,'',text('Крок назад|Undo|Шаг назад'),()=>{plan.pop();draft(p)}).disabled=!chosen;
   el('strong','',foot,chosen+' / 6');
   btn(foot,'duel-go',text('Затвердити|Commit|Подтвердить'),()=>p===0?handoff(1):reveal()).disabled=chosen!==6;
  }
  function reveal(){
   const lanes=plans.map(a=>[0,1,2].map(i=>team.filter((_,k)=>a[k]===i)));
   const results=zones.map((_,i)=>{
    const [a,b]=lanes.map(w=>w[i]),x=score(a,b,i),y=score(b,a,i);
    if(x!==y)points[x>y?0:1]+=weight(i);
    return [x,y]
   });
   const done=round===3;
   top(!done?text('Підсумок раунду|Round result|Итог раунда'):points[0]===points[1]?text('Нічия|Draw|Ничья'):text('Переможець|Winner|Победитель')+'  ·  '+player(points[0]>points[1]?0:1));
   const grid=el('div','duel-lanes',box);
   results.forEach(([x,y],i)=>{
    const lane=laneHead(grid,i);
    for(let p=0;p<2;p++){
     const rack=el('div','duel-rack',lane);
     for(const id of lanes[p][i])sprite(rack,id,p);
     el('strong',results[i][p]>results[i][1-p]?'win':'',lane,'P'+(p+1)+'   /   '+results[i][p]+(results[i][p]>results[i][1-p]?'   +'+weight(i):''));
    }
   });
   const foot=el('div','duel-actions',box);
   btn(foot,'',exit,()=>box.close());
   btn(foot,'duel-go',done?text('Реванш|Rematch|Реванш'):text('Наступний раунд|Next round|Следующий раунд'),()=>{if(done)start();else{round++;handoff(0)}}).focus();
  }
  box.addEventListener('keydown',e=>e.stopPropagation());
  box.onclose=()=>box.remove();
  box.showModal();start();
 }
 return {open,score};
})();

