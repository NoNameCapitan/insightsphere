
/* Finish atlases once. Fit faction-specific parts in the local frame of the hull and rotating assemblies. */
window.FieldKit=(()=>{
const skins=new WeakMap(),parts=new Map(),index=(team,faction)=>team===1?1:faction==='spectre'?2:0;
function finish(base,id){
 if(!skins.has(base))skins.set(base,[]);const set=skins.get(base);if(set[id])return set[id];
 const c=document.createElement('canvas');c.width=base.width;c.height=base.height;const g=c.getContext('2d');g.drawImage(base,0,0);
 try{const image=g.getImageData(0,0,c.width,c.height),d=image.data,f=[[1.055,1.09,.89],[.56,.64,.76],[.94,1.16,1.18]][id];
 // Bake a two-texel edge into the atlas once per livery. Do not sample painted
 // alpha as a new neighbour, or the edge will propagate across the whole frame.
 const atlas=base.width===1536,row=c.width*4;
 for(let i=0;i<d.length;i+=4){
  if(!d[i+3]){
   if(atlas&&(d[i-1]>192||d[i+7]>192||d[i+row+3]>192||d[i-row+3]>192||
      d[i-5]>192||d[i+11]>192||d[i+row*2+3]>192||d[i-row*2+3]>192)){
    d[i]=11;d[i+1]=16;d[i+2]=16;d[i+3]=174
   }
   continue
  }let r=d[i],v=d[i+1],b=d[i+2],l=.29*r+.56*v+.15*b;
  if(l<27||Math.max(r,v,b)-Math.min(r,v,b)>65)continue;
  l+=(i>c.width*4&&d[i-c.width*4+1]<v-31?12:0)+(((i*115561)>>>6)%7)-3;
  for(let j=0;j<3;j++)d[i+j]=.21*d[i+j]+.79*l*f[j]
 }g.putImageData(image,0,0)}catch{return set[id]=base}
 return set[id]=c
}
const sizes={tank:[28,18,13],scout:[18,11,10],artillery:[29,19,13],mcv:[36,22,14],harvester:[33,21,14],hover:[24,15,9]};
function draw(ctx,type,team,faction,a,part='body'){
 let id=index(team,faction),n=type==='tank'?64:part==='person'?16:32,i=Math.round((a||0)*n/(2*Math.PI)),key=[type,id,i,part].join();
 let canvas=parts.get(key);
 if(!canvas){canvas=document.createElement('canvas');canvas.width=244;canvas.height=198;
 const g=canvas.getContext('2d');g.setTransform(2,0,0,2,122,142);g.lineJoin='round';g.lineCap='round';
 const [top,rim,side,accent,lens,dim]=[['#8a8c66','#d9d2a2','#57583a','#f7b542','#ceff90','#8e5920'],['#515c66','#abb8bd','#2b303b','#ff4933','#ff8764','#8e221a'],['#a7c7c4','#ecfff2','#496268','#32eee3','#dbffff','#168b8b']][id];
 const ca=Math.cos(i*2*Math.PI/n),sa=Math.sin(i*2*Math.PI/n),sg=ca<0?-1:1,ink='#171e20',pt=([x,y,z])=>[x*ca-y*sa,(x*sa+y*ca)*.6-z];
 function line(color,w,...points){g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(...pt(points[0]));points.slice(1).forEach(v=>g.lineTo(...pt(v)));g.stroke()}
 function polygon(color,...points){g.fillStyle=color;g.beginPath();g.moveTo(...pt(points[0]));points.slice(1).forEach(v=>g.lineTo(...pt(v)));g.closePath();g.fill();g.strokeStyle=ink;g.lineWidth=.48;g.stroke()}
 function box(x,y,z,l,w,h,f=top,s=side){
  let t=Math.min(l/3,w/3,2),A=[[x+t,y,z],[x+l-t,y,z],[x+l,y+t,z],[x+l,y+w-t,z],[x+l-t,y+w,z],[x+t,y+w,z],[x,y+w-t,z],[x,y+t,z]];
  for(let j=0;j<8;j++){const a=A[j],b=A[(j+1)%8];if(pt(a)[0]<pt(b)[0])continue;polygon(s,a,b,[b[0],b[1],z-h],[a[0],a[1],z-h])}
  polygon(f,...A);line(rim,.55,A[7],A[0],A[1]);
 }
 function light(x,y,z,r=1,f=lens){g.fillStyle=f;g.beginPath();g.arc(...pt([x,y,z]),r,0,Math.PI*2);g.fill()}
 function aerial(x,y,z,h){line(ink,.8,[x,y,z],[x-2,y,z+h]);light(x-2,y,z+h,.72,accent)}
 if(part==='person'){box(-3,-2.8,22,6,5.6,2.8,id===1?side:top);line(accent,1.3,[2.7,-2,20.5],[2.7,2,20.5],[-1,sg*2.6,20.5]);box(-2,sg*4-1.6,16.6,3,3,2,accent,dim);
  if(type==='engineer'){box(-5,-3,17,3,6,6,top,dim);aerial(-4,1,17,10)}
  if(type==='rocket')box(-6,-sg*4-1,21,9,2.4,3,side,ink)
 }else if(part==='turret'){
  const k=type==='scout'?.68:type==='hover'?.86:1;g.scale(k,k);
  box(-8,sg*7-2,24,10,4,4,top,side);line(accent,1.45,[-7,sg*9,22.6],[1,sg*9,22.6]);
  if(id===1){polygon(side,[-6,sg*6,24],[-14,sg*11,30],[2,sg*9,23]);line(accent,1,[-14,sg*11,30],[2,sg*9,23])}
  else if(id===2){box(-6,-4,28,5,8,3,top,dim);line(lens,1.5,[-1,-3,26],[-1,3,26])}
  else aerial(-7,sg*6,24,13);
  box(2,sg*4-1.7,25,4,3.4,2,side,ink);light(6,sg*4,24,1.1);
 }else if(sizes[type]){
  let [l,w,z]=sizes[type],y=sg*w,b=[5,3,2][id],gap=(1.73*l)/b;
  for(let j=0;j<b;j++){
   let x=-.88*l+j*gap,end=x+gap-.7;
   polygon(side,[x,y,z],[end,y,z],[end-1,y,z-5],[x+2,y,z-5]);box(x,y-(sg>0?4:1),z+1,end-x,5,2,top);
   line(j===b-2?accent:rim,j===b-2?1.8:.5,[x+1,y,z-1.6],[end-1,y,z-1.6]);light(x+2,y,z-3.6,.45,rim)
  }
  for(const t of [-1,1]){
   y=t*(w-4);
   if(id===1){polygon(side,[-l*.91,y,z],[-l*1.13,y+t*4,z+10],[-l*.35,y,z]);line(accent,1.45,[-l*1.13,y+t*4,z+10],[-l*.35,y,z])}
   if(id===2)line(accent,1.7,[-l*.72,y,z+2],[l*.74,y,z+2]);
   if(id===0)box(.54*l,y-2,z+1.5,4,4,1,accent,dim);
   if(sa>0){box(l*.88,y-1.5,z-1,2.5,3,2,ink,side);light(.88*l+2.5,y,z-2,1.12)}
   if(type==='hover')light(-l,y,z-3,2.2,accent)
  }
  if(type==='scout')aerial(-12,-4,z+2,17);
  if(type==='mcv'||type==='harvester'){box(-24,-10,31,15,20,4);for(let x=-22;x<-10;x+=2)line(ink,.94,[x,-8,31.1],[x,8,31.1]);line(accent,2,[-25,sg*13,29],[1,sg*13,29]);aerial(1,-10,28,12)}
 }else if(type==='mech'||type==='gunship'){
  const mech=type==='mech',h=mech?39:9;
  for(const t of [-1,1]){let y=t*(mech?11:18);box(-7,y-4,h,14,8,5);line(accent,2,[-4,y+4*t,h-2],[4,y+4*t,h-2]);light(7,y,h-2,1.1);if(id===1)polygon(dim,[-8,y,h+6],[-6,y,h],[3,y,h])}
  if(mech)aerial(-5,7,h,12)
 }
 if(parts.size>=350)parts.delete(parts.keys().next().value);parts.set(key,canvas)}
 ctx.drawImage(canvas,-61,-71,122,99)
}
return {index,finish,draw}
})();

