/* SCORCHLINE / Incidents. A skirmish gives both sides something to run for between the big assaults:
   a downed transport, an abandoned column, an enemy supply run. One at a time, announced to everyone,
   won by standing on the spot. Order and places come from the run key, so no two skirmishes repeat. */
window.Incidents=(()=>{
 'use strict';
 const L=Echo.L,TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const KINDS=['lifter','column','courier'],R=2.8,TAKE=7,FIRST=135,GAP=[105,70];
 const TEXT={
  lifter:['Транспорт упав між базами. На борту оплата за рік. Хто дійде першим, той і забере.','A transport went down between the bases. A year of pay on board. First one there keeps it.','Транспорт упал между базами. На борту плата за год. Кто дойдёт первым, тот и заберёт.'],
  column:['Знайдено покинуту колону. Машини на ходу. Поставте людей поруч, і вони наші.','An abandoned column has been found. The vehicles still run. Put men next to them and they are ours.','Найдена брошенная колонна. Машины на ходу. Поставьте рядом людей, и они наши.'],
  courier:['Конвой ворога везе резерви на їхню базу. Перехопіть, поки він у дорозі.','An enemy convoy is hauling reserves to their base. Catch it on the road.','Конвой врага везёт резервы на их базу. Перехватите, пока он в пути.']
 };
 const DONE={
  lifter:[['Вантаж наш. Кошти зараховано.','The cargo is ours. Funds transferred.','Груз наш. Средства зачислены.'],['Вони забрали вантаж. Наступна хвиля буде більшою.','They took the cargo. The next wave will be bigger.','Они забрали груз. Следующая волна будет больше.']],
  column:[['Двигуни завелись. Колона йде з нами.','Engines are running. The column is with us.','Двигатели завелись. Колонна идёт с нами.'],['Покинуті машини дістались ворогу.','The abandoned vehicles went to the enemy.','Брошенные машины достались врагу.']],
  courier:[['Конвой розбито. Їхні резерви горять.','The convoy is destroyed. Their reserves are burning.','Конвой разбит. Их резервы горят.'],['Конвой дійшов. Чекайте сильнішого удару.','The convoy made it. Expect a harder blow.','Конвой дошёл. Ждите более сильного удара.']],
  none:[['Вантаж згорів. Ніхто не встиг.','The cargo has burned. Nobody made it in time.','Груз сгорел. Никто не успел.']]
 };
 const LINES=[...['lifter','column'].map(k=>['mir',TEXT[k]]),['orlov',TEXT.courier],...['lifter','column','courier'].flatMap(k=>[['volkova',DONE[k][0]],['mir',DONE[k][1]]]),['mir',DONE.none[0]]];
 const NAME={lifter:['Збитий транспорт','Downed transport','Сбитый транспорт'],column:['Покинута колона','Abandoned column','Брошенная колонна'],courier:['Ворожий конвой','Enemy convoy','Вражеский конвой']};
 const allowed=s=>s.started!==false&&!s.mission&&s.mapSize>=60;
 const seedOf=s=>{let h=2166136261;for(const c of String(s.skirmish?.seed||s.runKey||s.seed||1)){h^=c.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h||1};
 function roll(q){q.seed=(Math.imul(q.seed^(q.seed>>>15),2246822519)+0x9E3779B9)>>>0;let n=q.seed;n=Math.imul(n^(n>>>13),3266489917);return((n^(n>>>16))>>>0)/4294967296}
 const fresh=s=>({v:1,seed:seedOf(s),next:FIRST,n:0,live:null});
 function data(s){return s.incident?.v===1?s.incident:s.incident=fresh(s)}
 function restore(s){
  const q=s.incident;if(!q)return;const f=fresh(s),num=(v,d)=>Number.isFinite(v)?v:d;
  if(q.v!==1||typeof q!=='object'){s.incident=f;f.next=s.time+60;return}
  f.seed=(num(q.seed,f.seed)>>>0)||1;f.n=clamp(num(q.n,0),0,999)|0;f.next=clamp(num(q.next,s.time+60),0,s.time+400);
  const e=q.live;if(e&&KINDS.includes(e.kind)&&Number.isFinite(e.x+e.y+e.at+e.until)&&e.x>=0&&e.y>=0&&e.x<s.mapSize&&e.y<s.mapSize)
   f.live={kind:e.kind,x:e.x,y:e.y,at:e.at,until:Math.min(e.until,s.time+240),side:[0,1].includes(e.side)?e.side:-1,p:clamp(num(e.p,0)),sent:!!e.sent,again:clamp(num(e.again,0),0,s.time+60),tries:clamp(num(e.tries,0),0,9)|0,angle:num(e.angle,0),units:(Array.isArray(e.units)?e.units:[]).filter(Number.isFinite).slice(0,6)};
  s.incident=f
 }
 const home=(s,t)=>s.buildings.find(b=>b.team===t&&b.type==='hq'&&b.hp>0)||s.buildings.find(b=>b.team===t&&b.hp>0);
 const yard=(s,t,api)=>{const b=home(s,t);return b&&(api.free(b.x,b.y+3)||api.free(b.x+3,b.y))};
 // Open ground about as far from one base as from the other.
 function spot(s,q,api){
  const a=yard(s,0,api),b=yard(s,1,api);if(!a||!b)return null;const span=D(a,b);let best=null,score=1e9;
  for(let i=0;i<34;i++){
   const x=8+roll(q)*(s.mapSize-16),y=8+roll(q)*(s.mapSize-16),p=api.free(x,y);if(!p)continue;let clear=true;for(let j=-2;j<=2&&clear;j++)for(let k=-2;k<=2;k++){const c=(Math.round(p.y)+j)*s.mapSize+Math.round(p.x)+k;if(s.tiles[c]||s.blocked?.[c]){clear=false;break}}if(!clear)continue;
   const u=D(p,a),v=D(p,b);if(Math.min(u,v)<Math.min(15,span*.33)||Math.max(u,v)>span*1.05)continue;
   if(!api.reach(p,a)||!api.reach(p,b))continue;
   const n=Math.abs(u-v)+(s.nodes||[]).reduce((m,k)=>m+(D(k,p)<5?9:0),0)+roll(q)*7;if(n<score){score=n;best=p}
  }
  return best
 }
 function begin(s,q,api){
  const kind=KINDS[(q.n+Math.floor(roll(q)*2))%3],enemy=yard(s,1,api);let live=null;
  if(kind==='courier'){
   if(!enemy)return false;const m=s.mapSize-7,edges=[[7,7],[m,7],[7,m],[m,m]].map(([x,y])=>api.free(x,y)).filter(p=>p&&api.reach(p,enemy)&&D(p,enemy)>s.mapSize*.42).sort((a,b)=>D(b,enemy)-D(a,enemy));
   const own=home(s,0),p=edges.find(e=>!own||D(e,own)>16);if(!p)return false;
   const list=['harvester','scout','harvester',s.wave>3?'tank':'scout'],units=[];
   list.forEach((t,i)=>{const f=api.free(p.x+i%2*1.6,p.y+(i>>1)*1.6);if(!f)return;const u=api.unit(t,1,f.x,f.y);u.hold=false;if(t==='harvester'){u.convoy=true;u.hauler=true}u.order={kind:t==='harvester'?'move':'attackmove',x:enemy.x,y:enemy.y};units.push(u)});
   if(!units.some(u=>u.hauler))return false;live={kind,x:p.x,y:p.y,units:units.map(u=>u.id)};
  }else{const p=spot(s,q,api);if(!p)return false;live={kind,x:p.x,y:p.y,units:[]}}
  Object.assign(live,{at:s.time,until:s.time+(kind==='courier'?230:120),side:-1,p:0,sent:false,angle:roll(q)*TAU});
  q.live=live;q.n++;s.lastEvent={x:live.x,y:live.y,time:s.time};s.explored[Math.round(live.y)*s.mapSize+Math.round(live.x)]=1;
  if(kind==='lifter')api.crash(live.x,live.y);
  s.scans?.push({x:live.x,y:live.y,radius:kind==='courier'?5:4.2,life:9});api.ping(live.x,live.y,'!');
  api.radio(kind==='courier'?'orlov':'mir',L(...TEXT[kind]),kind==='courier'?'warning':'command');return true
 }
 function end(s,q,side,api){
  const e=q.live,text=side===-1?DONE.none[0]:DONE[e.kind][side],hard=s.difficulty==='hard'?1.35:s.difficulty==='easy'?.6:1;
  if(e.kind==='lifter'&&side===0)api.pay(1000,e.x,e.y);
  if(e.kind==='lifter'&&side===1)s.enemyReserve+=Math.round(900*hard);
  if(e.kind==='column'&&side>=0){const list=s.time>600?['tank','artillery']:['tank','scout'];list.forEach((t,i)=>{const p=api.free(e.x+i*1.7-.8,e.y+(i?.6:-.6));if(p){const u=api.unit(t,side,p.x,p.y);u.angle=u.aimAngle=e.angle;u.hp=Math.round(u.maxHp*.8);if(side)u.order={kind:'attackmove',x:home(s,0)?.x??e.x,y:home(s,0)?.y??e.y}}})}
  if(e.kind==='courier'){if(side===0)api.pay(800,e.x,e.y);else if(side===1)s.enemyReserve+=Math.round(1100*hard)}
  if(e.kind!=='courier'||side===0||side===1)api.radio(side===0?'volkova':'mir',L(...text),side===0?'command':'warning');
  if(side>=0)api.crew?.(side===1?'prizelost':e.kind==='courier'?'convoy':'prize',e.x,e.y);
  Front.note(s,side===0?'prize':'prizeLost');q.live=null;q.next=s.time+GAP[0]+roll(q)*GAP[1]
 }
 // The enemy races for the prize with whatever gets there first: distance over speed, not distance alone.
 function race(s,e,api,n){
  const reach=s.difficulty==='hard'?95:s.difficulty==='easy'?62:78,late=u=>D(u,e)/Math.max(.6,u.speed||1);
  const list=s.units.filter(u=>u.team===1&&u.hp>0&&api.armed(u.type)&&!u.hold&&!u.convoy&&!u.opGarrison&&!u.braced&&!Drill.rooted(u)&&!(u.tactic==='race'&&u.order)&&u.hp>u.maxHp*.35&&D(u,e)<reach).sort((a,b)=>late(a)-late(b)||a.id-b.id).slice(0,n);
  // Everyone is busy or dead: buy fast crews for it.
  for(const t of ['scout','hover','rifle'])while(list.length<Math.min(n,s.difficulty==='hard'?4:2)&&s.difficulty!=='easy'&&s.enemyReserve>api.cost(t)*.85+300){const u=api.recruit(t);if(!u)break;s.enemyReserve-=api.cost(t)*.85;list.push(u)}
  list.forEach((u,i)=>{u.order={kind:'attackmove',x:clamp(e.x+(i%3-1)*1.2,2,s.mapSize-3),y:clamp(e.y+(i%2)*1.2,2,s.mapSize-3)};u.waypoints=[];u.path=[];u.repath=0;u.target=null;u.tactic='race';u.busyUntil=s.time+3;u.post=null});
  return list.length;
 }
 // Not beaten yet: send as many as the place needs. Hopelessly outnumbered, hit what the player left behind.
 function contest(s,e,api){
  const worth=t=>s.units.reduce((n,u)=>n+(u.team===t&&u.hp>0&&api.armed(u.type)&&D(u,e)<11?api.cost(u.type)*u.hp/u.maxHp:0),0),own=worth(1),foe=worth(0);
  if(foe<1&&own>0)return;
  if(foe>own*1.1+5200&&api.tempt())return;
  race(s,e,api,clamp(Math.ceil((foe*1.15-own)/750)+1,2,s.difficulty==='hard'?8:5));
 }
 function tick(s,dt,api){
  if(!allowed(s)||s.over)return;const q=data(s),e=q.live;
  if(!e){if(s.time>=q.next&&home(s,0)&&home(s,1)&&!begin(s,q,api))q.next=s.time+25;return}
  if(e.kind==='courier'){
   const cars=e.units.map(id=>s.units.find(u=>u.id===id)).filter(u=>u&&u.hp>0),haul=cars.filter(u=>u.hauler),enemy=home(s,1);
   if(!haul.length){end(s,q,0,api);return}
   e.x=haul[0].x;e.y=haul[0].y;
   // A convoy under fire calls for help once.
   if(!e.sent&&s.difficulty!=='easy'&&haul.some(u=>s.time-(u.heatAt??-9)<2)){e.sent=true;race(s,e,api,s.difficulty==='hard'?6:4)}
   if(!enemy){end(s,q,0,api);return}
   for(const u of haul)if(D(u,enemy)<6.5){for(const v of haul)api.remove(v);end(s,q,1,api);return}
   if(s.time>e.until){for(const v of haul)api.remove(v);end(s,q,1,api)}
   return
  }
  // The enemy commander reads the same distress call.
  if(!e.sent&&s.time-e.at>(s.difficulty==='hard'?4:s.difficulty==='easy'?26:9)){e.sent=true;e.tries=0;e.again=s.time+(s.difficulty==='hard'?17:26);race(s,e,api,{easy:2,normal:5,hard:7}[s.difficulty]||5)}
  else if(e.sent&&s.difficulty!=='easy'&&s.time>e.again&&e.tries<(s.difficulty==='hard'?4:2)){e.tries++;e.again=s.time+(s.difficulty==='hard'?17:26);contest(s,e,api)}
  const near=[0,0];for(const u of s.units)if(u.hp>0&&!api.flying(u.type)&&(u.team===0||u.team===1)&&(u.x-e.x)**2+(u.y-e.y)**2<R*R)near[u.team]++;
  if(near[0]&&near[1])e.p=Math.max(0,e.p-dt*.02);
  else if(near[0]||near[1]){const side=near[0]?0:1;if(e.side!==side){e.p-=dt/TAKE*1.6;if(e.p<=0){e.side=side;e.p=0}}else e.p+=dt/TAKE;if(e.p>=1){end(s,q,e.side,api);return}}
  else e.p=Math.max(0,e.p-dt*.05);
  if(s.time>e.until&&!near[0]&&!near[1])end(s,q,-1,api)
 }
 // ---- Drawing --------------------------------------------------------------
 const live=s=>allowed(s)&&s.incident?.live||null;
 const color=e=>e.side===0?'#c9e59a':e.side===1?'#f08a62':'#f2cf76';
 function ground(c,s,iso,t,o){
  const e=live(s);if(!e||e.kind==='courier')return;const p=iso(e.x,e.y);if(!o.inFrame(p.x,p.y,220))return;
  c.save();c.translate(p.x,p.y);c.lineWidth=2;c.strokeStyle='#15180fcc';c.beginPath();c.ellipse(0,0,R*42.4,R*21.2,0,0,TAU);c.stroke();
  c.setLineDash([11,8]);c.lineDashOffset=o.reduced?0:-t*9;c.strokeStyle='#f2cf76b0';c.lineWidth=1.4;c.stroke();c.setLineDash([]);
  if(e.p>.01){c.strokeStyle=color(e);c.lineWidth=4;c.beginPath();c.ellipse(0,0,R*42.4,R*21.2,0,-Math.PI/2,-Math.PI/2+TAU*e.p);c.stroke()}
  c.restore()
 }
 function items(s){const e=live(s);if(!e||e.kind==='courier')return [];return e.kind==='lifter'?[{x:e.x,y:e.y,e}]:[{x:e.x-.9,y:e.y-.5,e,type:'tank',i:0},{x:e.x+.9,y:e.y+.5,e,type:s.time>600?'artillery':'scout',i:1}]}
 function draw(c,q,t,o){
  const e=q.e;
  const worn=(id,hp,paint)=>Warpaint.hull(c,{id,hp,maxHp:1},paint,o.scale||1);
  if(e.kind==='column'){worn(q.i+1,.45,g=>o.art(g,q.type,e.angle+q.i*.35));return}
  worn(3,.02,g=>{g.save();g.rotate(-.16);g.scale(.8,.8);if(!window.AshProps?.scenery(g,'lifterD',1)){g.scale(1.7,1.7);window.AshModels?.piece?.(g,'gunship','dawn','body',2)}g.restore()});
  Warpaint.flame(c,t,3,1.25,o.reduced);o.light?.(e.x,e.y,14,90,'#ff9b4a',.34)
 }
 // Flare smoke and a caption stay readable over fog and units.
 function marker(c,s,iso,t,o){
  const e=live(s);if(!e)return;const p=iso(e.x,e.y);if(!o.inFrame(p.x,p.y,260))return;const seen=e.kind!=='courier'||o.seen(e.x,e.y);if(!seen)return;
  c.save();c.translate(p.x,p.y);
  if(e.kind!=='courier'&&Swarm.live)Swarm.column(e.x+.6,e.y-.5,6,[.72,.27,.09],15,3,.5);
  else if(e.kind!=='courier'&&!o.reduced)for(let i=0;i<(o.quality==='low'?4:9);i++){const q=(t*.16+i/9)%1;c.globalAlpha=(1-q)*.42*Math.min(1,q*8);c.fillStyle='#d9763c';const r=5+q*17;c.beginPath();c.ellipse(34+q*26+Math.sin(q*7+i)*4,-6-q*96,r,r*.8,0,0,TAU);c.fill()}
  const k=Math.max(1,.95/o.zoom);c.globalAlpha=1;c.translate(0,-74);c.scale(k,k);c.font='700 11px ui-monospace,monospace';c.textAlign='center';
  const left=Math.max(0,Math.ceil(e.until-s.time)),label=L(...NAME[e.kind])+(e.kind==='courier'?'':'  '+(e.p>.01?Math.round(e.p*100)+'%':left+L(' с',' s',' с'))),w=c.measureText(label).width+18;
  c.fillStyle='#12160fe6';c.fillRect(-w/2,-13,w,19);c.strokeStyle=color(e);c.lineWidth=1.2;c.strokeRect(-w/2,-13,w,19);c.fillStyle=color(e);c.fillText(label,0,1);c.restore()
 }
 function minimap(c,s,iso,scale,t,reduced){
  const e=live(s);if(!e)return;const p=iso(e.x,e.y),r=(5+(reduced?0:2*Math.sin(t*6)))/scale;
  c.save();c.strokeStyle='#120f06';c.lineWidth=4/scale;const cross=()=>{c.beginPath();c.moveTo(p.x-r,p.y);c.lineTo(p.x,p.y-r);c.lineTo(p.x+r,p.y);c.lineTo(p.x,p.y+r);c.closePath();c.stroke()};cross();c.strokeStyle=color(e);c.lineWidth=1.8/scale;cross();c.restore()
 }
 const status=s=>{const e=live(s);return e?L(...NAME[e.kind]):''};
 return {LINES,tick,restore,ground,items,draw,marker,minimap,status,live,get kinds(){return KINDS.slice()},begin(s,api){return begin(s,data(s),api)}}
})();
