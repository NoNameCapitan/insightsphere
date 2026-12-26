
/* Original faction architecture and vehicle fittings, layered over the existing prerendered art. */
(()=>{'use strict';
const TAU=Math.PI*2,units=new Set(['rifle','rocket','engineer','tank','scout','artillery','harvester','mcv','mech','hover','gunship']);
const sizes={hq:3,power:2,refinery:3,barracks:2,factory:3,radar:2,lab:2,airfield:3,turret:1,coil:1,wall:1,silo:1};
const heights={hq:66,power:57,refinery:58,barracks:35,factory:59,radar:65,lab:54,airfield:29,turret:32,coil:54,wall:14,silo:42};
function scheme(team,faction){return team===1?{dark:'#242d31',mid:'#495055',light:'#7d8480',accent:'#c76550',glass:'#e98f62',enemy:true}:faction==='spectre'?{dark:'#30413e',mid:'#64756e',light:'#b6c1ae',accent:'#8aaf9f',glass:'#a6e1d2'}:{dark:'#323d38',mid:'#6d7867',light:'#b6bd9e',accent:'#d3b261',glass:'#d4e0ae'};}
function poly(c,p,color,edge){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=.75;c.stroke();}}
function line(c,x,y,x2,y2,color,w=1){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();}
function metalFace(c,points,base,light,seed){
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 const g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,light);g.addColorStop(.12,base);g.addColorStop(1,'#252b2b');poly(c,points,g,'#9eaa9770');
 c.save();c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.clip();
 for(let j=0;j<16;j++){const xx=x+((j*13+seed*7)%101)/101*w,yy=y+((j*37+seed*11)%97)/97*h;line(c,xx,yy,xx+1.5+j%3,yy+.5,j%4?'#1a211f56':'#a4aa9169',.55);}
 for(const p of points){line(c,p[0],p[1],p[0]+.8,p[1]+h*.6,'#191d1b50',1.2);}c.restore();
 for(const [a,b]of points.map((p,i)=>[p,points[(i+1)%points.length]])){for(const k of [.18,.82]){const xx=a[0]+(b[0]-a[0])*k,yy=a[1]+(b[1]-a[1])*k;c.fillStyle='#171e1b';c.fillRect(xx-.8,yy-.5,1.6,1.3);c.fillStyle='#b5baa280';c.fillRect(xx-.5,yy-.5,.7,.5);}}
}
function block(c,x,y,w,d,h,p){metalFace(c,[[x,y-h],[x+w,y-h+d],[x+w,y+d],[x,y]],p.dark,p.mid,3);metalFace(c,[[x,y-h],[x-w,y-h+d],[x-w,y+d],[x,y]],p.mid,p.light,7);metalFace(c,[[x,y-h-d],[x+w,y-h],[x,y-h+d],[x-w,y-h]],p.mid,p.light,11);}

