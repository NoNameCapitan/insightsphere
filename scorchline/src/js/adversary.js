/* SCORCHLINE / Adversary. Three enemy characters for skirmishes and base assaults.
   Pressure on the economy, hold and counter-attack, harassment by small groups.
   Plans live in the save; choices use a private seeded sequence, never the simulation RNG. */
window.Adversary=(()=>{
 'use strict';
 const L=Echo.L,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const KINDS=['economy','counter','harass'],AXES=['left','centre','right'],PLANS=['assault','raid','probe','counter'];
 const NAMES={economy:['Тисне на економіку','Pressing the economy','Давит на экономику'],counter:['Тримає рубіж, чекає помилки','Holding, waiting for a mistake','Держит рубеж, ждёт ошибки'],harass:['Турбує малими групами','Harassing with small groups','Беспокоит малыми группами']};
 const KEY=new Set(['hq','power','refinery','factory','radar','lab','barracks']);
 const FAST=['scout','hover','rocket','gunship'],HEAVY=['tank','artillery','mech'];
 // Which arms answer which player army. Used by normal in part and by hard in full.
 const ANSWER={infantry:{artillery:3,scout:3,rifle:2,mech:1.5},armor:{rocket:3.4,hover:2.6,mech:1.6,artillery:1.2},light:{tank:3,rifle:1.6,rocket:1},air:{rocket:4,rifle:2,scout:1.6},structure:{artillery:3.5,tank:2.4,mech:2}};
 const BASE={economy:{scout:3,rocket:2,hover:2.4,rifle:1.4,tank:1.4,gunship:1.4,artillery:.4,mech:.4},counter:{tank:3,artillery:2.2,mech:1.7,rocket:2,rifle:1.6,hover:.8,scout:.5,gunship:.7},harass:{scout:2.6,rocket:2.4,hover:2.4,rifle:1.6,gunship:1.6,tank:.8,artillery:.3,mech:.3}};

 function seedOf(s){let h=2166136261;for(const c of String(s.runKey||'scorch'))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0||1}
 function roll(p){p.seed^=p.seed<<13;p.seed^=p.seed>>>17;p.seed^=p.seed<<5;p.seed>>>=0;return p.seed/4294967296}
 function fresh(s){
  const p={v:1,seed:seedOf(s),kind:'economy',since:0,count:0,poor:0,failed:{economy:0,counter:0,harass:0},danger:{left:0,centre:0,right:0},axis:'centre',next:null,mark:{kills:0,lost:0},alarm:null,strikeAt:0,trade:[]};
  p.kind=KINDS[Math.floor(roll(p)*3)];return p;
 }
 function restore(s){
  const f=s.foe,n=fresh(s),t=s.time||0,num=(v,d,a,b)=>Number.isFinite(v)?clamp(v,a,b):d;
  if(f?.v===1&&KINDS.includes(f.kind)){
   n.kind=f.kind;n.seed=Number.isSafeInteger(f.seed)&&f.seed>0?f.seed>>>0||1:n.seed;
   n.since=num(f.since,0,0,t);n.count=num(f.count,0,0,999)|0;n.poor=num(f.poor,0,0,99)|0;
   for(const k of KINDS)n.failed[k]=num(f.failed?.[k],0,0,999);
   for(const k of AXES)n.danger[k]=num(f.danger?.[k],0,0,999);
   if(AXES.includes(f.axis))n.axis=f.axis;
   if(f.next&&PLANS.includes(f.next.type)&&AXES.includes(f.next.axis)&&Number.isFinite(f.next.x+f.next.y))n.next={type:f.next.type,axis:f.next.axis,x:clamp(f.next.x,0,s.mapSize-1),y:clamp(f.next.y,0,s.mapSize-1),goal:String(f.next.goal||'hq').slice(0,16)};
   n.mark={kills:num(f.mark?.kills,s.kills||0,0,1e9),lost:num(f.mark?.lost,s.lost||0,0,1e9)};
   if(f.alarm&&Number.isFinite(f.alarm.x+f.alarm.y+f.alarm.until)&&f.alarm.until<=t+40)n.alarm={x:f.alarm.x,y:f.alarm.y,until:f.alarm.until,type:String(f.alarm.type||'').slice(0,16)};
   n.prior=PLANS.includes(f.prior)?f.prior:null;n.strikeAt=num(f.strikeAt,0,0,t);
   n.trade=(Array.isArray(f.trade)?f.trade:[]).filter(e=>Number.isFinite(e?.t+e?.v)&&e.t<=t).slice(-24).map(e=>({t:e.t,v:e.v}));
  }
  const o=f?.orbit;if(o&&Number.isFinite(o.at)){n.orbit={at:Math.max(0,Math.min(o.at,t+400)),shot:null};if(Number.isFinite(o.shot?.x+o.shot?.y+o.shot?.until)&&o.shot.until<=t+12)n.orbit.shot={x:clamp(o.shot.x,0,s.mapSize-1),y:clamp(o.shot.y,0,s.mapSize-1),until:o.shot.until}}
  return s.foe=n;
 }
 const plan=s=>s.foe?.v===1?s.foe:restore(s);
 // Scripted operations keep their own direction.
 const active=s=>!s.mission;

 const live=(s,t,type)=>s.buildings.filter(b=>b.team===t&&b.hp>0&&(!type||b.type===type));
 const centre=list=>list.length?{x:list.reduce((n,b)=>n+b.x,0)/list.length,y:list.reduce((n,b)=>n+b.y,0)/list.length}:null;
 const home=s=>live(s,1,'hq')[0]||centre(live(s,1))||centre(s.units.filter(u=>u.team===1&&u.hp>0));
 const rival=s=>live(s,0,'hq')[0]||live(s,0)[0]||s.units.find(u=>u.team===0&&u.type==='mcv'&&u.hp>0);
 const sees=s=>live(s,1,'radar').length>0;

 function guard(s,p,api){
  let n=0;
  for(const b of s.buildings)if(b.team===0&&b.hp>0&&(b.type==='turret'||b.type==='coil')&&D(b,p)<8.5)n+=b.type==='coil'?2.8:2.2;
  for(const u of s.units)if(u.team===0&&u.hp>0&&api.armed(u.type)&&D(u,p)<8)n+=api.cost(u.type)/480;
  return n;
 }
 // Without a radar the enemy knows only where the player's headquarters stands.
 function weakSpot(s,p,api,wanted){
  const from=home(s),list=[];
  if(!sees(s))return null;
  for(const b of live(s,0)){
   if(!wanted.includes(b.type))continue;
   const worth={refinery:3.4,power:3.2,radar:2.5,factory:2.4,lab:2,barracks:1.4,hq:1}[b.type]||.6;
   list.push({x:b.x,y:b.y,goal:b.type,v:worth-guard(s,b,api)*.55-(from?D(from,b)*.008:0)});
  }
  if(wanted.includes('ore'))for(const u of s.units)if(u.team===0&&u.type==='harvester'&&u.hp>0&&!u.convoy)list.push({x:u.x,y:u.y,goal:'harvester',v:3.7-guard(s,u,api)*.55});
  if(wanted.includes('relay'))for(const n of s.nodes||[])if(n.owner===0)list.push({x:n.x,y:n.y,goal:'relay',v:2-guard(s,n,api)*.55});
  return list.sort((a,b)=>b.v-a.v||a.x-b.x)[0]||null;
 }
 function via(s,axis,to){
  const from=home(s);if(!from||axis==='centre')return null;
  const dx=to.x-from.x,dy=to.y-from.y,k=axis==='left'?1:-1,m=s.mapSize-6;
  return {x:clamp(from.x+dx*.52-dy*.42*k,5,m),y:clamp(from.y+dy*.52+dx*.42*k,5,m)};
 }
 function chooseAxis(s,p,to,api){
  if(s.difficulty==='easy'||!sees(s))return 'centre';
  let best='centre',score=1e9;
  for(const a of AXES){
   const v=via(s,a,to),q=v&&api.free(v.x,v.y);if(v&&(!q||!api.reach(q,to)))continue;
   const mid=v?{x:(v.x+to.x)/2,y:(v.y+to.y)/2}:{x:(home(s).x+to.x)/2,y:(home(s).y+to.y)/2};
   const hard=s.difficulty==='hard'?1:.55;
   const n=p.danger[a]*hard+guard(s,mid,api)*.5*hard+(v?guard(s,v,api)*.35*hard:0)+(a===p.axis?1.1:0)+(a==='centre'?0:.35)+roll(p)*1.3;
   if(n<score){score=n;best=a}
  }
  return best;
 }
 function decide(s,api,force){
  const p=plan(s),base=rival(s);if(!base||!home(s)){p.next=null;return}
  const n=p.count+1;let type='assault',spot=null;
  if(force)type=force;
  else if(p.kind==='economy')type=n%3===0?'assault':'raid';
  else if(p.kind==='harass')type=n%4===0?'assault':'raid';
  else type=n%3===0?'assault':'probe';
  if(type==='raid')spot=weakSpot(s,p,api,p.kind==='economy'?['refinery','ore']:['power','refinery','radar','factory','ore','relay','barracks']);
  else if(type==='probe')spot=weakSpot(s,p,api,['relay','power','barracks','refinery']);
  else if(s.difficulty!=='easy')spot=weakSpot(s,p,api,['power','factory','refinery','radar','hq']);
  spot||={x:base.x,y:base.y,goal:base.type||'hq'};
  const axis=chooseAxis(s,p,spot,api);
  p.next={type,axis,x:spot.x,y:spot.y,goal:spot.goal};p.axis=axis;
 }
 function armyShare(s,api){
  const n={infantry:0,armor:0,light:0,air:0,structure:0};let sum=0;
  for(const u of s.units)if(u.team===0&&u.hp>0&&api.armed(u.type)){
   const k=api.flying(u.type)?'air':AshFieldCommand.targetClass({kind:'unit',type:u.type}),c=api.cost(u.type);n[k]+=c;sum+=c;
  }
  for(const b of s.buildings)if(b.team===0&&b.hp>0&&['turret','coil'].includes(b.type)){n.structure+=650;sum+=650}
  if(sum)for(const k in n)n[k]/=sum;return sum>600?n:null;
 }
 function pick(s,p,types,type,share){
  const adapt={easy:0,normal:.35,hard:1}[s.difficulty]??.35,weights=[];let sum=0;
  for(const t of types){
   let w=BASE[p.kind][t]??1;
   if(type==='raid'||type==='probe')w*=FAST.includes(t)||t==='rifle'?1.5:.35;
   else w*=HEAVY.includes(t)?1.5:.9;
   if(share&&adapt)for(const k in share)w*=1+adapt*share[k]*((ANSWER[k][t]||.45)-1);
   w=Math.max(.05,w);weights.push(w);sum+=w;
  }
  let r=roll(p)*sum;for(let i=0;i<types.length;i++){r-=weights[i];if(r<=0)return types[i]}
  return types.at(-1);
 }
 function pool(s){
  const has=t=>live(s,1,t).length>0,list=[];
  if(has('barracks'))list.push('rifle','rocket');
  if(has('factory')){list.push('tank','scout');if(has('radar'))list.push('artillery');if(s.wave>=3&&has('lab'))list.push('mech','hover')}
  if(s.wave>=4&&has('airfield'))list.push('gunship');
  return list;
 }
 function judge(s,p){
  // Compare what the last wave cost with what it achieved.
  const hurt=(s.lost||0)-p.mark.lost,cost=(s.kills||0)-p.mark.kills;p.mark={kills:s.kills||0,lost:s.lost||0};
  for(const a of AXES)p.danger[a]*=.72;
  if(p.count<1)return;
  if(p.prior!=='probe'&&cost>=3&&hurt*2<cost){p.poor++;p.failed[p.kind]++}else p.poor=Math.max(0,p.poor-1);
  const limit=s.difficulty==='hard'?2:s.difficulty==='normal'?3:99;
  if(p.poor<limit)return;
  p.poor=0;p.since=s.time;
  p.kind=KINDS.filter(k=>k!==p.kind).sort((a,b)=>p.failed[a]-p.failed[b]||(roll(p)<.5?-1:1))[0];
 }
 function wave(s,api){
  const p=plan(s),base=rival(s);if(!base)return;
  if(!p.next)decide(s,api);
  const go=p.next;if(!go){s.nextWave=s.time+30;return}
  s.wave++;p.count++;
  const scale={easy:.72,normal:1,hard:1.3}[s.difficulty],size={assault:1.15,raid:.62,probe:.6,counter:1.35}[go.type];
  const amount=clamp(Math.round((3+s.wave*.7)*scale*size),2,go.type==='counter'?15:go.type==='assault'?13:7);
  const share=armyShare(s,api),types=pool(s);
  for(let i=0;i<amount&&types.length;i++){
   const type=pick(s,p,types,go.type,share),cost=api.cost(type)*.85;
   if(s.enemyReserve<cost){if(s.enemyReserve<110)break;continue}
   if(api.recruit(type))s.enemyReserve-=cost;
  }
  let army=s.units.filter(u=>u.team===1&&u.hp>0&&api.armed(u.type)&&!u.convoy&&!u.opGarrison&&!(u.opReserve&&!u.opReleased)&&!(u.retreatUntil>s.time)&&!u.braced);
  const seat=home(s);
  // Raiders travel light, an assault leaves a guard, a patient enemy keeps more at home.
  const small=go.type==='raid'||go.type==='probe';
  const order=u=>(FAST.includes(u.type)||u.type==='rifle'?0:1);
  army.sort((a,b)=>small?order(a)-order(b)||b.hp/b.maxHp-a.hp/a.maxHp||a.id-b.id:b.hp/b.maxHp-a.hp/a.maxHp||a.id-b.id);
  const keep=small?Math.max(0,army.length-Math.max(3,Math.round(amount*1.35))):go.type==='counter'?1:Math.floor(army.length*(p.kind==='counter'?.3:.14));
  const crew=army.slice(0,army.length-keep),rest=army.slice(army.length-keep);
  for(const u of rest)if(!u.post&&seat&&D(u,seat)<16)u.post={x:u.x,y:u.y};
  const pincer=s.difficulty==='hard'&&!small&&crew.length>=9;
  const second=pincer?AXES.find(a=>a!==go.axis&&a!=='centre')||'centre':null;
  const split=small&&p.kind==='harass'&&crew.length>=5&&s.difficulty!=='easy'?weakSpot(s,p,{...api},['power','radar','relay','barracks','lab'].filter(k=>k!==go.goal)):null;
  crew.forEach((u,i)=>{
   if(u.busyUntil>s.time&&u.target)return;
   const other=pincer&&i%3===0||split&&i%2===1,to=split&&i%2===1?split:go,axis=pincer&&i%3===0?second:go.axis;
   u.post=null;u.axis=axis;u.skirmisher=small;march(s,u,axis,to,i,api);
   u.tactic=small?'raid':'assault';if(other)u.wing=1;else delete u.wing;
  });
  // One pace per wing keeps the column together until contact.
  for(const w of [0,1]){
   const g=crew.filter(u=>(u.wing||0)===w&&!api.flying(u.type));if(g.length<3)continue;
   const slow=Math.min(...g.map(u=>u.speed))*1.25;
   for(const u of g)for(const o of [u.order,...u.waypoints||[]])if(o&&u.speed>slow)o.convoy=slow;
  }
  judge(s,p);p.prior=go.type;
  const gap={easy:105,normal:82,hard:60}[s.difficulty]*({raid:.62,probe:.72,assault:1.1,counter:1.25}[go.type]);
  s.nextWave=s.time+(crew.length?gap*api.slowdown():45);
  if(crew.length){
   const heavy=crew.length>=7&&!small,k=go.type==='counter'?'counter':small?'raid':'wave';
   Front.note(s,k);
   if(!Front.say(s,k,api))api.log(small?L('Рейд противника','Enemy raid','Рейд противника'):L('Штурм противника','Enemy assault','Штурм противника'),'warning');
   if(heavy||go.type==='counter')api.alert(go.type==='counter'?L('КОНТРАТАКА ПРОТИВНИКА','ENEMY COUNTER-ATTACK','КОНТРАТАКА ПРОТИВНИКА'):L('ВЕЛИКИЙ ШТУРМ','MAJOR ASSAULT','БОЛЬШОЙ ШТУРМ'));
  }
  decide(s,api);
 }
 function march(s,u,axis,to,i,api){
  const v=via(s,axis,to),r=.6+.42*Math.sqrt(i),a=i*2.399,at=v&&!api.flying(u.type)&&api.free(v.x+r*Math.cos(a),v.y+r*Math.sin(a),u);
  const end={kind:'attackmove',x:to.x,y:to.y};
  u.hold=false;u.path=[];u.pathGoal=null;u.repath=0;u.target=null;u.navRequest=null;
  if(at&&api.reach(at,to)&&D(u,at)>5){u.order={kind:'attackmove',x:at.x,y:at.y};u.waypoints=[end]}
  else{u.order=end;u.waypoints=[]}
 }
 // Called for every loss on either side.
 function loss(s,e,api){
  if(!active(s)||s.over)return;
  const p=plan(s);
  if(e.team===1&&e.kind==='unit'&&e.axis&&AXES.includes(e.axis))p.danger[e.axis]=Math.min(24,p.danger[e.axis]+api.cost(e.type)/520);
  if(e.team===0&&e.kind==='unit'&&api.armed(e.type)){
   p.trade.push({t:s.time,v:api.cost(e.type)});p.trade=p.trade.filter(q=>s.time-q.t<32).slice(-24);
  }
  if(e.team!==1||e.kind!=='building'||!KEY.has(e.type))return;
  // A key building fell: recall everyone within reach, rebuild it first, regroup before the next wave.
  p.alarm={x:e.x,y:e.y,until:s.time+24,type:e.type};
  s.enemyRebuildTimer=Math.min(s.enemyRebuildTimer,s.difficulty==='hard'?34:52);
  s.nextWave=Math.max(s.nextWave,s.time+14);
  let n=0;for(const u of s.units){
   if(u.team!==1||u.hp<=0||!api.armed(u.type)||u.braced||D(u,e)>24||u.convoy)continue;
   const q=api.free(e.x+(n%5-2)*1.1,e.y+2+(n%3),u);if(!q)continue;
   u.order={kind:'attackmove',x:q.x,y:q.y};u.waypoints=[];u.path=[];u.repath=0;u.tactic='reinforce';u.busyUntil=s.time+6;if(++n>=(s.difficulty==='easy'?4:12))break;
  }
  if(p.kind==='counter'||s.difficulty==='hard')decide(s,api,'counter');
 }
 // Opportunism: strike when the player's army has just been spent, is far from home or the grid is down.
 let clock=0;
 function tick(s,dt,api){
  if(!active(s))return;
  clock-=dt;if(clock>0)return;clock=1;
  const p=plan(s);orbit(s,p,api);
  if(!p.next)decide(s,api);
  if(p.alarm&&p.alarm.until<s.time)p.alarm=null;
  if(s.difficulty==='easy'||s.time-p.strikeAt<95||s.time<120||p.alarm)return;
  const spent=p.trade.reduce((n,q)=>s.time-q.t<32?n+q.v:n,0),base=rival(s);if(!base)return;
  const army=s.units.filter(u=>u.team===0&&u.hp>0&&api.armed(u.type)),guardians=army.filter(u=>D(u,base)<20).length;
  const need=p.kind==='counter'?1900:s.difficulty==='hard'?3000:1e9;
  const exposed=p.kind==='counter'&&army.length>=6&&guardians*4<army.length;
  if(spent>=need||exposed){
   p.strikeAt=s.time;p.trade=[];decide(s,api,'counter');s.nextWave=Math.min(s.nextWave,s.time+(spent>=need?7:15));return;
  }
  if(sees(s)&&!api.power(0).ok&&api.power(0).demand>0){
   p.strikeAt=s.time;decide(s,api,p.kind==='harass'?'raid':'assault');s.nextWave=Math.min(s.nextWave,s.time+13);Front.say(s,'blackout',api);
  }
 }
 // The Legion has the same orbital weapon as the player and the same weakness: it needs a radar and a live grid.
 // Losing the radar throws the whole charge away, a blackout only delays it.
 function orbit(s,p,api){
  const o=p.orbit??={at:0,shot:null},hard=s.difficulty==='hard';
  if(o.shot&&s.time>=o.shot.until){const {x,y}=o.shot;o.shot=null;api.impact(x,y,hard?620:460)}
  if(s.difficulty==='easy'||s.time<300)return;
  if(!sees(s)){o.at=0;return}
  if(!o.at){o.at=s.time+(hard?150:215);return}
  if(!api.power(1).ok){o.at+=1;return}
  if(s.time<o.at)return;
  const mark=dense(s,p,api);if(!mark){o.at=s.time+20;return}
  o.shot={x:mark.x,y:mark.y,until:s.time+8};o.at=s.time+(hard?195:260);api.launch(o.shot);
 }
 // The most valuable crowded place: a packed base or a parked army invites the strike.
 function dense(s,p,api){
  let best=null;const all=[...live(s,0).filter(b=>b.type!=='wall'),...s.units.filter(u=>u.team===0&&u.hp>0&&!u.landing)];
  for(const e of all){
   if(e.type==='hq')continue;
   let v=0;for(const q of all){const d=D(e,q);if(d<5)v+=(q.type==='hq'?500:api.cost(q.type)||700)*(1-d/7)}
   v*=.8+.4*roll(p);if(!best||v>best.v)best={x:Math.round(e.x),y:Math.round(e.y),v};
  }
  return best&&best.v>900?best:null;
 }
 // Rebuild order: what was just lost first, then what the current character depends on.
 function rebuild(s,sites){
  if(!active(s))return sites;
  const p=plan(s),first=p.alarm?.type,wish={economy:['power','refinery','factory'],counter:['power','factory','radar'],harass:['power','barracks','radar']}[p.kind];
  const rank=t=>t===first?-1:wish.includes(t)?wish.indexOf(t):9;
  return sites.map((v,i)=>({v,i})).sort((a,b)=>rank(a.v[0])-rank(b.v[0])||a.i-b.i).map(q=>q.v);
 }
 const COMPASS=[['північ','north','север'],['північний схід','north-east','северо-восток'],['схід','east','восток'],['південний схід','south-east','юго-восток'],['південь','south','юг'],['південний захід','south-west','юго-запад'],['захід','west','запад'],['північний захід','north-west','северо-запад']];
 function bearing(from,to){
  // Directions as drawn: the isometric screen, not the grid.
  const dx=to.x-from.x,dy=to.y-from.y,a=Math.atan2(dx-dy,-(dx+dy)*.5);
  return L(...COMPASS[((Math.round(a/(Math.PI/4))%8)+8)%8]);
 }
 // What the player's own radar can tell about the next blow.
 function intel(s){
  if(!active(s))return null;
  const p=plan(s),base=rival(s),left=s.nextWave-s.time;if(!base||!p.next||!live(s,1).length)return null;
  const from=via(s,p.next.axis,p.next)||home(s);if(!from)return null;
  const goal={refinery:['переробка','refinery','переработка'],harvester:['харвестери','harvesters','харвестеры'],power:['реактори','reactors','реакторы'],radar:['радар','radar','радар'],factory:['завод','factory','завод'],lab:['лабораторія','laboratory','лаборатория'],relay:['вузли','relays','узлы'],barracks:['казарми','barracks','казармы']}[p.next.goal]||['штаб','headquarters','штаб'];
  return {kind:p.kind,name:L(...NAMES[p.kind]),left:Math.max(0,left),type:p.next.type,from:{x:from.x,y:from.y},to:{x:p.next.x,y:p.next.y},goal:L(...goal),side:bearing(base,from)};
 }
 return {active,restore,wave,tick,loss,rebuild,intel,sees,plan,get kinds(){return KINDS.slice()}};
})();
