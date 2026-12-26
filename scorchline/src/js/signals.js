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

 function world(c,s,{iso,t,zoom,quality,reduced,selected,power,inFrame,entity}){
  const list=scan(s),scale=clamp(1/zoom,.62,1.9);let full=quality==='low'?6:quality==='balanced'?10:16;
  c.save();c.lineJoin='round';
  // Heavy fire: a red frame for hulls that will not last, a thin amber mark for the rest.
  for(const {e,level} of list){
   const p=iso(e.x,e.y);if(!inFrame(p.x,p.y,80))continue;
   const big=e.kind==='building',beat=reduced?.8:.62+.38*Math.sin(t*9+e.id),w=big?46:e.type==='rifle'||e.type==='rocket'||e.type==='engineer'?13:24,h=big?34:w*.86,cy=p.y-(big?20:e.type==='gunship'?48:h*.55);
   if(level===2&&full-->0){
    c.save();c.translate(p.x,cy);c.globalAlpha=beat;c.strokeStyle='#1a0b06cc';c.lineWidth=4.4*scale;brackets(c,w,h,8);c.strokeStyle='#ff6a3c';c.lineWidth=2*scale;brackets(c,w,h,8);c.restore();
    const y=p.y-top(e)-(big?B(e)*16:0)-13*scale;
    c.globalAlpha=1;c.fillStyle='#2a0f07ee';c.fillRect(p.x-5*scale,y-6*scale,10*scale,14*scale);c.fillStyle='#ff7a4a';c.fillRect(p.x-1.3*scale,y-4*scale,2.6*scale,6.5*scale);c.fillRect(p.x-1.3*scale,y+3.6*scale,2.6*scale,2.4*scale);
   }else{c.globalAlpha=.8;c.strokeStyle='#efb458';c.lineWidth=1.5*scale;c.beginPath();c.arc(p.x,cy,w+3,-.6-Math.PI/2,.6-Math.PI/2);c.stroke()}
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
   const key=Math.floor(e.x/11)*64+Math.floor(e.y/11),g=groups.get(key)||{x:0,y:0,n:0,level:0};g.x+=p.x;g.y+=p.y;g.n++;g.level=Math.max(g.level,level);groups.set(key,g);
  }
  if(!groups.size)return;
  const cx=w/2,cy=h/2,list=[...groups.values()].sort((a,b)=>b.level-a.level||b.n-a.n).slice(0,4);
  c.save();c.textAlign='center';c.textBaseline='middle';c.font='700 11px ui-monospace,monospace';
  for(const g of list){
   const dx=g.x/g.n-cx,dy=g.y/g.n-cy,kx=dx>0?(w-pad.r-cx)/dx:(pad.l-cx)/(dx||-1),ky=dy>0?(h-pad.b-cy)/dy:(pad.t-cy)/(dy||-1),k=Math.min(Math.abs(kx),Math.abs(ky),1);
   const x=cx+dx*k,y=cy+dy*k,a=Math.atan2(dy,dx),beat=reduced?.9:.68+.32*Math.sin(t*7);
   c.globalAlpha=beat;c.fillStyle='#190c07e0';c.strokeStyle=g.level===2?'#ff6a3c':'#efb458';c.lineWidth=2;
   c.beginPath();c.arc(x,y,14,0,TAU);c.fill();c.stroke();c.fillStyle=c.strokeStyle;
   c.beginPath();c.moveTo(x+Math.cos(a)*25,y+Math.sin(a)*25);c.lineTo(x+Math.cos(a+.42)*16,y+Math.sin(a+.42)*16);c.lineTo(x+Math.cos(a-.42)*16,y+Math.sin(a-.42)*16);c.fill();
   c.globalAlpha=1;c.fillText(String(g.n),x,y+.5);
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
  return i.name+'. '+L('Напрямок','Heading','Направление')+': '+i.side+' · '+L('ціль','target','цель')+': '+i.goal+left;
 }
 function chronicle(s,time){
  const rows=Front.story(s,7);if(!rows.length)return null;
  const box=document.createElement('section'),h=document.createElement('h3'),list=document.createElement('ol');
  box.className='chronicle';h.textContent=L('Вирішальні моменти','Decisive moments','Решающие моменты');box.append(h,list);
  for(const r of rows){const li=document.createElement('li'),at=document.createElement('time'),txt=document.createElement('span');at.textContent=time(r.t);txt.textContent=r.text;li.dataset.good=String(!!r.good);li.append(at,txt);list.append(li)}
  return box;
 }
 function reset(){hot=[];hotAt=-1;run=null}
 return {scan,world,preview,edge,minimap,effect,squad,grid,intel,chronicle,reset};
})();
