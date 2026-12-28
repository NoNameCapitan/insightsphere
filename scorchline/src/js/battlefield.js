
/* Bounded contaminated ground, industrial wreckage and ash. Cosmetic; never edits navigation. */
(()=>{'use strict';const TAU=Math.PI*2,iso=(x,y)=>({x:(x-y)*30,y:(x+y)*15});let source=null,patches=[];
const hash=(x,y)=>{let v=Math.imul(x+117,374761393)^Math.imul(y+43,668265263);v=Math.imul(v^(v>>>13),1274126177);return((v^(v>>>16))>>>0)/4294967296;};
function oval(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();}
function line(c,x,y,x2,y2,color,w=1){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();}
function poly(c,p,color,edge){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=.8;c.stroke();}}
function prepare(s,n){source=s;const groups=new Map();for(const p of s.crystals){if(s.resource[p.y*n+p.x]<=0)continue;const key=Math.floor(p.x/6)+','+Math.floor(p.y/6);if(!groups.has(key))groups.set(key,{x:0,y:0,count:0});const g=groups.get(key);g.x+=p.x;g.y+=p.y;g.count++;}patches=[...groups.values()].filter(g=>g.count>3).sort((a,b)=>b.count-a.count).slice(0,32).map(g=>({x:g.x/g.count,y:g.y/g.count,count:g.count,r:Math.min(3.8,1.2+Math.sqrt(g.count)*.38)}));return patches;}
function terrain(c,s,n){prepare(s,n);c.save();for(const p of patches){const q=iso(p.x,p.y);c.save();c.translate(q.x,q.y);const r=p.r*30,g=c.createRadialGradient(0,0,2,0,0,r);g.addColorStop(0,'#55763648');g.addColorStop(.52,'#334c2e38');g.addColorStop(1,'#243d2700');c.scale(1,.5);c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);for(let j=0;j<7;j++){const a=hash(j,Math.floor(p.x*17))*TAU,d=hash(j,Math.floor(p.y*19))*r*.8,x=Math.cos(a)*d,y=Math.sin(a)*d;line(c,x,y,x+6,y-4,'#24352988',1);line(c,x+6,y-4,x+13,y-2,'#80915b55',.7);}c.restore();}c.restore();}
const RUINS=[['wall',.62],['debris',.95],['barriers',.82],['crates',.82],['pipes',.62],['containers',.56],['billboard',.72],['fuel',.6],['tankwreck',.72],['guard',.86],['debris',.8],['pylon',.86]];
function ruin(c,x,y,k){if(hash(x,y)<.8)return false;const [name,scale]=RUINS[Math.floor(k*RUINS.length)%RUINS.length];c.save();if(hash(y,x)>.5&&name!=='billboard')c.scale(-1,1);const done=!!window.AshProps?.scenery(c,name,scale);c.restore();return done;}
function atmosphere(c,s,n,time,options={}){
 if(source!==s)prepare(s,n);if(options.reducedMotion)return 0;const budget=options.quality==='low'?4:options.quality==='balanced'?8:12;let count=0;c.save();
 for(const p of patches){const x=Math.round(p.x),y=Math.round(p.y);if(!s.visible[y*n+x])continue;const q=iso(p.x,p.y);q.y-=Ridge.height(p.x,p.y);const screen=options.screen?.(p.x,p.y);if(screen&&(screen.x< -140||screen.y< -140||screen.x>options.width+140||screen.y>options.height+140))continue;
  c.globalAlpha=.045;oval(c,q.x+Math.sin(time*.13+p.x)*7,q.y-7,35+p.r*9,9+p.r*3,'#b2bd82');
  for(let j=0;j<2;j++){if(count>=budget)break;const phase=(time*.16+hash(j,Math.floor(p.x*7))+.5*j)%1,dx=(hash(j,Math.floor(p.y*11))-.5)*p.r*42+phase*13,dy=(hash(j,31)-.5)*p.r*13-phase*12;c.globalAlpha=Math.sin(phase*Math.PI)*.32;c.fillStyle=j?'#d0c3a0':'#9fba76';c.fillRect(q.x+dx,q.y+dy-3,1.4,1.1);count++;}
  if(count>=budget)break;
 }c.restore();return count;
}
function wreck(c,d,age,options={}){if(age<0||age>15||options.reducedMotion)return false;const low=options.quality==='low',fade=Math.min(1,(15-age)/5);c.save();for(let j=0;j<(low?1:3);j++){const a=(age*.24+j*.34)%1;c.globalAlpha=(1-a)*.20*fade;oval(c,-5+Math.sin(d.x+j)*a*10,-7-a*29,3+a*8,4+a*8,'#363e35');}if(age<5){c.globalAlpha=(1-age/5)*.6;const a=(age*3+d.x)%1;oval(c,1,-5-a*4,1.2,2+a*2,'#ce9b55');if(!low)line(c,1,-6,3,-9-a*5,'#e6c482',.8);}c.restore();return true;}
// Mission landmarks are ruined set dressing. They never modify paths, resources or objectives.
const LANDMARKS={beachhead:{kind:'rail',x:16,y:32},blackout:{kind:'grid',x:25,y:25},iron_line:{kind:'evac',x:18,y:36},zero_protocol:{kind:'furnace',x:29,y:20},steel_corridor:{kind:'corridor',x:23,y:25}};
const SITES={rail:'wagon',evac:'wagon',grid:'grid',furnace:'furnace',corridor:'gantry'};
function landmarks(c,s){const site=LANDMARKS[s.mission?.id];if(!site)return false;const q=iso(site.x,site.y);c.save();c.translate(q.x,q.y);window.AshProps?.scenery(c,SITES[site.kind],1.05);
 const text=window.AshI18n.t('update.landmark.'+site.kind);c.font='8px monospace';c.textAlign='center';const w=c.measureText(text).width+14;c.fillStyle='#121c16e6';c.fillRect(-w/2,44,w,15);c.fillStyle='#c6b16e';c.fillText(text,0,54);c.restore();return site;
}
function contaminationAt(x,y){return patches.some(p=>Math.hypot(p.x-x,p.y-y)<p.r+2)?1:0;}
window.AshBattlefield={landmarks,terrain,prepare,ruin,atmosphere,wreck,contaminationAt,get patchCount(){return patches.length}};
})();

