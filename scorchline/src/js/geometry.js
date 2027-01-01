/* SCORCHLINE / Procedural geometry. Meshes are grown from a seed at run time, never loaded:
   chiselled boulders, mineral prisms, broken slabs, girders and bricks, blades of grass, stones, flying plate.
   Still things pass once through a small software rasteriser that writes colour and surface (normal, polish),
   so they work on every quality level. Moving and countless things are instanced on the GPU. */
window.Geometry=(()=>{
 'use strict';
 const TAU=Math.PI*2,sat=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k;
 const SX=.6,SZ=.8,SUN=[-.655,-.31,.69];// Model space: x right, y toward the viewer, z up.
 function rnd(seed){let s=(seed*2654435761>>>0)||1;return()=>{s=Math.imul(s^(s>>>15),2246822507);s=Math.imul(s^(s>>>13),3266489909);s^=s>>>16;return(s>>>0)/4294967296}}
 const TAB=new Float32Array(4096);{const r=rnd(90210);for(let i=0;i<4096;i++)TAB[i]=r()}
 const cellAt=(x,y,z)=>TAB[(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))>>>7&4095];
 function noise(x,y,z){
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);let u=x-a,v=y-b,w=z-c;u*=u*(3-2*u);v*=v*(3-2*v);w*=w*(3-2*w);
  const l=(p,q,k)=>p+(q-p)*k;return l(l(l(cellAt(a,b,c),cellAt(a+1,b,c),u),l(cellAt(a,b+1,c),cellAt(a+1,b+1,c),u),v),l(l(cellAt(a,b,c+1),cellAt(a+1,b,c+1),u),l(cellAt(a,b+1,c+1),cellAt(a+1,b+1,c+1),u),v),w)
 }
 const unit=v=>{const l=Math.hypot(...v)||1;return [v[0]/l,v[1]/l,v[2]/l]},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

 // ---- Generators ------------------------------------------------------------
 const spheres=[];
 function sphere(level){
  if(spheres[level])return spheres[level];
  if(!level){const t=(1+Math.sqrt(5))/2,v=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(unit);
   return spheres[0]={v,f:[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]}}
  const p=sphere(level-1),v=p.v.slice(),f=[],seen=new Map(),mid=(a,b)=>{const k=a<b?a*65536+b:b*65536+a;let i=seen.get(k);if(i===undefined){i=v.length;v.push(unit([v[a][0]+v[b][0],v[a][1]+v[b][1],v[a][2]+v[b][2]]));seen.set(k,i)}return i};
  for(const [a,b,c]of p.f){const d=mid(a,b),e=mid(b,c),g=mid(c,a);f.push([a,d,g],[b,e,d],[c,g,e],[d,e,g])}return spheres[level]={v,f}
 }
 // Indexed solid -> triangle soup: nine numbers of place, nine of normal, one material each.
 function soup(){return {p:[],n:[],m:[]}}
 function add(s,v,f,mat,smooth=0){
  const face=f.map(([a,b,c])=>{const A=v[a],B=v[b],C=v[c];return cross([B[0]-A[0],B[1]-A[1],B[2]-A[2]],[C[0]-A[0],C[1]-A[1],C[2]-A[2]])});
  let vn=null;if(smooth){vn=v.map(()=>[0,0,0]);f.forEach((t,i)=>{for(const q of t)for(let k=0;k<3;k++)vn[q][k]+=face[i][k]});vn=vn.map(unit)}
  f.forEach((t,i)=>{const n=unit(face[i]);for(const q of t){s.p.push(v[q][0],v[q][1],v[q][2]);const w=vn?unit([mix(n[0],vn[q][0],smooth),mix(n[1],vn[q][1],smooth),mix(n[2],vn[q][2],smooth)]):n;s.n.push(w[0],w[1],w[2])}s.m.push(mat)})
 }
 // A ball of stone cut by random planes, then weathered. Planes give the flat faces and hard breaks of real rock.
 function boulder(s,r,x,y,sx,sy,sz,level,mat=0,cuts=9,lift=.42){
  const b=sphere(level),planes=[];for(let i=0;i<cuts;i++){const a=r()*TAU,z=r()*1.5-.45,q=Math.sqrt(Math.max(0,1-Math.min(1,z*z)));planes.push([Math.cos(a)*q,Math.sin(a)*q,z,.52+r()*.34])}planes.push([(r()-.5)*.5,(r()-.5)*.5,1,.6+r()*.25]);
  const ph=r()*50,yaw=r()*TAU,ca=Math.cos(yaw),sa=Math.sin(yaw);
  const v=b.v.map(p=>{let [a,c,e]=p;for(const q of planes){const l=Math.hypot(q[0],q[1],q[2]),d=(a*q[0]+c*q[1]+e*q[2])/l-q[3];if(d>0){a-=q[0]/l*d;c-=q[1]/l*d;e-=q[2]/l*d}}
   const n=(noise(a*2.6+ph,c*2.6,e*2.6)-.5)*.17+(noise(a*7+ph,c*7,e*7)-.5)*.065;a*=1+n;c*=1+n;e*=1+n;
   const X=a*sx,Y=c*sy;return [x+X*ca-Y*sa,y+X*sa+Y*ca,Math.max(-1,(e+lift)*sz)]});
  add(s,v,b.f,mat,.45)
 }
 // Mineral: hexagonal prism with an uneven pyramid, leaning out of the ground.
 function prism(s,x,y,yaw,tilt,radius,length,r,mat=1){
  const ax=[Math.cos(yaw)*Math.sin(tilt),Math.sin(yaw)*Math.sin(tilt),Math.cos(tilt)],u=unit(cross(ax,[.31,.77,.2])),w=cross(ax,u),n=6,v=[],f=[],spin=r()*TAU;
  const ring=(t,k)=>{for(let i=0;i<n;i++){const a=spin+i/n*TAU,q=radius*k*(1+.18*Math.sin(i*2.4+spin));v.push([0,1,2].map(j=>[x,y,-2][j]+ax[j]*t+u[j]*Math.cos(a)*q+w[j]*Math.sin(a)*q))}};
  ring(0,.86);ring(length*(.66+r()*.12),1);const off=(r()-.5)*radius*.8,o2=(r()-.5)*radius*.8;v.push([0,1,2].map(j=>[x,y,-2][j]+ax[j]*length+u[j]*off+w[j]*o2));
  for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n+j],[i,n+j,n+i],[n+i,n+j,2*n])}
  // Winding depends on the frame of the axis: keep every face turned outward.
  const c=[0,1,2].map(j=>[x,y,-2][j]+ax[j]*length*.45);for(const t of f){const [a,b,d]=t.map(i=>v[i]),q=cross([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[d[0]-a[0],d[1]-a[1],d[2]-a[2]]);if(dot(q,[a[0]-c[0],a[1]-c[1],a[2]-c[2]])<0)t.reverse()}
  add(s,v,f,mat)
 }
 function box(s,r,c,h,yaw,pitch,roll,mat,chip=.12){
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll),v=[];
  for(let i=0;i<8;i++){let a=(i&1?1:-1)*h[0]*(1-r()*chip),b=(i&2?1:-1)*h[1]*(1-r()*chip),e=(i&4?1:-1)*h[2]*(1-r()*chip*.5);[b,e]=[b*cr-e*sr,b*sr+e*cr];[a,e]=[a*cp-e*sp,a*sp+e*cp];v.push([c[0]+a*cy-b*sy,c[1]+a*sy+b*cy,c[2]+e])}
  add(s,v,[[0,2,3],[0,3,1],[4,5,7],[4,7,6],[0,1,5],[0,5,4],[2,6,7],[2,7,3],[0,4,6],[0,6,2],[1,3,7],[1,7,5]],mat)
 }
 function girder(s,r,c,len,yaw,pitch,mat=4,k=1){for(const [o,b,e]of [[-1.5,1.35,.32],[0,.3,1.4],[1.5,1.35,.32]])box(s,()=>.5,[c[0]-Math.sin(pitch)*Math.cos(yaw)*o*k,c[1]-Math.sin(pitch)*Math.sin(yaw)*o*k,c[2]+Math.cos(pitch)*o*k],[len,b*k,e*k],yaw,pitch,0,mat,0)}

 // ---- Baking ----------------------------------------------------------------
 // paint(p, n, mat, out) fills out with r, g, b, surface code and bends n in place.
 function bake(s,paint,scale=2.4,margin=5){
  const q=scale*2,tri=s.m.length;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;const P=s.p,S=new Float32Array(P.length/3*2);
  for(let i=0,j=0;i<P.length;i+=3,j+=2){const x=P[i],y=P[i+1]*SX-P[i+2]*SZ,u=P[i]+.711*Math.max(0,P[i+2]),v=(P[i+1]-.445*Math.max(0,P[i+2]))*SX;S[j]=x;S[j+1]=y;x0=Math.min(x0,x,u);x1=Math.max(x1,x,u);y0=Math.min(y0,y,v);y1=Math.max(y1,y,v)}
  x0-=margin;y0-=margin;x1+=margin;y1+=margin;const w=Math.ceil((x1-x0)*scale)*2,h=Math.ceil((y1-y0)*scale)*2,N=w*h,Z=new Float32Array(N).fill(-1e9),who=new Int32Array(N).fill(-1),B=new Float32Array(N*2);
  // Turned-away faces are skipped, nearest one wins.
  for(let t=0;t<tri;t++){
   const i=t*6,ax=(S[i]-x0)*q,ay=(S[i+1]-y0)*q,bx=(S[i+2]-x0)*q,by=(S[i+3]-y0)*q,cx=(S[i+4]-x0)*q,cy=(S[i+5]-y0)*q,area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(area>=-1e-4&&area<=1e-4)continue;
   const k=t*9,da=P[k+1]*SZ+P[k+2]*SX,db=P[k+4]*SZ+P[k+5]*SX,dc=P[k+7]*SZ+P[k+8]*SX;
   const lx=Math.max(0,Math.floor(Math.min(ax,bx,cx))),hx=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx))),ly=Math.max(0,Math.floor(Math.min(ay,by,cy))),hy=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
   for(let y=ly;y<=hy;y++)for(let x=lx;x<=hx;x++){const X=x+.5,Y=y+.5,u=((cx-bx)*(Y-by)-(cy-by)*(X-bx))/area,v=((ax-cx)*(Y-cy)-(ay-cy)*(X-cx))/area,g=1-u-v;if(u<-.001||v<-.001||g<-.001)continue;const d=u*da+v*db+g*dc,o=y*w+x;if(d>Z[o]){Z[o]=d;who[o]=t;B[o*2]=u;B[o*2+1]=v}}
  }
  const W=w>>1,H=h>>1,col=new Float32Array(W*H*4),srf=new Float32Array(W*H*4),p=[0,0,0],n=[0,0,0],out=[0,0,0,0],R=Math.max(2,Math.round(q*1.7)),near=[[R,0],[-R,0],[0,R],[0,-R],[R*.7|0,R*.7|0],[-R*.7|0,R*.7|0]];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const o=y*w+x,t=who[o];if(t<0)continue;const k=t*9,u=B[o*2],v=B[o*2+1],g=1-u-v,Q=s.n;for(let j=0;j<3;j++){p[j]=P[k+j]*u+P[k+3+j]*v+P[k+6+j]*g;n[j]=Q[k+j]*u+Q[k+3+j]*v+Q[k+6+j]*g}if(p[2]<-.2)continue;
   paint(p,n,s.m[t],out);const l=Math.hypot(n[0],n[1],n[2])||1;n[0]/=l;n[1]/=l;n[2]/=l;
   // Crevices from the depth picture, contact shade near the soil.
   let ao=0;for(const [a,b]of near){const X=x+a,Y=y+b;if(X<0||Y<0||X>=w||Y>=h)continue;const d=Z[Y*w+X]-Z[o];if(d>.6)ao+=Math.min(1,(d-.6)/5)}ao=(1-ao/near.length*.72)*(.62+.38*sat(p[2]/7));
   const nl=Math.max(0,dot(n,SUN)),light=(.33+.13*n[2]+.05*n[1])*ao+.86*nl*(.35+.65*ao),I=((y>>1)*W+(x>>1))*4;
   col[I]+=out[0]*light;col[I+1]+=out[1]*light;col[I+2]+=out[2]*light;col[I+3]++;srf[I]+=n[0];srf[I+1]+=SZ*n[2]-SX*n[1];srf[I+2]+=out[3];srf[I+3]++
  }
  // Shadow: the same mesh laid flat along the light.
  const shade=new Float32Array(W*H);for(let t=0;t<tri;t++){const k=t*9,X=[],Y=[];for(let j=0;j<9;j+=3){const z=Math.max(0,P[k+j+2]);X.push((P[k+j]+.711*z-x0)*scale);Y.push(((P[k+j+1]-.445*z)*SX-y0)*scale)}
   const area=(X[1]-X[0])*(Y[2]-Y[0])-(Y[1]-Y[0])*(X[2]-X[0]);if(Math.abs(area)<1e-4)continue;for(let y=Math.max(0,Math.floor(Math.min(...Y)));y<=Math.min(H-1,Math.max(...Y));y++)for(let x=Math.max(0,Math.floor(Math.min(...X)));x<=Math.min(W-1,Math.max(...X));x++){const a=((X[2]-X[1])*(y+.5-Y[1])-(Y[2]-Y[1])*(x+.5-X[1]))/area,b=((X[0]-X[2])*(y+.5-Y[2])-(Y[0]-Y[2])*(x+.5-X[2]))/area;if(a>=0&&b>=0&&a+b<=1)shade[y*W+x]=1}}
  let soft=shade;for(let pass=0;pass<3;pass++){const m=new Float32Array(W*H);for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const o=y*W+x;m[o]=(soft[o]*2+soft[o-1]+soft[o+1]+soft[o-W]+soft[o+W])/6}soft=m}
  const make=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c},im=make(),sf=make(),g=im.getContext('2d'),a=g.createImageData(W,H),b=g.createImageData(W,H);
  for(let i=0;i<W*H;i++){const o=i*4,k=col[o+3],cover=k/4,sh=soft[i]*.5,al=cover+sh*(1-cover);if(al<=0)continue;for(let j=0;j<3;j++)a.data[o+j]=(k?col[o+j]/k*cover:0)/al+[9,9,11][j]*sh*(1-cover)/al;a.data[o+3]=al*255;
   if(k){const l=Math.max(1,Math.hypot(srf[o],srf[o+1])/k);b.data[o]=srf[o]/k/l*127.5+128;b.data[o+1]=srf[o+1]/k/l*127.5+128;b.data[o+2]=srf[o+2]/k*255;b.data[o+3]=cover>.45?255:0}}
  g.putImageData(a,0,0);sf.getContext('2d').putImageData(b,0,0);im.surface=sf;return {im,ox:-x0,oy:-y0,k:1/scale}
 }
 function put(c,b,s=1,flip=false,gloss='stone'){if(flip){c.save();c.scale(-1,1)}const k=b.k*s;c.drawImage(b.im,-b.ox*s,-b.oy*s,b.im.width*k,b.im.height*k);window.Optics?.sprite(c,b.im,0,0,b.im.width,b.im.height,-b.ox*s,-b.oy*s,b.im.width*k,b.im.height*k,gloss);if(flip)c.restore()}

 // ---- Rocks -----------------------------------------------------------------
 const STONE={foundry:[[138,128,110],[92,92,62],.35],badlands:[[158,108,74],[176,128,84],.05],floodplain:[[124,126,114],[74,92,46],.75],ash:[[122,119,113],[92,92,78],.12],dust:[[146,127,100],[120,112,66],.3]};
 STONE.rain=STONE.floodplain;STONE.amber=STONE.badlands;STONE.furnace=STONE.ash;
 const RUBBLE=[[124,117,104],[142,92,66],[98,96,92],[74,52,38],[92,84,76]];
 function weather(look){
  const [base,moss,green]=look;return (p,n,mat,o)=>{
   if(mat===1){gemstone(p,n,o);return}
   const x=p[0],y=p[1],z=p[2];let r=base[0],g=base[1],b=base[2],rough=.30;
   if(mat>1){const c=RUBBLE[mat-2]||RUBBLE[0];r=c[0];g=c[1];b=c[2]}
   const big=noise(x*.13,y*.13,z*.13),mid=noise(x*.42+9,y*.42,z*.42),fine=noise(x*1.3,y*1.3,z*1.3+5),seam=noise(x*.09+4,y*.09,z*.52+big*2.4);
   let l=.72+big*.34+(mid-.5)*.34+(fine-.5)*.24;if(mat===0){const crack=Math.abs(noise(x*.2+31,y*.2,z*.16)-.5);l*=(.82+.3*seam)*(crack<.035?.55+crack*12:1)}
   // Bump: difference of the same noise a little further along each axis.
   const e=.35,f=.85;n[0]-=(noise(x*1.3+e,y*1.3,z*1.3+5)-fine)*f+(noise(x*.42+9+.2,y*.42,z*.42)-mid)*1.1;n[1]-=(noise(x*1.3,y*1.3+e,z*1.3+5)-fine)*f;n[2]-=(noise(x*1.3,y*1.3,z*1.3+5+e)-fine)*f;
   if(mat===0){
    const up=sat((n[2]-.45)*2.2),dust=up*.36*sat(.4+big);r=mix(r*l,r*1.18+10,dust);g=mix(g*l,g*1.15+9,dust);b=mix(b*l,b*1.08+6,dust);
    const m=sat((noise(x*.21+17,y*.21,z*.3)-.62+green*.24)*6)*up*green*1.25;if(m>0){const q=.7+fine*.7;r=mix(r,moss[0]*q,m);g=mix(g,moss[1]*q,m);b=mix(b,moss[2]*q,m);rough=mix(rough,.42,m)}
    const wet=sat(1-z/6)*.35;r*=1-wet;g*=1-wet;b*=1-wet*.9
   }else{const soot=.45+.55*sat(noise(x*.1+60,y*.1,z*.2)*1.8-.25);r*=l*soot;g*=l*soot;b*=l*soot;if(mat===6)rough=.62}
   o[0]=r;o[1]=g;o[2]=b;o[3]=rough
  }
 }
 function gemstone(p,n,o){
  // Light seems to enter at the root and leave at the edges of the prism.
  const z=p[2],q=noise(p[0]*.35,p[1]*.35,z*.16+3),vein=Math.abs(noise(p[0]*.24+8,p[1]*.24,z*.1)-.5),core=sat(1-z/19)*.75+sat(.09-vein)*7*.5,f=.55+q*.8;
  o[0]=(24+core*96)*f;o[1]=(128+core*120)*f;o[2]=(74+core*8)*f;o[3]=core>.62?.985:.80
 }
 const banks=new Map(),ROCKS=16;
 function boulders(name,i){
  name={rain:'floodplain',amber:'badlands',furnace:'ash'}[name]||name;const key=name+i;let b=banks.get(key);if(b)return b;const r=rnd(i*131+17+name.length*977),s=soup(),form=i%4,big=form===3?1.15:1;
  // Four habits: broad outcrop, stacked slabs, upright shard, loose heap.
  if(form===0){boulder(s,r,-5,-1,17,12,11,4);boulder(s,r,10,3,10,8,9,3);boulder(s,r,-3,9,7,6,5,3)}
  else if(form===1){boulder(s,r,-2,0,20,13,8,4,0,12);boulder(s,r,1,-3,14,10,15,4,0,10,.55);boulder(s,r,14,6,7,5,6,3)}
  else if(form===2){boulder(s,r,-2,-3,10,9,21,4,0,11,.5);boulder(s,r,9,1,8,8,13,3,0,9,.5);boulder(s,r,-11,4,9,7,8,3);boulder(s,r,4,9,7,5,5,3)}
  else{boulder(s,r,-8,-3,11,9,12,3);boulder(s,r,7,-2,12,9,10,3);boulder(s,r,0,6,10,8,8,3);boulder(s,r,15,6,6,5,5,3)}
  for(let k=0;k<9;k++){const a=r()*TAU,d=15+r()*12,q=1.6+r()*r()*4;boulder(s,r,Math.cos(a)*d*1.15,Math.sin(a)*d*.95,q*1.2,q,q*.9,2,0,6)}
  b=bake(s,weather(STONE[name]||STONE.dust),2.2);banks.set(key,b);return b
 }
 // Rocks of one map share a theatre; half of them are mirrored, which would flip the light, so only size varies.
 function rock(c,k,look){const i=Math.floor(k*ROCKS)%ROCKS;put(c,boulders(STONE[look]?look:'dust',i),.86+(k*97%1)*.3);return true}
 const gems=[],GEMS=14;
 function gem(c,k,amount){
  if(amount<=0)return false;const i=Math.floor(k*GEMS)%GEMS;let b=gems[i];
  if(!b){const r=rnd(i*57+901),s=soup(),n=5+Math.floor(r()*4),low=i%4===3,twin=i%3===1;prism(s,twin?-3:0,-1,r()*TAU,.06+r()*.3,(low?3:3.9)+r()*1.6,(low?14:23)+r()*11,r);if(twin)prism(s,4.4,1.5,r()*TAU,.12+r()*.3,3.1+r()*1.3,17+r()*11,r);
   for(let j=0;j<n;j++){const a=j/n*TAU+r()*.7,d=4.5+r()*5;prism(s,Math.cos(a)*d,Math.sin(a)*d*.9,a,.3+r()*.42,1.8+r()*2.1,10+r()*13,r)}
   for(let j=0;j<8;j++){const a=r()*TAU,d=9+r()*8,q=1.2+r()*2.2;if(j%3)boulder(s,r,Math.cos(a)*d,Math.sin(a)*d,q*1.2,q,q,1,0,5);else prism(s,Math.cos(a)*d,Math.sin(a)*d,a,1.1,1+r(),3+r()*4,r)}
   b=gems[i]=bake(s,weather([[70,64,50],[60,84,40],.4]),2.6)}
  put(c,b,sat(amount/1100,.42,1.08)*(.78+(k*53%1)*.34),false,'crystal');return true
 }
 // What is left of a building: slabs, brickwork, bent girders, heaped higher in the middle.
 const heaps=new Map();
 function rubble(c,seed,span,alpha=1){
  const key=span+':'+seed;let b=heaps.get(key);
  if(!b){const r=rnd(seed*331+span*71+5),s=soup(),R=12+span*11,high=5+span*3.4,n=34+span*34;
   for(let i=0;i<n;i++){const a=r()*TAU,q=Math.sqrt(r()),d=q*R,z=(1-q)*(1-q*.4)*high*r()*1.3,w=(1.6+r()*r()*7)*(1.1-q*.4),mat=r()<.52?2:r()<.6?3:4;box(s,r,[Math.cos(a)*d*1.08,Math.sin(a)*d*.96,z+w*.2],[w,w*(.45+r()*.5),w*(.16+r()*.3)],r()*TAU,(r()-.5)*1.1,(r()-.5)*.9,mat,.34)}
   for(let i=0;i<3+span*3;i++){const a=r()*TAU,d=r()*R*.62;girder(s,r,[Math.cos(a)*d,Math.sin(a)*d,3+r()*high],6+r()*(7+span*3),r()*TAU,(r()-.35)*1.05,i%3?5:6,.8+r()*.5)}
   for(let i=0;i<14+span*8;i++){const a=r()*TAU,d=R*(.8+r()*.55),q=.8+r()*1.6;box(s,r,[Math.cos(a)*d,Math.sin(a)*d*.95,q*.3],[q*1.3,q,q*.6],r()*TAU,0,(r()-.5)*.5,r()<.5?2:3,.4)}
   b=bake(s,weather(STONE.dust),2);if(heaps.size>17)heaps.delete(heaps.keys().next().value);heaps.set(key,b)}
  c.globalAlpha*=alpha;put(c,b,1,false,'scrap');return true
 }

 // ---- GPU part --------------------------------------------------------------
 const {CLOUD,LAMPS}=Gpu;
 const GRASS=CLOUD+LAMPS+`
uniform sampler2D tFrame,tG0,tG1,tHeight;uniform vec4 uGrid;uniform vec2 uStep;out vec3 col;
void main(){int cols=int(uGrid.x),i=gl_InstanceID;vec2 g=uGrid.zw+vec2(i%cols,i/cols);vec4 h=hash4(g+vec2(700.,900.));vec2 f=(g+h.xy)*uStep,m=cell(f);
 gl_Position=vec4(2.,2.,2.,1.);if(min(m.x,m.y)<0.||max(m.x,m.y)>map.x-1.)return;float z=textureLod(tHeight,(m+.5)/map.x,0.).r;vec2 root=vec2(f.x,f.y-z),p=(root-cam.xy)*cam.w;
 if(p.x<2.||p.y<2.||p.x>res.x-2.||p.y>res.y-2.)return;ivec2 q=ivec2(p);vec4 s=texelFetch(tG1,q,0);if(s.g>.5||s.b<.12+h.z*.8)return;
 vec3 c=lin(texelFetch(tFrame,q,0).rgb);int k=gl_VertexID/3,v=gl_VertexID%3;vec4 e=hash4(g*1.7+float(k)*11.3);float tall=(3.2+4.2*h.w)*(.55+.6*s.b)*(.7+.5*e.x)*uGrid.y;
 vec2 w=wind.xy;float gust=textureLod(tNoise,m/9.-w*.35,0.).r-.5;vec2 lean=vec2((e.y-.5)*3.6+gust*7.+sin(map.w*2.3+m.x*3.+e.z*6.)*.35,0.);
 vec2 o=vec2((e.z-.5)*3.2,(e.w-.5)*1.6);if(v==0)o.x-=.42;else if(v==1)o.x+=.42;else o+=vec2(lean.x*tall*.12,-tall);
 float lit=cloud(m),tip=v==2?1.:0.;vec3 P=place(root,z+tip*tall*.6);
 col=c*mix(vec3(.62,.66,.55),vec3(1.62,1.62,1.02),tip)*(.86+.3*e.x)*mix(sky.rgb,sunCol.rgb*1.06,lit)+c*lampsAt(P)*1.5;
 gl_Position=vec4((root+o-cam.xy)*cam.w*res.zw*2.-1.,0.,1.);}`;
 const FLAT='in vec3 col;out vec4 o;void main(){o=vec4(col,0.);}';
 // Loose stones and flying plate share one chipped solid.
 const STONES=CLOUD+LAMPS+`
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;uniform sampler2D tFrame,tG0,tG1,tHeight;uniform vec4 uGrid;uniform vec2 uStep;out vec3 col;flat out float deep;
void main(){int cols=int(uGrid.x),i=gl_InstanceID;vec2 g=uGrid.zw+vec2(i%cols,i/cols);vec4 h=hash4(g+vec2(300.,1700.));vec2 f=(g+h.xy)*uStep,m=cell(f);deep=-1.;
 gl_Position=vec4(2.,2.,2.,1.);if(min(m.x,m.y)<0.||max(m.x,m.y)>map.x-1.)return;float z=textureLod(tHeight,(m+.5)/map.x,0.).r;vec2 root=vec2(f.x,f.y-z),p=(root-cam.xy)*cam.w;
 if(p.x<3.||p.y<3.||p.x>res.x-3.||p.y>res.y-3.)return;ivec2 q=ivec2(p);vec4 s=texelFetch(tG1,q,0),a=texelFetch(tG0,q,0);float patchy=textureLod(tNoise,m/3.7,0.).g;if(s.g>.5||s.a>.1||s.b>.45||a.z<.28||h.z>patchy*1.25-.46)return;
 float size=(.8+pow(h.w,3.)*2.4)*uGrid.y,t=h.z*40.;mat2 r=mat2(cos(t),-sin(t),sin(t),cos(t));vec3 P=aP*vec3(1.25,.9,.72),N=aN/vec3(1.25,.9,.72);P.xy=r*P.xy;N.xy=r*N.xy;P*=size;P.z+=size*.25;N=normalize(N);
 vec3 V=vec3(N.x,.8*N.z-.6*N.y,.6*N.z+.8*N.y);vec3 c=lin(texelFetch(tFrame,q,0).rgb);c=mix(c,vec3(max(lum(c),.05)),.35)*(1.02+.42*h.x);
 float lit=cloud(m),nl=max(dot(V,sun.xyz),0.);col=c*(sky.rgb*(.52+.2*N.z)+sunCol.rgb*(.16+nl*.62)*mix(.55,1.,lit))+c*lampsAt(place(root,z))*(.4+nl);
 col*=.78+.22*smoothstep(-.2*size,.5*size,P.z);gl_Position=vec4((root+vec2(P.x,P.y*.6-P.z*.8)-cam.xy)*cam.w*res.zw*2.-1.,0.,1.);}`;
 const PLATES=CLOUD+LAMPS+`
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 iP;layout(location=3) in vec4 iR;layout(location=4) in vec4 iC;out vec3 col;flat out float deep;
void main(){vec3 P=aP*vec3(1.25,.85,iR.w),N=normalize(aN/vec3(1.25,.85,iR.w));float a=iR.x,b=iR.y,g=iR.z;
 mat3 M=mat3(cos(a),sin(a),0.,-sin(a),cos(a),0.,0.,0.,1.)*mat3(cos(b),0.,sin(b),0.,1.,0.,-sin(b),0.,cos(b))*mat3(1.,0.,0.,0.,cos(g),sin(g),0.,-sin(g),cos(g));P=M*P*iP.w;N=M*N;
 vec3 V=vec3(N.x,.8*N.z-.6*N.y,.6*N.z+.8*N.y);vec2 m=cell(iP.xy);float nl=max(dot(V,sun.xyz),0.),lit=cloud(m);vec2 at=vec2(iP.x,iP.y-iP.z);deep=1.3333*iP.y+.75*iP.z;
 vec3 hv=normalize(sun.xyz+vec3(0.,0.,1.));float sp=pow(max(dot(V,hv),0.),24.);col=iC.rgb*(sky.rgb*(.35+.2*N.z)+sunCol.rgb*(nl*1.1+sp*1.4)*mix(.5,1.,lit)+lampsAt(place(at,iP.z)))+vec3(1.,.27,.05)*iC.w*iC.w*5.;
 gl_Position=vec4((at+vec2(P.x,P.y*.6-P.z*.8)-cam.xy)*cam.w*res.zw*2.-1.,0.,1.);}`;
 const PLATE_F='uniform sampler2D tG1;in vec3 col;flat in float deep;out vec4 o;void main(){if(deep>=0.){float z=texelFetch(tG1,ivec2(gl_FragCoord.xy),0).r*255.;vec2 iso=gl_FragCoord.xy*cam.z+cam.xy;if(1.3333*(iso.y+z)+.75*z>deep+9.)discard;}o=vec4(col,0.);}';
 let gl=null,P=null,solid=null,inst=null,vaoS=null,vaoP=null,faces=0;const plates=new Float32Array(12*96);let flying=0;
 function build(){
  gl=Gpu.gl;P={grass:Gpu.program(GRASS,FLAT),stones:Gpu.program(STONES,PLATE_F),plates:Gpu.program(PLATES,PLATE_F)};
  const r=rnd(4242),s=soup(),b=sphere(1),cut=[0,1,2,3,4].map(()=>unit([r()-.5,r()-.5,r()-.5]).concat(.55+r()*.25));add(s,b.v.map(v=>{v=[...v];for(const q of cut){const d=dot(v,q)-q[3];if(d>0)for(let k=0;k<3;k++)v[k]-=q[k]*d}return v}),b.f,0);faces=s.m.length*3;
  const data=new Float32Array(faces*6);for(let i=0;i<faces;i++){data.set(s.p.slice(i*3,i*3+3),i*6);data.set(s.n.slice(i*3,i*3+3),i*6+3)}
  solid=gl.createBuffer();inst=gl.createBuffer();const mesh=()=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,solid);for(const i of [0,1]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)}return v};
  vaoS=mesh();gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);vaoP=mesh();gl.bindBuffer(gl.ARRAY_BUFFER,inst);gl.bufferData(gl.ARRAY_BUFFER,plates.byteLength,gl.DYNAMIC_DRAW);for(let i=0;i<3;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(2+i,1)}gl.bindVertexArray(null)
 }
 // One torn piece in flight, in map cells and pixels of height. heat 0..1 glows.
 function plate(x,y,z,size,a,b,g,flat,color,heat){if(flying>=96)return false;plates.set([(x-y)*30,(x+y)*15,z,size,a,b,g,flat,...color,heat],flying++*12);return true}
 // A jittered lattice fixed to the map: moving the camera never makes the field swim.
 function field(prog,G,o,budget,step,verts,size){
  const w=o.w,h=o.h,s=o.scale,x0=o.left,y0=o.top,W=w/s,H=h/s+76;let k=step;while(W/k*(H/(k*.5))>budget)k*=1.12;
  const cols=Math.ceil(W/k)+1,rows=Math.ceil(H/(k*.5))+1;Gpu.bind(prog,G,{uGrid:[cols,size,Math.floor(x0/k),Math.floor(y0/(k*.5))],uStep:[k,k*.5]});gl.drawArraysInstanced(gl.TRIANGLES,0,verts,cols*rows)
 }
 function solids(scene,G,o,q){
  if(q.grass&&o.scale>1.45){
   const near=sat((o.scale-1.45)*1.6);Gpu.pass(P.stones,scene,{},{});gl.bindVertexArray(vaoS);field(P.stones,G,o,q.grass*.12*near,13,faces,.9);
   Gpu.pass(P.grass,scene,{},{});gl.bindVertexArray(null);field(P.grass,G,o,q.grass*near,3.4,9,.55+.45*near)
  }
  if(flying){Gpu.pass(P.plates,scene,G,{});gl.bindVertexArray(vaoP);gl.bindBuffer(gl.ARRAY_BUFFER,inst);gl.bufferSubData(gl.ARRAY_BUFFER,0,plates.subarray(0,flying*12));gl.drawArraysInstanced(gl.TRIANGLES,0,faces,flying)}flying=0
 }
 // The quiet of the menu is enough to grow the stones of every theatre, so a mission does not wait for them.
 // `idle` says whether the menu is still up: a battle never pays for this.
 function warm(first='dust',idle=()=>true){
  const looks=[...new Set([first,'dust','ash','foundry','badlands','floodplain'])].filter(l=>STONE[l]),c=document.createElement('canvas').getContext('2d'),jobs=[];
  for(const l of looks){for(let i=0;i<ROCKS;i++)jobs.push(()=>boulders(l,i));if(l===looks[0])for(let i=0;i<GEMS;i++)jobs.push(()=>gem(c,(i+.5)/GEMS,1))}
  const later=window.requestIdleCallback?f=>requestIdleCallback(f,{timeout:90}):f=>setTimeout(()=>f({timeRemaining:()=>8}),40),step=d=>{if(!idle())return;do{const job=jobs.shift();if(!job)return;job()}while(d.timeRemaining()>18);later(step)};later(step)
 }
 return {rock,gem,rubble,plate,build,solids,warm,noise,looks:STONE,bake,soup,boulder,prism,box,girder,get ready(){return !!P}}
})();
