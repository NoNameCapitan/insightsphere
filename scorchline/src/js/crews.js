/* SCORCHLINE / Crews. A unit that earns a rank earns a name. Survivors of a won campaign mission take over
   the same type of vehicle in the next one, so a careless order can cost a crew that has been with you for weeks.
   No new unit, no new ability: a name, a tally and the ordinary veteran rank.
   In the campaign every vehicle has its name from the start; only a crew that fought is remembered when it falls. */
window.Crews=(()=>{
 'use strict';
 const L=Echo.L,KEY='scorchline-crews-v1',KEEP=6,MUSTER=3;
 const NAMES=[
  ['Беркут','Golden Eagle','Беркут'],['Граніт','Granite','Гранит'],['Полин','Wormwood','Полынь'],['Кузня','Forge','Кузница'],['Сапсан','Peregrine','Сапсан'],['Гроза','Thunderstorm','Гроза'],
  ['Шторм','Gale','Шторм'],['Крига','Drift Ice','Льдина'],['Вовчиця','She-wolf','Волчица'],['Жорна','Millstone','Жернова'],['Іскра','Spark','Искра'],['Тур','Aurochs','Тур'],
  ['Осика','Aspen','Осина'],['Кремінь','Flint','Кремень'],['Ворон','Raven','Ворон'],['Литаври','Kettledrum','Литавры'],['Маяк','Beacon','Маяк'],['Оріон','Orion','Орион'],
  ['Рубін','Ruby','Рубин'],['Сова','Owl','Сова'],['Терен','Blackthorn','Тёрн'],['Хуртовина','Blizzard','Метель'],['Чорнозем','Black Earth','Чернозём'],['Ясен','Ash Tree','Ясень'],
  ['Борсук','Badger','Барсук'],['Дзвін','Bell','Колокол'],['Мідь','Copper','Медь'],['Північ','North','Север'],['Рись','Lynx','Рысь'],['Стерно','Rudder','Штурвал'],['Обрій','Skyline','Горизонт'],['Попіл','Cinder','Пепел']
 ];
 const quote=n=>L('«'+NAMES[n][0]+'»','“'+NAMES[n][1]+'”','«'+NAMES[n][2]+'»');
 const whole=v=>Number.isInteger(v)&&v>=0,good=n=>whole(n)&&n<NAMES.length;
 const named=u=>u?.kind==='unit'&&u.team===0&&!u.convoy;
 const own=u=>u?.kind==='unit'&&u.team===0&&!u.convoy&&!['harvester','mcv'].includes(u.type);
 function read(){
  try{const d=JSON.parse(localStorage.getItem(KEY));if(d?.v!==1||!Array.isArray(d.list))return {v:1,list:[],lost:0};
   const seen=new Set();return {v:1,lost:whole(d.lost)?d.lost:0,list:d.list.filter(c=>good(c?.n)&&!seen.has(c.n)&&seen.add(c.n)&&typeof c.t==='string'&&[1,2].includes(c.r)&&whole(c.from)).slice(0,KEEP).map(c=>({n:c.n,t:c.t,r:c.r,x:Math.min(900,Number(c.x)||100),k:whole(c.k)?c.k:0,m:whole(c.m)?c.m:0,from:c.from}))}
  }catch{return {v:1,list:[],lost:0}}
 }
 const write=d=>{try{localStorage.setItem(KEY,JSON.stringify(d))}catch{}};
 function assign(s,u){
  if(!named(u)||u.crew!=null)return;const used=new Set(s.units.map(v=>v.crew).filter(v=>v!=null));for(const c of read().list)used.add(c.n);for(const f of s.fallenCrews||[])used.add(f.n);
  for(let i=0;i<NAMES.length;i++){const n=(u.id*7+i)%NAMES.length;if(!used.has(n)){u.crew=n;u.ops=0;return}}
 }
 // Campaign vehicles and the squads of one army are named as they enter the field; asked on the fixed step, once a second.
 function christen(s,dt){
  if(!s.mission||s.mission.watch||!(s.mission.index>=0)||s.time<2||Math.floor(s.time)===Math.floor(s.time-dt))return;
  for(const u of s.units)if(u.crew==null&&named(u)&&u.hp>0&&!(u.landing>s.time)&&(Roster.army(u.type)||!Arms.foot(u.type)))assign(s,u)
 }
 function scored(s,from){if(own(from))from.tally=(from.tally||0)+1}
 function promoted(s,u){assign(s,u);return u.crew==null?'':quote(u.crew)}
 function fallen(s,u,api,name){
  if(u.team!==0||u.crew==null)return;if(!u.rank&&!u.tally&&!u.ops){u.crew=null;return}(s.fallenCrews??=[]).push({n:u.crew,t:u.type,k:u.tally||0,m:u.ops||0});if(s.fallenCrews.length>40)s.fallenCrews.shift();
  const k=u.tally||0,q=quote(u.crew);api.log(L(`Екіпаж ${q} загинув. ${name}, знищених цілей: ${k}.`,`Crew ${q} is lost. ${name}, targets destroyed: ${k}.`,`Экипаж ${q} погиб. ${name}, уничтожено целей: ${k}.`),'warning')
 }
 // After a victory: the ranked survivors stay with the army, together with those who sat this one out.
 function bank(s){
  const m=s.mission;if(!m||m.watch||!(m.index>=0)||m.crewsBanked)return;m.crewsBanked=true;const d=read(),dead=new Set((s.fallenCrews||[]).map(f=>f.n)),here=s.units.filter(u=>own(u)&&u.hp>0&&u.rank>0&&u.crew!=null),names=new Set(here.map(u=>u.crew));
  const list=[...here.map(u=>({n:u.crew,t:u.type,r:Math.min(2,u.rank),x:Math.round(u.xp||100),k:u.tally||0,m:(u.ops||0)+1,from:m.index})),...d.list.filter(c=>!names.has(c.n)&&!dead.has(c.n))];
  list.sort((a,b)=>b.r-a.r||b.m-a.m||b.k-a.k);write({v:1,list:list.slice(0,KEEP),lost:d.lost+d.list.filter(c=>dead.has(c.n)).length})
 }
 // Crews join vehicles that the mission already gives; the mission gets no extra units.
 const fit=index=>read().list.filter(c=>c.from<index);
 function muster(s,api,name){
  const m=s.mission;if(!m||m.watch||!(m.index>0))return;const got=[];
  for(const c of fit(m.index)){
   if(got.length>=MUSTER)break;if(s.units.some(u=>u.crew===c.n))continue;const u=s.units.find(u=>own(u)&&u.type===c.t&&u.crew==null&&u.hp>0&&!u.landing);if(!u)continue;
   u.crew=c.n;u.rank=c.r;u.xp=Math.max(c.r>1?280:100,c.x);u.tally=c.k;u.ops=c.m;got.push(quote(c.n)+' · '+name(u.type))
  }
  if(got.length)api.log(L('З вами знову: ','Back with you: ','Снова с вами: ')+got.join(', '),'success')
 }
 function restore(s){
  for(const u of s.units||[]){if(u.crew!=null&&!good(u.crew))delete u.crew;if(u.tally!=null&&!whole(u.tally))delete u.tally;if(u.ops!=null&&!whole(u.ops))delete u.ops;if(own(u)&&u.rank>0)assign(s,u)}
  if(s.fallenCrews)s.fallenCrews=(Array.isArray(s.fallenCrews)?s.fallenCrews:[]).filter(f=>good(f?.n)&&typeof f.t==='string').slice(-40).map(f=>({n:f.n,t:f.t,k:whole(f.k)?f.k:0,m:whole(f.m)?f.m:0}))
 }
 const tag=u=>u?.crew!=null&&own(u)?quote(u.crew):'';
 const tale=(k,m)=>L('цілей ','targets ','целей ')+k+(m?L(' · операцій ',' · operations ',' · операций ')+m:'');
 function card(s,name){
  const live=s.units.filter(u=>own(u)&&u.hp>0&&u.crew!=null&&(u.rank>0||u.tally>0||u.ops>0)).sort((a,b)=>b.rank-a.rank||(b.tally||0)-(a.tally||0)).slice(0,6),dead=(s.fallenCrews||[]).slice(-4);if(!live.length&&!dead.length)return null;
  const box=document.createElement('section'),h=document.createElement('h4');box.className='crew-roll';h.textContent=L('Екіпажі','Crews','Экипажи');box.append(h);const line=word(s);if(line){const q=document.createElement('q');q.textContent=line;box.append(q)}
  const row=(n,t,k,m,r,lost)=>{const p=document.createElement('p'),b=document.createElement('b'),i=document.createElement('span'),e=document.createElement('em');p.className=lost?'lost':'';b.textContent=(lost?'✝ ':r>1?'★ ':'▲ ')+quote(n);i.textContent=name(t);e.textContent=tale(k,m);p.append(b,i,e);box.append(p)};
  for(const u of live)row(u.crew,u.type,u.tally||0,(u.ops||0)+(s.mission?.crewsBanked?1:0),u.rank);for(const f of dead)row(f.n,f.t,f.k,f.m,0,true);return box
 }
 // A crew with two operations behind it gets a sentence of its own: one in the briefing, one after the battle.
 // A leading # marks a sentence that only fits a vehicle.
 const FOOT=Roster.list(['rifle','rocket','engineer']),say=(list,n,type)=>{const l=list.filter(t=>t[0]!=='#'||!FOOT.includes(type));return L(...l[n%l.length].replace('#','').split('|'))};
 const BEFORE=[
  'Екіпаж {q} прийшов по наказ першим. Операцій за плечима: {m}.|The crew of {q} came for the orders first. Operations behind them: {m}.|Экипаж {q} пришёл за приказом первым. Операций за плечами: {m}.',
  'Екіпаж {q} просить поставити його в голову колони. Цілей на рахунку: {k}.|The crew of {q} asks to lead the column. Targets to their name: {k}.|Экипаж {q} просит поставить его в голову колонны. Целей на счету: {k}.',
  '#Механіки кажуть, що {q} тримається на дроті та впертості. Операцій: {m}, цілей: {k}.|The mechanics say {q} is held together by wire and stubbornness. Operations: {m}, targets: {k}.|Механики говорят, что {q} держится на проволоке и упрямстве. Операций: {m}, целей: {k}.',
  'Новачки питають, як вижити. Їх відсилають до екіпажу {q}. Операцій: {m}.|New crews ask how to stay alive. They are sent to {q}. Operations: {m}.|Новички спрашивают, как выжить. Их отправляют к экипажу {q}. Операций: {m}.'];
 const AFTER=[
  'Екіпаж {q} повернувся своїм ходом. Операцій: {m}, цілей: {k}.|The crew of {q} came back under its own power. Operations: {m}, targets: {k}.|Экипаж {q} вернулся своим ходом. Операций: {m}, целей: {k}.',
  '#Екіпаж {q} здав машину під охорону й заснув на броні. Операцій: {m}.|The crew of {q} handed the vehicle to the guard and fell asleep on the hull. Operations: {m}.|Экипаж {q} сдал машину под охрану и уснул на броне. Операций: {m}.',
  'Екіпаж {q} домалював собі нові риски. Усього цілей: {k}.|The crew of {q} has painted fresh marks. Targets in all: {k}.|Экипаж {q} дорисовал себе новые риски. Всего целей: {k}.'];
 const GONE=[
  'Екіпаж {q} не повернувся. Операцій: {m}, цілей: {k}. Його місце в колоні лишили порожнім.|The crew of {q} did not return. Operations: {m}, targets: {k}. Their place in the column was left empty.|Экипаж {q} не вернулся. Операций: {m}, целей: {k}. Его место в колонне оставили пустым.',
  'Позивний {q} більше не відповідає. Операцій: {m}, цілей: {k}.|Call sign {q} no longer answers. Operations: {m}, targets: {k}.|Позывной {q} больше не отвечает. Операций: {m}, целей: {k}.'];
 const fill=(text,c)=>text.replace('{q}',quote(c.n)).replace('{m}',c.m).replace('{k}',c.k);
 const waiting=(index,name)=>{
  const l=fit(index).slice(0,KEEP);if(!l.length)return '';
  const old=l.filter(c=>c.m>1).sort((a,b)=>b.m-a.m||b.k-a.k||a.n-b.n),c=old[index%Math.min(2,old.length||1)];
  return L('З вами підуть: ','Going with you: ','С вами пойдут: ')+l.map(c=>quote(c.n)+' ('+name(c.t)+')').join(', ')+'.'+(c?' '+fill(say(BEFORE,index,c.t),c):'')
 };
 // One line for the debriefing. The dead come first; a crew on its first operation stays in the list without comment.
 function word(s){
  const m=s.mission,n=m?.index||0,gone=(s.fallenCrews||[]).filter(f=>f.m>0).sort((a,b)=>b.m-a.m||b.k-a.k)[0];
  if(gone)return fill(say(GONE,n,gone.t),gone);
  const live=s.units.filter(u=>own(u)&&u.hp>0&&u.crew!=null&&(u.ops||0)>0).sort((a,b)=>b.ops-a.ops||(b.tally||0)-(a.tally||0))[0];
  return live?fill(say(AFTER,n,live.type),{n:live.crew,m:live.ops+(m?.crewsBanked?1:0),k:live.tally||0}):''
 }
 return {quote,christen,scored,promoted,fallen,bank,muster,restore,tag,card,waiting,word,read,names:NAMES.length}
})();
