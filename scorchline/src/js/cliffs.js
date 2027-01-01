/* SCORCHLINE / Cliffs. Impassable ground as columnar rock with turf on top, lone cells as boulders, loose stones around them.
   Only the picture changes: which cells block a route is decided by the map alone.
   A tile spans four neighbouring cells, so an outline bends between them instead of following the grid. */
window.Cliffs=(()=>{
 'use strict';
 const F=window.CLIFF_FRAMES||{},Q=2,HIGH=28,LEAN=[1.097*HIGH,.26*HIGH],W=88,H=78,OX=44,OY=36;
 // Rock of every theatre: colour and saturation against the rendered stone.
 const TONE={foundry:[1,1,1,.94],badlands:[1.08,1,.94,1.08],floodplain:[.94,.99,1.06,.72],ash:[.80,.84,.92,.42],dust:[1.02,1,.98,.86]};
 let sheet=null,job=null,kind=null,n=0;const tinted=new Map();
 const load=()=>job??=new Promise(done=>{const im=new Image();im.onerror=()=>done(false);im.onload=()=>{sheet=im;done(true)};im.src=window.__ashfrontAsset('assets/materials/cliff.webp')});
 const hash=(x,y,z=0)=>{let n=Math.imul(x+53,374761393)^Math.imul(y+17,668265263)^Math.imul(z+3,2246822519);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
 // Four or more blocked cells that touch form a cliff; fewer stay boulders. 1 cliff, 2 boulder, 3 a ruin stands there.
 function survey(s){
  n=s.mapSize;kind=new Uint8Array(n*n);if(!sheet)return null;const seen=new Uint8Array(n*n),rock=i=>s.tiles[i]===1&&!window.ScorchRemnants?.covers(s,i%n,i/n|0);
  for(let i=0;i<n*n;i++){
   if(seen[i]||!rock(i))continue;const group=[i];seen[i]=1;
   for(let k=0;k<group.length;k++){const x=group[k]%n,y=group[k]/n|0;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const u=x+a,v=y+b,j=v*n+u;if(u<0||v<0||u>=n||v>=n||seen[j]||!rock(j))continue;seen[j]=1;group.push(j)}}
   const type=group.length>3?1:2;for(const j of group){const x=j%n,y=j/n|0;kind[j]=type===2&&Math.min(x,y,n-1-x,n-1-y)>3&&AshBattlefield.marked(x,y)&&window.AshProps?.ready?3:type}
  }
  return kind
 }
 const at=(x,y)=>x>=0&&y>=0&&x<n&&y<n?kind[y*n+x]:0;
 function stone(look){
  let c=tinted.get(look);if(c)return c;const [r,g,b,k]=TONE[look]||TONE.dust;c=document.createElement('canvas');c.width=sheet.width;c.height=sheet.height;const q=c.getContext('2d',{willReadFrequently:true});q.drawImage(sheet,0,0);
  const d=q.getImageData(0,0,c.width,c.height),p=d.data;for(let i=0;i<p.length;i+=4){if(!p[i+3])continue;const green=p[i+1]>p[i]+6,l=p[i]*.3+p[i+1]*.59+p[i+2]*.11,m=green?1:k,f=green?1:0;p[i]=(l+(p[i]-l)*m)*(f||r);p[i+1]=(l+(p[i+1]-l)*m)*(f||g);p[i+2]=(l+(p[i+2]-l)*m)*(f||b)}
  q.putImageData(d,0,0);tinted.clear();tinted.set(look,c);return c
 }
 // The rock carries its own sunlight, so the GPU stage gets no relief for it.
 function put(c,im,name,x,y){const f=F[name];if(!f||!f[2])return;c.drawImage(im,f[0],f[1],f[2],f[3],x-f[4]/Q,y-f[5]/Q,f[2]/Q,f[3]/Q)}
 const LETTERS='abcdefgh';
 // Outline of the raised part of one tile, in cells from its first corner. Always the same way round.
 const OUTLINE=(()=>{const out=[];for(let m=0;m<16;m++){const v=[m&1,m>>1&1,m>>3&1,m>>2&1],P=[[0,0],[1,0],[1,1],[0,1]],q=[];if(m===9||m===6){out.push([[0,0],[1,0],[1,1],[0,1]]);continue}for(let i=0;i<4;i++){const j=(i+1)%4;if(v[i])q.push(P[i]);if(v[i]!==v[j])q.push([(P[i][0]+P[j][0])/2,(P[i][1]+P[j][1])/2])}out.push(q)}return out})();
 // Ground that such a part darkens: the hull of the outline and of the same outline moved along the sunbeam, in pixels.
 const REACH=OUTLINE.map(o=>{
  const p=o.flatMap(([u,v])=>{const x=(u-v)*30,y=(u+v)*15;return [[x,y],[x+LEAN[0],y+LEAN[1]]]}).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const side=l=>{const h=[];for(const q of l){while(h.length>1&&turn(h[h.length-2],h[h.length-1],q)<=0)h.pop();h.push(q)}h.pop();return h};return p.length?[...side(p),...side([...p].reverse())]:[]});
 function tiles(f){for(let sum=-2;sum<2*n;sum++)for(let x=Math.max(-1,sum-n+1);x<=Math.min(n-1,sum+1);x++){const y=sum-x;if(y< -1||y>=n)continue;const m=(at(x,y)===1)|(at(x+1,y)===1)<<1|(at(x,y+1)===1)<<2|(at(x+1,y+1)===1)<<3;if(m)f(x,y,m)}}
 // c is the ground before it is raised by the hills. look names the theatre.
 function paint(c,s,look){
  if(!sheet||!kind)return false;const im=stone(look),list=[],base=c.getTransform();tiles((x,y,m)=>list.push([x,y,m,LETTERS[Math.floor(hash(x,y,1)*3)]]));
  const sx=(x,y)=>(x-y)*30,sy=(x,y)=>(x+y)*15;
  // Loose stones: thick near rock, a few patches in the open.
  for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){if(kind[y*n+x]||s.tiles[y*n+x]||s.surfaces?.[y*n+x]||s.resource[y*n+x]>0)continue;const near=at(x+1,y)||at(x-1,y)||at(x,y+1)||at(x,y-1)||at(x+1,y+1)||at(x-1,y-1),r=hash(x,y,5);if(r<(near?.34:.022))put(c,im,'scree'+LETTERS[Math.floor(hash(x,y,6)*8)],sx(x,y)+(hash(x,y,7)-.5)*24,sy(x,y)+(hash(x,y,8)-.5)*12)}
  // Turf of the crown: the ground below the plateau, lifted to its height.
  const cols=40,rows=Math.ceil(list.length/cols),top=document.createElement('canvas');top.width=cols*W;top.height=Math.max(1,rows*H);const g=top.getContext('2d');
  list.forEach(([x,y,m,v],i)=>put(g,sheet,'cliff'+m+v+'-top',i%cols*W+OX,(i/cols|0)*H+OY));g.globalCompositeOperation='source-atop';
  list.forEach(([x,y],i)=>{const u=i%cols*W,v=(i/cols|0)*H,a=base.e+sx(x,y)-OX,b=base.f+sy(x,y)-OY+HIGH,l=Math.max(0,-a),t=Math.max(0,-b),w=Math.min(W,c.canvas.width-a)-l,h=Math.min(H,c.canvas.height-b)-t;if(w>0&&h>0)g.drawImage(c.canvas,a+l,b+t,w,h,u+l,v+t,w,h)});
  g.fillStyle='#fff6c80e';g.fillRect(0,0,top.width,top.height);
  // All shadows go opaque into one small layer, so that they never darken each other; enlarging it softens their edge.
  const k2=.5,dark=document.createElement('canvas');dark.width=Math.ceil(c.canvas.width*k2);dark.height=Math.ceil(c.canvas.height*k2);const d=dark.getContext('2d');d.setTransform(base.a*k2,0,0,base.d*k2,base.e*k2,base.f*k2);d.fillStyle='#0c0e10';
  for(const [x,y,m] of list){const a=sx(x,y),b=sy(x,y),h=REACH[m];d.beginPath();for(const [u,v]of h)d.lineTo(a+u,b+v);d.closePath();d.fill()}
  c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=.5;c.imageSmoothingEnabled=true;c.drawImage(dark,0,0,dark.width/k2,dark.height/k2);c.restore();dark.width=dark.height=1;
  const solo=(x,y)=>'boulder'+LETTERS[Math.floor(hash(x,y,3)*8)];
  c.globalAlpha=.5;for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(kind[y*n+x]===2){const f=F[solo(x,y)+'-cast'];if(f)c.drawImage(sheet,f[0],f[1],f[2],f[3],sx(x,y)-f[4],sy(x,y)-f[5],f[2],f[3])}c.globalAlpha=1;
  // Back to front: crown, then the rock that rises in front of it.
  const lone=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(kind[y*n+x]===2)lone.push([x,y]);lone.sort((a,b)=>a[0]+a[1]-b[0]-b[1]);let k=0;
  const rest=sum=>{while(k<lone.length&&lone[k][0]+lone[k][1]<=sum){const [x,y]=lone[k++];put(c,im,solo(x,y),sx(x,y),sy(x,y))}};
  list.forEach(([x,y,m,v],i)=>{rest(x+y);const a=sx(x,y),b=sy(x,y);c.drawImage(top,i%cols*W,(i/cols|0)*H,W,H,a-OX,b-OY,W,H);put(c,im,'cliff'+m+v,a,b)});rest(1e9);
  // The map ends in a straight line: whatever rises over its far edges is cut, there is only fog behind them.
  c.save();c.beginPath();for(const [x,y]of [[-.5,n-.5],[-.5,-.5],[n-.5,-.5]])c.lineTo(sx(x,y),sy(x,y));c.lineTo(sx(n,0),sy(0,0)-99);c.lineTo(sx(0,n),sy(0,0)-99);c.closePath();c.globalCompositeOperation='destination-out';c.fill();c.restore();
  top.width=top.height=1;return true
 }
 return {load,survey,paint,kind:(x,y)=>kind?at(x,y):0,get ready(){return !!sheet}}
})();
