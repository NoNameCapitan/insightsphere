
/* Ground elevation in projected pixels. One bounded height field for rendering, cursor, sight, movement and impacts. */
(()=>{
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),sat=n=>clamp(n,0,1);
let n=0,g=null;
const routes=[
 [[14,34],[14,56],[12,84],[28,78],[48,71],[56,73],[67,60],[70,35]],
 [[28,78],[39,90],[54,84],[68,84],[84,75],[94,60],[90,47],[92,23],[73,11]],
 [[48,71],[56,78],[68,84]],[[39,90],[46,81],[48,71]],
 [[52,49],[61,47],[76,34],[92,23]],[[61,47],[75,50],[90,47]],
 [[56,73],[69,73],[84,75]],[[67,60],[75,68],[84,75]],[[68,84],[82,92],[94,88],[94,60]],
 [[35,55],[45,61],[56,73]],[[73,42],[77,66],[69,73]]
];
const hills=[[19,28,9,8,50],[31,18,11,8,44],[23,44,9,13,54],[38,36,10,11,46],[54,23,11,9,54],[59,45,9,13,54],[69,18,11,11,63],[84,31,12,12,67],[94,52,12,10,57],[69,60,13,11,65],[84,75,11,10,62],[56,85,9,12,49],[39,90,11,10,63],[28,72,10,12,57],[14,56,11,11,61],[11,14,11,12,63],[40,62,9,13,47],[73,95,11,10,59],[92,92,10,12,58]];
function build(s){
 n=s.mapSize;g=null;if(n<104&&!s.mission?.watch)return;
 g=new Float32Array(n*n);const style=['foundry','badlands','floodplain'].indexOf(s.theatre);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let v=0;for(const [a,b,w,h,cap]of hills){
   const i=x-a+Math.sin(y*.42+style)*.83,j=y-b+Math.cos(x*.41+style)*.81;
   v=Math.max(v,cap*sat((1.17-Math.hypot(i/w,j/h))*1.42))
  }
  const f=sat((Math.min(x,y,n-1-x,n-1-y)-1)/7);
  g[y*n+x]=Math.max(0,(v+3+Math.sin(x*.76+y*.23)*1.6+Math.cos(y*.53-x*.3)*1.9)*f*f*(3-2*f)*(style===2?.76:1))
 }
 for(let pass=0;pass<3;pass++)for(const sign of [1,-1])for(let j=0;j<n*n;j++){
  const i=sign===1?j:n*n-1-j,x=i%n,y=i/n|0;
  for(const d of [sign,sign*n])if((Math.abs(d)===1?x:y)+sign>=0&&(Math.abs(d)===1?x:y)+sign<n)g[i]=Math.min(g[i],g[i+d]+8.4)
 }
}
function height(x,y){
 if(!g||x<=0||y<=0||x>=n-1||y>=n-1)return 0;
 const a=x|0,b=y|0,i=b*n+a,k=x-a,l=y-b;
 return (g[i]*(1-k)+g[i+1]*k)*(1-l)+(g[i+n]*(1-k)+g[i+n+1]*k)*l
}
function inv(px,py){
 let x=px/60+py/30,y=py/30-px/60;if(!g)return {x,y};
 let lo=0,hi=3;for(let i=0;i<15;i++){let m=(lo+hi)/2;if(height(x+m,y+m)>m*30)lo=m;else hi=m}return {x:x+lo,y:y+lo}
}
function plan(s,hash){
 build(s);if(!g)return;
 for(let y=3;y<n-3;y++)for(let x=3;x<n-3;x++){
  if(x<76&&y<56)continue;
  const i=y*n+x,h=height(x,y),r=hash(x,y,93),wet=s.theatre==='floodplain'&&Math.abs(y-82-4*Math.sin(x*.17))<2.8;
  if(wet||h<9&&s.theatre==='badlands')s.surfaces[i]=1;
  if(wet&&r>.61||h>22&&h<34&&(Math.sin(x*.29+y*.08)+Math.sin(y*.38)>-.2)&&r>.13)s.tiles[i]=1
 }
 for(const r of routes)ScorchTheatre.road(s,r,1.8);
 for(const [a,b]of [[45,72],[54,61],[54,39],[73,85],[89,59],[34,83],[22,60],[85,13],[78,41],[84,89],[21,92]]){
  for(let x=a-3;x<=a+3;x++)for(let y=b-3;y<=b+3;y++){
   const k=hash(x,y,733),i=y*n+x;
   if(Math.hypot(x-a,y-b)>2.4+k||k<.18||s.surfaces[i]===2||s.resource[i])continue;
   s.tiles[i]=0;s.resource[i]=900+k*720;s.crystals.push({x,y,k})
  }
 }
}
function roads(c){
 if(!g||n<104)return;c.save();c.transform(30,15,-30,15,0,0);c.lineCap='round';c.lineJoin='round';
 for(const r of routes){
  c.beginPath();for(const p of r)c.lineTo(...p);
  for(const [width,color] of [[3.26,'#14181150'],[2.68,'#aea07a75'],[2.5,'#343938'],[2.24,'#50504a'],[1.86,'#3e423f'],[1.42,'#292e2b60'],[1.08,'#454846']]){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  c.setLineDash([.7,1.2]);c.lineWidth=.066;c.strokeStyle='#e7c6757d';c.stroke();c.setLineDash([]);
 }
 for(const r of routes)for(let k=1;k<r.length;k++){
  const [x,y]=r[k-1],[u,v]=r[k],len=Math.hypot(u-x,v-y);
  c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));let seed=(x*987+y*37)|0;const roll=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let j=0;j<len*22;j++){const e=j%3===0,p=roll()*len,q=(roll()-.5)*(e?3.65:2.5);c.fillStyle=roll()<.51?'#b0997242':'#100f1245';c.fillRect(p,q,roll()*(e?.16:.59)+.026,.018+roll()*.085)}
  for(let j=2;j<len;j+=3.5){c.beginPath();c.moveTo(j,-1.2);c.lineTo(j+.06,-.25);c.lineTo(j,.4);c.lineTo(j+.03,1.19);c.strokeStyle='#13181570';c.lineWidth=.037;c.stroke()}
  for(let j=1.5;j<len-1;j+=5.6)if(height(x+(u-x)*j/len,y+(v-y)*j/len)>27)for(let h=0;h<3;h++){
   c.beginPath();c.moveTo(j+.22*h,-1);c.lineTo(j+.22*h+.13,-.84);c.lineTo(j+.22*h,-.68);c.strokeStyle='#ecbd67b8';c.lineWidth=.063;c.stroke()}
  c.restore()
 }
 for(const off of [-.58,.58]){
  c.beginPath();for(const [x,y]of [[7,80],[28,80],[42,92],[53,87],[68,86],[87,78],[98,62]])c.lineTo(x,y+off);
  for(const [w,col,dash]of [[1.03,'#211e1966',[.18,.37]],[.2,'#1b1e1b',[]],[.075,'#baa989',[]]]){c.strokeStyle=col;c.setLineDash(dash);c.lineWidth=w;c.stroke()}
 }
 c.restore();Yard.paint(c,routes)
}
// Vertical displacement in horizontal strips, with terrain-normal lighting and cliff strata.
// Terrain projection. Compute each shared vertex once. Read only the visible width of each band.
function bake(c,ox,oy){
 if(!g)return;
 const w=c.canvas.width,h=c.canvas.height,B=128,cols=Math.ceil(w/10)+1;
 let upper=new Float32Array(cols),lower=new Float32Array(cols);
 function row(y,z){
  const cy=(y-oy)/30;
  for(let q=0;q<cols;q++){
   const dx=(q*10-ox)/60,a=dx+cy,b=cy-dx;
   let v=0;
   for(let j=0;j<7;j++){let next=height(a+v/30,b+v/30);if(Math.abs(next-v)<.001){v=next;break}v=next}
   z[q]=v
  }
 }
 const sine=new Float32Array(8192),rad=sine.length/(2*Math.PI);
 for(let i=0;i<sine.length;i++)sine[i]=Math.sin(i/rad);
 row(0,upper);
 for(let top=0;top<h;top+=B){
  const rows=Math.min(B,h-top),extent=Math.min(top+rows+120,h-top+120)*2+10;
  const left=Math.max(0,Math.floor((ox-extent)/10)*10),right=Math.min(w,Math.ceil((ox+extent)/10)*10);
  const width=right-left,stride=width*4;
  const raw=c.getImageData(left,top,width,rows+84),out=c.createImageData(width,rows),src=raw.data,dst=out.data;
  dst.set(src.subarray(0,dst.length));
  for(let by=0;by<rows;by+=8){
   const sy=top+by,limit=Math.min(sy+120,h-sy+120)*2;
   row(sy+8,lower);
   for(let bx=left;bx<right;bx+=10){
    if(Math.abs(bx-ox)>limit)continue;
    const q=bx/10,a=upper[q],b=upper[q+1],e=lower[q],f=lower[q+1];
    const ds=(f-b-e+a)*.0125;
    // Interpolate the western ridge shadow over this cached terrain block.
    const at=t=>upper[clamp(t,0,cols-1)],shade=t=>clamp((Math.max(at(t-3),at(t-6)-3,at(t-9)-8)-at(t)-2)*.017,0,.31);
    // Crests catch light, the foot of a slope loses it.
    const bend=clamp((2*a-at(q-3)-at(q+3))*.0085,-.11,.13);
    const ob=shade(q),os=(shade(q+1)-ob)*.1;
    for(let j=0;j<8&&j+by<rows;j++){
     let z=a+(e-a)*j/8,step=(b+(f-b)*j/8-z)*.1,slope=(e-a)*.125,idx=(by+j)*stride+(bx-left)*4;
     for(let k=0;k<10&&bx+k<right;k++,z+=step,slope+=ds,idx+=4){
      const iz=z|0,o=idx+iz*stride,t=z-iz,face=(slope+.92*step)/(1+Math.max(-.45,slope));
      const ripple=sine[((z*1.45+(bx+k)*.025)*rad)&8191]*.13+sine[(z*.55*rad)&8191]*.1;
      const band=z*.0667,near=Math.abs(band-Math.round(band)),line=z>7&&near<.055?(.055-near)*1.9:0;
      const light=clamp(.90+z*.0046+bend-line-ob-os*k+face*1.42+Math.min(.35,Math.abs(face))*ripple,.36,1.56),warm=z*.0011;
      const lo=(1-t)*light,hi=t*light,v=o+stride;
      dst[idx]=(src[o]*lo+src[v]*hi)*(.985+warm);
      dst[idx+1]=src[o+1]*lo+src[v+1]*hi;
      dst[idx+2]=(src[o+2]*lo+src[v+2]*hi)*(1.03-warm)+Math.max(0,1-light)*17
     }
    }
   }
   const swap=lower;lower=upper;upper=swap
  }
  c.putImageData(out,left,top)
 }
}
function cost(a,b,s){return g?1+Math.max(0,g[b]-g[a])*.034+(s.surfaces[b]===2?0:s.surfaces[b]===1?.35:.12):1}
function grade(u,x,y){if(u.type==='hover'||u.type==='gunship')return 0;let k=.55/(Math.hypot(x,y)||1);return clamp((height(u.x+x*k,u.y+y*k)-height(u.x-x*k,u.y-y*k))/11,-1,1)}
function pose(c,u){if(g&&AshDynamics.mass(u.type)&&!['gunship','hover'].includes(u.type))c.transform(1,(height(u.x-.45,u.y+.45)-height(u.x+.45,u.y-.45))*.016,0,1,0,0)}
function flight(p,t){const a=height(p.sx,p.sy)+(p.startHeight||24),b=height(p.tx,p.ty)+(p.endHeight||12);return a+(b-a)*t+4*t*(1-t)*(p.type==='shell'?clamp(p.total**2*52,22,104):p.type==='rocket'?11:3)}
const damping=new Map();
function drift(u,dt,free){
 if(!u.shoveX&&!u.shoveY)return;const x=u.x+dt*u.shoveX,y=u.y+dt*u.shoveY,r=Math.round;
 if(free(r(x),r(y))&&free(r(x),r(u.y))&&free(r(u.x),r(y))&&!u.braced){u.x=x;u.y=y}
 const exponent=-8*dt*Math.max(.65,u.groundGrip||1);
 let k=damping.get(exponent);
 if(k===undefined){k=Math.exp(exponent);if(damping.size>=64)damping.clear();damping.set(exponent,k)}
 u.shoveX*=k;u.shoveY*=k;if(u.shoveX*u.shoveX+u.shoveY*u.shoveY<.0004)u.shoveX=u.shoveY=0
}
window.Ridge={build,plan,height,inv,roads,bake,cost,grade,pose,drift,flight}
})();

