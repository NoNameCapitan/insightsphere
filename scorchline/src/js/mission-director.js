
/* Fresh-campaign tactical variations. Existing saves keep their original objectives. */
(()=>{'use strict';const T=(key,params)=>window.AshI18n.t('prerelease.'+key,params),IDS=new Set(['beachhead','blackout','iron_line','zero_protocol']);
const finished=e=>!e||e.hp<=0||e.team===0;
const LINES={beachhead:['raid','cache'],blackout:['dark','screen'],iron_line:['north','south','cache'],zero_protocol:['grid','records']};
function hydrate(value,id){
 if(!value||value.version!==1||value.kind!==id||!IDS.has(id))return null;
 const d={version:1,kind:id,events:{},pending:[],archive:[],positions:{}};
 const validKey=key=>typeof key==='string'&&LINES[id].some(suffix=>key===id+'.'+suffix);
 for(const [key,v]of Object.entries(value.events||{}))if(typeof v==='boolean'||Number.isFinite(v))d.events[key]=v;
 for(const key of Array.isArray(value.archive)?value.archive:[])if(validKey(key)&&!d.archive.includes(key))d.archive.push(key);
 for(const key of Array.isArray(value.pending)?value.pending:[])if(validKey(key)&&!d.archive.includes(key)&&!d.pending.includes(key))d.pending.push(key);
 for(const [key,p]of Object.entries(value.positions||{}))if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<60&&p.y<60)d.positions[key]={x:p.x,y:p.y};
 d.generators=[...new Set((Array.isArray(value.generators)?value.generators:[]).filter(Number.isInteger))];
 for(const key of ['command','cache','substation'])if(Number.isInteger(value[key]))d[key]=value[key];
 d.raidAt=Number.isFinite(value.raidAt)?Math.max(0,value.raidAt):0;
 if(id==='zero_protocol'&&(!Number.isInteger(d.command)||d.generators.length<2))return null;
 d.patrol=(Array.isArray(value.patrol)?value.patrol:[]).filter(Number.isInteger);return d;
}
function setup(state,api){const m=state.mission,id=m?.id;if(!IDS.has(id))return null;const d={version:1,kind:id,events:{},pending:[],archive:[],positions:{},generators:[],patrol:[]};m.director=d;
 const remember=(key,e)=>{if(e)d.positions[key]={x:e.x,y:e.y};return e?.id??null;};
 if(id==='beachhead'){d.cache=remember('cache',api.node('freight',18,28));for(const [x,y]of [[23,27],[24,27]]){const u=api.unit('rifle',1,x,y);u.hold=true;d.patrol.push(u.id);}state.nextWave={easy:230,normal:190,hard:155}[state.difficulty]||190;}
 if(id==='blackout'){const sub=state.buildings.find(b=>b.team===1&&b.type==='power');d.substation=remember('substation',sub);d.patrol=state.units.filter(u=>u.team===1&&u.type==='rifle').slice(0,2).map(u=>u.id);}
 if(id==='iron_line')d.cache=remember('cache',api.node('repairs',24,29));
 if(id==='zero_protocol'){const plants=state.buildings.filter(b=>b.team===1&&b.type==='power');d.generators=plants.map(b=>b.id);plants.forEach((b,i)=>remember('power'+i,b));const hq=state.buildings.find(b=>b.team===1&&b.type==='hq');d.command=remember('command',hq);m.target=d.command;}
 return d;
}
function queue(d,key){const full=d.kind+'.'+key;if(d.events['line:'+full])return;d.events['line:'+full]=true;d.pending.push(full);}
function flush(state,api){const d=state.mission?.director;if(!d||!d.pending.length||state.radio?.expires>state.time)return;const key=d.pending.shift();d.archive.push(key);api.radio(key);}
function gridCount(state,api){return(state.mission?.director?.generators||[]).filter(id=>finished(api.entity(id))).length;}
function tick(state,api){const d=state.mission?.director;if(!d||state.over)return;
 if(d.kind==='beachhead'){
  if(state.mission.delivered>=400&&!d.events.raidMarked){d.events.raidMarked=true;d.raidAt=state.time+18;queue(d,'raid');api.warn(T('beachhead.raid'));}
  if(d.events.raidMarked&&!d.events.raidSent&&state.time>=d.raidAt){d.events.raidSent=true;const ref=state.buildings.find(b=>b.team===0&&b.hp>0&&b.type==='refinery')||state.buildings.find(b=>b.team===0&&b.hp>0);if(ref)for(const id of d.patrol){const u=api.entity(id);if(u?.hp>0){u.hold=false;u.order={kind:'attackmove',x:ref.x,y:ref.y};u.path=[];u.repath=0;}}}
 }
 if(d.kind==='blackout'){
  if(!d.events.blackout&&finished(api.entity(d.substation))){d.events.blackout=true;queue(d,'dark');}
  const lead=state.units.find(u=>u.team===0&&u.hp>0&&u.x>21&&u.y>18&&u.y<30);
  if(lead&&!d.events.screen){d.events.screen=true;queue(d,'screen');for(const id of d.patrol){const u=api.entity(id);if(u?.hp>0){u.hold=false;u.order={kind:'attackmove',x:lead.x,y:lead.y};u.path=[];u.repath=0;}}}
 }
 if(d.kind==='beachhead'||d.kind==='iron_line'){
  const relay=api.entity(d.cache);if(relay?.owner===0&&!d.events.cache){d.events.cache=true;const reward=d.kind==='beachhead'?500:400;state.credits+=reward;state.earned+=reward;if(d.kind==='iron_line')for(const id of state.mission.protected){const b=api.entity(id);if(b?.hp>0)b.hp=Math.min(b.maxHp,b.hp+200);}api.reward(reward,relay);queue(d,'cache');}
 }
 if(d.kind==='iron_line'&&state.nextWave-state.time<=12&&state.nextWave>state.time){const wave=state.wave+1,key='warn'+wave;if(!d.events[key]){d.events[key]=true;const line=wave%2===0?'south':'north';queue(d,line);api.warn(T('iron_line.'+line));}}
 if(d.kind==='zero_protocol'){
  if(gridCount(state,api)>=2&&!d.events.grid){d.events.grid=true;queue(d,'grid');}
  const hq=api.entity(d.command);if(hq?.team===0&&!d.events.records){d.events.records=true;queue(d,'records');}
  if(finished(hq))state.enemyRebuildTimer=1e9;
 }
 flush(state,api);
}
function wave(state,attackers){const d=state.mission?.director;if(d?.kind!=='iron_line'||state.wave%2)return;for(const u of attackers.filter(u=>u.type==='scout'||u.type==='rocket').slice(0,3)){const ref=state.buildings.find(b=>b.team===0&&b.hp>0&&b.type==='refinery');if(!ref)continue;u.order={kind:'attackmove',x:25,y:35};u.waypoints=[{kind:'attackmove',x:ref.x,y:ref.y}];u.path=[];u.repath=0;}}
function won(state,api){const d=state.mission?.director;return d?.kind==='zero_protocol'&&gridCount(state,api)>=2&&finished(api.entity(d.command));}
function objective(state,api){const d=state.mission?.director;if(d?.kind!=='zero_protocol')return null;return T('final.objective',{count:Math.min(2,gridCount(state,api)),command:finished(api.entity(d.command))?'✓':'—'});}
function detail(state,api){const d=state.mission?.director;if(!d)return'';if(d.kind==='zero_protocol')return T(d.events.records?'final.records':'final.tip');if(d.kind==='blackout')return T(d.events.blackout?'capture.dark':'capture.tip');return T(d.events.cache?'optional.done':d.kind==='beachhead'?'economy.optional':'defend.optional');}
function focus(state,api){const d=state.mission?.director;if(!d)return null;if(d.kind==='blackout')return d.events.blackout?(api.entity(state.mission.target)||d.positions.substation):d.positions.substation;if(d.kind==='zero_protocol'){if(gridCount(state,api)<2){const index=d.generators.findIndex(id=>!finished(api.entity(id)));return d.positions['power'+index];}return d.positions.command;}return d.positions.cache;}
function markers(state,api){const d=state.mission?.director;if(!d)return[];if(d.kind==='zero_protocol'){const entries=d.generators.map((id,i)=>({id,key:'power'+i,label:T('tag.power')}));entries.push({id:d.command,key:'command',label:T('tag.command')});return entries.filter(e=>!finished(api.entity(e.id))).map(e=>({...d.positions[e.key],label:e.label}));}if(d.kind==='blackout'&&!d.events.blackout)return[{...d.positions.substation,label:T('tag.power')}];if(d.cache&&!d.events.cache)return[{...d.positions.cache,label:T('tag.optional')}];return[];}
window.AshMissionDirector={setup,hydrate,tick,flush,wave,won,objective,detail,focus,markers,gridCount};
})();

