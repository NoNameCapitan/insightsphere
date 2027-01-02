
/* Scorchline — original real-time strategy. No external runtime. */
(() => {
'use strict';
const T=(key,params)=>window.AshI18n.t(key,params);
const Field=window.AshFieldCommand,Spear=window.AshSpearhead,Dynamics=window.AshDynamics,Frontier=window.AshFrontier,Doctrine=window.AshDoctrine,Battlefield=window.AshBattlefield,Director=window.AshMissionDirector;
let guidanceEnabled=true,currentFieldHint=null;try{guidanceEnabled=localStorage.getItem('ashfall-guidance-v1')!=='off';}catch{}
const $=id=>document.getElementById(id), $$=s=>[...document.querySelectorAll(s)];
const canvas=$('world'),ctx=canvas.getContext('2d',{alpha:false}), mini=$('minimap'),mc=mini.getContext('2d');
const renderEngine=window.AshRenderer?.create();
const inputSettings={scheme:'modern',edgeScroll:false};try{const v=JSON.parse(localStorage.getItem('scorchline-controls-v2')||'{}');if(['classic','modern'].includes(v.scheme))inputSettings.scheme=v.scheme;inputSettings.edgeScroll=v.edgeScroll===true;}catch{}
const pickStats={candidates:0,masksBuilt:0};let lastHoverTime=-Infinity;
let renderAlpha=1,renderInterpolation=false,frameDt=.016,rendererResizePending=false,lastMiniTime=-1,lastMiniCamera={x:0,y:0,zoom:0};
const TW=60,TH=30,ORIGIN_Y=75;let N=60,ORIGIN_X=N*TW/2+80,MAP_W=N*TW+160,MAP_H=N*TH+170;
function setMapSize(size){N=size;ORIGIN_X=N*TW/2+80;MAP_W=N*TW+160;MAP_H=N*TH+170;lastMiniTime=-1;}
const TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),lerp=(a,b,t)=>a+(b-a)*t;
const B={
 hq:{name:T("game.000"),short:T("game.001"),cost:2600,time:35,hp:2200,size:3,power:35,sight:9,desc:T("game.002")},
 power:{name:T("game.003"),short:T("game.004"),cost:500,time:12,hp:850,size:2,power:130,sight:6,desc:T("game.005"),hot:'Q'},
 refinery:{name:T("game.006"),short:T("game.007"),cost:1100,time:20,hp:1300,size:3,power:-35,sight:7,desc:T("game.008"),hot:'W'},
 barracks:{name:T("game.009"),short:T("game.010"),cost:600,time:14,hp:900,size:2,power:-20,sight:7,desc:T("game.011"),hot:'E'},
 factory:{name:T("game.012"),short:T("game.013"),cost:1500,time:26,hp:1500,size:3,power:-55,sight:7,desc:T("game.014"),hot:'R'},
 radar:{name:T("game.015"),short:T("game.016"),cost:900,time:20,hp:850,size:2,power:-45,sight:12,desc:T("game.017"),hot:'T'},
 turret:{name:T("game.018"),short:T("game.019"),cost:650,time:14,hp:950,size:1,power:-20,sight:8,range:7,damage:38,reload:1.1,desc:T("game.020"),hot:'Y'}
};
const U={
 rifle:{name:T("game.021"),short:T("game.001"),cost:120,time:5,hp:110,speed:2.45,range:4.3,damage:11,reload:.65,sight:7,producer:'barracks',desc:T("game.022"),hot:'Q'},
 rocket:{name:T("game.023"),short:T("game.024"),cost:230,time:8,hp:100,speed:1.95,range:5.8,damage:44,reload:2.6,sight:7,producer:'barracks',desc:T("game.025"),hot:'W'},
 engineer:{name:T("game.026"),short:T("game.027"),cost:250,time:8,hp:90,speed:2.3,range:1.8,damage:0,reload:1,sight:6,producer:'barracks',desc:T("game.028"),hot:'E'},
 tank:{name:T("game.029"),short:T("game.030"),cost:650,time:14,hp:530,speed:2.0,range:5.7,damage:55,reload:1.65,splash:.85,sight:8,producer:'factory',desc:T("game.031"),hot:'R'},
 scout:{name:T("game.032"),short:T("game.033"),cost:350,time:9,hp:260,speed:3.4,range:4.5,damage:17,reload:.45,sight:11,producer:'factory',desc:T("game.034"),hot:'T'},
 artillery:{name:T("game.035"),short:T("game.036"),cost:900,time:20,hp:300,speed:1.65,range:10.2,damage:115,reload:4.1,splash:1.5,sight:8,producer:'factory',tech:'radar',desc:T("game.037"),hot:'Y'},
 harvester:{name:T("game.038"),short:T("game.039"),cost:700,time:16,hp:650,speed:1.65,range:0,damage:0,sight:7,producer:'factory',capacity:400,desc:T("game.040"),hot:'U'}
};
Object.assign(B,{lab:{name:T("game.041"),short:T("game.042"),cost:1400,time:28,hp:1150,size:2,power:-50,sight:8,requires:'radar',desc:T("game.043"),hot:'I'},airfield:{name:T("game.044"),short:T("game.045"),cost:1600,time:28,hp:1400,size:3,power:-45,sight:9,requires:'factory',desc:T("game.046"),hot:'O'},coil:{name:T("game.047"),short:T("game.048"),cost:1050,time:21,hp:1100,size:1,power:-45,sight:9,range:7.5,damage:75,reload:1.7,requires:'lab',desc:T("game.049"),hot:'L'}});
Object.assign(U,{mech:{name:T("game.050"),short:T("game.051"),cost:1350,time:26,hp:1100,speed:1.6,range:6.3,damage:112,reload:2.3,sight:8,producer:'factory',tech:'lab',desc:T("game.052"),hot:'I'},hover:{name:T("game.053"),short:T("game.054"),cost:850,time:18,hp:380,speed:3.25,range:7.2,damage:48,reload:1.2,sight:9,producer:'factory',tech:'lab',plasma:true,desc:T("game.055"),hot:'O'},gunship:{name:T("game.056"),short:T("game.057"),cost:1050,time:22,hp:430,speed:4.6,range:6,damage:38,reload:.9,sight:10,producer:'airfield',flying:true,antiAir:true,desc:T("game.058"),hot:'P'}});
U.rocket.antiAir=true;U.scout.antiAir=true;
B.wall={name:T("game.059"),short:T("game.060"),cost:100,time:3,hp:650,size:1,power:0,sight:3,desc:T("game.061")};
U.mcv={name:T("game.062"),short:T("game.063"),cost:2500,time:40,hp:1400,speed:1.3,range:0,damage:0,sight:9,producer:'factory',tech:'lab',get desc(){return T("game.064")},hot:'K'};
// The nine units of one army only. Infantry needs the first study of the laboratory, machines the second.
{
 const own=(t,army,research,producer,hot,v)=>U[t]={name:T('v22.'+t),short:T('v22.'+t+'.short'),desc:T('v22.'+t+'.desc'),army,research,producer,hot,...v};
 own('warden','dawn','cadre','barracks','R',{cost:190,time:7,hp:135,speed:2.3,range:4.5,damage:12,reload:.65,sight:7.5});
 own('torch','legion','cadre','barracks','R',{cost:180,time:7,hp:140,speed:2.6,range:4.1,damage:12.5,reload:.62,sight:7});
 own('marker','spectre','cadre','barracks','R',{cost:200,time:7.5,hp:112,speed:2.45,range:4.8,damage:14,reload:.75,sight:8.5});
 own('bastion','dawn','arsenal','factory','Q',{cost:1250,time:24,hp:1000,speed:1.35,range:5.6,damage:84,reload:2.3,splash:.9,sight:8,tech:'lab'});
 own('sapphire','dawn','arsenal','factory','W',{cost:650,time:14,hp:430,speed:2.5,range:0,damage:0,reload:1,sight:8,tech:'lab'});
 own('cinder','legion','arsenal','factory','Q',{cost:620,time:13,hp:300,speed:3.3,range:5.2,damage:42,reload:3.4,splash:.95,sight:9,tech:'lab'});
 own('squall','legion','arsenal','factory','W',{cost:900,time:20,hp:330,speed:1.75,range:8.8,damage:165,reload:5.2,splash:1,sight:8,tech:'lab'});
 own('longshot','spectre','arsenal','factory','Q',{cost:1050,time:22,hp:370,speed:1.7,range:9.4,damage:100,reload:4.8,splash:.5,sight:9,tech:'lab'});
 own('surge','spectre','arsenal','factory','W',{cost:850,time:18,hp:430,speed:2.4,range:5.2,damage:36,reload:1.1,sight:9,tech:'lab'});
}
B.refinery.requires='power';B.barracks.requires='power';B.factory.requires='refinery';B.radar.requires='refinery';B.turret.requires='barracks';
B.hq.name=T("game.065");B.hq.desc=T("game.066");U.engineer.desc=T("game.067");
const R={armor:{name:T("game.068"),short:T("game.069"),cost:1200,time:32,symbol:'⬡',desc:T("game.070")},weapons:{name:T("game.071"),short:T("game.072"),cost:1400,time:36,symbol:'⌖',desc:T("game.073")},logistics:{name:T("game.074"),short:T("game.075"),cost:1000,time:28,symbol:'⟲',desc:T("game.076")},capacitors:{name:T("game.077"),short:T("game.048"),cost:1500,time:40,symbol:'ϟ',desc:T("game.078")}};
for(const [k,cost,time,symbol]of [['cadre',500,26,'⌂'],['arsenal',900,40,'⛭']])R[k]={get name(){return T('v22.'+k+'.'+faction)},get short(){return T('v22.'+k+'.'+faction)},get desc(){return T('v22.'+k+'.'+faction+'.desc')},cost,time,symbol};
// Studies apply to whatever army the player leads, so the save keeps one word for all three.
const offered=(t,isUnit=true)=>!isUnit||!U[t].army||U[t].army===faction,studied=cfg=>!cfg.research||!!state.tech?.[cfg.research];
const planted=u=>u.braced||Drill.rooted(u);
let state=null, selected=new Set(), uid=1, view={w:1000,h:720,dpr:1}, camera={x:0,y:0,zoom:.92}, currentTab='buildings', pointer={x:-999,y:-999,world:{x:10,y:30},inside:false},keys=new Set(),drag=null,placement=null,attackMode=false,mobileMode=null,faction='dawn',soundOn=false,lastFrame=0,uiTimer=0,visionTimer=0,alertTimer=0,controlGroups={},animationTime=0,prevSelection='',needQueue=true,helpWasPaused=false,pauseWasPaused=false,iconCache=new Map(),terrain=null,fogCanvas=null,noise=null,frameCount=0;
let commandMode=null,waypointHeld=false,waypointDraft=new Map(),lastGroup={key:'',time:-1000},lastTypeTime=-1000,lastClick={id:null,time:-1000};
const hitCache=new Map();
function displayPosition(e){return renderEngine&&renderInterpolation&&!state.paused?renderEngine.position(e,renderAlpha):{x:e.x,y:e.y,angle:e.angle,aimAngle:e.aimAngle??e.angle};}
const flat=(x,y)=>({x:(x-y)*TW/2,y:(x+y)*TH/2});
const iso=(x,y)=>({x:(x-y)*TW/2,y:(x+y)*TH/2-Ridge.height(x,y)});
function relative(x,y,tx,ty){const a=iso(x,y),b=iso(tx,ty);return {x:b.x-a.x,y:b.y-a.y}}
function toScreen(x,y){const p=iso(x,y),sh=window.AshFeel?.offset()||{x:0,y:0};return{x:(p.x-camera.x)*camera.zoom+view.w/2+sh.x,y:(p.y-camera.y)*camera.zoom+view.h/2+sh.y};}
function toWorld(x,y){const sh=window.AshFeel?.offset()||{x:0,y:0},px=(x-view.w/2-sh.x)/camera.zoom+camera.x,py=(y-view.h/2-sh.y)/camera.zoom+camera.y;return Ridge.inv(px,py);}
function hash(x,y,s=0){let v=Math.imul(x+239,374761393)^Math.imul(y+37,668265263)^Math.imul(s+19,1274126177);v=Math.imul(v^(v>>>13),1274126177);return((v^(v>>>16))>>>0)/4294967296;}
function rng(){state.seed=(Math.imul(state.seed,1664525)+1013904223)>>>0;return state.seed/4294967296;}
const at=(x,y)=>y*N+x,inMap=(x,y)=>x>=0&&y>=0&&x<N&&y<N;
let unitLookup=null;
function entity(id){if(id==null)return;
 if(unitLookup){const hit=unitLookup.get(id);if(hit)return hit;}
 return state?.units.find(u=>u.id===id)||state?.buildings.find(b=>b.id===id)||state?.nodes?.find(n=>n.id===id);}
function data(e){if(e.convoy)return {...U.harvester,name:T('vertical.convoy')};return e.kind==='node'?{name:e.name,power:0,desc:T("game.079")}:e.kind==='building'?B[e.type]:U[e.type];}
function ownBuildings(type){return state.buildings.filter(b=>b.team===0&&b.hp>0&&(!type||b.type===type));}
function has(type){return ownBuildings(type).length>0;}
const OWN_POWER={supply:1,demand:1,ok:true,dark:false,left:0,share:1,ratio:1};
function powerInfo(team=0){let supply=0,demand=0;for(const b of state.buildings){if(b.team!==team||b.hp<=0||b.offGrid)continue;const p=B[b.type].power;p>0?supply+=p:demand-=p;}return Front.power(state,team,supply,demand);}
function poly(c,points,fill,stroke){c.beginPath();points.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=.7;c.stroke();}}
function diamond(c,x,y,w,h,fill,stroke){poly(c,[[x,y-h/2],[x+w/2,y],[x,y+h/2],[x-w/2,y]],fill,stroke);}
function line(c,x,y,xx,yy,color,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=color;c.lineWidth=w;c.stroke();}
function block(c,x,y,w,d,z,h,top,left,right,edge){const iso=flat;const p=iso(x,y),a=iso(x-w/2,y-d/2),b=iso(x+w/2,y-d/2),f=iso(x+w/2,y+d/2),e=iso(x-w/2,y+d/2);poly(c,[[e.x,e.y-z],[f.x,f.y-z],[f.x,f.y-z-h],[e.x,e.y-z-h]],left,edge);poly(c,[[f.x,f.y-z],[b.x,b.y-z],[b.x,b.y-z-h],[f.x,f.y-z-h]],right,edge);poly(c,[[a.x,a.y-z-h],[b.x,b.y-z-h],[f.x,f.y-z-h],[e.x,e.y-z-h]],top,edge);return p;}
function ellipse(c,x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=color;c.fill();}
let screenShake=true;try{screenShake=localStorage.getItem('ashfront-shake-v1')!=='off';}catch{}
const audioBus=window.AshBattleAudio.create();Herald.connect(audioBus);let soundPreferences={enabled:true,volume:.45,crew:true,hq:true},soundFocused=true,audioSceneTimer=0,volley={at:-10,count:0,x:0,y:0};
try{const saved=JSON.parse(localStorage.getItem('scorchline-audio-v2')||'null');if(saved){soundPreferences.enabled=saved.enabled!==false;soundPreferences.crew=saved.crew!==false;soundPreferences.hq=saved.hq!==false;soundPreferences.volume=clamp(Number(saved.volume)||0,0,1);}}catch{}
audioBus.setVolume(soundPreferences.volume);
function artTeam(team){return Doctrine.artTeam(team,faction);}
function factionName(){return T(faction==='legion'?'feel.faction.legion':faction==='spectre'?'game.089':'game.088');}
function chooseFaction(value){faction=['dawn','legion','spectre'].includes(value)?value:'dawn';iconCache.clear();$$('.faction-choice').forEach(b=>b.classList.toggle('selected',b.dataset.faction===faction));if(state&&!state.started){const now=faction;AshModels.load(now).then(()=>{if(faction!==now||state.started)return;iconCache.clear();renderCards();});}}
// Bring the machines of both armies on the field into memory and let the others go.
const sharpArt=()=>SpriteBank.configure(renderEngine?.resolvedQuality!=='low'&&(view.dpr>1.35||view.dpr*camera.zoom>1.34));
function fieldArmies(){const now=faction;return Promise.all([AshModels.load(now),AshBuildings.load(now)]).then(()=>{if(faction!==now)return;AshModels.trim();iconCache.clear();wreckCache.clear();hitCache.clear();renderCards();});}
const armyIndex=team=>team===1||team==='legion'?1:team==='spectre'?2:team==='dawn'?0:faction==='spectre'?2:0;
function buildingArt(c,type,team=0,t=0,ghost=false){baseBuildingArt(c,type,artTeam(team),t,ghost)}
function baseBuildingArt(c,type,team=0,t=0,ghost=false){
 if(AshBuildings.draw(c,type,armyIndex(team)))return;type=AshBuildings.clean(type).replace(/^wall.*/,'wall');
 if(window.AshArt){window.AshArt.building(c,type,team,faction,t);return;}
 const col=team===0?(faction==='spectre'?['#9bbdba','#516a65','#263d38']:['#a5b78b','#667654','#334732']):['#bb7c68','#794a3e','#492c27'];
 const glow=team===0?'#9fdec0':'#ed9270',size=B[type].size;
 c.save();ellipse(c,8,9,size*TW*.48,size*TH*.44,'#070e0980');
 block(c,0,0,size+.15,size+.15,0,5,'#555846','#343a2c','#252e24','#72775c');
 // Ribbed armoured foundation and warning strips.
 for(let i=-size/2+.2;i<size/2;i+=.38){const p=iso(size/2,i);line(c,p.x,p.y-1,p.x+1,p.y-5,i%1>.5?'#9b9c60':'#797a4a',2);}
 if(type==='hq'){
 block(c,-.1,.1,2.45,2.3,5,21,col[1],col[2],'#253729','#91a17c');
 block(c,-.45,-.35,1.65,1.4,26,19,col[0],col[1],col[2],'#b6c49b');
 block(c,-.35,-.5,1.05,.85,45,7,'#b7c1a1',col[1],col[2]);
 for(let j=0;j<4;j++){const p=iso(.73,-.72+j*.32);line(c,p.x,p.y-34,p.x+8,p.y-30,glow,2.5);}
 for(let j=0;j<5;j++){const p=iso(-.96+j*.3,.96);line(c,p.x,p.y-14,p.x+5,p.y-17,'#101d16',2);}
 const a=iso(-1.0,-.9);line(c,a.x,a.y-24,a.x,a.y-75,'#9da68a',2);line(c,a.x-7,a.y-65,a.x+7,a.y-65,'#87927a',1);ellipse(c,a.x,a.y-76,2,1.7,glow);
 block(c,.7,.55,.65,.7,5,9,col[0],col[1],col[2]);
 const p=iso(-.2,-.25);poly(c,[[p.x,p.y-57],[p.x+8,p.y-45],[p.x-8,p.y-45]],team===0?'#d9e4ac':'#ecaf89');
 }else if(type==='power'){
 block(c,0,0,1.5,1.5,5,15,col[1],col[2],col[2],'#7c8c6a');
 const p=iso(-.3,-.1);block(c,-.3,-.1,.92,.92,20,26,'#9fa88e','#6d8060','#3c5740','#bdcbaa');
 c.fillStyle=glow;c.shadowColor=glow;c.shadowBlur=8;c.fillRect(p.x-5,p.y-42,10,21);c.shadowBlur=0;
 for(let j=0;j<3;j++){ellipse(c,p.x,p.y-22-j*8,17-j*.5,7,'#536548');line(c,p.x-14,p.y-24-j*8,p.x+14,p.y-24-j*8,'#a2b48a',1.2);}
 block(c,.55,.5,.55,.55,5,16,col[0],col[1],col[2]);
 }else if(type==='refinery'){
 block(c,-.35,-.4,2.0,1.55,5,27,col[1],col[2],'#253728','#849779');
 block(c,-.55,-.65,1.5,1.05,32,6,col[0],col[1],col[2]);
 for(let j=0;j<3;j++){const p=iso(-.5+j*.48,-.55);ellipse(c,p.x,p.y-38,8,4,'#424e39');ellipse(c,p.x,p.y-39,5,2,glow);}
 block(c,.0,.9,2.1,.8,5,8,'#798365','#46593e','#293b2b');
 const p=iso(.4,.95);poly(c,[[p.x-23,p.y-8],[p.x,p.y+3],[p.x+23,p.y-8],[p.x,p.y-19]],'#263b2a','#6e8c58');
 for(let j=0;j<5;j++)line(c,p.x-15+j*7,p.y-11,p.x-15+j*7,p.y-4,'#abd2a1',1);
 const s=iso(-1,-.3);block(c,-1,-.3,.42,.42,5,43,'#b2b79c',col[1],col[2]);line(c,s.x,s.y-48,s.x,s.y-56,'#7b8a71',2);
 }else if(type==='barracks'){
 block(c,0,0,1.75,1.6,5,18,col[1],col[2],'#2b3d2b','#899574');
 block(c,-.1,-.15,1.6,1.4,23,5,col[0],col[1],col[2]);
 for(let j=0;j<5;j++){const p=iso(-.7+j*.3,-.1);line(c,p.x-9,p.y-29,p.x+9,p.y-20,'#596c4a',2);}
 const p=iso(.84,.2);poly(c,[[p.x-9,p.y-10],[p.x+6,p.y-17],[p.x+6,p.y-3],[p.x-9,p.y+4]],'#15281c','#81a26b');line(c,p.x-9,p.y-10,p.x+6,p.y-17,glow,2);
 block(c,-.45,.65,.4,.35,5,15,col[0],col[1],col[2]);
 }else if(type==='factory'){
 block(c,0,0,2.7,2.5,5,23,col[1],col[2],'#293928','#9aa783');
 block(c,-.4,-.2,1.85,1.7,28,13,col[0],col[1],col[2]);
 for(let j=0;j<6;j++){const p=iso(-1+j*.32,-.15);line(c,p.x-13,p.y-41,p.x+14,p.y-27,'#6a7858',2);}
 const p=iso(1.36,.28);poly(c,[[p.x-20,p.y-19],[p.x+11,p.y-35],[p.x+11,p.y-7],[p.x-20,p.y+8]],'#111e16','#98ae7a');
 for(let j=0;j<5;j++)line(c,p.x-18,p.y-17+j*4,p.x+9,p.y-31+j*4,'#414f38',1.1);
 line(c,p.x-20,p.y-19,p.x+11,p.y-35,glow,2);
 block(c,-.85,.9,.55,.55,5,33,col[0],col[1],col[2]);
 const a=iso(-1.1,-.95);line(c,a.x,a.y-22,a.x,a.y-58,'#a9b092',3);line(c,a.x,a.y-58,a.x+42,a.y-37,'#a9b092',3);line(c,a.x+42,a.y-37,a.x+42,a.y-24,'#788773',1);
 }else if(type==='radar'){
 block(c,0,0,1.6,1.6,5,17,col[1],col[2],col[2],'#9aa783');
 block(c,0,0,.5,.5,22,21,col[0],col[1],col[2]);
 const a=t*.5; c.save();c.translate(0,-48);c.scale(1,.6);c.rotate(-.6+Math.sin(a)*.4);c.beginPath();c.ellipse(0,0,24,15,0,0,Math.PI);c.fillStyle=col[0];c.fill();c.strokeStyle='#c1cdb0';c.lineWidth=2;c.stroke();line(c,0,0,-4,-19,'#b4c3a1',2);ellipse(c,-4,-20,2,2,glow);c.restore();
 const p=iso(.6,-.5);line(c,p.x,p.y-20,p.x,p.y-58,'#9bac8d',1.5);ellipse(c,p.x,p.y-59,2,2,glow);
 }else if(type==='turret'){
 block(c,0,0,.95,.95,5,9,col[1],col[2],col[2]);
 block(c,0,0,.5,.5,14,8,col[0],col[1],col[2]);
 ellipse(c,0,-23,13,7,col[0]);poly(c,[[-11,-26],[2,-32],[13,-26],[0,-20]],col[0],'#b0bc95');
 line(c,0,-27,26,-40,'#2a392b',7);line(c,0,-29,26,-42,'#a6b499',3);ellipse(c,27,-42,3,2,'#1a261b');
 }
 c.restore();
}
function unitArt(c,type,team,angle=0,t=0,aimAngle=null,recoil=0,moving=false){const visualTeam=artTeam(team);baseUnitArt(c,type,visualTeam,angle,t,aimAngle,recoil,moving);}
// Stride phase of legged units: full cycles walked, so feet stay planted on the ground.
const gait=e=>(e.stride||0)*(e.type==='mech'?1.38:.40)+.001;
function baseUnitArt(c,type,team,angle=0,t=0,aimAngle=null,recoil=0,moving=false){
 if(window.AshInfantry?.draw(c,type,team,faction,angle,t,recoil))return;
 if(type==='mcv'&&!window.AshModels?.supports?.('mcv')){baseUnitArt(c,'harvester',team,angle,t);c.save();line(c,-12,-18,-12,-43,'#d2b56b',3);line(c,-12,-43,15,-33,'#b8a06d',3);line(c,15,-33,15,-23,'#555952',1);c.restore();return;}
 if(window.AshModels?.draw(c,type,team,faction,angle,t,aimAngle,recoil,moving))return;
 if(window.AshArt){window.AshArt.unit(c,type,team,faction,angle,t);return;}
 const colors=team===0?(faction==='spectre'?['#b7d6ca','#57756c','#253f36']:['#c3cc9c','#7f8c65','#3a4d34']):['#d89b7f','#935d48','#4f332d'];
 const glow=team===0?'#b8efc8':'#f19d6c';
 if(['rifle','rocket','engineer'].includes(type)){
  ellipse(c,1,1,6,3,'#09100999');const walk=Math.sin(t*9)*2;
  line(c,-2,-5,-3+walk,0,'#273527',2.2);line(c,2,-5,3-walk,0,'#273527',2.2);
  c.fillStyle=colors[1];c.fillRect(-4,-13,8,8);c.fillStyle=colors[0];c.fillRect(-3,-17,6,5);c.fillStyle='#25362b';c.fillRect(-3,-15,6,2);
  const sx=Math.cos(angle),sy=Math.sin(angle);line(c,sx*2,-9+sy*2,sx*10,-9+sy*5,type==='engineer'?'#c5d9a3':'#26342b',type==='rocket'?4:2);
  if(type==='rocket'){line(c,-4,-12,5,-16,colors[0],3);}if(type==='engineer'){line(c,-3,-14,3,-14,'#d7c58b',2);}return;
 }
 const big=type==='harvester',ar=type==='artillery',sc=type==='scout',w=big?32:sc?23:29,h=big?23:sc?17:21;
 ellipse(c,3,4,w*.65,h*.32,'#07100899');
 c.save();c.scale(1,.58);c.rotate(angle);c.fillStyle='#1b251b';c.fillRect(-w/2-2,-h/2-3,w+4,6);c.fillRect(-w/2-2,h/2-3,w+4,6);
 for(let j=-w/2;j<w/2;j+=4){line(c,j,-h/2-3,j,-h/2+2,'#5d6952',1);line(c,j,h/2-3,j,h/2+2,'#5d6952',1);}
 poly(c,[[-w/2,-h/2+3],[w/2-3,-h/2+3],[w/2,-h/2+6],[w/2,h/2-5],[w/2-4,h/2],[-w/2,h/2]],colors[1],'#a2af8655');
 c.fillStyle=colors[0];c.fillRect(-w/2+4,-h/2+4,w-10,3);c.fillStyle=colors[2];c.fillRect(-w/2+1,-h/2+9,7,h-14);
 if(big){c.fillStyle='#283e2c';c.fillRect(-8,-7,15,14);for(let j=0;j<3;j++){c.fillStyle=glow;c.fillRect(-6+j*5,-6,2,12);}c.fillStyle=colors[0];c.fillRect(8,-8,8,16);c.fillStyle='#223b2e';c.fillRect(10,-5,5,10);}
 else{ellipse(c,0,-2,sc?8:10,sc?7:9,colors[2]);poly(c,[[-7,-10],[6,-10],[10,-6],[7,4],[-7,5],[-10,-1]],colors[0]);line(c,3,-3,ar?33:sc?22:27,-3,colors[2],ar?7:sc?3:5);line(c,3,-5,ar?33:sc?22:27,-5,colors[0],ar?3:sc?1:2);c.fillStyle=colors[2];c.fillRect(-5,-8,6,5);c.fillStyle=glow;c.fillRect(-4,-7,4,1);}
 c.restore();
}
function makeSprite(type,team=0,isUnit=false){const key=[type,team,isUnit,faction].join(':');if(iconCache.has(key))return iconCache.get(key);const c=document.createElement('canvas'),k=isUnit?3:2;c.width=240*k;c.height=190*k;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.scale(k,k);g.translate(120,135);if(isUnit){AshModels.detail=2;unitArt(g,type,team,U[type].producer==='barracks'||type==='mech'?.95:-Math.PI/5,0);AshModels.detail=0;}else buildingArt(g,type,team,0);if(!isUnit&&!window.AshBuildings?.ready&&window.AshMaterials?.ready)window.AshMaterials.weather(c);iconCache.set(key,c);return c;}
// The part of a sprite that holds the machine itself, without its soft shadow.
function solidBox(c){
 if(c.box)return c.box;const w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data;let x0=w,y0=h,x1=0,y1=0;
 for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2)if(d[(y*w+x)*4+3]>215){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
 const k=w/240,box=x1>x0?{x:x0/k,y:y0/k,w:(x1-x0)/k,h:(y1-y0)/k}:{x:70,y:80,w:100,h:70};if(AshModels.ready)c.box=box;return box;
}
function drawIcon(c,type,isUnit=false){
 const g=c.getContext('2d'),w=c.width,h=c.height,k=+c.dataset.k||0;g.clearRect(0,0,w,h);
 const imported=isUnit&&window.AshModels?.supports?.(type);
 if(k){ // Portrait: a lit yard behind the subject, as on a requisition card.
  const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#a9a184');sky.addColorStop(.42,'#8a8468');sky.addColorStop(.55,'#6d6850');sky.addColorStop(1,'#46442f');g.fillStyle=sky;g.fillRect(0,0,w,h);
  g.fillStyle='#ffffff10';for(let i=0;i<60;i++)g.fillRect(i*71%w,h*.5+i*37%(h*.5),3,1.5);
 }
 if(!isUnit||imported!==undefined){ // The subject fills the frame, whatever its real size.
  const sprite=makeSprite(type,0,isUnit),b=solidBox(sprite),fit=Math.min(w*(k?.92:.90)/b.w,h*(k?(isUnit?.70:.80):.84)/b.h),x=w*(k&&b.h>b.w?.6:.5)-(b.x+b.w/2)*fit,y=h*(k?.45:.52)-(b.y+b.h/2)*fit;
  g.save();g.imageSmoothingQuality='high';g.filter='brightness(1.16) saturate(1.1)';g.drawImage(sprite,x,y,240*fit,190*fit);g.restore();return;
 }
}
let frozenView='';
function resize(){frozenView='';const rect=canvas.getBoundingClientRect();view.w=rect.width;view.h=rect.height;view.dpr=renderEngine?renderEngine.dpr(window.devicePixelRatio||1,view.w):Math.min(window.devicePixelRatio||1,2);if(document.body.classList.contains('in-lens'))view.dpr=Math.max(1,view.dpr);canvas.width=Math.round(view.w*view.dpr);canvas.height=Math.round(view.h*view.dpr);ctx.imageSmoothingEnabled=true;}
function addBuilding(type,team,x,y){const b={id:uid++,kind:'building',type,team,x,y,hp:B[type].hp,maxHp:B[type].hp,cooldown:0,angle:0};state.buildings.push(b);return b;}
function addUnit(type,team,x,y){const cfg=U[type],doctrine=Doctrine.stats(type,team,faction),armor=doctrine.hp*(team===0&&state.tech?.armor?1.2:1);const u={id:uid++,kind:'unit',type,team,army:doctrine.army,x,y,hp:Math.round(cfg.hp*armor),maxHp:Math.round(cfg.hp*armor),speed:cfg.speed*doctrine.speed,range:cfg.range*doctrine.range,angle:-.8,cooldown:0,order:null,path:[],repath:0,scan:hash(uid,204907,3)*.5,target:null,hold:false,cargo:0,harvestTimer:0,walk:0,stuck:0,xp:0,rank:0,stunned:0};state.units.push(u);if(type==='harvester')u.order={kind:'harvest',x,y};return u;}
function createMap(){const tiles=new Uint8Array(N*N),resource=new Float32Array(N*N),crystals=[];for(let y=0;y<N;y++)for(let x=0;x<N;x++){let v=0;const edge=Math.min(x,y,N-1-x,N-1-y);if(edge<2&&hash(x,y)>0.32)v=1;if(((x-8)**2+(y-10)**2<45||(x-36)**2+(y-36)**2<38||(x-22)**2+(y-8)**2<12)&&hash(x,y)>.32)v=1;tiles[at(x,y)]=v;}
 const patches=[[5,28,3.4],[14,38,3],[21,24,4],[28,29,3.5],[36,16,3.1],[40,5,2.8],[12,18,2.9],[31,8,2.9]];
 for(const [px,py,r]of patches){for(let y=Math.floor(py-r);y<=py+r;y++)for(let x=Math.floor(px-r);x<=px+r;x++){if(!inMap(x,y))continue;const d=Math.hypot(x-px,y-py);if(d<r+hash(x,y)*.6&&hash(x,y,1)>.18){tiles[at(x,y)]=0;resource[at(x,y)]=850+hash(x,y,2)*800;crystals.push({x,y,k:hash(x,y,3)});}}}
 // Clear deployment zones and corridor so both bases have reliable routes.
 for(const [x0,y0,r]of [[9,34,5],[36,9,5]])for(let y=y0-r;y<=y0+r;y++)for(let x=x0-r;x<=x0+r;x++){if(inMap(x,y)){tiles[at(x,y)]=0;resource[at(x,y)]=0;}}
 return {tiles,resource,crystals};}
function newGame(start=false,deferCivilization=false,size=Lands.SIZE){Doctrine.rival=start&&!deferCivilization?chosenRival():null;if(start)normalSpeed();ScorchPacks.lock();lastSaveWarning=-Infinity;window.AshFeel?.reset();Warpaint.reset();Tracks.reset();Signals.reset();Front.reset();Herald.reset(faction);audioBus.reset();setMapSize(start?size:80);renderEngine?.reset();renderAlpha=1;renderInterpolation=false;lastMiniTime=-1;hideRadio();commandMode=null;waypointHeld=false;waypointDraft.clear();keys.clear();drag=null;lastClick={id:null,time:-1000};lastGroup={key:'',time:-1000};lastTypeTime=-1000;hitCache.clear();$('missionHud').hidden=true;$('nextMissionButton').hidden=true;$('playAgainButton').textContent=T("game.080");camera.zoom=view.w<400?.56:view.w<750?.8:.92;uid=1;selected.clear();controlGroups={};placement=null;attackMode=false;mobileMode=null;currentTab='buildings';prevSelection='';needQueue=true;const map=createMap();state={rival:Doctrine.rival||undefined,runKey:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),seed:204907,mapSize:N,layout:start&&N===Lands.SIZE?Lands.FIELDS[$('theatreSelect').value]||'works':undefined,theatre:window.ScorchTheatre.ids.includes($('theatreSelect').value)?$('theatreSelect').value:'foundry',time:0,credits:4200,buildings:[],units:[],tiles:map.tiles,resource:map.resource,crystals:map.crystals,explored:new Uint8Array(N*N),visible:new Uint8Array(N*N),queue:[],unitQueue:[],effects:[],projectiles:[],logs:[],started:start,paused:!start,over:false,difficulty:$('difficulty').value,nextWave:80,wave:0,strikeCooldown:0,kills:0,lost:0,earned:0,built:0,weather:150,weatherActive:0,enemyReserve:3000,tech:{},researchQueue:[],nodes:[],scans:[],decals:[],supportCooldown:0,scanCooldown:0,controlHold:0,mode:$('modeSelect')?.value||'assault',enemyRebuildTimer:55};
 if(state.difficulty==='easy')state.nextWave=125;if(state.difficulty==='hard'){state.nextWave=55;state.credits=3700;}
 addBuilding('hq',0,8,35);addBuilding('power',0,5,34);addBuilding('refinery',0,8,30);addBuilding('barracks',0,12,35);
 addUnit('harvester',0,6,28);addUnit('tank',0,12.5,31.8);addUnit('rifle',0,14,33);addUnit('rifle',0,14.5,34);addUnit('rifle',0,13.5,32);addUnit('rocket',0,13,33.3);addUnit('engineer',0,14,36.8);addUnit('scout',0,16,33);
 addBuilding('hq',1,37,8);addBuilding('power',1,40,7);addBuilding('power',1,38,4);addBuilding('refinery',1,35,12);addBuilding('factory',1,32,8);addBuilding('barracks',1,35,5);addBuilding('radar',1,40,11);addBuilding('turret',1,31,12);addBuilding('turret',1,35,16);addBuilding('lab',1,41,15);addBuilding('airfield',1,42,19);addBuilding('power',1,43,7);addBuilding('coil',1,29,14);
 state.nodes=[{id:uid++,kind:'node',type:'relay',name:T("game.081"),x:18,y:28,team:2,owner:-1,hp:1,maxHp:1,progress:0,captureTeam:-1},{id:uid++,kind:'node',type:'relay',name:T("game.082"),x:24,y:22,team:2,owner:-1,hp:1,maxHp:1,progress:0,captureTeam:-1},{id:uid++,kind:'node',type:'relay',name:T("game.083"),x:28,y:16,team:2,owner:-1,hp:1,maxHp:1,progress:0,captureTeam:-1}];
 addUnit('tank',1,31,14.5);addUnit('tank',1,33,15);addUnit('rifle',1,30.5,11);addUnit('rocket',1,33,13.7);addUnit('harvester',1,37,16);
 state.classic=$('startStyle')?.value==='mcv';
 if(state.classic){state.buildings=state.buildings.filter(b=>b.team!==0);state.units=state.units.filter(u=>u.team!==0);const m=addUnit('mcv',0,8,35);addUnit('tank',0,11,33);addUnit('scout',0,12,35);for(let i=0;i<3;i++)addUnit('rifle',0,10+i,37);state.credits=8000;state.nextWave+=100;selected.add(m.id);}
 if(deferCivilization){$('resultModal').hidden=true;$('pauseModal').hidden=true;$('helpModal').hidden=true;$('factionLabel').textContent=factionName();$('difficultyLabel').textContent={easy:T("game.090"),normal:T("game.091"),hard:T("game.092")}[state.difficulty];$$('.tabs button').forEach(b=>{const yes=b.dataset.tab===currentTab;b.classList.toggle('active',yes);b.setAttribute('aria-selected',String(yes))});return;}
 expandTheatre();window.ScorchTheatre.relocate(state,steelApi);if(skirmishPick&&!deferCivilization){Skirmish.apply(state,skirmishPick,{build:(t,x,y)=>missionBuilding(t,0,x,y)});skirmishPick=null}Ops.arm(state,{...echoApi,unit:(t,team,x,y)=>addUnit(t,team,x,y)});if(!deferCivilization)window.ScorchRemnants?.setup(state,B);state.blocked=new Uint8Array(N*N);rebuildBlocked();settleSpawns();renderTerrain();focusBase();updateVision();renderCards();updateUI(true);log(state.classic?T("game.084"):T("game.085"),'success');log(state.classic?T("game.086"):T("game.087"));$('factionLabel').textContent=factionName();$('difficultyLabel').textContent={easy:T("game.090"),normal:T("game.091"),hard:T("game.092")}[state.difficulty];$('resultModal').hidden=true;$('pauseModal').hidden=true;$('helpModal').hidden=true;setStatus(T("game.093"),T("game.094"));$$('.tabs button').forEach(b=>{const active=b.dataset.tab==='buildings';b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active));});}
function settleSpawns(){for(const u of state.units){if(U[u.type].flying||openTile(Math.round(u.x),Math.round(u.y)))continue;const p=nearestFree(u.x,u.y);if(p){u.x=p.x;u.y=p.y}}}
function rebuildBlocked(){Flow.reset();wallIndex.clear();cachedRegions=null;narrow=null;state.blocked.set(state.tiles);for(const b of state.buildings){if(b.hp<=0)continue;if(b.type==='wall')wallIndex.set(at(Math.round(b.x),Math.round(b.y)),b);const s=B[b.type].size;for(let y=Math.ceil(b.y-s/2);y<=Math.floor(b.y+s/2);y++)for(let x=Math.ceil(b.x-s/2);x<=Math.floor(b.x+s/2);x++)if(inMap(x,y))state.blocked[at(x,y)]=1;}}
function openTile(x,y){return inMap(x,y)&&!state.blocked[at(x,y)];}
// Passages up to three tiles wide. Derived once per map change, never saved.
let narrow=null;
function tight(x,y){
 if(!narrow||narrow.length!==N*N){
  narrow=new Uint8Array(N*N);
  const run=(x,y,dx,dy)=>{let n=1;for(const k of [1,-1])for(let j=1;j<4&&openTile(x+dx*j*k,y+dy*j*k);j++)n++;return n};
  for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++)if(openTile(x,y)&&(run(x,y,1,0)<4||run(x,y,0,1)<4))narrow[at(x,y)]=1;
 }
 const a=Math.round(x),b=Math.round(y);return inMap(a,b)&&narrow[at(a,b)]===1;
}
// Straight, hull-wide and roughly level: safe to cut the grid corners of a route.
function openLine(u,x,y,r){
 const dx=x-u.x,dy=y-u.y,d=Math.hypot(dx,dy);if(d<.01)return true;
 const px=-dy/d*r,py=dx/d*r,n=Math.ceil(d/.32),top=Math.max(Ridge.height(u.x,u.y),Ridge.height(x,y))+5;
 for(let i=1;i<=n;i++){
  const a=u.x+dx*i/n,b=u.y+dy*i/n;
  if(!openTile(Math.round(a+px),Math.round(b+py))||!openTile(Math.round(a-px),Math.round(b-py)))return false;
  if(i%3===0&&Ridge.height(a,b)>top)return false;
 }
 return true;
}
function nearestFree(x,y,from){let xx=Math.round(x),yy=Math.round(y);if(openTile(xx,yy))return{x:xx,y:yy};let best=null,bestScore=1e9;for(let r=1;r<=7;r++){for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;const nx=xx+dx,ny=yy+dy;if(!openTile(nx,ny))continue;const score=Math.hypot(dx,dy)+(from?Math.hypot(nx-from.x,ny-from.y)*.15:0);if(score<bestScore){bestScore=score;best={x:nx,y:ny};}}if(best)return best;}return null;}
let navBuffers;function findPath(sx,sy,tx,ty,avoid=null){const start=nearestFree(sx,sy),end=nearestFree(tx,ty,{x:sx,y:sy});if(!start||!end)return[];const startI=at(start.x,start.y),endI=at(end.x,end.y);if(startI===endI)return[end];if(!navBuffers||navBuffers.score.length!==N*N)navBuffers={score:new Float32Array(N*N),came:new Int32Array(N*N),closed:new Uint8Array(N*N)};
 const {score,came,closed}=navBuffers,heap=[];score.fill(Infinity);came.fill(-1);closed.fill(0);function push(idx,f){heap.push({idx,f});let i=heap.length-1;while(i){let p=(i-1)>>1;if(heap[p].f<=heap[i].f)break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}}function pop(){const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;while(true){let a=i*2+1,b=a+1,j=i;if(a<heap.length&&heap[a].f<heap[j].f)j=a;if(b<heap.length&&heap[b].f<heap[j].f)j=b;if(j===i)break;[heap[j],heap[i]]=[heap[i],heap[j]];i=j;}}return top.idx;}
 score[startI]=0;push(startI,0);let count=0;while(heap.length&&count++<N*N*3){const cur=pop();if(closed[cur])continue;if(cur===endI){const path=[];let q=cur;while(q!==startI&&q>=0){path.push({x:q%N,y:Math.floor(q/N)});q=came[q];}return path.reverse();}closed[cur]=1;const x=cur%N,y=Math.floor(cur/N);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(!openTile(nx,ny)||avoid?.has(at(nx,ny))&&at(nx,ny)!==endI)continue;if(dx&&dy&&(!openTile(x+dx,y)||!openTile(x,y+dy)||avoid?.has(at(x+dx,y))||avoid?.has(at(x,y+dy))))continue;const ni=at(nx,ny),g=score[cur]+(dx&&dy?1.414:1)*Ridge.cost(cur,ni,state);if(g>=score[ni])continue;score[ni]=g;came[ni]=cur;push(ni,g+Math.hypot(nx-end.x,ny-end.y));}}return[];}
// One connectivity flood per command avoids an extra A* search for every formation slot.
let cachedRegions;function navigationRegions(){if(cachedRegions?.s===state)return cachedRegions.data;const regions=new Uint16Array(N*N),queue=new Int32Array(N*N);let region=0;
 for(let start=0;start<N*N;start++){if(state.blocked[start]||regions[start])continue;region++;let read=0,write=1;queue[0]=start;regions[start]=region;
  while(read<write){const i=queue[read++],x=i%N,y=Math.floor(i/N);for(const [nx,ny]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){if(!inMap(nx,ny))continue;const n=at(nx,ny);if(state.blocked[n]||regions[n])continue;regions[n]=region;queue[write++]=n;}}
 }cachedRegions={s:state,data:regions};return regions;}
// The open field: the largest connected region. A gate that opens into a pocket between buildings lets its vehicle out further on.
function openField(){const data=navigationRegions(),c=cachedRegions;if(c.main===undefined){const n=new Uint32Array(65536);for(const r of data)if(r)n[r]++;c.size=n;c.main=0;for(let i=1,m=0;i<n.length;i++)if(n[i]>m){m=n[i];c.main=i}}return c;}
const pocket=(x,y)=>{const c=openField(),r=c.data[at(Math.round(x),Math.round(y))];return r!==c.main&&c.size[r]<120};
function wayOut(x,y,from){const p=nearestFree(x,y,from);if(p&&!pocket(p.x,p.y))return p;const c=openField(),X=Math.round(x),Y=Math.round(y);let best=null,score=1e9;for(let j=-11;j<=11;j++)for(let i=-11;i<=11;i++){const u=X+i,v=Y+j;if(!inMap(u,v)||c.data[at(u,v)]!==c.main)continue;const d=Math.hypot(i,j)+(from?Math.hypot(u-from.x,v-from.y)*.15:0);if(d<score){score=d;best={x:u,y:v}}}return best||p}
// Reverse Dijkstra shared by a formation. Only the anchor is serialized.
// Each member leaves the field on a clear approach to its own reserved cell.
const Flow=(()=>{
 let owner,cache=new Map(),builds=0,hits=0;
 function reset(){owner=state;cache.clear()}
 function field(goal){
  if(owner!==state)reset();
  if(cache.has(goal))return cache.get(goal);
  const costs=new Float64Array(N*N).fill(Infinity),next=new Int32Array(N*N).fill(-1);
  const heap=[],put=(id,c)=>{
   let k=heap.length;
   while(k&&heap[(k-1)>>1].c>c){heap[k]=heap[(k-1)>>1];k=(k-1)>>1}
   heap[k]={id,c};
  };
  costs[goal]=0;put(goal,0);
  while(heap.length){
   const {id,c}=heap[0],end=heap.pop();
   if(heap.length){
    let k=0;
    while(2*k+1<heap.length){
     let q=2*k+1;if(q+1<heap.length&&heap[q+1].c<heap[q].c)q++;
     if(heap[q].c>=end.c)break;heap[k]=heap[q];k=q;
    }
    heap[k]=end;
   }
   if(c>costs[id])continue;
   const x=id%N,y=Math.floor(id/N);
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    if(!i&&!j||!openTile(x+i,y+j)||i&&j&&(!openTile(x+i,y)||!openTile(x,y+j)))continue;
    const v=at(x+i,y+j),d=c+(i&&j?Math.SQRT2:1)*Ridge.cost(v,id,state);
    if(d<costs[v]){costs[v]=d;next[v]=id;put(v,d)}
   }
  }
  if(cache.size>=6)cache.delete(cache.keys().next().value);
  cache.set(goal,next);builds++;return next;
 }
 function path(u,t){
  if(t!==u.order||!Number.isInteger(t.field)||t.field<0||t.field>=N*N||state.blocked[t.field])return null;
  let x=Math.round(u.x),y=Math.round(u.y);
  const next=field(t.field),out=[],gx=t.field%N,gy=Math.floor(t.field/N);
  const split=Math.hypot(t.x-gx,t.y-gy)+4;
  for(let k=0;k<N*N;k++){
   if(x===t.x&&y===t.y){hits++;return out.length?out:[{x,y}]}
   if(Math.hypot(x-gx,y-gy)<=split||Math.hypot(x-t.x,y-t.y)<6){
    const n=Math.max(Math.abs(t.x-x),Math.abs(t.y-y)),start=out.length;
    let a=x,b=y;
    for(let i=1;i<=n;i++){
     const nx=Math.round(x+(t.x-x)*i/n),ny=Math.round(y+(t.y-y)*i/n);
     if(!openTile(nx,ny)||a!==nx&&b!==ny&&(!openTile(a,ny)||!openTile(nx,b)))break;
     out.push({x:nx,y:ny});a=nx;b=ny;
    }
    if(a===t.x&&b===t.y){hits++;return out}
    out.length=start;
    if(at(x,y)===t.field){
     const tail=findPath(x,y,t.x,t.y);if(!tail.length)return null;
     hits++;return out.concat(tail)
    }
   }
   const p=next[at(x,y)];if(p==null||p<0)return null;
   x=p%N;y=Math.floor(p/N);out.push({x,y});
  }
  return null;
 }
 return {reset,path,stats:()=>({builds,hits})}
})();
function setPath(u,target){u.navRequest={x:target.x,y:target.y};u.path=Flow.path(u,target)||findPath(u.x,u.y,target.x,target.y);u.pathGoal=u.path.length?{...u.path[u.path.length-1],tx:target.x,ty:target.y}:null;u.repath=1.5+rng()*.5;if(!u.path.length&&u.team===0&&selected.has(u.id)&&target===u.order&&['move','attackmove','patrol'].includes(u.order?.kind)&&state.time-(state.pathWarningAt??-10)>4){state.pathWarningAt=state.time;alertMsg(T("game.095"));}}
// Local steering on a common snapshot at 6 Hz, physical contacts every fixed step.
const startXY=new WeakMap();
const Crowd=(()=>{
 const cells=[],used=[],contacts=[],blasts=[],nearby=[],ids=new Map();
 const RADIUS={};for(const t in U)RADIUS[t]=U[t].flying?.5:U[t].producer==='barracks'?.18:t==='mech'?.43:.35;
 const radius=u=>RADIUS[u.type];
 const strength=u=>u.shoveX**2+u.shoveY**2;
 function targets(u,r){
  if(!unitLookup)return state.units;
  nearby.length=0;
  const reach=r+1;
  for(let y=Math.max(0,(u.y-reach)>>1);y<=((u.y+reach)>>1);y++)
   for(let x=Math.max(0,(u.x-reach)>>1);x<=((u.x+reach)>>1);x++){
    const cell=cells[x+128*y];if(cell)for(const v of cell)nearby.push(v);
   }
  return nearby;
 }
 function impulses(dt){
  blasts.length=0;
  for(const u of state.units)if(u.shoveX||u.shoveY){
   u.shoveX ||= 0;u.shoveY ||= 0;
   if(u.hp<=0||planted(u)||strength(u)<.0004)u.shoveX=u.shoveY=0;
   else blasts.push(u);
  }
  if(blasts.length>96){
   blasts.sort((a,b)=>strength(b)-strength(a)||a.id-b.id);
   for(let i=96;i<blasts.length;i++)blasts[i].shoveX=blasts[i].shoveY=0;
   blasts.length=96;
  }
  for(const u of blasts)Ridge.drift(u,dt,openTile);
 }
 function build(){
  for(const i of used)cells[i].length=0;
  used.length=0;
  for(const u of state.units)if(u.hp>0&&!u.evacuated&&!(u.landing>state.time)){
   const key=(u.x>>1)+128*(u.y>>1),cell=cells[key]??=[];
   if(!cell.length)used.push(key);
   cell.push(u);
  }
 }
 function steer(u){
  const goal=u.path?.[0]||u.order;
  u.avoidX=u.avoidY=0;u.pace=1;u.trafficWait=false;
  if(!goal||!Number.isFinite(goal.x)||planted(u))return;
  const dx=goal.x-u.x,dy=goal.y-u.y,len=Math.hypot(dx,dy)||1,fx=dx/len,fy=dy/len;
  const key=(u.x>>1)+128*(u.y>>1),air=!!U[u.type].flying,ru=radius(u);
  const mu=Motion.mass(u),big=mu>=5&&!air,near=!air&&(tight(u.x,u.y)||tight(u.x+fx*1.3,u.y+fy*1.3)||tight(u.x+fx*2.5,u.y+fy*2.5));
  const left=u.pathGoal?Math.hypot(u.pathGoal.x-u.x,u.pathGoal.y-u.y):len;
  let side=0,pushX=0,pushY=0,crowd=0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const cell=cells[key+i+j*128];if(!cell)continue;
   for(const v of cell){
    if(u===v||air!==!!U[v.type].flying)continue;
    const x=v.x-u.x,y=v.y-u.y,q=x*x+y*y;
    if(q>3.24||q<1e-9)continue;
    const rv=radius(v),gap=ru+rv,R=rv<.2?1.28:1.8,d=Math.sqrt(q);
    if(d>=R||rv<.2&&u.team!==v.team&&(u.order?.crush||CRUSHERS.has(u.type)&&u.order))continue;
    const ahead=x*fx+y*fy,cross=y*fx-x*fy;
    const mv=Motion.mass(v),light=big&&mv<5&&u.team===v.team;
    // Light crews keep clear of armour; armour hardly notices them.
    const weight=Math.min(1.35,.28+.15*mv)*(light?.35:1)*(near&&big?.45:1),repel=weight*Math.min(1,(R-d)/(R-gap))**2/d;
    if(u.team===v.team)crowd++;
    pushX-=x*repel;pushY-=y*repel;
    // A column asks the light troops in its lane to step aside instead of queueing behind them.
    if(light&&!planted(v)&&ahead>-.1&&ahead<1.75&&Math.abs(cross)<gap+.2){
     const s=cross>=0?1:-1,free=k=>openTile(Math.round(v.x-fy*k*.75),Math.round(v.y+fx*k*.75));
     const k=free(s)?s:free(-s)?-s:0;
     v.asideX=k?-fy*k+fx*.25:fx;v.asideY=k?fx*k+fy*.25:fy;v.asideT=.4;
    }
    // Zipper merge: in a narrow place the heavier hull goes first, then whoever is closer to the exit.
    if(near&&v.moving&&u.team===v.team&&v.path?.length){
     const g=v.path[0],gl=Math.hypot(g.x-v.x,g.y-v.y)||1;
     if(((g.x-v.x)*fx+(g.y-v.y)*fy)/gl>.25){
      const rest=v.pathGoal?Math.hypot(v.pathGoal.x-v.x,v.pathGoal.y-v.y):left;
      const first=(mv>=5)-(mu>=5)||(Math.abs(left-rest)>.12?Math.sign(left-rest):v.id<u.id?1:-1);
      if(first>0&&ahead>-.35&&Math.abs(cross)>gap*.45&&Math.abs(cross)<gap+.3&&d<gap+.46){u.pace=Math.min(u.pace,.3);u.trafficWait=true;}
     }
    }
    if(ahead<=.02||Math.abs(cross)>gap+.09)continue;
    const p=v.path?.[0],follows=p&&v.moving&&((p.x-v.x)*fx+(p.y-v.y)*fy)>.6*Math.hypot(p.x-v.x,p.y-v.y);
    const clearance=ahead-Math.sqrt(Math.max(0,gap*gap-cross*cross));
    if(follows){
     const braking=Math.max(0,(u.driveSpeed||0)-(v.driveSpeed||0));
     const buffer=Math.min(.55,braking*braking/(2*Dynamics.profile(u.type)[1]));
     // Bumper to bumper is how a passage jams: in a narrow place the column keeps half a hull of air.
     u.pace=Math.min(u.pace,clamp((clearance+.05-buffer)*3,.08,1));
     u.trafficWait ||= clearance<.12;
    }else{
     // Keep right in a head-on encounter, preserve an existing lateral offset.
     const turn=Math.abs(cross)<.14?1:-Math.sign(cross);
     const yieldToMass=clamp((mv-mu)*.12,-.25,.38);
     side+=turn*(1+yieldToMass)*(light?.3:near&&big?.4:1)*(1-Math.abs(cross)/(gap+.1))*clamp((R-ahead)*1.5,0,1);
     u.pace=Math.min(u.pace,clamp(.52+clearance,light?.8:.45,1));
    }
   }
  }
  // The denser the crowd, the harder everyone minds the distance; sideways only, so nobody slows down for it.
  const lateral=clamp(side,-1,1),dense=1+Math.min(.45,Math.max(0,crowd-3)*.09)*(near?0:1),along=pushX*fx+pushY*fy;
  pushX+=(pushX-along*fx)*(dense-1);pushY+=(pushY-along*fy)*(dense-1);
  u.avoidX=clamp(pushX-fy*lateral,-1.4,1.4);u.avoidY=clamp(pushY+fx*lateral,-1.4,1.4);
 }
 function displace(u,x,y){
  const a=u.x+x,b=u.y+y;
  if(a<.5||a>N-1.5||b<.5||b>N-1.5)return false;
  if(!U[u.type].flying&&!clearStep(u,a,b))return false;
  u.x=a;u.y=b;return true;
 }
 function resolve(u,v){
  let x=u.x-v.x,y=u.y-v.y;
  const r=radius(u)+radius(v),q=x*x+y*y;if(q>=r*r)return;
  let d=Math.sqrt(q),crossed=false;
  // Opposite blasts may move centres across each other in one tick.
  if(d<r*.6){
   const p=startXY.get(u),t=startXY.get(v);
   if(p&&t){
    const dx=p.x-t.x,dy=p.y-t.y,projection=x*dx+y*dy,len=Math.hypot(dx,dy);
    if(len>.75*r&&projection<=0){x=dx/len;y=dy/len;d=projection/len;crossed=true;}
   }
  }
  Arms.bump(u,v);
  if(!crossed){
   if(d<1e-6){x=Math.cos(u.id*2.4);y=Math.sin(u.id*2.4);}
   else{x/=d;y/=d;}
  }
  // Armour under way leans on whatever is lighter: the light hull moves, the heavy one keeps its line.
  const mu=Motion.mass(u),mv=Motion.mass(v),lean=(p,q,m,n)=>m>=5&&n<m*.6&&p.moving?.3:1;
  const a=planted(u)?0:lean(u,v,mu,mv)/mu,b=planted(v)?0:lean(v,u,mv,mu)/mv;
  if(!a&&!b)return;
  const k=Math.min(crossed?r+.2:.19,(r-d)*.93)/(a+b);
  const okA=!a||displace(u,x*k*a,y*k*a),okB=!b||displace(v,-x*k*b,-y*k*b);
  if(!okA&&okB&&b)displace(v,-x*k*a,-y*k*a);
  if(!okB&&okA&&a)displace(u,x*k*b,y*k*b);
 }
 function solve(){
  build();contacts.length=0;
  for(const key of used)for(const u of cells[key]){
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    const cell=cells[key+i+j*128];if(!cell)continue;
    for(const v of cell){
     if(v.id<=u.id||!!U[u.type].flying!==!!U[v.type].flying)continue;
     const x=u.x-v.x,y=u.y-v.y,r=radius(u)+radius(v);
     if(x*x+y*y<r*r){contacts.push(u,v);resolve(u,v);}
    }
   }
  }
  for(let i=contacts.length-2;i>=0;i-=2)resolve(contacts[i],contacts[i+1]);
 }
 function prepare(dt){
  state.avoidTimer=(state.avoidTimer||0)-dt;
  const large=state.units.length>=128;
  if(large||state.avoidTimer<=1e-6)build();
  if(large){
   ids.clear();for(const u of state.units)ids.set(u.id,u);
   unitLookup=ids;
  }
  if(state.avoidTimer>1e-6)return;
  state.avoidTimer=1/6;
  for(const k of used)for(const u of cells[k])steer(u);
 }
 return {prepare,solve,impulses,radius,targets};
})();
function clearStep(u,x,y){
 const x0=Math.round(u.x),y0=Math.round(u.y),x1=Math.round(x),y1=Math.round(y);
 return openTile(x1,y1)&&(x0===x1||y0===y1||openTile(x1,y0)&&openTile(x0,y1));
}
function drive(u,dx,dy,d,remaining,dt,limit=Infinity){
 const fx=dx/d,fy=dy/d,blend=clamp((remaining-.28)*1.5,0,1);
 const ax=(u.avoidX||0)*blend,ay=(u.avoidY||0)*blend;
 const forward=clamp(1+fx*ax+fy*ay,.58,1.12),side=clamp(fx*ay-fy*ax,-1.08,1.08);
 let x=fx*forward-fy*side,y=fy*forward+fx*side;
 const k=d/Math.hypot(x,y);
 if(!U[u.type].flying&&!clearStep(u,u.x+x*.55,u.y+y*.55)){x=dx;y=dy;}
 else{x*=k;y*=k;}
 return Dynamics.step(u,x,y,d,remaining,dt,Math.min(limit,u.speed*(1-blend*(1-(u.pace??1)))));
}
function stepMobility(dt){
 const list=state.units,frame=state.mobilityFrame=((state.mobilityFrame||0)+1)%3;
 const rx=view.w*.5/camera.zoom+220,ry=view.h*.5/camera.zoom+310;
 Crowd.prepare(dt);
 for(const u of list){
  let p=startXY.get(u);if(!p){p={};startXY.set(u,p);}
  p.x=u.x;p.y=u.y;
  tickUnit(u,dt);
  if(!u.moving&&!u.braking&&(u.driveSpeed||0)>.6&&Dynamics.mass(u.type)>=.7)Dynamics.stop(u);
  if(u.braking)Iron.coast(u,dt,clearStep);
  if(u.asideT>0)stepAside(u,dt);
  Arms.plough(state,u,dt,openTile);Clutter.trample(state,u,clutterApi);
 }
 unitLookup=null;Crowd.impulses(dt);Crowd.solve();
 for(const u of list){
  const {x,y}=startXY.get(u);
  if(u.hp<=0||x==null)continue;
  const far=Math.abs((u.x-u.y)*30-camera.x)>rx||Math.abs((u.x+u.y)*15-camera.y)>ry;
  const visual=far?(u.id%3===frame?Math.min(.1,dt*3):0):dt;
  Dynamics.settle(u,dt,visual);
  Motion.settle(state,u,dt,x,y,visual);
  recoverNavigation(u,dt);
 }
}
// Light troops clear the lane on foot; wheels and skirts roll along their own axis where they can.
function stepAside(u,dt){
 u.asideT-=dt;if(u.hp<=0||planted(u)||u.stunned>0||U[u.type].flying)return;
 let x=u.asideX,y=u.asideY;
 if(!u.moving&&Roster.is(u,'scout')){
  const c=Math.cos(u.angle),s=Math.sin(u.angle),ax=c+1.2*s,ay=-c+1.2*s,l=Math.hypot(ax,ay)||1,k=Math.sign(ax*x+ay*y)||1;
  x=x*.45+ax/l*k*.7;y=y*.45+ay/l*k*.7;
 }
 const l=Math.hypot(x,y)||1,step=Math.min(2.4,u.speed)*(u.moving?.4:.8)*dt;
 const a=u.x+x/l*step,b=u.y+y/l*step;if(!clearStep(u,a,b))return;
 u.x=a;u.y=b;
 if(!u.moving){u.moving=true;u.walk=(u.walk||0)+step/u.speed;u.stride=(u.stride||0)+step/.42;if(!Roster.is(u,'scout')&&!u.target)u.angle+=Dynamics.wrap(Dynamics.heading(x,y)-u.angle)*Math.min(1,dt*9);}
}
function recoverNavigation(u,dt){
 if(!u.order||u.hp<=0||u.hold||planted(u)||u.stunned>0||U[u.type].flying){u.navWatch=null;return;}
 const w=u.navWatch||(u.navWatch={x:u.x,y:u.y,t:0});w.t+=dt;if(w.t<1.8)return;
 // A congested column should wait, not repeatedly discard a valid route.
 if(Math.hypot(u.x-w.x,u.y-w.y)<.06&&u.path?.length&&!u.trafficWait){
  const goal=u.pathGoal,avoid=new Set(state.units.filter(v=>v.id!==u.id&&v.team===u.team&&v.hp>0&&!U[v.type].flying&&!v.moving&&dist(v,u)<6).map(v=>at(Math.round(v.x),Math.round(v.y))));
  const detour=goal&&avoid.size?findPath(u.x,u.y,goal.x,goal.y,avoid):[];
  if(detour.length){u.path=detour;u.repath=3;}else{u.path=[];u.navRequest=null;u.repath=0;}
 }
 w.x=u.x;w.y=u.y;w.t=0;
}
// Several units sent to one spot cannot all stand on it: whoever is close and gains no more ground has arrived.
function settled(u,to,left,dt){
 if(left>2.6){u.settle=null;return false;}
 const w=u.settle;if(!w||w.x!==to.x||w.y!==to.y||!(state.time-w.at<.3)){u.settle={x:to.x,y:to.y,best:left,t:0,at:state.time};return false;}w.at=state.time;
 if(left<w.best-.04){w.best=left;w.t=0;return false;}
 w.t+=dt;if(w.t>3||w.t>.7&&left<1.2){u.settle=null;return true;}return false;
}
function moveUnit(u,target,dt){
 if(!target)return false;u.groundGrip=(window.ScorchTheatre?.grip(state,u)??1)*Iron.grip(state,u);Spear.unbrace(u);const finalDistance=dist(u,target);
 if(finalDistance<.16){u.path=[];Dynamics.stop(u);return true;}
 if(U[u.type].flying){const dx=target.x-u.x,dy=target.y-u.y,step=drive(u,dx,dy,finalDistance,finalDistance,dt);u.x=clamp(u.x+(finalDistance<.5?dx/finalDistance:u.motionX??dx/finalDistance)*step,1,N-2);u.y=clamp(u.y+(finalDistance<.5?dy/finalDistance:u.motionY??dy/finalDistance)*step,1,N-2);return false;}
 if(target===u.order&&['move','attackmove','patrol'].includes(target.kind)&&settled(u,target,finalDistance,dt)){u.path=[];Dynamics.stop(u);return true;}
 u.repath-=dt;
 if(u.pathGoal&&!u.path.length&&Math.hypot(target.x-u.pathGoal.tx,target.y-u.pathGoal.ty)<.1&&target===u.order&&['move','attackmove','patrol'].includes(u.order?.kind)&&dist(u,u.pathGoal)<.16){Dynamics.stop(u);return true;}
 if(u.path?.length&&!openTile(u.path[0].x,u.path[0].y)){u.path=[];u.repath=0;}
 if(u.repath<=0&&(!u.path.length||!u.navRequest||Math.abs(target.x-u.navRequest.x)+Math.abs(target.y-u.navRequest.y)>.45)||!u.path.length&&(!u.navRequest||Math.hypot(target.x-u.navRequest.x,target.y-u.navRequest.y)>.25))setPath(u,target);
 if(!u.path.length){Dynamics.stop(u);return false;}
 if(u.path.length>1&&Math.round(u.x)===u.path[0].x&&Math.round(u.y)===u.path[0].y&&clearStep(u,u.path[1].x,u.path[1].y))u.path.shift();
 u.lookT=(u.lookT||0)-dt;
 if(u.lookT<=0&&u.path.length>1){
  u.lookT=.13;const r=Math.min(.34,Crowd.radius(u));let k=0;
  while(k<u.path.length-1&&k<7&&Math.hypot(u.path[k+1].x-u.x,u.path[k+1].y-u.y)<5.2&&openLine(u,u.path[k+1].x,u.path[k+1].y,r))k++;
  if(k)u.path.splice(0,k);
 }
 const p=u.path[0],dx=p.x-u.x,dy=p.y-u.y,d=Math.hypot(dx,dy);
 if(d<.015){u.path.shift();return false;}
 u.grade=Ridge.grade(u,dx,dy);const goal=u.pathGoal||target,remaining=Math.max(d,Math.hypot(goal.x-u.x,goal.y-u.y));
 let limit=u.order?.convoy&&!u.target?u.order.convoy:Infinity;if(u.pinned)limit=Math.min(limit,u.speed*Arms.pace(u));
 if(u.path.length>1){const q=u.path[1],a=Math.abs(Dynamics.wrap(Math.atan2(q.y-p.y,q.x-p.x)-Math.atan2(dy,dx)));if(a>.3)limit=Math.min(limit,Dynamics.bend(u,a,d));}
 const step=drive(u,dx,dy,d,remaining,dt,limit);
 let nx=u.x+(d<.34?dx/d:u.motionX??dx/d)*step,ny=u.y+(d<.34?dy/d:u.motionY??dy/d)*step;
 if(!clearStep(u,nx,ny)){
  // Scrape along the wall instead of throwing the route away.
  if(clearStep(u,nx,u.y)&&Math.abs(nx-u.x)>step*.2)ny=u.y;
  else if(clearStep(u,u.x,ny)&&Math.abs(ny-u.y)>step*.2)nx=u.x;
  else{if(!u.pivoting){u.path=[];u.repath=0;}Dynamics.stop(u,true);return false;}
  u.driveSpeed*=Math.max(0,1-2.2*dt);
 }
 u.x=nx;u.y=ny;if(d<=step+.0001)u.path.shift();return false;
}
function revealAround(x,y,r){const rr=r*r;for(let yy=Math.max(0,Math.floor(y-r));yy<Math.min(N,Math.ceil(y+r));yy++)for(let xx=Math.max(0,Math.floor(x-r));xx<Math.min(N,Math.ceil(x+r));xx++)if((xx-x)**2+(yy-y)**2<rr){const i=at(xx,yy);state.visible[i]=1;state.explored[i]=1;}}
function updateVision(){state.visible.fill(0);for(const b of state.buildings)if(b.team===0&&b.hp>0)revealAround(b.x,b.y,B[b.type].sight);for(const u of state.units)if(u.team===0&&u.hp>0)revealAround(u.x,u.y,U[u.type].sight+(U[u.type].flying?0:Math.max(0,Ridge.height(u.x,u.y))/24));for(const n of state.nodes||[])if(n.owner===0)revealAround(n.x,n.y,7);for(const scan of state.scans||[])revealAround(scan.x,scan.y,scan.radius);if(has('radar')&&powerInfo().ok)state.explored.fill(1);renderFog();}
function visible(e){if(e.landing>state.time||e.masked&&e.team!==0)return false;const x=Math.round(e.x),y=Math.round(e.y);return e.team===0||(inMap(x,y)&&state.visible[at(x,y)]);}
function known(e){const x=Math.round(e.x),y=Math.round(e.y);return e.team===0||(inMap(x,y)&&state.explored[at(x,y)]);}
function log(message,type=''){state.logs.push({message,type,time:state.time,life:9});if(state.logs.length>5)state.logs.shift();renderLogs();}
function renderLogs(){$('eventLog').innerHTML=state.logs.map(l=>'<div class="'+l.type+'"><time>'+fmtTime(l.time)+'</time>'+l.message+'</div>').join('');}
function fmtTime(t){return Math.floor(t/60).toString().padStart(2,'0')+':'+Math.floor(t%60).toString().padStart(2,'0');}
function setStatus(title,hint){$('statusLabel').textContent=title;$('statusHint').textContent=hint||'';}
function alertMsg(text,warning=false){$('alertBanner').textContent=text;$('alertBanner').style.borderColor=warning?'#b36545':'#829d65';$('alertBanner').classList.add('visible');alertTimer=4;if(warning)beep('alert');}
function focusBase(){const b=state?.buildings.find(b=>b.team===0&&b.type==='hq'&&b.hp>0)||state?.units.find(u=>u.team===0&&u.type==='mcv'&&u.hp>0)||state?.mission?.start||{x:9,y:34};const p=iso(b.x+1.1,b.y-1.1);camera.x=p.x;camera.y=p.y;}
function clampCamera(){camera.x=clamp(camera.x,-N*TW/2,N*TW/2);camera.y=clamp(camera.y,-50,N*TH+80);}
function canPlace(type,x,y){const s=B[type].size;if(x-s/2<1||y-s/2<1||x+s/2>N-2||y+s/2>N-2)return false;const near=state.buildings.some(b=>b.team===0&&b.hp>0&&dist(b,{x,y})<B[b.type].size/2+s/2+6.2)||state.nodes.some(n=>n.owner===0&&dist(n,{x,y})<7.5);if(!near)return false;for(let yy=Math.ceil(y-s/2);yy<=Math.floor(y+s/2);yy++)for(let xx=Math.ceil(x-s/2);xx<=Math.floor(x+s/2);xx++){const i=at(xx,yy);if(!inMap(xx,yy)||state.blocked[i]||!state.visible[i]||state.resource[i]>0)return false;}return !state.units.some(u=>u.hp>0&&Math.abs(u.x-x)<s/2+.25&&Math.abs(u.y-y)<s/2+.25);}
function purchase(type,isUnit){if(!state.started||state.over||state.paused)return;const cfg=isUnit?U[type]:B[type];if(!cfg)return;if(!isUnit&&!has('hq')){alertMsg(T("game.096"));return;}if(!isUnit&&cfg.requires&&!has(cfg.requires)){alertMsg(T("game.097")+B[cfg.requires].name.toLowerCase());return;}if(!offered(type,isUnit))return;if(isUnit&&!studied(cfg)){alertMsg(T('v22.need')+R[cfg.research].name);return;}if(isUnit&&(!has(cfg.producer)||(cfg.tech&&!has(cfg.tech)))){alertMsg(T("game.097")+(cfg.tech&&!has(cfg.tech)?B[cfg.tech].name.toLowerCase():B[cfg.producer].name.toLowerCase()));return;}const queue=isUnit?state.unitQueue:state.queue;if(!isUnit&&queue.length>=6){alertMsg(T("game.098"));return;}if(state.credits<(state.classic?1:cfg.cost)){alertMsg(T("game.100"));Herald.report('funds');beep('error');return;}if(!state.classic)state.credits-=cfg.cost;queue.push({id:uid++,type,isUnit,progress:0,paid:state.classic?0:cfg.cost,ready:false,cost:cfg.cost,...Spear.openingOrder(type,isUnit,cfg.time,state.mission,fieldState(),has,state.unitQueue)});needQueue=true;beep('order');const latest=queue[queue.length-1];if(latest.time<cfg.time)log(T('spearhead.opening.queued',{name:cfg.name,seconds:latest.time}),'success');else log((isUnit?T("game.101"):T("game.102"))+cfg.name.toLowerCase());Herald.report('queue');updateUI(true);}
const unitLanes=new WeakMap();
function unitHeads(list){
 let cached=unitLanes.get(list);
 if(!cached){cached={heads:new Map(),offset:0};unitLanes.set(list,cached)}
 for(;cached.offset<list.length;cached.offset++){
  const item=list[cached.offset],producer=U[item.type].producer;
  if(!cached.heads.has(producer))cached.heads.set(producer,item)
 }
 return cached.heads.values()
}
function processQueues(dt){
 const speed=powerInfo().ratio*(state.weatherActive>0?.75:1),heads=new Map();
 for(const q of [...state.queue,...unitHeads(state.unitQueue)]){const lane=q.isUnit?U[q.type].producer:['turret','coil','wall'].includes(q.type)?'defense':'structure';if(!heads.has(lane))heads.set(lane,q);}
 for(const q of heads.values()){
  if(q.ready||q.paused)continue;
  const cfg=q.isUnit?U[q.type]:B[q.type];
  if(q.isUnit?(!has(cfg.producer)||cfg.tech&&!has(cfg.tech)):!has('hq'))continue;
  let step=Math.min(1-q.progress,dt*speed*Depth.work(state)*(q.isUnit?Depth.lines(state,cfg.producer):1)*Iron.supply(state,0,q.isUnit&&cfg.producer==='factory')*(q.isUnit&&state.tech?.logistics?1.15:1)/q.time);if(state.classic&&q.paid!==undefined){step=Math.min(step,state.credits/q.cost);const spent=step*q.cost;state.credits-=spent;q.paid+=spent;}q.progress=Math.min(1,q.progress+step);
  if(q.progress<1)continue;q.ready=true;needQueue=true;beep('ready');Herald.report('assembled');
  if(q.isUnit){const producers=ownBuildings(cfg.producer),producer=producers.find(b=>b.primary)||producers[0],spawn=wayOut(producer.x,producer.y+2.1,{x:producer.x-1,y:producer.y+4});if(!spawn){q.ready=false;q.progress=.999;continue;}const u=addUnit(q.type,0,spawn.x,spawn.y);producer.rolloutUntil=state.time+3;producer.lastProduct=q.type;if(cfg.producer==='factory'){u.angle=Dynamics.heading(0,1);u.aimAngle=u.angle;}if(state.mission?.steel&&cfg.producer==='factory'&&cfg.damage>0){state.mission.steel.trained++;if(producer.x>=24)state.mission.steel.forwardArmor++;}state.built++;if(q.openingRush&&state.mission)state.mission.openingUnitsBuilt=(state.mission.openingUnitsBuilt||0)+1;if(U[u.type].damage>0){fieldState().trained++;fieldMark('unit');}if(state.mission&&U[u.type].producer==='factory'&&U[u.type].damage>0&&!fieldState().firstArmor){fieldState().firstArmor=true;beep('horn',1,{x:u.x,y:u.y});acknowledge('firstarmor',null,true);window.AshFeel?.shake(2*nearScreen(u.x,u.y));window.AshFeel?.flashScreen(.06,'255,214,150');state.effects.push({kind:'dustwave',x:u.x,y:u.y,life:1.1,max:1.1,size:.45});if(window.AshDynamics)window.AshDynamics.kick(u,-3);}if(u.type!=='harvester'){u.order={kind:'move',...(producer.rally||wayOut(producer.x-1,producer.y+4,u)||spawn)};}state.unitQueue=state.unitQueue.filter(v=>v.id!==q.id);log(cfg.name+T("game.103"),'success');Herald.report('unit');}
  else{alertMsg(cfg.name+T("game.104"));log(cfg.name+T("game.105"),'success');}
 }
}
function placeBuilding(x,y){if(!placement)return;const xx=Math.round(x),yy=Math.round(y),type=placement.type;if(!canPlace(type,xx,yy)){alertMsg(T("game.106"));Herald.report('site');beep('error');return;}const b=addBuilding(type,0,xx,yy);if(type==='factory'&&state.mission?.steel&&xx>=24)for(const f of ownBuildings('factory'))f.primary=f.id===b.id;b.erectedAt=state.time;fieldMark(type);state.queue=state.queue.filter(q=>q.id!==placement.queueId);placement=null;$('placementHint').hidden=true;state.built++;rebuildBlocked();for(const u of state.units)if(u.team===0&&u.hp>0&&!U[u.type].flying&&dist(u,b)<10&&pocket(u.x,u.y)){const p=wayOut(u.x,u.y);if(p){u.x=p.x;u.y=p.y;u.path=[];u.pathGoal=null;u.repath=0}}if(type==='refinery'){const pos=wayOut(xx,yy+2.5);if(pos)addUnit('harvester',0,pos.x,pos.y);}state.effects.push({kind:'build',x:xx,y:yy,life:1.5,max:1.5});selected.clear();selected.add(b.id);needQueue=true;updateVision();updateUI(true);renderCards();beep('ready');Herald.report('built');log(B[type].name+T("game.107"),'success');setStatus(T("game.108"),T("game.109"));}
function executeOrder(x,y,explicitTarget=null,modifiers={}){
 if(!state.started||state.paused||state.over)return;
 if((modifiers.forceMove||modifiers.moveOnly)&&explicitTarget){x=explicitTarget.x;y=explicitTarget.y;}x=clamp(x,1,N-2);y=clamp(y,1,N-2);
 const units=state.units.filter(u=>selected.has(u.id)&&u.team===0&&u.hp>0).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y)||a.id-b.id);
 const rallyBuilding=!units.length&&[...selected].map(entity).find(e=>e?.kind==='building'&&e.team===0&&['barracks','factory','airfield'].includes(e.type));
 if(rallyBuilding){const pos=nearestFree(x,y);if(pos){rallyBuilding.rally=pos;log(T("game.110"),'success');state.effects.push({kind:'ping',...pos,life:1,max:1});}return;}
 if(!units.length)return;
 // Pointer commands supply an exact screen-space target. Programmatic commands can use world picking.
 const target=modifiers.forceMove||modifiers.moveOnly?null:explicitTarget||(modifiers.exact?null:pickEntity(x,y,true)),mineral=closestMineral(x,y,1.6);
 if(target?.echoTower&&!state.mission?.echo?.phase){alertMsg(Echo.status(state,echoApi),true);return}let kind=modifiers.forceFire?'forcefire':modifiers.forceMove||modifiers.moveOnly?'move':target&&target.team===1?'attack':modifiers.attackMove||attackMode||mobileMode==='attack'?'attackmove':'move';
 if(!target&&mineral&&units.every(u=>u.type==='harvester'&&!u.convoy)&&!modifiers.forceMove&&!modifiers.forceFire)kind='harvest';
 const gap=units.some(v=>U[v.type].producer!=='barracks')?1.25:.72;
 const formationSlots=new Set(),layerCursor=new Map();
 const shared=units.length>=32&&['move','attackmove'].includes(kind)?nearestFree(x,y):null;
 function anchorOrder(u,pos){
  if(shared&&!U[u.type].flying&&regions&&regions[at(shared.x,shared.y)]===regions[at(pos.x,pos.y)])u.order.field=at(shared.x,shared.y);
 }
 let regions=null,index=0,byDistance=null;
 function slot(u){
  const air=!!U[u.type].flying,origin=nearestFree(u.x,u.y);
  if(!air&&!origin)return null;
  const layer=air?-1:(regions??=navigationRegions())[at(origin.x,origin.y)];
  let cursor=layerCursor.get(layer)||0;
  const limit=4*units.length+24;
  while(cursor<limit+N*N){
   let p;
   if(cursor<limit){
    const angle=cursor*2.399,r=Math.sqrt(cursor)*gap;
    const a=clamp(Math.round(x+Math.cos(angle)*r),1,N-2),b=clamp(Math.round(y+Math.sin(angle)*r),1,N-2);
    p=air?{x:a,y:b}:nearestFree(a,b,u);
   }else{
    if(!byDistance){
     byDistance=Array.from({length:N*N},(_,i)=>i);
     const score=i=>(i%N-x)**2+(Math.floor(i/N)-y)**2;
     byDistance.sort((a,b)=>score(a)-score(b));
    }
    const n=byDistance[cursor-limit];p={x:n%N,y:Math.floor(n/N)};
    if(p.x<1||p.x>N-2||p.y<1||p.y>N-2){cursor++;continue;}
   }
   cursor++;
   if(!p||!air&&regions[at(p.x,p.y)]!==layer)continue;
   const key=at(p.x,p.y)+(air?N*N:0);
   if(formationSlots.has(key))continue;
   formationSlots.add(key);layerCursor.set(layer,cursor);return p;
  }
  layerCursor.set(layer,cursor);return null;
 }
 for(const u of units){
  u.salvo=null;u.path=[];u.pathGoal=null;u.repath=0;u.target=null;u.hold=false;u.guard=null;u.deploying=false;u.navWatch=null;u.trafficWait=false;u.avoidX=u.avoidY=0;u.pace=1;u.trackTarget=null;u.trackScan=0;
  if(kind==='forcefire'&&U[u.type].damage>0){u.order={kind,x:target?.x??x,y:target?.y??y,target:target?.id||null};continue;}
  if(u.type==='harvester'&&!u.convoy&&target?.type==='refinery'&&target.team===u.team&&!modifiers.forceFire){u.returning=true;u.order={kind:'return',target:target.id};continue;}
  if(u.type==='mcv'){u.order={kind:'move',...(slot(u)||{x:u.x,y:u.y}),crush:!!modifiers.forceMove};continue;}
  if(target?.kind==='node'&&state.mission?.echo&&u.type!=='engineer'&&!u.convoy){
 const r=.62+Math.sqrt(index)*.46,a=index++*2.399;
 const p=nearestFree(target.x+Math.cos(a)*r,target.y+Math.sin(a)*r,u);
 u.order={kind:U[u.type].damage?'attackmove':'move',x:p?.x??target.x,y:p?.y??target.y};continue}
 if(target?.kind==='node'){u.order={kind:u.type==='engineer'?'capture':U[u.type].damage>0?'attackmove':'move',target:target.id,x:target.x,y:target.y};continue;}
  if(target&&U[target.type]?.flying&&!canHit(u,target)){u.order={kind:'attackmove',x,y};continue;}
  if(target&&target.team!==u.team&&target.kind==='building'&&u.type==='engineer'&&!modifiers.forceFire){u.order={kind:'captureBuilding',target:target.id};u.captureTime=0;continue;}
  if(target&&target.team===0&&target.kind==='building'&&u.type==='engineer'&&!modifiers.forceFire){u.order={kind:'repair',target:target.id};continue;}
  if(u.type==='sapphire'&&target?.team===0&&target!==u&&target.kind!=='node'&&!modifiers.forceFire){u.order={kind:'repair',target:target.id};continue;}
  if(u.type==='harvester'&&!u.convoy&&mineral&&!target&&!modifiers.forceMove&&!modifiers.forceFire){u.order={kind:'harvest',x:mineral.x,y:mineral.y,preferred:true};u.harvestTarget=null;continue;}
  if(kind==='attack'&&U[u.type].damage>0){u.order={kind,target:target.id};u.target=target.id;}
  else{const pos=slot(u)||{x:u.x,y:u.y};u.order={kind:kind==='attack'?'move':kind,...pos,crush:!!modifiers.forceMove};anchorOrder(u,pos);}
  index++;
 }
 // A mixed column travels together: fast hulls hold back to the pace of the slowest, until contact.
 if(['move','attackmove'].includes(kind)&&!modifiers.forceMove){
  const ground=units.filter(u=>!U[u.type].flying&&u.order?.kind===kind&&!u.convoy),far=ground.filter(u=>Math.hypot(u.order.x-u.x,u.order.y-u.y)>9);
  const slow=Math.min(...ground.map(u=>u.speed)),fast=Math.max(...ground.map(u=>u.speed));
  if(ground.length>=5&&far.length*2>ground.length&&fast>slow*1.3)for(const u of ground)if(u.speed>slow*1.22)u.order.convoy=slow*1.22;
 }
 Front.ordered(state,units.filter(u=>u.order&&U[u.type].damage),kind,target?.x??x,target?.y??y,frontApi);
 state.effects.push({kind:['attack','forcefire'].includes(kind)?'attackping':'ping',x:target?.x??x,y:target?.y??y,life:.8,max:.8});attackMode=false;mobileMode=null;$$('#mobileOrders button').forEach(b=>b.classList.remove('active'));setStatus(kind==='attack'?T("game.111"):waypointHeld?T("game.112"):T("game.113"),waypointHeld?T("game.114"):kind==='attack'?T("game.115"):T("game.116"));updateSelection();
}
function resetUnitOrder(u){u.salvo=null;u.trackTarget=null;Dynamics.stop(u);u.order=null;u.target=null;u.path=[];u.waypoints=[];u.pathGoal=null;u.repath=0;u.guard=null;u.deploying=false;u.captureTime=0;u.harvestTarget=null;}
function stopUnits(){if(selectedOwnUnits().length)acknowledge('stop',null,true);waypointDraft.clear();for(const u of state.units){if(!selected.has(u.id)||u.team!==0)continue;Iron.halt(u);resetUnitOrder(u);u.hold=true;}setStatus(T("game.117"),T("game.118"));}
function guardUnits(){waypointDraft.clear();for(const u of state.units)if(selected.has(u.id)&&u.team===0){resetUnitOrder(u);u.hold=false;u.guard={x:u.x,y:u.y};}if(selectedOwnUnits().length){fieldState().orders++;fieldMark('orders');}acknowledge('guard',null,true);setStatus(T("game.119"),T("game.120"));}
function scatterUnits(){let j=0;for(const u of state.units.filter(u=>selected.has(u.id)&&u.team===0)){resetUnitOrder(u);u.hold=false;const a=j++*2.399,pos=nearestFree(u.x+Math.cos(a)*2.5,u.y+Math.sin(a)*2.5,u);if(pos)u.order={kind:'move',...pos};}beep('order');}

function selectArmy(){selected.clear();for(const u of state.units)if(u.team===0&&u.hp>0&&!['harvester','engineer','mcv','sapphire'].includes(u.type))selected.add(u.id);updateSelection(true);selectFeedback();}
function pickEntity(x,y,enemies=true){let best=null,score=1e9;for(const e of [...state.units,...state.buildings,...(state.nodes||[])]){if(e.hp<=0||(!enemies&&e.team!==0)||!visible(e))continue;const s=e.kind==='node'?1:e.kind==='building'?B[e.type].size*.65:.6,d=dist(e,{x,y});if(d<s&&d<score){score=d;best=e;}}return best;}
function closestMineral(x,y,r=Infinity){let best=null,score=r;for(const p of state.crystals){if(state.resource[at(p.x,p.y)]<1)continue;const d=Math.hypot(p.x-x,p.y-y);if(d<score){score=d;best=p;}}return best;}
function effectiveRange(u,t,base=u.range){
 return base*Drill.range(u)*(1+.14*Motion.advantage(u,t));
}
// A wall is no threat: our troops open one only on a direct order, the enemy only when nothing better is in reach.
function findTarget(u){let best=null,bestScore=1e9;const reach=u.range*Drill.range(u),radius=reach+(Drill.rooted(u)?.25:2.3);for(const group of [Crowd.targets(u,radius),state.buildings])for(const e of group){if(e.team===u.team||e.hp<=0||e.landing>state.time)continue;
 if(e.kind==='unit'&&(Math.abs(e.x-u.x)>radius||Math.abs(e.y-u.y)>radius))continue;
 if(!canHit(u,e))continue;if(u.team===0&&(e.type==='wall'||!visible(e)))continue;if(u.team===0&&(e.echoTower||state.mission?.target===e.id&&campaignInfo()?.type==='capture'||state.mission?.frontline&&state.mission.id==='blackout'&&state.mission.frontline.ids.archive===e.id||state.mission?.steel?.v===2&&state.mission.steel.archiveTarget===e.id))continue;const edge=e.kind==='building'?B[e.type].size*.5:0,d=dist(u,e)-edge;if(d>radius||Drill.unseen(state,e,d)||Blaze.veiled(state,u,e))continue;const s=d+(e.kind==='building'?2:0)+(e.type==='wall'?40:0)+(e.type==='harvester'?1:0);if(s<bestScore){bestScore=s;best=e;}}return best;}
function harvesterTick(u,dt){const requested=u.order?.kind==='return'?entity(u.order.target):null;const ref=requested?.hp>0&&requested.team===u.team&&requested.type==='refinery'?requested:state.buildings.filter(b=>b.team===u.team&&b.type==='refinery'&&b.hp>0).sort((a,b)=>dist(u,a)-dist(u,b))[0];if(!ref)return;if(u.cargo>=U.harvester.capacity||u.returning){u.returning=true;const gap=dist(u,ref)-B.refinery.size/2;u.cutoff=u.moving||u.stunned>0?0:(u.cutoff||0)+dt;if(gap<1.2||gap<2.6&&u.cutoff>1){if(u.team===0){if(u.cargo>0){const p=fieldState();p.deliveries++;if(p.first.delivery===undefined){fieldMark('delivery');log(T('polish.harvester.delivery'),'success');beep('ready',.5);}}state.credits+=u.cargo;state.earned+=u.cargo;if(state.mission){state.mission.delivered+=u.cargo;if(state.mission.steel&&ref.x>=24)state.mission.steel.forwardCargo+=u.cargo;}state.effects.push({kind:'income',x:u.x,y:u.y,amount:Math.round(u.cargo),life:2,max:2});}if(u.team===1)state.enemyReserve+=u.cargo;if(u.cargo>0){ref.unloadUntil=state.time+2.8;ref.unloadAmount=u.cargo;}u.cargo=0;u.returning=false;u.cutoff=0;u.harvestTarget=null;u.path=[];if(u.order?.kind==='return')u.order=null;}else{moveUnit(u,ref,dt);if(u.team===0&&u.cutoff>6&&!(u.calledAt>state.time-45)){u.calledAt=state.time;const t=L('Комбайн не може дістатися переробника. Звільніть йому проїзд.','The harvester cannot reach the refinery. Clear a way for it.','Комбайн не может добраться до переработчика. Освободите ему проезд.');alertMsg(t,true);log(t,'warning');state.lastEvent={x:u.x,y:u.y,time:state.time};state.effects.push({kind:'selectpulse',x:u.x,y:u.y,life:1.6,max:1.6})}}return;}
 let mineral=u.harvestTarget&&state.resource[at(u.harvestTarget.x,u.harvestTarget.y)]>0?u.harvestTarget:null;if(!mineral){const pref=u.order?.preferred?u.order:u;mineral=closestMineral(pref.x,pref.y);u.harvestTarget=mineral;u.path=[];}if(!mineral){if(u.cargo>0)u.returning=true;return;}if(dist(u,mineral)<.8){const i=at(mineral.x,mineral.y),take=Math.min(state.resource[i],dt*53*(u.team===0&&state.tech?.logistics?1.35:1),U.harvester.capacity-u.cargo);state.resource[i]-=take;u.cargo+=take;u.harvestTimer+=dt;if(u.harvestTimer>.25){u.harvestTimer=0;state.effects.push({kind:'spark',x:u.x+(rng()-.5)*.4,y:u.y+(rng()-.5)*.4,life:.4,max:.4,color:'#a5f1c8'});}}else moveUnit(u,mineral,dt);}
function updateTurret(u,dt){
 if(!Dynamics.turret(u.type))return;
 let t=u.order?.kind==='forcefire'?entity(u.order.target)||{x:u.order.x,y:u.order.y}:u.order?.kind==='attack'?entity(u.order.target):entity(u.target||u.trackTarget);
 if(t&&(t.hp<=0||u.team===0&&t.kind!=='ground'&&t.id&&!visible(t)||dist(u,t)>(U[u.type].sight||8)+3))t=null;
 u.trackScan=(u.trackScan||0)-dt;if(!t&&u.trackScan<=0){u.trackScan=.22;t=findTarget(u);u.trackTarget=t?.id||null;}
 Dynamics.aim(u,t,dt);
}
const PLAIN_SHOT={k:1,pierce:false,mark:false,press:1,ignite:false},VOLLEY_GUNS=Roster.set(['tank','artillery','mech'],'squall','longshot');
function tickUnit(u,dt){if(u.evacuated||u.landing>state.time){Dynamics.stop(u);return;}u.moving=false;u.pivoting=false;u.recoil=Math.max(0,(u.recoil||0)-dt/Dynamics.recoilDuration(u.type));if(u.hp<=0)return;if(['mech','hover'].includes(u.type))Spear.tick(u,dt);if(u.stunned>0){u.salvo=null;u.stunned=Math.max(0,u.stunned-dt);return;}if(u.braced&&!(u.braceTime>0)&&!u.braceLanded){u.braceLanded=true;if(visible(u))state.effects.push({kind:'braceLand',x:u.x,y:u.y,life:.7,max:.7,seed:u.id});}if(u.braceTime>0)return;if(Drill.step(state,u,dt,drillApi)){u.cooldown-=dt;return;}tickSalvo(u,dt);if(u.rank>=2&&u.hp<u.maxHp)u.hp=Math.min(u.maxHp,u.hp+dt*(state.time-(u.heatAt??-99)>5?u.maxHp*.02:1.8));u.cooldown-=dt;u.scan-=dt;const cfg=U[u.type];if(u.opReserve&&!u.opReleased)return;updateTurret(u,dt);if(u.convoy){if(u.order&&moveUnit(u,u.order,dt)){u.order=null;u.path=[];}return;}
 if(u.type==='mcv'){if(u.deploying&&!u.order){deploySelected(u);return;}if(u.order&&moveUnit(u,u.order,dt)){u.order=null;u.path=[];}return;}
 if(u.type==='harvester'){if(u.hold&&!u.order)return;if(u.order?.kind==='move'){if(moveUnit(u,u.order,dt)){u.order=null;u.harvestTarget=null;if(!u.waypoints?.length)u.order={kind:'harvest',x:u.x,y:u.y};}}else harvesterTick(u,dt);return;}
 if(u.type==='sapphire'){Drill.welder(state,u,dt,drillApi);return;}
 if(u.type==='engineer'){if(u.order?.kind==='captureBuilding'){const b=entity(u.order.target);if(b?.echoTower&&!state.mission?.echo?.phase){alertMsg(Echo.status(state,echoApi),true);u.order=null;return}if(!b||b.hp<=0||b.team===u.team){u.order=null;return;}if(dist(u,b)>B[b.type].size/2+1.15){moveUnit(u,b,dt);u.captureTime=0;}else{u.captureTime=(u.captureTime||0)+dt;if(u.captureTime>=3){b.team=u.team;b.repairing=false;b.rally=null;u.hp=0;selected.delete(u.id);u.order=null;rebuildBlocked();updateVision();renderCards();updateUI(true);log(T("game.121")+B[b.type].name,'success');Herald.report(u.team===0?'captured':'taken');beep('ready');checkClassicVictory();}}return;}if(u.order?.kind==='capture'){const node=entity(u.order.target);if(!node){u.order=null;return;}if(dist(u,node)>1.3)moveUnit(u,node,dt);return;}const b=u.order?.kind==='repair'?entity(u.order.target):null;if(b&&b.hp>0&&b.team===u.team){if(dist(u,b)>B[b.type].size/2+1.15){moveUnit(u,b,dt);}else if(b.hp<b.maxHp){const amount=Math.min(dt*48,b.maxHp-b.hp,u.team===0?state.credits*4:Infinity);b.hp+=amount;if(u.team===0)state.credits-=amount/4;if(rng()<dt*8)state.effects.push({kind:'spark',x:b.x,y:b.y,life:.3,max:.3,color:'#cdebb1'});}return;}if(u.order?.kind==='move'||u.order?.kind==='attackmove')if(moveUnit(u,u.order,dt))u.order=null;return;}
 if(u.order?.kind==='forcefire'){
  const o=u.order,target=o.target?entity(o.target):null;if(o.target&&(!target||target.hp<=0)){u.order=null;return;}
  const aim=target||{kind:'ground',type:'ground',x:o.x,y:o.y,team:-1,hp:Infinity};
  const edge=target?.kind==='building'?B[target.type].size*.45:0;if(dist(u,aim)-edge>effectiveRange(u,aim)){moveUnit(u,aim,dt);return;}
  const p=flat(aim.x-u.x,aim.y-u.y),desired=Math.atan2(p.y*1.72,p.x),turn=((desired-(u.aimAngle??u.angle)+Math.PI*3)%TAU)-Math.PI;if(!Dynamics.turret(u.type)){u.aimAngle=(u.aimAngle??u.angle)+clamp(turn,-dt*5,dt*5);u.angle=u.aimAngle;}
  if(u.cooldown<=0&&!(u.pulseWindup>0)&&Math.abs(turn)<(Dynamics.turret(u.type)?.1:.25)&&cfg.damage>0&&!Drill.hold(state,u)){fire(u,aim,true);u.cooldown=Drill.rhythm(u)??cfg.reload*Drill.reload(state,u);}return;
 }
 let target=u.target?entity(u.target):null;if(target&&(target.team===u.team||target.hp<=0||u.team===0&&!visible(target))){if(target.hp>0&&target.kind==='building'&&known(target)&&u.order?.kind==='attack')u.order={kind:'attackmove',x:target.x,y:target.y};else if(u.order?.kind==='attack')u.order=null;u.target=null;target=null;}
 if(u.order?.kind==='attack'){target=entity(u.order.target);if(!target||target.team===u.team||target.hp<=0||!canHit(u,target)){u.order=null;u.target=null;target=null;}}
 const forcedMove=u.order?.kind==='move';if(!forcedMove&&u.scan<0){u.scan=.35+rng()*.25;if(!target||dist(u,target)>(Drill.rooted(u)?u.range*Drill.range(u)+.6:u.range+4)||u.order?.kind!=='attack'&&Blaze.veiled(state,u,target)){target=findTarget(u);u.target=target?.id||null;}}
 if(target&&!forcedMove){const edge=target.kind==='building'?B[target.type].size*.45:.1,d=dist(u,target)-edge;if(d<=effectiveRange(u,target)&&!Drill.rush(state,u,target,d)){u.path=[];if(u.team===1&&u.army==='legion'&&u.type==='hover'&&!(u.pulseCooldown>0)&&Spear.special(u))battleCue('pulse',u,.55);const desired=Dynamics.heading(target.x-u.x,target.y-u.y),oldAim=u.aimAngle??u.angle,turn=((desired-oldAim+Math.PI*3)%TAU)-Math.PI;if(!Dynamics.turret(u.type)){u.aimAngle=oldAim+clamp(turn,-dt*5,dt*5);u.angle=u.aimAngle;}if(u.cooldown<=0&&!(u.pulseWindup>0)&&Math.abs(turn)<(Dynamics.turret(u.type)?.1:.25)&&!Drill.hold(state,u)){fire(u,target);u.cooldown=(Drill.rhythm(u)??cfg.reload*Drill.reload(state,u))*Arms.reload(u)*Depth.reload(state,u)*(state.weatherActive>0?1.12:1)/(1+[0,.1,.24][u.rank||0]);}return;}if(!Drill.rooted(u)&&(u.order?.kind==='attack'||!u.hold)){moveUnit(u,target,dt);return;}}
 if(u.guard&&!u.order&&!target&&dist(u,u.guard)>.5)moveUnit(u,u.guard,dt);
 if(['move','attackmove','patrol'].includes(u.order?.kind)){if(moveUnit(u,u.order,dt)){if(u.order.kind==='patrol'){const o=u.order;o.leg=1-o.leg;const dest=o.leg?o.from:o.to;o.x=dest.x;o.y=dest.y;}else u.order=null;u.path=[];}}if(!u.moving)u.walk=Math.max(0,u.walk-dt*.5);
}
function tickSalvo(u,dt){const salvo=u.salvo;if(!salvo)return;salvo.timer-=dt;if(salvo.timer>0)return;u.salvo=null;let target=salvo.target?entity(salvo.target):salvo.force?{kind:'ground',type:'ground',x:salvo.x,y:salvo.y,team:-1,hp:Infinity}:null;if(salvo.left>1)u.salvo={...salvo,left:salvo.left-1,timer:salvo.left-1===salvo.half?salvo.pause:salvo.gap};else u.doubled=false;if(salvo.gap&&target?.hp>0){salvo.x=target.x;salvo.y=target.y;if(u.salvo)Object.assign(u.salvo,{x:target.x,y:target.y})}
 // Rockets already on their way down the rails go to the place the target was last seen.
 if(salvo.gap&&(!target||target.hp<=0||u.team===0&&!visible(target))){fire(u,{kind:'ground',type:'ground',x:salvo.x,y:salvo.y,team:-1,hp:Infinity},false,true);return}
 if(!target||target.hp<=0||target.kind!=='ground'&&(!canHit(u,target)||target.team===u.team&&!salvo.force)||u.team===0&&!visible(target)&&target.kind!=='ground')return;const edge=target.kind==='building'?B[target.type].size*.45:0;if(dist(u,target)-edge<=effectiveRange(u,target)+.15)fire(u,target,salvo.force,true);}
function fire(from,target,force=false,burst=false){const drill=from.kind==='unit'?Drill.shot(state,from,target):PLAIN_SHOT;if(drill.pierce&&from.team===0)crewEvent('lost',from);const tubes=burst?null:Drill.volley(from),pierce=drill.pierce||!burst&&Arms.steady(state,from);from.recoil=1;from.attackAt=state.time;window.AshFeel?.fired(state,from,nearScreen,target);const muzzle=Motion.muzzle(from,target);const cfg=from.kind==='building'?B[from.type]:U[from.type],isRocket=from.type==='rocket',isArt=from.type==='artillery';const cfgDamage=cfg.damage*(from.team===0&&state.tech?.weapons?1.25:1)*(1+[0,.14,.32][from.rank||0])*(1+Depth.HIGH.damage*Motion.advantage(from,target))*(burst?1:from.laneScale=Depth.shot(state,from,target,openTile))*(burst?from.laneScale??1:1)*(Doctrine.salvo(from.type,from.army||Doctrine.side(from.team,faction))?.5:1)*(pierce&&!drill.pierce?Arms.AIM.bonus:1)*drill.k*Drill.share(from.type)*(Blaze.veiled(state,from,target)?.55:1);from.shots=(from.shots||0)+1;if(!burst&&Doctrine.salvo(from.type,from.army||Doctrine.side(from.team,faction)))from.salvo={timer:.17,target:target.id||null,x:target.x,y:target.y,force};
 if(tubes)from.salvo={timer:tubes.gap,gap:tubes.gap,pause:tubes.pause??tubes.gap,half:tubes.half??0,left:tubes.n-1,target:target.id||null,x:target.x,y:target.y,force};
 if(from.type==='coil'||from.type==='hover'||from.type==='surge'){const pulse=from.type!=='surge'&&Spear.pulse(from,target);damage(target,cfgDamage,from);if(visible(target))Burst.energy(state,target,from,pulse);if(pulse){state.effects.push({kind:'pulsehit',x:target.x,y:target.y,army:from.army||Doctrine.side(from.team,faction),life:.6,max:.6});if(from.team===0)acknowledgeSpecial('spearhead.special.pulse.hit');}if(from.type==='coil'&&from.team===0&&state.tech?.capacitors&&target.kind==='unit')target.stunned=Math.max(target.stunned||0,.9);state.effects.push({kind:from.type==='coil'?'lightning':'plasma',x:from.x,y:from.y,tx:target.x,ty:target.y,life:.35,max:.35,pulse,army:from.army||Doctrine.side(from.team,faction),air:!!U[target.type]?.flying});battleCue(pulse?'pulse':'plasma',from,.8);if(pulse)window.AshFeel?.shake(1.7*nearScreen(target.x,target.y));return;}
 state.projectiles.push(Motion.create(from,target,muzzle,{army:from.army||Doctrine.side(from.team,faction),damage:cfgDamage,splash:cfg.splash||.5,pierce,press:drill.press,mark:drill.mark,spread:Drill.spread(from.type),fromAir:!!U[from.type]?.flying,toAir:!!U[target.type]?.flying,force}));
 const direction=flat(target.x-from.x,target.y-from.y),gun=from.kind==='building',angle=Math.atan2(direction.y,direction.x),barrel=gun?AshBuildings.muzzle(armyIndex(artTeam(from.team)),angle):null;if(gun)AshBuildings.aim(from,Math.atan2(direction.y*2,direction.x),animationTime);state.effects.push({kind:'muzzle',x:from.x,y:from.y,weapon:from.type,team:artTeam(from.team),army:from.army||Doctrine.side(from.team,faction),angle,height:gun?barrel.height:U[from.type].flying?57:U[from.type].producer==='barracks'?13:25,offset:gun?barrel.offset:U[from.type].producer==='barracks'?7:24,...(muzzle||{}),life:.24,max:.24});fireSound(from);if(VOLLEY_GUNS.has(from.type)&&visible(from))recordVolley(from);
}
function damage(e,amount,from,raw=false,shot=null){if(!e||e.hp<=0||e.landing>state.time||e.kind==='node'||e.kind==='ground')return;if(e.echoTower&&!state.mission?.echo?.phase)return;if(e.opReserve&&!e.opReleased){e.opReleased=true;e.hold=false;}const priorHp=e.hp,armour=raw?null:Arms.strike(state,e,from,shot),guard=raw?1:Drill.shield(state,e,from,shot,amount,drillApi),scale=raw?1:Field.multiplier(from?.type,e)*Spear.incomingScale(e,from)*armour.scale*Depth.hurt(state,e,from)*guard,a=amount*scale;if(guard<1&&from&&a>0)bagged(e,from);if(state.lesson)Lesson.hurt(state,e,from,a,guard,armour?.tag,!!shot?.round?.pierce);let tag=armour?.tag;e.hp-=a;if(!raw){e.hit=.18;if(from?.id!=null)e.lastFrom=from.id}Front.hurt(state,e,a);if(shot?.round?.mark)Drill.mark(state,e,from,drillApi);if(!raw&&shot&&Arms.ignite(state,e,from,a)&&visible(e)){state.effects.push({kind:'ignite',x:e.x,y:e.y,life:.6,max:.6,seed:e.id});battleCue('ignite',e,.9);if(e.team===0)crewEvent('burning',e);else if(from?.team===0)crewEvent('setfire',entity(from.id))}if(!raw&&visible(e))window.AshFeel?.hit(state,e,a,Spear.incomingScale(e,from)<1,nearScreen,from);if(e.team===0&&e.kind==='unit'&&e.hp>0&&state.time-(fieldState().underFireAt??-20)>14&&from?.team===1){fieldState().underFireAt=state.time;acknowledge('underfire',e.type,true);}const critical=e.kind==='unit'&&U[e.type]?.producer!=='barracks'&&e.hp>0&&e.hp<e.maxHp*.3&&priorHp>=e.maxHp*.3;if(a>=12&&e.kind==='unit'&&U[e.type]?.producer!=='barracks'&&e.hp>0&&visible(e)){const d=from?flat(e.x-from.x,e.y-from.y):{x:0,y:1};e.hitAngle=Math.atan2(d.y,d.x);e.hitKick=Math.min(1,a/90);state.effects.push({kind:'armorhit',x:e.x,y:e.y,angle:e.hitAngle,army:e.army,life:.4,max:.4,critical,tag:!critical&&(e.team===0||from?.team===0)&&state.time-(e.tagAt??-9)>1.5?tag:null,rear:tag==='rear',blocked:tag==='bounce'||Spear.incomingScale(e,from)<1});if(tag&&tag!=='side'&&tag!=='cover')e.tagAt=state.time;battleCue(tag==='bounce'||Spear.incomingScale(e,from)<1?'ricochet':'metal',e,tag==='bounce'?.8:.5);}if(critical)crewEvent('hurt',e);else if(tag==='bounce'&&e.team===0&&Roster.is(e,'tank'))crewEvent('plate',e);else if(a>=45&&from?.team===0&&(tag==='pierce'||tag==='rear')&&!Arms.foot(e.type))crewEvent('pierced',entity(from.id));if(critical&&e.team===0&&selected.has(e.id)&&state.time-(fieldState().criticalAt??-10)>8){fieldState().criticalAt=state.time;alertMsg(T('spearhead.critical.alert',{name:U[e.type].name}),true);}if(e.team===0)state.lastEvent={x:e.x,y:e.y,time:state.time};if(from?.team===0&&e.team===1||from?.team===1&&e.team===0)fieldMark('engagement');if(e.team===0&&e.type==='harvester'&&e.hp>0&&state.time-(fieldState().harvesterAlertAt??-30)>18){fieldState().harvesterAlertAt=state.time;alertMsg(T('polish.harvester.attack'),true);Herald.report('hauler');log(T('polish.harvester.attack'),'warning');}if(e.hp>0){if(e.team===0&&e.kind==='building'&&state.time-(state.lastAttackAlert||-20)>14){state.lastAttackAlert=state.time;alertMsg(T("game.122"),true);Herald.report('base');log(T("game.123"),'warning');}return;}
 e.hp=0;const disrupted=Iron.loss(state,e);if(disrupted&&(e.team===0||visible(e)))log(disrupted,e.team===0?'warning':'success');ScorchPacks.emit('loss',{type:e.type,id:e.id,time:state.time,x:e.x,y:e.y,team:e.team});Front.loss(state,e,frontApi);Adversary.loss(state,e,frontApi);Bastion.loss(state,e);Crews.fallen(state,e,frontApi,data(e).name);if(Depth.fallen(state,e)&&e.team===0&&e.crew!=null)Herald.report('crew');if(from?.kind==='unit'&&from.team!==e.team){Crews.scored(state,from);from.xp=(from.xp||0)+(e.kind==='building'?110:30+(U[e.type]?.cost||100)/10);const rank=from.xp>=280?2:from.xp>=100?1:0;if(rank>(from.rank||0)){from.rank=rank;if(from.team===0){Herald.report('veteran');const crew=Crews.promoted(state,from);log((crew?crew+' · ':'')+data(from).name+': '+(rank===2?T("game.124"):T("game.125")),'success');state.effects.push({kind:'rank',x:from.x,y:from.y,life:1.5,max:1.5});}}}state.decals.push({x:e.x,y:e.y,type:e.type,team:e.team,angle:e.angle,army:e.army,wreckSeed:e.id,kind:e.kind,life:120,fallen:state.time,...e.kind==='unit'&&Arms.foot(e.type)?Arms.fling(state,e,from,shot,amount,openTile):null,span:e.kind==='building'?B[e.type].size:1});Salvage.bind(state.decals.at(-1),e,from,state);if(state.decals.length>280)state.decals.shift();const size=e.kind==='building'?B[e.type].size:1;const infantry=e.kind==='unit'&&U[e.type].producer==='barracks',duration=e.kind==='building'?2.2:infantry?.55:1.65;if(infantry){if(raw||shot?.splash)state.effects.push({kind:'dust',x:e.x,y:e.y,life:.6,max:.6,amount:.3,seed:e.id})}else if(visible(e)&&nearScreen(e.x,e.y)>0)Burst.loss(state,e,size,renderEngine);if(!infantry&&!U[e.type]?.flying)stampScar(e.kind==='building'?'rubble':'burn',e.x,e.y,e.kind==='building'?size*.8:(Doctrine.mass(e.type)>=5.5?1.15:.9));if(visible(e)){window.AshFeel?.death(state,{...e,army:e.army||Doctrine.side(e.team,faction)},{size,infantry,building:e.kind==='building',air:!!U[e.type]?.flying},nearScreen,feelSound);const call=window.AshFeel?.kill(state,e,from,nearScreen);if(call)acknowledge('kill.'+call,null,true);}
 if(e.team===0&&!e.convoy&&(e.type==='harvester'||e.kind==='building')){fieldState().lastLoss={x:e.x,y:e.y,at:state.time};if(e.type==='harvester'){Herald.report('lost');alertMsg(T('polish.harvester.lost'),true);log(T('polish.harvester.lost'),'warning');}}if(visible(e)&&U[e.type]?.producer!=='barracks'){if(state.time-(fieldState().impactAt??-1)>.12){fieldState().impactAt=state.time;}}selected.delete(e.id);if(e.team===1)state.kills++;else state.lost++;if(e.kind==='building'){Herald.report(e.team===0?'razed':'kill');rebuildBlocked();renderCards();log((e.team===0?T("game.126"):T("game.127"))+B[e.type].name.toLowerCase(),e.team===0?'warning':'success');if(e.type==='hq'&&!state.classic&&!state.mission)finish(e.team===1);}
}
// What the states of infantry and the fire on the ground may ask of the game.
// A parapet that holds is seen and heard, four times a second at most. The memory lives outside the battle.
const bagAt=new WeakMap();
function bagged(e,from){if(!visible(e)||state.time-(bagAt.get(e)??-9)<.24||!Drill.dug(e)||from.x==null)return;bagAt.set(e,state.time);const d=flat(from.x-e.x,from.y-e.y),l=Math.hypot(d.x,d.y)||1;state.effects.push({kind:'bags',x:e.x,y:e.y,dx:d.x/l,dy:d.y/l,life:.45,max:.45,seed:e.id+Math.round(state.time*10)%17});battleCue('bags',e,.8)}
const drillApi={entity,damage,visible,size:b=>B[b.type].size,open:openTile,move:(u,to,dt)=>moveUnit(u,to,dt),range:u=>u.range*Drill.range(u),credits:()=>state.credits,pay(n){state.credits=Math.max(0,state.credits-n)},power:t=>powerInfo(t).ok,
 reach(u,o){const t=o.target?entity(o.target):o;if(!t||!Number.isFinite(t.x))return true;return dist(u,t)-(t.kind==='building'?B[t.type].size*.45:0)<=effectiveRange(u,t)},
 throw(u,t,hurt){const m=Motion.muzzle(u,t);state.projectiles.push({...Motion.create(u,t,{...m,height:m.height+6},{army:u.army,damage:hurt,splash:.95,big:u.type==='torch',fromAir:false,toAir:false,force:false,press:1.5},'grenade')})},
 cue:(kind,at,k=1)=>drillCue(kind,at,k),say:(kind,at)=>drillSay(kind,at)};
const armsApi={damage,entity,clash(a,b,k){if(!visible(a)&&!visible(b))return;const x=(a.x+b.x)/2,y=(a.y+b.y)/2,d=flat(b.x-a.x,b.y-a.y);state.effects.push({kind:'armorhit',x,y,angle:Math.atan2(d.y,d.x),army:b.army,life:.4,max:.4});battleCue('clash',{x,y,team:b.team},Math.min(1,.5+k*.2));window.AshFeel?.shake(1.1*k*nearScreen(x,y));}};
const depthApi={power:powerInfo,supply(level,pct){Herald.report(level>1?'dry':'supply');log(Echo.L(`Запаси ${pct}%. Перезаряджання й заводи повільніші. Відновіть збирачів та енергію.`,`Stocks at ${pct}%. Reloads and factories are slower. Restore harvesters and power.`,`Запасы ${pct}%. Перезарядка и заводы медленнее. Восстановите сборщики и энергию.`),'warning')},lesson(){log(Echo.L('Перші машини закривають вогонь іншим. Розосередьте їх ('+Access.label('x')+'), розділіть загін або займіть висоту.','The front hulls block fire for the rest. Spread them ('+Access.label('x')+'), split the squad or take high ground.','Передние машины закрывают огонь остальным. Рассредоточьте их ('+Access.label('x')+'), разделите отряд или займите высоту.'),'warning')}};
const clutterApi={damage,size:b=>B[b.type].size,
 crack(e,kind,x,y){if(!litGround(x,y)||nearScreen(x,y)<=0)return;state.effects.push({kind:'dust',x,y,life:.8,max:.8,amount:kind==='timber'?.55:.28,seed:e.i});battleCue(kind==='timber'?'timber':'tink',{x,y},kind==='timber'?.6:.25);},
 boom(x,y){stampScar('burn',x,y,1.3);Iron.impact(state,x,y);if(!litGround(x,y))return;Burst.hit(state,{x,y,scale:1.75,type:'shell',tx:x,ty:y},{above:6,where:'ground',dx:0,dy:1},renderEngine);battleCue('explosion',{x,y,size:1.7},.9);window.AshFeel?.shake(4*nearScreen(x,y));}};
const wallIndex=new Map();
const physicalAPI={entity,damage,air:e=>!!U[e.type]?.flying,size:e=>B[e.type].size,wall:(x,y)=>wallIndex.get(at(Math.round(x),Math.round(y)))};
function tickProjectiles(dt){
 if(!state.projectiles.length)return;
 let keep=0;
 for(const p of state.projectiles){
  const event=Motion.move(state,p,dt,physicalAPI);
  if(!event){state.projectiles[keep++]=p;continue}
  Motion.apply(state,p,event,physicalAPI);Drill.landed(state,p,drillApi);
  const shell=p.type==='shell',k=p.scale??(shell?1.3:.74),ground=event.where==='ground'||event.where==='ridge';
  if(shell&&!p.toAir&&!p.short)Iron.impact(state,p.x,p.y);
  if(!p.toAir){if(p.short)Clutter.nick(state,p.x,p.y,p,clutterApi);else Clutter.blast(state,p.x,p.y,shell?1.45:.85,p,clutterApi);}
  if(!p.toAir&&!p.short&&(shell||ground&&hash(p.source,Math.round(state.time*30))<.42))stampScar('crater',p.x,p.y,shell?1.04:.58);
  if(!feelVisible(p))continue;
  if(nearScreen(p.x,p.y)>0){
   Burst.hit(state,p,event,renderEngine);
   if(!p.short)window.AshFeel?.shake((shell?2.6:.7)*k*nearScreen(p.x,p.y));
  }
  if(p.short){if(event.hit&&event.where!=='soft')battleCue('tink',p,.4)}
  else battleCue(shell?'explosion':'small',{x:p.x,y:p.y,team:p.team,army:p.army,size:k},.68);
 }
 state.projectiles.length=keep
}
// Field command considers only contacts reported by friendly observers.
function coordinateEnemy(){
 const troops=[],contacts=[],posts=[],grid=new Map(),hard=state.difficulty==='hard';
 for(const list of [state.units,state.buildings])for(const e of list){
  if(e.hp<=0||e.evacuated)continue;
  if(!e.team){if(!e.masked)contacts.push(e);continue}
  if(e.team!==1)continue;
  const key=(e.x>>4)+64*(e.y>>4);
  if(!grid.has(key))grid.set(key,[]);grid.get(key).push(e);
  if(e.kind==='building'){if(['factory','hq','radar','power'].includes(e.type))posts.push(e)}
  else if(U[e.type].damage&&!e.convoy&&!e.eye&&!planted(e)&&!e.stunned)troops.push(e);
 }
 const observed=contacts.filter(e=>{
  const k=(e.x>>4)+64*(e.y>>4);
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const cell=grid.get(k+i+64*j);if(!cell)continue;
   for(const v of cell)if(dist(e,v)<(v.kind==='unit'?U[v.type]:B[v.type]).sight+(v.kind==='unit'&&!U[v.type].flying?Math.max(0,Ridge.height(v.x,v.y))/24:0))return true;
  }
  return false;
 });
 const now=state.time,doctrine=state.difficulty==='easy'?2.5:hard?.82:1.4;
 const stats=state.ordersAI??={};
 function send(u,t,kind,role,lock){
  const p=nearestFree(t.x,t.y,u);
  if(!p||dist(u,p)<.6)return false;
  u.hold=false;u.order={kind,...p};u.navRequest=null;u.repath=0;u.path=[];u.target=null;
  u.tactic=role;u.busyUntil=now+lock;
  stats[role]=(stats[role]||0)+1;return true;
 }
 const threat=observed.find(e=>e.kind==='unit'&&posts.some(b=>dist(e,b)<10));
 const assigned=new Map();let reserve=0;
 for(const u of troops){
  if(now<(u.busyUntil||0))continue;
  let target=null,best=-Infinity;
  for(const t of observed){
   const d=dist(u,t);if(d>Math.max(11,u.range+1)||!canHit(u,t))continue;
   const priority=Roster.is(t,'artillery')||t.type==='sapphire'?4:t.type==='rocket'&&['mech','tank'].includes(Roster.of(u.type))?3:t.type==='engineer'?2:t.type==='harvester'?1:0;
   const score=(d<=effectiveRange(u,t)?5:0)+priority+3*(1-t.hp/t.maxHp)-d*.52-2*Math.max(0,(assigned.get(t.id)||0)-2);
   if(score>best){target=t;best=score}
  }
  const base=posts.reduce((p,b)=>!p||dist(u,b)<dist(u,p)?b:p,null)||u.post;
  if(target&&u.hp/u.maxHp<(u.skirmisher?.48:.29)&&now>(u.regroupAt||0)){
   const a=base&&dist(base,u)>4?base:{x:u.x+(u.x-target.x)*.9,y:u.y+(u.y-target.y)*.9};
   if(send(u,a,'move','withdraw',4)){u.regroupAt=now+17;continue}
  }
  if(!target){
   if(threat&&reserve<3&&dist(u,threat)<20&&send(u,threat,'attackmove','reinforce',5)){reserve++;continue}
   if(u.post&&!u.order&&dist(u,u.post)>5)send(u,u.post,'attackmove','return',4);
   if(u.tactic==='focus'&&u.target){u.target=null;u.trackTarget=null}
   continue;
  }
  const d=dist(u,target)||.1,dx=(target.x-u.x)/d,dy=(target.y-u.y)/d;
  if(Roster.is(u,'artillery')){
   const close=observed.reduce((a,b)=>b.kind==='unit'&&dist(u,b)<dist(u,a)?b:a,target);
   const gap=dist(close,u);
   if(gap<4.5&&send(u,{x:u.x+3*(u.x-close.x)/(gap||1),y:u.y+3*(u.y-close.y)/(gap||1)},'move','kite',3))continue;
  }
  // In skirmishes, move a gun to a reachable local crest only outside firing range.
  // Never divert a convoy escort or scripted guard away from its campaign post.
  if(!state.mission&&(Roster.is(u,'artillery')||state.difficulty!=='easy'&&(Roster.is(u,'tank')||u.type==='mech'||u.type==='rocket')&&(hard||u.id%2===0))&&d>effectiveRange(u,target)&&now>=(u.crestAt||0)){
   u.crestAt=now+(Roster.is(u,'artillery')?11:16);
   const h=Ridge.height(u.x,u.y);let spot=null,best=6;
   for(const wing of [0,1.6,-1.6,3,-3]){
    const x=Math.round(u.x+2*dx-dy*wing),y=Math.round(u.y+2*dy+dx*wing);
    if(!openTile(x,y)||!clearStep(u,Math.round((x+u.x)/2),Math.round((y+u.y)/2)))continue;
    const p={x,y,type:u.type},gain=Ridge.height(x,y)-h-Math.abs(wing);
    if(gain>best&&dist(p,target)<effectiveRange(u,target)+.45){spot=p;best=gain}
   }
   if(spot&&send(u,spot,'attackmove','crest',3.4))continue;
  }
  if((Roster.is(u,'scout')||u.type==='hover')&&d>u.range&&now>=(u.flankAt||0)){
   const side=u.id%2?1:-1;
   if(send(u,{x:target.x-2*dx-side*3*dy,y:target.y-2*dy+side*3*dx},'move','flank',2.5)){u.flankAt=now+12;continue}
  }
  if(d>u.range&&Roster.is(u,'tank')){
   const gun=troops.find(v=>Roster.is(v,'artillery')&&dist(u,v)<5&&dist(target,v)<10);
   if(gun&&send(u,{x:gun.x+dx*3,y:gun.y+dy*3},'attackmove','screen',3))continue;
  }
  assigned.set(target.id,1+(assigned.get(target.id)||0));
  if(u.order?.kind==='move'||u.order?.kind==='attack')u.order=null;
  u.target=target.id;u.hold=false;u.tactic='focus';u.scan=doctrine;u.busyUntil=now+doctrine*.75;
  stats.focus=(stats.focus||0)+1;
  if(target.type==='harvester'&&Adversary.sees(state))state.raidIntel={x:target.x,y:target.y,at:now};
 }
 if(state.raidIntel&&now-state.raidIntel.at>25)state.raidIntel=null;
}
function enemyTactics(dt){
 if(state.mission&&!state.mission.echo?.third)return;
 state.tacticalClock=(state.tacticalClock||0)-dt;
 if(state.tacticalClock>0)return;
 state.tacticalClock=(state.difficulty==='easy'?1.25:state.difficulty==='hard'?.6:.85)*(state.mission||Adversary.sees(state)?1:1.9);
 // A shaken command directs nobody: every crew fights for itself.
 if(!Adversary.shaken(state))coordinateEnemy();
}
function enemyAI(dt){if(state.mission?.watch)return;if(Adversary.active(state)){Adversary.tick(state,dt,frontApi);Bastion.tick(state,dt,frontApi);Ops.shelling(state,echoApi,dt);if(state.time>=state.nextWave)Adversary.wave(state,frontApi);return;}if(campaignInfo()?.type==='capture')return;
 // When the command objective is complete, the rear garrison defends its sector.
 if(state.mission?.id==='zero_protocol'&&state.mission.frontline?.phase===1&&state.difficulty!=='hard')return;
 if(state.time<state.nextWave)return;state.wave++;const scale={easy:.72,normal:1,hard:1.35}[state.difficulty],playerBase=state.buildings.find(b=>b.team===0&&b.type==='hq')||state.buildings.find(b=>b.team===0&&b.hp>0)||state.units.find(u=>u.team===0&&u.type==='mcv'&&u.hp>0);if(!playerBase)return;const enemyHas=type=>state.buildings.some(b=>b.team===1&&b.type===type&&b.hp>0),pool=[];if(enemyHas('barracks'))pool.push('rifle','rifle','rocket');if(enemyHas('factory')){pool.push('tank','tank','scout');if(enemyHas('radar'))pool.push('artillery');if(state.wave>=3&&enemyHas('lab'))pool.push('mech','hover');}if(state.wave>=4&&enemyHas('airfield'))pool.push('gunship');pool.push(...Adversary.own(state,enemyHas));const amount=Math.min(10,Math.round((3+state.wave*.7)*scale));for(let i=0;i<amount&&pool.length;i++){const type=pool[Math.floor(rng()*pool.length)],cost=U[type].cost*.85,producer=state.buildings.find(b=>b.team===1&&b.hp>0&&b.type===U[type].producer);if(!producer||state.enemyReserve<cost)continue;const p=nearestFree(producer.x-3+rng()*3,producer.y+4+rng()*2);if(!p)continue;state.enemyReserve-=cost;addUnit(type,1,p.x,p.y);}const attackers=state.units.filter(u=>u.team===1&&u.type!=='harvester'&&u.hp>0&&(!u.opReserve||u.opReleased)&&!u.opGarrison),relay=state.nodes.find(n=>n.owner===0);const raiders=state.mission?[]:attackers.filter(u=>['scout','hover'].includes(Roster.of(u.type))&&!(u.retreatUntil>state.time)).slice(0,2);attackers.forEach((u,i)=>{if(u.retreatUntil>state.time||u.busyUntil>state.time)return;const raid=state.wave>=2&&raiders.includes(u)&&state.raidIntel;const target=raid||(relay&&state.wave%2===0&&i<3?relay:playerBase);u.order={kind:'attackmove',x:target.x,y:target.y};u.tactic=raid?'raid':'assault';u.hold=false;u.path=[];u.repath=0;});Director.wave(state,attackers);state.nextWave=state.time+(state.mission?.steel?{easy:135,normal:110,hard:78}[state.difficulty]:{easy:105,normal:82,hard:58}[state.difficulty])*frontApi.slowdown();if(campaignInfo()?.type==='defend')state.nextWave=state.time+({easy:42,normal:32,hard:25}[state.difficulty]);if(attackers.length){alertMsg(T("game.128")+state.wave,true);Herald.report('wave');log(T("game.129"),'warning');interceptCall('wave');}else state.nextWave=state.time+60;
}
function victoryMoment(){const m=state.mission,breakthrough=m&&campaignInfo()?.type==='breakthrough',recent=m?._targetDownAt!=null&&state.time-m._targetDownAt<1.6;window.AshFeel?.flashScreen(.2,'255,226,170');if(!recent){window.AshFeel?.shake(3.6);beep('horn');acknowledge(breakthrough?'breakthrough':'victory',null,true);}}
function watchMissionTarget(){const m=state.mission;if(!m||m.target==null||m._targetDownAt!=null)return;const t=entity(m.target);if(campaignInfo()?.type==='capture'&&(!t||t.hp<=0))return;if(t&&t.hp>0&&t.team!==0)return;m._targetDownAt=state.time;const pos=t||m._targetPos;window.AshFeel?.shake(4.4);window.AshFeel?.flashScreen(.18,'255,200,140');beep('horn');if(pos){state.effects.push({kind:'dustwave',x:pos.x,y:pos.y,life:2.2,max:2.2,size:1.6});}acknowledge(campaignInfo()?.type==='breakthrough'?'breakthrough':'objective',null,true);}
function tick(dt){if(state.over||state.mission?.watch?.offer)return;state.time+=dt;Burst.tick(state,dt);enemyTactics(dt);if(state.mission&&state.mission.target!=null){const t=entity(state.mission.target);if(t)state.mission._targetPos={x:t.x,y:t.y};}tickClassic(dt);tickExpansion(dt);if(state.strikeCooldown>0){state.strikeCooldown=Math.max(0,state.strikeCooldown-dt);if(!state.strikeCooldown&&has('radar'))Herald.report('strike')}state.weather-=dt;if(state.weather<0){state.weatherActive=22;state.weather=190;alertMsg(T("game.130"),true);Herald.report('storm');log(T("game.131"),'warning');}state.weatherActive=Math.max(0,state.weatherActive-dt);processQueues(dt);window.AshIndustrial?.tick(state,dt,powerInfo);window.ScorchFoundry?.tick(state,dt,{power:t=>powerInfo(t).ok,job:b=>{if(b.team!==0)return null;const primary=ownBuildings('factory');if(b!==(primary.find(x=>x.primary)||primary[0]))return null;return state.unitQueue.find(q=>U[q.type]?.producer==='factory');}});stepMobility(dt);Arms.tick(state,dt,armsApi);Depth.tick(state,dt,depthApi);Clutter.tick(state,clutterApi);Blaze.tick(state,dt,drillApi);Drill.tick(state,dt,drillApi);Crews.christen(state,dt);const grids=[];for(const b of state.buildings){if(b.hit)b.hit=Math.max(0,b.hit-dt);if(!['turret','coil'].includes(b.type)||b.hp<=0||b.stunned>0)continue;const grid=b.offGrid?OWN_POWER:grids[b.team]??=powerInfo(b.team);if(grid.dark||!grid.supply&&!grid.ok||b.type==='coil'&&grid.share<.5)continue;b.cooldown-=dt*grid.ratio;if(b.cooldown<=0){const target=findTarget({...b,range:B[b.type].range});if(target&&dist(b,target)<effectiveRange(b,target,B[b.type].range)){fire(b,target);b.cooldown=B[b.type].reload*Depth.reload(state,b);}}}
 tickProjectiles(dt);tickVisuals(dt);enemyAI(dt);tickCampaign(dt);if(state.mission?.frontline&&!state.over)Moments.tick(state,dt,momentApi);if(state.lesson&&!state.over)Lesson.tick(state,lessonApi);if(state.skirmish&&!state.over)Skirmish.tick(state,dt,skirmishApi);if(state.foothold&&!state.over)Corridor.tick(state,dt,frontApi);if(state.over)return;Front.tick(state,dt,frontApi);Incidents.tick(state,dt,incidentApi);watchMissionTarget();state.units=state.units.filter(u=>u.hp>0);state.buildings=state.buildings.filter(b=>b.hp>0);for(const u of state.units)if(u.hit)u.hit=Math.max(0,u.hit-dt);visionTimer-=dt;if(visionTimer<=0){updateVision();visionTimer=.35;}
 for(const e of state.effects){e.life-=dt;if(e.kind==='debris'){e.x+=e.vx*dt;e.y+=e.vy*dt;}}window.AshFeel?.tick(state,dt,feelApi);state.effects=state.effects.filter(e=>e.life>0);if(state.effects.length>450)state.effects=state.effects.slice(-450);for(const l of state.logs)l.life-=dt;const old=state.logs.length;state.logs=state.logs.filter(l=>l.life>0);if(old!==state.logs.length)renderLogs();if(state.time-(state.lastAutosave||0)>45){state.lastAutosave=state.time;saveGame(true);}
}
function finish(won){lens.close();hideRadio();if(state.over)return;Corridor.bank(state,won);Herald.report(won?'won':'failed');$('chronicle').replaceChildren(...[Signals.chronicle(state,fmtTime)].filter(Boolean));state.audioWon=won;ScorchPacks.emit('finish',{won,time:state.time,id:state.mission?.id||'skirmish'});if(won)victoryMoment();$('resultModal').classList.toggle('victory-reveal',!!won&&!renderEngine?.reducedMotion);state.over=true;state.paused=true;placement=null;$('placementHint').hidden=true;$('resultEyebrow').textContent=won?T("game.132"):T("game.133");$('resultTitle').textContent=won?T("game.134"):T("game.135");$('resultText').textContent=won?T("game.136"):T("game.137");$('resultStats').innerHTML='<div><b>'+fmtTime(state.time)+T("game.138")+state.kills+T("game.139")+Math.round(state.earned).toLocaleString(window.AshI18n.numberLocale)+T("game.140");$('resultModal').hidden=false;applyCampaignResult(won);const road=Corridor.card(state,won),old=document.querySelector('.corridor-card');if(old)old.remove();if(road){$('chronicle').before(road.node);Herald.story(road.text,'after')}if(won)Crews.bank(state);const roll=Crews.card(state,t=>U[t]?.name||t);if(roll)$('chronicle').append(roll);$('missionGrade').replaceChildren(...(won&&state.mission&&!state.mission.watch?[Stage.card(state,state.mission.id,state.mission.index,fmtTime)]:[]));if(won&&state.frontier?.claimed?.length){$('resultText').textContent+=' '+T('frontier.debrief');const p=document.createElement('p');p.textContent=T('frontier.archive.count',{count:state.frontier.claimed.length});$('resultStats').appendChild(p);}renderFieldDebrief();$('fieldGuide').hidden=true;beep(won?'victory':'alert');gameOverUI(won);if(won)try{localStorage.removeItem(SAVE_KEY);localStorage.removeItem(BACKUP_KEY);}catch{};}
function stampScar(kind,x,y,size){const s=window.ScorchAftermath?.record(state,kind,x,y,size);if(s&&terrain){renderEngine?.dirty();const c=terrain.getContext('2d');c.save();c.setTransform(1,0,0,1,ORIGIN_X,ORIGIN_Y);window.ScorchAftermath.draw(c,s,iso);c.restore();}}
// Everything paved on this map: authored routes with their half width, and concrete aprons.
function groundPlan(watch,works){
 const routes=[],pads=[],add=(line,half,passes)=>routes.push({line:Ground.smooth(line,passes),half});
 const land=Lands.of(state);if(land&&!land.core)return {routes:land.roads.map(r=>({line:Ground.smooth(r[1]),half:r[0]*.74})),pads:land.field&&!state.mission?[[9,34,8.6,7.8],[36+land.field.offset[0],9+land.field.offset[1],7.8,8.8]]:land.pads||[],tint:campaignInfo()?.tint};
 if(!watch&&!works)add([[7,36],[39,4]],1,0);
 if(works){add([[13,35],[18,31],[21,26],[26,21],[30,16]],1);add([[8,29],[14,29],[18,31]],.7);add([[31,10],[31,18],[28,20]],.7);pads.push([11,32,13,14],[31,14,12,12])}
 if(state.frontier){for(const r of Frontier.routes)add(r,.85);for(const [x,y] of Frontier.pads)pads.push([x,y,3.6,3.6])}
 if(N>=80&&!watch){for(const r of ScorchTheatre.routes)add(r,1.35);for(const [x,y] of ScorchTheatre.yards)pads.push([x+.3,y+.5,4.8,5.2]);if(!state.mission)add([[59,9],[66,19],[68,27]],1.35)}
 if(N>=104&&!watch)for(const r of Ridge.routes)add(r,1.3);
 if(!watch&&!works){const o=land?.field&&!state.mission?land.field.offset:[0,0];pads.push([9,34,8.6,7.8],[36+o[0],9+o[1],7.8,8.8])}
 return {routes,pads,tint:campaignInfo()?.tint}
}
function renderTerrain(){renderEngine?.dirty();const stoneLook=airOf();if(state.started&&state.time===0)ScorchPacks.emit('start',{id:state.mission?.id||'skirmish',map:N});FieldCache.reset();Ridge.build(state);const iso=flat;terrain??=document.createElement('canvas');if(terrain.width!==MAP_W)terrain.width=MAP_W;if(terrain.height!==MAP_H)terrain.height=MAP_H;const c=terrain.getContext('2d',{willReadFrequently:true});c.setTransform(1,0,0,1,0,0);c.fillStyle='#18251a';c.fillRect(0,0,MAP_W,MAP_H);c.translate(ORIGIN_X,ORIGIN_Y);Optics.survey(c);Cliffs.survey(state);const watch=!!state.mission?.watch,works=state.mission?.id===window.AshOperation?.id;if(!Ground.paint(c,state,groundPlan(watch,works))){window.AshMaterials.terrain(c,N,TW,TH);renderMissionGround(c);}if(watch)AshIndustrial.depot(c);else window.AshIndustrial?.terrain(c,works);Battlefield.terrain(c,state,N);Battlefield.landmarks(c,state);window.ScorchAftermath?.replay(c,state,iso);
 const cliffs=Cliffs.paint(c,state,stoneLook);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const p=iso(x,y);
 if(state.tiles[at(x,y)]===1&&Cliffs.kind(x,y)!==1&&!window.ScorchRemnants?.covers(state,x,y)){c.save();c.translate(p.x,p.y);const ruin=Math.min(x,y,N-1-x,N-1-y)>3&&Battlefield.ruin(c,x,y,hash(x,y,9));c.restore();if(ruin)continue;if(window.AshProps?.ready){c.save();c.translate(p.x,p.y);if(hash(x,y,18)>.9&&Math.min(x,y,N-1-x,N-1-y)<2)window.AshProps.tree(c,hash(x,y,4));else if(!cliffs)Geometry.rock(c,hash(x,y,4),stoneLook);c.restore();}else if(window.AshArt){c.save();c.translate(p.x,p.y);window.AshArt.rock(c,x,y,hash(x,y,4));c.restore();}else{const z=10+hash(x,y,4)*21;block(c,x,y,.8,.88,0,z,'#6d7656','#414e36','#293e2a','#84916b44');}}
 }
 window.ScorchTheatre?.paint(c,state);
 window.ScorchRemnants?.ground(c,state);Ridge.roads(c);Ridge.lips(c,state);c.restore();Ridge.bake(c,ORIGIN_X,ORIGIN_Y);Optics.terrain({n:N,ox:ORIGIN_X,oy:ORIGIN_Y,w:MAP_W,h:MAP_H,theatre:state.theatre,quality:renderEngine?.resolvedQuality,canvas,started:!!state.started});if(state.mission?.watch){c.save();c.setTransform(1,0,0,1,ORIGIN_X,ORIGIN_Y);Yard.service(c);c.restore()}fogCanvas??=document.createElement('canvas');const fw=Math.ceil(MAP_W/8),fh=Math.ceil(MAP_H/8);if(fogCanvas.width!==fw)fogCanvas.width=fw;if(fogCanvas.height!==fh)fogCanvas.height=fh;noise??=document.createElement('canvas');noise.width=120;noise.height=120;const ng=noise.getContext('2d');for(let i=0;i<280;i++){ng.fillStyle=i%2?'#ffffff08':'#0000000a';ng.fillRect(hash(i,0)*120,hash(i,1)*120,1,1);}
}
function renderFog(){FieldCache.veil()}

function crystalArt(c,k,amount,t){if(Clutter.gem(c,k,amount)||Geometry.gem(c,k,amount))return;if(window.AshProps?.crystal(c,k,amount))return;if(window.AshArt){window.AshArt.crystal(c,k,amount,t);return;}if(amount<=0)return;const s=clamp(amount/1000,.3,1.15);c.save();c.scale(s,s);ellipse(c,1,2,19,7,'#092b1b6b');for(let j=0;j<4;j++){const x=(hash(Math.floor(k*1000),j)-.5)*23,y=(hash(j,Math.floor(k*1000))-.5)*10,h=7+hash(j,12+k*100)*13,w=3+hash(j,9)*4;poly(c,[[x,y+1],[x-w,y-h*.6],[x-w*.2,y-h],[x+w*.7,y-h*.7],[x+w,y]],j%2?'#92baa0':'#5e9d87','#b5d6b833');poly(c,[[x,y+1],[x-w*.2,y-h],[x+w*.7,y-h*.7],[x+w,y]],j%2?'#9ed8ab':'#6dbfa3');line(c,x-w*.2,y-h,x+w*.7,y-h*.7,'#e1edb5',.7);}
 c.restore();}
// Everything that stands or flies throws its own outline away from the sun.
function castScene(c,objects){
 const q=renderEngine?.resolvedQuality||'balanced',wet=state.theatre==='floodplain'||state.mission?.echo?.i===1;AshBuildings.survey(state.buildings,animationTime);
 Umbra.begin(c,q,wet?.44:state.mission?.watch?.wave>=3?.60:.55,view.dpr);
 const rising=e=>e.erectedAt!=null&&state.time-e.erectedAt<2.6,turns=e=>e.type==='radar'||e.type==='turret'||rising(e),standing=[];
 const building=(e,item)=>{
  if(!visible(e))return;const rise=e.erectedAt==null||renderEngine?.reducedMotion?1:clamp((state.time-e.erectedAt)/2.6,0,1);if(rise<.3)return;const p=iso(item.x,item.y);
  Umbra.cast(p.x,p.y,g=>AshBuildings.shade(g,e,armyIndex(artTeam(e.team)),AshBuildings.facing(e,animationTime,renderEngine?.reducedMotion)),rise)
 };
 for(const item of objects){
  const e=item.e;if(item.kind==='unit'){
   const p=iso(item.x,item.y),air=U[e.type].flying?38:e.type==='hover'?3:0;AshInfantry.stance=Arms.stance(state,e);AshInfantry.beat=drillBeat(e);
   Umbra.cast(p.x+air*Umbra.LEAN[0],p.y+air*Umbra.LEAN[1]+Drill.sunk(state,e),g=>AshModels.shade(g,e.type,artTeam(e.team),faction,...unitPose(e,item)),air>9?.75:1)
  }else if(item.kind==='building'&&turns(e))building(e,item);else if(item.kind!=='incident')standing.push(item)
 }
 Umbra.still(standing.length+':'+N+':'+state.theatre,()=>{for(const item of standing){
  const e=item.e;if(item.kind==='building')building(e,item);
  else if(item.kind==='clutter')Clutter.shade(c,e,state);
  else if(item.kind==='remnant'){const p=iso(item.x,item.y);Umbra.cast(p.x,p.y,g=>ScorchRemnants.shade(g,e))}
  else if(item.kind==='crystal'){if(q==='high'||!(e.x+1<N&&state.resource[at(e.x+1,e.y)]>0))Clutter.gemShade(item.x,item.y,e.k,state.resource[at(e.x,e.y)])} // the next crystal stands on this shadow
  else if(item.kind==='node'&&AshBuildings.ready){const p=iso(item.x,item.y);Umbra.cast(p.x,p.y,g=>{g.save();g.scale(.56,.56);AshBuildings.shade(g,{type:'radar'},armyIndex(artTeam(e.owner===1?1:0)),.6);g.restore()})}
 }});
 Drill.shades(state,iso,(x,y,f)=>Umbra.cast(x,y,f),inFrame);AshInfantry.stance=null;Umbra.flush()
}
// Spade strokes and the swing of a throw run on the clock of their own action.
const drillBeat=e=>e.mode?state.time-(e.threwAt??-9)<.55?(state.time-e.threwAt)/.55:state.time*1.7+e.id*.37:0;
// Hull angle, phase of the step, gun angle, recoil and movement: one set of numbers for the picture and for its shadow.
const unitPose=(e,item)=>[item.angle??e.angle,U[e.type].flying||e.type==='hover'?animationTime:e.moving||e.pivoting?(U[e.type].producer==='barracks'||e.type==='mech'?gait(e):e.walk*(e.reversing?-1:1)):0,window.AshFeel?.aim(e,item.aimAngle??e.aimAngle??e.angle,animationTime)??(item.aimAngle??e.aimAngle),e.recoil||0,!!(e.moving||e.pivoting)];
const inFrame=(x,y,r)=>Math.abs(x-camera.x)<view.w*.5/camera.zoom+r&&Math.abs(y-camera.y)<view.h*.5/camera.zoom+r;
const seenGround=(x,y)=>{x=Math.round(x);y=Math.round(y);return inMap(x,y)&&!!state.explored[at(x,y)]},litGround=(x,y)=>{x=Math.round(x);y=Math.round(y);return inMap(x,y)&&!!state.visible[at(x,y)]};
// The hour of the day follows the operation: act three has its own skies, open maps follow the theatre.
const airOf=()=>{const w=state.mission?.watch,i=w?(w.wave>=3?2:0):state.mission?.echo?.i;if(i!=null)return ['amber','rain','furnace'][i];if(N>=80&&STONES[state.theatre])return state.theatre;const t=campaignInfo()?.tint;return t==='industrial'?'foundry':t==='ash'?'ash':'dust'},STONES=Geometry.looks;
let onScreen=0;
const opticsView=()=>({quality:renderEngine?.resolvedQuality,reduced:!!renderEngine?.reducedMotion,dpr:view.dpr,zoom:camera.zoom,time:animationTime,lights:renderEngine?.lightList||[],state,air:airOf(),storm:state.weatherActive>0,paused:state.paused||state.over||!!lens.frozen,dt:frameDt*(lens.active?lens.rate:1),crowd:onScreen,span:t=>B[t]?.size||1,wind:Blaze.wind(state)});
const fieldView=()=>({t:animationTime,quality:renderEngine?.resolvedQuality,reduced:!!renderEngine?.reducedMotion,inFrame,entity,seen:visible,near:b=>state.units.some(u=>u.team===0&&u.hp>0&&dist(u,b)<4.5),light:(x,y,z,r,color,k)=>litGround(x,y)&&renderEngine?.addLight(x,y,z,r,color,k)});
function draw(){if(!state)return;renderEngine?.begin(view,camera);SpriteBank.view(view.dpr*camera.zoom);if(view.dpr*camera.zoom>1.34)sharpArt();IronArt.begin(renderEngine?.resolvedQuality,camera.zoom,renderEngine?.reducedMotion);Warpaint.begin(renderEngine?.resolvedQuality,camera.zoom,renderEngine?.reducedMotion);const c=ctx;c.setTransform(view.dpr,0,0,view.dpr,0,0);c.fillStyle='#142117';c.fillRect(0,0,view.w,view.h);c.save();const sh=window.AshFeel?.offset()||{x:0,y:0};c.translate(view.w/2-camera.x*camera.zoom+sh.x,view.h/2-camera.y*camera.zoom+sh.y);c.scale(camera.zoom,camera.zoom);const gpu=Optics.begin(canvas,c,opticsView());if(renderEngine)renderEngine.ground(c,terrain,ORIGIN_X,ORIGIN_Y);else c.drawImage(terrain,-ORIGIN_X,-ORIGIN_Y);Ground.grain(c,camera.x-view.w/2/camera.zoom-12,camera.y-view.h/2/camera.zoom-12,view.w/camera.zoom+24,view.h/camera.zoom+24,view.dpr*camera.zoom,renderEngine?.resolvedQuality);Warpaint.craters(c,state,iso,seenGround,inFrame);const field=fieldView();Drill.ground(c,state,iso,litGround,seenGround,inFrame,field);drawDecals(c);Blaze.ground(c,state,iso,litGround,inFrame,field);Warpaint.ground(c,state,iso,litGround,inFrame);Incidents.ground(c,state,iso,animationTime,{inFrame,reduced:!!renderEngine?.reducedMotion});if(!gpu)Battlefield.atmosphere(c,state,N,state.time,{quality:renderEngine?.resolvedQuality,reducedMotion:renderEngine?.reducedMotion,screen:toScreen,width:view.w,height:view.h});if(!gpu)Blaze.mist(c,state,iso,seenGround,field,N);if(!gpu)window.ScorchRemnants?.atmosphere(c,state,animationTime,{quality:renderEngine?.resolvedQuality,reducedMotion:renderEngine?.reducedMotion,screen:toScreen,width:view.w,height:view.h});for(const b of state.buildings)if(b.hp>0&&known(b)){c.save();if(!visible(b))c.globalAlpha=.5;c.translate(0,-Ridge.height(b.x,b.y));if(gpu)Optics.at(b.x,b.y,0,.06);if(b.erectedAt!=null&&state.time-b.erectedAt<3.4||!AshBuildings.ready)window.AshIndustrial?.foundation(c,{...b,team:artTeam(b.team)},B[b.type].size);c.restore();}
 const wrecked=Incidents.items(state);const groups=[{items:state.effects,kind:"collapse",test:e=>e.kind==="collapse"&&visible(e)},{items:state.crystals,kind:'crystal',test:p=>state.resource[at(p.x,p.y)]>0},{items:state.buildings,kind:'building',test:b=>b.hp>0&&known(b)},{items:state.units,kind:'unit',test:u=>u.hp>0&&visible(u),flying:u=>!!U[u.type].flying},{items:state.nodes||[],kind:'node',test:n=>known(n)},{items:state.civilization?.sites||[],kind:'remnant',test:e=>known(e)},{items:Clutter.field(state),kind:'clutter',test:e=>seenGround(e.x,e.y)}];if(wrecked.length)groups.push({items:wrecked,kind:'incident',test:e=>seenGround(e.x,e.y)});Clutter.begin(state,state.units);const scene={quality:renderEngine?.resolvedQuality,reduced:!!renderEngine?.reducedMotion,inFrame,light:(x,y,z,r,color,k)=>litGround(x,y)&&renderEngine?.addLight(x,y,z,r,color,k)};
 const objects=renderEngine?renderEngine.collect(groups,renderInterpolation?renderAlpha:1):groups.flatMap(g=>g.items.filter(g.test).map(e=>({e,kind:g.kind,x:e.x,y:e.y,angle:e.angle,aimAngle:e.aimAngle,depth:e.x+e.y}))).sort((a,b)=>a.depth-b.depth);
 castScene(c,objects);
 // Bars, ranks and orders are the interface: with the GPU stage on they live on their own layer, untouched by light and colour.
 const tag=Optics.marks||c,hud=tag;
 const visibleFriendly=state.units.filter(u=>u.team===0&&u.hp>0);let shown=0;
 for(const item of objects){const e=item.e,p=iso(item.x,item.y),screen=toScreen(item.x,item.y);if(screen.x< -205||screen.x>view.w+205||screen.y< -205||screen.y>view.h+205)continue;if(item.kind==='unit')shown++;if(gpu){Optics.at(item.x,item.y,e.kind==='unit'&&U[e.type].flying?38:0,.62,item.kind==='unit'?e.team===0?.5:1:0);Swarm.spot(item.x,item.y)}c.save();c.translate(p.x,p.y);
 if(item.kind==='incident'){Incidents.draw(c,e,animationTime,{...scene,scale:view.dpr*camera.zoom,art:(g,type,a)=>unitArt(g,type,0,a,0,a)});c.restore();continue}if(item.kind==='clutter'){Clutter.draw(c,e,state,animationTime,scene);c.restore();continue}if(item.kind==='collapse'){Burst.collapse(c,e,makeSprite);c.restore();continue}if(item.kind==='remnant'){window.ScorchRemnants?.draw(c,e,animationTime,{visible:visible(e),seenOnly:!visible(e),friendly:visibleFriendly,placement:!!placement,quality:renderEngine?.resolvedQuality,reducedMotion:renderEngine?.reducedMotion});c.restore();continue;}
 if(e.kind==='node'){if(gpu){tag.save();tag.translate(p.x,p.y)}drawRelay(c,e,animationTime,tag);if(gpu)tag.restore();c.restore();continue;}if(item.kind==='crystal'){crystalArt(c,e.k,state.resource[at(e.x,e.y)],animationTime);c.restore();continue;}
 if(gpu){tag.save();tag.translate(p.x,p.y)}
 const sel=!lens.active&&selected.has(e.id),hover=!lens.active&&pointer.entity===e.id;
 if(Access.safe&&e.team===1&&!sel&&!hover&&!lens.active&&e.kind==='unit'&&visible(e)){const r=U[e.type].producer==='barracks'?10:26;c.strokeStyle=Access.tone('ring',1);c.lineWidth=1.6;c.beginPath();c.moveTo(-r,0);c.lineTo(0,r*.5);c.lineTo(r,0);c.stroke()}
 if(sel||hover){const color=Access.tone('ring',e.team),size=e.kind==='building'?B[e.type].size*TW+8:U[e.type].producer==='barracks'?21:e.type==='mcv'?76:e.type==='harvester'?62:54;if(e.kind==='building'){diamond(c,0,0,size,size*.5,null,color);const k=size/2;for(const a of [[0,-size/4],[k,0],[0,size/4],[-k,0]]){line(c,a[0]-3,a[1],a[0]+3,a[1],color,1.7);}}else{c.beginPath();c.ellipse(0,1,size/2,size/4,0,0,TAU);c.strokeStyle=color;c.lineWidth=1;c.stroke();}}
 if(e.kind==='building'){
 if(!visible(e))c.globalAlpha=.5;const rise=e.erectedAt!=null&&!renderEngine?.reducedMotion?clamp((state.time-e.erectedAt)/(e.type==='hq'?3.2:2.6),0,1):1;if(rise<1){c.save();c.beginPath();const assembly=clamp((rise-.10)/.76,0,1);c.rect(-120,45-180*assembly,240,180*assembly);c.clip();c.drawImage(makeSprite(AshBuildings.look(e),e.team),-120,-135,240,190);c.restore();c.setLineDash([4,3]);diamond(c,0,-10,B[e.type].size*TW,B[e.type].size*TH,null,'#dac78a88');c.setLineDash([]);window.AshFactionArt?.construction(c,e.type,artTeam(e.team),faction,rise,renderEngine?.reducedMotion);}else if(!Warpaint.ruined(e)&&AshBuildings.draw(c,AshBuildings.look(e),armyIndex(artTeam(e.team)))){}else{const pic=Warpaint.building(makeSprite(AshBuildings.look(e),e.team),e,AshBuildings.look(e)+':'+e.team+':'+faction,B[e.type].size);c.drawImage(pic,-120,-135,240,190);Optics.sprite(c,pic,0,0,pic.width,pic.height,-120,-135,240,190,'model')}if(rise>=1&&(e.type==='radar'||e.type==='turret'))AshBuildings.head(c,e.type,armyIndex(artTeam(e.team)),AshBuildings.facing(e,animationTime,renderEngine?.reducedMotion));
 const shine=visible(e)&&rise>=1&&powerInfo(e.team).ok&&AshBuildings.glow(e.type,armyIndex(artTeam(e.team)));
 if(shine){const [gx,gy,gr,gc]=shine,beat=.16+Math.sin(animationTime*3+e.id)*.05+(e.type==='coil'?(e.recoil||0)*.4:0),g=c.createRadialGradient(gx,gy,1,gx,gy,gr);g.addColorStop(0,gc);g.addColorStop(1,gc+'00');c.save();c.globalCompositeOperation='lighter';c.globalAlpha=beat;c.fillStyle=g;c.fillRect(gx-gr,gy-gr,gr*2,gr*2);c.restore();renderEngine?.addLight(item.x,item.y,-gy,gr*1.5,gc,.14)}
 if(visible(e)&&rise>=1)window.ScorchFoundry?.draw(c,e,animationTime,{army:armyIndex(artTeam(e.team)),reducedMotion:renderEngine?.reducedMotion,simTime:state.time,unit:(c,t,team,a)=>unitArt(c,t,e.team,a,0)});drawBuildingDetails(c,e);feelBuilding(c,e,visible(e)&&powerInfo(e.team).ok,e.team===0&&(e.type==='hq'?state.queue.some(q=>!q.paused&&!q.ready):e.type==='refinery'?e.serviceWorking:state.unitQueue.some(q=>!q.paused&&!q.ready&&U[q.type]?.producer===e.type)),renderEngine?.reducedMotion);
 if(e.repairing&&visible(e)){c.fillStyle='#d7e8aa';c.font='bold 15px monospace';c.fillText('✚',17,-45);}
 if(visible(e)){IronArt.facade(c,e,B[e.type].size,animationTime,Doctrine.side(e.team,faction));if(rise>=1)Warpaint.burning(c,e,animationTime,Doctrine.side(e.team,faction),powerInfo(e.team).ok);}
 }else{if(U[e.type].flying){c.save();c.translate(0,-38)}c.save();if(!renderEngine?.reducedMotion){Ridge.pose(c,e);Motion.pose(c,e)}window.AshFeel?.pose(c,e,animationTime,sel);if(!renderEngine?.reducedMotion&&U[e.type].producer!=='barracks'){const recoil=(e.recoil||0)*(e.braced?.5:e.type==='artillery'?2.8:e.type==='mech'?2.1:e.type==='tank'?.35:1.5),aim=e.aimAngle??e.angle,bob=e.moving?(e.type==='mech'?-Math.abs(Math.sin(e.walk*Math.PI*2.2))*.35:Math.sin(e.walk*19)*(['mcv','harvester'].includes(e.type)?.45:.28)):0;const lean=(e.turnLean||0)*(e.type==='hover'?.022:.012);const kick=(e.hitKick||0)*1.8;c.translate(-Math.cos(aim)*recoil+Math.cos(e.hitAngle||0)*kick,-Math.sin(aim)*recoil*.58+bob+Math.sin(e.hitAngle||0)*kick*.58+(e.brakePitch||0)*.7);c.rotate(lean);}IronArt.wake(c,e,animationTime,item.angle??e.angle);if(e.type==='harvester')AshModels.load01=(e.cargo||0)/U.harvester.capacity;AshInfantry.stance=Arms.stance(state,e);AshInfantry.beat=drillBeat(e);const art=unitPose(e,item);if(e.mode==='dig')c.translate(0,Drill.sunk(state,e));if(e.mode==='lock'&&e.phase==='on'&&!renderEngine?.reducedMotion)c.globalAlpha*=.8+.12*Math.sin(animationTime*5+e.id*1.7);Warpaint.hull(c,e,g=>unitArt(g,e.type,e.team,...art),view.dpr*camera.zoom);if(e.convoy)Sky.convoy(c,item.angle??e.angle,renderEngine?.reducedMotion?0:animationTime);if(Arms.burning(state,e)){Warpaint.flame(c,animationTime,e.id*3,1.15,renderEngine?.reducedMotion);renderEngine?.addLight(item.x,item.y,14,46,'#ff8a3a',.3)}IronArt.coat(c,e,animationTime,item.angle??e.angle);c.restore();Drill.front(c,state,e);if(U[e.type].flying)c.restore();window.AshMotion?.draw(c,e,animationTime,unitActivityOptions(e));window.AshFeel?.unitOverlay(c,e,animationTime);if(e.type==='hover')renderEngine?.addLight(item.x,item.y,8,25,'#83c8df',.12);if(!lens.active&&e.rank){rankMark(tag,e)}if(!lens.active)Drill.sign(tag,state,e,animationTime);if(!gpu&&e.hp<e.maxHp*.62&&!U[e.type].flying&&U[e.type].producer!=='barracks'){c.save();c.translate(-7,-25);c.globalAlpha=e.hp<e.maxHp*.3?.9:e.hp<e.maxHp*.45?.6:.28;window.AshArt?.effect?.(c,'smoke',(animationTime*.5+e.id*.27)%1,e.id);c.restore();}if(!lens.active&&e.type==='harvester'&&e.cargo>10){const w=30,cy=-55;tag.fillStyle='#10251c';tag.fillRect(-w/2,cy,w,3);tag.fillStyle='#a0d8ad';tag.fillRect(-w/2,cy,w*e.cargo/U.harvester.capacity,3);}}
 if(e.hit&&e.kind==='building'){c.globalCompositeOperation='screen';c.globalAlpha=.32;c.fillStyle='#fae5b1';ellipse(c,0,-12,e.kind==='building'?30:14,e.kind==='building'?17:9,'#efca83');c.globalCompositeOperation='source-over';c.globalAlpha=1;}
 if(!lens.active&&(sel||hover||e.hp<e.maxHp*.98)&&visible(e)){const w=e.kind==='building'?52:25,y=e.kind==='building'?-B[e.type].size*16-45:U[e.type]?.flying?-92:U[e.type]?.producer==='barracks'?-33:e.type==='mech'?-82:['harvester','mcv'].includes(e.type)?-64:{bastion:-54,sapphire:-58}[e.type]??-46;tag.fillStyle='#0e1d12';tag.fillRect(-w/2-1,y-1,w+2,5);tag.fillStyle=Access.tone(e.hp/e.maxHp<.3?'low':'bar',e.team);tag.fillRect(-w/2,y,w*clamp(e.hp/e.maxHp,0,1),3);const loss=e.kind==='unit'?Arms.ember(state,e):0;if(loss>0)Signals.fire(tag,w,y,e.hp/e.maxHp,loss,animationTime+e.id,renderEngine?.reducedMotion);}
 if(e.stunned>0&&visible(e))Blaze.dead(c,e,animationTime,scene);
 c.restore();if(gpu)tag.restore();}
 for(const item of objects)if((item.kind==='unit'||item.kind==='building')&&item.e.hp>0){Blaze.weld(c,state,item.e,iso,animationTime,field);if(item.kind==='unit'&&item.e.team===0)Drill.beam(c,state,item.e,iso,field);else if(item.kind==='unit'&&visible(item.e))Drill.beam(c,state,item.e,iso,{...field,seen:t=>t.team===0})}
 Blaze.flames(c,state,iso,litGround,field);
 Clutter.flames(c,state,iso,animationTime,scene);Incidents.marker(hud,state,iso,animationTime,{...scene,zoom:camera.zoom,seen:litGround});Warpaint.air(c,state,iso,litGround,inFrame);
 for(const p of state.projectiles){if(Math.abs((p.x-p.y)*30-camera.x)>view.w*.5/camera.zoom+130||Math.abs((p.x+p.y)*15-camera.y)>view.h*.5/camera.zoom+300)continue;if(!state.visible[at(clamp(Math.round(p.x),0,N-1),clamp(Math.round(p.y),0,N-1))])continue;renderEngine?.addLight(p.x,p.y,18,22,p.type==='rocket'?'#f1bd77':'#e9d0a0',.25);Burst.tracer(c,p,iso,renderEngine,renderInterpolation?renderAlpha:1);}
 for(const e of state.effects)if(e.kind!=='collapse')drawEffect(c,e);Burst.particles(c,state,iso,feelVisible,renderEngine);Blaze.smoke(c,state,iso,litGround,field);if(!lens.active)drawScanRings(c);window.AshFeel?.ambient(c,state.crystals,iso,animationTime,cr=>state.resource[at(cr.x,cr.y)]>0&&!!state.visible[at(cr.x,cr.y)]);
 if(!gpu)renderEngine?.illuminate(c,campaignInfo()?.tint||'dust',state.weatherActive>0);
 c.imageSmoothingEnabled=true;{
 const left=Math.floor((camera.x-view.w/(2*camera.zoom)+ORIGIN_X)/8)-1,top=Math.floor((camera.y-view.h/(2*camera.zoom)+ORIGIN_Y)/8)-1;
 const w=Math.ceil(view.w/(8*camera.zoom))+3,h=Math.ceil(view.h/(8*camera.zoom))+3;
 FieldCache.shroud(c,state,fogCanvas,ORIGIN_X,ORIGIN_Y,left,top,w,h)}if(!lens.active){const c=hud;Places.field(c,state,iso,visible,{zoom:camera.zoom,marks:state.mission?.echo?Echo.marks(state,echoApi):[],inside:p=>Math.abs(p.x-camera.x)<view.w/(2*camera.zoom)+90&&Math.abs(p.y-camera.y)<view.h/(2*camera.zoom)+60});drawMissionMarkers(c);drawTacticalMarkers(c);drawFrontierMarker(c);
 for(const u of state.units){if(!selected.has(u.id)||!u.order||u.team!==0)continue;let end=u.order.target?entity(u.order.target):u.order;if(!end||end.x===undefined)continue;const a=iso(u.x,u.y),b=iso(end.x,end.y);c.setLineDash([5,8]);line(c,a.x,a.y,b.x,b.y,u.order.kind==='attack'?'#eb997366':'#c2d8a944',.8);c.setLineDash([]);}
 for(const u of state.units.filter(u=>selected.has(u.id)&&u.team===0)){const orders=waypointDraft.get(u.id)||[u.order,...(u.waypoints||[])];let prev=iso(u.x,u.y);for(const o of orders){const dest=o?.target?entity(o.target):o;if(!dest||dest.x===undefined)continue;const p=iso(dest.x,dest.y);c.setLineDash([4,6]);line(c,prev.x,prev.y,p.x,p.y,'#d4dc9666',1);c.setLineDash([]);diamond(c,p.x,p.y,7,4,'#d0d99a99');prev=p;}}

 Signals.world(c,state,{iso,t:animationTime,zoom:camera.zoom,quality:renderEngine?.resolvedQuality,reduced:!!renderEngine?.reducedMotion,selected,power:powerInfo(),inFrame,entity,seen:visible});
 if(pointer.entity&&!placement)Signals.preview(c,{iso,units:selectedOwnUnits(),target:entity(pointer.entity),zoom:camera.zoom});
 if(placement&&B[placement.type]&&pointer.inside){const x=Math.round(pointer.world.x),y=Math.round(pointer.world.y),p=iso(x,y),ok=canPlace(placement.type,x,y),s=B[placement.type].size;c.save();c.translate(p.x,p.y);c.globalAlpha=.47;c.drawImage(makeSprite(placement.type),-120,-135,240,190);c.globalAlpha=1;diamond(c,0,0,s*TW+5,s*TH+3,ok?'#b8df8650':'#e87c5d55',ok?'#cdeba2':'#ef9071');c.restore();}
 if(attackMode||mobileMode==='attack'||mobileMode==='move'||mobileMode==='patrol'){if(pointer.inside){const p=iso(pointer.world.x,pointer.world.y);c.strokeStyle=attackMode||mobileMode==='attack'?'#f4b08a':'#c6e4ac';c.lineWidth=1;diamond(c,p.x,p.y,22,11,null,c.strokeStyle);line(c,p.x-18,p.y,p.x-9,p.y,c.strokeStyle);line(c,p.x+9,p.y,p.x+18,p.y,c.strokeStyle);}}
 }c.restore();
 Sky.atmosphere(c,state,view,animationTime,renderEngine?.reducedMotion||renderEngine?.resolvedQuality==='low');if(gpu)hud.setTransform(view.dpr,0,0,view.dpr,0,0);window.AshFeel?.overlay(hud,view.w,view.h);
 
 const loss=state.field?.lastLoss;if(loss&&!lens.active&&!renderEngine?.reducedMotion&&state.time-loss.at<1.3){const c=hud;c.save();c.strokeStyle='rgba(230,119,74,'+(.25*(1-(state.time-loss.at)/1.3))+')';c.lineWidth=9;c.strokeRect(3,3,view.w-6,view.h-6);c.restore();}
 onScreen=shown;if(window.AshFeel)AshFeel.crowd=shown;
 if(!lens.active)Signals.edge(hud,state,{toScreen,w:view.w,h:view.h,t:animationTime,reduced:!!renderEngine?.reducedMotion,pad:view.w<650?{l:44,r:44,t:52,b:96}:{l:54,r:58,t:62,b:168}});
 // Airborne ash and a soft optical vignette.
 if(!gpu){c.save();c.globalAlpha=state.weatherActive>0?.38:.13;for(let j=0;j<(renderEngine?.reducedMotion?0:renderEngine?.preset.ash||33)*(state.weatherActive>0?1.7:1);j++){const x=(hash(j,4)*view.w+animationTime*(7+hash(j,2)*9))%(view.w+40)-20,y=(hash(j,5)*view.h+animationTime*(4+hash(j,3)*6))%(view.h+30)-15;c.fillStyle=j%4?'#e0d9a3':'#a8b989';c.fillRect(x,y,1.4,1.2);}c.restore();}
 if(drag&&drag.mode==='select'&&Math.hypot(pointer.x-drag.x,pointer.y-drag.y)>5){const x=Math.min(drag.x,pointer.x),y=Math.min(drag.y,pointer.y),w=Math.abs(pointer.x-drag.x),h=Math.abs(pointer.y-drag.y),c=hud;c.fillStyle='#d3e6a918';c.fillRect(x,y,w,h);c.strokeStyle='#c5dca5';c.lineWidth=1;c.strokeRect(x+.5,y+.5,w,h);}
 if(lastMiniTime<0||state.time-lastMiniTime>.14||Math.abs(camera.x-lastMiniCamera.x)+Math.abs(camera.y-lastMiniCamera.y)>8||camera.zoom!==lastMiniCamera.zoom){drawMinimap();lastMiniTime=state.time;lastMiniCamera={...camera};}
 Optics.frame(canvas,opticsView(),frameDt);
 if(!lens.active&&!state.paused&&!state.over&&renderEngine?.end(frameDt))rendererResizePending=true;
}
const NOTES=new Set(['selectpulse','bracering','rank','order','income','heal','command','target','move','ping','attackping','ready']);
function drawEffect(c,e){if(NOTES.has(e.kind))c=Optics.marks||c;if(e.kind==='airlift'){const p=iso(e.x,e.y);c.save();c.translate(p.x,p.y);Stage.drawLift(c,e,renderEngine?.resolvedQuality);c.restore();return}if(lens.active&&['selectpulse','bracering','rank','order','income','heal','command','target','move','ping','ready'].includes(e.kind))return;if(e.kind!=='strike'&&(Math.abs((e.x-e.y)*30-camera.x)>view.w*.5/camera.zoom+240||Math.abs((e.x+e.y)*15-camera.y)>view.h*.5/camera.zoom+300))return;if(e.kind!=='strike'&&inMap(Math.round(e.x),Math.round(e.y))&&!state.visible[at(Math.round(e.x),Math.round(e.y))])return;if(Signals.effect(Optics.marks||c,e,{iso,t:animationTime,reduced:!!renderEngine?.reducedMotion}))return;if(Blaze.effect(c,e,iso,fieldView()))return;if(Burst.draw(c,e,iso,renderEngine,state.time))return;if(window.AshFeel?.draw(c,e,iso))return;if(['muzzle','explosion','strike','lightning','plasma'].includes(e.kind))renderEngine?.addLight(e.x,e.y,e.height||12,e.kind==='explosion'?55*(e.size||1):e.kind==='strike'?180:32,['lightning','plasma'].includes(e.kind)?'#8fd9dc':'#f4bd76',Math.min(.42,e.life/e.max*.32));if(window.AshCombatFX?.draw(c,e,iso,{quality:renderEngine?.resolvedQuality,reducedMotion:renderEngine?.reducedMotion}))return;if(drawExpandedEffect(c,e))return;const p=iso(e.x,e.y),t=1-e.life/e.max,alpha=clamp(e.life/e.max,0,1);c.save();c.translate(p.x,p.y);if(window.AshArt?.effect&&['dust','smoke','harvest'].includes(e.kind)){if(e.kind==='smoke')c.translate(0,-30);window.AshArt.effect(c,e.kind,t,e.seed||7);c.restore();return;}if(e.kind==='explosion'&&window.AshArt?.effect){c.scale(e.size,e.size);window.AshArt.effect(c,'impact',t,e.seed||Math.floor(e.x*17+e.y));window.AshArt.effect(c,'smoke',clamp(t*1.15-.1,0,1),e.seed||13);c.restore();return;}if(e.kind==='explosion'){const r=(7+Math.sin(t*Math.PI)*21)*e.size;const g=c.createRadialGradient(0,-8,0,0,-8,r);g.addColorStop(0,'rgba(255,241,168,'+alpha+')');g.addColorStop(.3,'rgba(242,174,76,'+(alpha*.9)+')');g.addColorStop(.7,'rgba(164,87,42,'+(alpha*.5)+')');g.addColorStop(1,'#65291100');c.fillStyle=g;c.fillRect(-r,-r-8,r*2,r*2);ellipse(c,Math.sin(t*6)*7,-10-t*27,8+t*13,7+t*12,'rgba(35,41,27,'+(alpha*.65)+')');}else if(e.kind==='debris'){c.globalAlpha=alpha;c.fillStyle=e.color;c.fillRect(0,-Math.sin(t*Math.PI)*25-4,2,2);}else if(e.kind==='ping'||e.kind==='attackping'){c.strokeStyle=e.kind==='ping'?'rgba(216,236,172,'+alpha+')':'rgba(251,163,118,'+alpha+')';c.lineWidth=1.5;diamond(c,0,0,20+t*25,10+t*12,null,c.strokeStyle);}else if(e.kind==='shot'){const q=relative(e.x,e.y,e.tx,e.ty);line(c,0,-10,q.x,q.y-12,'rgba(236,215,155,'+alpha+')',1);}else if(e.kind==='muzzle'){const a=e.angle||0;c.translate(Math.cos(a)*(e.offset||12),Math.sin(a)*(e.offset||12)-(e.height||13));c.rotate(a);if(window.AshArt?.effect)window.AshArt.effect(c,'muzzle',t,7);else{c.globalAlpha=alpha;ellipse(c,0,0,5,3,'#f6d48d');}}else if(e.kind==='spark'){c.globalAlpha=alpha;for(let j=0;j<4;j++)line(c,0,-6,Math.cos(j*1.6)*t*13,-6+Math.sin(j*1.6)*t*13,e.color||'#f3cf8f',1);}else if(e.kind==='income'){c.globalAlpha=alpha;c.fillStyle='#d6f0ae';c.font='12px monospace';c.fillText('+'+e.amount+' ¤',-20,-33-t*25);}else if(e.kind==='build'){c.globalAlpha=alpha;diamond(c,0,0,90+t*100,45+t*50,null,'#d9edb1');}else if(e.kind==='strike'){const g=c.createRadialGradient(0,0,0,0,0,160);g.addColorStop(0,'rgba(239,255,209,'+alpha+')');g.addColorStop(.3,'rgba(166,233,175,'+(alpha*.65)+')');g.addColorStop(1,'#93d4a000');c.fillStyle=g;c.fillRect(-160,-160,320,320);line(c,0,0,0,-1300,'rgba(222,255,198,'+alpha+')',12*(1-t));c.scale(1,.5);c.beginPath();c.arc(0,0,t*210,0,TAU);c.strokeStyle='rgba(223,251,175,'+alpha+')';c.lineWidth=3;c.stroke();}c.restore();}
// A working radar overhears the next enemy order. Missions keep their own script.
function radarPlan(){return state?.started&&!state.over&&!state.mission&&has('radar')&&powerInfo().ok&&!Front.blind(state)?Adversary.intel(state,frontApi):null}
function drawMinimap(){const w=mini.width,h=mini.height;if(state.classic&&(!has('radar')||!powerInfo().ok)||!state.mission?.watch&&Front.blind(state)){mc.fillStyle='#111a10';mc.fillRect(0,0,w,h);for(let i=0;i<120;i++){mc.fillStyle=i%2?'#52634518':'#a0b46c10';mc.fillRect(hash(i,Math.floor(animationTime*4))*w,hash(i,16)*h,hash(i,8)*25,1);}mc.fillStyle='#8e9b78';mc.font='12px monospace';mc.textAlign='center';mc.fillText(has('radar')?T("game.141"):T("game.142"),w/2,h/2);mc.textAlign='left';return;}const pad=10,scaleX=(w-2*pad)/(N*TW),scaleY=(h-2*pad)/(N*TH);mc.fillStyle='#111e15';mc.fillRect(0,0,w,h);mc.save();mc.translate(w/2,pad);mc.scale(scaleX,scaleY);mc.fillStyle='#3b5130';diamond(mc,0,N*TH/2,N*TW,N*TH,'#35472d','#526442');FieldCache.map(mc,state,w,h,pad,scaleX,scaleY);
 for(const e of [...state.buildings,...state.units]){if(e.hp<=0||e.kind==='unit'&&!visible(e)||e.kind==='building'&&!known(e))continue;const p=iso(e.x,e.y);mc.fillStyle=Access.tone('mini',e.team);const size=e.kind==='building'?B[e.type].size*TW*.55:TW*.45;if(Access.safe&&e.team===1){mc.beginPath();const k=e.kind==='unit'?1.5:.8;mc.moveTo(p.x,p.y-size*k*.56);mc.lineTo(p.x+size*k,p.y);mc.lineTo(p.x,p.y+size*k*.56);mc.lineTo(p.x-size*k,p.y);mc.fill()}else mc.fillRect(p.x-size/2,p.y-size/4,size,size*.5);if(e.team===0&&e.type==='harvester'){mc.strokeStyle='#f1cd67';mc.lineWidth=1.5/scaleX;mc.strokeRect(p.x-size,p.y-size/2,size*2,size);}}
 const corners=[toWorld(0,0),toWorld(view.w,0),toWorld(view.w,view.h),toWorld(0,view.h)].map(p=>{const a=iso(p.x,p.y);return[a.x,a.y];});poly(mc,corners,null,'#d5e7ad');mc.lineWidth=1/scaleX;mc.strokeStyle='#bed29c';mc.beginPath();corners.forEach((p,i)=>i?mc.lineTo(...p):mc.moveTo(...p));mc.closePath();mc.stroke();
 if(state.lesson)for(const m of Lesson.marks(state,lessonApi)){const p=iso(m.x,m.y);mc.strokeStyle=Access.tone('lesson',m.foe?1:0);mc.lineWidth=2.4/scaleX;mc.beginPath();mc.arc(p.x,p.y,110,0,TAU);mc.stroke()}
 {const f=Corridor.spot(state);if(f){const p=iso(f.x,f.y);mc.strokeStyle=f.state==='own'?Access.tone('foothold',0):f.state==='foe'?Access.tone('foothold',1):Access.tone('lesson',0);mc.lineWidth=2.4/scaleX;mc.strokeRect(p.x-70,p.y-60,140,120)}}
 if(state.mission?.watch)for(const m of watchMarks()){const p=iso(m.x,m.y);mc.strokeStyle=m.color;mc.lineWidth=2/scaleX;mc.beginPath();mc.arc(p.x,p.y,86,0,TAU);mc.stroke()}
 if(state.mission?.steel){const f=window.ScorchSteel.focus(state,steelApi);if(f){const p=iso(f.x,f.y);mc.strokeStyle='#ffe3a1';mc.lineWidth=2/scaleX;mc.strokeRect(p.x-45,p.y-25,90,50);}}
 if(state.mission?.echo)for(const m of Echo.marks(state,echoApi)){const p=iso(m.x,m.y);mc.strokeStyle='#ffcf5c';mc.lineWidth=1.5/scaleX;mc.beginPath();mc.arc(p.x,p.y,105,0,TAU);mc.stroke()}
 Signals.minimap(mc,state,iso,scaleX,animationTime,!!renderEngine?.reducedMotion,radarPlan());
 Incidents.minimap(mc,state,iso,scaleX,animationTime,!!renderEngine?.reducedMotion);
 // The enemy command sector is a known objective, even before direct vision.
 for(const n of state.nodes||[]){const p=iso(n.x,n.y);mc.fillStyle=n.owner===0||n.owner===1?Access.tone('node',n.owner):Access.safe?'#e8e8e8':'#d6b768';mc.fillRect(p.x-24,p.y-12,48,24);}
 const loss=state.field?.lastLoss;if(loss&&state.time-loss.at<9){const p=iso(loss.x,loss.y);mc.strokeStyle='#f08d68';mc.lineWidth=2/scaleX;mc.beginPath();mc.arc(p.x,p.y,55+(renderEngine?.reducedMotion?0:Math.sin(animationTime*4)*20),0,TAU);mc.stroke();}for(const d of state.decals){if((d.kind!=='unit'&&d.kind!=='building')||d.life<92||U[d.type]?.producer==='barracks')continue;const i=at(Math.round(d.x),Math.round(d.y));if(!state.explored[i])continue;const p=iso(d.x,d.y),a=.35+.45*Math.min(1,(d.life-92)/28)*(.75+.25*Math.sin(animationTime*6+d.x));mc.fillStyle='rgba(244,146,72,'+a+')';mc.fillRect(p.x-20,p.y-10,40,20);}const pk=window.ScorchPicket?.marker(state);if(pk){const p=iso(pk.x,pk.y);mc.save();mc.setLineDash([60,40]);mc.strokeStyle='#f0b46a';mc.lineWidth=2.4/scaleX;mc.beginPath();mc.arc(p.x,p.y,90+(renderEngine?.reducedMotion?0:Math.sin(animationTime*3)*12),0,TAU);mc.stroke();mc.restore();}const enemy=state.buildings.find(b=>b.team===1&&b.type==='hq');if(enemy){const p=iso(enemy.x,enemy.y);mc.strokeStyle='#edac83';mc.lineWidth=1/scaleX;mc.beginPath();mc.arc(p.x,p.y,70+Math.sin(animationTime*2)*10,0,TAU);mc.stroke();}mc.restore();
 mc.strokeStyle='#dce7ae09';for(let x=0;x<w;x+=28)line(mc,x,0,x,h,'#dce7ae09',1);for(let y=0;y<h;y+=22)line(mc,0,y,w,y,'#dce7ae09',1);
 const look=miniPlace||toWorld(view.w/2,view.h/2),place=Places.caption(state,look.x,look.y,miniPlace?9:16);
 Places.map(mc,state,(x,y)=>{const p=flat(x,y);return{x:w/2+p.x*scaleX,y:pad+p.y*scaleY}},visible,place?.p);
 radarPlace(place);
}
// The caption of the radar names the place under the pointer, or the one in the middle of the screen.
let miniPlace=null;const RADAR_IDLE=$('radarPlace').textContent;
function radarPlace(place){const el=$('radarPlace'),text=place?place.text:RADAR_IDLE;if(el.textContent!==text){el.textContent=text;el.dataset.held=place?place.p.held:''}}
const cardTypes=()=>currentTab==='research'?Object.keys(R):['units','infantry','vehicles'].includes(currentTab)?Object.keys(U).filter(t=>offered(t)&&(currentTab==='infantry'?U[t].producer==='barracks':currentTab==='vehicles'?U[t].producer!=='barracks':true)):currentTab==='defense'?['turret','coil','wall']:['power','refinery','barracks','factory','radar','lab','airfield'];
function renderCards(){const isUnit=['units','infantry','vehicles'].includes(currentTab),research=currentTab==='research',types=cardTypes();$('buildGrid').innerHTML=types.map(type=>{const cfg=research?R[type]:isUnit?U[type]:B[type],seconds=research?cfg.time:Spear.openingOrder(type,isUnit,cfg.time,state.mission,fieldState(),has,state.unitQueue).time;let requirement=research?(!has('lab')?'lab':null):isUnit?(!has(cfg.producer)?cfg.producer:cfg.tech&&!has(cfg.tech)?cfg.tech:!studied(cfg)?cfg.research:null):!has('hq')?'hq':cfg.requires&&!has(cfg.requires)?cfg.requires:null;const done=research&&state.tech[type],busy=research&&state.researchQueue.some(q=>q.type===type),locked=!!requirement||done;return'<button class="build-card '+(research?'research-card':'')+'" data-type="'+type+'" data-unit="'+isUnit+'" data-research="'+research+'" '+(locked?'disabled':'')+' aria-label="'+cfg.name+', '+cfg.cost+T("game.143")+cfg.desc+(isUnit?' '+T('polish.role.'+type):'')+'" title="'+(requirement?(B[requirement]?T("game.097")+B[requirement].name:T('v22.need')+R[requirement].name)+' · ':'')+(isUnit?T('polish.role.'+type):cfg.desc)+'"><span class="card-art">'+(research?'<span class="research-glyph">'+cfg.symbol+'</span>':'<canvas width="208" height="184" data-k="1.62"></canvas>')+'</span>'+(!research?'<span class="card-hotkey">ALT+'+cfg.hot+'</span>':'')+(locked?'<span class="card-locked">'+(done?T("game.144"):busy?T("game.145"):(B[requirement]||R[requirement]).name.toUpperCase())+'</span>':'')+'<b>'+cfg.name+'</b><span class="card-meta"><span>'+(done?'✓':cfg.cost.toLocaleString(window.AshI18n.numberLocale)+' ¤')+'</span><span>'+seconds+T("game.146")+(!isUnit&&!research?(cfg.power>0?'+'+cfg.power:cfg.power)+' ⚡':'')+'</span></span><span class="card-production"></span><span class="card-help">'+cfg.desc+(isUnit?'<br><strong>'+T('polish.role.label')+'</strong><br>'+T('polish.role.'+type):'')+'</span></button>';}).join('');$$('.build-card').forEach(card=>{if(card.dataset.research==='true')card.addEventListener('click',()=>productionPortrait(card.dataset.type,false,true));else{drawIcon(card.querySelector('canvas'),card.dataset.type,isUnit);card.addEventListener('click',()=>{const q=!isUnit&&state.queue.find(q=>q.type===card.dataset.type&&q.ready);if(q){placement={type:q.type,queueId:q.id};$('placementHint').hidden=false;$('placementHint').textContent=T("game.147")+B[q.type].name.toLowerCase();}else productionPortrait(card.dataset.type,isUnit);});}card.addEventListener('contextmenu',e=>{e.preventDefault();productionRightClick(card.dataset.type);});});}
function productionPortrait(type,isUnit=false,research=false){if(state.paused||state.over)return;const ready=!isUnit&&!research&&state.queue.find(q=>q.type===type&&q.ready);if(ready){toggleProduction(ready.id);return;}const q=[...state.queue,...state.unitQueue,...state.researchQueue].find(q=>q.type===type&&q.paused);if(q){q.paused=false;updateUI(true);return;}if(research){purchaseResearch(type);return;}purchase(type,isUnit);}
function productionRightClick(type){if(state.paused||state.over)return;const q=[...state.queue,...state.unitQueue,...state.researchQueue].find(q=>q.type===type);if(!q)return;if(q.paused||q.ready)cancelProduction(q.id);else{q.paused=true;Herald.report('hold');log(T("game.148"));if(placement?.queueId===q.id)cancelModes();updateUI(true);}}
const queueView={page:0,run:null,rows:new Map(),size:12};
function flipQueue(dir){
 queueView.page+=dir;$('queueItems').scrollTop=0;renderQueue();updateFieldUI()
}
$('queuePrev').onclick=()=>flipQueue(-1);
$('queueNext').onclick=()=>flipQueue(1);
function renderQueue(){
 needQueue=false;
 const all=[...state.queue,...state.unitQueue,...state.researchQueue],pages=Math.max(1,Math.ceil(all.length/queueView.size));
 if(queueView.run!==state.runKey){queueView.run=state.runKey;queueView.page=0;$('queueItems').scrollTop=0}
 const page=queueView.page=clamp(queueView.page,0,pages-1);
 $('queuePages').hidden=pages<2;$('queuePrev').disabled=page===0;$('queueNext').disabled=page===pages-1;
 $('queuePage').textContent=(page+1)+' / '+pages;
 const items=all.slice(page*queueView.size,(page+1)*queueView.size);
 const signature=items.map(q=>q.id+':'+q.type).join('|');$('queueCount').textContent=String(all.length).padStart(2,'0');
 if(renderQueue.signature!==signature){renderQueue.signature=signature;$('queueItems').innerHTML=items.length?items.map(q=>{const cfg=q.isResearch?R[q.type]:q.isUnit?U[q.type]:B[q.type];return '<div class="queue-order" data-order="'+q.id+'"><button class="queue-item" data-queue="'+q.id+'" title="'+cfg.name+T("game.149")+cfg.short+'</b><span class="queue-name">'+cfg.name+'</span><small></small><i class="queue-progress"></i></button><button type="button" class="queue-cancel" data-cancel="'+q.id+T("game.150")+cfg.name+T("game.151"); }).join(''):T("game.152");
  queueView.rows=new Map(Array.from($('queueItems').querySelectorAll('[data-order]'),row=>[Number(row.dataset.order),row]));
 }
 for(const q of items){const row=queueView.rows.get(q.id);if(!row)continue;const button=row.querySelector('.queue-item');button.classList.toggle('ready',q.ready);button.querySelector('small').textContent=q.ready?T("game.153"):q.paused?T("game.154"):Math.floor(q.progress*100)+'%';button.querySelector('.queue-progress').style.width=q.progress*100+'%';}
}
function toggleProduction(id){if(state.paused||state.over)return;const q=[...state.queue,...state.unitQueue,...state.researchQueue].find(q=>q.id===id);if(!q)return;if(q.ready&&!q.isUnit&&!q.isResearch){placement={type:q.type,queueId:q.id};$('placementHint').hidden=false;$('placementHint').textContent=T("game.147")+B[q.type].name.toLowerCase();return;}q.paused=!q.paused;if(q.paused)Herald.report('hold');updateUI(true);}

function heightBadge(u){
 const t=entity(u.order?.target??u.target??u.trackTarget)??(u.order?.kind==='forcefire'?u.order:null);
 if(!t||!u.range||t.id&&(!visible(t)||t.hp<=0||t.team===u.team)){
  const drag=Math.round(100*(1-Iron.grip(state,u)));
  if(drag)return Echo.L('Вирва','Crater','Воронка')+' −'+drag+'% · ';
  const sight=U[u.type].flying?0:Math.max(0,Ridge.height(u.x,u.y))/24;
  return sight>=.65?'▲ '+Echo.L('Огляд','Sight','Обзор')+' +'+sight.toFixed(1)+' · ':'';
 }
 const lead=Motion.advantage(u,t),pct=Math.round(14*lead);
 if(Motion.advantage(t,u)>.07)return '▼ '+Echo.L('Вогонь угору · розкид ↑','Uphill · spread ↑','Огонь вверх · разброс ↑')+' · ';
 return pct?'▲ '+T('line.range')+' +'+pct+'%, '+Echo.L('шкода','damage','урон')+' +'+Math.round(100*Depth.HIGH.damage*lead)+'% · ':'';
}
// The button says what the key does for this group: dig in, storm, fix the aim, repair pulse and so on.
const signatureOf=list=>{const own=list.filter(e=>e?.kind==='unit'&&e.team===0&&!e.convoy);return own.length?Drill.label(state,own):null};
function nameSignature(list){
 const b=$('selectionPanel').querySelector('[data-action="special"]');if(!b)return;const q=signatureOf(list);b.hidden=!q;if(!q)return;
 const text=Access.label('j')+' · '+q.text+(q.wait>0?' · '+q.wait:'');if(b.textContent!==text)b.textContent=text;b.dataset.on=String(q.on);b.dataset.wait=String(q.wait>0);
}
function updateSelection(force=false){
 const roster=selected.size>32?new Map([...state.units,...state.buildings,...state.nodes].map(e=>[e.id,e])):null;
 const active=[...selected].map(id=>roster?roster.get(id):entity(id));
 const role=active.filter(e=>e?.team===0&&e.hp>0);$('unitRole').hidden=role.length!==1||role[0]?.kind!=='unit';if(!$('unitRole').hidden){const description=Drill.badge(state,role[0])+Depth.badge(state,role[0])+Arms.badge(state,role[0])+heightBadge(role[0])+(Depth.word(role[0])?Depth.word(role[0])+' · ':'')+(role[0].convoy?(state.mission?.echo?campaignInfo().intel:T('vertical.detail.5')):T('polish.role.'+role[0].type))+(Doctrine.salvo(role[0].type,role[0].army)?' · '+T('feel.salvo.role'):'');const special=role[0].braced?' · '+T('spearhead.special.brace.short'):role[0].pulseArmed>0?' · '+T('spearhead.special.pulse.short'):role[0].pulseCooldown>0?' · '+T('spearhead.special.recharge',{seconds:Math.ceil(role[0].pulseCooldown)}):'';$('unitRole').textContent=special?special.slice(3)+' · '+description:description;$('unitRole').title=description+special;$('selectionPanel').title=description;}else $('selectionPanel').title='';updateControlUI();const ents=active.filter(e=>e&&e.hp>0),signature=ents.map(e=>e.id).join(',');if(!ents.length){$('selectionPanel').innerHTML='';prevSelection='';return;}const first=ents[0],node=first.kind==='node',cfg=data(first),multi=ents.length>1,isBuilding=first.kind==='building';if(force||signature!==prevSelection){prevSelection=signature;const name=multi?ents.length+T("game.155"):cfg.name+(Crews.tag(first)?' <em class="crew">'+Crews.tag(first)+'</em>':''),label=multi?T("game.156"):node?(first.owner===0?T("game.157"):first.owner===1?T("game.158"):T("game.159")):first.team===0?T("game.160"):T("game.161");$('selectionPanel').innerHTML='<div class="selection-art"><canvas width="90" height="75"></canvas></div><div class="selection-info"><small>'+label+'</small><h3>'+name+'</h3><div class="selection-hp"><i id="selectedHp"></i></div><div id="selectedStats" class="selection-stats"></div></div>'+(first.team===0&&!node?'<div class="selection-actions">'+(isBuilding?T("game.162")+(first.type==='hq'?T("game.163"):['barracks','factory','airfield'].includes(first.type)?T("game.164"):''):first.type==='mcv'?T("game.165"):T("game.166")+(signatureOf(ents)?'<button data-action="special" title="'+T('spearhead.special.label')+'"></button>':''))+'</div>':'');const art=$('selectionPanel').querySelector('canvas');if(node){const c=art.getContext('2d');c.translate(45,53);c.scale(.65,.65);drawRelay(c,first,0);}else drawIcon(art,first.type,!isBuilding);nameSignature(ents);$$('.selection-actions button').forEach(b=>b.addEventListener('click',()=>{if(state.paused)return;switch(b.dataset.action){case'attack':attackMode=true;alertMsg(T("game.167"));break;case'stop':stopUnits();break;case'all':selectArmy();break;case'special':activateSignature();break;case'repair':repairSelected();break;case'sell':sellSelected();break;case'primary':for(const b of ownBuildings(first.type))b.primary=b.id===first.id;Herald.report('primary');log(T("game.168"),'success');updateSelection(true);break;case'deploy':deploySelected();break;}}));}nameSignature(ents);const hp=ents.reduce((s,e)=>s+e.hp,0),max=ents.reduce((s,e)=>s+e.maxHp,0);if($('selectedHp')){$('selectedHp').style.width=(node?(first.owner===0?1:first.progress):hp/max)*100+'%';$('selectedHp').style.background=hp/max<.3?'#e48d6c':'#7ed5cc';}if($('selectedStats')){if(node){$('selectedStats').textContent=first.progress>0?T("game.169")+Math.floor(first.progress*100)+'%':first.owner===0?T("game.170"):T("game.171");}else if(ents.length===1){const e=first;$('selectedStats').innerHTML='<span>'+Math.ceil(e.hp)+' / '+e.maxHp+' HP</span><span>'+(e.type==='harvester'?Math.floor(e.cargo)+' / 400 ¤':isBuilding?(cfg.power>0?'+':'')+cfg.power+' ⚡'+(e.team===0&&['factory','barracks','airfield'].includes(e.type)&&Depth.lines(state,e.type)>1?' · ×'+Depth.lines(state,e.type).toFixed(1):''):(e.rank===2?T("game.172"):e.rank===1?T("game.173"):Math.round(cfg.damage*(state.tech.weapons&&e.team===0?1.25:1))+T("game.174")))+'</span>';}else $('selectedStats').textContent=Math.ceil(hp)+' HP · '+ents.filter(e=>e.order).length+T("game.175");}}
function underFire(){const el=$('selectedStats');if(!el||!state)return;const hit=Signals.squad(state,selected);let tag=el.querySelector('.under-fire');if(!hit){if(tag)tag.hidden=true;return}if(!tag){tag=document.createElement('span');tag.className='under-fire';el.append(tag)}tag.hidden=false;tag.textContent='⚠ '+hit.text;}
function repairSelected(){for(const b of [...selected].map(entity)){if(!b||b.team!==0||b.kind!=='building')continue;b.repairing=!b.repairing;if(b.repairing)Herald.report('repair');log(b.repairing?T("game.176"):T("game.177"));}updateUI(true);}
function updateCardProduction(){const groups=new Map();
 for(const group of [state.queue,state.unitQueue,state.researchQueue])for(const q of group){let list=groups.get(q.type);if(!list)groups.set(q.type,list=[]);list.push(q)}
 for(const card of $$('.build-card')){const qs=groups.get(card.dataset.type)||[],el=card.querySelector('.card-production');if(!el)continue;el.textContent=qs.length?(qs[0].ready?T("game.153"):qs[0].paused?T("game.154"):Math.floor(qs[0].progress*100)+'%')+(qs.length>1?' ×'+qs.length:''):'';el.style.display=qs.length?'block':'none';el.style.setProperty('--done',qs[0]?.ready?100:Math.floor((qs[0]?.progress||0)*100));el.classList.toggle('ready',!!qs[0]?.ready);}}
// With a working radar the staff reads the charge of the enemy weapon, exactly like its own.
function foeClock(){
 const o=state.foe?.orbit,el=$('foeClock'),show=!!o&&!state.over&&(o.shot||o.at>0&&has('radar')&&powerInfo().ok);
 el.hidden=!show;if(!show)return;
 el.dataset.hot=String(!!o.shot||o.at-state.time<30);el.textContent=Echo.L('Удар Легіону','Legion strike','Удар Легиона')+'  '+fmtTime(Math.max(0,o.shot?o.shot.until-state.time:o.at-state.time));
}
let stageFog=null;
// Every point the mission currently cares about, in the order the player should look at them.
function objectiveSpots(){
 const m=state.mission;if(!m||m.watch)return [];
 let r=[];
 if(m.echo)r=Echo.marks(state,echoApi);
 else{
  if(m.steel){const f=window.ScorchSteel.focus(state,steelApi);if(f)r.push(f)}
  if(m.frontline){const f=window.ScorchMissions.focus(state,deepApi);if(f)r.push({x:f.x,y:f.y,label:f.name||''})}
  r.push(...Director.markers(state,missionApi));const t=entity(m.target);if(t&&t.team)r.unshift({x:t.x,y:t.y,label:t.name||B[t.type]?.name||''});
 }
 const seen=[];
 return r.filter(p=>p&&Number.isFinite(p.x+p.y)&&!seen.some(q=>dist(p,q)<9)&&seen.push(p));
}
function focusObjective(){const p=objectiveSpots()[0];if(!p)return;const q=iso(p.x,p.y);camera.x=q.x;camera.y=q.y;clampCamera();canvas.focus({preventScroll:true})}
function openStage(){
 const cfg=campaignInfo();if(!cfg||!state.mission)return;
 const start=toWorld(view.w/2,view.h/2),later=Object.values(state.mission.frontline?.ids||{}).map(entity).filter(e=>e?.team===1).map(e=>({x:e.x,y:e.y,label:data(e).name})),
  far=[...objectiveSpots(),...later].filter((p,i,a)=>dist(p,start)>8&&!a.slice(0,i).some(q=>dist(p,q)<9));
 Stage.open({code:Echo.L('Місія','Mission','Миссия')+' '+String((state.mission.index??0)+1).padStart(2,'0')+'  ·  '+(cfg.region||''),name:cfg.name,goal:cfg.goal,brief:cfg.brief,stops:far.map(p=>({x:p.x,y:p.y,label:String(p.label||'')}))});
}
function updateUI(force=false){lessonUI();Stage.follow(state,()=>campaignObjective().split('\n')[0]);foeClock();updateControlUI();const p=powerInfo();$('credits').textContent=Math.floor(state.credits).toLocaleString(window.AshI18n.numberLocale);$('power').textContent=p.demand+' / '+p.supply;$('powerFill').style.width=clamp(p.demand/Math.max(1,p.supply)*100,0,100)+'%';document.querySelector('.power-resource').classList.toggle('low',!p.ok);$('powerState').textContent=p.ok?T("game.178"):T("game.179");$('powerState').style.color=p.ok?'var(--teal)':'var(--red)';$('radarLabel').textContent=state.weatherActive>0?T("game.180"):p.ok?T("game.181"):T("game.182");$('armyCount').textContent=String(state.units.filter(u=>u.team===0&&u.hp>0).length);$('clock').textContent=fmtTime(state.time);$('structureCount').textContent=String(ownBuildings().length).padStart(2,'0');$('income').textContent=state.units.some(u=>u.team===0&&u.type==='harvester'&&u.hp>0)?T("game.183"):T("game.184");$('weather').textContent=state.weatherActive>0?T("game.185"):T("game.186");$('zoomLabel').textContent=(N>=104&&view.w>720&&pointer.inside&&inMap(pointer.world.x,pointer.world.y)?'△ '+Math.round(Ridge.height(pointer.world.x,pointer.world.y)/3)+' '+Echo.L('м','m','м')+'  ·  ':'')+Math.round(camera.zoom*100)+'%';$('strikeStatus').textContent=!has('radar')?T("game.187"):!p.ok?T("game.188"):state.strikeCooldown>0?T("game.189")+fmtTime(state.strikeCooldown):T("game.190");$('strikeButton').classList.toggle('ready',has('radar')&&p.ok&&state.strikeCooldown<=0);updateExpandedUI();updateCardProduction();if(needQueue||force||state.queue.length||state.unitQueue.length||state.researchQueue?.length)renderQueue();updateSelection(force);underFire();updateFieldUI();watchUI();}
function useStrike(){if(state.paused||!state.started||state.over)return;if(!has('radar')){alertMsg(T("game.191"));return;}if(!powerInfo().ok){alertMsg(T("game.192"));return;}if(state.strikeCooldown>0){alertMsg(T("game.193"));return;}if(state.credits<strikeCost()){alertMsg(T("game.194")+strikeCost()+T("game.195"));return;}placement={type:'strike'};$('placementHint').hidden=false;$('placementHint').textContent=T("game.196");alertMsg(T("game.197"));}
function strikeAt(x,y){if(!state.started||state.paused||state.over||state.strikeCooldown>0)return;const xx=Math.round(x),yy=Math.round(y);if(!inMap(xx,yy)||!state.explored[at(xx,yy)]){alertMsg(T("game.198"));return;}if(state.credits<strikeCost()||!has('radar')||!powerInfo().ok){cancelModes();alertMsg(T("game.199"));return;}state.credits-=strikeCost();state.strikeCooldown=state.tech?.capacitors?80:100;for(const e of [...state.units,...state.buildings]){const d=dist(e,{x,y});if(d<5.5)damage(e,800*(1-d/7),{team:0,type:'orbital'});}Iron.impact(state,x,y,true);stampScar('crater',x,y,2.4);Burst.orbital(state,x,y,false,renderEngine);cancelModes();beep('cannon');Herald.report('fire');log(T("game.200"),'success');updateUI(true);}
function cancelModes(){commandMode=null;waypointHeld=false;waypointDraft.clear();canvas.style.cursor='default';placement=null;attackMode=false;mobileMode=null;$('placementHint').hidden=true;$$('#mobileOrders button').forEach(b=>b.classList.remove('active'));updateControlUI();}
let activeSlot='story';let SAVE_KEY='ashfall-save-v1',BACKUP_KEY='scorchline-save-backup-v1';let lastSaveWarning=-Infinity;
function validateSave(s){
 const size=s?.mapSize??46,point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<size&&p.y<size;
 if(!s||![46,60,80,104,Lands.SIZE].includes(size)||![1,2,3].includes(s.version)||!['dawn','legion','spectre'].includes(s.faction)||!['easy','normal','hard'].includes(s.difficulty))throw Error('Invalid save header');
 for(const k of ['time','credits','earned','kills','lost','built','wave','strikeCooldown','weather','weatherActive'])if(!Number.isFinite(s[k])||s[k]<0)throw Error('Invalid save counters');
 if(!s.camera||!['x','y','zoom'].every(k=>Number.isFinite(s.camera[k]))||s.camera.zoom<.1||s.camera.zoom>5)throw Error('Invalid save camera');
 for(const k of ['tiles','resource','explored'])if(!Array.isArray(s[k])||s[k].length!==size*size||s[k].some(v=>!Number.isFinite(v)||v<0))throw Error('Invalid save map');
 const ids=new Set();let highest=0;const identify=e=>{if(!e||!Number.isSafeInteger(e.id)||e.id<1||ids.has(e.id))throw Error('Invalid save IDs');ids.add(e.id);highest=Math.max(highest,e.id);};
 for(const [key,defs,kind]of [['units',U,'unit'],['buildings',B,'building']]){
  if(!Array.isArray(s[key])||(kind!=='unit'&&s[key].length>2000))throw Error('Invalid save roster');
  for(const e of s[key]){identify(e);if(!defs[e.type]||e.kind!==kind||![0,1].includes(e.team)||!point(e)||!Number.isFinite(e.hp)||!Number.isFinite(e.maxHp)||e.maxHp<=0||e.hp>e.maxHp)throw Error('Invalid save entity');
   if(kind==='unit'){if(!Number.isFinite(e.speed)||e.speed<=0||!Number.isFinite(e.range)||e.range<0)throw Error('Invalid save movement');for(const k of ['path','waypoints'])if(e[k]!=null&&(!Array.isArray(e[k])||e[k].length>size*size||e[k].some(p=>!point(p)&&!(k==='waypoints'&&p&&['attack','captureBuilding','repair','return'].includes(p.kind)&&Number.isSafeInteger(p.target)))))throw Error('Invalid save route');}
  }
 }
 for(const [key,defs]of [['queue',B],['unitQueue',U],['researchQueue',R]]){if(key==='researchQueue')s[key]??=[];if(!Array.isArray(s[key])||(key!=='unitQueue'&&s[key].length>100))throw Error('Invalid save production');for(const q of s[key]){identify(q);if(!defs[q.type]||!Number.isFinite(q.time)||q.time<=0||!Number.isFinite(q.progress)||q.progress<0||q.progress>1.1||!Number.isFinite(q.cost)||q.cost<0||q.paid!=null&&(!Number.isFinite(q.paid)||q.paid<0||q.paid>q.cost+.01))throw Error('Invalid save job');}}
 if(!Array.isArray(s.crystals)||s.crystals.some(p=>!point(p)))throw Error('Invalid save crystals');
 if(s.nodes!=null){if(!Array.isArray(s.nodes))throw Error('Invalid save nodes');for(const n of s.nodes){identify(n);if(!point(n)||![-1,0,1].includes(n.owner))throw Error('Invalid save relay');}}
 for(const key of ['scans','decals'])if(s[key]!=null&&!Array.isArray(s[key]))throw Error('Invalid save effects');
 if(s.surfaces!=null&&(!Array.isArray(s.surfaces)||s.surfaces.length!==size*size||s.surfaces.some(v=>![0,1,2].includes(v))))throw Error('Invalid surfaces');if(size===Lands.SIZE&&!Lands.get(s.layout))throw Error('Invalid save layout');window.ScorchRemnants?.validate(s);if(s.mission?.watch||s.mission?.id==='last-watch')watchCheck(s);if(s.mission?.echo||s.mission?.index>=4)Echo.validate(s.mission,s);if(s.mission?.frontline)window.ScorchMissions.hydrate(s.mission.frontline,s);if(s.mission!=null){if(typeof s.mission!=='object'||!Number.isInteger(s.mission.index))throw Error('Invalid save mission');if(s.mission.steel&&!window.ScorchSteel.hydrate(s.mission,s))throw Error('Invalid operation state');}
 // RC1 could write the campaign default while returning from a Legion defence.
 if(s.mission?.watch&&s.faction==='dawn'&&s.units.some(u=>u.team===0&&u.army==='legion')&&!s.units.some(u=>u.team===0&&u.army==='dawn'))s.faction='legion';
 if(s.rival===s.faction||s.mission||!['dawn','legion','spectre'].includes(s.rival))delete s.rival;
 s.uid=Math.max(Number.isSafeInteger(s.uid)?s.uid:1,highest+1);return s;
}
function readCheckpoint(){let corrupt=false;for(const key of [SAVE_KEY,BACKUP_KEY]){const raw=localStorage.getItem(key);if(!raw)continue;try{return {snapshot:validateSave(JSON.parse(raw)),backup:key===BACKUP_KEY,raw};}catch{corrupt=true;}}if(corrupt)throw Error('No valid checkpoint');return null;}
function saveGame(silent=false){if(!state.started||state.over)return false;try{
 const snapshot={...state,version:3,mapSize:N,faction,uid,camera:{...lens.savedView},controlGroups,tiles:Array.from(state.tiles),resource:Array.from(state.resource),explored:Array.from(state.explored),visible:undefined,blocked:undefined,effects:[],projectiles:state.projectiles.map(p=>({...p})),logs:[],shards:undefined,paused:false,started:true,queue:state.queue.map(q=>({...q})),unitQueue:state.unitQueue.map(q=>({...q}))};
 const raw=JSON.stringify(snapshot);validateSave(JSON.parse(raw));const previous=localStorage.getItem(SAVE_KEY);
 // Preserve only a verified prior checkpoint. setItem is atomic: a quota error keeps the current save.
 if(previous){let valid=false;try{validateSave(JSON.parse(previous));valid=true;}catch{}if(valid)try{localStorage.setItem(BACKUP_KEY,previous);}catch{}}
 localStorage.setItem(SAVE_KEY,raw);try{localStorage.setItem(scopeKey,activeSlot)}catch{}if(!silent){log(T('game.201'),'success');alertMsg(T('game.202'));beep('ready');}return true;
 }catch{if(!silent)alertMsg(T('game.203'));else if(state.time-lastSaveWarning>=90){lastSaveWarning=state.time;alertMsg(T('vertical.save.failed'),true);}return false;}}
function loadGame(){const previous={state,mapSize:N,faction,uid,camera,controlGroups,selected:[...selected]};let installed=false;try{const checkpoint=readCheckpoint();if(!checkpoint)return false;const s=checkpoint.snapshot,size=s.mapSize??46;installed=true;setMapSize(size);Doctrine.rival=s.rival;chooseFaction(s.faction);uid=s.uid;iconCache.clear();state={...s,tiles:Uint8Array.from(s.tiles),resource:Float32Array.from(s.resource),explored:Uint8Array.from(s.explored),visible:new Uint8Array(N*N),blocked:new Uint8Array(N*N),paused:false,over:false,started:true,logs:[],effects:[],projectiles:Array.isArray(s.projectiles)?s.projectiles.filter(p=>p&&['x','y','sx','sy','tx','ty','damage','total','life','splash'].every(k=>Number.isFinite(p[k]))&&p.total>0&&p.life>=0&&p.life<=p.total&&p.total<=65&&p.damage>=0&&p.damage<10000&&p.splash>=0&&p.splash<=16&&(!p.profile||p.profile===1&&['z0','z1','curve','scale'].every(k=>Number.isFinite(p[k])&&Math.abs(p[k])<900))&&['bullet','shell','rocket'].includes(p.type)).map(p=>({...p,army:Doctrine.side(p.team,faction)})):[]};hydrateExpansion();normalSpeed();$('difficulty').value=s.difficulty;if(state.mission?.watch){if(state.radio?.watchLine!=null)watchLine(state.radio.watchLine,state.radio.expires);if(state.mission.watch.offer)watchOffer(state.mission.watch.offer)}window.AshFeel?.reset();Warpaint.reset();Signals.reset();Herald.reset(faction);audioBus.reset();if(state.mission&&!state.mission.watch){selectedMission=Math.max(0,state.mission.index);$('playMode').value=state.mission.id===window.AshOperation?.id?'operation':'campaign';renderCampaignMenu();}camera={...s.camera};selected.clear();controlGroups={};for(const [key,ids]of Object.entries(s.controlGroups||{})){if(/^[0-9]$/.test(key)&&Array.isArray(ids))controlGroups[key]=[...new Set(ids.filter(id=>{const e=entity(id);return e?.team===0&&e.hp>0;}))];}cancelModes();rebuildBlocked();renderTerrain();updateVision();renderCards();updateUI(true);renderEngine?.reset();renderInterpolation=false;renderAlpha=1;lastMiniTime=-1;$('briefing').hidden=true;$('factionLabel').textContent=factionName();$('difficultyLabel').textContent={easy:T("game.090"),normal:T("game.091"),hard:T("game.092")}[state.difficulty];log(T(checkpoint.backup?'vertical.save.recovered':'game.204'),'success');if(checkpoint.backup)alertMsg(T('vertical.save.recovered'));return true;}catch{if(installed){state=previous.state;setMapSize(previous.mapSize);Doctrine.rival=previous.state?.rival;chooseFaction(previous.faction);uid=previous.uid;camera=previous.camera;controlGroups=previous.controlGroups;selected.clear();for(const id of previous.selected)selected.add(id);try{rebuildBlocked();renderTerrain();updateVision();updateUI(true);}catch{}}alertMsg(T('game.205'));return false;}}
// A crew near the event says one short thing about it, after headquarters has spoken.
let crewWord=null;
function crewCall(kind,x,y,reach=24){
 if(!Number.isFinite(x+y)||crewWord&&state.time-crewWord.at<0)return;let who=null,d=reach;
 for(const u of state.units)if(u.team===0&&u.hp>0&&!u.convoy&&U[u.type]?.damage>0){const k=Math.hypot(u.x-x,u.y-y);if(k<d){d=k;who=u}}
 if(who)crewWord={kind,type:who.type,id:who.id,at:state.time+3.6,run:state.runKey};
}
function crewTick(){
 crewWatch();
 const w=crewWord;if(!w||state.time<w.at)return;crewWord=null;const u=entity(w.id);if(w.run!==state.runKey||state.time-w.at>5||!u||u.hp<=0)return;
 const key='v19.crew.'+w.kind,text=T(key),p=fieldState();p.ack={key,until:state.time+4.5};p.ackAt=state.time;$('orderAck').textContent=text;
 audioBus.speak(text,window.AshI18n.language||'en',w.type,true,Herald.say(text));
}
function acknowledgeSpecial(key,params={}){const p=fieldState();p.ack={key,params,until:state.time+4};$('orderAck').textContent=T(key,params);}
function activateSignature(){if(!state.started||state.paused||state.over)return;const all=selectedOwnUnits(),units=all.filter(u=>['mech','hover'].includes(u.type)),own=all.filter(Drill.can);if(!units.length&&!own.length){alertMsg(T('spearhead.special.none'));return;}let changed=false;if(own.length){const {said,wait}=Drill.activate(state,own,drillApi);if(said.length){changed=true;signatureUsed();drillOrder(said)}else if(wait&&!units.length)alertMsg(Echo.L('Ще не готово: ','Not ready: ','Ещё не готово: ')+wait+Echo.L(' с','s',' с'))}for(const u of units){const status=Spear.special(u);if(status){changed=true;log(T('spearhead.special.'+status),'success');acknowledgeSpecial('spearhead.special.'+status);if(status==='braced')window.AshFeel?.brace(state,u,feelSound);else if(status==='armed')battleCue('charge',u,.8,true);}else if(u.type==='hover')alertMsg(T('spearhead.special.recharge',{seconds:Math.ceil(u.pulseCooldown||0)}));}if(changed){fieldMark('special');updateUI(true);}}
function fieldState(){return state.field??=(Field.fresh());}
function fieldMark(event){Field.mark(fieldState(),event,state.time);}
function acknowledge(kind='generic',type=null,priority=false){const p=fieldState();if(!priority&&state.time-(p.ackAt??-10)<(kind==='move'||kind==='attack'?.55:1.32))return;p.ackAt=state.time;const cls=ackClass(type),catalog=window.AshLocaleCatalogs?.en||{};let key=kind==='move'?'feel.ack.'+(faction==='legion'?'legion.'+(type==='rocket'?'rocket':'move'):U[type]?type:'generic'):kind==='attack'?(faction==='legion'?'feel.ack.legion.attack':catalog['polish.ack.attack.'+cls]?'polish.ack.attack.'+cls:'feel.ack.attack'):kind==='underfire'&&catalog['polish.ack.underfire.'+cls]?'polish.ack.underfire.'+cls:'polish.ack.'+kind;if(type&&catalog['deep.crew.'+type+'.'+kind])key='deep.crew.'+type+'.'+kind;const fk='echo.'+faction+'.'+kind,role='echo.'+type+'.'+kind,base='echo.'+kind;
 if(catalog[fk]&&p.ackSerial%3===0)key=fk;
 else if(catalog[role]&&(p.ackSerial%2===0||type==='convoy'))key=role;
 else if(!RadioBank.en[key]&&catalog[base])key=base;
 if(!RadioBank.en[key])key=ackVariant(key);p.ack={key,until:state.time+4};p.ackSerial++;$('orderAck').textContent=T(key);audioBus.speak(T(key),window.AshI18n.language||document.documentElement?.lang||'en',type,kind==='underfire',key);beep('radio',.85,{army:faction,cls:type,kind:kind.startsWith('kill')?'kill':['victory','breakthrough','firstarmor'].includes(kind)?'victory':['contact','clear','attack','underfire'].includes(kind)?kind:'move'});if(kind.startsWith('kill'))beep('stinger',.8,{kind:'kill'});else if(['victory','breakthrough','firstarmor'].includes(kind))beep('stinger',.8,{kind:'major'});}
function fieldOrder(units,kind){if(!units.length)return;window.AshFeel?.ordered(state,units,feelSound);const p=fieldState();p.orders++;fieldMark('orders');if(units.some(u=>u.order?.kind==='captureBuilding'))fieldMark('capture');acknowledge(['attack','attackmove','forcefire'].includes(kind)?'attack':'move',units[0].convoy?'convoy':units[0].type);}
function setGuidance(enabled){guidanceEnabled=!!enabled;try{localStorage.setItem('ashfall-guidance-v1',guidanceEnabled?'on':'off');}catch{}$('guidanceStart').checked=guidanceEnabled;$('guidancePause').checked=guidanceEnabled;if(state)updateFieldUI();}
function updateFieldUI(){
 const p=fieldState(),power=powerInfo(),units=state.units.filter(u=>u.team===0&&u.hp>0),buildings=ownBuildings();
 const supplySeconds=Math.ceil((state.supplyUntil?.[0]||0)-state.time);
 const tooltip=supplySeconds>0?Echo.L('Постачання −40%','Supplies −40%','Снабжение −40%')+' · '+supplySeconds+' '+Echo.L('с','s','с')+' · ⚡ '+Math.round(power.ratio*100)+'%':T(power.ok?'polish.power.ok':'polish.power.low',{reserve:Math.abs(power.supply-power.demand),ratio:Math.round(power.ratio*100)});$('power').title=tooltip;$('powerFill').title=tooltip;
 const grid=Signals.grid(power),plan=radarPlan();$('powerDetail').textContent=grid.state==='dark'?grid.label:tooltip;$('powerDetail').dataset.state=grid.state;
 document.querySelector('.power-resource').dataset.state=grid.state;$('powerRatio').hidden=!grid.short;$('powerRatio').textContent=grid.short;$('powerRatio').title=grid.label;$('app').classList.toggle('grid-down',grid.state==='dark');
 {const stock=Depth.supply(state,0),e=$('supplyRatio');e.hidden=stock>.97;e.textContent='◍ '+Math.round(100*stock)+'%';e.dataset.low=stock<.7;e.title=Echo.L('Запаси снарядів і запчастин. Без збирачів, переробки чи енергії вони тануть: гармати заряджаються довше, заводи працюють повільніше.','Stock of shells and parts. Without harvesters, a refinery or power it runs down: guns reload slower and factories slow.','Запасы снарядов и запчастей. Без сборщиков, переработки или энергии они тают: орудия заряжаются дольше, заводы работают медленнее.')}
 $('radarIntel').hidden=!plan;if(plan)$('radarIntel').textContent=Signals.intel(plan);
 if(state.started&&!state.over&&p.powerWasOk!==undefined&&p.powerWasOk!==power.ok){const key=power.ok?'polish.power.restored':'polish.power.loss';alertMsg(T(key),!power.ok);if(power.ok||!power.dark&&power.share>=.5)Herald.report(power.ok?'powerok':'power');log(T(key),power.ok?'success':'warning');}p.powerWasOk=power.ok;
 if(state.started&&!state.over){const dark=power.dark||!power.ok&&power.share<.5;if(dark&&p.gridWas===false){Herald.report('dark');const b=buildings.find(b=>['turret','coil'].includes(b.type))||buildings[0];crewCall('dark',b?.x,b?.y,60)}p.gridWas=dark;if(plan&&plan.left<50&&plan.left>8)Herald.report('heard');crewTick()}
 const harvesters=units.filter(u=>u.type==='harvester');if(harvesters.length&&!has('refinery'))$('income').textContent=T('polish.harvester.norefinery');else if(harvesters.length&&harvesters.every(u=>u.hold&&!u.order))$('income').textContent=T('polish.harvester.idle');
 const active=[...state.queue,...state.unitQueue,...state.researchQueue],context={B,U,has,classic:state.classic,credits:state.credits,power};
 const reasons=[...state.queue,...unitHeads(state.unitQueue),...state.researchQueue].map(q=>Field.queueReason(q,context));
 const reason=['funds','producer','power','ready','working','paused'].find(r=>reasons.includes(r))||'empty';$('productionStatus').textContent=T('polish.queue.'+reason,{ratio:Math.round(power.ratio*100)});$('productionStatus').dataset.state=reason;
 for(const q of active){const row=queueView.rows.get(q.id);if(row){const why=Field.queueReason(q,context);row.title=T('polish.queue.'+why,{ratio:Math.round(power.ratio*100)})+' · '+T('polish.queue.paid',{paid:Math.floor(q.paid??q.cost),cost:q.cost});row.dataset.state=why;}}
 if(placement&&B[placement.type]){const cfg=B[placement.type],supply=power.supply+Math.max(0,cfg.power),demand=power.demand+Math.max(0,-cfg.power),ok=pointer.inside&&canPlace(placement.type,Math.round(pointer.world.x),Math.round(pointer.world.y));$('placementHint').textContent=cfg.name+' · '+T('polish.placement.power',{supply,demand})+' · '+T(supply<demand?'polish.placement.low':ok?'polish.placement.valid':'polish.placement.blocked');}
 $('orderAck').textContent=p.ack?.until>state.time?ackText(p.ack):'';
 currentFieldHint=Field.advice(p,guidanceEnabled&&!state.mission?.watch&&!state.mission?.echo&&state.started&&!state.over?Field.hint({p,buildings,units,queue:state.queue,unitQueue:state.unitQueue,missionType:campaignInfo()?.type,power}):null,state.time);
 const guide=$('fieldGuide');guide.hidden=!currentFieldHint;$('missionHud').hidden=!state.mission&&!currentFieldHint&&!state.frontier;$('missionName').hidden=!state.mission;$('missionTask').hidden=!state.mission;$('app').classList.toggle('mission-running',!!state.mission);$('app').classList.toggle('field-guide-visible',!!currentFieldHint);
 if(currentFieldHint){const {id,focus,warning}=currentFieldHint,name=B[focus.type]?.name||U[focus.type]?.name||'';$('fieldTitle').textContent=T('polish.guide.'+id);$('fieldText').textContent=T('polish.guide.'+id+'.detail',{name,scheme:T('polish.primer.'+inputSettings.scheme)});$('fieldAction').textContent=T(focus.queueId?'polish.guide.place':'polish.guide.show');guide.dataset.warning=String(warning);$('fieldPeek').setAttribute('aria-label',T('deep.hints.open')+': '+$('fieldTitle').textContent);$('fieldPeekLabel').textContent=T('deep.hints.label');}
}
function focusFieldHint(){if(!currentFieldHint||state.paused||state.over)return;const f=currentFieldHint.focus;if(f.queueId){toggleProduction(f.queueId);canvas.focus({preventScroll:true});return;}if(f.build||f.unit){switchTab(f.build?'buildings':U[f.unit].producer==='barracks'?'infantry':'vehicles');const card=$$('.build-card').find(c=>c.dataset.type===(f.build||f.unit));card?.scrollIntoView?.({block:'nearest'});card?.focus?.({preventScroll:true});return;}if(f.army)selectArmy();else if(f.entity)selected=new Set([f.entity]);else if(f.type){const b=ownBuildings(U[f.type]?.producer||'hq')[0];if(b)selected=new Set([b.id]);}focusSelection();updateSelection(true);canvas.focus({preventScroll:true});}
function renderFieldDebrief(){const p=fieldState(),rows=[['order','orders'],['economy','delivery'],['unit','unit'],['contact','engagement']];$('fieldDebrief').hidden=false;$('fieldDebrief').textContent='';const title=document.createElement('h3');title.textContent=T('polish.debrief.title');$('fieldDebrief').appendChild(title);for(const [label,key]of rows){const row=document.createElement('p');row.textContent=T('polish.debrief.'+label)+' · '+(p.first[key]===undefined?T('polish.debrief.none'):fmtTime(p.first[key]));$('fieldDebrief').appendChild(row);}const total=document.createElement('p');total.textContent=T('polish.debrief.army',{count:p.trained});$('fieldDebrief').appendChild(total);}
function nearScreen(x,y){const p=toScreen(x,y),dx=(p.x-view.w/2)/(view.w/2),dy=(p.y-view.h/2)/(view.h/2),d=Math.hypot(dx,dy*1.15);return d<.55?1:d>1.35?0:1-(d-.55)/.8;}
function feelSound(type,pos){beep(type,1,pos||{});}
function feelVisible(e){const x=Math.round(e.x),y=Math.round(e.y);return inMap(x,y)&&!!state.visible[at(x,y)];}
function screenDist(x,y){const p=toScreen(x,y);return Math.hypot((p.x-view.w/2)/(view.w/2),(p.y-view.h/2)/(view.h/2));}
function fireSound(from){if(!visible(from))return;const t=from.type,kin=Roster.of(t),state_=kin==='rifle'&&from.phase==='on'?{dig:'mg',storm:'flare',lock:'snipe'}[from.mode]:null,type=state_||{cinder:'firelance',squall:'rocket',longshot:'lance',surge:'arc'}[t]||(kin==='rifle'?'shot':t==='scout'?'burst':t==='artillery'?'artillery':t==='rocket'||t==='gunship'?'rocket':t==='coil'||t==='hover'?'plasma':'cannon');beep(type,.85,{x:from.x,y:from.y,army:from.army||Doctrine.side(from.team,faction)});}
function selectFeedback(){const own=state?selectedOwnUnits():[],v=own.find(u=>U[u.type]?.producer!=='barracks')||own[0];beep('select',1,{cls:v?window.AshFeel?.engineClass(v.type):null,x:v?.x,y:v?.y});if(state){window.AshFeel?.selected(state,selectedOwnUnits());if(v)acknowledge('select',v.convoy?'convoy':v.type);}}
const ackText=a=>(a.who?a.who+' · ':'')+T(a.key,a.params||{});
function ackVariant(key){const en=window.AshLocaleCatalogs?.en||{};let n=0;while(en[key+'.v'+(n+1)]!==undefined)n++;if(!n)return key;const p=fieldState(),pick=(p.ackSerial||0)%(n+1);return pick?key+'.v'+pick:key;}
function ackClass(type){const own=Roster.of(type);if(own!==type)return Arms.foot(type)?'infantry':own==='harvester'?'generic':own;return ['tank','scout','artillery','mech','hover','harvester'].includes(type)?type:['rifle','rocket','engineer'].includes(type)?'infantry':'generic';}
const feelApi={visible:feelVisible,near:nearScreen,dist:screenDist,sound:feelSound,selected:null,say:kind=>acknowledge(kind,null,true),explode:(x,y,size)=>{state.effects.push({kind:'explosion',x,y,life:1.1,max:1.1,size,seed:Math.floor(x*31+y*7)});window.AshFeel?.impact(state,x,y,size,nearScreen);}};
audioBus.setListener((x,y)=>{const p=toScreen(x,y),dx=(p.x-view.w/2)/(view.w/2),dy=(p.y-view.h/2)/(view.h/2);const d=Math.hypot(dx,dy);return {pan:clamp(dx*.78,-1,1),d,lift:clamp((.95-camera.zoom)/.55,0,1),near:clamp(1.25-d*.85,0,1)*clamp(camera.zoom/1.05,.3,1)};});
function rememberSound(){
 const control=$('hubSound');
 if(control){control.setAttribute('aria-pressed',String(soundOn));control.title=T(soundOn?'air.off':'air.on');control.setAttribute('aria-label',control.title)}
 try{localStorage.setItem('scorchline-audio-v2',JSON.stringify(soundPreferences));}catch{}$('crewSpeech').checked=soundPreferences.crew;$('hqSpeech').checked=Herald.enabled=soundPreferences.hq;audioBus.setCrew(soundPreferences.crew);$('screenShake').checked=screenShake;$('soundStart').checked=soundPreferences.enabled;$('soundVolume').value=Math.round(soundPreferences.volume*100);$('soundButton').querySelector('i').hidden=soundOn;$('soundButton').setAttribute('aria-label',soundOn?T('game.206'):T('game.207'));$('soundButton').setAttribute('aria-pressed',String(soundOn));}
function startSound(){audioBus.setVolume(soundPreferences.volume);soundOn=soundPreferences.enabled&&audioBus.setEnabled(true);rememberSound();}
function beep(type,volume=1,pos={}){pos??={};const unit=type==='select'?selectedOwnUnits()[0]:null;audioBus.cue(type,{...pos,volume:volume*.75*(pos.volume??1),army:pos.army||Doctrine.side(pos.team??0,faction),cls:pos.cls||unit?.type,heavy:unit&&Doctrine.mass(unit.type)>=5});}
function toggleSound(){const enable=!soundOn;if(enable&&!audioBus.setEnabled(true)){alertMsg(T('game.208'));return;}if(!enable)audioBus.setEnabled(false);soundOn=enable;soundPreferences.enabled=enable;rememberSound();if(state)updateBattleAudio(1);if(enable)beep('ready');}
function battleCue(kind,anchor,volume=1,priority=false){if(!anchor||!visible(anchor))return false;const p=toScreen(anchor.x,anchor.y);if(p.x< -view.w||p.y< -view.h||p.x>view.w*2||p.y>view.h*2)return false;return audioBus.cue(kind,{x:anchor.x,y:anchor.y,size:anchor.size,volume,priority,army:anchor.army||Doctrine.side(anchor.team,faction),heavy:Doctrine.mass(anchor.type)>=5});}
// Sounds and words of the states. Nothing is heard from a place the player cannot see.
function drillCue(kind,at,k=1){if(at&&feelVisible(at))battleCue(kind,at,k)}
Blaze.hear=drillCue;
function drillSay(kind,at){if(at?.team===0)acknowledgeDrill(kind,at);else if(at&&feelVisible(at))interceptCall('mode')}
// What a crew says about its own machine: hit hard, on fire, deaf, whole again, a clean hit. One voice at a time, and nobody repeats themselves.
// The memory lives outside the state: words must not change a battle.
const talk={at:-30,run:null,said:new Map(),low:new Set(),deaf:new Set()};
function crewEvent(kind,u){
 if(!u||u.team!==0||u.kind!=='unit'||u.convoy||u.hp<=0||!feelVisible(u)||window.AshLocaleCatalogs?.en?.['v22.ack.'+(u.army||faction)+'.'+kind]===undefined)return;
 if(talk.run!==state.runKey||state.time<talk.at){talk.run=state.runKey;talk.at=-30;talk.said.clear()}
 if(state.time-talk.at<7||state.time-(talk.said.get(u.id)??-60)<30||state.time-(talk.said.get(kind)??-60)<16)return;talk.at=state.time;talk.said.set(u.id,state.time);talk.said.set(kind,state.time);acknowledgeDrill(kind,u,true)
}
// Slow changes nobody reports as an event: a repaired hull and engines that went silent.
// Until the key has been used once in this browser, the staff names it when a squad that could use it meets the enemy.
const KNOWN='scorchline-signature';let keyKnown=null,nudgeAt=-1;
function signatureKnown(){if(keyKnown==null)try{keyKnown=localStorage.getItem(KNOWN)==='1'}catch{keyKnown=true}return keyKnown}
function signatureUsed(){if(!signatureKnown()){keyKnown=true;try{localStorage.setItem(KNOWN,'1')}catch{}}}
function nudge(){
 if(signatureKnown()||!state.started||state.over||state.mission?.watch||state.time<nudgeAt&&nudgeAt-state.time<=90)return;
 const u=state.units.find(u=>u.team===0&&u.hp>0&&!u.mode&&!u.convoy&&Drill.modeOf(u)&&u.type!=='longshot'&&entity(u.target)?.hp>0);if(!u)return;nudgeAt=state.time+90;
 alertMsg(T('v22.nudge.'+(u.army||faction)),true);
}
function crewWatch(){nudge();for(const u of state.units){if(u.team!==0||u.hp<=0||Arms.foot(u.type))continue;if(u.hp<u.maxHp*.45)talk.low.add(u.id);else if(u.hp>u.maxHp*.97&&talk.low.delete(u.id))crewEvent('mended',u);if(u.stunned>.8){if(!talk.deaf.has(u.id)){talk.deaf.add(u.id);crewEvent('stalled',u)}}else talk.deaf.delete(u.id)}}
// One crew answers for the whole group.
function drillOrder(said){const [kind,u]=said[0];fieldState().orders++;fieldMark('orders');acknowledgeDrill(kind,u,true)}
function acknowledgeDrill(kind,u,priority=false){const army=u?.army||faction,key='v22.ack.'+army+'.'+kind;if(window.AshLocaleCatalogs?.en?.[key]===undefined)return;const p=fieldState();if(!priority&&state.time-(p.ackAt??-10)<2.2)return;p.ackAt=state.time;const k=ackVariant(key);p.ack={key:k,who:Crews.tag(u),until:state.time+4};p.ackSerial++;$('orderAck').textContent=ackText(p.ack);audioBus.speak(T(k),window.AshI18n.language||'en',u?.type||'rifle',false,k)}
function recordVolley(u){if(state.time<volley.at||state.time-volley.at>.18)volley={at:state.time,count:0,x:0,y:0};volley.count++;volley.x+=u.x;volley.y+=u.y;if(volley.count===3){state.effects.push({kind:'volley',x:volley.x/3,y:volley.y/3,life:.7,max:.7,seed:u.id});beep('volley',1,{x:volley.x/3,y:volley.y/3,army:u.army||Doctrine.side(u.team,faction)});}}
function updateBattleAudio(dt){
 const menu=!$('briefing').hidden,paused=!menu&&!state.over&&(state.paused||lens.frozen);
 audioSceneTimer-=dt;
 if(audioSceneTimer>0)return;
 audioSceneTimer=menu?.22:.12;
 if(!soundOn)return;
 if(!paused)Herald.tick();
 const focused=soundFocused&&!document.hidden,live=!menu&&state.started&&!paused&&!state.over&&focused;
 const frame={menu,paused,focused,started:state.started,over:!menu&&state.over,won:!!state.audioWon,army:faction,
  theatre:menu?'foundry':state.theatre,mission:state.mission?.echo?.i,storm:state.weatherActive>0,shots:0,industry:0,pan:0};
 if(live){
  feelApi.selected=selected;
  frame.levels=window.AshFeel?.engines(state,animationTime,feelApi);
  const time=state.time;
  // The score follows information already available to the player. Never sonify hidden enemies.
  let fx=0,fy=0,fw=0;
  for(const u of state.units)if(u.hp>0&&time-(u.attackAt??-99)<1.8&&(u.team===0||visible(u))){
    const k=u.type==='rifle'?.56:1,p=toScreen(u.x,u.y);frame.shots+=k;fx+=p.x*k;fy+=p.y*k;fw+=k;
    if(frame.shots>=14)break;
  }
  frame.alarm=time-(state.lastEvent?.time??-100)<3.4;
  const w=Math.max(1,view.w*.5),h=Math.max(1,view.h*.5);
  let pos=0,sum=0;
  for(const b of state.buildings){
   if(b.team||b.hp<=0)continue;
   if(time-(b.attackAt??-99)<2){const p=toScreen(b.x,b.y);frame.shots++;fx+=p.x;fy+=p.y;fw++}
   if(b.type==='hq'&&b.hit>0)frame.siege=true;
   if(b.type!=='power'&&b.type!=='factory'&&b.type!=='refinery')continue;
   const p=toScreen(b.x,b.y),x=(p.x-w)/w,y=(p.y-h)/h;
   const k=Math.max(0,1-Math.hypot(x,y)*.69)*(b.type==='power'?.44:.8);
   sum+=k;pos+=clamp(x,-1,1)*k;
  }
  frame.industry=clamp(sum*.54,0,1)*clamp(camera.zoom,.38,1)*(sum>0&&!powerInfo().ok?.35:1);
  frame.pan=sum>0?pos/sum*.72:0;
  // How far the listener is from the action: camera height, plus the way to the centre of the fire.
  const height=clamp((.98-camera.zoom)/.56,0,1);let away=0;
  if(fw){const x=(fx/fw-w)/w,y=(fy/fw-h)/h;away=clamp((Math.hypot(x,y)-.95)/2.4,0,1);frame.fightPan=clamp(x*.6,-1,1);}
  frame.far=Math.max(away,height*.85);frame.near=clamp((camera.zoom-1.05)/.85,0,1);frame.shots=Math.min(6,frame.shots);
 }
 if(state.over||menu)frame.levels=null;
 audioBus.scene(frame);
}

// Built on first use: the pause menu opens often, these two panes seldom.
function accessPanels(){for(const [id,fill]of [['pausePane-access',Access.comfort],['pausePane-controls',Access.keyPanel]]){const pane=$(id);if(!pane.hidden&&!pane.querySelector('.access-box'))fill(pane)}}
function pauseTab(id){for(const b of $$('.pause-tabs button')){const on=b.dataset.pause===id;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;$('pausePane-'+b.dataset.pause).hidden=!on}accessPanels();$('pauseModal').classList.toggle('peek',id==='graphics');if(id==='graphics')pictureLabel()}
function pause(){if(state.mission?.watch?.offer)return;renderRadioArchive();updateGraphicsLabel();if(!state.started||state.over||!$('helpModal').hidden)return;if(!state.paused){waypointHeld=false;waypointDraft.clear();drag=null;}state.paused=!state.paused;$('pauseModal').hidden=!state.paused;keys.clear();updateBattleAudio(1);}
function showBriefing(){if(state.started&&!state.over&&$('briefing').hidden)saveGame(true);renderCampaignMenu();state.paused=true;$('pauseModal').hidden=true;$('resultModal').hidden=true;$('briefing').hidden=false;showHome();updateBattleAudio(1);try{$('continueButton').hidden=!localStorage.getItem(SAVE_KEY)&&!localStorage.getItem(BACKUP_KEY);}catch{};}
function pointerPos(e){const r=canvas.getBoundingClientRect();pointer.x=e.clientX-r.left;pointer.y=e.clientY-r.top;pointer.world=toWorld(pointer.x,pointer.y);pointer.inside=true;}
function pickScreen(sx,sy,all=true){
 let best=null,bestDepth=-Infinity;pickStats.candidates=0;pickStats.masksBuilt=0;
 for(const e of [...state.buildings,...state.units,...(state.nodes||[])]){
  if(e.hp<=0||!visible(e)||(!all&&e.team!==0))continue;
  const rendered=displayPosition(e),p=toScreen(rendered.x,rendered.y),z=camera.zoom,lx=(sx-p.x)/z,ly=(sy-p.y)/z;
  const unit=e.kind==='unit',air=!!U[e.type]?.flying,inf=U[e.type]?.producer==='barracks',rx=e.kind==='building'?Math.max(48,Math.min(115,B[e.type].size*34)):e.kind==='node'?28:inf?13:air?64:65,top=e.kind==='building'?130:e.kind==='node'?65:air?110:inf?36:e.type==='mech'?66:e.type==='squall'?96:85;
  if(Math.abs(lx)>rx+4||ly< -top-4||ly>25)continue;
  pickStats.candidates++;let ok=false;
  // Generous body hit areas track moving/animated troops, not individual thin legs or barrels.
  if(unit){const cy=air?-55:inf?-15:e.type==='mech'?-25:-19,ex=inf?8:air?35:e.type==='mech'?19:['mcv','harvester','bastion','squall','longshot'].includes(e.type)?33:27,ey=inf?15:air?21:e.type==='mech'?27:['mcv','harvester','bastion','squall','longshot'].includes(e.type)?24:18;ok=(lx/ex)**2+((ly-cy)/ey)**2<=1;}
  if(e.kind==='node')ok=Math.abs(lx)<24&&Math.abs(ly+20)<30;
  if(!ok&&e.kind!=='node'){
   const directions=unit?(window.AshModels?.framesFor(e.type)||32):32,quant=a=>((Math.round((a||0)/TAU*directions)%directions)+directions)%directions,angle=quant(rendered.angle),aim=quant(rendered.aimAngle);
   const key=e.kind+':'+e.type+':'+artTeam(e.team)+':'+faction+':'+(unit?angle+':'+aim:'')+':'+(window.AshModels?.ready||0)+':'+(window.AshBuildings?.ready||0)+':'+(window.AshInfantry?.ready||0);
   let mask=hitCache.get(key);
   if(!mask){const c=document.createElement('canvas');c.width=240;c.height=190;const g=c.getContext('2d');g.translate(120,135);if(e.kind==='building')g.drawImage(makeSprite(e.type,e.team),-120,-135,240,190);else{if(air)g.translate(0,-38);unitArt(g,e.type,e.team,angle/directions*TAU,0,aim/directions*TAU);}const pixels=g.getImageData(0,0,240,190).data;mask=new Uint8Array(240*190);for(let j=0;j<mask.length;j++)mask[j]=pixels[j*4+3];if(hitCache.size>=180)hitCache.delete(hitCache.keys().next().value);hitCache.set(key,mask);pickStats.masksBuilt++;}
   const x=Math.round(lx+120),y=Math.round(ly+135),pad=unit?3:1;
   if(x>=0&&x<240&&y>=0&&y<190)for(let dy=-pad;dy<=pad&&!ok;dy++)for(let dx=-pad;dx<=pad;dx++)if(x+dx>=0&&x+dx<240&&y+dy>=0&&y+dy<190&&mask[(y+dy)*240+x+dx]>145){ok=true;break;}
  }
  const depth=rendered.x+rendered.y+(unit?.3:.15)+(air?3:0);if(ok&&depth>bestDepth){best=e;bestDepth=depth;}
 }
 return best;
}
function setInputSettings(patch){if(['classic','modern'].includes(patch.scheme))inputSettings.scheme=patch.scheme;if(typeof patch.edgeScroll==='boolean')inputSettings.edgeScroll=patch.edgeScroll;try{localStorage.setItem('scorchline-controls-v2',JSON.stringify(inputSettings));}catch{}cancelModes();updateControlUI();canvas.focus({preventScroll:true});}
function updateControlUI(){$('startMouseScheme').value=inputSettings.scheme;$('primerScheme').textContent=T('polish.primer.'+inputSettings.scheme);$('primerHelpScheme').textContent=T('polish.primer.'+inputSettings.scheme);$('mouseScheme').value=inputSettings.scheme;$('edgeScroll').checked=inputSettings.edgeScroll;$('quickScheme').textContent=inputSettings.scheme==='classic'?T("game.209"):T("game.210");$('mouseHint').textContent=inputSettings.scheme==='classic'?T("game.211"):T("game.212");const mode=placement?T("game.213"):commandMode==='repair'?T("game.214"):commandMode==='sell'?T("game.215"):attackMode?T("game.216"):mobileMode==='move'?T("game.217"):mobileMode==='patrol'?T("game.218"):waypointHeld?T("game.219"):selectedOwnUnits().length?T("game.220")+selectedOwnUnits().length:T("game.221");$('commandModeLabel').textContent=mode;for(const [id,active]of [['orderMove',mobileMode==='move'],['orderAttack',attackMode],['orderPatrol',mobileMode==='patrol']])$(id).classList.toggle('active',!!active);const selectedAny=[...selected].some(id=>entity(id)?.team===0&&entity(id)?.hp>0);for(const id of ['orderMove','orderAttack','orderStop','orderGuard','orderPatrol','orderScatter','orderFocus'])$(id).disabled=id==='orderFocus'?!selectedAny:!selectedOwnUnits().length;$('orderDeploy').disabled=![...selected].some(id=>{const e=entity(id);return e?.team===0&&e.hp>0&&['mcv','hq'].includes(e.type)});}
function setOrderMode(mode){if(!state.started||state.paused||state.over)return;if(!selectedOwnUnits().length){alertMsg(T("game.222"));return;}cancelModes();if(mode==='attack')attackMode=true;else mobileMode=mode;canvas.style.cursor='crosshair';updateControlUI();canvas.focus({preventScroll:true});setStatus(mode==='attack'?T("game.216"):mode==='patrol'?T("game.223"):T("game.217"),T("game.224"));}
function selectFiltered(kind){selected.clear();for(const u of state.units){if(u.team!==0||u.hp<=0)continue;const combat=U[u.type].damage>0,p=toScreen(u.x,u.y);if(kind==='harvesters'?u.type==='harvester':combat&&(kind==='idle'?!u.order&&!u.target:kind==='screen'?p.x>=0&&p.x<=view.w&&p.y>=0&&p.y<=view.h:true))selected.add(u.id);}updateSelection(true);updateControlUI();}
function patrolUnits(x,y){if(state.paused||state.over)return;let i=0;for(const u of selectedOwnUnits()){if(!U[u.type].damage)continue;resetUnitOrder(u);u.hold=false;const a=i++*2.399,r=Math.sqrt(i-1)*.57,to=U[u.type].flying?{x:clamp(x+Math.cos(a)*r,1,N-2),y:clamp(y+Math.sin(a)*r,1,N-2)}:nearestFree(x+Math.cos(a)*r,y+Math.sin(a)*r,u);if(to)u.order={kind:'patrol',...to,from:{x:u.x,y:u.y},to,leg:0};}if(i){fieldState().orders++;fieldMark('orders');acknowledge('patrol',null,true);}cancelModes();state.effects.push({kind:'ping',x,y,life:1,max:1});updateControlUI();}
function selectedOwnUnits(){return state.units.filter(u=>u.hp>0&&u.team===0&&selected.has(u.id));}
function selectTarget(target,shift=false){
 if(!shift)selected.clear();
 if(target){if(shift&&selected.has(target.id))selected.delete(target.id);else{if(shift&&[...selected].some(id=>entity(id)?.team!==target.team||entity(id)?.kind!==target.kind))selected.clear();selected.add(target.id);}selectFeedback();if(target.team===0&&target.kind==='building'&&['factory','airfield','barracks'].includes(target.type))switchTab(target.type==='barracks'?'infantry':'vehicles');}
 updateSelection(true);
}
function cursorFor(target,mods={}){
 if(placement||attackMode||mobileMode||commandMode||mods.ctrlKey||mods.altKey||waypointHeld)return 'crosshair';
 if(drag?.mode==='pan'||drag?.mode==='right'&&drag.moved)return 'grabbing';
 if(target?.team===1&&selectedOwnUnits().length)return 'crosshair';
 return target?'pointer':selectedOwnUnits().length?'crosshair':'default';
}
function handlePointerDown(e){
 if(!state.started||state.paused||state.over||![0,1,2].includes(e.button)||drag)return;pointerPos(e);canvas.focus({preventScroll:true});try{canvas.setPointerCapture(e.pointerId);}catch{}
 const touch=e.pointerType==='touch',pan=e.button===1||e.button===0&&touch&&!mobileMode&&!placement&&!attackMode&&!commandMode;
 drag={pointerId:e.pointerId,x:pointer.x,y:pointer.y,lastX:pointer.x,lastY:pointer.y,world:{...pointer.world},mode:pan?'pan':e.button===2?'right':'select',touch,time:performance.now(),moved:false,shift:!!e.shiftKey,ctrl:!!e.ctrlKey,alt:!!e.altKey};e.preventDefault();
}
canvas.addEventListener('pointerdown',handlePointerDown);
function handlePointerMove(e){
 if(drag&&e.pointerId!==drag.pointerId)return;pointerPos(e);
 if(drag&&(drag.mode==='pan'||drag.mode==='right')){
  const dx=pointer.x-drag.lastX,dy=pointer.y-drag.lastY;if(Math.hypot(pointer.x-drag.x,pointer.y-drag.y)>6)drag.moved=true;
  if(drag.moved){const speed=drag.mode==='right'?1.65:1;camera.x-=dx*speed/camera.zoom;camera.y-=dy*speed/camera.zoom;clampCamera();pointer.world=toWorld(pointer.x,pointer.y);}drag.lastX=pointer.x;drag.lastY=pointer.y;
 }
 if(drag)return;const now=performance.now();if(now-lastHoverTime<32)return;lastHoverTime=now;const ent=pickScreen(pointer.x,pointer.y);pointer.entity=ent?.id;canvas.style.cursor=cursorFor(ent,e);
}
canvas.addEventListener('pointermove',handlePointerMove);
let lastTap={time:0,x:0,y:0};
function handlePointerUp(e){
 if(!drag||e.pointerId!==drag.pointerId)return;pointerPos(e);const d=drag;drag=null;try{canvas.releasePointerCapture(e.pointerId);}catch{}if(state.paused||state.over)return;
 const moved=Math.hypot(pointer.x-d.x,pointer.y-d.y);
 if(d.mode==='right'){if(d.moved)return;if(placement||attackMode||mobileMode||commandMode||waypointHeld)cancelModes();else if(inputSettings.scheme==='modern')issueOrder(pointer.world.x,pointer.world.y,pickScreen(pointer.x,pointer.y),d.shift,{exact:true,forceMove:d.alt,forceFire:d.ctrl&&!d.shift,attackMove:d.ctrl&&d.shift});else{selected.clear();updateSelection(true);}canvas.style.cursor='default';return;}
 if(d.mode==='pan'&&(d.moved||!d.touch))return;
 if(placement){if(placement.type==='strike')strikeAt(pointer.world.x,pointer.world.y);else if(placement.type==='scan'||placement.type==='emp')activateSupportAt(placement.type,pointer.world.x,pointer.world.y);else placeBuilding(pointer.world.x,pointer.world.y);return;}
 const target=pickScreen(pointer.x,pointer.y);
 if(commandMode){if(target?.team===0&&target.kind==='building'){if(commandMode==='repair'){target.repairing=!target.repairing;updateUI(true);}else{const previous=selected;selected=new Set([target.id]);sellSelected();selected=new Set([...previous].filter(id=>entity(id)?.hp>0));updateSelection(true);}}return;}
 const mods={exact:true,forceMove:d.alt,forceFire:d.ctrl&&!d.shift,attackMove:d.ctrl&&d.shift,moveOnly:mobileMode==='move'};
 if(mobileMode==='patrol'){patrolUnits(pointer.world.x,pointer.world.y);return;}if(attackMode||mobileMode||mods.forceMove||mods.forceFire||mods.attackMove||waypointHeld){issueOrder(pointer.world.x,pointer.world.y,target,d.shift&&!waypointHeld,mods);return;}
 if(d.mode==='select'&&moved>8){
  if(!d.shift)selected.clear();else for(const id of [...selected])if(entity(id)?.kind!=='unit'||entity(id)?.team!==0)selected.delete(id);
  const x1=Math.min(d.x,pointer.x),y1=Math.min(d.y,pointer.y),x2=Math.max(d.x,pointer.x),y2=Math.max(d.y,pointer.y);
  for(const u of state.units){const shown=displayPosition(u),p=toScreen(shown.x,shown.y);p.y-=(U[u.type].flying?52:U[u.type].producer==='barracks'?16:18)*camera.zoom;if(u.hp>0&&u.team===0&&p.x>=x1&&p.x<=x2&&p.y>=y1&&p.y<=y2)selected.add(u.id);}updateSelection(true);if(selected.size)selectFeedback();return;
 }
 const now=performance.now(),ownUnits=selectedOwnUnits(),producer=[...selected].map(entity).find(b=>b?.team===0&&b.kind==='building'&&['factory','barracks','airfield'].includes(b.type));
 if(d.touch){
  if(now-lastTap.time<330&&Math.hypot(lastTap.x-pointer.x,lastTap.y-pointer.y)<35&&selected.size){issueOrder(pointer.world.x,pointer.world.y,target,false,{exact:true});lastTap.time=0;return;}
  lastTap={time:now,x:pointer.x,y:pointer.y};selectTarget(target,d.shift);return;
 }
 // Classic C&C: friendly click selects; enemy/ground click gives the current selection an order.
 if(!d.shift&&selected.has(target?.id)&&now-lastClick.time<330&&lastClick.id===target.id&&((target.kind==='unit'&&target.type==='mcv')||(target.kind==='building'&&target.type==='hq'))){deploySelected(target);lastClick.time=-1000;return;}
 lastClick={id:target?.id,time:now};
 const engineerAction=target?.kind==='building'&&ownUnits.some(u=>u.type==='engineer')&&(!d.shift&&target.team===0||target.team===1);
 const harvesterUnload=target?.type==='refinery'&&target.team===0&&ownUnits.length&&ownUnits.every(u=>u.type==='harvester');
 if(inputSettings.scheme==='classic'&&!d.shift&&(ownUnits.length&&(!target||target.team!==0||engineerAction||harvesterUnload)||producer&&!target)){
  issueOrder(pointer.world.x,pointer.world.y,target,false,{exact:true});return;
 }
 selectTarget(target,d.shift);
}
canvas.addEventListener('pointerup',handlePointerUp);window.addEventListener('pointerup',e=>{if(e.target!==canvas&&drag)handlePointerUp(e);});window.addEventListener('pointermove',e=>{if(e.target!==canvas&&drag)handlePointerMove(e);});
canvas.addEventListener('pointercancel',e=>{if(!e||!drag||e.pointerId===drag.pointerId)drag=null;});canvas.addEventListener('lostpointercapture',e=>{if(drag&&e.pointerId===drag.pointerId&&e.buttons===0)drag=null;});canvas.addEventListener('pointerleave',()=>{pointer.inside=false;pointer.entity=null;});canvas.addEventListener('contextmenu',e=>e.preventDefault());

function zoomAt(amount,x=view.w/2,y=view.h/2){const before=toWorld(x,y);camera.zoom=clamp(camera.zoom*amount,.37,3);const after=toWorld(x,y),delta=relative(after.x,after.y,before.x,before.y);camera.x+=delta.x;camera.y+=delta.y;clampCamera();updateUI();}
canvas.addEventListener('wheel',e=>{e.preventDefault();pointerPos(e);zoomAt(e.deltaY>0?.91:1.1,pointer.x,pointer.y);},{passive:false});
function miniMove(e){if(state.classic&&(!has('radar')||!powerInfo().ok)||Front.blind(state))return;const r=mini.getBoundingClientRect(),px=(e.clientX-r.left)*mini.width/r.width,py=(e.clientY-r.top)*mini.height/r.height;camera.x=(px-mini.width/2)/((mini.width-20)/(N*TW));camera.y=(py-10)/((mini.height-20)/(N*TH));clampCamera();}
let miniDrag=false;mini.addEventListener('pointerdown',e=>{if(!state.started)return;miniDrag=true;mini.setPointerCapture(e.pointerId);miniMove(e);});mini.addEventListener('pointermove',e=>{if(!state.started)return;if(miniDrag)miniMove(e);const r=mini.getBoundingClientRect(),px=(e.clientX-r.left)*mini.width/r.width,py=(e.clientY-r.top)*mini.height/r.height,a=(px-mini.width/2)/((mini.width-20)/(N*TW)),b=(py-10)/((mini.height-20)/(N*TH));miniPlace={x:a/TW+b/TH,y:b/TH-a/TW};lastMiniTime=-1;});mini.addEventListener('pointerleave',()=>{miniPlace=null;lastMiniTime=-1});mini.addEventListener('pointerup',()=>miniDrag=false);mini.addEventListener('pointercancel',()=>miniDrag=false);
function switchTab(tab){if(tab==='units')tab='vehicles';currentTab=tab;$$('.tabs button').forEach(btn=>{const active=btn.dataset.tab===tab;btn.classList.toggle('active',active);btn.setAttribute('aria-selected',String(active));});renderCards();}
$$('.tabs button').forEach(btn=>btn.addEventListener('click',()=>switchTab(btn.dataset.tab)));
$$('.faction-choice').forEach(btn=>btn.addEventListener('click',()=>{chooseFaction(btn.dataset.faction);if(faction==='legion'){$('playMode').value='skirmish';renderCampaignMenu();}if(!state.started)renderCards();}));
// The opponent of a skirmish. The campaign and the single operations always meet the Legion or Dawn of their story.
const chosenRival=()=>$('playMode')?.value==='skirmish'&&$('rivalSelect')?.value!==faction?$('rivalSelect')?.value:null;
function prepareMap(task,armies=faction,rival=chosenRival()){
 Doctrine.rival=rival;
 const panel=$('mapLoading');if(!panel.hidden)return;
 sharpArt();startSound();panel.textContent=Echo.L('Розгортання карти','Preparing terrain','Развёртывание карты')+'   /   SCORCHLINE';panel.hidden=false;
 const ready=Promise.allSettled([AshMaterials.load(),AshProps.load(),AshProps.loadScenery(),AshModels.load(armies),Clutter.load(),Cliffs.load(),AshBuildings.load(armies),ScorchRemnants.load()]);
 ready.then(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{try{task()}finally{panel.hidden=true;lastFrame=performance.now();fieldArmies()}})))}
 for(const tab of $$('.pause-tabs button')){tab.addEventListener('click',()=>pauseTab(tab.dataset.pause));tab.addEventListener('keydown',e=>{const all=$$('.pause-tabs button'),k=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!k)return;e.preventDefault();e.stopPropagation();const next=all[(all.indexOf(tab)+k+all.length)%all.length];pauseTab(next.dataset.pause);next.focus()})}
 $('startButton').addEventListener('click',()=>prepareMap(beginSelectedOperation));$('continueButton').addEventListener('click',()=>{const s=readCheckpoint()?.snapshot;prepareMap(loadGame,s?.faction,s?.rival)});$('pauseButton').addEventListener('click',pause);$('resumeButton').addEventListener('click',pause);$('soundButton').addEventListener('click',toggleSound);$('saveButton').addEventListener('click',()=>saveGame());$('savePauseButton').addEventListener('click',()=>saveGame());$('restartButton').addEventListener('click',showBriefing);$('playAgainButton').addEventListener('click',()=>{if(state.mission?.watch)return prepareMap(startWatch);if(state.skirmish)return startSkirmish({...Skirmish.last(),...Skirmish.decode(state.skirmish.code),army:faction,seed:''});if(state.mission&&!state.mission.completed){if(state.mission.id===window.AshOperation?.id)startOperation();else startMission(state.mission.index);}else showBriefing();});$('homeButton').addEventListener('click',focusBase);$('zoomIn').addEventListener('click',()=>zoomAt(1.15));$('zoomOut').addEventListener('click',()=>zoomAt(1/1.15));$('strikeButton').addEventListener('click',useStrike);
function openHelp(){Manual.fill();helpWasPaused=state.paused;state.paused=true;keys.clear();$('helpModal').hidden=false;}
function closeHelp(){$('helpModal').hidden=true;if(!helpWasPaused&&!state.over)state.paused=false;}
$('helpButton').addEventListener('click',openHelp);$('closeHelp').addEventListener('click',closeHelp);$('helpModal').addEventListener('pointerdown',e=>{if(e.target===$('helpModal'))closeHelp();});
$('mobileAll').addEventListener('click',selectArmy);$('mobileMove').addEventListener('click',()=>{mobileMode=mobileMode==='move'?null:'move';attackMode=false;$$('#mobileOrders button').forEach(b=>b.classList.remove('active'));$('mobileMove').classList.toggle('active',mobileMode==='move');if(mobileMode)alertMsg(T("game.225"));});$('mobileAttack').addEventListener('click',()=>{mobileMode=mobileMode==='attack'?null:'attack';attackMode=false;$$('#mobileOrders button').forEach(b=>b.classList.remove('active'));$('mobileAttack').classList.toggle('active',mobileMode==='attack');if(mobileMode)alertMsg(T("game.226"));});
function focusSelection(){const ents=[...selected].map(entity).filter(e=>e?.hp>0);if(!ents.length)return;const p=iso(ents.reduce((v,e)=>v+e.x,0)/ents.length,ents.reduce((v,e)=>v+e.y,0)/ents.length);camera.x=p.x;camera.y=p.y;clampCamera();}
function selectType(){const types=new Set(selectedOwnUnits().map(u=>u.type));if(!types.size)return;const now=performance.now(),all=now-lastTypeTime<650;lastTypeTime=now;for(const u of state.units){const p=toScreen(u.x,u.y);if(u.team===0&&u.hp>0&&types.has(u.type)&&(all||p.x>=0&&p.x<=view.w&&p.y>=0&&p.y<=view.h))selected.add(u.id);}updateSelection(true);}
function commitWaypoints(){waypointHeld=false;const committed=[];for(const [id,orders]of waypointDraft){const u=entity(id);if(!u||u.hp<=0||!orders.length)continue;resetUnitOrder(u);u.hold=false;u.order=orders[0];u.waypoints=orders.slice(1);u.target=u.order.kind==='attack'?u.order.target:null;committed.push(u);}if(committed.length)fieldOrder(committed,committed[0].order.kind);waypointDraft.clear();setStatus(T("game.227"),T("game.228"));}
function setCommandMode(mode){cancelModes();commandMode=mode;$('placementHint').hidden=false;$('placementHint').textContent=mode==='repair'?T("game.229"):T("game.230");canvas.style.cursor='crosshair';}
function rawKey(e){return /^Key[A-Z]$/.test(e.code||'')?e.code.slice(3).toLowerCase():/^Digit[0-9]$/.test(e.code||'')?e.code.slice(5):e.key.toLowerCase();}
// Ctrl and Alt combinations keep their letters; a plain key goes through the player's own table.
function gameKey(e){const k=rawKey(e);return e.ctrlKey||e.metaKey||e.altKey?k:Access.translate(e,k)}
window.addEventListener('keydown',e=>{
 if(['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName)||e.target?.isContentEditable)return;
 const k=gameKey(e);
 if(!$('mapLoading').hidden||document.querySelector('#creditsDialog[open]'))return;
 if(!$('briefing').hidden){if(k==='escape')showHome();return}
 if(state?.mission?.watch?.offer&&!state.over){if(!e.repeat&&['1','2','3'].includes(k))watchPick(Number(k)-1);return}
 if(k==='y'&&state?.started&&!state.over&&!state.paused&&!e.repeat&&!e.ctrlKey&&!e.metaKey){e.preventDefault();$('rateToggle').click();return}
 if(k==='tab'&&!e.shiftKey&&e.target===canvas&&state.started&&!state.paused&&!state.over&&$('briefing').hidden){e.preventDefault();toggleSidebar();return;}
 if(k==='escape'){e.preventDefault();if(!$('helpModal').hidden){closeHelp();return;}if(placement||attackMode||mobileMode||commandMode||waypointHeld){cancelModes();return;}if(!$('briefing').hidden||!$('resultModal').hidden)return;pause();return;}
 if(k==='f1'||k==='?'){e.preventDefault();$('helpModal').hidden?openHelp():closeHelp();return;}
 if(!state.started||state.over||!$('briefing').hidden||!$('mapLoading').hidden)return;
 if(k==='p'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();if(!e.repeat)pause();return;}if(state.paused)return;
 if((e.ctrlKey||e.metaKey)&&k==='s'){e.preventDefault();saveGame();return;}
 if(/^[0-9]$/.test(k)){e.preventDefault();if(e.repeat)return;if(e.ctrlKey||e.metaKey){controlGroups[k]=[...selected].filter(id=>entity(id)?.team===0);log(T("game.231")+k+T("game.232"));beep('groupset');acknowledgeSpecial('feel.group.saved',{n:k});$('orderAck').textContent=T('feel.group.saved',{n:k});lastGroup={key:'',time:-1000};}else{selected=new Set((controlGroups[k]||[]).filter(id=>entity(id)?.hp>0));updateSelection(true);if(selected.size)selectFeedback();if(lastGroup.key===k&&performance.now()-lastGroup.time<450)focusSelection();lastGroup={key:k,time:performance.now()};}return;}
 if(e.ctrlKey||e.metaKey)return;
 if(e.altKey&&'qwertyuioplk'.includes(k)){e.preventDefault();if(currentTab==='research')return;const isUnit=['units','infantry','vehicles'].includes(currentTab),type=(isUnit?cardTypes():Object.keys(B)).find(t=>(isUnit?U[t]:B[t]).hot?.toLowerCase()===k);if(type)productionPortrait(type,isUnit);return;}
 if(['arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();keys.add(k);return;}
 if(e.repeat)return;
 switch(k){
  case 'a':e.preventDefault();setOrderMode('attack');break;
  case 'm':e.preventDefault();setOrderMode('move');break;
  case 'r':e.preventDefault();setOrderMode('patrol');break;
  case 'c':e.preventDefault();focusSelection();break;
  case 'q':e.preventDefault();selectFiltered('idle');break;
  case 'e':e.preventDefault();selectFiltered('screen');break;
  case 'w':e.preventDefault();selectFiltered('harvesters');break;
  case 's':e.preventDefault();cancelModes();stopUnits();break;
  case 'g':e.preventDefault();guardUnits();break;
  case 'd':e.preventDefault();deploySelected();break;
  case 'j':e.preventDefault();activateSignature();break;
  case 'x':e.preventDefault();scatterUnits();break;
  case 't':e.preventDefault();selectType();break;
  case 'z':e.preventDefault();waypointHeld=true;waypointDraft.clear();setStatus(T("game.233"),T("game.234"));break;
  case 'h':e.preventDefault();focusBase();break;
  case ' ':e.preventDefault();if(state.lastEvent){const p=iso(state.lastEvent.x,state.lastEvent.y);camera.x=p.x;camera.y=p.y;}break;
  case 'k':e.preventDefault();setCommandMode(commandMode==='repair'?null:'repair');if(!commandMode)cancelModes();break;
  case 'l':e.preventDefault();setCommandMode(commandMode==='sell'?null:'sell');if(!commandMode)cancelModes();break;
  case 'f':e.preventDefault();selectArmy();break;
  case 'b':switchTab('buildings');break;
  case 'v':switchTab('vehicles');break;
  case 'n':switchTab('research');break;
  case '+':case '=':zoomAt(1.12);break;
  case '-':zoomAt(1/1.12);break;
 }
});
window.addEventListener('keyup',e=>{const k=Access.translate(e,rawKey(e));keys.delete(k);if(k==='z'&&waypointHeld)commitWaypoints();});
function clearInput(){keys.clear();drag=null;waypointHeld=false;waypointDraft.clear();pointer.inside=false;}
window.addEventListener('blur',()=>{clearInput();soundFocused=false;audioBus.focus(false);});window.addEventListener('focus',()=>{soundFocused=true;audioBus.focus(!document.hidden);});document.addEventListener('visibilitychange',()=>{clearInput();audioBus.focus(!document.hidden&&soundFocused);if(document.hidden&&state.started&&!state.over&&!state.paused){if(state.mission?.watch?.offer){saveGame(true);return}state.paused=true;$('pauseModal').hidden=false;saveGame(true);}});window.addEventListener('resize',resize);window.addEventListener('beforeunload',()=>{if($('briefing').hidden)saveGame(true);audioBus.destroy();});

function loop(now){if(!$('briefing').hidden&&!rendererResizePending){if(soundOn&&state)updateBattleAudio(Math.min(.2,Math.max(0,now-lastFrame)/1000));if(!$('briefing').classList.contains('home-on'))Inspection.draw(now);lastFrame=now;frameCount++;requestAnimationFrame(loop);return}if(rendererResizePending){resize();rendererResizePending=false;}const elapsed=lastFrame?Math.max(0,(now-lastFrame)/1000):.016,realDt=Math.min(.06,elapsed);lastFrame=now;frameDt=realDt;animationTime+=realDt*lens.rate;window.AshFeel?.configure({reducedMotion:renderEngine?.reducedMotion,quality:renderEngine?.resolvedQuality,shake:screenShake});window.AshFeel?.frame(realDt*lens.rate);if(state&&$('briefing').hidden){if(state.started&&!state.paused&&!state.over&&!state.mission?.watch?.offer&&!lens.frozen&&!Stage.active){if(renderEngine){renderAlpha=renderEngine.clock.advance(elapsed*(lens.active?lens.rate:gameRate),dt=>{if(!state.over)tick(dt);},()=>renderEngine.capture(state.units));renderInterpolation=true;}else tick(Math.min(realDt,.045)*(lens.active?lens.rate:gameRate));const speed=520*realDt/camera.zoom;let dx=0,dy=0;if(keys.has('arrowup'))dy--;if(keys.has('arrowdown'))dy++;if(keys.has('arrowleft'))dx--;if(keys.has('arrowright'))dx++;if(inputSettings.edgeScroll&&pointer.inside&&!drag&&!placement&&!commandMode){const edge=12;if(pointer.x<edge)dx--;else if(pointer.x>view.w-edge)dx++;if(pointer.y<edge)dy--;else if(pointer.y>view.h-edge)dy++;}if(dx||dy||drag){glide=null}if(glide){glide.t=Math.min(1,glide.t+realDt/(renderEngine?.reducedMotion?.01:.7));const k=glide.t*glide.t*(3-2*glide.t);camera.x=glide.sx+(glide.x-glide.sx)*k;camera.y=glide.sy+(glide.y-glide.sy)*k;clampCamera();if(glide.t>=1)glide=null}if(dx||dy){camera.x+=dx*speed;camera.y+=dy*speed;clampCamera();pointer.world=toWorld(pointer.x,pointer.y);}uiTimer-=realDt;if(uiTimer<=0){updateUI();uiTimer=.2;}}else{renderInterpolation=false;renderEngine?.clock.reset();}if(alertTimer>0){alertTimer-=realDt;if(alertTimer<=0)$('alertBanner').classList.remove('visible');}lens.step(realDt);Stage.step(realDt);updateRadioUI();updateBattleAudio(realDt);
 // The lens may remain frozen for several minutes. Redraw only when framing changes.
 const frameKey=lens.frozen?[camera.x,camera.y,camera.zoom,state.time,view.w,view.h,view.dpr].join('/'):'';
 if(!frameKey||frameKey!==frozenView)draw();frozenView=frameKey;}frameCount++;requestAnimationFrame(loop);}

function cancelProduction(id){if(state.paused)return;const q=[...state.queue,...state.unitQueue,...state.researchQueue].find(q=>q.id===id);if(!q)return;state.credits+=q.paid??q.cost;state.queue=state.queue.filter(v=>v.id!==id);state.unitQueue=state.unitQueue.filter(v=>v.id!==id);state.researchQueue=state.researchQueue.filter(v=>v.id!==id);Herald.report('cancel');log(T("game.235")+(q.isResearch?R[q.type].name:q.isUnit?U[q.type].name:B[q.type].name));beep('order');if(placement?.queueId===id)cancelModes();renderCards();updateUI(true);}
function issueOrder(x,y,target=null,append=false,modifiers={}){
 if(!state.started||state.paused||state.over)return;
 const prior=selectedOwnUnits().map(u=>({u,salvo:u.salvo,order:u.order,path:u.path,pathGoal:u.pathGoal,target:u.target,waypoints:u.waypoints||[],hold:u.hold,repath:u.repath,guard:u.guard,deploying:u.deploying,harvestTarget:u.harvestTarget,returning:u.returning,captureTime:u.captureTime}));
 executeOrder(x,y,target,modifiers);
 for(const p of prior){
  const next=p.u.order;
  if(waypointHeld){const orders=waypointDraft.get(p.u.id)||[];if(next&&orders.length<20)orders.push({...next});waypointDraft.set(p.u.id,orders);const {u,...previous}=p;Object.assign(u,previous);}
  else if(append&&p.order){const {u,...previous}=p;Object.assign(u,previous);u.waypoints=[...p.waypoints,next].filter(Boolean).slice(0,20);}
  else p.u.waypoints=[];
 }
 if(!waypointHeld)fieldOrder(prior.map(p=>p.u).filter(u=>u.order),prior[0]?.u.order?.kind);
}

function checkClassicVictory(){if(state.mission)return;if(!state.classic||state.over)return;for(const team of [0,1]){if(!state.buildings.some(b=>b.team===team&&b.hp>0&&b.type!=='wall')&&!state.units.some(u=>u.team===team&&u.type==='mcv'&&u.hp>0)){finish(team===1);return;}}}
function deploySelected(requested=null){
 if(state.paused||state.over)return;
 const e=requested||[...selected].map(entity).find(e=>e?.team===0&&e.hp>0&&((e.kind==='unit'&&e.type==='mcv')||(e.kind==='building'&&e.type==='hq')));if(!e)return;
 if(e.kind==='building'){if(state.mission?.protected.includes(e.id)){alertMsg(T("game.236"));return;}const hp=e.hp/e.maxHp;e.hp=0;rebuildBlocked();const u=addUnit('mcv',0,e.x,e.y);u.hp=u.maxHp*hp;selected=new Set([u.id]);log(T("game.237"),'success');}
 else{const x=Math.round(e.x),y=Math.round(e.y);let free=true;for(let yy=y-1;yy<=y+1;yy++)for(let xx=x-1;xx<=x+1;xx++)if(!inMap(xx,yy)||state.blocked[at(xx,yy)]||state.resource[at(xx,yy)]>0)free=false;if(!free){alertMsg(T("game.238"));e.deploying=false;return;}const occupants=state.units.filter(u=>u.id!==e.id&&u.hp>0&&!U[u.type].flying&&Math.abs(u.x-x)<1.6&&Math.abs(u.y-y)<1.6);if(occupants.length){if(occupants.some(u=>u.team!==e.team)){alertMsg(T("game.239"));e.deploying=false;return;}for(const u of occupants){if(u.order?.kind==='move'&&(Math.abs(u.order.x-x)>1.8||Math.abs(u.order.y-y)>1.8))continue;const angle=Math.atan2(u.y-y,u.x-x);const pos=nearestFree(x+Math.cos(angle)*3.2,y+Math.sin(angle)*3.2,u);if(pos){u.order={kind:'move',...pos};u.path=[];u.pathGoal=null;u.repath=0;u.target=null;}}e.order=null;if(!e.deploying)alertMsg(T("game.240"));e.deploying=true;return;}e.deploying=false;const hp=e.hp/e.maxHp;e.hp=0;const b=addBuilding('hq',0,x,y);b.hp=b.maxHp*hp;b.erectedAt=state.time;fieldMark('deploy');fieldState().orders++;fieldMark('orders');acknowledge('deploy',null,true);beep('deploy');selected=new Set([b.id]);state.effects.push({kind:'build',x,y,life:1.5,max:1.5});log(T("game.241"),'success');}
 rebuildBlocked();updateVision();renderCards();updateUI(true);updateSelection(true);beep('ready');
}
function sellSelected(){if(state.paused||state.over)return;for(const b of [...selected].map(entity)){if(!b||b.team!==0||b.kind!=='building'||b.hp<=0)continue;if(state.mission?.protected.includes(b.id)){alertMsg(T("game.242"));continue;}const refund=Math.floor(B[b.type].cost*.5*b.hp/b.maxHp);state.credits+=refund;b.hp=0;selected.delete(b.id);state.effects.push({kind:'income',x:b.x,y:b.y,amount:refund,life:1,max:1});Herald.report('sold');log(T("game.243")+B[b.type].name+' · +'+refund+' ¤');}rebuildBlocked();renderCards();updateUI(true);checkClassicVictory();}
// Tracks and walkers run over enemy infantry that stands in their way. Anyone beside or behind the hull is safe.
// One chevron for a veteran, three for an elite crew, beside the lower corner where a hull never hides them.
function rankMark(c,e){const foot=U[e.type].producer==='barracks',x=foot?9:22,y=foot?-2:U[e.type].flying?-30:4,k=clamp(1/camera.zoom,1,1.8);c.save();c.translate(x,y);c.scale(k,k);c.lineJoin='miter';c.lineCap='butt';for(const [w,color]of [[4.4,'#120d04'],[2,e.rank>1?'#ffd75e':'#ecdca0']]){c.beginPath();for(let j=0;j<(e.rank>1?3:1);j++){c.moveTo(-4.5,-j*4);c.lineTo(0,-3.4-j*4);c.lineTo(4.5,-j*4)}c.lineWidth=w;c.strokeStyle=color;c.stroke()}c.restore()}
const CRUSHERS=Roster.set(['tank','harvester','mcv','mech'],'sapphire');
const crushes=u=>CRUSHERS.has(u.type)&&(!!u.order?.crush||!!u.moving&&(u.driveSpeed||0)>.55);
function tickClassic(dt){
 const crowd=state.units.filter(u=>u.hp>0&&U[u.type].producer==='barracks');
 if(crowd.length)for(const v of state.units){
  if(v.hp<=0||!crushes(v))continue;const [fx,fy]=[v.motionX||0,v.motionY||0],go=Math.hypot(fx,fy)||1;
  for(const f of crowd){
   if(f.team===v.team||f.hp<=0||f.landing>state.time)continue;const x=f.x-v.x,y=f.y-v.y,d=Math.hypot(x,y);
   if(d<.58&&(v.order?.crush||d<.2||(x*fx+y*fy)/(d*go)>.35))damage(f,f.hp+1,v,true);
  }
 }

 for(const b of state.buildings){if(!b.repairing||b.team!==0||b.hp<=0)continue;const hp=Math.min(b.maxHp-b.hp,dt*45,state.credits*2);b.hp+=hp;state.credits-=hp/2;if(b.hp>=b.maxHp)b.repairing=false;}
 for(const u of state.units){if(!u.order&&u.waypoints?.length){u.order=u.waypoints.shift();u.path=[];u.pathGoal=null;u.repath=0;u.target=null;}}
 checkClassicVictory();
}

// Version 3 added vehicle momentum, heat, craters, the enemy plan and mission extras. Every new field is optional:
// a missing or damaged one goes back to what a fresh unit has, so version 1 and 2 saves load unchanged.
const LIVE_NUMBERS=['slip','asideX','asideY','asideT','rollTimer','lastDrive','heat','heatAt','motionX','motionY','grade','brakePitch','busyUntil','lookT'];
function migrateLive(s){
 for(const e of [...s.units,...s.buildings]){
  for(const k of LIVE_NUMBERS)if(k in e&&!Number.isFinite(e[k]))delete e[k];
  if('waits' in e&&typeof e.waits!=='boolean')delete e.waits;
  if('landing' in e&&!(e.landing<=(s.time||0)+3))delete e.landing;
  if(e.post&&!(Number.isFinite(e.post.x)&&Number.isFinite(e.post.y)))delete e.post;
 }
 s.version=3;
}
function hydrateExpansion(){migrateLive(state);Arms.restore(state);Blaze.restore(state);Drill.restore(state);Lesson.restore(state);Moments.restore(state);Skirmish.restore(state);Corridor.restore(state);Depth.restore(state);Clutter.restore(state);Incidents.restore(state);Crews.restore(state);Ridge.build(state);Iron.restore(state);Front.restore(state);Adversary.restore(state);Bastion.restore(state);Front.reset();if(state.radio?.front)state.radio=null;ScorchPacks.emit('restore',{time:state.time,id:state.mission?.id||'skirmish'});if(state.radio?.echoLine!=null&&Echo.lines[state.radio.echoLine])state.radio.text=Echo.lines[state.radio.echoLine][1];window.ScorchAftermath?.sanitize(state);window.ScorchPicket?.hydrate(state);Ops.rearm(state);if(state.mission?.frontline)window.ScorchMissions.hydrate(state.mission.frontline,state);if(state.radio?.deepKey)state.radio.text=T('deep.'+state.radio.deepKey);if(state.mission?.steel){state.mission.steel=window.ScorchSteel.hydrate(state.mission,state);if(!state.mission.steel)throw Error('Invalid operation state');}if(state.radio?.steelKey)state.radio.text=T('vertical.'+state.radio.steelKey);const intel=state.raidIntel;if(intel&&!['x','y','at'].every(k=>Number.isFinite(intel[k]))||intel&&(!inMap(Math.round(intel.x),Math.round(intel.y))||intel.at>state.time))state.raidIntel=null;for(const u of state.units){u.navWatch=null;u.trafficWait=false;u.avoidX=u.avoidY=0;u.pace=1;u.trackTarget=null;u.trackScan=0;u.pivoting=false;for(const k of ['turnRate','bank','stride','pitch','pitchV','driveSpeed'])u[k]=Number.isFinite(u[k])?u[k]:0;u.angle=Number.isFinite(u.angle)?u.angle:0;u.aimAngle=Number.isFinite(u.aimAngle)?u.aimAngle:u.angle;u.turretRate=Number.isFinite(u.turretRate)?clamp(u.turretRate,-4,4):0;}for(const b of state.buildings){b.fanPhase=Number.isFinite(b.fanPhase)?b.fanPhase:0;b.doorOpen=Number.isFinite(b.doorOpen)?clamp(b.doorOpen,0,1):0;if(!U[b.lastProduct])b.lastProduct=null;}state.mapSize=N;if(state.mission)state.mission.director=Director.hydrate(state.mission.director,state.mission.id);state.frontier=Frontier.hydrate(state.frontier);state.field=Field.hydrate(state.field);for(const n of state.nodes||[])n.name=n.frontier?T('frontier.node.'+n.frontier):window.AshI18n.savedText(n.name);if(state.radio?.eventId){const r=Frontier.line(state.radio.eventId);if(r)Object.assign(state.radio,r);}if(state.radio){state.radio.speaker=window.AshI18n.savedText(state.radio.speaker);state.radio.text=state.radio.directorKey?T('prerelease.'+state.radio.directorKey):window.AshI18n.savedText(state.radio.text);}state.classic??=false;if(state.mission){if(!state.mission.watch&&state.mission.id!==window.AshOperation?.id&&!window.AshCampaign?.missions.some(m=>m.id===state.mission.id)){state.mission=null;state.mode='assault';}else{state.mission.protected??=[];state.mission.delivered??=0;state.mission.radioPlayed??=(window.AshCampaign.missions.find(m=>m.id===state.mission.id)?.radio||[]).flatMap((r,i)=>r.at<=state.time?[i]:[]);}}state.tech??={};state.researchQueue??=[];state.nodes??=[{id:uid++,kind:'node',type:'relay',name:T("game.081"),x:18,y:28,team:2,owner:-1,hp:1,maxHp:1,progress:0,captureTeam:-1},{id:uid++,kind:'node',type:'relay',name:T("game.082"),x:24,y:22,team:2,owner:-1,hp:1,maxHp:1,progress:0,captureTeam:-1},{id:uid++,kind:'node',type:'relay',name:T("game.083"),x:28,y:16,team:2,owner:-1,hp:1,maxHp:1,progress:0,captureTeam:-1}];state.scans??=[];state.decals??=[];state.supportCooldown??=0;state.scanCooldown??=0;state.controlHold??=0;state.mode??='assault';state.enemyReserve??=2000;state.enemyRebuildTimer??=50;for(const u of state.units){u.army=Doctrine.side(u.team,faction);u.rank??=0;u.xp??=0;u.stunned??=0;if(u.salvo&&(!Number.isFinite(u.salvo.timer)||u.salvo.timer<0||u.salvo.timer>.2||!Number.isFinite(u.salvo.x)||!Number.isFinite(u.salvo.y)||!Doctrine.salvo(u.type,u.army)))u.salvo=null;}}
function canHit(from,target){if(target.kind==='node'||Echo.act4.under(state,from,target))return false;if(!U[target.type]?.flying)return true;return from.type==='coil'||!!U[from.type]?.antiAir;}
function strikeCost(){return state.tech?.capacitors?800:1000;}
function purchaseResearch(type){if(!state.started||state.paused||state.over||!R[type])return;if(!has('lab')){alertMsg(T("game.244"));return;}if(state.tech[type]||state.researchQueue.some(q=>q.type===type)){alertMsg(T("game.245"));return;}const cfg=R[type];if(state.credits<cfg.cost){alertMsg(T("game.246"));return;}state.credits-=cfg.cost;state.researchQueue.push({id:uid++,type,isResearch:true,progress:0,time:cfg.time,cost:cfg.cost});needQueue=true;renderCards();updateUI(true);log(T("game.247")+cfg.name.toLowerCase());beep('order');}
function applyResearch(type){if(state.tech[type])return;state.tech[type]=true;if(type==='armor'){for(const u of state.units)if(u.team===0){const ratio=u.hp/u.maxHp;u.maxHp=Math.round(u.maxHp*1.2);u.hp=u.maxHp*ratio;}}Herald.report('tech');log(T("game.248")+R[type].name.toLowerCase(),'success');beep('ready');renderCards();updateUI(true);}
function tickExpansion(dt){
 state.supportCooldown=Math.max(0,state.supportCooldown-dt);state.scanCooldown=Math.max(0,state.scanCooldown-dt);{const work=Adversary.output(state);state.enemyReserve+=dt*(state.buildings.some(b=>b.team===1&&b.type==='refinery'&&b.hp>0)?8:3.2)*Iron.supply(state,1)*work*Skirmish.purse(state);if(work)state.enemyRebuildTimer-=dt}
 for(const scan of state.scans)scan.life-=dt;state.scans=state.scans.filter(s=>s.life>0);
 for(const d of state.decals){d.life-=dt;if(d.fall&&!d.fall.done)Salvage.landing(d,state,renderEngine,feelVisible,battleCue)}state.decals=state.decals.filter(d=>d.life>0);
 for(const b of state.buildings)b.stunned=Math.max(0,(b.stunned||0)-dt);
 if(state.researchQueue.length&&has('lab')){const q=state.researchQueue[0];q.progress+=(q.paused?0:dt)*powerInfo().ratio*(state.weatherActive>0?.75:1)/q.time;if(q.progress>=1){state.researchQueue.shift();applyResearch(q.type);needQueue=true;}}
 for(const n of state.nodes){const nearby=state.units.filter(u=>u.hp>0&&!(u.stunned>0)&&!U[u.type].flying&&!['harvester','mcv'].includes(u.type)&&dist(u,n)<2.4),teams=[nearby.some(u=>u.team===0),nearby.some(u=>u.team===1)];if(teams[0]!==teams[1]){const t=teams[0]?0:1;if(t!==n.owner){if(n.captureTeam!==t){n.progress=0;n.captureTeam=t;}const engineer=nearby.some(u=>u.team===t&&u.type==='engineer');n.progress+=dt/(engineer?n.boon?6:8:n.boon?12:20);if(n.progress>=1){n.owner=t;n.team=t;n.progress=0;n.captureTeam=-1;log((t===0?T("game.249"):T("game.250"))+n.name,t===0?'success':'warning');Herald.report(t===0?'captured':'taken');if(t===0){state.credits+=200;state.earned+=200;beep('ready');}updateVision();}}else n.progress=Math.max(0,n.progress-dt*.2);}else if(!teams[0]&&!teams[1])n.progress=Math.max(0,n.progress-dt*.08);if(n.owner===0){state.credits+=dt*7;state.earned+=dt*7;}else if(n.owner===1)state.enemyReserve+=dt*7;}
 const controlled=state.nodes.filter(n=>!n.frontier&&n.owner===0).length;if(state.mode==='control'){state.controlHold=controlled===3?Math.min(90,state.controlHold+dt):Math.max(0,state.controlHold-dt*2);if(state.controlHold>=90)finish(true);}
 if(state.enemyRebuildTimer<=0){state.enemyRebuildTimer=50;const [ox,oy]=window.ScorchTheatre.offset(state),sites=[['power',40,7],['power',38,4],['power',43,7],['refinery',35,12],['factory',32,8],['barracks',35,5],['radar',40,11]].map(([t,x,y])=>[t,x+ox,y+oy]);for(const [type,x,y]of Adversary.rebuild(state,sites)){if(!state.buildings.some(b=>b.team===1&&b.type==='hq'))break;if(state.buildings.some(b=>b.team===1&&b.type===type&&(type!=='power'||dist(b,{x,y})<1))||state.enemyReserve<B[type].cost)continue;const size=B[type].size;let free=true;for(let yy=Math.ceil(y-size/2);yy<=Math.floor(y+size/2);yy++)for(let xx=Math.ceil(x-size/2);xx<=Math.floor(x+size/2);xx++)if(!openTile(xx,yy))free=false;if(!free||state.units.some(u=>Math.abs(u.x-x)<size/2+1&&Math.abs(u.y-y)<size/2+1))continue;state.enemyReserve-=B[type].cost;addBuilding(type,1,x,y);rebuildBlocked();if(type==='refinery'){const pos=nearestFree(x+2,y+2);if(pos)addUnit('harvester',1,pos.x,pos.y);}if(state.explored[at(x,y)])log(T("game.251")+B[type].name.toLowerCase()+'.','warning');break;}}
 // Crystals slowly recover; exposed infantry must cross the field quickly.
 for(const p of state.crystals){const i=at(p.x,p.y);if(state.resource[i]>0&&state.resource[i]<1600)state.resource[i]=Math.min(1600,state.resource[i]+dt*.65);}
 for(const u of state.units){if(Arms.foot(u.type)&&state.resource[at(clamp(Math.round(u.x),0,N-1),clamp(Math.round(u.y),0,N-1))]>1){u.exposure=(u.exposure||0)+dt;if(u.exposure>3)damage(u,dt*4,{type:'radiation',team:2});}else u.exposure=Math.max(0,(u.exposure||0)-dt*2);}
}
function beginScan(){if(!state.started||state.paused||state.over)return;if(!has('radar')||!powerInfo().ok){alertMsg(T("game.252"));return;}if(state.scanCooldown>0){alertMsg(T("game.253"));return;}if(state.credits<200){alertMsg(T("game.254"));return;}placement={type:'scan'};$('placementHint').hidden=false;$('placementHint').textContent=T("game.255");}
function factionSupport(){if(!state.started||state.paused||state.over)return;if(!has('radar')||!powerInfo().ok){alertMsg(T("game.256"));return;}if(state.supportCooldown>0){alertMsg(T("game.257"));return;}if(state.credits<500){alertMsg(T("game.258"));return;}if(faction!=='dawn'){placement={type:'emp'};$('placementHint').hidden=false;$('placementHint').textContent=T("game.259");return;}const units=state.units.filter(u=>u.team===0&&selected.has(u.id)&&u.hp<u.maxHp);if(!units.length){alertMsg(T("game.260"));return;}state.credits-=500;state.supportCooldown=75;for(const u of units.slice(0,12)){u.hp=Math.min(u.maxHp,u.hp+230);state.effects.push({kind:'heal',x:u.x,y:u.y,life:2,max:2});}log(T("game.261"),'success');beep('ready');updateUI(true);}
function activateSupportAt(type,x,y){const xx=Math.round(x),yy=Math.round(y);if(!inMap(xx,yy))return;if(!has('radar')||!powerInfo().ok){cancelModes();alertMsg(T("game.262"));return;}if(type==='scan'){if(state.credits<200||state.scanCooldown>0)return;state.credits-=200;state.scanCooldown=40;state.scans.push({x,y,radius:8,life:14});updateVision();log(T("game.263"),'success');}else{if(!state.explored[at(xx,yy)]){alertMsg(T("game.264"));return;}if(state.credits<500||state.supportCooldown>0)return;state.credits-=500;state.supportCooldown=75;for(const e of [...state.units,...state.buildings])if(e.team===1&&dist(e,{x,y})<6)e.stunned=Math.max(e.stunned||0,7);state.effects.push({kind:'emp',x,y,life:2,max:2});log(T("game.265"),'success');}cancelModes();beep('rocket');updateUI(true);}
function drawRelay(c,n,t,tag=c){if(window.AshBuildings?.ready){c.save();c.scale(.56,.56);buildingArt(c,'radar',n.owner===1?1:0);c.restore();c=tag;if(state.mission?.echo&&Echo.marks(state,echoApi).some(q=>q.id===n.id)){if(n.progress>0){c.beginPath();c.ellipse(0,0,35,16,0,-Math.PI/2,-Math.PI/2+n.progress*TAU);c.strokeStyle='#f1c960';c.lineWidth=3;c.stroke()}return}const color=n.owner===0?'#bdd47e':n.owner===1?'#e77b5d':'#c9b478';c.font='8px monospace';c.textAlign='center';c.fillStyle='#101c14df';c.fillRect(-40,16,80,13);c.fillStyle=color;c.fillText(n.name.replace(T("game.266"),''),0,25);c.textAlign='left';if(n.progress>0){c.beginPath();c.ellipse(0,0,35,16,0,-Math.PI/2,-Math.PI/2+n.progress*TAU);c.strokeStyle=color;c.lineWidth=3;c.stroke();}return;}const color=n.owner===0?'#72ddd9':n.owner===1?'#f08c75':'#d4b965';ellipse(c,8,5,31,12,'#080f1266');block(c,0,0,1.05,1.05,0,5,'#757e78','#3f5054','#263741','#a7b6b0');block(c,0,0,.4,.4,5,25,'#a0acaa','#4f666c','#2d444e','#aebfba');line(c,0,-30,0,-58,'#b0c8c8',2);c.save();c.globalAlpha=.1+Math.sin(t*2)*.04;ellipse(c,0,-39,25,22,color);c.restore();poly(c,[[0,-55],[9,-40],[0,-25],[-9,-40]],color,'#e2e8ce');poly(c,[[0,-48],[4,-40],[0,-32],[-4,-40]],'#263c47');c.font='8px monospace';c.textAlign='center';c.fillStyle=color;c.fillText(n.name.replace(T("game.266"),''),0,23);if(n.progress>0){c.beginPath();c.ellipse(0,0,33,15,0,-Math.PI/2,-Math.PI/2+n.progress*TAU);c.strokeStyle=n.captureTeam===0?'#9be9d8':'#ed9d82';c.lineWidth=3;c.stroke();}c.textAlign='left';}
const wreckCache=new Map();function wreckSprite(type,team){const key=type+':'+team+':'+faction+':'+(window.AshModels?.ready||0);if(wreckCache.has(key))return wreckCache.get(key);const raw=makeSprite(type,team,true),c=document.createElement('canvas');c.width=240;c.height=190;const g=c.getContext('2d');g.drawImage(raw,0,0,240,190);g.globalCompositeOperation='source-atop';g.fillStyle='#392e2499';g.fillRect(0,0,240,190);if(wreckCache.size>=24)wreckCache.delete(wreckCache.keys().next().value);wreckCache.set(key,c);return c;}
function drawDecals(c){Tracks.draw(c,state.time,airOf(),iso,inFrame,state.fires,renderEngine?.reducedMotion);let smoke=0;const budget=renderEngine?.resolvedQuality==='low'?3:renderEngine?.resolvedQuality==='balanced'?6:10;for(const d of state.decals||[]){const sx=Math.round(d.x),sy=Math.round(d.y);if(!inMap(sx,sy)||!state.explored[at(sx,sy)])continue;const screen=toScreen(d.x,d.y);if(screen.x< -150||screen.y< -150||screen.x>view.w+150||screen.y>view.h+150)continue;const p=iso(d.x,d.y),scale=d.kind==='building'?2:1;c.save();c.translate(p.x,p.y);c.globalAlpha=Math.min(.8,d.life/40);if(Optics.live){Optics.at(d.x,d.y,0,d.fall?.5:.2);Swarm.spot(d.x,d.y)}if((d.fall&&Salvage.draw(c,d,state,renderEngine,artTeam(d.team),faction,!!state.visible[at(sx,sy)]))||Burst.remains(c,d,state.time,renderEngine)||window.AshFeel?.decal(c,d,state.time)){c.restore();continue;}if(d.kind==='track'){c.rotate(d.angle);c.globalAlpha=Math.min(d.skid?.42:.24,d.life/80);for(const y of [-9,9]){line(c,-7,y,7,y,'#241f17',3);for(let x=-6;x<7;x+=3)line(c,x,y-1.8,x+1,y+1.8,'#8e806033',1);}c.restore();continue;}if(d.kind==='crater'){ellipse(c,0,0,18,8,'#211e16aa');ellipse(c,0,1,10,4,'#10130c66');c.restore();continue;}if(d.kind==='unit'&&U[d.type]?.producer==='barracks'){const age=120-d.life;c.globalAlpha=clamp((d.life-62)/12,0,1);if(c.globalAlpha>0){const air=.34,q=clamp(age/air,0,1);if(d.toss&&q<1){const [dx,dy,h]=d.toss;c.translate((dx-dy)*30*(q-1),(dx+dy)*15*(q-1)-4*h*q*(1-q));}AshInfantry.fallen(c,d.type,artTeam(d.team),faction,d.angle||0,d.flat?9:d.toss?Math.max(.12,age*.8):age);}c.restore();continue;}ellipse(c,3,3,24*scale,11*scale,'#141a1dcc');if(d.kind==='unit'&&U[d.type]?.producer!=='barracks'){c.save();c.globalAlpha*=.95;c.rotate(d.type==='mech'?-.38:-.12);c.scale(.88,d.type==='mech'?.40:.70);c.drawImage(wreckSprite(d.type,d.team||0),-120,-135);c.restore();}for(let j=0;j<5;j++){const x=(hash(j,d.x*7)-.5)*30*scale,y=(hash(j,d.y*11)-.5)*13*scale;poly(c,[[x-4,y],[x-2,y-6],[x+5,y-4],[x+7,y+1]],j%2?'#4e5151':'#343b3d','#72726666');}if(!window.AshFeel&&(d.kind==='building'||d.kind==='unit'&&U[d.type]?.producer!=='barracks')&&smoke<budget&&state.visible[at(sx,sy)]&&Battlefield.wreck(c,d,120-d.life,{quality:renderEngine?.resolvedQuality,reducedMotion:renderEngine?.reducedMotion}))smoke++;if(state.visible[at(sx,sy)])window.AshFeel?.wreckFire(c,d,state.time);c.restore();}}
function unitActivityOptions(e){const target=e.order?.target?entity(e.order.target):null;const working=e.type==='engineer'&&!e.moving&&target&&target.hp>0&&(e.order.kind==='captureBuilding'?(e.captureTime||0)>0:e.order.kind==='capture'?dist(e,target)<=1.3:e.order.kind==='repair'&&target.kind==='building'?dist(e,target)<=B[target.type].size/2+1.15:false);return {army:AshModels.armyOf(artTeam(e.team),faction),muzzle:e.pulseArmed>0?AshModels.muzzle(e.type,AshModels.armyOf(artTeam(e.team),faction),e.aimAngle??e.angle):null,quality:renderEngine?.resolvedQuality||'high',reducedMotion:renderEngine?.reducedMotion||false,working:!!working,harvesting:e.type==='harvester'&&!e.moving&&!e.hold&&!!e.harvestTarget&&dist(e,e.harvestTarget)<.8};}
function tickVisuals(dt){
 for(const u of state.units){if(u.hp<=0||!visible(u))continue;if(u.moving||u.braking)Tracks.roll(u,state.time,state.theatre,renderEngine?.resolvedQuality,(u.groundGrip||1)>1);u.visualTimer=(u.visualTimer||0)-dt;
  if((u.moving||u.braking)&&!U[u.type].flying&&(u.rollTimer=(u.rollTimer||0)-dt)<=0){
   u.rollTimer=.13;const p=iso(u.x,u.y);if(inFrame(p.x,p.y,120))Warpaint.roll(state,u,(u.groundGrip||1)>1);
  }
  if(u.type==='mech'&&u.moving){const step=Math.floor((u.stride||0)*2);if(step!==(u.footstep??step)){if(visible(u))state.effects.push({kind:'footfall',x:u.x,y:u.y,life:.5,max:.5,seed:u.id+step});if(!window.AshFeel)battleCue('foot',u,.36);}u.footstep=step;}if(u.moving&&!U[u.type].flying&&U[u.type].producer!=='barracks'&&u.visualTimer<=0){u.visualTimer=.25;state.effects.push({kind:'dust',x:u.x,y:u.y,life:.85,max:.85,wet:state.theatre==='floodplain',amount:u.groundGrip>1?.18:.46,seed:u.id});}
  else if(u.type==='harvester'&&!u.hold&&u.harvestTarget&&dist(u,u.harvestTarget)<.8&&u.visualTimer<=0){u.visualTimer=.35;state.effects.push({kind:'harvest',x:u.x,y:u.y,life:.5,max:.5,seed:u.id});}
 }
 if(state.decals.length>280)state.decals.splice(0,state.decals.length-280);
}
function feelBuilding(c,e,powered,working,reduced){if(e.type==='factory')working=false;if(powered&&visible(e))window.AshFeel?.building(c,e,animationTime,!!working,B[e.type]?.size||2);}
function drawBuildingDetails(c,b){
 if(!visible(b)||renderEngine?.reducedMotion)return;const powered=B[b.type].power>=0||powerInfo(b.team).ok;if(!powered)return;
 // Exhaust leaves the real stacks of the sprite.
 const army=armyIndex(artTeam(b.team)),stacks=AshBuildings.stacks(b.type,army);if(!stacks)return;
 if(Swarm.live){stacks.forEach(([x,y])=>Swarm.vent(x,y,b.type==='refinery'||army===1?[.12,.115,.105]:[.36,.37,.38],b.type==='factory'||b.type==='hq'?7:10,1.7,.42));return}
 c.save();stacks.forEach(([x,y],i)=>{for(let j=0;j<2;j++){c.save();c.translate(x,y);window.AshArt?.effect?.(c,'smoke',(animationTime*.22+b.id*.17+j*.5+i*.23)%1,b.id+j+i*3);c.restore();}});c.restore();
}
function drawScanRings(c){for(const s of state.scans||[]){if(s.life>30)continue;const p=iso(s.x,s.y);c.save();c.translate(p.x,p.y);c.scale(1,.5);c.strokeStyle='#8cdce133';c.lineWidth=1;const radius=(14-s.life)%2/2*s.radius*42;for(const r of [radius,s.radius*42]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();}c.restore();}}
function drawExpandedEffect(c,e){if(['armorhit','pulsehit'].includes(e.kind)){const p=iso(e.x,e.y),t=1-e.life/e.max,a=1-t;c.save();c.translate(p.x,p.y-14);c.globalAlpha=a;c.strokeStyle=e.kind==='pulsehit'?'#b7ebed':e.blocked?'#d5dbb2':'#f6c986';c.lineWidth=e.kind==='pulsehit'?2.2:1.2;const r=e.kind==='pulsehit'?18+(renderEngine?.reducedMotion?0:t*24):6+t*12;c.beginPath();c.ellipse(0,0,r,r*.55,0,0,TAU);c.stroke();if(!renderEngine?.reducedMotion&&e.kind==='armorhit')for(let i=0;i<3;i++){const theta=i*2.1+e.x;c.beginPath();c.moveTo(Math.cos(theta)*4,Math.sin(theta)*3);c.lineTo(Math.cos(theta)*(8+t*15),Math.sin(theta)*(6+t*10));c.stroke();}if(e.critical){c.fillStyle='#ffe0a0';c.font='bold 9px monospace';c.textAlign='center';c.fillText(T('spearhead.critical'),0,-39-(renderEngine?.reducedMotion?0:t*10));}c.restore();return true;}if(e.kind==='shockwave'){if(!renderEngine?.reducedMotion){const p=iso(e.x,e.y),t=1-e.life/e.max;c.save();c.globalAlpha=(1-t)*.4;c.strokeStyle='#ddc295';c.lineWidth=2*(1-t)+.5;c.beginPath();c.ellipse(p.x,p.y,(18+t*65)*(e.size||1),(9+t*32)*(e.size||1),0,0,TAU);c.stroke();c.restore();}return true;}const special=['lightning','plasma','emp','heal','rank'];if(!special.includes(e.kind))return false;const p=iso(e.x,e.y),t=1-e.life/e.max,a=clamp(e.life/e.max,0,1);c.save();c.translate(p.x,p.y);c.globalAlpha=a;if(e.kind==='lightning'||e.kind==='plasma'){const q=relative(e.x,e.y,e.tx,e.ty),targetY=q.y-(e.air?43:12),sourceY=e.kind==='lightning'?-48:-14,color=e.kind==='lightning'?'#a6efff':'#aaf0ba';c.shadowColor=color;c.shadowBlur=12;if(e.kind==='lightning'){c.beginPath();c.moveTo(0,sourceY);for(let i=1;i<=8;i++){const tt=i/8;c.lineTo(q.x*tt+(i===8?0:Math.sin(i*73+e.x*4)*8),lerp(sourceY,targetY,tt));}c.strokeStyle=color;c.lineWidth=2.5;c.stroke();c.shadowBlur=0;c.strokeStyle='#eefaff';c.lineWidth=.7;c.stroke();}else{line(c,q.x*t,lerp(sourceY,targetY,t),q.x*clamp(t+.3,0,1),lerp(sourceY,targetY,clamp(t+.3,0,1)),color,5);ellipse(c,q.x,targetY,6*(1-t),4*(1-t),color);}}else if(e.kind==='emp'){const g=c.createRadialGradient(0,0,0,0,0,160);g.addColorStop(0,'#93dcff55');g.addColorStop(1,'#93dcff00');c.fillStyle=g;c.fillRect(-160,-160,320,320);c.scale(1,.5);c.beginPath();c.arc(0,0,40+t*170,0,TAU);c.strokeStyle='#a5edff';c.lineWidth=4*(1-t);c.stroke();}else if(e.kind==='heal'){c.strokeStyle='#a4ebc8';c.lineWidth=1.3;c.beginPath();c.ellipse(0,-t*24,25,11,0,0,TAU);c.stroke();line(c,-4,-25-t*20,4,-25-t*20,'#b6f4d3',2);line(c,0,-29-t*20,0,-21-t*20,'#b6f4d3',2);}else{c.font='bold 16px monospace';c.fillStyle='#f2d482';c.textAlign='center';c.fillText('⌃',0,-38-t*24);}c.restore();return true;}
function updateExpandedUI(){const echo=state.mission?.echo;const code=document.querySelector('.operation b i18n-text');if(code)code.textContent=echo?Echo.chapterOf(state.mission.index)+'  /  '+String(state.mission.index+1).padStart(2,'0'):T('html.004');$('missionTactical').hidden=!(state.mission?.echo||state.mission?.director||state.mission?.steel);$('missionTacticalText').textContent=state.mission?.echo?campaignInfo().goal:state.mission?.steel?window.ScorchSteel.detail(state):(state.mission?.frontline?window.ScorchMissions.detail(state):Director.detail(state,missionApi));$('frontierPanel').hidden=!state.frontier;$('frontierText').textContent=Frontier.optional(state);const count=state.nodes.filter(n=>n.owner===0).length,tracked=state.mode==='control'?state.nodes.filter(n=>!n.frontier):state.nodes;$('relayCounter').textContent=tracked.filter(n=>n.owner===0).length+' / '+tracked.length;$('relayIncome').textContent='+'+count*7+T("game.267");$('missionHud').hidden=!state.mission;if(state.mission){if(campaignInfo()?.type==='breakthrough'&&!state.mission.steel){const m=state.mission,t=entity(m.target),steps=[['01',T("game.268"),Math.min(800,Math.floor(m.delivered))+' / 800',m.delivered>=800],['02',T("game.269"),m.factoryBuilt||has('factory')?T("game.270"):T("game.271"),m.factoryBuilt||has('factory')],['03',T("game.272"),!t||t.hp<=0||t.team===0?T("game.273"):T("game.274"),!t||t.hp<=0||t.team===0]],sig=steps.map(v=>v.join(':')).join('|');$('missionHud').classList.add('operation-objectives');if($('missionTask').dataset.signature!==sig){$('missionTask').dataset.signature=sig;$('missionTask').innerHTML=steps.map(([n,label,detail,done])=>'<span class="objective-step '+(done?'done':'')+'"><i>'+n+'</i><span><b>'+label+'</b><small>'+detail+'</small></span><em>'+(done?'✓':'·')+'</em></span>').join('');}}else{$('missionHud').classList.remove('operation-objectives');$('missionTask').textContent=campaignObjective();$('missionTask').dataset.signature='';}$('missionName').textContent=campaignInfo()?.name||T("game.275");}$('relayStrip').hidden=!state.nodes.length;$('objectiveText').textContent=state.skirmish&&Skirmish.goal(state)||(state.mission?(campaignInfo()?.label||T("game.276")):state.mode==='control'?T("game.277")+Math.floor(state.controlHold)+T("game.278"):state.classic?T("game.279"):T("game.280"));$('supportName').textContent=faction==='dawn'?T("game.281"):T("game.282");$('supportStatus').textContent=state.supportCooldown>0?fmtTime(state.supportCooldown):'500 ¤';$('scanStatus').textContent=state.scanCooldown>0?fmtTime(state.scanCooldown):'200 ¤';$('supportButton').classList.toggle('ready',has('radar')&&powerInfo().ok&&state.supportCooldown<=0);$('scanButton').classList.toggle('ready',has('radar')&&powerInfo().ok&&state.scanCooldown<=0);if(has('radar')&&powerInfo().ok)$('strikeStatus').textContent=state.strikeCooldown>0?T("game.189")+fmtTime(state.strikeCooldown):T("game.283")+strikeCost()+' ¤';}

$('scanButton').addEventListener('click',beginScan);$('supportButton').addEventListener('click',factionSupport);
function toggleSidebar(){const collapsed=$('app').classList.toggle('sidebar-collapsed');$('sidebarToggle').textContent=collapsed?'‹':'›';$('sidebarToggle').setAttribute('aria-expanded',String(!collapsed));$('sidebarToggle').setAttribute('aria-label',collapsed?T("game.284"):T("game.285"));requestAnimationFrame(resize);}
$('sidebarToggle').addEventListener('click',toggleSidebar);
$('fullscreenButton').addEventListener('click',async()=>{try{if(document.fullscreenElement){await document.exitFullscreen();}else if(document.documentElement?.requestFullscreen){await document.documentElement.requestFullscreen();}else alertMsg(T("game.286"));}catch{alertMsg(T("game.287"));}});
if(window.ResizeObserver){new window.ResizeObserver(resize).observe($('battlefield'));}
let selectedMission=0;
$('actOne').onclick=()=>{selectedMission=0;renderCampaignMenu()};
$('actThree').onclick=()=>{selectedMission=7;renderCampaignMenu()};
$('actFour').onclick=()=>{selectedMission=11;renderCampaignMenu()};
$('actFive').onclick=()=>{selectedMission=14;renderCampaignMenu()};
const actOf=i=>i<4?1:i<7?2:i<11?3:i<14?4:5;
$('actTwo').onclick=()=>{selectedMission=4;renderCampaignMenu()};
function sameGround(a,b){const r=navigationRegions(),q=p=>r[at(clamp(Math.round(p.x),0,N-1),clamp(Math.round(p.y),0,N-1))];const u=q(a);let v=q(b);if(!v){const p=nearestFree(b.x,b.y);if(p)v=q(p)}return u===v&&u>0}
const frontApi={crew:(kind,x,y)=>crewCall(kind,x,y),
 entity,log,visible:e=>e.team===0||visible(e),power:powerInfo,producer:t=>U[t]?.producer,cost:t=>U[t]?.cost||0,
 armed:t=>U[t]?.damage>0,flying:t=>!!U[t]?.flying,free:nearestFree,reach:sameGround,
 slowdown:()=>1+(1-powerInfo(1).ratio)*1.1,
 launch(p){alertMsg(Echo.L('Запуск з орбіти! Удар за 8 секунд','Orbital launch! Impact in 8 seconds','Запуск с орбиты! Удар через 8 секунд'),true);log(Echo.L('Легіон наводить орбітальний удар. Розведіть війська.','The Legion is aiming an orbital strike. Move your troops.','Легион наводит орбитальный удар. Уведите войска.'),'warning');Herald.report('incoming');state.lastEvent={x:p.x,y:p.y,time:state.time}},
 impact(x,y,power){for(const e of [...state.units,...state.buildings])if(e.team===0){const d=dist(e,{x,y});if(d<5.2)damage(e,power*(1-d/7),{team:1,type:'orbital'})}Iron.impact(state,x,y,true);stampScar('crater',x,y,2.4);Burst.orbital(state,x,y,true,renderEngine);beep('cannon',1,{x,y})},alert:text=>alertMsg(text,true),
 recruit(type){const producer=state.buildings.find(b=>b.team===1&&b.hp>0&&b.type===U[type].producer),p=producer&&nearestFree(producer.x-3+rng()*3,producer.y+4+rng()*2);return p?addUnit(type,1,p.x,p.y):null},
 radio(who,text,tone){
  log(text,tone==='warning'?'warning':'success');
  if(!(state.radio?.expires>state.time)||state.radio.front){const c=window.AshCampaign.characters.find(p=>p.id===who);state.radio={speaker:c.name,text,tone,front:true,expires:state.time+6.5,missionId:state.mission?.id||'skirmish'};updateRadioUI()}
  beep('radio',.9,{army:faction,kind:tone==='warning'?'contact':'move'});
  if(state.radio?.text!==text&&!Herald.story(text))audioBus.speak(text,window.AshI18n.language||'en',who==='volkova'?'tank':who==='orlov'?'mcv':'engineer',tone==='warning');
 }
};
const incidentApi={free:nearestFree,cost:t=>U[t]?.cost||0,recruit:frontApi.recruit,crew:frontApi.crew,intercept:interceptCall,tempt:()=>Adversary.tempt(state,frontApi),reach:sameGround,armed:t=>U[t]?.damage>0,flying:t=>!!U[t]?.flying,unit:(t,team,x,y)=>addUnit(t,team,x,y),radio:frontApi.radio,
 remove(u){selected.delete(u.id);u.hp=0;state.units=state.units.filter(v=>v!==u)},
 pay(n,x,y){state.credits+=n;state.earned+=n;state.effects.push({kind:'income',x,y,amount:n,life:2.4,max:2.4});beep('ready')},
 ping(x,y){state.effects.push({kind:'selectpulse',x,y,life:1.6,max:1.6});state.lastEvent={x,y,time:state.time}},
 crash(x,y){stampScar('burn',x,y,1.8);if(litGround(x,y))feelApi.explode(x,y,2.1)}};
const steelApi={entity,clear:clearMissionArea,id:()=>uid++,building:missionBuilding,unit:missionUnit,radio(key){state.radio={speaker:T('campaign.003'),text:T('vertical.'+key),steelKey:key,tone:key==='pursuit'?'warning':'command',expires:state.time+10,missionId:state.mission.id};log(state.radio.text,key==='pursuit'?'warning':'success');beep(key==='pursuit'?'alert':'ready');updateRadioUI();}};
const missionApi={entity,free:nearestFree,unit:missionUnit,node(key,x,y){clearMissionArea(x,y,1);const node={id:uid++,kind:'node',type:'relay',name:T('prerelease.node.'+key),x,y,team:2,owner:-1,hp:1,maxHp:1,progress:0,captureTeam:-1};state.nodes.push(node);return node;},warn(text){alertMsg(text,true);log(text,'warning');},reward(credits,node){state.effects.push({kind:'income',x:node.x,y:node.y,amount:credits,life:2,max:2});log(T('prerelease.optional.reward',{credits}),'success');beep('ready');},radio(key){state.radio={speaker:T('campaign.003'),text:T('prerelease.'+key),directorKey:key,tone:'command',expires:state.time+8,missionId:state.mission.id};updateRadioUI();}};
const deepApi={...steelApi,free:nearestFree,warn(text){alertMsg(text,true);log(text,'warning')},radio(key){state.radio={speaker:T('campaign.003'),text:T('deep.'+key),deepKey:key,tone:'command',expires:state.time+12,missionId:state.mission.id};log(state.radio.text,'success');updateRadioUI();},checkpoint(){saveGame(true);}};
const echoApi={...deepApi,hit(e,amount,from){damage(e,amount,from,true)},blast(x,y,size){feelApi.explode(x,y,size);const p={x,y};beep('artillery',.8,p)},crater(x,y,big){Iron.impact(state,x,y,big);stampScar('crater',x,y,big?1.7:1)},evacuate(u){selected.delete(u.id);state.units=state.units.filter(v=>v!==u);},land(){rebuildBlocked();renderTerrain()},free:nearestFree,spawn:addUnit,select:id=>selected.add(id),alarm(goal){state.lastEvent={x:goal.x,y:goal.y,time:state.time};beep('alert')},voice(speaker,text,n){state.radio={speaker,text,echoLine:n,tone:n===10?'warning':'command',expires:state.time+9,missionId:state.mission.id};log(text,'success');beep('radio');updateRadioUI()}};
let cycleIndex=0,glide=null,skirmishPick=null;
const skirmishApi={entity,warn:t=>{alertMsg(t,true);log(t,'warning')},finish};
// The page writes its choice into the same fields the detailed setup uses, so both lead to one battle.
function startSkirmish(c){
 c=Skirmish.tidy({...c,seed:c.seed||Skirmish.fresh()});const p=Skirmish.SET[c.preset];chooseFaction(c.army);
 for(const [id,v]of [['playMode','skirmish'],['theatreSelect',c.map],['rivalSelect',c.rival],['difficulty',c.level],['startStyle',p?p.start:c.start],['modeSelect',p?p.mode:c.mode]])$(id).value=v;
 skirmishPick=c;prepareMap(beginSelectedOperation);
}
async function copyText(text,button){
 let done=false;try{await navigator.clipboard.writeText(text);done=true}catch{const a=document.createElement('textarea');a.value=text;a.style.cssText='position:fixed;opacity:0';(button?.closest('.modal')||document.body).append(a);a.select();try{done=document.execCommand('copy')}catch{}a.remove()}
 if(button){const was=button.textContent;button.textContent=done?L('Скопійовано','Copied','Скопировано'):L('Не вдалося','Failed','Не удалось');button.disabled=true;setTimeout(()=>{button.textContent=was;button.disabled=false},1600)}
 return done;
}
function lookAt(x,y){const p=iso(x,y);glide={x:p.x,y:p.y,sx:camera.x,sy:camera.y,t:0}}
// A unit that fights under another army's flag keeps that army's hull, pace and way of war.
function enlist(u,army){const was=Doctrine.stats(u.type,u.team,faction),now=Doctrine.stats(u.type,0,army);if(u.army===army)return u;u.army=army;u.maxHp=Math.round(u.maxHp/was.hp*now.hp);u.hp=u.maxHp;u.speed*=now.speed/was.speed;u.range*=now.range/was.range;return u}
const speakerName=id=>AshCampaign.characters.find(p=>p.id===id)?.name||T('campaign.003');
const lessonApi={entity,army:()=>faction,scheme:()=>inputSettings.scheme,selected:id=>selected.has(id),
 select(ids){selected=new Set(ids);updateSelection(true);selectFeedback();canvas.focus({preventScroll:true})},
 cue:k=>beep(k),look:lookAt,tab:switchTab,tabNow:()=>currentTab,placing:()=>!!placement,aiming:()=>attackMode||mobileMode==='attack'||commandMode==='attackmove',
 ordered:t=>state.units.filter(u=>u.team===0&&u.type===t&&u.hp>0).length+state.unitQueue.filter(q=>q.type===t).length,
 spawn(list,team,x,y,army=null,f=null){return list.map((t,i)=>{const p=nearestFree(x+i%3-1,y+Math.floor(i/3)*1.1)||{x,y},u=addUnit(t,team,p.x,p.y);if(army)enlist(u,army);f?.(u);return u.id})},
 drill(id){const u=entity(id);if(u)Drill.begin(state,u,drillApi)},
 say(who,text){state.radio={speaker:speakerName(who),text,tone:'command',expires:state.time+9,missionId:state.mission?.id||'skirmish'};beep('radio');updateRadioUI()},
 finishYard(p){const q=state.queue.find(q=>q.type==='refinery');if(has('refinery'))return;state.queue=state.queue.filter(v=>v!==q);placement=null;$('placementHint').hidden=true;missionBuilding('refinery',0,p.x,p.y);const d=wayOut(p.x,p.y+2.5);if(d)addUnit('harvester',0,d.x,d.y);rebuildBlocked();renderCards()},
 shift(done){const m=state.mission?.watch;if(!m)return;m.t0=state.time;m.brain=0;watchLine(0);alertMsg(L('Перша хвиля за 12 секунд','First wave in 12 seconds','Первая волна через 12 секунд'),true);saveGame(true)},
 after(){updateUI(true)}};
// What the situations of the first missions may do to the battle.
const momentApi={entity,free:nearestFree,armed:t=>U[t]?.damage>0,army:()=>faction,lesson:lessonApi,say:lessonApi.say,cue:(k,at)=>at?battleCue(k,at,1):beep(k),
 unit(t,team,x,y,army){const u=addUnit(t,team,x,y);return army?enlist(u,army):u},deliver:l=>window.Stage?.deliver(state,l),drill:u=>{if(!u.mode)Drill.begin(state,u,drillApi)},
 node(x,y){const p=nearestFree(x,y)||{x,y},n={id:uid++,kind:'node',type:'relay',name:'',x:Math.round(p.x),y:Math.round(p.y),team:2,owner:-1,hp:1,maxHp:1,progress:0,captureTeam:-1};state.nodes.push(n);return n},
 blast(x,y,size){echoApi.blast(x,y,size);stampScar('burn',x,y,1.9)},
 wow(kind,at){const [cue,more,rgb]={mend:['mendpulse','weldstart','255,214,140'],pulse:['emp','emp','140,215,255'],blaze:['ignite','explosion','255,160,80']}[kind];battleCue(cue,at,1);battleCue(more,{x:at.x,y:at.y,size:2},1);beep('stinger',1,{kind:'major'});window.AshFeel?.shake(kind==='mend'?1.6:3.6);window.AshFeel?.flashScreen(.2,rgb);state.lastEvent={x:at.x,y:at.y,time:state.time};alertMsg(at.name+': '+L('спрацював!','goes off!','сработал!'))}};
// The card, the marks on the field and the light on the right button.
const lessonHot={card:t=>'.build-card[data-type="'+t+'"]',tab:t=>'.tabs button[data-tab="'+t+'"]',order:t=>'#'+t,key:t=>'#'+t,special:()=>'#selectionPanel [data-action="special"]'};
let hotNow=[];
function lessonUI(){
 const box=$('lessonCard'),c=state?.started&&!state.over&&state.lesson?Lesson.card(state,lessonApi):null,on=!!c&&$('briefing').hidden;
 box.hidden=!on;$('app').classList.toggle('lesson-on',on);
 const want=on?Lesson.hot(state,lessonApi).map(h=>{const [k,t]=h.split(':');return document.querySelector(lessonHot[k](t))}).filter(Boolean):[];
 for(const el of hotNow)if(!want.includes(el))el.classList.remove('lesson-hot','insist');for(const el of want){el.classList.add('lesson-hot');el.classList.toggle('insist',c.slow)}hotNow=want;if(!on)return;
 box.classList.toggle('slow',c.slow);box.classList.toggle('fresh',c.fresh);box.classList.toggle('last',c.last);
 if(!$('lessonFace').firstChild)$('lessonFace').innerHTML=Faces.svg('volkova');
 $('lessonTitle').textContent=c.title+(c.parts>1?'  '+c.part+' / '+c.parts:'')+(c.name?'  ·  '+c.name:'');
 const pips=$('lessonPips');if(pips.childElementCount!==c.parts)pips.replaceChildren(...Array.from({length:c.parts},()=>document.createElement('i')));[...pips.children].forEach((p,i)=>{p.className=i+1<c.part||c.last?'done':i+1===c.part?'now':''});
 for(const [id,t]of [['lessonTask',c.task],['lessonWhy',c.why]])if($(id).textContent!==t)$(id).textContent=t;
 $('lessonBar').hidden=c.bar==null;if(c.bar!=null)$('lessonBar').firstElementChild.style.transform='scaleX('+c.bar.toFixed(3)+')';
 $('lessonShow').hidden=c.last||!c.show;
 // Banners hang below the card, however tall it is.
 const end=box.offsetTop+box.offsetHeight+8+'px';if(box.dataset.end!==end){box.dataset.end=end;$('app').style.setProperty('--lesson-end',end)}
}
$('lessonShow').addEventListener('click',()=>{Lesson.show(state,lessonApi);lessonUI();canvas.focus({preventScroll:true})});
$('lessonSkip').addEventListener('click',()=>{Lesson.skip(state,lessonApi);lessonUI();canvas.focus({preventScroll:true})});
function drawLesson(c){
 if(!state.lesson)return;const t=animationTime,calm=renderEngine?.reducedMotion;
 for(const m of Lesson.marks(state,lessonApi)){
  const p=iso(m.x,m.y),k=calm?0:.5+.5*Math.sin(t*4.4),r=(m.r||1)*30,col=Access.tone('lesson',m.foe?1:0);
  c.save();c.translate(p.x,p.y);c.lineWidth=2.4;c.strokeStyle=col;c.globalAlpha=.95;c.beginPath();c.ellipse(0,0,r*1.42,r*.71,0,0,TAU);c.stroke();
  if(!calm){c.globalAlpha=.55*(1-k);c.beginPath();c.ellipse(0,0,r*(1.42+.5*k),r*(.71+.25*k),0,0,TAU);c.stroke()}
  c.globalAlpha=1;if(m.label){const y=-r*.71-34-(calm?0:k*6),z=1/Math.max(.7,camera.zoom);c.translate(0,y);c.scale(z,z);c.font='bold 13px "Segoe UI",system-ui,sans-serif';c.textAlign='center';const w=c.measureText(m.label).width+20;c.fillStyle='#10180fee';c.fillRect(-w/2,-20,w,24);c.strokeStyle=col;c.lineWidth=1.4;c.strokeRect(-w/2,-20,w,24);c.fillStyle=col;c.fillText(m.label,0,-3);c.beginPath();c.moveTo(-7,5);c.lineTo(7,5);c.lineTo(0,14);c.fill()}
  c.restore()
 }
}
// The reach of a loaded place: a quiet ring of the army it belongs to, and the front that runs out of it.
function drawBoons(c){
 for(const n of state.nodes||[]){const b=n.boon;if(!b||b.st==='spent'||n.owner!==0&&b.st==='idle'&&state.lesson)continue;
  const R=Moments.BOON[b.kind].r*42.4,p=iso(n.x,n.y),calm=renderEngine?.reducedMotion,t=animationTime,col={mend:'#ffd27a',pulse:'#7ad8ff',blaze:'#ff9a4d'}[b.kind],on=b.st!=='idle';
  c.save();c.translate(p.x,p.y);c.scale(1,.5);c.strokeStyle=col;c.globalAlpha=on?.7:.3;c.lineWidth=on?4:2.5;c.setLineDash([22,16]);c.lineDashOffset=calm?0:-t*(on?26:8);c.beginPath();c.arc(0,0,R,0,TAU);c.stroke();c.setLineDash([]);c.restore();
 }
}
function focusTactical(){if(state.mission?.watch){const m=entity(state.mission.watch.truck)||state.units.find(u=>u.watchRaider&&u.hp>0)||watchMarks()[0]||bay,p=iso(m.x,m.y);camera.x=p.x;camera.y=p.y;clampCamera();canvas.focus({preventScroll:true});return}const goals=state.mission?.echo?Echo.marks(state,echoApi).sort((a,b)=>+b.focus-+a.focus):[];const p=goals.length?goals[cycleIndex++%goals.length]:state.mission?.frontline?window.ScorchMissions.focus(state,deepApi):state.mission?.steel?window.ScorchSteel.focus(state,steelApi):Director.focus(state,missionApi);if(!p)return;const q=iso(p.x,p.y);camera.x=q.x;camera.y=q.y;canvas.focus({preventScroll:true});}
// Red rings close on the point the Legion is about to burn.
function drawIncoming(c){
 const salvo=Ops.salvo(state),shot=salvo||state.foe?.orbit?.shot;if(!shot||state.over)return;
 const left=shot.until-state.time,p=iso(shot.x,shot.y),R=(shot.r||5.2)*42,k=clamp(left/(shot.time||8),0,1),beat=renderEngine?.reducedMotion?.8:.6+.4*Math.sin(animationTime*(6+(1-k)*10));
 c.save();c.translate(p.x,p.y);c.scale(1,.5);c.lineWidth=5;c.strokeStyle='#ff5a33';c.globalAlpha=beat;
 c.beginPath();c.arc(0,0,R,0,7);c.stroke();c.lineWidth=3;c.beginPath();c.arc(0,0,R*k,0,7);c.stroke();
 c.globalAlpha=.13;c.fillStyle='#ff3a1c';c.beginPath();c.arc(0,0,R,0,7);c.fill();c.restore();
 c.save();c.translate(p.x,p.y-26);c.font='800 30px system-ui';c.textAlign='center';c.lineWidth=6;c.strokeStyle='#1a0703';c.fillStyle='#ffb08e';const t=String(Math.max(0,Math.ceil(left)));c.strokeText(t,0,0);c.fillText(t,0,0);c.restore();
}
function drawTacticalMarkers(c){drawIncoming(c);for(const m of Ops.spotters(state,echoApi)){const p=iso(m.x,m.y);c.save();c.translate(p.x,p.y);Places.plate(c,m.label,camera.zoom);c.restore()}for(const m of state.mission?.echo?Echo.marks(state,echoApi):state.mission?.frontline?[{...window.ScorchMissions.focus(state,deepApi),label:T('deep.objective.marker')}]:Director.markers(state,missionApi)){if(!Number.isFinite(m.x)||!Number.isFinite(m.y))continue;const p=iso(m.x,m.y);c.save();c.translate(p.x,p.y);c.strokeStyle='#d4be7b';c.globalAlpha=.8;c.setLineDash([4,5]);diamond(c,0,0,100,50,null,'#d4be7b');c.setLineDash([]);Places.plate(c,m.label,camera.zoom);c.restore();}}
$('missionTacticalFocus').addEventListener('click',focusTactical);
function campaignInfo(){if(state.mission?.watch)return watchCfg;return state.mission?.id===window.AshOperation?.id?window.AshOperation:window.AshCampaign?.missions.find(m=>m.id===state.mission?.id);}
function renderCampaignMenu(){$('campaignTitle').textContent=window.AshCampaign?.title||T("game.288");$('campaignSynopsis').textContent=window.AshCampaign?.synopsis||'';{const line=Crews.waiting(selectedMission,t=>U[t]?.name||t),old=$('crewLine')||Object.assign(document.createElement('p'),{id:'crewLine'});old.textContent=line;old.hidden=!line;if(!old.parentNode)$('campaignSynopsis').after(old);document.querySelector('.corridor-panel')?.remove();if($('playMode')?.value==='campaign')document.querySelector('#campaignPanel .mission-brief').before(Corridor.panel(selectedMission))}const operation=$('playMode')?.value==='operation';$('operationPanel').hidden=!operation;const campaign=$('playMode')?.value==='campaign',api=window.AshCampaign;if(!api)return;$('campaignPanel').hidden=!campaign;$('skirmishOptions').hidden=campaign||operation;$('briefing').classList.toggle('campaign-active',campaign);$('actOne').setAttribute('aria-pressed',selectedMission<4);$('actTwo').setAttribute('aria-pressed',selectedMission>=4&&selectedMission<7);$('actThree').setAttribute('aria-pressed',actOf(selectedMission)===3);$('actFour').setAttribute('aria-pressed',actOf(selectedMission)===4);$('actFour').textContent='IV  /  '+Echo.chapter4;$('actFive').setAttribute('aria-pressed',actOf(selectedMission)===5);$('actFive').textContent='V  /  '+Echo.chapter5;$('actThree').textContent='III  /  '+Echo.chapter;$('actLabel').textContent=selectedMission>=14?Echo.L('Кампанія  /  Розділ V','Campaign  /  Act V','Кампания  /  Глава V'):selectedMission>=11?Echo.L('Кампанія  /  Розділ IV','Campaign  /  Act IV','Кампания  /  Глава IV'):selectedMission>=7?Echo.L('Кампанія  /  Розділ III','Campaign  /  Act III','Кампания  /  Глава III'):selectedMission>=4?Echo.L('Кампанія  /  Розділ II','Campaign  /  Act II','Кампания  /  Глава II'):T('html.004');const p=api.read(),best=Stage.grades();$('missionList').innerHTML=api.missions.map((m,i)=>actOf(i)!==actOf(selectedMission)?'':'<button type="button" class="mission-choice '+(i===selectedMission?'chosen':'')+'" data-mission="'+i+'" '+(!api.unlocked(i)?'disabled':'')+' aria-pressed="'+(i===selectedMission)+'"><span>'+String(i+1).padStart(2,'0')+'</span><div><b>'+m.name+'</b><small>'+m.region+'</small></div><em'+(best[m.id]?' class="best-grade" data-grade="'+best[m.id].grade+'" title="'+Echo.L('Найкраща оцінка','Best grade','Лучшая оценка')+' · '+Number(best[m.id].score)+' / 100"':'')+'>'+(best[m.id]?best[m.id].grade:p.completed[m.id]?'✓':api.unlocked(i)?'›':'⌑')+'</em></button>').join('');$$('.mission-choice').forEach(b=>b.addEventListener('click',()=>{selectedMission=Number(b.dataset.mission);renderCampaignMenu();}));const m=api.missions[selectedMission];$('missionBrief').textContent=m.brief;$('missionIntel').textContent=m.intel||'';$('missionGoal').textContent=m.goal;$('missionDuration').textContent=m.duration;$('campaignProgress').textContent=Object.keys(p.completed).length+' / '+api.missions.length;$('startButton').textContent=operation?T("game.289"):campaign?T("game.290")+String(selectedMission+1).padStart(2,'0'):T("game.291");}
function beginSelectedOperation(){if($('playMode')?.value==='operation'){startOperation();openStage();return;}if($('playMode')?.value==='campaign'){if(startMission(selectedMission))openStage()}else{slot('skirmish');newGame(true);$('briefing').hidden=true;canvas.focus({preventScroll:true});beep('ready');}}
function clearMissionArea(x,y,r=3){for(let yy=Math.floor(y-r);yy<=Math.ceil(y+r);yy++)for(let xx=Math.floor(x-r);xx<=Math.ceil(x+r);xx++)if(inMap(xx,yy)){state.tiles[at(xx,yy)]=0;state.resource[at(xx,yy)]=0;}}
function expandTheatre(){
 if(N<60)return;state.frontier=Frontier.fresh();
 {const land=Lands.field(state);if(land&&!Lands.of(state).core){Ridge.plan(state,hash);clearMissionArea(9,33,5.5);setRelays(land.relays);return}}
 // The original 46-cell combat area keeps its layout. Two wide gates lead into the eastern works.
 for(let y=7;y<54;y++)if(!(y>=20&&y<=26||y>=37&&y<=44))state.tiles[at(45,y)]=1;
 for(const [x,y,r]of [[33,43,3.6],[48,39,4.2],[50,25,3.3]])clearMissionArea(x,y,r);
 for(const [cx,cy,r]of [[49,46,3.1],[52,13,3],[34,52,2.6]])for(let y=Math.floor(cy-r);y<=Math.ceil(cy+r);y++)for(let x=Math.floor(cx-r);x<=Math.ceil(cx+r);x++)if(inMap(x,y)&&Math.hypot(x-cx,y-cy)<r&&hash(x,y,17)>.18){state.tiles[at(x,y)]=0;state.resource[at(x,y)]=900+hash(x,y,21)*500;state.crystals.push({x,y,k:hash(x,y,3)});}
 const road=[[20,38],[26,43],[33,43],[41,41],[48,39],[51,31],[49,23],[39,18]];
 for(let j=1;j<road.length;j++){const [ax,ay]=road[j-1],[bx,by]=road[j],steps=Math.ceil(Math.hypot(bx-ax,by-ay)*2);for(let i=0;i<=steps;i++){const t=i/steps,x=ax+(bx-ax)*t,y=ay+(by-ay)*t;if(x>=24&&y>=36||x>=43)clearMissionArea(x,y,1.1);}}
 setRelays([[33,43],[48,39]]);window.ScorchTheatre.apply(state);Ridge.plan(state,hash);
}
function setRelays(list){list.forEach(([x,y],i)=>{const key='relay'+(i+1);clearMissionArea(x,y,2);state.nodes.push({id:uid++,kind:'node',type:'relay',name:T('frontier.node.'+key),frontier:key,x,y,team:2,owner:-1,hp:1,maxHp:1,progress:0,captureTeam:-1})})}
function tickFrontier(){
 const f=state.frontier;if(!f||state.over||state.paused)return;Frontier.evaluate(state,has);
 for(const n of state.nodes){if(!n.frontier||n.owner!==0||f.claimed.includes(n.frontier))continue;f.claimed.push(n.frontier);state.credits+=350;state.earned+=350;log(T('frontier.cache',{name:n.name}),'success');state.effects.push({kind:'income',x:n.x,y:n.y,amount:350,life:2,max:2});}
}
function playFrontierRadio(){
 const f=state.frontier;if(!f||state.radio?.expires>state.time||state.time<f.nextRadio||!f.pending.length)return;
 const id=f.pending.shift(),r=Frontier.line(id);if(!r)return;f.archive.push(id);f.nextRadio=state.time+19;state.radio={...r,expires:state.time+9,missionId:state.mission?.id||'skirmish'};updateRadioUI();
}
function focusFrontier(){const n=state.nodes.find(n=>n.frontier&&n.owner!==0)||state.nodes.find(n=>n.frontier);if(!n)return;const p=iso(n.x,n.y);camera.x=p.x;camera.y=p.y;if(state.frontier)state.frontier.focus={key:n.frontier,until:state.time+8};canvas.focus({preventScroll:true});}
function drawFrontierMarker(c){const focus=state.frontier?.focus;if(!focus||focus.until<state.time)return;const n=state.nodes.find(n=>n.frontier===focus.key);if(!n)return;const p=iso(n.x,n.y);c.save();c.translate(p.x,p.y);c.setLineDash([4,4]);diamond(c,0,0,92,46,null,'#d9c985');c.setLineDash([]);c.fillStyle='#12221be8';c.fillRect(-62,-57,124,17);c.fillStyle='#e4d7a2';c.font='10px monospace';c.textAlign='center';c.fillText(n.name,0,-45);c.restore();}
function missionBuilding(type,team,x,y){clearMissionArea(x,y,B[type].size/2+1);return addBuilding(type,team,x,y);}
function missionUnit(type,team,x,y){clearMissionArea(x,y,.6);return addUnit(type,team,x,y);}
function configureMission(index){cycleIndex=0;hideRadio();window.ScorchRemnants?.clear(state);const cfg=window.AshCampaign.missions[index];state.theatre=cfg.theatre||['foundry','floodplain','foundry','badlands'][index];state.layout=Lands.KEY[cfg.id]||'works';state.mission={id:cfg.id,index,delivered:0,target:null,protected:[],completed:false,radioPlayed:[],openingBoost:cfg.id==='beachhead',openingUnitsBuilt:0};state.mode='campaign';state.fresh23=true;state.classic=true;state.credits=cfg.credits;state.enemyReserve=1800;state.queue=[];state.unitQueue=[];state.researchQueue=[];state.buildings=[];state.units=[];state.nodes=[];selected.clear();state.nextWave=150;state.enemyRebuildTimer=1e9;
 const enemyBase=full=>{for(const [t,x,y]of [['hq',37,8],['power',40,7],['power',38,4],['refinery',35,12],['barracks',35,5],['turret',31,12]])missionBuilding(t,1,x,y);if(full)for(const [t,x,y]of [['factory',32,8],['radar',40,11],['turret',35,16],['lab',41,15],['airfield',42,19],['power',43,7],['coil',29,14]])missionBuilding(t,1,x,y);};
 if(cfg.type==='economy'||cfg.type==='assault'){enemyBase(cfg.type==='assault');const m=missionUnit('mcv',0,8,35);selected.add(m.id);missionUnit('tank',0,12,34);missionUnit('scout',0,13,36);for(let i=0;i<4;i++)missionUnit('rifle',0,10+i*.7,38);missionUnit('engineer',0,7,38);if(cfg.type==='assault'){missionUnit('tank',0,14,32);missionUnit('rocket',0,11,37);missionUnit('rocket',0,12,37);missionUnit('engineer',0,8,38);state.nextWave=170;state.enemyReserve=4000;state.enemyRebuildTimer=55;state.nodes=[{id:uid++,kind:'node',type:'relay',name:T("game.082"),x:24,y:22,team:2,owner:-1,hp:1,maxHp:1,progress:0,captureTeam:-1}];}missionUnit('rifle',1,31,15);missionUnit('rocket',1,33,14);if(cfg.type==='assault'){missionUnit('tank',1,31,17);missionUnit('mech',1,34,18);}}
 else if(cfg.type==='capture'){state.classic=false;state.nextWave=1e9;state.weather=1e9;state.tiles.fill(0);state.resource.fill(0);state.crystals=[];for(let y=3;y<43;y++)if((y<21||y>26)&&(y<6||y>9))for(let x=20;x<=21;x++)state.tiles[at(x,y)]=1;for(let i=0;i<55;i++){const x=3+Math.floor(hash(i,16)*39),y=3+Math.floor(hash(i,24)*39);if(hash(i,31)>.35&&x>24)state.tiles[at(x,y)]=1;}const target=missionBuilding('radar',1,33,13);state.mission.target=target.id;missionBuilding('power',1,37,11);missionBuilding('turret',1,30,17);for(let i=0;i<3;i++)missionUnit('engineer',0,7+i,36);for(let i=0;i<6;i++)missionUnit('rifle',0,9+i*.7,33);for(let i=0;i<3;i++)missionUnit('rocket',0,10+i,35);missionUnit('tank',0,13,32);missionUnit('tank',0,14,34);missionUnit('scout',0,15,36);missionUnit('rifle',1,27,23);missionUnit('rifle',1,28,22);missionUnit('rocket',1,28,16);missionUnit('tank',1,35,17);state.scans.push({x:33,y:13,radius:4,life:1e9});}
 else if(cfg.type==='defend'){enemyBase(true);const hq=missionBuilding('hq',0,12,34),ref=missionBuilding('refinery',0,15,35);state.mission.protected=[hq.id,ref.id];for(const [t,x,y]of [['power',9,35],['power',8,26],['factory',12,29],['barracks',8,30],['turret',19,28],['turret',19,32],['radar',7,38]])missionBuilding(t,0,x,y);missionUnit('harvester',0,16,38);missionUnit('harvester',0,18,36);for(let i=0;i<3;i++){missionUnit('tank',0,17+i,30);missionUnit('rocket',0,18+i,33);}for(let i=0;i<6;i++)missionUnit('rifle',0,16+i*.5,27);state.nextWave=25;state.enemyReserve=6500;state.enemyRebuildTimer=55;state.weather=95;}
 if(cfg.type==='echo'){const land=Lands.of(state);land&&!land.core?Ridge.plan(state,hash):expandTheatre();state.frontier=null;state.nodes=[];Echo.setup(state,echoApi);camera.zoom=view.w<750?.78:1.26}
 Director.setup(state,missionApi);
 for(const u of state.units.filter(u=>u.team===1)){u.hold=true;if(u.type==='harvester')u.hold=false;}
 const start=state.units.find(u=>u.team===0)||state.buildings.find(b=>b.team===0);if(start){state.mission.start??={x:start.x,y:start.y};const p=iso(start.x,start.y);camera.x=p.x;camera.y=p.y;}
 if(!state.mission.echo)expandTheatre();window.ScorchMissions.setup(state,deepApi);Ops.arm(state,echoApi);Corridor.setup(state,{clear:clearMissionArea,unit:missionUnit,fit:t=>!U[t]?'rifle':Roster.army(t)&&Roster.army(t)!==faction?Roster.of(t):t});window.ScorchRemnants?.setup(state,B);state.blocked=new Uint8Array(N*N);rebuildBlocked();if(!state.mission?.echo)window.ScorchPicket?.setup(state,picketApi);settleSpawns();renderTerrain();focusBase();if(state.mission.echo){const p=iso(state.mission.start.x+4.5,state.mission.start.y-2);camera.x=p.x;camera.y=p.y}updateVision();renderCards();updateUI(true);log(T("game.292")+(index+1)+': '+cfg.name.toUpperCase(),'success');log(cfg.goal);$('missionHud').hidden=false;$('missionName').textContent=cfg.name;setStatus(T("game.293")+cfg.region,cfg.goal);
}
function startMission(index){const api=window.AshCampaign;if(!api||!api.missions[index]||!api.unlocked(index)){alertMsg(T("game.294"));return false;}slot('story');selectedMission=index;newGame(true,true);configureMission(index);Crews.muster(state,frontApi,t=>U[t].name);$('briefing').hidden=true;$('resultModal').hidden=true;canvas.focus({preventScroll:true});beep('ready');return true;}

function startOperation(){slot('operation');
 newGame(true,true);hideRadio();const cfg=window.AshOperation;state.mode='campaign';state.theatre='foundry';state.classic=true;state.tiles.fill(0);state.resource.fill(0);state.crystals=[];state.units=[];state.buildings=[];state.nodes=[];state.queue=[];state.unitQueue=[];state.researchQueue=[];state.scans=[];state.credits=cfg.credits;state.enemyReserve=2400;state.nextWave=({easy:190,normal:190,hard:120}[state.difficulty]||145);state.enemyRebuildTimer=1e9;state.weather=1e9;selected.clear();
 state.mission={id:cfg.id,index:-1,delivered:0,factoryBuilt:false,target:null,protected:[],completed:false,radioPlayed:[],start:{x:11,y:33},openingBoost:true,openingUnitsBuilt:0,patrolAt:({easy:60,normal:42,hard:32}[state.difficulty]||42),patrolSent:false};
 for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(x<2||y<2||x>N-3||y>N-3||(x===23&&y>17&&y<35&&(y<24||y>29)))state.tiles[at(x,y)]=1;
 for(const [cx,cy,r]of [[20,38,3.4],[12,22,2.3],[39,21,2.8]])for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++)if(inMap(x,y)&&Math.hypot(x-cx,y-cy)<r&&hash(x,y,9)>.20){state.resource[at(x,y)]=750+hash(x,y,2)*450;state.crystals.push({x,y,k:hash(x,y,3)});}
 for(const [type,x,y]of [['hq',9,32],['power',6,30],['refinery',11,36],['barracks',7,36],['radar',6,26]]){const b=missionBuilding(type,0,x,y);if(type==='hq')state.mission.protected=[b.id];if(type==='barracks')b.rally={x:14,y:32};}
 for(const [type,x,y]of [['power',36,12],['barracks',34,17],['radar',33,12],['turret',29,19],['turret',30,14],['factory',38,17],['power',39,12]]){const b=missionBuilding(type,1,x,y);if(type==='radar')state.mission.target=b.id;}
 missionUnit('harvester',0,17,37);for(const [type,x,y]of [['tank',15,31],['tank',17,31],['scout',16,33],['rifle',13,32],['rifle',14,32],['rifle',13,33],['rocket',14,34],['rocket',15,34],['engineer',12,34]]){const u=missionUnit(type,0,x,y);if(['tank','scout'].includes(type))selected.add(u.id);}
 for(const [type,x,y]of [['tank',29,21],['rifle',28,22],['rifle',30,22],['rocket',32,19],['scout',32,16]]){const u=missionUnit(type,1,x,y);u.hold=true;u.opGarrison=true;}
 state.scans=[{x:32,y:14,radius:5,life:1e9}];expandTheatre();window.ScorchSteel.setup(state,steelApi);window.ScorchRemnants?.setup(state,B);state.blocked=new Uint8Array(N*N);rebuildBlocked();if(!state.mission?.echo)window.ScorchPicket?.setup(state,picketApi);settleSpawns();renderTerrain();updateVision();const p=iso(13,32);camera.x=p.x;camera.y=p.y;camera.zoom=view.w<650?.75:1.12;renderCards();updateUI(true);$('briefing').hidden=true;$('resultModal').hidden=true;canvas.focus({preventScroll:true});setStatus(T("game.295"),T("game.296"));log(cfg.goal,'success');return true;
}

const picketApi={get type(){return campaignInfo()?.type},free:(x,y)=>nearestFree(x,y),unit:(t,team,x,y)=>addUnit(t,team,x,y),entity:id=>entity(id),alert:t=>alertMsg(t,true),log:(t,k)=>log(t,k),intercept:k=>interceptCall(k),credits:n=>{state.credits+=n;},effect:e=>state.effects.push(e),scan:s=>state.scans.push(s),next:()=>entity(state.mission?.target)||state.buildings.find(b=>b.team===1&&b.hp>0&&b.type==='hq'),ack:k=>{acknowledge(k,null,true);beep('stinger',1,{kind:'major'});window.AshFeel?.flashScreen(.08,'255,214,150');}};
// Enemy radio intercepts: the other side's doctrine heard in its own words, never more than one every 20 s.
function interceptCall(event){const army=Doctrine.side(1,faction),fs=fieldState();if(state.time-(fs.interceptAt??-30)<(event==='mode'?75:20))return;fs.interceptAt=state.time;const n=event==='wave'?((fs.interceptN=(fs.interceptN||0)+1)%5):null,name=event+(n!=null?'.'+n:'');log(T('scorch.intercept.'+army+'.'+name),'warning');beep('intercept',1,{army,kind:'contact'});Herald.foe(army,name);}
function campaignObjective(){if(state.mission?.watch)return watchStatus();const cfg=campaignInfo();if(!cfg)return '';if(state.mission?.echo)return Echo.status(state,echoApi);if(state.mission?.steel)return window.ScorchSteel.objective(state,steelApi);const directed=window.ScorchMissions.objective(state,deepApi)||Director.objective(state,missionApi);if(directed)return directed;if(cfg.type==='breakthrough'){const m=state.mission,t=entity(m.target);return T("game.297")+Math.min(800,Math.floor(m.delivered))+T("game.298")+(m.factoryBuilt||has('factory')?'✓':'—')+T("game.299")+(!t||t.hp<=0||t.team===0?'✓':T("game.300"));}if(cfg.type==='economy')return T("game.301")+(has('refinery')?'✓':'—')+T("game.302")+(has('barracks')?'✓':'—')+T("game.303")+Math.min(cfg.delivered,Math.floor(state.mission.delivered))+' / '+cfg.delivered+' ¤';if(cfg.type==='capture'){const target=entity(state.mission.target),engineers=state.units.filter(u=>u.team===0&&u.type==='engineer'&&u.hp>0).length;return target?.team===0?T("game.304"):T("game.305")+engineers;}if(cfg.type==='defend')return T("game.306")+fmtTime(Math.max(0,cfg.hold-state.time));const count=state.buildings.filter(b=>b.team===1&&b.hp>0&&b.type!=='wall').length;return T("game.307")+count+T("game.308");}
campaignObjective=(base=>()=>{const text=base(),extra=[window.ScorchPicket?.objective(state),Moments.status(state),Corridor.status(state)].filter(Boolean).join('\n');return extra?(text?text+'\n'+extra:extra):text;})(campaignObjective);
function tickCampaign(dt){if(state.mission?.watch)return watchTick(dt);if(state.mission?.echo){const outcome=Echo.tick(state,echoApi,dt);if(outcome)finish(outcome>0);return}tickFrontier();tickStoryRadio();Director.tick(state,missionApi);const cfg=campaignInfo();if(!cfg||state.over)return;window.ScorchPicket?.tick(state,picketApi);Ops.shelling(state,echoApi,dt);if(state.mission?.frontline){const outcome=window.ScorchMissions.tick(state,deepApi);if(outcome)finish(outcome==='victory');return;}const playerBase=state.buildings.some(b=>b.team===0&&b.hp>0&&b.type!=='wall')||state.units.some(u=>u.team===0&&u.type==='mcv'&&u.hp>0);if(cfg.type==='breakthrough'){const m=state.mission;if(m.openingBoost&&!m.patrolSent&&state.time>=m.patrolAt){m.patrolSent=true;const patrol=state.units.filter(u=>u.team===1&&u.hp>0&&['rifle','scout'].includes(u.type)).slice(0,3);for(const u of patrol){u.opGarrison=false;u.hold=false;u.order={kind:'attackmove',x:21,y:29};u.path=[];u.repath=0;}state.scans.push({x:23,y:27,radius:3,life:14});alertMsg(T('spearhead.patrol.warning'),true);log(T('spearhead.patrol.warning'),'warning');}m.factoryBuilt ||=has('factory');if(m.protected.some(id=>!entity(id)||entity(id).hp<=0||entity(id).team!==0)){finish(false);return;}if(m.steel){const outcome=window.ScorchSteel.tick(state,steelApi);if(outcome)finish(outcome==='victory');return;}const t=entity(m.target);if(m.delivered>=800&&m.factoryBuilt&&(!t||t.hp<=0||t.team===0))finish(true);return;}if(cfg.type==='capture'){const b=entity(state.mission.target);if(b?.team===0){finish(true);return;}if(!b||b.hp<=0||!state.units.some(u=>u.team===0&&u.type==='engineer'&&u.hp>0))finish(false);return;}if(!playerBase||cfg.type==='economy'&&!has('hq')&&!state.units.some(u=>u.team===0&&u.type==='mcv'&&u.hp>0)){finish(false);return;}if(cfg.type==='economy'&&has('refinery')&&has('barracks')&&state.mission.delivered>=cfg.delivered)finish(true);if(cfg.type==='defend'){if(state.mission.protected.some(id=>!entity(id)||entity(id).hp<=0||entity(id).team!==0)){finish(false);return;}if(state.time>=cfg.hold)finish(true);}if(cfg.type==='assault'&&(state.mission.director?Director.won(state,missionApi):!state.buildings.some(b=>b.team===1&&b.hp>0&&b.type!=='wall')))finish(true);}
function applyCampaignResult(won){if(state.mission?.watch)return;const cfg=campaignInfo();if(!cfg){$('nextMissionButton').hidden=true;return;}state.mission.completed=won;if(cfg.type==='breakthrough'){$('resultTitle').textContent=won?T("game.309"):T("game.310");$('resultText').textContent=won?cfg.debrief:state.mission.steel?.failure==='archive'?T('vertical.defeat.archive'):state.mission.steel?.failure==='convoy'?T('vertical.defeat.convoy'):T("game.311");$('nextMissionButton').hidden=!won;$('nextMissionButton').textContent=T('polish.debrief.campaign');$('playAgainButton').textContent=won?T("game.312"):T("game.313");return;}const saved=won?window.AshCampaign.complete(cfg.id,state.time):true;$('resultTitle').textContent=won?cfg.name+T("game.314"):T("game.315");$('resultText').textContent=won?cfg.debrief+(saved?'':T("game.316")):cfg.type==='capture'?T("game.317"):cfg.type==='defend'?T("game.318"):T("game.319");$('nextMissionButton').hidden=!won||state.mission.index>=window.AshCampaign.missions.length-1;$('nextMissionButton').textContent=T("game.320");$('playAgainButton').textContent=won?T("game.321"):T("game.322");if(!won&&state.mission.frontline&&window.ScorchMissions.why(state.mission.frontline))$('resultText').textContent=window.ScorchMissions.why(state.mission.frontline);if(state.mission.echo)$('resultText').textContent=Echo.result(state.mission.echo,won)+(saved?'':T('game.316'));if(won&&state.mission.frontline?.ids.archive&&state.mission.id==='zero_protocol')$('resultText').textContent+=' '+T(state.mission.frontline.records?'deep.story.zero_protocol.saved':'deep.story.zero_protocol.burned');else if(won&&state.mission.director?.kind==='zero_protocol')$('resultText').textContent+=' '+T(state.mission.director.events.records?'prerelease.final.debrief.records':'prerelease.final.debrief.destroyed');renderCampaignMenu();}
function renderMissionGround(c){const iso=flat;const cfg=campaignInfo();if(!cfg)return;diamond(c,0,(N-1)*TH/2,N*TW,N*TH,cfg.tint==='ash'?'#71869620':cfg.tint==='industrial'?'#92978212':'#af854519');if(cfg.tint==='industrial'){const corners=[[4.5,23.5],[21.5,23.5],[21.5,39.5],[4.5,39.5]].map(([x,y])=>{const p=iso(x,y);return [p.x,p.y]});poly(c,corners,'#80807226');for(let j=0;j<12;j++){const x=6+hash(j,7)*14,y=25+hash(j,11)*13,p=iso(x,y);line(c,p.x-9,p.y-4,p.x+6,p.y+2,'#b3af7b27',.8);line(c,p.x+6,p.y+2,p.x+10,p.y-1,'#29332144',.9);}}}
function drawMissionMarkers(c){drawLesson(c);drawBoons(c);if(state.foothold)Corridor.draw(c,state,(x,y)=>iso(x,y),{w:TW*.8,h:TH*.8},animationTime,Math.max(11,Math.round(12/camera.zoom)));if(state.mission?.watch)return watchMarkers(c);const cfg=campaignInfo();if(!cfg)return;if(state.mission?.steel){if(state.mission.steel.phase===(state.mission.steel.v===2?7:5)){const exit=state.mission.steel.v===2?window.ScorchSteel.exit:{x:53,y:7},q=iso(exit.x,exit.y);c.save();c.translate(q.x,q.y);diamond(c,0,0,150,75,'#c6bb7522','#f4d08b');c.font='bold 10px monospace';c.textAlign='center';c.fillStyle='#f4d08b';c.fillText(T('vertical.exit'),0,-50);c.restore();}const f=window.ScorchSteel.focus(state,steelApi);if(f){const p=iso(f.x,f.y);c.save();c.translate(p.x,p.y);c.setLineDash([5,4]);diamond(c,0,0,110,55,null,'#e2c57b');c.setLineDash([]);c.font='bold 10px monospace';c.textAlign='center';c.fillStyle='#ead49b';c.fillText(T(state.mission.steel.v===2?'vertical.extended.label':'vertical.phase.label',{n:state.mission.steel.phase+1}),0,-65);c.restore();}}const ids=['capture','breakthrough'].includes(cfg.type)?[state.mission.target,...(cfg.type==='breakthrough'?state.mission.protected:[])]:state.mission.protected;for(const id of ids){const e=entity(id);if(!e||e.hp<=0)continue;const p=iso(e.x,e.y),color=cfg.type==='capture'?'#e6cb7b':'#c5da95';c.save();c.translate(p.x,p.y);c.globalAlpha=.7+.2*Math.sin(animationTime*3);diamond(c,0,0,(B[e.type].size+1)*TW,(B[e.type].size+1)*TH,null,color);c.fillStyle='#142012dc';c.fillRect(-35,-93,70,14);c.fillStyle=color;c.font='8px monospace';c.textAlign='center';c.fillText(cfg.type==='capture'?T("game.323"):cfg.type==='breakthrough'&&e.id===state.mission.target?T("game.324"):T("game.325"),0,-83);c.restore();}}
let spokenRadio='';
function hideRadio(){if(state)state.radio=null;$('radioPanel').hidden=true;$('app').classList.remove('radio-active');}
function tickStoryRadio(){const cfg=campaignInfo();if(state.over||state.paused)return;if(!cfg){playFrontierRadio();return;}state.mission.radioPlayed??=[];if(state.radio&&state.radio.expires>state.time)return;if(state.mission.steel&&state.time>80){playFrontierRadio();return;}const i=(cfg.radio||[]).findIndex((r,i)=>r.at<=state.time&&!state.mission.radioPlayed.includes(i));if(i<0){playFrontierRadio();return;}const line=cfg.radio[i];state.mission.radioPlayed.push(i);state.radio={...line,index:i,expires:state.time+8.5,missionId:cfg.id};updateRadioUI();}
function updateRadioUI(){const radio=state?.radio,show=radio&&!state.over&&radio.expires>state.time&&$('briefing').hidden;if(!show){$('radioPanel').hidden=true;$('app').classList.remove('radio-active');return;}$('radioPanel').hidden=false;$('app').classList.add('radio-active');if(spokenRadio!==radio.text){spokenRadio=radio.text;Herald.story(radio.text)}$('radioSpeaker').textContent=radio.speaker;$('radioText').textContent=radio.text;$('radioPanel').dataset.tone=radio.tone||'command';const person=window.AshCampaign?.characters?.find(p=>p.name===radio.speaker),face=person&&Faces.svg(person.id),badge=$('radioBadge'),sign=face?person.id:radio.speaker.slice(0,1);if(badge.dataset.face!==sign){badge.dataset.face=sign;if(face)badge.innerHTML=face;else badge.textContent=sign}$('radioRole').textContent=person?.role||T("game.326");}
function renderRadioArchive(){const cfg=campaignInfo(),archive=$('radioArchive');archive.textContent='';if(state.mission?.watch){for(const t of watchStory.slice(0,1+state.mission.watch.picks.length))makeNode('p','',archive,t);return}const played=state?.mission?.radioPlayed||[];if(state.mission?.echo){for(const n of state.mission.echo.history){const p=document.createElement('p'),[k,t]=Echo.lines[n];p.textContent=AshCampaign.characters[k].name+' · '+t;archive.appendChild(p)}if(archive.childNodes.length)return}if(!played.length&&!state.frontier?.archive?.length&&!state.mission?.director?.archive?.length&&!state.mission?.steel?.archive?.length){archive.textContent=T("game.327");return;}for(const i of played){const r=cfg?.radio?.[i];if(!r)continue;const p=document.createElement('p');p.textContent=r.speaker+': '+r.text;archive.appendChild(p);}for(const n of state.mission?.steel?.archive||[]){const p=document.createElement('p');p.textContent=T('campaign.003')+': '+T('vertical.phase.'+n);archive.appendChild(p);}for(const key of state.mission?.director?.archive||[]){const p=document.createElement('p');p.textContent=T('campaign.003')+': '+T('prerelease.'+key);archive.appendChild(p);}for(const id of state.frontier?.archive||[]){const r=Frontier.line(id);if(!r)continue;const p=document.createElement('p');p.textContent=r.speaker+': '+r.text;archive.appendChild(p);}}
// The player's own picture: strength of light effects, grade and exposure. Kept apart from the quality level.
function pictureFields(){for(const el of $$('[data-picture]'))el.value=Optics.picture[el.dataset.picture];$('lookSelect').value=Optics.picture.look;pictureLabel()}
function pictureLabel(){const s=Optics.state(renderEngine?.resolvedQuality);$('gpuState').textContent=T('v18.gpu.'+s,{n:Optics.tier||(renderEngine?.resolvedQuality==='high'?3:2)});$('pictureSettings').classList.toggle('muted',s!=='on')}
function updateGraphicsLabel(){pictureLabel();const names={auto:T("game.328"),high:T("game.329"),balanced:T("game.330"),low:T("game.331")};$('graphicsState').textContent=names[renderEngine?.resolvedQuality||'high'];}
$('fieldPeek').addEventListener('click',()=>{const g=$('fieldGuide'),open=g.dataset.open!=='true';g.dataset.open=String(open);$('fieldPeek').setAttribute('aria-expanded',String(open));});for(const event of ['pointerenter','focusin'])$('fieldGuide').addEventListener(event,()=>{if(fieldState().advisor)fieldState().advisor.read=true;});$('fieldGuide').addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation?.();$('fieldGuide').dataset.open='false';$('fieldPeek').setAttribute('aria-expanded','false');canvas.focus({preventScroll:true});}});$('fieldNever').addEventListener('click',()=>setGuidance(false));$('primerNever').addEventListener('click',()=>{try{localStorage.setItem('ashfall-primer-hidden-v1','1');}catch{}$('briefingPrimer').hidden=true;});try{$('briefingPrimer').hidden=localStorage.getItem('ashfall-primer-hidden-v1')==='1';}catch{}$('primerShow').addEventListener('click',openHelp);$('fieldAction').addEventListener('click',focusFieldHint);$('fieldDismiss').addEventListener('click',()=>{if(currentFieldHint)fieldState().seen[currentFieldHint.id]=true;fieldState().quietUntil=state.time+10;updateFieldUI();canvas.focus({preventScroll:true});});$('guidanceStart').checked=guidanceEnabled;$('guidancePause').checked=guidanceEnabled;for(const id of ['guidanceStart','guidancePause'])$(id).addEventListener('change',()=>setGuidance($(id).checked));$('startMouseScheme').value=inputSettings.scheme;$('startMouseScheme').addEventListener('change',()=>setInputSettings({scheme:$('startMouseScheme').value}));
$('frontierFocus').addEventListener('click',focusFrontier);$('closeRadio').addEventListener('click',hideRadio);
$('queueItems').addEventListener('click',e=>{const cancel=e.target.closest('[data-cancel]');if(cancel){cancelProduction(Number(cancel.dataset.cancel));return;}const order=e.target.closest('[data-queue]');if(order)toggleProduction(Number(order.dataset.queue));});$('queueItems').addEventListener('contextmenu',e=>{const order=e.target.closest('[data-order]');if(order){e.preventDefault();cancelProduction(Number(order.dataset.order));}});
$('playMode').addEventListener('change',renderCampaignMenu);$('nextMissionButton').addEventListener('click',()=>{const next=state.mission?.id===window.AshOperation?.id?0:(state.mission?.index??-1)+1;if(startMission(next)){selectedMission=next;openStage()}});

$('mouseScheme').addEventListener('change',()=>setInputSettings({scheme:$('mouseScheme').value}));$('quickScheme').addEventListener('click',()=>setInputSettings({scheme:inputSettings.scheme==='classic'?'modern':'classic'}));$('edgeScroll').addEventListener('change',()=>setInputSettings({edgeScroll:$('edgeScroll').checked}));
for(const [id,fn]of Object.entries({orderMove:()=>setOrderMode('move'),orderAttack:()=>setOrderMode('attack'),orderStop:()=>{cancelModes();stopUnits();},orderGuard:guardUnits,orderPatrol:()=>setOrderMode('patrol'),orderDeploy:()=>{cancelModes();deploySelected();},orderScatter:scatterUnits,orderFocus:focusSelection,orderScreen:()=>selectFiltered('screen'),orderIdle:()=>selectFiltered('idle')}))$(id).addEventListener('click',()=>{if(state.paused||state.over)return;fn();updateControlUI();canvas.focus({preventScroll:true});});
window.addEventListener('ashfall-language-change',event=>{if($('briefing').hidden&&state?.started&&!state.over){if(!saveGame(true)){event.preventDefault();alertMsg(T('game.203'));return;}try{localStorage.setItem('ashfall-language-resume','1');}catch{event.preventDefault();}}});
// Last Shift. The entire director lives in the snapshot, including unresolved choices.
const L=Echo.L,shiftTitle=L('Остання зміна','Last Shift','Последняя смена'),
 shiftGoal=L('Утримайте штаб 4 хвилини. Прикрийте три евакуаційні машини. Кожна врятована зміна приносить 600 кредитів і 800 очок.','Hold HQ for four minutes. Escort three evacuation trucks. Each rescue earns 600 credits and 800 points.','Удержите штаб четыре минуты. Прикройте три эвакуационные машины. Каждая спасённая смена даёт 600 кредитов и 800 очков.'),
 watchCfg={id:'last-watch',type:'watch',name:shiftTitle,goal:shiftGoal,label:shiftTitle,tint:'industrial'},
 HQ=L('Штаб','HQ','Штаб'),EV=L('Евакуація','Evacuation','Эвакуация'),WAVE=L('Хвиля','Wave','Волна'),
 bay={x:16,y:28},gate={x:6,y:32},lanes=[{x:34,y:11},{x:15,y:6},{x:39,y:28}],
 triggers=[12,56,102,148,194],convoys=[58,122,188],squads=['ssrrrpp','sttrrrpp','tttsspppprr','mttttppssprr','mmtttttppppssss'],
 roles={s:'scout',r:'rifle',p:'rocket',m:'mech',t:'tank'},
 watchStory=[
 L('У цеху ще люди. Дайте нам чотири хвилини. Я виведу останню зміну.','The mill is still full. Give me four minutes. I’ll get the last shift out.','В цеху ещё люди. Дайте нам четыре минуты. Я вывезу последнюю смену.'),
 L('Першу машину завели. Зустрічайте її біля східної брами.','First truck is running. Meet it at the east gate.','Первую машину завели. Встречайте её у восточных ворот.'),
 L('Ми знеструмили домну. Тепер їдемо за світлом ваших фар.','The furnace is dark. We’re following your headlights now.','Мы обесточили печь. Теперь едем на свет ваших фар.'),
 L('Я повернувся за нічною бригадою. Ще один рейс.','I went back for the night crew. One more trip.','Я вернулся за ночной бригадой. Ещё один рейс.'),
 L('Ворота замкнув. Ключ лишив у замку. Нехай думають, що ми ще тут.','I locked the gate. Left the key in it. Let them think we’re still here.','Ворота запер. Ключ оставил в замке. Пусть думают, что мы ещё здесь.')],
 supports=[
 ['tank',L('Резерв','Reserve','Резерв'),L('Два танки біля штабу','Two tanks at HQ','Два танка у штаба')],
 ['rocket',L('Підкріплення','Reinforcements','Подкрепление'),L('Чотири ракетники та розвідник','Four rocket troops and a scout','Четыре ракетчика и разведчик')],
 ['factory',L('Ремонтна зміна','Repair crew','Ремонтная смена'),L('Відновити 45% міцності всіх будівель і загонів','Restore 45% health to all buildings and units','Восстановить 45% прочности всех зданий и отрядов')]];
function watchLine(i,expires=state.time+6){state.radio={watchLine:i,text:watchStory[i],speaker:L('Диспетчер','Dispatcher','Диспетчер'),tone:'intel',expires}}
let schooling=null;
const watchClock=()=>state.time-(state.mission.watch.t0||0);
function startWatch(){
 const school=schooling??!Lesson.known('shift');
 slot('watch');newGame(true,true,46);ScorchRemnants.clear(state);selected.clear();
 Object.assign(state,{mode:'campaign',classic:true,theatre:'foundry',credits:2600,enemyReserve:0,nextWave:1e9,enemyRebuildTimer:1e9,weather:1e9,buildings:[],units:[],nodes:[],scans:[],frontier:null,crystals:[]});
 state.mission={id:watchCfg.id,index:-2,delivered:0,target:null,protected:[],completed:false,radioPlayed:[],start:bay,watch:{v:1,wave:0,sent:0,safe:0,truck:0,offer:0,picks:[],brain:0,seed:Math.floor(Math.random()*2)}};
 state.resource.fill(0);
 for(let x=5;x<41;x++)clearMissionArea(x,31,2);
 for(const [cx,cy,r] of [[10,38,3.2],[32,22,2.6],[8,12,3.6],[39,7,2.5],[25,39,2.9]]){
  for(let y=cy-4;y<=cy+4;y++)for(let x=cx-4;x<=cx+4;x++){
   if(Math.hypot(x-cx,y-cy)>r||hash(x,y,17)<.23)continue;
   const i=at(x,y);state.tiles[i]=0;state.resource[i]=900+hash(x,y,11)*500;state.crystals.push({x,y,k:hash(x,y,12)});
  }
 }
 for(const g of lanes)clearMissionArea(g.x,g.y,3);
 for(const [t,x,y]of [['hq',16,28],['power',12,29],['power',12,26],['power',9,28],['refinery',14,35],['radar',9,25],['factory',20,28],['barracks',16,24],['turret',22,24],['turret',16,21],['turret',23,29]]){
  if(school&&t==='refinery')continue;
  const b=missionBuilding(t,0,x,y);if(t==='hq')state.mission.protected=[b.id];
  if(t==='factory'||t==='barracks')b.rally={x:21,y:24};
 }
 for(const [t,x,y]of [['harvester',12,37],['tank',20,23],['tank',21,24],['scout',22,22],['rocket',17,22],['rocket',19,23],['rifle',18,22],['rifle',17,21],['rifle',19,22]])if(!school||t!=='harvester')missionUnit(t,0,x,y);
 // The lesson begins with the plant standing ready in the queue; the clock of the shift waits for its end.
 if(school){const c=B.refinery;state.queue.push({id:uid++,type:'refinery',isUnit:false,progress:1,time:c.time,cost:c.cost,paid:c.cost,ready:true});state.credits=1900}
 state.scans=[{x:27,y:31,radius:school?11:5,life:school?1e9:241},{...gate,radius:4,life:school?1e9:241}];
 if(school)clearMissionArea(Lesson.YARD.x,Lesson.YARD.y,2);
 AshIndustrial.pave(state);state.blocked=new Uint8Array(N*N);rebuildBlocked();settleSpawns();renderTerrain();
 camera.zoom=view.w<750?.72:view.w<1120?1.06:1.22;
 const center=iso(19,26);camera.x=center.x;camera.y=center.y;
 updateVision();renderCards();$('briefing').hidden=true;$('resultModal').hidden=true;updateUI(true);
 canvas.focus({preventScroll:true});beep('ready');setStatus(shiftTitle,shiftGoal);schooling=null;if(school){Lesson.begin(state,'shift',lessonApi);lessonUI()}else watchLine(0)
}
function watchSpawn(t,team,x,y){const p=nearestFree(x,y)||{x,y};return addUnit(t,team,p.x,p.y)}
function gates(m){const a=lanes[[0,2-m.seed,1+m.seed,2,0][m.wave]];return m.wave<3?[a]:[a,lanes[1]]}
function wave(m){
 const n=m.wave,points=gates(m);
 // Dawn's armoured raiders have more hull per slot. Lead with recon on the last three approaches.
 const extra=faction==='legion'?['t','tp','st','stp','stt']:['t','tp','mt','mtp','mtt'];
 const pack=squads[n]+(state.difficulty==='hard'?extra[n]:'');
 const group=state.difficulty==='easy'?pack.slice(n<3?1:2):pack;
 [...group].forEach((key,i)=>{
  let g=points[i%points.length],j=Math.floor(i/points.length);
  const u=watchSpawn(roles[key],1,g.x+j%5-2,g.y+Math.floor(j/5)-1);
  u.order={kind:'attackmove',...bay};u.watchRaider=true;u.hold=false;
 });
 for(const g of points)state.scans.push({...g,radius:5,life:9});
 m.wave++;state.wave=m.wave;alertMsg(WAVE+' 0'+m.wave+' / 05',true);beep('horn')
}
function watchPick(i){
 const m=state.mission?.watch;if(!m?.offer||!supports[i]||state.over)return;
 if(i===2){for(const e of [...state.units,...state.buildings])if(!e.team&&e.hp>0)e.hp=Math.min(e.maxHp,e.hp+.45*e.maxHp)}
 else (i?['rocket','rocket','rocket','rocket','scout']:['tank','tank']).forEach((t,k)=>watchSpawn(t,0,17+k,26));
 m.offer=0;m.picks.push(i);$('watchOffer').close();watchLine(m.wave);saveGame(true);beep('ready');alertMsg(supports[i][1]);
 lastFrame=performance.now();canvas.focus({preventScroll:true})
}
function watchTick(dt){
 const m=state.mission.watch,hq=entity(state.mission.protected[0]);
 if(!hq||hq.hp<=0||hq.team!==0)return finish(false);
 if(state.lesson){m.t0=state.time;return}const t=watchClock();
 if(t>=240)return finish(true);
 if(t>=triggers[m.wave])wave(m);
 if(t>=convoys[m.sent]&&!m.truck){
  const u=watchSpawn('harvester',0,30,32);
  Object.assign(u,{convoy:true,watchTruck:true,hold:false,speed:1.37,maxHp:580,hp:580,order:{kind:'move',...gate}});
  m.sent++;m.truck=u.id;alertMsg(EV+' 0'+m.sent+' / 03');beep('ready')
 }
 if(m.truck){
  const u=entity(m.truck);
  if(!u||u.hp<=0){m.truck=0;alertMsg(L('Зв’язок із машиною втрачено','Truck signal lost','Связь с машиной потеряна'),true)}
  else if(dist(u,gate)<2.2){
   m.safe++;m.truck=0;u.hp=0;state.credits+=600;state.earned+=600;
   alertMsg(EV+'  ✓  +600 ¤');beep('ready');state.effects.push({kind:'income',x:u.x,y:u.y,amount:600,life:2,max:2})
  }else if(!u.order||u.order.x!==gate.x||u.order.y!==gate.y)u.order={kind:'move',...gate};
 }
 if((m.brain-=dt)<=0){
  m.brain=1;for(const u of state.units)if(u.watchRaider&&!u.target&&!u.order)u.order={kind:'attackmove',...bay}
 }
 if(m.wave>m.picks.length&&m.wave<5&&t>=triggers[m.wave]-13&&!m.offer){m.offer=m.wave;watchOffer(m.wave);beep('ready')}
}
function watchMarks(){
 const m=state.mission.watch,u=entity(m.truck),r=[];if(state.lesson)return r;
 if(u)r.push({x:u.x,y:u.y,label:EV,color:'#8af0cd'},{...gate,label:'✓',color:'#8af0cd'});
 if(m.wave<5&&triggers[m.wave]-watchClock()<=14)for(const p of gates(m))r.push({...p,label:WAVE+' 0'+(m.wave+1),color:'#ff9a62'});
 return r
}
function watchMarkers(c){
 for(const m of watchMarks()){
  const p=iso(m.x,m.y);c.save();c.translate(p.x,p.y);c.strokeStyle=m.color;c.lineWidth=1.6;
  c.setLineDash([6,4]);diamond(c,0,0,99,49,null,m.color);c.setLineDash([]);c.fillStyle='#0d1816e8';c.font='bold 12px sans-serif';
  const w=c.measureText(m.label).width+18;c.fillRect(-w/2,-71,w,21);c.fillStyle=m.color;c.textAlign='center';c.fillText(m.label,0,-56);
  poly(c,[[-5,-46],[5,-46],[0,-40]],m.color);c.restore()
 }
}
function watchStatus(){const m=state.mission.watch,h=entity(state.mission.protected[0]);return HQ+' '+Math.ceil(100*(h?.hp||0)/(h?.maxHp||1))+'%   ·   '+EV+' '+m.safe+'/3'}
function watchUI(){
 const m=state.mission?.watch;if(!m)return;
 const n=m.wave,now=watchClock(),sec=Math.ceil((triggers[n]||240)-now);
 $('missionName').textContent=state.lesson?L('До початку зміни','Before the shift','До начала смены'):WAVE+' '+n+'/5    ·    '+fmtTime(Math.max(0,Math.ceil(240-now)));
 $('missionTactical').hidden=false;
 $('missionTacticalText').textContent=state.lesson?L('Годинник зміни чекає. Спробуйте все спокійно.','The clock of the shift is waiting. Try everything calmly.','Часы смены ждут. Попробуйте всё спокойно.'):m.truck?L('Прикрийте машину до виходу','Escort the truck to the exit','Прикройте машину до выхода'):now<12?L(Access.label('f')+' — вибрати армію. '+Access.label('v')+' — замовити техніку.',Access.label('f')+' selects the army. '+Access.label('v')+' opens vehicles.',Access.label('f')+' — выбрать армию. '+Access.label('v')+' — заказать технику.'):(n<5?L('Наступна хвиля','Next wave','Следующая волна'):L('До відбою','All clear in','До отбоя'))+'  ·  '+fmtTime(Math.max(0,sec));
 const code=document.querySelector('.operation b i18n-text');if(code)code.textContent=shiftTitle
}
const recordKey=(a,d)=>'scorchline-watch-best-'+a+'-'+d;
function record(a,d){try{return Number(localStorage.getItem(recordKey(a,d)))||0}catch{return 0}}
function watchResult(won){
 const m=state.mission.watch,h=entity(state.mission.protected[0]),hp=won?Math.ceil(100*h.hp/h.maxHp):0;
 const score=Math.min(240,Math.floor(watchClock()))*10+50*state.kills+800*m.safe+10*hp+(won?2000:0);let saved=false;
 try{if(score>record(faction,state.difficulty)){localStorage.setItem(recordKey(faction,state.difficulty),String(score));saved=true}}catch{}
 state.mission.completed=won;$('nextMissionButton').hidden=true;$('fieldDebrief').hidden=true;
 $('resultTitle').textContent=won?(m.safe===3?L('Уся зміна вийшла','Everyone made it out','Вся смена спасена'):L('Рубіж утримано','Line held','Рубеж удержан')):L('Штаб втрачено','HQ lost','Штаб потерян');
 $('resultText').textContent=EV+' '+m.safe+'/3  ·  '+HQ+' '+hp+'%  ·  '+WAVE+' '+m.wave+'/5';
 $('resultEyebrow').textContent=(saved?L('Новий рекорд','New record','Новый рекорд'):L('Рахунок','Score','Счёт'))+'   '+score.toLocaleString(AshI18n.numberLocale);
 $('playAgainButton').textContent=L('Ще одна зміна','Play again','Ещё одна смена')
}
function watchCheck(s){
 const m=s.mission.watch,valid=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
 if(s.mission.id!==watchCfg.id||s.mapSize!==46||s.mission.index!==-2||m?.v!==1||!valid(m.wave,5)||!valid(m.sent,3)||!valid(m.safe,m.sent)||!valid(m.truck,1e7)||!valid(m.offer,4)||!valid(m.seed,1)||!Array.isArray(m.picks)||m.picks.length>4||m.picks.some(i=>!valid(i,2))||!Number.isFinite(m.brain)||m.t0!=null&&!(m.t0>=0&&m.t0<=s.time+1)||!Array.isArray(s.mission.protected)||!s.mission.protected.length)throw Error('Invalid watch save')
}

// Slot keys retain the original story save.
const scopeKey='scorchline-recent-slot-v1', slotIDs=['story','watch','operation','skirmish'];
function pair(k){let key='scorchline-'+k+'-v1';return k==='story'?['ashfall-save-v1','scorchline-save-backup-v1']:[key,key+'-backup']}
function slot(k){activeSlot=slotIDs.includes(k)?k:'story';[SAVE_KEY,BACKUP_KEY]=pair(activeSlot)}
function recentSlot(){try{return localStorage.getItem(scopeKey)}catch{return 'story'}}
function availableSlots(){try{return [...new Set([recentSlot(),...slotIDs])].filter(k=>slotIDs.includes(k)&&pair(k).some(x=>localStorage.getItem(x)))}catch{return []}}
function gameOverUI(won){
 $('resultExit').hidden=won&&!state.mission?.watch;$('resultRetry').hidden=true;
 if(!won)try{const old=readCheckpoint()?.snapshot;$('resultRetry').hidden=!old||!state.runKey||old.runKey!==state.runKey}catch{}
 if(state.mission?.watch)watchResult(won);skirmishResult(won)
}
function skirmishResult(won){
 const old=$('resultShare');if(old)old.remove();const box=makeNode('div','resultShare',$('resultStats').parentElement);$('resultStats').after(box);
 const r=Skirmish.result(state,won);
 if(r){
  const p=Skirmish.words()[r.c.preset][0],f=Skirmish.fields()[r.c.map][0];$('resultTitle').textContent=(won?L('Перемога','Victory','Победа'):L('Поразка','Defeat','Поражение'))+' · '+p;$('resultText').textContent=f+' · '+Skirmish.levels()[r.c.level][0]+(r.line?'. '+r.line:'');
  if(r.record||r.best!=null)makeNode('b','',box,r.record?L('Новий рекорд: ','New record: ','Новый рекорд: ')+fmtTime(state.time):L('Найкращий час: ','Best time: ','Лучшее время: ')+fmtTime(r.best));
  makeNode('span','',box,L('Код бою ','Battle code ','Код боя ')+r.code);
  $('playAgainButton').textContent=L('Ще раз','Play again','Ещё раз');$('resultExit').hidden=false;
 }
 const b=makeNode('button','resultCopy',box,L('Скопіювати для друга','Copy for a friend','Скопировать для друга'));b.type='button';b.onclick=()=>copyText(Skirmish.invite(state,won,state.mission?campaignInfo()?.name||shiftTitle:L('Сутичка','Skirmish','Схватка')),b);
}
let gameRate=1;
function normalSpeed(){alertTimer=0;$('alertBanner').classList.remove('visible');gameRate=1;$('rateToggle').textContent='1×';$('rateToggle').classList.remove('altered')}
function makeNode(tag,id,parent,txt=''){const node=document.createElement(tag);if(id)node.id=id;node.textContent=txt;parent.append(node);return node}
function watchOffer(n){lens.close();
 const modal=$('watchOffer');modal.replaceChildren();
 makeNode('small','',modal,L('Пауза   /   Хвиля ','Paused   /   Wave ','Пауза   /   Волна ')+' 0'+(n+1)+'   /   05');
 makeNode('h2','offerTitle',modal,L('Оберіть підтримку','Choose your support','Выберите поддержку'));
 const row=makeNode('div','',modal);
 supports.forEach(([type,label,text],i)=>{
  const b=makeNode('button','supportChoice'+i,row);
  const c=makeNode('canvas','',b);c.width=148;c.height=96;drawIcon(c,type,i!==2);
  makeNode('strong','',b,(i+1)+'   /   '+label);makeNode('span','',b,text);
  b.onclick=()=>watchPick(i)
 });
 if(!modal.open)modal.showModal()
}
const showHome=(()=>{
 const el=makeNode,briefing=$('briefing'),setup=briefing.querySelector('.briefing-content'),
 homeName=L('Головне меню','Main menu','Главное меню'),back='‹  '+homeName,go=L('До бою','Deploy','В бой'),
 resume=L('Продовжити','Continue','Продолжить'),control=L('Керування','Controls','Управление'),
 lists={story:L('Кампанія','Campaign','Кампания'),watch:shiftTitle,skirmish:L('Сутичка','Skirmish','Схватка'),operation:L('Сталевий коридор','Steel Corridor','Стальной коридор')},
 armies=[L('Світанок','Dawn','Рассвет'),L('Легіон','Legion','Легион'),L('Спектр','Spectre','Спектр')],
 diffs=[L('Новобранець','Recruit','Новобранец'),L('Командир','Commander','Командир'),L('Ветеран','Veteran','Ветеран')],
 prompt=L('Складність','Difficulty','Сложность'),unit=L('Фракція','Faction','Фракция');
 const panel=el('section','hub',briefing);
 panel.setAttribute('aria-label',homeName);
 const icons=['M4 4L12 7L20 4V13L12 21L4 13Z M8 11L12 15L16 11','M3 5L9 3L15 6L21 4V19L15 21L9 18L3 20ZM9 3V18M15 6V21','M3 3L10 6L19 15L15 19L6 10ZM14 5L21 3L19 10M9 15L3 21M15 19L18 22M13 21L21 13','M12 3L21 12L12 21L3 12ZM12 8L16 12L12 16L8 12Z','M6 4L20 12L6 20Z'];
 function icon(i){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[i]+'"/></svg>'}
 panel.innerHTML='<div class="sparks" aria-hidden="true"></div><div class="hub-tools"><button id="guideBtn">'+control+'</button><select data-language-select><option value="uk">Українська</option><option value="en">English</option><option value="ru">Русский</option></select></div><div id="mainNav"><div class="wordmark" role="img" aria-label="Scorchline"></div><div id="motto">'+L('Втримай фронт. Пробий рубіж.','Hold the front. Break the line.','Удержи фронт. Пробей рубеж.')+'</div><nav id="sorties"></nav></div><div id="sideView" hidden></div><footer><span>SCORCHLINE &nbsp; / &nbsp; 23.0</span><a href="credits.html" target="_blank" rel="noopener">'+L('Автори','Credits','Авторы')+' ↗︎</a></footer>';
 const homeSound=document.createElement('button');homeSound.id='hubSound';homeSound.type='button';
 homeSound.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="sound-waves" d="M15.5 8a6 6 0 0 1 0 8M18.5 5a10 10 0 0 1 0 14"/><path class="sound-cross" d="M16 9l6 6m0-6l-6 6"/></svg>';
 panel.querySelector('.hub-tools').prepend(homeSound);
 homeSound.onclick=toggleSound;
 function wakeMenu(e){
  if(soundOn||!soundPreferences.enabled||!e.isTrusted||!$('briefing').hidden&&e.target.closest?.('#hubSound,#soundStart,[data-language-select]'))return;
  if($('briefing').hidden)return;
  startSound();if(state)updateBattleAudio(1);
 }
 document.addEventListener('pointerdown',wakeMenu,true);
 document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat)wakeMenu(e)},true);
 const sparks=panel.querySelector('.sparks');
 for(let n=0;n<24;n++){const p=el('i','',sparks);p.style.cssText='left:'+((n*47)%100)+'%;animation-delay:-'+((n*31)%85)/10+'s;animation-duration:'+(5+((n*7)%6))+'s'}
 const view=$('sideView');
 function nav(id,title,sub,i,fn){
  const b=el('button',id,$('sorties'));b.innerHTML=icon(i)+'<span><strong>'+title+'</strong><small>'+sub+'</small></span><i>›</i>';b.onclick=fn;return b
 }
 const cv=nav('quickResume',resume,'',4,()=>saves());
 const first=nav('quickWatch',lists.watch,'',0,()=>quick());
 const story=nav('openStory',lists.story,'',1,()=>open('campaign'));
 const clash=nav('openSkirmish',lists.skirmish,'',2,()=>skirmish());
 nav('openOperation',lists.operation,L('Окрема операція','Standalone operation','Отдельная операция'),3,()=>open('operation'));
 nav('openDuel',L('Дуель','Duel','Дуэль'),L('Двоє за одним екраном','Local hot-seat','Двое за одним экраном'),2,()=>window.ScorchDuel.open(unitArt,U,L));
 const leave=el('button','setupBack',setup,back);setup.prepend(leave);leave.onclick=()=>home();
 const options=el('div','preflight',setup);leave.after(options);options.after($('skirmishOptions'));
 function select(parent,id,label,keys,names,initial){
  const field=el('label','',parent,label),v=el('select',id,field);
  keys.forEach((k,i)=>v.add(new Option(names[i],k)));v.value=initial;return v
 }
 const armyKeys=['dawn','legion','spectre'],levels=['easy','normal','hard'];
 const preArmy=select(options,'sideArmy',unit,armyKeys,armies,'dawn'),preDiff=select(options,'sideDiff',prompt,levels,diffs,'normal');
 preArmy.onchange=()=>{chooseFaction(preArmy.value);inspect()};preDiff.onchange=()=>{$('difficulty').value=preDiff.value};
 function inspect(){document.querySelectorAll('.inspect-armies button')[armyKeys.indexOf(faction)]?.click()}
 function sync(){preArmy.options[1].disabled=$('playMode').value!=='skirmish';preArmy.value=faction;preDiff.value=$('difficulty').value;inspect()}
 $('continueButton').style.display='none';
 function open(mode){
  $('playMode').value=mode;if(mode!=='skirmish'&&faction==='legion')chooseFaction('dawn');const p=AshCampaign.read();
  selectedMission=Math.max(0,AshCampaign.missions.findIndex((m,i)=>AshCampaign.unlocked(i)&&!p.completed[m.id]));
  renderCampaignMenu();sync();briefing.classList.remove('home-on');setup.scrollTop=0;leave.focus({preventScroll:true})
 }
 function home(){
  const p=AshCampaign.read(),slots=availableSlots();cv.hidden=!slots.length;
  cv.querySelector('small').textContent=slots.map(k=>lists[k]).join('  ·  ');
  first.querySelector('small').textContent=Lesson.known('shift')?L('Оборона   /   4 хв','Survival   /   4 min','Оборона   /   4 мин'):L('Почніть тут   /   навчання 3 хв + оборона 4 хв','Start here   /   3 min training + 4 min defence','Начните здесь   /   обучение 3 мин + оборона 4 мин');clash.querySelector('small').textContent=Skirmish.label();
  story.querySelector('small').textContent=Object.keys(p.completed).length?L('Місії ','Missions ','Миссии ')+Object.keys(p.completed).length+' / '+AshCampaign.missions.length+'   /   '+Corridor.count().toLowerCase():L('Північний коридор   /   17 місій','The northern corridor   /   17 missions','Северный коридор   /   17 миссий');
  briefing.classList.add('home-on');$('mainNav').hidden=false;view.hidden=true;
  $('sorties').querySelectorAll('button').forEach(b=>b.classList.remove('gold'));
  $('sorties').querySelector('button:not([hidden])').classList.add('gold');panel.scrollTop=0
 }
 function page(title){
  view.replaceChildren();view.className='';view.hidden=false;$('mainNav').hidden=true;
  const b=el('button','hubBack',view,back);b.onclick=home;el('h2','',view,title);panel.scrollTop=0
 }
 function restore(k){prepareMap(()=>{
  const previous=activeSlot;slot(k);if(loadGame()){$('resultModal').hidden=true;$('pauseModal').hidden=true;canvas.focus({preventScroll:true})}
  else{slot(previous);if(briefing.hidden)showBriefing();page(resume);el('p','',view,L('Не вдалося відкрити збереження.','Could not load this save.','Не удалось открыть сохранение.'))}
 })}
 function saves(){
  const slots=availableSlots();if(slots.length===1){restore(slots[0]);return}
  page(resume);for(const k of slots){
   const b=el('button','continue-'+k,view);b.className='choice-line save-row';b.onclick=()=>restore(k);
   const label=el('strong','',b,lists[k]);let snapshot=null;
   for(const name of pair(k))try{const raw=localStorage.getItem(name);if(raw){snapshot=validateSave(JSON.parse(raw));break}}catch{}
   const detail=snapshot?[k==='story'?AshCampaign.missions[snapshot.mission?.index]?.name:'',armies[armyKeys.indexOf(snapshot.faction)],diffs[levels.indexOf(snapshot.difficulty)],fmtTime(snapshot.time)].filter(Boolean).join('  ·  '):L('Збереження пошкоджене','Damaged save','Сохранение повреждено');
   el('small','',b,detail);el('i','',b,'›');b.disabled=!snapshot
  }
 }
 function skirmish(){
  page(lists.skirmish);
  const b=Skirmish.page(view,el,{picture:k=>window.__ashfrontAssetMap['assets/maps/'+k+'.webp'],play:startSkirmish,copy:copyText,
   resume:foot=>{if(availableSlots().includes('skirmish')){const c=el('button','skirmishResume',foot,resume);c.className='choice-line';c.onclick=()=>restore('skirmish')}const d=el('button','skirmishSetup',foot,L('Оглянути війська','Inspect the troops','Осмотреть войска'));d.type='button';d.onclick=()=>open('skirmish')}});
  b.focus({preventScroll:true})
 }
 function quick(){
  page(shiftTitle);el('p','',view,shiftGoal);
  const group=el('div','watchOptions',view),army=select(group,'watchArmy',unit,armyKeys,armies,faction),difficulty=select(group,'watchLevel',prompt,levels,diffs,Lesson.known('shift')?$('difficulty').value:'easy');
  const learn=el('label','watchSchool',view),tick=document.createElement('input');tick.type='checkbox';tick.id='watchLesson';tick.checked=!Lesson.known('shift');learn.append(tick);const words=el('span','',learn);el('b','',words,L('Спершу навчання, 3 хвилини','Training first, 3 minutes','Сначала обучение, 3 минуты'));el('small','',words,L('База → кристали → колона → режим піхоти. Годинник зміни в цей час стоїть.','Base → crystals → column → infantry state. The clock of the shift waits.','База → кристаллы → колонна → режим пехоты. Часы смены в это время стоят.'));
  const score=el('p','watchRecord',view);
  const refresh=()=>{score.textContent=L('Рекорд','Best score','Рекорд')+'   /   '+(record(army.value,difficulty.value)||'—')};
  army.onchange=difficulty.onchange=refresh;refresh();
  const b=el('button','watchBegin',view,go+'   ›');b.className='choice-line gold';b.onclick=()=>{chooseFaction(army.value);$('difficulty').value=difficulty.value;schooling=tick.checked;prepareMap(startWatch)};
  if(availableSlots().includes('watch')){const c=el('button','watchResume',view,resume);c.className='choice-line';c.onclick=()=>restore('watch')}
 }
 $('guideBtn').onclick=()=>{
  page(control);
  const left=L('ЛКМ','LMB','ЛКМ'),right=L('ПКМ','RMB','ПКМ');
  for(const [k,t] of [[left,L('Вибір загону або рамка','Select or drag a box','Выбор отряда или рамка')],[inputSettings.scheme==='modern'?right:left,L('Наказ у точці або по цілі','Order at location or target','Приказ в точке или по цели')],['F1',L('Довідка: як виграють бої','Manual: how battles are won','Справка: как выигрывают бои')],['F2',L('Камера бою та знімок','Battle camera and photo','Камера боя и снимок')]]){
   const row=el('div','',view);row.className='guide-row';el('kbd','',row,k);el('span','',row,t)
  }
  el('h3','',view,L('Клавіші','Keys','Клавиши'));Access.keyPanel(view);el('h3','',view,L('Зручність','Comfort','Удобство'));Access.comfort(view)
 };
 const rate=el('button','rateToggle',$('clock').parentElement,'1×');$('clock').after(rate);
 rate.title=L('Темп бою','Game speed','Скорость игры')+' · '+Access.label('y');window.addEventListener('scorchline-keys',()=>{rate.title=L('Темп бою','Game speed','Скорость игры')+' · '+Access.label('y');if(state?.started)updateSelection(true)});
 rate.onclick=()=>{gameRate=gameRate===1?.5:gameRate===.5?1.5:1;rate.textContent=gameRate+'×';rate.classList.toggle('altered',gameRate!==1);canvas.focus({preventScroll:true})};
 const result=$('playAgainButton').parentElement,quit=el('button','resultExit',result,homeName);quit.onclick=showBriefing;
 const retry=el('button','resultRetry',result,L('Від контрольної точки','Retry from checkpoint','С контрольной точки'));
 $('playAgainButton').before(retry);retry.onclick=()=>restore(activeSlot);
 const modal=el('dialog','watchOffer',document.body);modal.setAttribute('aria-labelledby','offerTitle');modal.oncancel=e=>e.preventDefault();
 document.querySelector('.brand').onclick=e=>{e.preventDefault();if(state.started&&!state.over&&$('briefing').hidden)showBriefing()};
 return home
})();
const lens=BattleLens({canvas,L,picture:()=>Optics.snapshot(canvas,opticsView()),clear(){clearInput();cancelModes();lastFrame=performance.now()},resize,camera:()=>camera,simTime:()=>state.time,
 canOpen:()=>!!state?.started&&!state.over&&!state.paused&&!state.mission?.watch?.offer&&$('briefing').hidden&&$('mapLoading').hidden&&$('helpModal').hidden&&!Stage.active,
 move(x,y){camera.x+=x/camera.zoom;camera.y+=y/camera.zoom;clampCamera()},
 zoom:zoomAt,follow(move,k){
  let x=0,y=0,n=0;
  for(const id of selected){let e=entity(id);if(e?.kind==='unit'&&!e.team&&e.hp>0){x+=e.x;y+=e.y;n++}}
  if(!n)return false;
  if(move){const t=iso(x/n,y/n);camera.x+=(t.x-camera.x)*k;camera.y+=(t.y-18-camera.y)*k;clampCamera()}
  return true
 }});
Stage.connect({camera:()=>camera,iso,resize,calm:()=>!!renderEngine?.reducedMotion,say:(text,when)=>Herald.story(text,when),
 begin(){Herald.report('online');canvas.focus({preventScroll:true});lastFrame=performance.now()},look:focusObjective,sound:(x,y)=>beep('lifter',1,{x,y}),
 reveal(points){stageFog=state.explored.slice();for(const p of points)revealAround(p.x,p.y,8);renderFog()},
 conceal(){if(stageFog&&stageFog.length===state.explored.length)state.explored.set(stageFog);stageFog=null;updateVision()}});
Access.boot();
slot(recentSlot());showHome();

$('soundStart').checked=soundPreferences.enabled;$('soundVolume').value=Math.round(soundPreferences.volume*100);$('screenShake').checked=screenShake;$('opticsOn').checked=Optics.on;$('opticsOn').addEventListener('change',()=>{Optics.set($('opticsOn').checked);pictureLabel()});for(const el of $$('[data-picture]'))el.addEventListener('input',()=>Optics.tune(el.dataset.picture,Number(el.value)));$('lookSelect').addEventListener('change',()=>Optics.tune('look',$('lookSelect').value));$('pictureReset').addEventListener('click',()=>{Optics.defaults();pictureFields()});pictureFields();$('screenShake').addEventListener('change',()=>{screenShake=$('screenShake').checked;try{localStorage.setItem('ashfront-shake-v1',screenShake?'on':'off');}catch{}window.AshFeel?.configure({reducedMotion:renderEngine?.reducedMotion,quality:renderEngine?.resolvedQuality,shake:screenShake});});$('hqSpeech').addEventListener('change',()=>{soundPreferences.hq=$('hqSpeech').checked;rememberSound();});$('crewSpeech').addEventListener('change',()=>{soundPreferences.crew=$('crewSpeech').checked;audioBus.setCrew(soundPreferences.crew);rememberSound();});$('soundStart').addEventListener('change',()=>{soundPreferences.enabled=$('soundStart').checked;if(!soundPreferences.enabled){audioBus.setEnabled(false);soundOn=false;}else startSound();rememberSound();});$('soundVolume').addEventListener('input',()=>{soundPreferences.volume=clamp(Number($('soundVolume').value)/100,0,1);audioBus.setVolume(soundPreferences.volume);rememberSound();});rememberSound();
$('graphicsQuality').value=renderEngine?.quality||'auto';$('graphicsQuality').addEventListener('change',()=>{renderEngine?.configure($('graphicsQuality').value);resize();sharpArt();updateGraphicsLabel();});resize();newGame(false,true);renderCampaignMenu();setTimeout(()=>Geometry.warm(airOf(),()=>!state.started&&$('mapLoading').hidden),900);try{$('continueButton').hidden=!localStorage.getItem(SAVE_KEY)&&!localStorage.getItem(BACKUP_KEY);}catch{};try{if(localStorage.getItem('ashfall-language-resume')==='1'){localStorage.removeItem('ashfall-language-resume');loadGame();}}catch{};requestAnimationFrame(loop);window.ScorchRemnants?.load().catch(()=>{});if(window.AshProps)window.AshProps.load().then(()=>{if(state.started&&$('briefing').hidden&&$('mapLoading').hidden)renderTerrain();}).catch(()=>{});if(window.AshBuildings)window.AshBuildings.load().then(()=>{iconCache.clear();renderCards();updateSelection(true);}).catch(()=>{});if(window.AshMaterials)window.AshMaterials.load().then(()=>{iconCache.clear();if(!state.started||!$('briefing').hidden||!$('mapLoading').hidden)return;renderTerrain();updateVision();renderCards();updateSelection(true);}).catch(()=>{});if(window.AshInfantry)window.AshInfantry.load().then(()=>{hitCache.clear();iconCache.clear();renderCards();updateSelection(true);}).catch(()=>{});if(window.AshModels)window.AshModels.load().then(()=>{iconCache.clear();renderCards();updateSelection(true);}).catch(()=>{});
})();

