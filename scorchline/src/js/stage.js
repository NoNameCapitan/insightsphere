// Direction of a battle: the opening flight over the objectives, air deliveries, objective banners and the graded debrief.
// Nothing here changes a rule of a mission. During the flight the simulation stands still, and any key or click ends it.
window.Stage=(()=>{'use strict';
const L=(uk,en,ru)=>({uk,en,ru})[window.AshI18n?.language]||en;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
let host=null,flight=null,frame=null,banner=null,bannerTimer=0,known={state:null,key:null};
const make=(tag,cls,parent,text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;parent?.append(e);return e};
function connect(h){
 host=h;frame=make('div','stage',document.body);frame.hidden=true;
 frame.title=L('Клацніть, щоб почати','Click to begin','Щёлкните, чтобы начать');
 frame.innerHTML='<div class="stage-top"><small></small><strong></strong></div><i class="stage-mark"></i><div class="stage-bottom"><p></p><span></span></div>';
 frame.querySelector('.stage-bottom span').textContent=L('Будь-яка клавіша — до бою','Any key to begin','Любая клавиша — в бой');
 banner=make('button','objective-banner',document.querySelector('.battlefield')||document.body);banner.type='button';banner.hidden=true;
 banner.onclick=()=>{hush();host.look()};
 const stop=e=>{if(!flight)return;e.stopImmediatePropagation();if(e.type==='contextmenu'||e.type==='keydown'&&!['F5','F11','F12'].includes(e.key))e.preventDefault();if(e.type!=='contextmenu'&&!(e.type==='keydown'&&(e.repeat||e.key==='F5'||e.key==='F11'||e.key==='F12'))&&flight.age>.25)land()};
 for(const type of ['pointerdown','keydown','contextmenu'])window.addEventListener(type,stop,true);
 for(const type of ['pointerup','wheel','click'])window.addEventListener(type,e=>{if(flight)e.stopImmediatePropagation()},true);
}
// ---- Opening flight -------------------------------------------------------
function open({code,name,goal,brief,stops}){
 if(flight||!host)return false;
 const cam=host.camera(),home={x:cam.x,y:cam.y,zoom:cam.zoom};stops=stops.slice(0,3);
 if(!stops.length||host.calm()){host.begin();announce(goal,true);host.say(brief||goal);return false}
 const points=stops.map(p=>({...host.iso(p.x,p.y),zoom:home.zoom*.94,label:p.label||'',ground:p}));
 flight={points,home,age:0,leg:0,t:0,code,name,goal,brief};
 host.reveal(stops);document.body.classList.add('in-lens','in-stage');host.resize();
 frame.hidden=false;frame.querySelector('small').textContent=code;frame.querySelector('strong').textContent=name;frame.querySelector('p').textContent=brief||goal;
 Object.assign(cam,{x:points[0].x,y:points[0].y,zoom:points[0].zoom});host.say(brief||goal);return true;
}
// Headquarters tells the story during the flight and names the task when the player takes over.
function land(arrived=false){
 if(!flight)return;const {home,goal,brief}=flight;flight=null;
 Object.assign(host.camera(),home);frame.hidden=true;document.body.classList.remove('in-lens','in-stage');
 host.conceal();host.resize();host.begin();announce(goal,true);if(brief)host.say(goal,arrived?'after':'now');
}
function step(dt){
 if(bannerTimer>0&&(bannerTimer-=dt)<=0)hush();
 if(!flight)return;
 const f=flight,cam=host.camera(),stay=2.3,move=1.7;f.age+=dt;f.t+=dt;
 const from=f.points[f.leg],to=f.points[f.leg+1]||f.home,k=clamp((f.t-stay)/move,0,1),e=ease(k);
 // The camera never quite rests over a target: a slow drift keeps the picture alive.
 const drift=Math.min(f.t,stay)*7;
 cam.x=from.x+drift+(to.x-from.x-drift)*e;cam.y=from.y-drift*.4+(to.y-from.y+drift*.4)*e;cam.zoom=from.zoom+(to.zoom-from.zoom)*e;
 const mark=frame.querySelector('.stage-mark');mark.textContent=from.label;mark.style.opacity=from.label?String(clamp(f.t*3,0,1)*clamp(1-k*5,0,1)):'0';
 frame.style.setProperty('--left',String(1-clamp((f.leg+f.t/(stay+move))/f.points.length,0,1)));
 if(k>=1){f.leg++;f.t=0;if(f.leg>=f.points.length)land(true)}
}
// ---- Objective banner -----------------------------------------------------
function announce(text,first=false){
 if(!banner||!text)return;
 banner.replaceChildren();make('small','',banner,first?L('Завдання','Objective','Задача'):L('Нове завдання','New objective','Новая задача'));make('b','',banner,text);
 banner.hidden=false;banner.classList.remove('show');void banner.offsetWidth;banner.classList.add('show');bannerTimer=first?7:9;
}
function hush(){bannerTimer=0;if(banner){banner.classList.remove('show');banner.hidden=true}}
// A mission reports its stage as a number; every change is an achievement worth a banner.
function follow(state,text){
 const m=state?.mission;if(!m||m.watch){known={state,key:null};return}
 const key=m.id+':'+(m.echo?.phase??m.steel?.phase??m.frontline?.phase??0);
 if(known.state!==state){known={state,key};return}
 if(known.key!==key&&!state.over){known.key=key;announce(text());window.Herald?.report('goal')}
}
// ---- Air delivery ---------------------------------------------------------
// Duct centres of the transports in model space; the game spins their blades.
const FANS=[[[-3.25,3.42,2.1],[-3.25,-3.42,2.1],[2.9,3.42,2.1],[2.9,-3.42,2.1]],[[-3.5,3.35,1.95],[-3.5,-3.35,1.95],[2.5,3.35,1.95],[2.5,-3.35,1.95]]];
const TRIP=4.4,DOWN=1.55,UP=2.5;
function deliver(state,units){
 units=units.filter(Boolean);if(!units.length)return;
 const x=units.reduce((a,u)=>a+u.x,0)/units.length,y=units.reduce((a,u)=>a+u.y,0)/units.length;
 for(const u of units)u.landing=state.time+DOWN+.35;
 state.effects.push({kind:'airlift',x,y,life:TRIP,max:TRIP,army:Math.max(0,['dawn','legion','spectre'].indexOf(units[0].army))});
 window.Herald?.report('help');host?.sound(x,y);
}
const away=(state,u)=>u.landing>state.time;
function drawLift(c,e,quality){
 const t=e.max-e.life,down=clamp(t/DOWN,0,1),up=clamp((t-UP)/(e.max-UP),0,1);
 const off=-12*Math.pow(1-down,2)+13*up*up,height=14+150*Math.pow(1-down,1.6)+190*up*up,x=off*30,y=off*15;
 c.save();c.translate(x,y);c.globalAlpha=.34*(1-height/420);c.fillStyle='#0b0f10';c.beginPath();c.ellipse(0,0,74,31,.44,0,7);c.fill();c.restore();
 const wash=clamp(1-height/90,0,1);
 if(wash>0&&quality!=='low')for(let i=0,n=quality==='high'?22:12;i<n;i++){
  const a=i*2.399,p=(t*1.5+i*.37)%1,r=30+p*96;c.globalAlpha=wash*(1-p)*.17;c.fillStyle='#b9ab8d';c.beginPath();c.ellipse(Math.cos(a)*r,Math.sin(a)*r*.5,9+p*17,5+p*9,0,0,7);c.fill();
 }
 c.save();c.globalAlpha=1;c.translate(x,y-height+Math.sin(t*3.1)*2);
 if(!window.AshProps?.scenery(c,'lifter'+('DLS'[e.army]||'D'),1)){c.scale(1.7,1.7);window.AshModels?.piece?.(c,'gunship',['dawn','legion','spectre'][e.army]||'dawn','body',0)}
 else if(e.army!==2)for(const [mx,my,mz] of FANS[e.army]||FANS[0])window.AshModels?.blades(c,(mx+my)*9.9,(mx-my)*5.94-mz*11.2,17.5,10.5,t*38+mx,4,'#1d2122',2)
 c.restore();c.globalAlpha=1;
}
// ---- Debrief --------------------------------------------------------------
const PAR={beachhead:780,blackout:540,iron_line:430,zero_protocol:900,hill73:215,low_water:280,return_run:260},STORE='scorchline-grades-v1';
const grades=()=>{const out={};try{for(const [k,v]of Object.entries(JSON.parse(localStorage.getItem(STORE)||'{}')||{}))if(/^[SABCD]$/.test(v?.grade)&&Number.isFinite(v.score))out[k]={grade:v.grade,score:Math.round(v.score)}}catch{}return out};
function assess(state,id,index){
 const par=PAR[id]||[0,0,0,0,420,560,780,250,190,330,300][index]||900;
 const pace=clamp(par/Math.max(1,state.time),0,1),toll=clamp(1-1.15*state.lost/Math.max(1,state.lost+state.kills+2),0,1),nerve={easy:.4,normal:.75,hard:1}[state.difficulty]||.75;
 const score=Math.round(100*(.4*pace+.4*toll+.2*nerve)),grade=score>=86?'S':score>=73?'A':score>=58?'B':score>=42?'C':'D';
 return {score,grade,pace,toll,nerve,par};
}
function remember(id,r){const g=grades(),best=!g[id]||r.score>g[id].score;if(best){g[id]={score:r.score,grade:r.grade};try{localStorage.setItem(STORE,JSON.stringify(g))}catch{}}return best}
function card(state,id,index,format){
 const r=assess(state,id,index),best=remember(id,r),box=make('section','grade');box.dataset.grade=r.grade;
 const stamp=make('div','grade-stamp',box);make('b','',stamp,r.grade);make('small','',stamp,r.score+' / 100');
 const list=make('div','grade-rows',box);
 for(const [name,k,note]of [[L('Темп','Pace','Темп'),r.pace,format(state.time)+' / '+format(r.par)],[L('Втрати','Losses','Потери'),r.toll,state.lost+' : '+state.kills],[L('Складність','Difficulty','Сложность'),r.nerve,L(...({easy:['легка','easy','лёгкая'],normal:['звичайна','normal','обычная'],hard:['важка','hard','тяжёлая']})[state.difficulty]||['','',''])]]){
  const row=make('p','',list);make('span','',row,name);const bar=make('i','',row);bar.style.setProperty('--k',k.toFixed(3));make('em','',row,note)}
 if(best)make('small','grade-best',box,L('Найкращий результат у цій місії','Your best result in this mission','Лучший результат в этой миссии'));
 return box;
}
return {connect,open,land,step,follow,announce,hush,deliver,away,drawLift,assess,card,grades,get active(){return !!flight}};
})();
