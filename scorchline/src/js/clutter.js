/* SCORCHLINE / Clutter. Trees, poles, fences and fuel drums that a battle flattens.
   Nothing here blocks a route: hulls push through, blasts throw it down, drums go up with the neighbours.
   Positions are drawn from the finished map once and live in the save together with what has fallen. */
window.Clutter=(()=>{
 'use strict';
 const TAU=Math.PI*2,FRAMES=window.BRUSH_FRAMES||{},K=.42,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),H=(x,y)=>Ridge.height(x,y);
 // kind: sprite, height class, radius a hull must touch, what stays standing after a fall.
 const KINDS=[
  ['treeA',2,.34,'stump'],['treeB',2,.34,'stump'],['treeC',2,.32,'stump'],['treeD',2,.32,'stump'],['treeE',2,.32,'stump'],
  ['bushA',0,.42],['bushB',0,.42],['bushC',0,.42],['pole',2,.3,'polestump'],['fenceX',1,.5],['fenceY',1,.5],
  ['drums',0,.5,'drumsburnt'],['sign',1,.34],['sandbags',0,.5,'bagsflat'],['sandbagsB',0,.5,'bagsflat'],['tyres',0,.45]
 ];
 const POLE=8,DRUMS=11,SIGN=12,TREE=k=>k<5,BUSH=k=>k>4&&k<8;
 const hash=(x,y,z=0)=>{let n=Math.imul(x+71,374761393)^Math.imul(y+29,668265263)^Math.imul(z+5,2246822519);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
 const smooth=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return (hash(i,j,z)*(1-a)+hash(i+1,j,z)*a)*(1-b)+(hash(i,j+1,z)*(1-a)+hash(i+1,j+1,z)*a)*b};
 const WOODS={floodplain:{at:.52,trees:[0,1,0,1,4],bush:[5,5,7],tree:.27,shrub:.2},badlands:{at:.6,trees:[2,3,4],bush:[6,6,7],tree:.13,shrub:.17},foundry:{at:.57,trees:[3,2,4,1],bush:[6,7,5],tree:.17,shrub:.15}};

 // ---- Planting -------------------------------------------------------------
 function plant(s){
  const n=s.mapSize,list=[],w=WOODS[s.theatre]||WOODS.foundry,tile=(x,y)=>s.tiles[y*n+x],road=(x,y)=>s.surfaces?.[y*n+x]===2;
  const keep=[...s.buildings.map(b=>[b.x,b.y,3.4]),...s.units.map(u=>[u.x,u.y,1.5]),...(s.nodes||[]).map(p=>[p.x,p.y,2.4]),...(s.lesson?Lesson.keep(s):[])];
  const taken=new Set(),free=(x,y)=>x>2&&y>2&&x<n-3&&y<n-3&&!tile(x,y)&&!s.blocked?.[y*n+x]&&!(s.resource[y*n+x]>0)&&!road(x,y)&&!taken.has(y*n+x)&&!ScorchRemnants?.covers?.(s,x,y)&&!keep.some(k=>Math.hypot(k[0]-x,k[1]-y)<k[2]);
  const put=(k,x,y,j=.3)=>{taken.add(Math.round(y)*n+Math.round(x));list.push([k,Math.round((x+(hash(x,y,4)-.5)*j)*100),Math.round((y+(hash(x,y,5)-.5)*j)*100)])};
  const roomy=n<60?.45:1,caps={pole:Math.round(26*roomy),drums:Math.round(9*roomy),other:Math.round(30*roomy)},poles=[],posts=[],signs=[];
  const away=(set,x,y,d)=>!set.some(p=>Math.hypot(p[0]-x,p[1]-y)<d);
  for(let y=3;y<n-3;y++)for(let x=3;x<n-3;x++){
   if(!free(x,y))continue;const side=road(x-1,y)+road(x+1,y)+road(x,y-1)+road(x,y+1),r=hash(x,y,1);
   if(side===1&&poles.length<caps.pole&&away(poles,x,y,4.6)&&r<.7){poles.push([x,y]);put(POLE,x,y,.1);continue}
   if(side===1&&r>.93&&away(signs,x,y,13)){signs.push([x,y]);put(SIGN,x,y,.2);continue}
   if(side)continue;
   const rock=tile(x-1,y)+tile(x+1,y)+tile(x,y-1)+tile(x,y+1);
   if(rock===1&&r>.80&&posts.length<caps.drums+caps.other&&away(posts,x,y,3.2)){
    const q=hash(x,y,2),drum=posts.filter(p=>p[2]).length<caps.drums&&q<.3;posts.push([x,y,drum]);
    if(drum)put(DRUMS,x,y,.2);
    else if(q<.55)put(q<.42?13:14,x,y,.2);
    else if(q<.72)put(15,x,y,.2);
    else{const along=q<.86;for(let i=0;i<2;i++){const a=x+(along?i:0),b=y+(along?0:i);if(free(a,b))put(along?9:10,a,b,0)}}
    continue;
   }
   const field=smooth(x/7.5,y/7.5,7)*.72+smooth(x/2.7,y/2.7,9)*.28;
   if(field>w.at&&r<w.tree)put(w.trees[Math.floor(hash(x,y,3)*w.trees.length)],x,y,.7);
   else if(field>w.at-.1&&r>1-w.shrub)put(w.bush[Math.floor(hash(x,y,3)*w.bush.length)],x,y,.8);
  }
  const share=880/list.length;return {v:1,list:share<1?list.filter((p,i)=>hash(i,p[1],11)<share):list,down:{}};
 }
 function valid(c){return c?.v===1&&Array.isArray(c.list)&&c.list.length<=1000&&c.list.every(p=>Array.isArray(p)&&KINDS[p[0]]&&Number.isFinite(p[1]+p[2]))&&c.down&&typeof c.down==='object'}
 // ---- Runtime view ---------------------------------------------------------
 let owner=null,items=[],cells=new Map(),fires=[],shocks=[];
 function field(s){
  if(owner===s)return items;
  if(!valid(s.clutter))s.clutter=plant(s);
  owner=s;cells=new Map();fires=[];shocks=[];
  items=s.clutter.list.map((p,i)=>{const d=s.clutter.down[i],e={i,k:p[0],x:p[1]/100,y:p[2]/100,clutter:true,down:null};
   if(d)e.down=Array.isArray(d)&&Number.isFinite(d[0]+d[1])?{a:d[0],t:Math.min(d[1],s.time)}:{a:0,t:0};
   const c=Math.round(e.x)+512*Math.round(e.y);if(!cells.has(c))cells.set(c,[]);cells.get(c).push(e);return e});
  return items
 }
 function around(x,y,r,f){const m=Math.ceil(r);for(let j=-m;j<=m;j++)for(let i=-m;i<=m;i++){const c=cells.get(Math.round(x)+i+512*(Math.round(y)+j));if(c)for(const e of c)f(e)}}
 function fell(s,e,angle){e.down={a:Math.round(angle*100)/100,t:s.time};s.clutter.down[e.i]=[e.down.a,Math.round(s.time*100)/100]}
 // ---- Physics --------------------------------------------------------------
 function trample(s,u,api){
  if(!u.moving||u.type==='gunship'||Arms.foot(u.type))return;field(s);
  const c=cells.get(Math.round(u.x)+512*Math.round(u.y));if(!c)return;
  for(const e of c){
   if(e.down)continue;const k=KINDS[e.k],x=e.x-u.x,y=e.y-u.y;if(x*x+y*y>k[2]*k[2])continue;
   if(e.k===DRUMS){if(u.type!=='harvester'&&u.type!=='mcv')explode(s,e,{team:u.team,type:u.type},api,.05);continue} // Working crews drive round fuel.
   fell(s,e,Math.atan2(u.motionY||0,u.motionX||0)+(hash(e.i,3)-.5)*.7);
   const heavy=Motion.mass(u)>=5;if(k[1]===2)u.driveSpeed*=heavy?.9:.55;else if(!BUSH(e.k))u.driveSpeed*=heavy?.96:.8;
   api.crack(e,k[1]===2?'timber':'rustle',e.x,e.y);
  }
 }
 // A blast flattens what stands close and shakes the crowns further out.
 function blast(s,x,y,r,from,api){
  field(s);if(shocks.length>5)shocks.shift();shocks.push({x,y,t:s.time,r});
  around(x,y,r+.5,e=>{
   if(e.down)return;const d=Math.hypot(e.x-x,e.y-y);if(d>r*(BUSH(e.k)?.6:1))return;
   if(e.k===DRUMS){explode(s,e,from,api,.09+d*.07);return}
   if(TREE(e.k)&&d>r*.55&&hash(e.i,Math.round(s.time*30))<.5)return;
   fell(s,e,Math.atan2(e.y-y,e.x-x));api.crack(e,KINDS[e.k][1]===2?'timber':'rustle',e.x,e.y);
  })
 }
 function nick(s,x,y,from,api){field(s);around(x,y,1,e=>{if(!e.down&&e.k===DRUMS&&Math.hypot(e.x-x,e.y-y)<.55)explode(s,e,from,api,.05)})}
 function explode(s,e,from,api,delay){fell(s,e,0);(s.clutter.fuse??=[]).push({x:e.x,y:e.y,at:s.time+delay,team:from?.team??2,type:from?.type||'fuel'})}
 function tick(s,api){
  field(s);const fuse=s.clutter.fuse;
  if(fuse?.length)for(let i=0;i<fuse.length;i++){
   const f=fuse[i];if(f.at>s.time)continue;fuse.splice(i--,1);
   for(const u of [...s.units,...s.buildings]){
    if(u.hp<=0||u.type==='gunship')continue;const d=Math.hypot(u.x-f.x,u.y-f.y),r=1.95+(u.kind==='building'?api.size(u)*.4:0);if(d>=r)continue;
    const q=1-d/r;api.damage(u,(u.kind==='building'?90:150)*(.35+.65*q),{type:'fuel',team:f.team,x:f.x,y:f.y});
    if(u.kind==='unit'){const k=q*4.6/Math.sqrt(Motion.mass(u)),a=Math.atan2(u.y-f.y,u.x-f.x);u.shoveX=clamp((u.shoveX||0)+Math.cos(a)*k,-3.4,3.4);u.shoveY=clamp((u.shoveY||0)+Math.sin(a)*k,-3.4,3.4);Arms.scare(s,u,q)}
   }
   api.boom(f.x,f.y);blast(s,f.x,f.y,1.9,{team:f.team,type:f.type},api);
   if(fires.length>7)fires.shift();fires.push({x:f.x,y:f.y,t:s.time});
  }
  // Builders clear the ground they pour concrete on.
  if((s.clutter.sweep=(s.clutter.sweep||0)+1)%30===0)for(const e of items)if(!e.down&&s.blocked[Math.round(e.y)*s.mapSize+Math.round(e.x)])fell(s,e,9);
 }
 function restore(s){owner=null;if(s.clutter&&!valid(s.clutter))s.clutter=null;if(s.clutter)s.clutter.fuse=(Array.isArray(s.clutter.fuse)?s.clutter.fuse:[]).filter(f=>Number.isFinite(f?.x+f?.y+f?.at)&&f.at<s.time+2).slice(0,40)}
 // ---- Pictures -------------------------------------------------------------
 let sheet=null,bodies=null,job=null;
 const load=()=>job??=new Promise(done=>{const im=new Image();im.onerror=()=>done(false);im.onload=()=>{
  sheet=im;
  bodies=im;done(true)};
  im.src=window.__ashfrontAsset('assets/props/brush.webp')});
 function stamp(c,name,im=sheet,k=K){const f=FRAMES[name];if(!f)return;c.drawImage(im,f[0],f[1],f[2],f[3],-f[4]*k,-f[5]*k,f[2]*k,f[3]*k);Optics.sprite(c,im,f[0],f[1],f[2],f[3],-f[4]*k,-f[5]*k,f[2]*k,f[3]*k,'plant')}
 // Crystals: four rendered clusters, sized by what is left in the cell.
 const gemOf=k=>'gem'+'ABCD'[Math.floor(k*4)%4],gemSize=(k,amount)=>clamp(amount/1100,.42,1.08)*(.22+(k*53%1)*.12);
 function gem(c,k,amount){
  const f=sheet&&FRAMES[gemOf(k)];if(!f)return false;if(amount<=0)return true;const q=gemSize(k,amount);
  c.drawImage(sheet,f[0],f[1],f[2],f[3],-f[4]*q,-f[5]*q,f[2]*q,f[3]*q);Optics.sprite(c,sheet,f[0],f[1],f[2],f[3],-f[4]*q,-f[5]*q,f[2]*q,f[3]*q,'crystal');return true
 }
 function gemShade(x,y,k,amount){
  const f=sheet&&FRAMES[gemOf(k)+'-cast'];if(!f||amount<=0)return;const p=iso_(x,y),q=gemSize(k,amount)*2;
  Umbra.cast(p[0],p[1],g=>g.drawImage(sheet,f[0],f[1],f[2],f[3],-f[4]*q,-f[5]*q,f[2]*q,f[3]*q),.85)
 }
 // On green theatres bare and dry plants are drawn as living ones; the list in the save keeps its own kinds.
 const GREEN={treeC:'treeF',treeD:'treeG',bushB:'bushD'},shown=(name,s)=>s.theatre!=='badlands'&&GREEN[name]&&FRAMES[GREEN[name]]?GREEN[name]:name;
 function shade(c,e,s){
  if(!sheet||e.down)return;const f=FRAMES[shown(KINDS[e.k][0],s)+'-cast'];if(!f)return;const p=iso_(e.x,e.y),k=K*2;
  Umbra.cast(p[0],p[1],g=>g.drawImage(sheet,f[0],f[1],f[2],f[3],-f[4]*k,-f[5]*k,f[2]*k,f[3]*k))
 }
 const iso_=(x,y)=>[(x-y)*30,(x+y)*15-H(x,y)];
 let busy=new Set();
 function begin(s,units){busy.clear();for(const u of units)if(u.hp>0)for(let i=0;i<3;i++)busy.add(Math.round(u.x-i)+512*Math.round(u.y-i)+(u.team?0:0))}
 function draw(c,e,s,t,o){
  if(!sheet)return;const kind=KINDS[e.k],tall=kind[1],name=shown(kind[0],s),low=o.quality==='low';
  if(low&&BUSH(e.k)&&e.i&1)return;
  if(!e.down){
   if(tall===2&&TREE(e.k)){
    let sway=o.reduced||low?0:Math.sin(t*1.1+e.x*1.7+e.y)*.011+Math.sin(t*2.7+e.i)*.004;
    if(!low&&!o.reduced)for(const q of shocks){const a=s.time-q.t;if(a<0||a>1.6)continue;const d=Math.hypot(e.x-q.x,e.y-q.y);if(d<5.5)sway+=Math.sin(a*15)*Math.exp(-a*3.2)*.16/(1+d)}
    if(busy.has(Math.round(e.x)+512*Math.round(e.y))||busy.has(Math.round(e.x)-1+512*Math.round(e.y))||busy.has(Math.round(e.x)+512*(Math.round(e.y)-1)))c.globalAlpha*=.5;
    c.transform(1,0,-sway,1,0,0);
   }
   stamp(c,name);return
  }
  if(e.down.a>=9)return;
  const age=Math.max(0,s.time-e.down.t),rest=kind[3];
  if(!tall){
   if(BUSH(e.k)){c.globalAlpha*=.85;c.scale(1.12,.42);stamp(c,name,bodies);return}
   if(rest)stamp(c,rest);else{c.scale(1.08,.6);stamp(c,name)}return
  }
  if(rest)stamp(c,rest);
  // Tip over about the foot: the upright axis swings down to the ground direction, with one short bounce.
  const span=tall===2?.75:.38,q=clamp(age/span),swing=o.reduced?1:q<1?q*q*(1.2-.2*q):1-.055*Math.exp(-(age-span)*7)*Math.abs(Math.sin((age-span)*13)),th=swing*Math.PI*.5;
  const gx=Math.cos(e.down.a),gy=Math.sin(e.down.a),dx=(gx-gy)/1.4142,dy=(gx+gy)*.5/1.4142,len=1.18;
  const ux=Math.sin(th)*dx*len,uy=-Math.cos(th)+Math.sin(th)*dy*len,l=Math.hypot(ux,uy)||1,flat=1-.32*swing;
  if(swing>.4){c.save();c.globalAlpha*=.34*swing;c.fillStyle='#0a0c0a';const L=(FRAMES[name]?.[5]||60)*K*.5;c.beginPath();c.ellipse(ux*L,uy*L+2,L*Math.hypot(dx,dy)*1.05+3,4+(TREE(e.k)?5:0),Math.atan2(uy,ux),0,TAU);c.fill();c.restore()}
  if(rest==='stump'||rest==='polestump')c.translate(0,-3*(1-swing*.4));
  c.transform(-uy/l*flat,ux/l*flat,-ux,-uy,0,0);if(age>14)c.globalAlpha*=.94;stamp(c,name,bodies);
 }
 // Fuel keeps burning on the ground for a while after a dump goes up.
 function flames(c,s,iso,t,o){if(o.quality==='low')return;for(const f of fires){const a=s.time-f.t;if(a<0||a>16)continue;const p=iso(f.x,f.y);if(!o.inFrame(p.x,p.y,60))continue;c.save();c.translate(p.x,p.y);Warpaint.flame(c,t,f.x*7,1.5*clamp((16-a)/6),o.reduced);c.restore();o.light?.(f.x,f.y,8,70*clamp((16-a)/6),'#ff9a45',.34)}}
 return {shade,gem,gemShade,field,trample,blast,nick,tick,restore,load,begin,draw,flames,get ready(){return !!sheet},kinds:KINDS}
})();
