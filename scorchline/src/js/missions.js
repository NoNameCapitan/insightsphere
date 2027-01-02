
/* 12.3 continuation objectives. Legacy checkpoints without this record retain their old rules. */
(()=>{'use strict';const T=(k,p)=>window.AshI18n.t('deep.'+k,p),ids=['beachhead','blackout','iron_line','zero_protocol'];
const alive=e=>!!e&&e.hp>0,done=e=>!alive(e)||e.team===0;
function setup(s,a){const m=s.mission;if(!ids.includes(m?.id)||s.mapSize<80)return;const d=m.frontline={v:1,phase:0,ids:{},convoys:[],rescued:[],spawned:0,archive:[],phaseAt:0,cargoAt:0};
 const b=(key,t,x,y)=>{const e=a.building(t,1,x,y);d.ids[key]=e.id;return e;},guard=(t,x,y)=>{const u=a.unit(t,1,x,y);u.hold=true;u.opGarrison=true;return u;};
 if(m.id==='beachhead'){b('blockade','turret',32,29);guard('rocket',34,31);guard('rifle',33,32);}
 if(m.id==='blackout'){b('archivePower','power',58,16);b('archive','lab',55,20);b('sentry','turret',53,24);guard('scout',51,30);guard('rifle',55,26);guard('rocket',57,17);}
 if(m.id==='iron_line'){b('battery','turret',39,36);guard('scout',34,40);guard('rifle',35,39);d.exit={x:47,y:44};}
 if(m.id==='zero_protocol'){b('coolant','power',61,31);b('archive','lab',69,17);b('rearFactory','factory',65,24);b('rearCoil','coil',65,19);b('rearGun','turret',61,27);guard('mech',63,30);guard('hover',66,22);guard('rocket',68,21);}
}
function hydrate(d,s){if(!d||d.v!==1||!Number.isInteger(d.phase)||d.phase<0||d.phase>2||!d.ids||!ids.includes(s.mission?.id))throw Error('Invalid frontline checkpoint');for(const id of Object.values(d.ids))if(!Number.isInteger(id))throw Error('Invalid objective id');for(const k of ['convoys','rescued'])if(!Array.isArray(d[k])||d[k].some(x=>!Number.isInteger(x)))throw Error('Invalid convoy checkpoint');for(const k of ['spawned','phaseAt','cargoAt'])if(!Number.isFinite(d[k])||d[k]<0)throw Error('Invalid mission counter');d.chaseAt=Number.isFinite(d.chaseAt)?Math.max(0,d.chaseAt):0;d.archive=Array.isArray(d.archive)?d.archive.filter(k=>typeof k==='string').slice(-12):[];return d;}
function next(s,a){const d=s.mission.frontline;d.phase++;d.phaseAt=s.time;d.cargoAt=s.mission.delivered;const key='story.'+s.mission.id+'.'+d.phase;d.archive.push(key);a.radio(key);a.checkpoint?.();}
// Reinforcements always come by air and always near something the player has just taken or still holds.
function reinforce(s,a,at,types){const list=[];types.split(' ').forEach((t,i)=>{const p=a.free(at.x+(i%3)*1.5-1.5,at.y+Math.floor(i/3)*1.5);if(p)list.push(a.unit(t,0,p.x,p.y))});window.Stage?.deliver(s,list);return list}
// Someone always comes to check why a post went silent.
function pursue(s,a,from,to,types){if(s.difficulty==='easy')types=types.split(' ').slice(0,1).join(' ');if(s.difficulty==='hard')types+=' tank';types.split(' ').forEach((t,i)=>{const p=a.free(from.x+i%3*1.4,from.y+Math.floor(i/3)*1.4);if(p)a.unit(t,1,p.x,p.y).order={kind:'attackmove',x:to.x,y:to.y}});a.warn(window.Echo.L('Легіон вислав погоню.','The Legion has sent a pursuit.','Легион выслал погоню.'))}
// A defeat names the mistake and what to try instead.
const WHY={
 base:'Базу втрачено. Коли вся армія йде в атаку, лишайте вдома турелі й кілька машин.|The base is lost. When the army marches out, leave turrets and a few vehicles at home.|База потеряна. Когда вся армия идёт в атаку, оставляйте дома турели и несколько машин.',
 radar:'Радар знищено, а він був потрібен цілим. Тримайте військо за межею його двору й беріть будівлю інженером.|The radar was destroyed, and it was needed intact. Keep the troops off its yard and take the building with an engineer.|Радар уничтожен, а он нужен был целым. Держите войска за пределами его двора и берите здание инженером.',
 archive:'Архів згорів разом із лабораторією. Її треба захопити інженером, а не обстрілювати.|The archive burned with the laboratory. Capture it with an engineer instead of shelling it.|Архив сгорел вместе с лабораторией. Её нужно захватить инженером, а не обстреливать.',
 alone:'Прикриття полягло, самі інженери далі не пройдуть. Не ведіть піхоту купою під навідників: розведіть її або обійдіть північною дорогою.|The escort is gone and engineers cannot go on alone. Do not lead infantry in a heap past the spotters: spread it out or take the northern road.|Прикрытие погибло, одни инженеры дальше не пройдут. Не ведите пехоту кучей мимо наводчиков: разведите её или обойдите северной дорогой.',
 engineers:'Усіх інженерів втрачено, захопити вже нікому. Нехай вони йдуть позаду, коли дорогу перевірено.|All engineers are lost and nobody can capture anything. Keep them behind until the road is checked.|Все инженеры потеряны, захватывать некому. Пусть идут позади, когда дорога проверена.',
 courier:'Інженера з архівом перехопили. Спершу зачистьте дорогу до виходу, тоді ведіть.|The engineer carrying the archive was intercepted. Clear the road to the exit first, then move.|Инженера с архивом перехватили. Сначала зачистите дорогу к выходу, потом ведите.',
 post:'Втрачено споруду, яку треба було вберегти. Поверніть частину сил, коли удар іде з іншого боку.|A building you had to protect is lost. Send part of the force back when the blow comes from another side.|Потеряно здание, которое нужно было сберечь. Верните часть сил, когда удар идёт с другой стороны.',
 convoy:'Дві машини конвою згоріли. Приберіть дорожню гармату й поставте людей уздовж шляху до того, як вони рушать.|Two convoy trucks burned. Remove the road gun and post troops along the way before they move.|Две машины конвоя сгорели. Уберите дорожное орудие и расставьте людей вдоль пути до того, как они тронутся.'};
const lose=(d,k)=>{d.why=k;return'defeat'},why=d=>WHY[d?.why]?window.Echo.L(...WHY[d.why].split('|')):'';
const homeOf=s=>s.buildings.find(b=>b.team===0&&alive(b)&&b.type==='factory')||s.buildings.find(b=>b.team===0&&alive(b)&&b.type==='hq')||s.units.find(u=>u.team===0&&alive(u))||{x:12,y:34};
function tick(s,a){const m=s.mission,d=m?.frontline;if(!d)return null;const get=k=>a.entity(d.ids[k]),own=t=>s.buildings.some(b=>b.team===0&&alive(b)&&b.type===t),base=own('hq')||s.units.some(u=>alive(u)&&u.team===0&&u.type==='mcv');
 if(m.id!=='blackout'&&!base)return lose(d,'base');
 if(m.id==='beachhead'){
  if(d.phase===0&&own('refinery')&&own('barracks')&&m.delivered>=1600){const h=homeOf(s);reinforce(s,a,{x:h.x+4,y:h.y-1},'tank tank rocket rocket');next(s,a)}
  else if(d.phase===1&&a.entity(m.director?.cache)?.owner===0&&done(get('blockade'))){pursue(s,a,{x:39,y:22},{x:28,y:29},'scout rifle rocket');next(s,a)}
  else if(d.phase===2&&['refinery','factory','power'].every(t=>s.buildings.some(b=>b.team===0&&alive(b)&&b.type===t&&b.x>=25))&&m.delivered-d.cargoAt>=1600&&(s.field?.trained||0)>=3)return'victory';
 }
 if(m.id==='blackout'){
  const radar=a.entity(m.target),archive=get('archive');
  // Once the courier carries the archive, what is left of the laboratory decides nothing.
  if(d.phase<2&&(!alive(radar)||!alive(archive)))return lose(d,alive(radar)?'archive':'radar');
  // Engineers alone cannot finish the raid: say so instead of leaving the player on an empty field.
  if(d.phase<2&&s.time>5&&!s.units.some(u=>u.team===0&&alive(u)&&u.type!=='engineer')){d.aloneAt??=s.time;if(s.time-d.aloneAt>14)return lose(d,'alone')}else d.aloneAt=undefined;
  if(d.phase<2&&!s.units.some(u=>u.team===0&&alive(u)&&u.type==='engineer')&&archive.team!==0){if(s.difficulty==='easy'&&!d.spare){d.spare=1;const f=s.units.find(u=>u.team===0&&alive(u))||m.start||{x:8,y:36};reinforce(s,a,{x:f.x,y:f.y},'engineer engineer');a.radio('story.blackout.spare')}else return lose(d,'engineers')}
  if(d.phase===0&&radar.team===0&&done(a.entity(m.director?.substation))){window.Stage?.deliver(s,[['engineer',31,15],['rocket',32,16],['tank',33,17]].map(([t,x,y])=>a.unit(t,0,x,y)));next(s,a);}
  else if(d.phase===1&&archive.team===0){const courier=a.unit('engineer',0,57,22);courier.hold=true;courier.maxHp=courier.hp=Math.round(courier.maxHp*(s.fresh23?2.4:1.8));d.ids.courier=courier.id;d.chaseAt=s.time+(s.fresh23?44:16);next(s,a);}
  // The pursuit leaves a while after the archive falls silent: time to form an escort before it arrives.
  else if(d.phase===2){if(d.chaseAt&&s.time>=d.chaseAt){d.chaseAt=0;pursue(s,a,{x:66,y:14},{x:58,y:26},'rifle scout')}const u=get('courier');if(!alive(u))return lose(d,'courier');if(Math.hypot(u.x-61,u.y-43)<2.2&&!Moments.gate(s))return'victory';}
 }
 if(m.id==='iron_line'){
  if(m.protected.some(id=>!alive(a.entity(id))||a.entity(id).team!==0))return lose(d,'post');
  if(d.spawned<3&&s.time>=[75,165,255][d.spawned]){const u=a.unit('harvester',0,15+d.spawned,40);u.convoy=true;u.hold=true;u.order=null;u.waypoints=[];u.speed*=.55;d.convoys.push(u.id);d.spawned++;a.radio('story.iron_line.convoy');}
  for(const id of d.convoys){const u=a.entity(id);if(alive(u)&&!d.rescued.includes(id)&&Math.hypot(u.x-47,u.y-44)<2.3){d.rescued.push(id);u.hold=true;u.order=null;u.path=[];u.evacuated=true;u.hp=0;s.credits+=700;s.earned+=700;a.radio('story.iron_line.arrived');}}
  const lost=d.convoys.filter(id=>!d.rescued.includes(id)&&!alive(a.entity(id))).length;if(lost>=2)return lose(d,'convoy');
  if(d.phase===0&&d.rescued.length){const h=homeOf(s);reinforce(s,a,{x:h.x+4,y:h.y+1},'tank rocket rocket');next(s,a)}if(s.time>=360&&d.rescued.length>=2&&done(get('battery')))return'victory';
 }
 if(m.id==='zero_protocol'){
  if(d.phase===0&&window.AshMissionDirector.won(s,a)){s.enemyRebuildTimer=1e9;reinforce(s,a,m.director?.positions?.command||homeOf(s),'mech artillery engineer rocket');next(s,a)}
  else if(d.phase===1&&done(get('coolant'))&&done(get('rearFactory'))&&done(get('archive'))){d.records=get('archive')?.team===0;a.radio(d.records?'story.zero_protocol.saved':'story.zero_protocol.burned');return'victory';}
 }
 return null;
}
function objective(s,a){const m=s.mission,d=m?.frontline;if(!d)return null;const tick=v=>v?'✓':'—',get=k=>a.entity(d.ids[k]);let key=m.id+'.'+d.phase,p={};
 if(m.id==='beachhead'){p={cargo:Math.min(1600,Math.floor(d.phase===0?m.delivered:Math.max(0,m.delivered-d.cargoAt))),relay:tick(a.entity(m.director?.cache)?.owner===0),blockade:tick(done(get('blockade'))),army:Math.min(3,s.field?.trained||0)};}
 if(m.id==='blackout'){p={radar:tick(a.entity(m.target)?.team===0),power:tick(done(a.entity(m.director?.substation)))};}
 if(m.id==='iron_line'){key='iron_line';p={saved:d.rescued.length,departed:d.spawned,time:Math.max(0,Math.ceil(360-s.time)),battery:tick(done(get('battery')))};}
 if(m.id==='zero_protocol')p={power:window.AshMissionDirector.gridCount(s,a),hq:tick(done(a.entity(m.director?.command))),coolant:tick(done(get('coolant'))),factory:tick(done(get('rearFactory'))),archive:tick(done(get('archive')))};
 return T('objective.'+key,p);
}
function focus(s,a){const m=s.mission,d=m?.frontline;if(!d)return null;const get=k=>a.entity(d.ids[k]);if(m.id==='beachhead')return [m.start||{x:10,y:34},a.entity(m.director?.cache)?.owner!==0?a.entity(m.director?.cache):get('blockade'),{x:27,y:29}][d.phase];if(m.id==='blackout')return [a.entity(m.target),get('archive'),{x:61,y:43}][d.phase];if(m.id==='iron_line')return d.convoys.map(a.entity).find(u=>alive(u)&&!d.rescued.includes(u.id))||get('battery')||{x:47,y:44};return d.phase===0?window.AshMissionDirector.focus(s,a):['coolant','rearFactory','archive'].map(get).find(e=>!done(e));}
function detail(s){return T('detail.'+s.mission.id+'.'+s.mission.frontline.phase);}
window.ScorchMissions={why,setup,hydrate,tick,objective,focus,detail};
})();