function badge(c,x,y,p,scale=1){c.save();c.translate(x,y);c.scale(scale,scale);if(p.enemy){poly(c,[[0,-4],[4,2],[0,5],[-4,2]],p.accent);line(c,-2,-1,2,2,p.dark,1.3);}else{line(c,-4,2,0,-2,p.accent,2);line(c,0,-2,4,2,p.accent,2);line(c,-4,5,4,5,p.accent,1.3);}c.restore();}
function building(c,type,team=0,faction='dawn'){
 if(!(type in sizes))return false;const p=scheme(team,faction),s=sizes[type],h=heights[type],w=s*24;
 c.save();
 if(p.enemy){
  // Armored splayed buttresses, dark ribbed cowls, narrow red slits: a separate silhouette.
  if(s>1){poly(c,[[-w*.79,-5],[-w*.13,19],[-w*.10,-h*.29],[-w*.67,-h*.63]],p.dark,p.mid);for(let j=0;j<4;j++)line(c,-w*.66+j*w*.11,-h*.38+j*3,-w*.52+j*w*.11,-h*.29+j*3,'#111d22',2);line(c,-w*.64,-h*.5,-w*.15,-h*.22,p.accent,2.1);}
  for(const side of [-1,1]){const x=side*(w*.62),y=7+side*2;metalFace(c,[[x-side*9,y],[x+side*5,y-2],[x+side*2,y-h*.54],[x-side*7,y-h*.58]],p.dark,p.mid,side+9);line(c,x-side*2,y-5,x-side*3,y-h*.54,p.accent,2);}
  if(type!=='wall'){const x=type==='radar'?-20:type==='airfield'?-30:14,y=-h*.57;block(c,x,y,7,3,15,p);for(let j=0;j<3;j++)line(c,x-5,y-12+j*3,x+4,y-8+j*3,'#101d22',1.4);poly(c,[[x-7,y-18],[x+3,y-23],[x+10,y-13],[x,y-9]],p.dark,p.light+'66');line(c,x-3,y-17,x+5,y-13,p.accent,1.6);}
  if(['hq','radar','lab','coil'].includes(type)){line(c,-w*.22,-h*.74,-w*.22,-h-11,p.mid,2);poly(c,[[-w*.22-4,-h-10],[-w*.22,-h-17],[-w*.22+4,-h-10]],p.accent);}
 }else{
  // Dawn uses broad modular plates, exposed service pipes and yellow safety hardware.
  for(const side of [-1,1]){const x=side*w*.55,y=8+side*2;block(c,x,y,6,2.5,s===1?8:12,p);line(c,x-6,y-6,x+5,y-1,p.accent,2.4);line(c,x-4,y-10,x+5,y-6,p.dark,1.1);}
  if(type!=='wall'){line(c,-w*.3,-h*.58,-w*.3,-h*.84,p.mid,3);line(c,-w*.3,-h*.84,-w*.3+11,-h*.78,p.light,2);for(let j=0;j<3;j++)line(c,-6+j*5,-h*.67,-1+j*5,-h*.61,p.accent,1.6);}
 }
 // Every class has a functional detail, not merely a faction-color wash.
 switch(type){
 case 'hq':block(c,-18,-34,10,4,9,p);badge(c,12,-41,p,1.6);break;
 case 'power':for(let j=0;j<4;j++)line(c,12+j*3,-23+j,12+j*3,-41+j,p.dark,2);line(c,11,-43,25,-36,p.accent,1.6);break;
 case 'refinery':line(c,-32,-20,-17,-12,p.light,3);line(c,-32,-20,-32,-35,p.mid,4);for(let j=0;j<4;j++)line(c,8+j*5,7-j*2,12+j*5,9-j*2,p.accent,1.4);break;
 case 'barracks':block(c,-10,-20,7,3,8,p);badge(c,17,-17,p,1.1);break;
 case 'factory':line(c,-30,-20,-30,-59,p.mid,3);line(c,-30,-59,-5,-48,p.light,3);line(c,-5,-48,-5,-35,p.dark,1);badge(c,27,-22,p,1.4);break;
 case 'radar':line(c,24,-19,24,-52,p.mid,1.6);for(let j=0;j<3;j++)line(c,20-j*2,-36-j*5,28+j*2,-32-j*5,p.light,.8);break;
 case 'lab':block(c,13,-24,8,4,17,p);line(c,11,-35,18,-31,p.glass,2);break;
 case 'airfield':for(const side of [-1,1]){line(c,side*40,10,side*40,-5,p.mid,2);line(c,side*40-3,-6,side*40+3,-3,p.accent,1.8);}badge(c,0,10,p,1.6);break;
 case 'turret':block(c,-7,-11,6,3,7,p);line(c,-5,-15,5,-10,p.accent,1.6);break;
 case 'coil':for(const side of [-1,1])line(c,side*14,-7,side*7,-43,p.mid,2);line(c,-4,-41,4,-37,p.glass,1.6);break;
 case 'wall':line(c,-20,-4,0,6,p.accent,2);line(c,0,6,20,-4,p.accent,2);break;
 case 'silo':badge(c,0,-24,p,1.3);break;
 }
 c.restore();return true;
}
function unit(c,type,team,faction,angle=0){
 if(!units.has(type))return false;const p=scheme(team,faction),ca=Math.cos(angle),sa=Math.sin(angle),point=(x,y,z)=>[x*ca-y*sa,(x*sa+y*ca)*.58-z];
 const edge=(a,b,color,w=1)=>{const aa=point(...a),bb=point(...b);line(c,...aa,...bb,color,w);};
 const plate=(x,y,z,w,h)=>{const a=point(x,y,z);poly(c,[[a[0]-w,a[1]-h],[a[0]+w,a[1]-h*.6],[a[0]+w*.8,a[1]+h],[a[0]-w*.8,a[1]+h*.6]],p.enemy?p.dark:p.mid,p.light+'99');line(c,a[0]-w*.7,a[1],a[0]+w*.7,a[1]+h*.3,p.accent,1.5);};
 c.save();
 if(['rifle','rocket','engineer'].includes(type)){
  if(p.enemy){const a=point(-1,0,25);poly(c,[[a[0]-4,a[1]+2],[a[0],a[1]-2],[a[0]+4,a[1]+2],[a[0]+3,a[1]+5],[a[0]-3,a[1]+5]],p.dark,p.mid);edge([2,-2,22],[4,2,22],p.accent,1.1);plate(-1,3,17,3,3);}else{edge([-2,-3,23],[2,3,23],p.accent,1.4);plate(-2,3,17,2.5,2.5);}
  if(type==='rocket')plate(-3,-3,21,2,3);if(type==='engineer'){const a=point(3,4,10);badge(c,...a,p,.65);}
 }else{
  const heavy=['harvester','mcv','artillery'].includes(type),width=heavy?15:type==='mech'?10:12;
  if(type==='mech'){for(const side of [-1,1]){plate(0,side*12,42,p.enemy?6:5,4);edge([-5,side*11,30],[-4,side*15,9],p.light,1.4);}const a=point(5,0,48);badge(c,...a,p,.85);}
  else if(type==='gunship'){for(const side of [-1,1]){plate(-4,side*17,9,4,2.5);edge([-10,side*17,9],[-17,side*17,8],p.accent,1.5);}edge([-21,0,13],[-22,0,p.enemy?24:20],p.mid,1.5);}
  else{
   if(p.enemy){for(const side of [-1,1]){const pts=[[-19,side*width,5],[15,side*width,5],[12,side*(width-1),15],[-14,side*(width-1),17]].map(([x,y,z])=>point(x,y,z));poly(c,pts,p.dark,p.mid);edge([-13,side*width,11],[8,side*width,11],p.accent,1.4);edge([-17,side*width,5],[-12,side*(width-1),16],p.light,.8);}}
   for(const side of [-1,1]){plate(-5,side*width,type==='hover'?8:12,p.enemy?7:5,2.5);if(p.enemy)edge([1,side*width,11],[9,side*(width-1),15],p.dark,3.2);else edge([-11,side*width,11],[-8,side*width,15],p.accent,1.7);}
   if(['mcv','harvester'].includes(type)){edge([-7,-3,23],[9,-3,23],p.light,2);edge([9,-3,23],[9,-3,16],p.mid,2);}
   if(type==='artillery'){plate(-14,0,18,4,3);edge([-15,0,20],[-15,0,29],p.mid,1.4);}
   if(type==='scout'){edge([-8,3,16],[-9,3,p.enemy?32:28],p.light,1);}
   if(type==='tank'){const a=point(-5,0,23);badge(c,...a,p,1);}
  }
 }
 c.restore();return true;
}
function construction(c,type,team,faction,progress,reduced=false){
 if(progress>=1||progress<0)return;const p=scheme(team,faction),w=sizes[type]*26,h=heights[type],rise=Math.max(.12,Math.min(1,(progress-.12)/.76));
 c.save();c.globalAlpha=.85*(1-Math.max(0,(progress-.82)/.18));
 for(const side of [-1,1]){const x=side*w*.74;line(c,x,8,x,-h*rise,p.mid,2);line(c,x,8,-x,-h*rise,p.light+'88',.7);line(c,x,-h*rise,x-side*16,-h*rise-8,p.accent,1.5);}
 for(let j=0;j<3;j++){const y=8-j*h*.3*rise;line(c,-w*.74,y,w*.74,y,p.light+'88',.8);}
 if(!reduced&&progress>.12&&progress<.85){const x=Math.sin(progress*37)*w*.5,y=8-h*rise;for(let j=0;j<4;j++)line(c,x,y,x+Math.cos(j*2)*4,y+2+j*1.5,'#ecd598',.9);}
 c.restore();
}
window.AshFactionArt={building,unit,construction,scheme,unitTypes:[...units],buildingTypes:Object.keys(sizes)};
})();

