
// Fourth operation of Act III. All mutable route state belongs to the story slot.
(()=>{
'use strict';
const E=window.Echo,old={...E},C=AshCampaign,L=E.L;
const start={x:48,y:71},exit={x:89,y:68};
const routes=[
 [{x:63,y:69},{x:75,y:68},exit],
 [{x:57,y:84},{x:75,y:85},{x:85,y:79},exit]
];
const mid=10,op={
 id:'last_mile',type:'echo',tint:'ash',theatre:'badlands',credits:0,radio:[],
 name:L('Останній перегін','The last mile','Последний перегон'),
 region:L('Колія 517  /  Вантажний двір','Line 517  /  Freight yard','Путь 517  /  Грузовой двор'),
 duration:'11  /  2–4 '+L('хв','min','мин'),
 brief:L('Стрілку переведено. На переїзді Лада рахує вагони. Три порожні. Нічну зміну зняли з потяга перед підривом мосту. За річкою відповіли три водії.','The switch is set. Lada counts three empty carriages. The night shift got off before the bridge blew. Three drivers answer from the far bank.','Стрелку перевели. Лада насчитала три пустых вагона. Ночную смену сняли с поезда перед взрывом моста. За рекой ответили три водителя.'),
 goal:L('Утримайте A або B протягом 7 с. Доведіть 2 з 3 машин до R за 4 хв.','Hold A or B for 7s. Get 2 of 3 trucks to R in 4 min.','Удерживайте A или B 7 с. Доведите 2 из 3 машин до R за 4 мин.'),
 intel:L('Потрібні двоє бійців у радіусі 3 клітинок без ворогів. На A знищте реактор P, щоб вимкнути гармати. На B бережіть тил. Під прикриттям колона їде швидше, а без нього зупиняється.','Keep two fighters within 3 tiles and clear enemy troops. On A, destroy reactor P to silence the guns. On B, cover the rear. Trucks drive faster under escort and stop without one.','Нужны двое бойцов в радиусе 3 клеток без врагов. На A уничтожьте реактор P, чтобы отключить пушки. На B прикройте тыл. Под прикрытием колонна едет быстрее, а без него останавливается.'),
 debrief:L('У журналі рейсу 517 замість прізвищ стояли номери. Всю ніч Лада й Мір переписували список. Вранці на станції вперше оголосили імена.','The manifest for 517 held numbers. Lada and Mir rewrote the list through the night. At daybreak the station called out names for the first time.','В журнале рейса 517 вместо фамилий стояли номера. Всю ночь Лада и Мир переписывали список. Утром на станции впервые объявили имена.')
};
op.label=op.region;C.missions.push(op);
const first=E.lines.length;
E.lines.push(
 [1,L('Почуєте два короткі й один довгий — це наші. Прикрийте переїзд.','Two short blasts and one long. That’s our convoy. Cover the crossing.','Два коротких и один длинный — это наши. Прикройте переезд.')],
 [0,L('Їдемо через греблю. Реактор P живить обидві гармати.','Taking the dam. Reactor P feeds both guns.','Едем через дамбу. Реактор P питает обе пушки.')],
 [0,L('Йдемо об’їздом. Лада бачить фари позаду.','Taking the detour. Lada sees headlights behind us.','Идём в обход. Лада видит фары позади.')],
 [1,L('Перша машина на станції. Чекаємо ще одну.','First truck at the station. We need one more.','Первая машина на станции. Ждём ещё одну.')],
 [0,L('Втратили машину. Решту треба довести обидві.','One down. Both remaining trucks have to make it.','Потеряли машину. Остальные должны пройти обе.')],
 [1,L('Ще хвилина. Колію ось-ось перекриють.','One minute. They’re about to close the line.','Минута до перекрытия пути.')]
);
const speak=(d,a,n)=>{
 const k=first+n;if(d.history.includes(k))return;
 d.history.push(k);const [i,text]=E.lines[k];a.voice(C.characters[i].name,text,k)
};
const near=(u,p,r)=>Math.hypot(u.x-p.x,u.y-p.y)<=r;
const ours=u=>u.team===0&&u.hp>0&&!u.convoy&&!u.evacuated&&!['engineer','mcv','gunship','harvester'].includes(u.type);
const mine=s=>s.mission?.id===op.id;
function pave(s,a,x,y,p){
 const n=Math.ceil(Math.hypot(p.x-x,p.y-y));
 for(let j=0;j<=n;j++){
  const k=Math.round(x+(p.x-x)*j/n),l=Math.round(y+(p.y-y)*j/n);
  a.clear(k,l,1.5);if(s.surfaces)s.surfaces[l*s.mapSize+k]=2;
 }
}
E.setup=(s,a)=>{
 if(!mine(s))return old.setup(s,a);
 const m=s.mission,d=m.echo={third:true,mile:true,v:1,i:1,phase:0,history:[],progress:[0,0],lane:-1,depart:0,cars:[],saved:[],raids:0};
 m.start={...start};s.classic=false;s.nextWave=1e9;s.weather=280;
 a.clear(start.x,start.y,6);
 for(const path of routes){
  let prev=start;
  for(const p of path){pave(s,a,prev.x,prev.y,p);a.clear(p.x,p.y,3);prev=p}
 }
 for(const p of [routes[0][0],routes[1][0],exit,{x:67,y:63}])s.scans.push({...p,radius:3.4,life:1e8});
 const post=(x,y,types)=>types.split(' ').forEach((t,j)=>{
  const u=a.unit(t,1,x+(j%3)*1.4,y+Math.floor(j/3)*1.4);u.post={x:u.x,y:u.y}
 });
 d.plant=a.building('power',1,67,63).id;
 a.building('turret',1,75,65);a.building('coil',1,78,71);
 post(63,69,'tank rifle rocket');post(57,84,'hover rocket rifle scout');
 post(79,84,'tank rocket scout');post(88,65,'tank rifle rocket');
 const squad='tank tank tank scout rocket rocket mech artillery rifle rifle hover'.split(' ');
 squad.forEach((t,j)=>{const u=a.unit(t,0,49+(j%4)*1.32,69+Math.floor(j/4)*1.43);a.select(u.id)});
 for(let j=0;j<3;j++){
  const u=a.unit('harvester',0,46,69+j*2);
  u.order=null;u.convoy=true;u.leg=0;u.speed=1.13;d.cars.push(u.id)
 }
};
function raid(s,a,d,u){
 const rear=d.lane===1&&d.raids===0;
 const p=rear?{x:51,y:79}:d.raids===0?{x:72,y:60}:{x:95,y:74};
 const list=(rear?'scout hover rocket':'tank scout rocket').split(' ');
 if(s.difficulty==='hard')list.push('rocket');if(s.difficulty==='easy')list.pop();
 list.forEach((type,k)=>{
  const q=a.free(p.x+k%2,p.y+Math.floor(k/2));if(!q)return;
  const v=a.spawn(type,1,q.x,q.y);
  v.order={kind:'attackmove',x:u.x,y:u.y};v.interdict=u.id
 });
 d.raids++;s.wave++;a.alarm(p)
}
E.tick=(s,a,dt)=>{
 if(!mine(s))return old.tick(s,a,dt);
 const d=s.mission.echo;
 if(s.time>=240){d.timeout=true;return -1}
 const fleet=d.cars.filter(id=>!d.saved.includes(id)).map(a.entity).filter(u=>u?.hp>0);
 if(fleet.length+d.saved.length<2)return -1;
 if(fleet.length+d.saved.length===2)speak(d,a,4);
 if(s.time>1)speak(d,a,0);if(s.time>180)speak(d,a,5);
 if(!d.phase){
  let fighters=0;for(const u of s.units)if(ours(u))fighters++;
  if(fighters<2){d.short=true;return -1}
  for(let j=0;j<2;j++){
   const p=routes[j][0];let n=0,blocked=false;
   for(const u of s.units)if(u.hp>0&&near(u,p,3)){
    if(ours(u))n++;if(u.team===1)blocked=true
   }
   d.progress[j]=n>=2&&!blocked?Math.min(7,d.progress[j]+dt):0;
   if(d.progress[j]>=7){d.phase=1;d.lane=j;d.depart=s.time+2;
    ScorchPacks.emit('objective',{time:s.time,id:op.id,phase:1,route:j?'B':'A'});speak(d,a,1+j);a.alarm(p);break}
  }
  return 0;
 }
 const path=routes[d.lane],elapsed=s.time-d.depart;
 if(fleet[0]?.leg>=path.length-1){const k=E.more+5;if(!d.history.includes(k)){d.history.push(k);const [i,text]=E.lines[k];a.voice(C.characters[i].name,text,k)}}
 for(const u of fleet){
  if(near(u,exit,3)){
   u.evacuated=true;u.order=null;u.path=[];d.saved.push(u.id);a.evacuate(u);
   if(d.saved.length>=2)return 1;
   speak(d,a,3);continue
  }
  if(elapsed<d.cars.indexOf(u.id)*2.6)continue;
  if(!E.cover(s,u)){const k=E.ext+5;if(!d.history.includes(k)){d.history.push(k);const [i,text]=E.lines[k];a.voice(C.characters[i].name,text,k)}continue}
  if(u.leg<path.length-1&&near(u,path[u.leg],2.2)){u.leg++;u.order=null;u.path=[];u.repath=0}
  if(!u.order){u.hold=false;u.order={kind:'move',...path[u.leg]}}
 }
 if(d.raids<2&&elapsed>=[12,35][d.raids])raid(s,a,d,fleet.at(-1));
 // The pursuing detachment reacquires a visible convoy after reaching the last sighting.
 for(const u of s.units)if(u.interdict&&u.hp>0&&u.team===1&&!u.order&&!u.target){
  const v=fleet.find(t=>!t.evacuated&&near(u,t,8));if(v){u.hold=false;u.order={kind:'attackmove',x:v.x,y:v.y}}
 }
 return 0;
};
E.marks=(s,a)=>{
 if(!mine(s))return old.marks(s,a);
 const d=s.mission.echo,v=[];
 if(!d.phase)for(const [j,label] of ['A','B'].entries())v.push({...routes[j][0],label:label+' '+Math.floor(d.progress[j])+'/7',focus:true});
 if(d.lane!==1&&a.entity(d.plant)?.hp>0&&a.entity(d.plant)?.team===1)v.push({x:67,y:63,id:d.plant,label:'P'});
 v.push({...exit,label:'R',focus:!!d.phase});
 if(d.phase)for(const id of d.cars){const u=a.entity(id);if(u?.hp>0&&!u.evacuated)v.push({x:u.x,y:u.y,id,label:u.waits?'517 !':'517',focus:!!u.waits})}
 return v
};
E.status=(s,a)=>{
 if(!mine(s))return old.status(s,a);
 const d=s.mission.echo,t=Math.max(0,Math.ceil(240-s.time));
 return (d.phase?['A','B'][d.lane]+' → R   '+d.saved.length+'/2':L('Займіть','Secure','Займите')+' A / B · '+Math.floor(Math.max(...d.progress))+'/7')+'   ·   '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
};
E.result=(d,won)=>!d.mile?old.result(d,won):won?op.debrief:d.timeout?L('Колію перекрито.','The line is closed.','Путь перекрыт.'):d.short?L('Для переїзду потрібні двоє бійців.','Two fighters needed to secure the crossing.','Для переезда нужны двое бойцов.'):L('Дві машини втрачено.','Two trucks lost.','Две машины потеряны.');
E.validate=(m,s)=>{
 if(m.index!==mid&&!m.echo?.mile)return old.validate(m,s);
 const d=m.echo;
 if(m.id!==op.id||m.index!==mid||!d?.mile||!d.third||d.i!==1||d.v!==1||![0,1].includes(d.phase)||
 !(d.phase?[0,1]:[-1]).includes(d.lane)||!Number.isFinite(d.depart)||!Number.isInteger(d.plant)||
 !Number.isInteger(d.raids)||d.raids<0||d.raids>2||
 !Array.isArray(d.progress)||d.progress.length!==2||d.progress.some(n=>!Number.isFinite(n)||n<0||n>7)||
 !Array.isArray(d.history)||d.history.length>8||d.history.some(k=>!Number.isInteger(k)||(k<first||k>first+5)&&k!==E.ext+5&&k!==E.more+5)||
 !Array.isArray(d.cars)||d.cars.length!==3||new Set(d.cars).size!==3||!d.cars.every(Number.isInteger)||
 !Array.isArray(d.saved)||new Set(d.saved).size!==d.saved.length||d.saved.some(id=>!d.cars.includes(id))||
 s.units.some(u=>d.cars.includes(u.id)&&(!u.convoy||u.type!=='harvester'||u.team!==0||!Number.isInteger(u.leg)||u.leg<0||u.leg>=(routes[d.lane]?.length??1))))throw Error('Invalid last mile checkpoint')
};
})();

