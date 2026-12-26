
/* Eight authored operational beats. Every milestone is a world event, not a minimum-time gate. */
(()=>{'use strict';const T=(k,p)=>window.AshI18n.t('vertical.'+k,p),live=e=>e&&e.hp>0,neutral=e=>!live(e)||e.team===0,EXIT={x:73,y:11},exitFor=s=>s.v===1?{x:53,y:7}:EXIT;
function setup(state,api){const m=state.mission;
 const checkpoint={id:api.id(),kind:'node',type:'relay',name:T('checkpoint'),x:25,y:26,team:2,owner:-1,hp:1,maxHp:1,progress:0,captureTeam:-1};state.nodes.push(checkpoint);
 const plant=state.buildings.find(b=>b.team===1&&b.type==='power'&&b.x===39);if(plant){plant.x=35;plant.y=23;}
 const radar=api.entity(m.target),factory=state.buildings.find(b=>b.team===1&&b.type==='factory');for(const [b,x,y]of [[radar,41,10],[factory,45,15]])if(b){api.clear?.(x,y,3);b.x=x;b.y=y;}const command=api.building('hq',1,49,8),coil=api.building('coil',1,45,8);
 const pulse=api.unit('hover',1,35,22);pulse.hold=true;pulse.opGarrison=true;const gun=api.unit('artillery',1,44,19);gun.hold=true;gun.opGarrison=true;
 const reserves=[['tank',48,20],['scout',49,21],['scout',48,22],['rocket',49,19]].map(([t,x,y])=>{const u=api.unit(t,1,x,y);u.opReserve=true;u.hold=true;return u.id;});
 m.steel={v:2,phase:0,trained:0,forwardArmor:0,forwardCargo:0,checkpoint:checkpoint.id,plant:plant?.id,command:command.id,factory:state.buildings.find(b=>b.team===1&&b.type==='factory')?.id,defenses:state.buildings.filter(b=>b.team===1&&['turret','coil'].includes(b.type)).map(b=>b.id),reserves,convoy:[],archive:[],phaseAt:0};
 const archive=api.building('lab',1,61,36),battery=api.unit('artillery',1,67,23),coil2=api.building('coil',1,70,19);battery.hold=true;battery.opGarrison=true;m.steel.archiveTarget=archive.id;m.steel.battery=[battery.id,coil2.id];for(const [t,x,y]of [['tank',60,40],['rocket',59,35],['hover',67,27]]){const u=api.unit(t,1,x,y);u.hold=true;u.opGarrison=true;}
 // A second deposit makes the captured junction worth expanding into.
 for(let y=26;y<=30;y++)for(let x=29;x<=32;x++){if((x+y)%3===0)continue;state.resource[y*state.mapSize+x]=1100;state.crystals.push({x,y,k:(x*17+y*31)%97/97});}
}
function hydrate(m,state){const s=m?.steel;if(!s)return null;if(![1,2].includes(s.v)||!Number.isInteger(s.phase)||s.phase<0||s.phase>(s.v===2?7:5))return null;
 if(s.v===2&&(!Number.isInteger(s.archiveTarget)||!Array.isArray(s.battery)||s.battery.some(id=>!Number.isInteger(id))))return null;
 for(const k of ['checkpoint','plant','command','factory'])if(!Number.isInteger(s[k]))return null;
 s.trained=Math.max(0,Math.min(60,Number(s.trained)||0));s.forwardArmor=Math.max(0,Math.min(60,Number(s.forwardArmor)||0));s.forwardCargo=Math.max(0,Number(s.forwardCargo)||0);for(const k of ['defenses','reserves','convoy'])s[k]=Array.isArray(s[k])?[...new Set(s[k].filter(Number.isInteger))].slice(0,12):[];
 s.archive=Array.isArray(s.archive)?s.archive.filter(x=>Number.isInteger(x)&&x>=0&&x<=7):[];if(!Number.isFinite(s.phaseAt))s.phaseAt=state.time;if(!Number.isFinite(s.pursuitAt))delete s.pursuitAt;return s;
}
function records(state,api){const s=state.mission?.steel;if(!s)return null;return {s,checkpoint:api.entity(s.checkpoint),plant:api.entity(s.plant),command:api.entity(s.command),factory:api.entity(s.factory),radar:api.entity(state.mission.target),forward:state.buildings.some(b=>b.team===0&&b.hp>0&&b.type==='refinery'&&b.x>=24),forwardPower:state.buildings.some(b=>b.team===0&&b.hp>0&&b.type==='power'&&b.x>=24),forwardFactory:state.buildings.some(b=>b.team===0&&b.hp>0&&b.type==='factory'&&b.x>=24),suppressed:neutral(api.entity(s.plant))||s.defenses.filter(id=>neutral(api.entity(id))).length>=2};}
function tick(state,api){const r=records(state,api);if(!r)return null;const {s}=r;
 const last=s.v===2?7:5;const steps=[state.mission.delivered>=1200&&state.mission.factoryBuilt&&s.trained>=3,r.checkpoint?.owner===0,r.forward&&r.forwardPower&&r.forwardFactory&&s.forwardCargo>=2400&&s.forwardArmor>=1,r.suppressed,neutral(r.radar)&&neutral(r.factory)&&neutral(r.command),api.entity(s.archiveTarget)?.team===0,s.battery?.every(id=>neutral(api.entity(id)))];
 if(s.v===2&&!live(api.entity(s.archiveTarget))){s.failure='archive';return'defeat';}if(s.phase<last&&steps[s.phase]){s.phase++;s.phaseAt=state.time;if(!s.archive.includes(s.phase))s.archive.push(s.phase);api.radio(s.v===2&&s.phase>=5?'extended.'+s.phase:'phase.'+s.phase);api.event?.(s.phase);
  if(s.phase===last){for(const [x,y]of [[16,32],[17,33]]){const u=api.unit('harvester',0,x,y);u.convoy=true;u.hold=true;u.order=null;u.waypoints=[];u.speed*=.45;s.convoy.push(u.id);}}
 }
 if(s.phase===last){
  if(!s.departed&&s.convoy.map(api.entity).some(u=>live(u)&&u.order)){s.departed=true;s.pursuitAt=state.time+18;}
  if(s.pursuitAt!=null&&state.time>=s.pursuitAt&&!s.pursuitSent){s.pursuitSent=true;const target=s.convoy.map(api.entity).find(live);for(const id of s.reserves){const u=api.entity(id);if(!live(u)||!target)continue;u.opReleased=true;u.hold=false;u.order={kind:'attackmove',x:target.x,y:target.y};u.path=[];u.repath=0;}api.radio('pursuit');}
  const convoy=s.convoy.map(api.entity).filter(live);if(!convoy.length){s.failure='convoy';return 'defeat';}
  if(convoy.some(u=>Math.hypot(u.x-exitFor(s).x,u.y-exitFor(s).y)<2.2))return 'victory';
 }
 return null;
}
function objective(state,api){const r=records(state,api);if(!r)return '';const {s}=r,last=s.v===2?7:5;let detail='';
 if(s.phase===0)detail=T('status.foothold',{cargo:Math.min(1200,Math.floor(state.mission.delivered)),armor:Math.min(3,s.trained)});
 if(s.phase===1)detail=T('status.checkpoint',{progress:Math.floor((r.checkpoint?.progress||0)*100)});
 if(s.phase===2)detail=T('status.forward',{cargo:Math.min(2400,Math.floor(s.forwardCargo)),refinery:r.forward?'✓':'—',power:r.forwardPower?'✓':'—',factory:r.forwardFactory?'✓':'—',armor:s.forwardArmor>=1?'✓':'—'});
 if(s.phase===3)detail=T('status.suppress',{count:s.defenses.filter(id=>neutral(api.entity(id))).length});
 if(s.phase===4)detail=T('status.command',{radar:neutral(r.radar)?'✓':'—',factory:neutral(r.factory)?'✓':'—',hq:neutral(r.command)?'✓':'—'});
 if(s.phase===last)detail=T('status.convoy',{alive:s.convoy.map(api.entity).filter(live).length});
 if(s.v===2&&s.phase===5)detail=T('extended.archive');if(s.v===2&&s.phase===6)detail=T('extended.battery',{n:s.battery.filter(id=>neutral(api.entity(id))).length});
 return T(s.v===2?'extended.label':'phase.label',{n:s.phase+1})+' · '+T(s.v===2&&s.phase>=5?'extended.title.'+s.phase:'title.'+s.phase)+'\n'+detail;
}
function focus(state,api){const r=records(state,api);if(!r)return null;return [state.buildings.find(b=>b.team===0&&b.type==='factory')||state.mission.start,r.checkpoint,{x:27,y:29},r.plant,r.command,...(r.s.v===2?[api.entity(r.s.archiveTarget),r.s.battery.map(api.entity).find(e=>!neutral(e))]:[]),r.s.convoy.map(api.entity).find(live)||exitFor(r.s)][r.s.phase];}
window.ScorchSteel={exit:EXIT,setup,hydrate,tick,objective,focus,detail:state=>T(state.mission.steel.v===2&&state.mission.steel.phase>=5?'extended.detail.'+state.mission.steel.phase:'detail.'+state.mission.steel.phase)};
})();

