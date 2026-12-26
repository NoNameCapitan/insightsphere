
/* Bounded contaminated ground, industrial wreckage and ash. Cosmetic; never edits navigation. */
(()=>{'use strict';const TAU=Math.PI*2,iso=(x,y)=>({x:(x-y)*30,y:(x+y)*15});let source=null,patches=[];
const hash=(x,y)=>{let v=Math.imul(x+117,374761393)^Math.imul(y+43,668265263);v=Math.imul(v^(v>>>13),1274126177);return((v^(v>>>16))>>>0)/4294967296;};
function oval(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();}
function line(c,x,y,x2,y2,color,w=1){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();}
function poly(c,p,color,edge){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=.8;c.stroke();}}
function prepare(s,n){source=s;const groups=new Map();for(const p of s.crystals){if(s.resource[p.y*n+p.x]<=0)continue;const key=Math.floor(p.x/6)+','+Math.floor(p.y/6);if(!groups.has(key))groups.set(key,{x:0,y:0,count:0});const g=groups.get(key);g.x+=p.x;g.y+=p.y;g.count++;}patches=[...groups.values()].filter(g=>g.count>3).sort((a,b)=>b.count-a.count).slice(0,32).map(g=>({x:g.x/g.count,y:g.y/g.count,count:g.count,r:Math.min(3.8,1.2+Math.sqrt(g.count)*.38)}));return patches;}
function terrain(c,s,n){prepare(s,n);c.save();for(const p of patches){const q=iso(p.x,p.y);c.save();c.translate(q.x,q.y);const r=p.r*30,g=c.createRadialGradient(0,0,2,0,0,r);g.addColorStop(0,'#55763648');g.addColorStop(.52,'#334c2e38');g.addColorStop(1,'#243d2700');c.scale(1,.5);c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);for(let j=0;j<7;j++){const a=hash(j,Math.floor(p.x*17))*TAU,d=hash(j,Math.floor(p.y*19))*r*.8,x=Math.cos(a)*d,y=Math.sin(a)*d;line(c,x,y,x+6,y-4,'#24352988',1);line(c,x+6,y-4,x+13,y-2,'#80915b55',.7);}c.restore();}c.restore();}
function ruin(c,x,y,k){if(hash(x,y)<.78)return false;const variant=Math.floor(k*3);c.save();oval(c,2,3,23,9,'#101b1780');
 if(variant===0){poly(c,[[-18,2],[-17,-10],[1,-18],[17,-9],[18,5],[0,12]],'#414b43','#777d69');poly(c,[[-14,0],[-12,-8],[2,-13],[12,-6],[5,-2],[1,7]],'#1d2a25','#5d6755');for(let i=0;i<3;i++)line(c,-12+i*5,-5,-10+i*5,2,'#8a7950',2);line(c,10,-7,16,-14,'#747d66',2);}
 else if(variant===1){for(let j=0;j<3;j++){const xx=-15+j*12;line(c,xx,1,xx+7,-15+j*4,'#343e37',6);line(c,xx-1,-1,xx+6,-17+j*4,'#878b72',1.5);line(c,xx+7,-15+j*4,xx+13,-11+j*4,'#5c6657',3);}poly(c,[[-13,4],[10,-6],[20,0],[-1,10]],'#3a453b','#696f59');}
 else{poly(c,[[-18,1],[-2,-7],[18,1],[1,10]],'#4d5647','#7b8067');for(const side of [-1,1]){line(c,side*12,2,side*11,-20,'#454f41',3);line(c,side*11,-20,side*4,-13,'#969474',1.3);}line(c,-11,-15,10,-5,'#847850',2);line(c,10,-5,6,3,'#343e35',2);}
 c.restore();return true;}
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
function landmarks(c,s){const site=LANDMARKS[s.mission?.id];if(!site)return false;const q=iso(site.x,site.y);c.save();c.translate(q.x,q.y);
 oval(c,0,9,62,24,'#11161075');
 if(site.kind==='rail'||site.kind==='evac'){
  for(let j=-3;j<=3;j++)line(c,j*13-30,j*5+15,j*13+20,j*5-10,'#48483a',3);
  for(const y of [-7,5]){line(c,-65,y+22,60,y-22,'#171d18',4);line(c,-65,y+20,60,y-24,'#85816a',1);}
  poly(c,[[-32,-3],[7,-18],[37,-6],[-3,10]],'#343b32','#77775e');poly(c,[[-32,-3],[-32,-23],[7,-38],[7,-18]],'#30372e','#686b57');poly(c,[[7,-38],[37,-26],[37,-6],[7,-18]],'#212a24','#525d4b');
  for(let j=0;j<4;j++)line(c,-24+j*8,-23-j*3,-24+j*8,-8-j*3,'#70694b',2);
  if(site.kind==='evac'){line(c,43,-11,43,-35,'#737760',3);line(c,37,-26,49,-26,'#b9bb8f',3);poly(c,[[33,11],[62,0],[62,8],[33,19]],'#625c40','#b3a565');}
 }else if(site.kind==='grid'){
  for(const x of [-30,0,30]){poly(c,[[x-10,5],[x+3,0],[x+12,5],[x-2,11]],'#333d31','#6e735d');line(c,x,3,x,-33,'#394537',8);for(let j=0;j<4;j++)line(c,x-6,-9-j*6,x+6,-9-j*6,'#92927a',2);}
  line(c,-43,-28,40,-48,'#252f27',3);line(c,-43,-28,-43,4,'#717a60',2);line(c,40,-48,40,-5,'#717a60',2);line(c,-30,-35,-11,-20,'#1e241f',1);line(c,0,-35,27,-21,'#1e241f',1);
 }else if(site.kind==='furnace'){
  poly(c,[[-40,7],[10,-13],[49,3],[-2,24]],'#34392e','#6c6b52');for(const [x,y,h]of [[-20,0,75],[9,-9,57],[29,0,38]]){poly(c,[[x-8,y],[x-8,y-h],[x+1,y-h-4],[x+9,y-h],[x+9,y],[x,y+4]],'#343b31','#777965');oval(c,x,y-h,9,4,'#171e18');for(let j=1;j<4;j++)line(c,x-8,y-j*h/4,x+8,y-j*h/4,'#59604b',1);}
  line(c,-42,-8,45,-28,'#73735a',3);line(c,-42,-8,-43,10,'#313d31',4);line(c,45,-28,45,6,'#313d31',4);
 }else{
  for(const x of [-42,42]){poly(c,[[x-8,8],[x+8,2],[x+8,-32],[x-8,-26]],'#363d32','#86816a');for(let j=0;j<3;j++)line(c,x-6,-23+j*9,x+5,-27+j*9,j%2?'#2c3027':'#c3a24e',4);}
  line(c,-42,-31,42,-46,'#686d55',7);line(c,-36,-33,36,-46,'#aaa17b',1);line(c,-32,12,31,-12,'#b49b55',3);line(c,-30,17,33,-7,'#1f2a22',2);
 }
 const text=window.AshI18n.t('update.landmark.'+site.kind);c.font='8px monospace';c.textAlign='center';const w=c.measureText(text).width+14;c.fillStyle='#121c16e6';c.fillRect(-w/2,29,w,15);c.fillStyle='#c6b16e';c.fillText(text,0,39);c.restore();return site;
}
function contaminationAt(x,y){return patches.some(p=>Math.hypot(p.x-x,p.y-y)<p.r+2)?1:0;}
window.AshBattlefield={landmarks,terrain,prepare,ruin,atmosphere,wreck,contaminationAt,get patchCount(){return patches.length}};
})();

