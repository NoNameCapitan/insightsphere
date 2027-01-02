/* SCORCHLINE / Adversary. Three enemy characters for skirmishes and base assaults.
   Pressure on the economy, hold and counter-attack, harassment by small groups.
   A fallen key building shakes the command, a lost harvester is answered, a beaten column changes road and arms.
   Plans live in the save; choices use a private seeded sequence, never the simulation RNG. */
window.Adversary=(()=>{
 'use strict';
 const L=Echo.L,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const KINDS=['economy','counter','harass'],AXES=['left','centre','right'],PLANS=['assault','raid','probe','counter'];
 const NAMES={economy:['Тисне на економіку','Pressing the economy','Давит на экономику'],counter:['Тримає рубіж, чекає помилки','Holding, waiting for a mistake','Держит рубеж, ждёт ошибки'],harass:['Турбує малими групами','Harassing with small groups','Беспокоит малыми группами']};
 const fixed=u=>u.braced||Drill.rooted(u);
 const KEY=new Set(['hq','power','refinery','factory','radar','lab','barracks']);
 const FAST=Roster.list(['scout','hover','rocket','gunship']),HEAVY=Roster.list(['tank','artillery','mech']),foot=t=>Roster.of(t)==='rifle';
 // An army's own units answer like their kin. How readily this commander buys them: rarely the costly ones.
 const OWN={warden:1.05,torch:1.1,marker:1,bastion:.62,cinder:.85,squall:.7,longshot:.75,surge:.62};
 // Which arms answer which player army. Used by normal in part and by hard in full.
 const ANSWER={infantry:{artillery:3,scout:3,rifle:2,mech:1.5},armor:{rocket:3.4,hover:2.6,mech:1.6,artillery:1.2},light:{tank:3,rifle:1.6,rocket:1},air:{rocket:4,rifle:2,scout:1.6},structure:{artillery:3.5,tank:2.4,mech:2}};
 const BASE={economy:{scout:3,rocket:2,hover:2.4,rifle:1.4,tank:1.4,gunship:1.4,artillery:.4,mech:.4},counter:{tank:3,artillery:2.2,mech:1.7,rocket:2,rifle:1.6,hover:.8,scout:.5,gunship:.7},harass:{scout:2.6,rocket:2.4,hover:2.4,rifle:1.6,gunship:1.6,tank:.8,artillery:.3,mech:.3}};

 // Why the next blow is what it is. Shown to a player whose radar listens in.
 const CAUSE={haulers:['помста за харвестери','revenge for the harvesters','месть за харвестеры'],setback:['обходять місце розгрому','avoiding the ground where they were beaten','обходят место разгрома'],base:['мстять за базу','striking back for their base','мстят за базу'],away:['ваша армія далеко','your army is away','ваша армия далеко'],dark:['у вас немає енергії','your grid is down','у вас нет энергии']};
 // Seconds of idle production after each loss.
 const STALL={hq:26,factory:22,refinery:17,power:15,radar:13,barracks:13,lab:9};
 const temper=(s,e,n,h)=>s.difficulty==='easy'?e:s.difficulty==='hard'?h:n;

 function seedOf(s){let h=2166136261;for(const c of String(s.skirmish?.seed||s.runKey||'scorch'))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0||1}
 function roll(p){p.seed^=p.seed<<13;p.seed^=p.seed>>>17;p.seed^=p.seed<<5;p.seed>>>=0;return p.seed/4294967296}
 function fresh(s){
  const p={v:1,seed:seedOf(s),kind:'economy',since:0,count:0,poor:0,failed:{economy:0,counter:0,harass:0},danger:{left:0,centre:0,right:0},axis:'centre',next:null,mark:{kills:0,lost:0},alarm:null,strikeAt:0,trade:[],stall:0,panic:0,avoid:null,mix:null,bled:[],hauls:[],rebuy:s.difficulty==='easy'?0:s.difficulty==='hard'?20:45,turnAt:-99,cause:null,heard:0};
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
   if(f.alarm&&Number.isFinite(f.alarm.x+f.alarm.y+f.alarm.until)&&f.alarm.until<=t+40)n.alarm={x:f.alarm.x,y:f.alarm.y,until:f.alarm.until,type:String(f.alarm.type||'').slice(0,16),called:f.alarm.called!==false};
   n.prior=PLANS.includes(f.prior)?f.prior:null;n.strikeAt=num(f.strikeAt,0,0,t);
   // Fields of 19.0; older saves come back calm.
   n.stall=num(f.stall,0,0,t+40);n.panic=num(f.panic,0,0,t+12);n.rebuy=num(f.rebuy,0,0,t+90);n.turnAt=num(f.turnAt,-99,-99,t);n.heard=num(f.heard,0,0,t);
   if(AXES.includes(f.avoid?.axis)&&Number.isFinite(f.avoid.until))n.avoid={axis:f.avoid.axis,until:Math.min(f.avoid.until,t+160)};
   if(ANSWER[f.mix?.k]&&Number.isFinite(f.mix.until))n.mix={k:f.mix.k,out:BASE.economy[f.mix.out]?f.mix.out:null,until:Math.min(f.mix.until,t+190)};
   n.cause=CAUSE[f.cause]?f.cause:null;
   n.hauls=(Array.isArray(f.hauls)?f.hauls:[]).filter(v=>Number.isFinite(v)&&v<=t&&t-v<90).slice(-6);
   n.bled=(Array.isArray(f.bled)?f.bled:[]).filter(e=>Number.isFinite(e?.t+e?.v)&&e.t<=t&&BASE.economy[e.u]).slice(-24).map(e=>({t:e.t,v:e.v,u:e.u,a:AXES.includes(e.a)?e.a:null,k:ANSWER[e.k]?e.k:null}));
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
 // A radar without current shows nothing: the enemy lives by the same grid rules.
 const sees=s=>live(s,1,'radar').length>0&&lit;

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
   const n=p.danger[a]*hard+guard(s,mid,api)*.5*hard+(v?guard(s,v,api)*.35*hard:0)+(a===p.axis?1.6*hard:0)+(p.avoid?.axis===a&&p.avoid.until>s.time?7:0)+(a==='centre'?0:.35)+roll(p)*1.3;
   if(n<score){score=n;best=a}
  }
  return best;
 }
 function decide(s,api,force,cause=null,only=null){
  const p=plan(s),base=rival(s);if(!base||!home(s)){p.next=null;return}
  const n=p.count+1;let type='assault',spot=null;p.cause=cause;
  if(force)type=force;
  else if(Skirmish.siege(s))type=s.wave%3===2?'raid':'assault';
  else if(Skirmish.race(s))type='assault';
  else if(p.kind==='economy')type=n%3===0?'assault':'raid';
  else if(p.kind==='harass')type=n%4===0?'assault':'raid';
  else type=n%3===0?'assault':'probe';
  if(only)spot=weakSpot(s,p,api,only);
  else if(Skirmish.race(s))spot=Skirmish.prize(s,home(s));
  else if(type==='raid')spot=weakSpot(s,p,api,p.kind==='economy'?['refinery','ore']:['power','refinery','radar','factory','ore','relay','barracks']);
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
 function odds(s,p,types,type,share){
  const adapt={easy:0,normal:.45,hard:1}[s.difficulty]??.45,mix=p.mix?.until>s.time?p.mix:null,weights=[];let sum=0;
  for(const t of types){
   const kin=Roster.of(t);let w=(BASE[p.kind][kin]??1)*(OWN[t]??1);
   if(type==='raid'||type==='probe')w*=FAST.includes(t)||foot(t)?1.5:.35;
   else w*=HEAVY.includes(t)?1.5:.9;
   if(share&&adapt)for(const k in share)w*=1+adapt*share[k]*((ANSWER[k][kin]||.45)-1);
   // After a beating: more of what answers the winner, less of what burned.
   if(mix&&adapt){w*=1+(.35+.65*adapt)*((ANSWER[mix.k][kin]||.5)-1)*.9;if(t===mix.out)w*=1-.55*adapt}
   w=Math.max(.05,w);weights.push(w);sum+=w;
  }
  return {weights,sum};
 }
 function pick(s,p,types,type,share){
  const {weights,sum}=odds(s,p,types,type,share);
  let r=roll(p)*sum;for(let i=0;i<types.length;i++){r-=weights[i];if(r<=0)return types[i]}
  return types.at(-1);
 }
 function pool(s){
  const has=t=>live(s,1,t).length>0,list=[];
  if(has('barracks'))list.push('rifle','rocket');
  if(has('factory')){list.push('tank','scout');if(has('radar'))list.push('artillery');if(s.wave>=3&&has('lab'))list.push('mech','hover')}
  if(s.wave>=4&&has('airfield'))list.push('gunship');
  return list.concat(own(s,has));
 }
 // What only this army builds: its infantry once it has a radar, its machines once it has a laboratory. It pays, it does not study.
 function own(s,has){
  const army=s.units.find(u=>u.team===1&&u.army)?.army,line=army&&Roster.LINE[army],list=[];if(!line||s.difficulty==='easy'&&s.wave<5)return list;
  if(s.wave>=2&&has('barracks')&&has('radar'))list.push(line.foot);
  if(s.wave>=(s.difficulty==='hard'?3:4)&&has('factory')&&has('lab'))for(const t of line.hulls)if(t!=='sapphire')list.push(t);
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
 const strength=(s,type)=>Skirmish.siege(s)||Skirmish.race(s)?Skirmish.force(s):clamp(Math.round((3+s.wave*.7)*{easy:.72,normal:1,hard:1.3}[s.difficulty]*{assault:1.15,raid:.62,probe:.6,counter:1.35}[type]*Skirmish.press(s)),2,type==='counter'?15:type==='assault'?13:7);
 // High ground beside a point: a column gathers there and a guard stands there.
 function rise(s,v,to,api,reach=6){
  let best=v,score=Ridge.height(v.x,v.y)*.07;
  for(let r=2;r<=reach;r+=2)for(let i=0;i<8;i++){
   const a=i*Math.PI/4+r*.3,x=v.x+Math.cos(a)*r,y=v.y+Math.sin(a)*r;if(x<4||y<4||x>s.mapSize-5||y>s.mapSize-5)continue;
   const n=Ridge.height(x,y)*.07-r*.3;if(n<=score+.6)continue;const p=api.free(x,y);if(p&&(!to||api.reach(p,to))){score=n;best=p}
  }
  return best;
 }
 // Guards take the heights that look down on the road to the base.
 function perches(s,seat,foe,api){
  const list=[],d=D(seat,foe)||1,ux=(foe.x-seat.x)/d,uy=(foe.y-seat.y)/d;
  // Near the base first; on the large field the hills that matter stand further out.
  for(const [far,side]of [[10,0],[10,-1],[10,1],[18,0],[18,-1],[18,1]]){
   if(far>10&&list.length>1)break;
   const at=api.free(clamp(seat.x+ux*far-uy*side*8,5,s.mapSize-6),clamp(seat.y+uy*far+ux*side*8,5,s.mapSize-6));if(!at)continue;
   const p=rise(s,at,seat,api,8);if(Ridge.height(p.x,p.y)>=Front.HIGH-8&&list.every(q=>D(q,p)>5))list.push(p);
  }
  return list;
 }
 function wave(s,api){
  const p=plan(s),base=rival(s);if(!base)return;
  if(!p.next)decide(s,api);
  // Nobody marches while the headquarters is still counting the dead.
  if(p.stall>s.time){s.nextWave=p.stall+1;return}
  const go=p.next;if(!go){s.nextWave=s.time+30;return}
  s.wave++;p.count++;if(sees(s))p.heard=s.time;
  const amount=strength(s,go.type),siege=Skirmish.siege(s);if(siege)s.enemyReserve=Math.max(s.enemyReserve,amount*720);
  // Part of the money stays at home for the day a column comes up the road.
  const share=armyShare(s,api),types=pool(s),purse=s.time<150||siege?0:temper(s,0,500,1400);
  for(let i=0;i<amount&&types.length;i++){
   const type=pick(s,p,types,go.type,share),cost=api.cost(type)*.85;
   if(s.enemyReserve-purse<cost){if(s.enemyReserve-purse<110)break;continue}
   if(api.recruit(type))s.enemyReserve-=cost;
  }
  // Dawn keeps a repair vehicle at home: what comes back burnt leaves mended.
  const camp=home(s);if(camp&&s.wave>=3&&s.difficulty!=='easy'&&s.units.some(u=>u.team===1&&u.army==='dawn')&&live(s,1,'lab').length&&!s.units.some(u=>u.team===1&&u.type==='sapphire'&&u.hp>0)&&s.enemyReserve>api.cost('sapphire')+600){const u=api.recruit('sapphire');if(u){s.enemyReserve-=api.cost('sapphire')*.85;u.guard={x:u.x,y:u.y}}}
  let army=s.units.filter(u=>u.team===1&&u.hp>0&&api.armed(u.type)&&!u.convoy&&!u.opGarrison&&!(u.opReserve&&!u.opReleased)&&!(u.retreatUntil>s.time)&&!fixed(u));
  const seat=home(s);
  // Raiders travel light, an assault leaves a guard, a patient enemy keeps more at home.
  const small=go.type==='raid'||go.type==='probe';
  const order=u=>(FAST.includes(u.type)||foot(u.type)?0:1);
  army.sort((a,b)=>small?order(a)-order(b)||b.hp/b.maxHp-a.hp/a.maxHp||a.id-b.id:b.hp/b.maxHp-a.hp/a.maxHp||a.id-b.id);
  const keep=siege?0:small?Math.max(0,army.length-Math.max(3,Math.round(amount*1.35))):go.type==='counter'?1:Math.floor(army.length*(p.kind==='counter'?.3:.14));
  const crew=army.slice(0,army.length-keep),rest=army.slice(army.length-keep);
  const high=s.difficulty!=='easy'&&seat?perches(s,seat,base,api):[];
  rest.forEach((u,i)=>{
   if(!seat||D(u,seat)>22)return;
   const spot=high.length&&(s.difficulty==='hard'?i%3!==2:i%2===0)?high[i%high.length]:null;
   if(spot)u.post={x:clamp(spot.x+(i%3-1)*1.3,2,s.mapSize-3),y:clamp(spot.y+((i>>1)%3-1)*1.3,2,s.mapSize-3)};
   else if(!u.post&&D(u,seat)<16)u.post={x:u.x,y:u.y};
  });
  const pincer=s.difficulty==='hard'&&!small&&crew.length>=9;
  const second=pincer?AXES.find(a=>a!==go.axis&&a!=='centre')||'centre':null;
  const split=small&&p.kind==='harass'&&crew.length>=5&&s.difficulty!=='easy'?weakSpot(s,p,{...api},['power','radar','relay','barracks','lab'].filter(k=>k!==go.goal)):null;
  const ways=new Map(),way=(axis,to)=>{const k=axis+to.goal;if(!ways.has(k)){const v=via(s,axis,to);ways.set(k,v&&s.difficulty!=='easy'?rise(s,v,to,api):v)}return ways.get(k)};
  crew.forEach((u,i)=>{
   if(u.busyUntil>s.time&&u.target)return;
   const other=pincer&&i%3===0||split&&i%2===1,to=split&&i%2===1?split:go,axis=pincer&&i%3===0?second:go.axis;
   u.post=null;u.axis=axis;u.skirmisher=small;march(s,u,way(axis,to),to,i,api);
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
  s.nextWave=s.time+(siege||Skirmish.race(s)?Skirmish.pause(s):crew.length?gap*api.slowdown()*Skirmish.calm(s):45);Skirmish.marched(s,crew.map(u=>u.id));
  if(crew.length){
   const heavy=crew.length>=7&&!small,k=go.type==='counter'?'counter':small?'raid':'wave';
   Front.note(s,k);
   if(!Front.say(s,k,api))api.log(small?L('Рейд противника','Enemy raid','Рейд противника'):L('Штурм противника','Enemy assault','Штурм противника'),'warning');
   if(heavy||go.type==='counter')api.alert(go.type==='counter'?L('КОНТРАТАКА ПРОТИВНИКА','ENEMY COUNTER-ATTACK','КОНТРАТАКА ПРОТИВНИКА'):L('ВЕЛИКИЙ ШТУРМ','MAJOR ASSAULT','БОЛЬШОЙ ШТУРМ'));
  }
  decide(s,api);
 }
 function march(s,u,v,to,i,api){
  const r=.6+.42*Math.sqrt(i),a=i*2.399,at=v&&!api.flying(u.type)&&api.free(v.x+r*Math.cos(a),v.y+r*Math.sin(a),u);
  const end={kind:'attackmove',x:to.x,y:to.y};
  u.hold=false;u.path=[];u.pathGoal=null;u.repath=0;u.target=null;u.navRequest=null;
  if(at&&api.reach(at,to)&&D(u,at)>5){u.order={kind:'attackmove',x:at.x,y:at.y};u.waypoints=[end]}
  else{u.order=end;u.waypoints=[]}
 }
 // Called for every loss on either side.
 function loss(s,e,api){
  if(!active(s)||s.over)return;
  const p=plan(s);
  if(e.team===1&&e.kind==='unit'){
   if(AXES.includes(e.axis))p.danger[e.axis]=Math.min(24,p.danger[e.axis]+api.cost(e.type)/520);
   if(e.type==='harvester'&&!e.convoy)return hauler(s,p,e,api);
   if(api.armed(e.type)&&BASE.economy[e.type]){
    const by=s.units.find(u=>u.id===e.lastFrom&&u.team===0)||s.buildings.find(b=>b.id===e.lastFrom&&b.team===0);
    p.bled.push({t:s.time,v:api.cost(e.type),u:e.type,a:AXES.includes(e.axis)?e.axis:null,k:!by?null:by.kind==='building'?'structure':api.flying(by.type)?'air':AshFieldCommand.targetClass(by)});
    p.bled=p.bled.filter(q=>s.time-q.t<34).slice(-24);
   }
  }
  if(e.team===0&&e.kind==='unit'&&api.armed(e.type)){
   p.trade.push({t:s.time,v:api.cost(e.type)});p.trade=p.trade.filter(q=>s.time-q.t<32).slice(-24);
  }
  if(e.team!==1||e.kind!=='building'||!KEY.has(e.type))return;
  // A key building fell. First the shock: production stops, the nearest crews break contact, nobody directs fire.
  // Then the answer: recall, rebuild what was lost, regroup before the next wave.
  const stall=(STALL[e.type]||12)*temper(s,1.3,1,.75),shock=temper(s,9,7,4.5);
  p.stall=Math.min(s.time+34,Math.max(p.stall,s.time)+(p.stall>s.time?stall*.5:stall));p.panic=s.time+shock;
  p.alarm={x:e.x,y:e.y,until:s.time+24+shock,type:e.type,called:false};
  s.enemyRebuildTimer=Math.min(s.enemyRebuildTimer,s.difficulty==='hard'?34:52);
  s.nextWave=Math.max(s.nextWave,p.stall+4);
  const foes=s.units.filter(u=>u.team===0&&u.hp>0&&D(u,e)<16);
  for(const u of s.units){
   if(u.team!==1||u.hp<=0||!api.armed(u.type)||fixed(u)||u.convoy||D(u,e)>13||u.id%5>=temper(s,5,4,3))continue;
   const f=foes.reduce((a,b)=>!a||D(b,u)<D(a,u)?b:a,null)||e,d=D(u,f)||1,q=api.free(clamp(u.x+(u.x-f.x)/d*6,2,s.mapSize-3),clamp(u.y+(u.y-f.y)/d*6,2,s.mapSize-3),u);if(!q)continue;
   u.order={kind:'move',x:q.x,y:q.y};u.waypoints=[];u.path=[];u.repath=0;u.target=null;u.hold=false;u.tactic='panic';u.busyUntil=s.time+shock;
  }
  api.log(L('Ворог у сум’ятті · випуск стоїть','Enemy command shaken · production halted','Враг в смятении · выпуск стоит')+' '+Math.round(p.stall-s.time)+' '+L('с','s','с'),'success');api.intercept?.('loss');
  if(p.kind==='counter'||s.difficulty==='hard')decide(s,api,'counter','base');
 }
 function recall(s,p,api){
  const e=p.alarm;e.called=true;let n=0;
  for(const u of s.units){
   if(u.team!==1||u.hp<=0||!api.armed(u.type)||fixed(u)||D(u,e)>24||u.convoy)continue;
   const q=api.free(e.x+(n%5-2)*1.1,e.y+2+(n%3),u);if(!q)continue;
   u.order={kind:'attackmove',x:q.x,y:q.y};u.waypoints=[];u.path=[];u.repath=0;u.tactic='reinforce';u.busyUntil=s.time+6;if(++n>=(s.difficulty==='easy'?4:12))break;
  }
 }
 // A lost harvester is replaced, its field gets a picket, and a second one in a row is paid back in kind.
 function hauler(s,p,e,api){
  p.hauls=p.hauls.filter(t=>s.time-t<80);p.hauls.push(s.time);p.rebuy=Math.max(p.rebuy,s.time+temper(s,55,34,24));
  const near=s.units.filter(u=>u.team===1&&u.hp>0&&api.armed(u.type)&&!u.convoy&&!fixed(u)&&!u.opGarrison&&!(u.busyUntil>s.time)&&D(u,e)<(u.post||!u.order?42:18)).sort((a,b)=>D(a,e)-D(b,e)||a.id-b.id).slice(0,temper(s,1,3,5));
  near.forEach((u,i)=>{
   const q=api.free(e.x+(i%3-1)*1.4,e.y+(i>>1)*1.4,u);if(!q)return;
   u.order={kind:'attackmove',x:q.x,y:q.y};u.waypoints=[];u.path=[];u.repath=0;u.hold=false;u.tactic='avenge';u.busyUntil=s.time+5;if(i<2)u.post={x:q.x,y:q.y};
  });
  if(s.difficulty==='easy'||p.hauls.length<temper(s,9,2,2)||p.alarm)return;
  p.hauls=[];decide(s,api,'raid','haulers',['ore','refinery']);s.nextWave=Math.min(s.nextWave,Math.max(p.stall,s.time)+temper(s,30,20,12));
  if(sees(s))Front.say(s,'avenge',api);
 }
 // A column that bled out on one road: the rest leave it, the next blow comes another way with other arms.
 function turn(s,p,api){
  const sum=(key)=>{const m={};for(const q of p.bled)if(q[key])m[q[key]]=(m[q[key]]||0)+q.v;return Object.keys(m).sort((a,b)=>m[b]-m[a])[0]||null};
  const axis=sum('a')||p.axis,k=sum('k'),out=sum('u');
  p.turnAt=s.time;p.poor++;p.avoid={axis,until:s.time+150};p.danger[axis]=Math.min(24,p.danger[axis]+3);
  if(k)p.mix={k,out,until:s.time+180};
  p.bled=[];decide(s,api,null,'setback');const go=p.next;if(!go)return;
  const base=home(s),v=via(s,go.axis,go),lift=v&&rise(s,v,go,api),keen=s.difficulty==='hard';let n=0;
  for(const u of s.units){
   if(u.team!==1||u.hp<=0||u.axis!==axis||!u.order||u.convoy||fixed(u)||u.opGarrison||!['assault','raid','focus','flank','screen'].includes(u.tactic))continue;
   if(D(u,go)<9&&u.hp>u.maxHp*.5)continue;
   if(keen&&u.hp>u.maxHp*.4){u.axis=go.axis;march(s,u,lift,go,n++,api);u.tactic='assault'}
   else if(base){const q=api.free(base.x+(n%5-2)*1.6,base.y+5+(n%3)*1.4,u);n++;if(!q)continue;u.order={kind:'move',x:q.x,y:q.y};u.waypoints=[];u.path=[];u.repath=0;u.target=null;u.post={x:q.x,y:q.y};u.tactic='withdraw';u.busyUntil=s.time+5}
  }
  s.nextWave=Math.max(s.nextWave,s.time+temper(s,20,16,10));
  // The player's radar had read this plan: that is an ambush that worked, not luck.
  const known=p.heard>0&&s.time-p.heard<130;p.heard=0;
  if(known&&Front.say(s,'caught',api)){const q=s.lastEvent;api.crew?.('caught',q?.x,q?.y)}else Front.say(s,'turn',api);
 }
 // Harvesters are bought back out of the war reserve.
 function haulers(s,p,api){
  if(!p.rebuy||s.time<p.rebuy||p.stall>s.time)return;
  const refineries=live(s,1,'refinery');if(!refineries.length||!live(s,1,'factory').length){p.rebuy=s.time+20;return}
  const n=s.units.filter(u=>u.team===1&&u.type==='harvester'&&u.hp>0&&!u.convoy).length;const want=refineries.length+temper(s,0,0,1);if(n>=want){p.rebuy=0;return}
  const cost=api.cost('harvester')*.7;if(s.enemyReserve<cost){p.rebuy=s.time+8;return}
  if(api.recruit('harvester')){s.enemyReserve-=cost;p.rebuy=n+1<want?s.time+35:0}
 }
 // The player's army has gone after something else: a hard commander knocks on the open door.
 function tempt(s,api){
  const p=plan(s);if(!active(s)||s.difficulty!=='hard'||p.alarm||s.time-p.strikeAt<70)return false;
  p.strikeAt=s.time;decide(s,api,'raid','away');s.nextWave=Math.min(s.nextWave,s.time+8);return true;
 }
 const shaken=s=>active(s)&&(s.foe?.panic||0)>s.time;
 // Share of normal enemy income and building work: nothing while the command is counting its losses, less without trucks.
 function output(s){
  if(!active(s))return 1;if((s.foe?.stall||0)>s.time)return 0;
  return s.units.some(u=>u.team===1&&u.type==='harvester'&&u.hp>0&&!u.convoy)||!live(s,1,'refinery').length?1:.55;
 }
 // Opportunism: strike when the player's army has just been spent, is far from home or the grid is down.
 let clock=0,lit=true;
 function tick(s,dt,api){
  if(!active(s))return;
  clock-=dt;if(clock>0)return;clock=1;
  lit=api.power(1).ok;const p=plan(s);orbit(s,p,api);
  if(!p.next)decide(s,api);
  if(p.alarm&&!p.alarm.called&&p.panic<=s.time)recall(s,p,api);
  if(p.alarm&&p.alarm.until<s.time)p.alarm=null;
  haulers(s,p,api);
  if(s.difficulty!=='easy'&&s.time-p.turnAt>75&&p.bled.reduce((n,q)=>s.time-q.t<34?n+q.v:n,0)>=temper(s,1e9,3300,2700)+s.wave*70)turn(s,p,api);
  if(s.difficulty==='easy'||s.time-p.strikeAt<95||s.time<120||p.alarm)return;
  const spent=p.trade.reduce((n,q)=>s.time-q.t<32?n+q.v:n,0),base=rival(s);if(!base)return;
  const army=s.units.filter(u=>u.team===0&&u.hp>0&&api.armed(u.type)),guardians=army.filter(u=>D(u,base)<20).length;
  const need=p.kind==='counter'?1900:s.difficulty==='hard'?3000:1e9;
  const exposed=p.kind==='counter'&&army.length>=6&&guardians*4<army.length;
  if(spent>=need||exposed){
   p.strikeAt=s.time;p.trade=[];decide(s,api,'counter',exposed&&spent<need?'away':null);s.nextWave=Math.min(s.nextWave,s.time+(spent>=need?7:15));return;
  }
  if(sees(s)&&!api.power(0).ok&&api.power(0).demand>0){
   p.strikeAt=s.time;decide(s,api,p.kind==='harass'?'raid':'assault','dark');s.nextWave=Math.min(s.nextWave,s.time+13);Front.say(s,'blackout',api);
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
 const ARMS={rifle:['стрільці','riflemen','стрелки'],rocket:['ракетники','rocket troops','ракетчики'],tank:['танки','tanks','танки'],scout:['розвідники','scouts','разведчики'],artillery:['артилерія','artillery','артиллерия'],mech:['крокоходи','walkers','шагоходы'],hover:['плазмові машини','plasma vehicles','плазменные машины'],gunship:['гелікоптери','gunships','вертолёты'],warden:['стрільці рубежу','line riflemen','стрелки рубежа'],torch:['факельники','torchmen','факельщики'],marker:['маркери','markers','маркеры'],bastion:['«Бастіони»','Bastions','«Бастионы»'],cinder:['машини підпалу','fire cars','машины поджога'],squall:['ракетні платформи','rocket platforms','ракетные платформы'],longshot:['далекі платформи','long-range platforms','дальние платформы'],surge:['ЕМІ-машини','EMP vehicles','ЭМИ-машины']};
 // An estimate, not a promise: what the reserve can buy and what this commander usually sends.
 function forecast(s,p,api){
  const type=p.next.type,types=pool(s);if(!types.length)return null;
  const small=type==='raid'||type==='probe',{weights,sum}=odds(s,p,types,type,armyShare(s,api)),price=types.reduce((n,t,i)=>n+weights[i]/sum*api.cost(t)*.85,0);
  const amount=strength(s,type),hire=Math.min(amount,Math.floor(Math.max(0,s.enemyReserve+Math.max(0,s.nextWave-s.time)*6)/price)),army=s.units.filter(u=>u.team===1&&u.hp>0&&api.armed(u.type)&&!u.convoy);
  const n=small?Math.min(army.length+hire,Math.max(3,Math.round(amount*1.35))):Math.round((army.length+hire)*(p.kind==='counter'?.7:.86));
  // Fresh hires follow the plan, veterans are already known by sight.
  const m={};types.forEach((t,i)=>{m[t]=weights[i]/sum*hire});for(const u of army)if(m[u.type]!==undefined||BASE.economy[u.type])m[u.type]=(m[u.type]||0)+(small&&HEAVY.includes(u.type)?.25:.8);
  return {n:Math.max(1,n),arms:Object.keys(m).sort((a,b)=>m[b]-m[a]).slice(0,2).map(t=>L(...ARMS[t]))};
 }
 // What the player's own radar can tell about the next blow.
 function intel(s,api){
  if(!active(s))return null;
  const p=plan(s),base=rival(s),left=s.nextWave-s.time;if(!base||!p.next||!live(s,1).length)return null;
  const from=via(s,p.next.axis,p.next)||home(s);if(!from)return null;
  const goal={refinery:['переробка','refinery','переработка'],harvester:['харвестери','harvesters','харвестеры'],power:['реактори','reactors','реакторы'],radar:['радар','radar','радар'],factory:['завод','factory','завод'],lab:['лабораторія','laboratory','лаборатория'],relay:['вузли','relays','узлы'],barracks:['казарми','barracks','казармы']}[p.next.goal]||['штаб','headquarters','штаб'];
  return {kind:p.kind,name:L(...NAMES[p.kind]),left:Math.max(0,left),type:p.next.type,from:{x:from.x,y:from.y},to:{x:p.next.x,y:p.next.y},goal:L(...goal),side:bearing(base,from),cause:p.cause?L(...CAUSE[p.cause]):'',stall:Math.max(0,p.stall-s.time),force:api?forecast(s,p,api):null};
 }
 return {own,active,shaken,output,tempt,restore,wave,tick,loss,rebuild,intel,sees,plan,get kinds(){return KINDS.slice()}};
})();
