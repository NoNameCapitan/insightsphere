
/* Scorchline: inhabited places left behind. Deterministic terrain, cached art, no combat entities. */
(()=>{'use strict';
const iso=(x,y)=>({x:(x-y)*30,y:(x+y)*15}),TAU=Math.PI*2;
const hash=(x,y=0)=>{let n=Math.imul(x+37,374761393)^Math.imul(y+83,668265263);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296;};
const types={
 apartment:{size:2.7,width:176,bottom:38},clinic:{size:2.5,width:170,bottom:35},
 station:{size:2.7,width:190,bottom:38},garage:{size:2.5,width:178,bottom:35},
 bus:{size:1.1,width:74,bottom:13},tower:{size:1.5,width:86,bottom:19},
 kiosk:{size:1.1,width:70,bottom:13},shelter:{size:1.5,width:88,bottom:19}
};
const sprites=new Map(),frames=new Map();let loading=null,ready=false,maskSource=null,mask=null;
const palettes={foundry:['#555348','#8c8068','#5e6764'],badlands:['#675244','#aa896a','#71695a'],floodplain:['#475755','#899589','#476863']};
const districtPlans={
 foundry:[['workers',6,19,['clinic','apartment']],['checkpoint',23,19,['apartment','kiosk']],['oldtown',38,30,['garage','clinic','bus']],['rail',27,54,['station','garage','tower']],['workers',57,49,['apartment','clinic','shelter']],['rail',62,10,['station','garage']]],
 badlands:[['workers',6,19,['apartment','garage']],['checkpoint',24,18,['garage','tower']],['oldtown',38,30,['apartment','shelter']],['rail',24,55,['station','bus','garage']],['workers',60,48,['apartment','tower','kiosk']],['rail',62,10,['garage','station']]],
 floodplain:[['workers',6,19,['clinic','shelter']],['checkpoint',25,17,['apartment','kiosk']],['oldtown',38,30,['clinic','bus']],['rail',26,55,['station','tower']],['workers',58,51,['apartment','garage','shelter']],['rail',63,10,['station','garage']]]
};
// These lanes and work sites belong to the existing missions; dressing must yield to them.
const lanes=[[[14,34],[20,31],[25,26],[33,25],[43,23],[52,25],[61,36],[70,35],[73,11]],[[20,38],[26,43],[33,43],[41,41],[48,39],[51,31],[49,23],[39,18]],[[53,25],[58,17],[68,17],[73,11]],[[48,39],[52,49],[63,52],[73,42],[70,35]],[[15,40],[30,44],[47,44]],[[55,20],[61,43]]];
function segmentDistance(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);}
function reserved(x,y){if(x<20&&y>22&&y<43||x>=24&&x<=34&&y>=24&&y<=37)return true;return lanes.some(line=>line.some((p,i)=>i&&segmentDistance(x,y,line[i-1],p)<2));}
function cells(x,y,size,n){const list=[];for(let yy=Math.ceil(y-size/2);yy<=Math.floor(y+size/2);yy++)for(let xx=Math.ceil(x-size/2);xx<=Math.floor(x+size/2);xx++)list.push(yy*n+xx);return list;}
function flood(s,start){const n=s.mapSize,seen=new Uint8Array(n*n),queue=new Int32Array(n*n);let head=0,tail=0;if(start<0||s.tiles[start])return {seen,count:0};seen[start]=1;queue[tail++]=start;while(head<tail){const i=queue[head++],x=i%n;for(const j of [x?i-1:-1,x<n-1?i+1:-1,i-n,i+n])if(j>=0&&j<n*n&&!seen[j]&&!s.tiles[j]){seen[j]=1;queue[tail++]=j;}}return {seen,count:tail};}
function clear(s){const d=s.civilization;if(d?.v===1)for(const [i,tile]of d.original||[])if(s.tiles[i]===1)s.tiles[i]=tile;s.civilization=null;maskSource=null;}
function setup(s,defs){
 if(s.mapSize<60)return null;clear(s);const n=s.mapSize,theatre=palettes[s.theatre]?s.theatre:'foundry';
 const d={v:1,theatre,sites:[],districts:[],original:[]};s.civilization=d;
 const anchor=s.units.find(u=>u.team===0)||s.buildings.find(b=>b.team===0)||{x:10,y:34};
 let start=Math.round(anchor.y)*n+Math.round(anchor.x);if(s.tiles[start])start=s.tiles.findIndex((t,i)=>!t&&Math.hypot(i%n-anchor.x,Math.floor(i/n)-anchor.y)<5);
 let connected=flood(s,start);
 const protectedEntities=[...s.buildings.map(b=>({x:b.x,y:b.y,r:defs[b.type].size/2+3.2})),...s.units.map(u=>({x:u.x,y:u.y,r:3})),...(s.nodes||[]).map(p=>({x:p.x,y:p.y,r:4.7}))];
 function safe(type,x,y){const size=types[type].size,r=size/2;if(x-r<3||y-r<3||x+r>n-4||y+r>n-4)return null;
  if(protectedEntities.some(e=>Math.hypot(x-e.x,y-e.y)<e.r+r))return null;
  if(d.sites.some(e=>Math.hypot(x-e.x,y-e.y)<r+types[e.type].size/2+1.1))return null;
  const footprint=cells(x,y,size,n);for(const i of footprint){const xx=i%n,yy=Math.floor(i/n);if((!land||land.core)&&reserved(xx,yy)||s.surfaces?.[i]===2||s.resource[i]>0)return null;}
  // Keep the entire reachable landmass connected, rather than checking only one goal.
  const old=footprint.map(i=>s.tiles[i]),removed=footprint.filter(i=>!s.tiles[i]&&connected.seen[i]).length;
  footprint.forEach(i=>s.tiles[i]=1);const after=flood(s,start);footprint.forEach((i,k)=>s.tiles[i]=old[k]);
  if(after.count!==connected.count-removed)return null;
  return {footprint,old,after};
 }
 const land=Lands.of(s),offsets=[[0,0],[4,0],[-2,5],[4,5]],plans=land&&!land.core?land.towns||[]:land?districtPlans[theatre].concat(land.towns):n<104?districtPlans[theatre]:districtPlans[theatre].concat([
 ['workers',19,66,['tower','shelter','apartment']],['rail',31,83,['station','bus','garage']],['oldtown',52,90,['clinic','apartment','kiosk']],
 ['checkpoint',65,68,['shelter','tower','bus']],['rail',85,85,['station','garage','tower']],['workers',81,52,['apartment','clinic','shelter']],
 ['oldtown',84,17,['apartment','clinic','garage']],['rail',95,69,['station','tower']],['workers',57,55,['bus','garage']],['checkpoint',36,69,['shelter','kiosk']]]);
 for(let district=0;district<plans.length;district++){const [name,cx,cy,list]=plans[district];if(cx>=n-5||cy>=n-5)continue;const row={kind:name,x:cx,y:cy,seed:district*71+theatre.length,sites:[]};
  for(let k=0;k<list.length;k++){const type=list[k],prefer={x:cx+offsets[k][0],y:cy+offsets[k][1]},candidates=[];for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++)candidates.push({x:prefer.x+dx,y:prefer.y+dy,rank:Math.hypot(dx,dy)+hash(dx+100,dy+district*19)*.3});candidates.sort((a,b)=>a.rank-b.rank);
   for(const p of candidates){const plan=safe(type,p.x,p.y);if(!plan)continue;for(let i=0;i<plan.footprint.length;i++){const cell=plan.footprint[i];d.original.push([cell,plan.old[i]]);s.tiles[cell]=1;}connected=plan.after;
    const site={id:-(1000+d.sites.length),kind:'remnant',type,x:p.x,y:p.y,district,seed:district*31+k*17,mirror:(district+k)%3===1};d.sites.push(site);row.sites.push(site.id);break;}
  }
  if(row.sites.length)d.districts.push(row);
 }
 maskSource=null;return d;
}
function validate(s){const d=s.civilization;if(d==null)return true;const n=s.mapSize??46;
 if(d.v!==1||!palettes[d.theatre]||!Array.isArray(d.sites)||d.sites.length>60||!Array.isArray(d.districts)||d.districts.length>16||!Array.isArray(d.original)||d.original.length>720)throw Error('Invalid civilization map');
 const ids=new Set();for(const e of d.sites){if(e.kind!=='remnant'||typeof e.mirror!=='boolean'||!types[e.type]||!Number.isInteger(e.id)||e.id>=0||ids.has(e.id)||!Number.isInteger(e.x)||!Number.isInteger(e.y)||e.x<2||e.y<2||e.x>=n-2||e.y>=n-2||!Number.isFinite(e.seed)||!Number.isInteger(e.district)||e.district<0||e.district>15)throw Error('Invalid ruin');ids.add(e.id);}
 for(const a of d.original)if(!Array.isArray(a)||a.length!==2||!Number.isInteger(a[0])||a[0]<0||a[0]>=n*n||![0,1].includes(a[1]))throw Error('Invalid ruin footprint');
 for(const a of d.districts)if(!Number.isFinite(a.x)||!Number.isFinite(a.y)||!Number.isFinite(a.seed)||!Array.isArray(a.sites)||a.sites.some(id=>!ids.has(id)))throw Error('Invalid district');
 return true;
}
function prepareMask(s){if(maskSource===s.civilization&&mask?.length===s.mapSize*s.mapSize)return;maskSource=s.civilization;mask=new Uint8Array(s.mapSize*s.mapSize);for(const e of s.civilization?.sites||[])for(const i of cells(e.x,e.y,types[e.type].size,s.mapSize))mask[i]=1;}
function covers(s,x,y){prepareMask(s);return !!mask[y*s.mapSize+x];}
function poly(c,p,fill,stroke){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=.7;c.stroke();}}
function line(c,x,y,xx,yy,color,width=1){c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
function oval(c,x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=color;c.fill();}
function details(c,e,palette){
 const k=e.seed;
 for(let j=0;j<15;j++){const a=hash(j,k)*TAU,r=22+hash(k,j)*36,x=Math.cos(a)*r,y=Math.sin(a)*r*.46;poly(c,[[x,y],[x+3+hash(j+1,k)*6,y-2],[x+6,y+1],[x+1,y+2]],j%3?palette[0]:'#2b2a26',palette[1]+'44');}
 // Something left in the yard: a burnt car, a street lamp, crates or barriers.
 const put=(name,x,y,z)=>{c.save();c.translate(x,y);window.AshProps?.scenery(c,name,z);c.restore()};
 const front=types[e.type].size*13;put(k%2?'carA':'carB',-front-8+(k%3)*5,front*.62,.95);
 if(types[e.type].size>2)put(['lamp','barriers','crates','debris'][k%4],front+14,front*.42,k%4?.72:1);
}
function ground(c,s){const d=s.civilization;if(!d)return;const palette=palettes[d.theatre];c.save();
 // Short abandoned footways tie buildings into places, without changing road grip.
 for(const district of d.districts){const sites=district.sites.map(id=>d.sites.find(e=>e.id===id));for(let i=1;i<sites.length;i++){const a=iso(sites[0].x,sites[0].y),b=iso(sites[i].x,sites[i].y);line(c,a.x,a.y,b.x,b.y,'#2a241c2e',15);line(c,a.x,a.y,b.x,b.y,'#2a241c2e',9);for(let j=1;j<6;j++){const t=j/6,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;line(c,x-4,y-3,x+2,y+2,'#1c2b2c70',.8);}}}
 for(const e of d.sites){const p=iso(e.x,e.y),r=types[e.type].size*23;c.save();c.translate(p.x,p.y);c.scale(1,.5);const g=c.createRadialGradient(2,6,4,2,6,r*1.45);g.addColorStop(0,'#2a231880');g.addColorStop(.65,'#3d372838');g.addColorStop(1,'#2a322b00');c.fillStyle=g;c.fillRect(-r*1.5,-r*1.5,r*3,r*3);c.restore();
  c.save();c.translate(p.x,p.y);const a=types[e.type].size*17;for(let j=0;j<8;j++){const x=(hash(j,e.seed)-.5)*a*2,y=(hash(e.seed,j)-.5)*a;line(c,x,y,x+4,y+2,'#1b292baa',.8);line(c,x+4,y+2,x+11,y-1,'#1b292b88',.6);}details(c,e,palette);
  
  
  c.restore();
 }
 c.restore();}
function load(){if(typeof Image==='undefined')return Promise.resolve(false);return loading??=(async()=>{await Promise.all(['apartment','clinic','station','garage'].map(type=>new Promise(resolve=>{const im=new Image();im.onload=()=>{const raw=document.createElement('canvas');raw.width=im.width;raw.height=im.height;const g=raw.getContext('2d');g.drawImage(im,0,0);const pixels=g.getImageData(0,0,im.width,im.height).data;let left=im.width,top=im.height,right=0,bottom=0;for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)if(pixels[(y*im.width+x)*4+3]>=8){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}sprites.set(type,{im,box:[left,top,right-left+1,bottom-top+1]});resolve();};im.onerror=()=>resolve();im.src=window.__ashfrontAsset('assets/ruins/'+type+'.png');})));frames.clear();ready=sprites.size===4;return ready;})();}
function frame(e){const key=e.type+':'+(e.seed%3)+':'+(window.AshProps?.has(e.type)?1:0);if(frames.has(key))return frames.get(key);const c=document.createElement('canvas');c.width=420;c.height=300;const g=c.getContext('2d');g.translate(128,204);const sprite=sprites.get(e.type),cfg=types[e.type];if(sprite){const [x,y,w,h]=sprite.box,dh=h/w*cfg.width;g.drawImage(sprite.im,x,y,w,h,-cfg.width/2,cfg.bottom-dh,cfg.width,dh);}else window.AshProps?.scenery(g,e.type,e.type==='tower'?1.12:1.05);frames.set(key,c);return c;}
function fading(e,units){const p=iso(e.x,e.y),cfg=types[e.type],sprite=sprites.get(e.type),height=sprite?sprite.box[3]/sprite.box[2]*cfg.width:110;return units.some(u=>{if(u.x+u.y>e.x+e.y+.5)return false;const q=iso(u.x,u.y);return Math.abs(q.x-p.x)<cfg.width*.44&&q.y-18>p.y+cfg.bottom-height&&q.y-18<p.y+cfg.bottom;});}
// A ruin from the old photographic sheet has no model: its outline is laid on the ground along the sunbeam. Scenery brings its own shadow.
function shade(c,e){
 if(!sprites.has(e.type))return false;const key='shade:'+e.type;let im=frames.get(key);
 if(!im){const f=frame(e);im=document.createElement('canvas');im.width=f.width>>1;im.height=f.height>>1;const g=im.getContext('2d');g.drawImage(f,0,0,im.width,im.height);g.globalCompositeOperation='source-in';g.fillStyle='#000';g.fillRect(0,0,im.width,im.height);frames.set(key,im)}
 c.save();c.transform(1,0,-Umbra.LEAN[0],-Umbra.LEAN[1],0,0);c.drawImage(im,-128,-204,im.width*2,im.height*2);c.restore();return true
}
function draw(c,e,time,options={}){c.save();if(options.seenOnly)c.globalAlpha=.55;else if(fading(e,options.friendly||[]))c.globalAlpha=.38;if(options.placement)c.globalAlpha*=.72;{const im=frame(e);c.drawImage(im,-128,-204);Optics.sprite(c,im,0,0,im.width,im.height,-128,-204,im.width,im.height,'built')}c.restore();
}
function atmosphere(c,s,time,options={}){if(options.reducedMotion)return 0;const budget=options.quality==='low'?2:6;let count=0;for(const e of s.civilization?.sites||[]){if(!s.visible[e.y*s.mapSize+e.x])continue;const screen=options.screen?.(e.x,e.y);if(screen&&(screen.x<-140||screen.y<-160||screen.x>options.width+140||screen.y>options.height+160))continue;const p=iso(e.x,e.y);p.y-=Ridge.height(e.x,e.y);const phase=(time*.045+hash(e.seed,15))%1;c.save();c.globalAlpha=Math.sin(phase*Math.PI)*.07;oval(c,p.x+phase*28-14,p.y-9-phase*8,16+phase*19,3+phase*3,'#b4ad91');c.restore();if(++count>=budget)break;}return count;}
window.ScorchRemnants={types,setup,clear,validate,covers,ground,load,draw,shade,fading,atmosphere,get ready(){return ready},get cacheSize(){return frames.size},get assetCount(){return sprites.size}};
})();

