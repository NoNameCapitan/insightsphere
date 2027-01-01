/* SCORCHLINE / Signals. What the commander must notice at a glance: who is under heavy fire,
   where height helps, what the grid can still feed. Draws only, never changes the battle. */
window.Signals=(()=>{
 'use strict';
 const L=Echo.L,TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const FEED=new Set(['turret','coil','barracks','factory','airfield','radar','lab']);
 let hot=[],hotAt=-1,run=null;

 // One pass a few times a second serves the world markers, the edge arrows, the minimap and the panel.
 function scan(s){
  if(run===s&&Math.abs(s.time-hotAt)<.16)return hot;
  run=s;hotAt=s.time;hot=[];
  for(const list of [s.units,s.buildings])for(const e of list){
   if(e.team!==0||e.hp<=0||!e.heat||e.type==='wall')continue;
   const level=Front.danger(s,e);if(level)hot.push({e,level,heat:Front.heat(s,e)+(level===2?1:0)});
  }
  hot.sort((a,b)=>b.heat-a.heat);return hot;
 }
 const top=e=>e.kind==='building'?46:e.type==='gunship'?92:['rifle','rocket','engineer'].includes(e.type)?33:e.type==='mech'?82:['harvester','mcv'].includes(e.type)?64:46;
 function brackets(c,w,h,r){
  c.beginPath();
  for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){c.moveTo(x*w,y*h-y*r);c.lineTo(x*w,y*h);c.lineTo(x*w-x*r,y*h)}
  c.stroke();
 }
 function bolt(c,x,y,k,color){
  c.fillStyle=color;c.beginPath();c.moveTo(x+2*k,y-7*k);c.lineTo(x-4*k,y+1*k);c.lineTo(x-.5*k,y+1*k);c.lineTo(x-2*k,y+7*k);c.lineTo(x+4*k,y-1.5*k);c.lineTo(x+.6*k,y-1.5*k);c.closePath();c.fill();
 }

 function world(c,s,{iso,t,zoom,quality,reduced,selected,power,inFrame,entity,seen}){
  const list=scan(s),scale=clamp(1/zoom,.62,1.9);let full=quality==='low'?8:quality==='balanced'?14:22;
  // The louder the battle, the bolder the marks.
  const loud=1+.22*clamp((list.length-3)/8);
  c.save();c.lineJoin='round';
  // Heavy fire: a red frame for hulls that will not last, a thin amber mark for the rest.
  for(const {e,level} of list){
   const p=iso(e.x,e.y);if(!inFrame(p.x,p.y,80))continue;
   const big=e.kind==='building',beat=reduced?.8:.62+.38*Math.sin(t*9+e.id),w=big?46:e.type==='rifle'||e.type==='rocket'||e.type==='engineer'?13:24,h=big?34:w*.86,cy=p.y-(big?20:e.type==='gunship'?48:h*.55);
   if(level===2&&full-->0){
    // Brackets that breathe, white-hot when the hull is nearly gone, and a flag above the smoke.
    const last=e.hp<e.maxHp*.35,ink=last&&beat>.8?'#fff0dc':Access.tone('alarm',last?1:0),k=loud*(reduced?1:1+.07*beat),r=(big?13:9)*k;
    c.save();c.translate(p.x,cy);c.globalAlpha=.72+.28*beat;c.strokeStyle='#160805e6';c.lineWidth=6.2*scale;brackets(c,w*k,h*k,r);c.strokeStyle=ink;c.lineWidth=2.9*scale;brackets(c,w*k,h*k,r);c.restore();
    const q=scale*loud*1.12,y=p.y-top(e)-(big?B(e)*16:0)-17*q;
    c.globalAlpha=1;c.beginPath();c.moveTo(p.x-7.5*q,y-9*q);c.lineTo(p.x+7.5*q,y-9*q);c.lineTo(p.x+7.5*q,y+5*q);c.lineTo(p.x,y+12*q);c.lineTo(p.x-7.5*q,y+5*q);c.closePath();c.fillStyle='#160805';c.fill();c.lineWidth=1.8*q;c.strokeStyle=ink;c.stroke();
    c.fillStyle=ink;c.fillRect(p.x-1.6*q,y-6*q,3.2*q,8*q);c.fillRect(p.x-1.6*q,y+3.4*q,3.2*q,2.9*q);
   }else{for(let i=0;i<2;i++){c.globalAlpha=i?.95:.7;c.strokeStyle=i?'#ffc861':'#1a1006';c.lineWidth=(i?2.1:4.6)*scale;c.beginPath();c.arc(p.x,cy,w+3,-.75-Math.PI/2,.75-Math.PI/2);c.stroke()}}
  }
  // Army traits you can read: an aimed Spectre gun glints, a set Dawn front stands behind a bright bow.
  let traits=quality==='low'?8:quality==='balanced'?14:22;
  if(zoom>.5)for(const u of s.units){
   if(traits<=0)break;if(u.hp<=0||u.army!=='dawn'&&u.army!=='spectre'||u.team!==0&&!seen(u))continue;
   const own=u.team===0;if(own&&!selected.has(u.id))continue;const p=iso(u.x,u.y);if(!inFrame(p.x,p.y,60))continue;
   if(Arms.steady(s,u)&&(own||u.target)){
    traits--;const a=u.aimAngle??u.angle,q={x:p.x+Math.cos(a)*34,y:p.y+Math.sin(a)*20},k=(reduced?1:.75+.35*Math.sin(t*6+u.id))*scale,y=q.y-15;
    c.globalAlpha=.95;for(let i=0;i<2;i++){c.strokeStyle=i?'#b9fff6':'#0a2a2bcc';c.lineWidth=(i?1.3:3.4)*scale;c.beginPath();c.moveTo(q.x-8*k,y);c.lineTo(q.x+8*k,y);c.moveTo(q.x,y-8*k);c.lineTo(q.x,y+8*k);c.stroke()}
   }else if(Arms.planted(s,u)&&(own||s.time-(u.heatAt??-9)<4)){
    traits--;c.globalAlpha=own?.85:.6;
    for(let i=0;i<2;i++){c.strokeStyle=i?'#e8dfa6':'#1a1a0ccc';c.lineWidth=(i?1.7:4)*scale;c.beginPath();for(let j=-4;j<=4;j++){const a=(u.angle||0)+j*.2,x=p.x+Math.cos(a)*36,y=p.y+Math.sin(a)*21.6;j===-4?c.moveTo(x,y):c.lineTo(x,y)}c.stroke()}
   }
  }
  // Crews that have broken contact: the moment to press on.
  let fright=quality==='low'?6:12;
  for(const u of s.units){
   if(fright<=0)break;if(u.team!==1||u.hp<=0||u.tactic!=='panic'||!(u.busyUntil>s.time)||!seen(u))continue;
   const p=iso(u.x,u.y);if(!inFrame(p.x,p.y,60))continue;fright--;const y=p.y-top(u)-9*scale-(reduced?0:Math.abs(Math.sin(t*7+u.id))*3);
   c.globalAlpha=.95;c.fillStyle='#10190fe0';c.beginPath();c.arc(p.x,y,7*scale,0,TAU);c.fill();c.strokeStyle='#cfe58f';c.lineWidth=1.6*scale;c.lineCap='round';
   for(const k of [-1,1]){c.beginPath();c.moveTo(p.x+k*4.2*scale,y-3*scale);c.lineTo(p.x+k*1.4*scale,y);c.lineTo(p.x+k*4.2*scale,y+3*scale);c.stroke()}
  }
  // Selected troops show what the ground gives them against their current target.
  let labels=quality==='low'?6:14;
  c.textAlign='center';c.font='700 '+(10*scale).toFixed(1)+'px ui-monospace,monospace';
  if(zoom>.55)for(const u of s.units){
   if(labels<=0)break;if(u.team!==0||u.hp<=0||!selected.has(u.id)||!u.range||u.type==='gunship')continue;
   const p=iso(u.x,u.y);if(!inFrame(p.x,p.y,60))continue;
   const target=u.target||u.order?.target?entity(u.order?.target||u.target):null;let text='',color='';
   if(target&&target.hp>0){
    const up=Motion.advantage(u,target),down=Motion.advantage(target,u);
    if(up>.12){text='▲'+Math.round(up*14)+'%';color='#bfe78c'}else if(down>.3){text='▼';color='#9cc4d8'}
   }else if(Ridge.height(u.x,u.y)>=Front.HIGH){text='▲';color='#d9dfa2'}
   if(!text)continue;labels--;
   const y=p.y-top(u)-6*scale;c.globalAlpha=.95;c.lineWidth=3*scale;c.strokeStyle='#0c1610';c.strokeText(text,p.x,y);c.fillStyle=color;c.fillText(text,p.x,y);
  }
  // A starved base says so on the buildings that wait for current.
  if(!power.ok){
   const on=reduced||Math.sin(t*(power.dark?11:4))>-.35;
   if(on)for(const b of s.buildings){
    if(b.team!==0||b.hp<=0||!FEED.has(b.type))continue;const p=iso(b.x,b.y);if(!inFrame(p.x,p.y,80))continue;
    const y=p.y-top(b)-B(b)*16-9*scale;c.globalAlpha=.95;c.fillStyle='#1b120bdd';c.beginPath();c.arc(p.x,y,10*scale,0,TAU);c.fill();bolt(c,p.x,y,scale,power.dark?'#ff6a3c':'#f3bd59');
   }
  }
  c.restore();
 }
 const B=b=>b.type==='turret'||b.type==='coil'?.4:b.type==='hq'||b.type==='factory'||b.type==='refinery'||b.type==='airfield'?3:2;

 // The share of the hull a fire will still eat glows on the health bar, with a flame beside it.
 function fire(c,w,y,hp,loss,t,reduced){
  const k=reduced?.9:.7+.3*Math.sin(t*13),x=-w/2+w*Math.max(0,hp-loss),r=Math.max(1.5,w*Math.min(loss,hp));
  c.fillStyle='rgba(255,'+Math.round(120+70*k)+',52,1)';c.fillRect(x,y,r,3);
  const fx=-w/2-8,fy=y+4.5,h=11*(.86+.2*k);
  for(let i=0;i<2;i++){const q=i?.56:1;c.fillStyle=i?'#ffe08a':'#ff6a24';c.beginPath();c.moveTo(fx,fy);c.bezierCurveTo(fx-5.4*q,fy-1,fx-4.4*q,fy-h*.5*q,fx-.6,fy-h*q);c.bezierCurveTo(fx+.6,fy-h*.62*q,fx+5.4*q,fy-h*.45*q,fx,fy);c.fill()}
 }

 // Before the order: what the slope does to this shot.
 function preview(c,{iso,units,target,zoom}){
  if(!target||target.team===0||target.hp<=0||!units.length)return;
  let sum=0,n=0;for(const u of units){if(!u.range||u.type==='gunship')continue;sum+=Motion.advantage(u,target)-Motion.advantage(target,u);n++}
  if(!n)return;const k=sum/n;if(Math.abs(k)<.1)return;
  const p=iso(target.x,target.y),scale=clamp(1/zoom,.62,1.9),good=k>0;
  const text=good?'▲ '+L('Дальність','Range','Дальность')+' +'+Math.round(k*14)+'%':'▼ '+L('Стріляємо вгору','Firing uphill','Стреляем вверх');
  c.save();c.font='700 '+(10.5*scale).toFixed(1)+'px ui-monospace,monospace';c.textAlign='center';
  const w=c.measureText(text).width+14*scale,y=p.y+(target.kind==='building'?44:26);
  c.fillStyle='#0d1711e8';c.fillRect(p.x-w/2,y-10*scale,w,15*scale);c.strokeStyle=good?'#90b566':'#c9784b';c.lineWidth=scale;c.strokeRect(p.x-w/2,y-10*scale,w,15*scale);
  c.fillStyle=good?'#cdeb9c':'#f3aa78';c.fillText(text,p.x,y+1.5*scale);c.restore();
 }

 // Troops dying outside the view: arrows on the frame of the map, nearest group first.
 function edge(c,s,{toScreen,w,h,t,reduced,pad}){
  const groups=new Map();
  for(const {e,level} of scan(s)){
   const p=toScreen(e.x,e.y);if(p.x>pad.l&&p.x<w-pad.r&&p.y>pad.t&&p.y<h-pad.b)continue;
   const key=Math.floor(e.x/11)*64+Math.floor(e.y/11),g=groups.get(key)||{x:0,y:0,n:0,level:0,what:0};g.x+=p.x;g.y+=p.y;g.n++;g.what=Math.max(g.what,e.kind==='building'?2:e.type==='harvester'?1:0);g.level=Math.max(g.level,level);groups.set(key,g);
  }
  if(!groups.size)return;
  const cx=w/2,cy=h/2,list=[...groups.values()].sort((a,b)=>b.level-a.level||b.n-a.n).slice(0,5),placed=[];
  c.save();c.textAlign='center';c.textBaseline='middle';
  for(const g of list){
   const dx=g.x/g.n-cx,dy=g.y/g.n-cy,kx=dx>0?(w-pad.r-cx)/dx:(pad.l-cx)/(dx||-1),ky=dy>0?(h-pad.b-cy)/dy:(pad.t-cy)/(dy||-1),k=Math.min(Math.abs(kx),Math.abs(ky),1);
   const x=cx+dx*k,y=cy+dy*k,a=Math.atan2(dy,dx),hard=g.level===2,beat=reduced?.9:.74+.26*Math.sin(t*(hard?9:5));
   if(placed.some(q=>Math.hypot(q[0]-x,q[1]-y)<46))continue;placed.push([x,y]);const r=(hard?18:15)+Math.min(4,g.n*.5),ink=hard?'#ff6a3c':'#ffc861';
   // The frame of the map glows on the side where people are dying.
   if(hard){const G=c.createRadialGradient(x+Math.cos(a)*30,y+Math.sin(a)*30,6,x+Math.cos(a)*30,y+Math.sin(a)*30,120);G.addColorStop(0,'rgba(255,84,40,'+(.42*beat).toFixed(3)+')');G.addColorStop(1,'rgba(255,84,40,0)');c.globalAlpha=1;c.fillStyle=G;c.fillRect(x-120,y-120,240,240)}
   c.globalAlpha=1;c.fillStyle='#160805f2';c.strokeStyle='#160805';c.lineWidth=6;c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();c.fill();c.globalAlpha=beat;c.strokeStyle=ink;c.lineWidth=2.6;c.stroke();c.fillStyle=ink;
   for(let j=0;j<(hard?2:1);j++){const o=r+13+j*8+(reduced?0:beat*3);c.globalAlpha=(j?.6:1)*beat;c.beginPath();c.moveTo(x+Math.cos(a)*o,y+Math.sin(a)*o);c.lineTo(x+Math.cos(a+.46)*(o-10),y+Math.sin(a+.46)*(o-10));c.lineTo(x+Math.cos(a-.46)*(o-10),y+Math.sin(a-.46)*(o-10));c.fill()}
   c.globalAlpha=1;c.font='800 13px ui-monospace,monospace';c.fillText(String(g.n),x,y+.5);
   if(g.what){const text=g.what>1?L('БАЗА','BASE','БАЗА'):L('ЗБИРАЧ','HAULER','СБОРЩИК');c.font='700 10px ui-monospace,monospace';const W=c.measureText(text).width/2+4,X=clamp(x,pad.l+W,w-pad.r-W),Y=y>h/2?y-r-11:y+r+11;c.fillStyle='#160805e6';c.fillRect(X-W,Y-7,W*2,14);c.fillStyle=ink;c.fillText(text,X,Y+.5)}
  }
  c.restore();
 }
 function minimap(c,s,iso,scale,t,reduced,plan){
  // The next blow as the radar understands it: a broken line from the enemy base to its goal.
  if(plan){const a=iso(plan.from.x,plan.from.y),b=iso(plan.to.x,plan.to.y);c.save();c.globalAlpha=.75;c.strokeStyle='#ff8c5a';c.lineWidth=1.3/scale;c.setLineDash([5/scale,4/scale]);c.lineDashOffset=reduced?0:-t*9/scale;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.setLineDash([]);c.beginPath();c.arc(b.x,b.y,5/scale,0,TAU);c.stroke();c.restore()}
  let n=0;
  for(const {e,level} of scan(s)){
   if(n++>=14)break;const p=iso(e.x,e.y),r=(level===2?5.5:4)/scale*(reduced?1:.8+.35*Math.sin(t*8+e.id));
   c.strokeStyle=level===2?'#ff6338':'#f0b256';c.lineWidth=(level===2?1.8:1.1)/scale;c.beginPath();c.arc(p.x,p.y,Math.max(1,r),0,TAU);c.stroke();
  }
 }

 // Effects raised by Front. Returns true when the event is fully drawn here.
 function effect(c,e,{iso,t,reduced}){
  if(e.kind==='gridfall'){
   const p=iso(e.x,e.y),k=1-e.life/e.max;if(k>.42)return true;
   const q=k/.42;c.save();c.globalCompositeOperation='lighter';
   if(!reduced)for(let i=0;i<5;i++){
    const a=i*1.257+Math.floor(t*12)*.7,l=(34+120*q)*(.7+.3*Math.sin(i*7.1+t*20));c.globalAlpha=(1-q)*.75;c.strokeStyle=i%2?'#bfe9ff':'#7fc4e8';c.lineWidth=1.5;c.beginPath();c.moveTo(p.x,p.y-20);
    for(let j=1;j<5;j++)c.lineTo(p.x+Math.cos(a)*l*j/4+Math.sin(j*9+i+t*31)*7,p.y-20+Math.sin(a)*l*.5*j/4+Math.cos(j*7+i+t*27)*5);c.stroke();
   }
   c.globalAlpha=(1-q)*.5;c.strokeStyle='#a9def7';c.lineWidth=3*(1-q)+.5;c.beginPath();c.ellipse(p.x,p.y,40+230*q,20+115*q,0,0,TAU);c.stroke();c.restore();return true;
  }
  if(e.kind==='ignite'){
   const p=iso(e.x,e.y),k=1-e.life/e.max;c.save();c.globalCompositeOperation='lighter';c.globalAlpha=(1-k)*.8;c.strokeStyle='#ff8f3a';c.lineWidth=3*(1-k)+.5;c.beginPath();c.ellipse(p.x,p.y-6,10+26*k,5+13*k,0,0,TAU);c.stroke();
   if(!reduced)for(let i=0;i<6;i++){const a=i*1.05+(e.seed||0),h=k*(26+i%3*9);c.fillStyle=i&1?'#ffcf73':'#ff7a2a';c.globalAlpha=(1-k)*.9;c.beginPath();c.arc(p.x+Math.cos(a)*(8+6*k),p.y-10-h+Math.sin(a)*4,2.4*(1-k)+.4,0,TAU);c.fill()}
   c.restore();return true;
  }
  if(e.kind==='crest'){
   const p=iso(e.x,e.y),k=1-e.life/e.max;c.save();c.globalAlpha=(1-k)*.85;c.strokeStyle='#dfe6a4';c.lineWidth=1.6;
   for(let i=0;i<3;i++){const y=p.y-28-i*9-(reduced?0:k*20);c.beginPath();c.moveTo(p.x-13,y+7);c.lineTo(p.x,y);c.lineTo(p.x+13,y+7);c.stroke()}
   c.beginPath();c.ellipse(p.x,p.y,20+46*k,10+23*k,0,0,TAU);c.stroke();c.restore();return true;
  }
  if(e.kind==='armorhit'&&e.rear){
   // A hit through thin armour throws a wider, hotter fan than a frontal one.
   const p=iso(e.x,e.y),k=1-e.life/e.max;c.save();c.globalCompositeOperation='lighter';c.globalAlpha=(1-k)*.9;c.strokeStyle='#ff8a3c';c.lineWidth=2.2*(1-k)+.4;
   const a=e.angle||0;c.beginPath();for(let i=-3;i<=3;i++){const b=a+i*.24,l=10+24*k+(i%2?5:0);c.moveTo(p.x+Math.cos(b)*6,p.y-13+Math.sin(b)*3.4);c.lineTo(p.x+Math.cos(b)*l,p.y-13+Math.sin(b)*l*.56-k*8)}
   c.stroke();c.restore();
  }
  return false;
 }

 // ---- Text for the panels ------------------------------------------------
 function squad(s,ids){
  let n=0,worst=0;for(const {e,level} of scan(s))if(ids.has(e.id)){n++;worst=Math.max(worst,level)}
  return n?{n,worst,text:L('Під вогнем','Under fire','Под огнём')+': '+n}:null;
 }
 function grid(p){
  if(p.dark)return {state:'dark',label:L('МЕРЕЖА ЛЕГЛА','GRID DOWN','СЕТЬ УПАЛА')+' · '+Math.ceil(p.left)+' '+L('с','s','с'),short:Math.ceil(p.left)+' '+L('с','s','с')};
  if(!p.ok)return {state:'low',label:L('МАЛО ЕНЕРГІЇ','LOW POWER','МАЛО ЭНЕРГИИ')+' · '+Math.round(p.ratio*100)+'%',short:Math.round(p.ratio*100)+'%'};
  const spare=p.supply-p.demand;return {state:p.supply&&spare<p.supply*.12?'tight':'ok',label:'',short:''};
 }
 function intel(i){
  if(!i)return '';
  const left=i.left>0?' · ~'+Math.max(5,Math.round(i.left/5)*5)+' '+L('с','s','с'):'';
  // Forces are an estimate, so they are given as a range; a shaken command is worth knowing about at once.
  const f=i.force,low=f&&Math.max(1,Math.floor(f.n*.8)),force=f?' · '+L('сили','forces','силы')+': ~'+low+'–'+Math.max(low+1,Math.ceil(f.n*1.15))+(f.arms.length?', '+f.arms.join(', '):''):'';
  if(i.stall>1)return L('Штаб ворога у сум’ятті','Enemy command shaken','Штаб врага в смятении')+': '+L('випуск стоїть','production halted','выпуск стоит')+' ~'+Math.ceil(i.stall)+' '+L('с','s','с')+'. '+L('Далі','Next','Далее')+': '+i.goal+' · '+i.side;
  return i.name+'. '+L('Напрямок','Heading','Направление')+': '+i.side+' · '+L('ціль','target','цель')+': '+i.goal+left+force+(i.cause?' · '+i.cause:'');
 }
 function chronicle(s,time){
  const rows=Front.story(s,7);if(!rows.length)return null;
  const box=document.createElement('section'),h=document.createElement('h3'),list=document.createElement('ol');
  box.className='chronicle';h.textContent=L('Вирішальні моменти','Decisive moments','Решающие моменты');box.append(h,list);
  for(const r of rows){const li=document.createElement('li'),at=document.createElement('time'),txt=document.createElement('span');at.textContent=time(r.t);txt.textContent=r.text;li.dataset.good=String(!!r.good);li.append(at,txt);list.append(li)}
  return box;
 }
 function reset(){hot=[];hotAt=-1;run=null}
 return {scan,world,fire,preview,edge,minimap,effect,squad,grid,intel,chronicle,reset};
})();
