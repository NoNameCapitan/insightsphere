
/* Original industrial theatre. All hardstands use the same projection as navigation. */
(()=>{'use strict';const iso=(x,y)=>[(x-y)*30,(x+y)*15];const cache=new Map();
function path(c,points,fill,stroke){c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=.7;c.stroke();}}
function edge(c,a,b,color,w=1){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=w;c.stroke();}
function slab(c,x,y,w,d,color='#626565',outline='#91928766'){path(c,[[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]].map(p=>iso(...p)),color,outline);}
function road(c,points,width=1.45){c.save();c.transform(30,15,-30,15,0,0);c.lineJoin='round';for(const [color,w]of [['#a1987b66',width+.26],['#353d3d',width],['#737c7566',.035]]){c.beginPath();points.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));c.strokeStyle=color;c.lineWidth=w;c.stroke();}c.setLineDash([.36,.45]);c.strokeStyle='#bdad7077';c.lineWidth=.055;c.stroke();c.setLineDash([]);c.restore();}
let concrete=null;function texture(){if(concrete)return concrete;concrete=document.createElement('canvas');concrete.width=concrete.height=256;const g=concrete.getContext('2d'),image=g.createImageData(256,256);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const i=(y*256+x)*4,grain=((Math.imul(x+17,374761393)^Math.imul(y+41,668265263))>>>0)%29-14,coarse=Math.sin(x*.034+y*.017)*4+Math.cos(y*.047)*3,v=88+grain*.55+coarse;image.data[i]=v;image.data[i+1]=v+3;image.data[i+2]=v+1;image.data[i+3]=255;}g.putImageData(image,0,0);for(let j=0;j<30;j++){const x=j*83%256,y=j*131%256;g.fillStyle=j%3?'#b9beb329':'#1b262b44';g.fillRect(x,y,1+j%3,1);}return concrete;}
function apron(c,x,y,w,d){c.save();path(c,[[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]].map(p=>iso(...p)));c.clip();const p=iso(x,y),rw=(w+d)*15,rh=(w+d)*7.5;c.fillStyle=c.createPattern(texture(),'repeat');c.fillRect(p[0]-rw,p[1]-rh,rw*2,rh*2);for(let j=0;j<15;j++){const xx=x-w/2+(j*3.173%w),yy=y-d/2+(j*5.831%d),q=iso(xx,yy);c.save();c.translate(...q);c.scale(1,.48);c.beginPath();c.ellipse(0,0,5+j%6,2+j%5,.2,0,Math.PI*2);c.fillStyle=j%3?'#c0b89a13':'#18282c36';c.fill();c.restore();}c.restore();}

function terrain(c,featured){if(!featured)return;slab(c,11,32,13,14,'#555a58','#a9a78b66');slab(c,31,14,12,12,'#4c5050','#95947d55');apron(c,11,32,13,14);apron(c,31,14,12,12);road(c,[[13,35],[18,31],[21,26],[26,21],[30,16]],1.7);road(c,[[8,29],[14,29],[18,31]],1.1);road(c,[[31,10],[31,18],[28,20]],1.1);
for(const [cx,cy,w,d]of [[11,32,13,14],[31,14,12,12]]){c.save();for(let x=cx-w/2+1;x<cx+w/2;x+=2)edge(c,iso(x,cy-d/2),iso(x,cy+d/2),'#20292a66');for(let y=cy-d/2+1;y<cy+d/2;y+=2)edge(c,iso(cx-w/2,y),iso(cx+w/2,y),'#20292a66');for(let j=0;j<75;j++){const x=cx-w/2+((j*13.17)%w),y=cy-d/2+((j*7.31)%d),p=iso(x,y);edge(c,p,[p[0]+6,p[1]+2],j%3?'#b9b9a017':'#1e292b44',.8);}c.restore();}
for(const [x,y]of [[5,33],[10,28],[14,37],[29,10],[34,16]]){const p=iso(x,y);edge(c,[p[0]-9,p[1]-4],[p[0]+10,p[1]+5],'#26333699',1);edge(c,[p[0]+10,p[1]+5],[p[0]+18,p[1]+3],'#26333699',.7);}for(const [x,y]of [[14,31],[14,36],[32,17]])for(let j=0;j<8;j++){const p=iso(x+j*.14,y);edge(c,[p[0],p[1]],[p[0]+10,p[1]+5],'#171e2355',1.2);}
// Loading bay lane markings and broad, physically projected service lanes.
for(const [x,y]of [[17,31],[18,30],[29,20],[30,19]]){const p=iso(x,y);c.save();c.translate(...p);path(c,[[-14,-6],[5,-6],[5,-11],[17,0],[5,11],[5,6],[-14,6]],'#c3b48166');c.restore();}
for(let j=0;j<6;j++){slab(c,6+j*.55,37.4,.22,1.1,'#b2a37399',null);slab(c,27+j*.55,9.2,.22,1.1,'#9a7d5d99',null);}
}
function foundation(c,b,size){if(b.type==='wall')return;const p=iso(b.x,b.y);c.save();c.translate(p[0],p[1]);AshProps.scenery(c,'slab'+Math.max(1,Math.min(3,Math.round(size))));c.restore();}
// Functional mechanisms use simulation time and actual deliveries, never the render clock.
function tick(state,dt,power){for(const b of state.buildings){if(b.hp<=0)continue;const powered=b.type==='power'||power(b.team).ok,ratio=power(b.team).ratio;
 b.servicePowered=powered;b.serviceWorking=b.type==='refinery'&&(b.unloadUntil||0)>state.time;
 if((powered||b.type==='refinery')&&!(b.stunned>0))b.servicePhase=((Number.isFinite(b.servicePhase)?b.servicePhase:0)+dt*(b.type==='refinery'?(b.serviceWorking?ratio:.12):1))%4096;
}}
function building(c,b,t,active,working,reduced){
 if(!active||!working||b.type!=='barracks')return;c.save();c.strokeStyle='#e0bb6988';c.lineWidth=.8;for(let i=0;i<3;i++){const yy=((reduced?0:t*8)+i*5)%15;c.beginPath();c.moveTo(17,-11+yy);c.lineTo(35,-20+yy);c.stroke()}c.restore();
}
const routes=[[[5,32],[32,32],[39,28],[43,28]],[[12,32],[12,24],[15,17],[15,4]],[[20,32],[20,25],[25,20],[35,10],[41,10]],[[35,31],[28,24],[26,20],[24,18],[15,18]]];
function pave(s){s.surfaces=Array(s.mapSize**2).fill(0);for(const r of routes)ScorchTheatre.road(s,r,1.1)}
function depot(c){
 for(const [x,y,w,h] of [[15.4,27.2,15.8,7.8],[15,34.7,7,3.5],[30,31.5,6,5],[15,8,7,6],[34,11,7,6],[39,28,6,7]]){
  slab(c,x,y,w,h);apron(c,x,y,w,h);
  for(let j=-w/2+.15;j<=w/2;j+=1.6)edge(c,iso(x+j,y-h/2),iso(x+j,y+h/2),'#2829227a',1);
  for(let j=-h/2+.15;j<=h/2;j+=1.6)edge(c,iso(x-w/2,y+j),iso(x+w/2,y+j),'#20251e77',1);
 }
 c.save();c.transform(30,15,-30,15,0,0);
 for(let i=0;i<245;i++)for(const y of [16,36.5]){c.fillStyle=i%3?'#463e2d':'#332a21';c.fillRect(3+i*.16,y-.64,.104,1.28)}
 for(const y of [16,36.5])for(const o of [-.37,.37]){
  c.fillStyle='#232627';c.fillRect(3,y+o,39,.12);c.fillStyle='#a3977d';c.fillRect(3,y+o,39,.045)
 }
 c.restore();
 for(const r of routes){
  road(c,r,2.24);c.save();c.transform(30,15,-30,15,0,0);c.lineJoin='round';c.beginPath();r.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  for(const [col,w]of [['#c3b17280',2.05],['#343a39',1.98],['#232a2b9c',1.58],['#6a695e48',1.18],['#313637',.66]]){c.strokeStyle=col;c.lineWidth=w;c.stroke()}
  c.strokeStyle='#f0c5519e';c.lineWidth=.058;c.setLineDash([.56,.42]);c.stroke();c.restore()
 }
 Yard.paint(c,routes,true);
 for(const [x,y]of [[14.8,12],[34,11],[30,32],[6,32],[38,28],[24,21],[20,28]])for(let i=-3;i<=3;i++)for(const j of [-.77,.77])slab(c,x+i*.28,y+j,.12,.24,'#dab953ad',null);
 c.save();c.transform(30,15,-30,15,0,0);
 for(let x=6;x<32;x+=3.7)for(let j=0;j<2;j++){c.beginPath();c.moveTo(x+.23+j*.28,31.65);c.lineTo(x+j*.28,32);c.lineTo(x+.23+j*.28,32.35);c.lineWidth=.12;c.strokeStyle='#d4e3a2ae';c.stroke()}
 for(let i=0;i<720;i++){c.fillStyle=i%3?'#17171333':'#dfbf8b36';c.fillRect((i*3223%1151)/30+3,(i*731%971)/30+6,.02+(i%9)*.054,.02+(i%5)*.011)}
 c.restore()
}

window.AshIndustrial={pave,depot,terrain,foundation,building,tick,get cacheSize(){return 0;}};
})();

