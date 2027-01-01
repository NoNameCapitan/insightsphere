/* Ground. One pass paints every terrain pixel at its final size: grass, dry grass, bare soil, stony ground,
   paved roads with worn edges, concrete aprons, compacted tracks, slag and shallow water.
   Natural ground comes from tiles rendered through the game camera (tools/art/turf.py), so blades stand upright
   on screen; paving lies in map space. Weights live on a coarse lattice, texture decides the ragged border. */
window.Ground=(()=>{
 const TAU=Math.PI*2,sat=v=>v<0?0:v>1?1:v,mix=(a,b,k)=>a+(b-a)*k;
 // Value noise on one shared lattice.
 const R=new Float32Array(65536);{let s=90121;for(let i=0;i<65536;i++){s=Math.imul(s^(s>>>15),2246822519)+3266489917|0;R[i]=((s^(s>>>13))>>>0)/4294967296}}
 function noise(x,y,k=0){
  x+=k*37.31;y+=k*61.17;const a=Math.floor(x),b=Math.floor(y);let u=x-a,v=y-b;u*=u*(3-2*u);v*=v*(3-2*v);
  const i=(b&255)<<8,j=((b+1)&255)<<8,p=a&255,q=(a+1)&255,m=R[i|p],n=R[j|p];
  return m+(R[i|q]-m)*u+(n+(R[j|q]-n)*u-m-(R[i|q]-m)*u)*v
 }
 // Seamless materials, unpacked to linear arrays: colour and a normalised height taken from brightness.
 const S=512,M=S-1;let mats=null,side=0,splat=null,water=false,fineTile=null;
 const pixels=(image,x,y,w,to=w)=>{const c=document.createElement('canvas');c.width=c.height=to;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(image,x,y,w,w,0,0,to,to);return g.getImageData(0,0,to,to).data};
 function material(d,keep){
  const n=d.length>>2,rgb=new Uint8Array(n*3),lum=new Float32Array(n),tone=[0,0,0];let sum=0,sq=0;
  for(let i=0,k=0;k<n;i+=4,k++){for(let q=0;q<3;q++)tone[q]+=d[i+q];const l=d[i]*.3+d[i+1]*.59+d[i+2]*.11;lum[k]=l;sum+=l;sq+=l*l}
  const mean=sum/n,dev=Math.sqrt(sq/n-mean*mean)||1,avg=tone.map(t=>t/n);
  for(let k=0;k<n;k++)lum[k]=Math.max(-2.2,Math.min(2.2,(lum[k]-mean)/dev));
  for(let i=0,j=0;j<rgb.length;i+=4,j+=3)for(let q=0;q<3;q++)rgb[j+q]=avg[q]+(d[i+q]-avg[q])*keep;
  return {rgb,lum,tone:avg}
 }
 // paving: the concrete quarter of the old atlas. turf: grass, dry grass / soil, stony ground, twice the map resolution.
 let paving=null,turf=null;
 function load(image){const w=image.width>>1;paving=material(pixels(image,w,w,w,S),.7);ready()}
 function natural(image){const w=image.width>>1,cut=(x,y)=>material(pixels(image,x*w,y*w,w,S),1);turf={grass:cut(0,0),dry:cut(1,0),soil:cut(0,1),stony:cut(1,1)};fineTile=detail(image,w);ready()}
 function ready(){if(!paving||!turf)return;side=S;mats=[turf.soil,turf.stony,turf.grass,paving];grit=null}
 // Target average colours. Texture detail is kept, exposure and hue follow the theatre.
 const looks={
  foundry:{grass:[110,121,48],dry:[132,130,60],soil:[160,131,90],stony:[134,117,92],rock:[132,113,88],veg:.60,arid:.34},
  badlands:{grass:[130,128,62],dry:[156,142,80],soil:[182,137,90],stony:[160,120,84],rock:[170,116,70],veg:.46,arid:.62},
  floodplain:{grass:[98,118,46],dry:[122,128,60],soil:[142,118,80],stony:[126,118,94],rock:[128,116,92],veg:.72,arid:.2},
  ash:{grass:[104,110,62],dry:[126,122,82],soil:[138,127,108],stony:[120,113,102],rock:[118,110,100],veg:.5,arid:.45},
  dust:{grass:[116,122,52],dry:[140,132,68],soil:[168,136,92],stony:[142,122,92],rock:[146,120,86],veg:.56,arid:.42}
 };
 function look(s,tint){return looks[s.theatre]&&s.mapSize>=80?looks[s.theatre]:looks[tint==='ash'?'ash':tint==='industrial'?'foundry':'dust']}
 function smooth(points,passes=3){
  let p=points;for(let k=0;k<passes;k++){const o=[p[0]];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],q=k?.25:Math.min(.25,1.7/(Math.hypot(b[0]-a[0],b[1]-a[1])||1));
   if(i>1)o.push([mix(a[0],b[0],q),mix(a[1],b[1],q)]);if(i<p.length-1)o.push([mix(a[0],b[0],1-q),mix(a[1],b[1],1-q)])}o.push(p[p.length-1]);p=o}return p
 }
 const reach=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=sat(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1));return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)};
 // Distance to the nearest road edge, positive on the pavement, four samples per cell.
 const looseEnd=routes=>(q,r)=>!routes.some(o=>o!==r&&o.line.some((p,i)=>i&&reach(q[0],q[1],o.line[i-1],p)<o.half+.8));
 // The last five cells break into islands of asphalt.
 const ragged=(at,hw,x,y)=>{const q=1-at/6.5;return hw*q*(.3+3.4*(noise(x*.36,y*.36,21)-.34)+.9*(noise(x*.95,y*.95,22)-.4)+2.1*q*q)};
 function roadField(n,routes){
  const w=n*4,f=new Float32Array(w*w).fill(-9);
  // An end that meets no other carriageway crumbles into a track instead of stopping in a round cap.
  const loose=looseEnd(routes);
  for(const r of routes){const p=r.line,hw=r.half,pad=hw+2.4;let run=0;const total=p.reduce((a,q,i)=>i?a+Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1]):0,0),e0=loose(p[0],r),e1=loose(p[p.length-1],r);
   for(let k=1;k<p.length;k++){
    const [ax,ay]=p[k-1],[bx,by]=p[k],dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy||1;
    const x0=Math.max(0,Math.floor((Math.min(ax,bx)-pad+.5)*4)),x1=Math.min(w-1,Math.ceil((Math.max(ax,bx)+pad+.5)*4));
    const y0=Math.max(0,Math.floor((Math.min(ay,by)-pad+.5)*4)),y1=Math.min(w-1,Math.ceil((Math.max(ay,by)+pad+.5)*4));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const px=x/4-.5-ax,py=y/4-.5-ay,t=sat((px*dx+py*dy)/len),at=run+t*Math.sqrt(len),i=y*w+x;let d=hw-Math.hypot(px-dx*t,py-dy*t);
     if(e0&&at<6.5)d-=ragged(at,hw,x,y);if(e1&&total-at<6.5)d-=ragged(total-at,hw,x,y);if(d>f[i])f[i]=d
    }run+=Math.sqrt(len)
   }
  }return f
 }
 function blur(src,n,passes){let a=src;for(let k=0;k<passes;k++){const b=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){let v=0,w=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const xx=x+i,yy=y+j;if(xx<0||yy<0||xx>=n||yy>=n)continue;const q=(2-Math.abs(i))*(2-Math.abs(j));v+=a[yy*n+xx]*q;w+=q}b[y*n+x]=v/w}a=b}return a}
 const CH=10;// grass, gravel, rock, road, track, wet, light, pad, scorch, drought
 function paint(c,s,opt){
  splat=null;lawn=null;water=false;if(!mats)return false;
  const n=s.mapSize,L=look(s,opt.tint),theatre=s.theatre,wetland=theatre==='floodplain'&&n>=80||s.tiles.includes(2);water=wetland;
  const roads=roadField(n,opt.routes),rw=n*4,pads=opt.pads||[];
  const cell=f=>{const a=new Float32Array(n*n);for(let i=0;i<a.length;i++)a[i]=f(i);return a};
  const wet=blur(cell(i=>s.tiles[i]===2?1.2:s.surfaces?.[i]===1?1:0),n,1),track=blur(cell(i=>s.surfaces?.[i]===2?1:0),n,1);
  const crag=Cliffs.ready?Cliffs.kind:null;
  // Turf runs on over a plateau; only its foot is bare. Without the cliff art every blocked cell stays stony.
  const stone=blur(cell(i=>s.tiles[i]!==1?0:crag?crag(i%n,i/n|0)===1?0:.45:1),n,1),foot=crag?blur(cell(i=>crag(i%n,i/n|0)===1?1:0),n,1):null,ore=blur(cell(i=>s.resource[i]>0?1:0),n,2);
  const at=(a,w,x,y)=>{if(x<0)x=0;else if(x>w-1.001)x=w-1.001;if(y<0)y=0;else if(y>w-1.001)y=w-1.001;const i=x|0,j=y|0,u=x-i,v=y-j,k=j*w+i;return (a[k]*(1-u)+a[k+1]*u)*(1-v)+(a[k+w]*(1-u)+a[k+w+1]*u)*v};
  const m=c.getTransform(),ox=m.e,oy=m.f,W=c.canvas.width,H=c.canvas.height,SX=8,SY=4,BAND=128;
  const cols=Math.ceil(W/SX)+2,lines=Math.ceil(H/SY)+2,sa=new Uint8Array(cols*lines*4),sb=new Uint8Array(cols*lines*4),b8=v=>v<=0?0:v>=1?255:v*255;let upper=new Float32Array(cols*CH),lower=new Float32Array(cols*CH);
  // The same weights, kept for the GPU: it lights each material with its own relief and gloss.
  function row(sy,out,from,to){
   const b=(sy-oy)/30,line=sy/SY;
   for(let q=from;q<=to;q++){
    const a=(q*SX-ox)/60,x=b+a,y=b-a,o=q*CH;
    const wob=noise(x*.9,y*.9,3)-.5,x2=x+wob*.7,y2=y+(noise(x*.9,y*.9,5)-.5)*.7;
    const broad=noise(x/9,y/9,1),mid=noise(x/3.1,y/3.1,2),fine=noise(x*1.7,y*1.7,4);
    const cl=foot?at(foot,n,x2,y2):0,toe=cl*(1-cl)*4*(cl<.5?.55:.18),slope=Math.hypot(Ridge.height(x+.5,y)-Ridge.height(x-.5,y),Ridge.height(x,y+.5)-Ridge.height(x,y-.5))/8*(1-Math.min(1,cl*1.5)*.8);
    const st=at(stone,n,x2,y2),r=at(roads,rw,(x+.5)*4,(y+.5)*4),w=at(wet,n,x2,y2),or=at(ore,n,x2,y2);
    const bank=wetland?sat(w*3)*(1-w):0;
    // Grass is the rule. Bare earth opens in soft patches, along slopes, round ore and under rocks.
    const bare=noise(x/3.3+13,y/3.3,8)*.66+noise(x/1.15,y/1.15+9,10)*.34;
    out[o]=sat((L.veg*.42+.46-bare)*5.2+.5+bank*.4)*(1-sat(slope*1.5-1.0)*.85)*(1-or*.7)*(1-st*.3)*(1-toe);
    out[o+1]=sat((noise(x/2.3+7,y/2.3,6)*.7+fine*.4-.74)*2.4)+st*.5+sat(slope*1.2-.9)*.5;
    out[o+9]=sat((broad*.58+mid*.42-.5+(L.arid-.5)*.7)*2.6+.5)*(1-bank);
    out[o+2]=sat(slope*1.9-1.25+(fine-.5)*.7)+sat(st*1.2-.5);
    out[o+3]=r;
    out[o+4]=at(track,n,x,y)*(1-sat((r+.9)*1.4))+sat((r+1.05)*1.15)*.85;
    out[o+5]=w>.02?w+(noise(x*1.6,y*1.6,9)-.5)*.3*(1-w):0;
    out[o+6]=1+(noise(x/5.5,y/5.5+21,14)-.5)*.17+(mid-.5)*.09-or*.06;
    let pd=-9;for(const p of pads){const d=Math.min(p[2]/2-Math.abs(x-p[0]),p[3]/2-Math.abs(y-p[1]));if(d>pd)pd=d}
    out[o+7]=pd+(pd>-2?(fine-.5)*.34:0);
    out[o+8]=or;
    if(line<lines){const e=(line*cols+q)*4;sa[e]=b8((out[o]+.5)/2);sa[e+1]=b8((out[o+1]+.5)/2);sa[e+2]=b8((out[o+2]+.5)/2);sa[e+3]=b8((out[o+3]+1)/3);sb[e]=b8(out[o+4]);sb[e+1]=b8((out[o+5]+.25)/1.5);sb[e+2]=b8((out[o+7]+1)/3);sb[e+3]=b8(or)}
   }
  }
  const [soil,gravel,grass,concrete]=mats,dry=turf.dry,k3=(t,m)=>t.map((v,i)=>v/m.tone[i]);
  const cs=k3(L.soil,soil),cv=k3(L.stony,gravel),cg=k3(L.grass,grass),cd=k3(L.dry,dry),cr=k3(L.rock,gravel),cc=k3([150,146,134],concrete),ca=k3([96,95,91],concrete);
  const T=32,half=side;
  const diamond=(n+3)*30;
  for(let top=0;top<H;top+=BAND){
   const rows=Math.min(BAND,H-top),reach=Math.min(top+rows-oy+60,H-top+40)*2;
   const left=Math.max(0,Math.floor((ox-Math.min(diamond,reach))/SX)*SX),right=Math.min(W,Math.ceil((ox+Math.min(diamond,reach))/SX)*SX);
   if(right<=left)continue;
   const width=right-left,im=c.createImageData(width,rows),out=im.data,q0=left/SX,q1=right/SX;
   row(top,upper,q0,q1);
   for(let by=0;by<rows;by+=SY){
    row(top+by+SY,lower,q0,q1);
    for(let q=q0;q<q1;q++){
     const o=q*CH,p=o+CH,bx=q*SX-left;
     // Skip lattice cells outside the playable diamond.
     const mx=(q*SX+4-ox)/60,my=(top+by+2-oy)/30;if(my+mx< -.8||my-mx< -.8||my+mx>n-.2||my-mx>n-.2)continue;
     const g0=upper[o],g1=upper[p],g2=lower[o],g3=lower[p],v0=upper[o+1],v1=upper[p+1],v2=lower[o+1],v3=lower[p+1],r0=upper[o+2],r1=upper[p+2],r2=lower[o+2],r3=lower[p+2];
     const d0=upper[o+3],d1=upper[p+3],d2=lower[o+3],d3=lower[p+3],t0=upper[o+4],t1=upper[p+4],t2=lower[o+4],t3=lower[p+4],w0=upper[o+5],w1=upper[p+5],w2=lower[o+5],w3=lower[p+5];
     const l0=upper[o+6],l1=upper[p+6],l2=lower[o+6],l3=lower[p+6],z0=upper[o+7],z1=upper[p+7],z2=lower[o+7],z3=lower[p+7],ore0=(upper[o+8]+lower[p+8])*.5,h0=upper[o+9],h1=upper[p+9],h2=lower[o+9],h3=lower[p+9];
     const hasRoad=Math.max(d0,d1,d2,d3)>-.35,hasWet=Math.max(w0,w1,w2,w3)>.03,hasPad=Math.max(z0,z1,z2,z3)>-.3;
     for(let j=0;j<SY&&by+j<rows;j++){
      const fy=j/SY,py=top+by+j-oy,vy=((top+by+j)&M)*S,vy2=((top+by+j+211)&M)*S;let idx=((by+j)*width+bx)*4,U=h0+(h2-h0)*fy;const us=(h1+(h3-h1)*fy-U)/SX;
      let G=g0+(g2-g0)*fy,V=v0+(v2-v0)*fy,K=r0+(r2-r0)*fy,D=d0+(d2-d0)*fy,Q=t0+(t2-t0)*fy,A=w0+(w2-w0)*fy,E=l0+(l2-l0)*fy,Z=z0+(z2-z0)*fy;
      const gs=(g1+(g3-g1)*fy-G)/SX,vs=(v1+(v3-v1)*fy-V)/SX,ks=(r1+(r3-r1)*fy-K)/SX,ds=(d1+(d3-d1)*fy-D)/SX,qs=(t1+(t3-t1)*fy-Q)/SX,as=(w1+(w3-w1)*fy-A)/SX,es=(l1+(l3-l1)*fy-E)/SX,zs=(z1+(z3-z1)*fy-Z)/SX;
      for(let i=0;i<SX;i++,idx+=4,U+=us,G+=gs,V+=vs,K+=ks,D+=ds,Q+=qs,A+=as,E+=es,Z+=zs){
       const sx=q*SX+i-ox,mxp=py/30+sx/60+.5,myp=py/30-sx/60+.5;
       if(mxp<0||myp<0||mxp>=n||myp>=n)continue;
       const tu=(mxp*T|0)%half,tv=(myp*T|0)%half,e=tv*half+tu,e3=e*3;
       // t: natural ground in screen space. t2: the same tile shifted, so that neither grass repeats in step with the other.
       const X=q*SX+i,t=vy+(X&M),t3=t*3,w2=vy2+((X+307)&M),w3=w2*3,hs=soil.lum[t],hv=gravel.lum[t];
       let R0=soil.rgb[t3]*cs[0],G0=soil.rgb[t3+1]*cs[1],B0=soil.rgb[t3+2]*cs[2];
       let a=(V+(hv-hs)*.10-.5)*3.2+.5;if(a>0){if(a>1)a=1;R0+=(gravel.rgb[t3]*cv[0]-R0)*a;G0+=(gravel.rgb[t3+1]*cv[1]-G0)*a;B0+=(gravel.rgb[t3+2]*cv[2]-B0)*a}
       const lg=grass.lum[t];a=(G+(lg-hs*.5)*.11-.5)*4.2+.5;
       if(a>0){if(a>1)a=1;
        // Two stands of grass change places along a ragged line; the dry one keeps part of the green.
        let r=grass.rgb[t3]*cg[0],g=grass.rgb[t3+1]*cg[1],b=grass.rgb[t3+2]*cg[2];const k=(U+(dry.lum[w2]-lg)*.09-.5)*1.9+.5;
        if(k>0){const f=k>1?1:k;r+=(dry.rgb[w3]*cd[0]-r)*f;g+=(dry.rgb[w3+1]*cd[1]-g)*f;b+=(dry.rgb[w3+2]*cd[2]-b)*f}
        // The lip of the turf throws a thin shade on the soil beside it.
        const lip=a<1?1-.30*a*(1-a)*4*(a<.5?1:.4):1;R0=(R0+(r-R0)*a)*lip;G0=(G0+(g-G0)*a)*lip;B0=(B0+(b-B0)*a)*lip}
       else if(a>-.9){const l=1-.16*(1+a/.9);R0*=l;G0*=l;B0*=l}
       if(K>.2){a=(K+hv*.12-.5)*2.6+.5;if(a>0){if(a>1)a=1;R0+=(gravel.rgb[w3]*cr[0]-R0)*a;G0+=(gravel.rgb[w3+1]*cr[1]-G0)*a;B0+=(gravel.rgb[w3+2]*cr[2]-B0)*a}}
       // Compacted shoulders and cross-country tracks: earth with grass left on the crown.
       if(Q>.12){a=(Q+hs*.07-lg*.05-.45)*2+.4;if(a>0){if(a>.94)a=.94;R0+=(soil.rgb[t3]*cs[0]*.97-R0)*a;G0+=(soil.rgb[t3+1]*cs[1]*.95-G0)*a;B0+=(soil.rgb[t3+2]*cs[2]*.92-B0)*a}}
       let lit=E;
       if(hasPad&&Z>-.3){a=(Z+concrete.lum[e]*.05)*7+.5;if(a>0){if(a>1)a=1;
        const jx=mxp*.5-Math.floor(mxp*.5),jy=myp*.5-Math.floor(myp*.5),joint=jx<.014||jy<.014?.66:jx<.03||jy<.03?1.1:1,slab=.93+R[((mxp*.5|0)*7+(myp*.5|0)*131)&65535]*.13;
        const l=joint*slab;R0+=(concrete.rgb[e3]*cc[0]*l-R0)*a;G0+=(concrete.rgb[e3+1]*cc[1]*l-G0)*a;B0+=(concrete.rgb[e3+2]*cc[2]*l-B0)*a}}
       if(hasRoad){
        const edge=D+concrete.lum[e]*.03+(V-.5)*.13-.03;
        if(edge>-.3&&edge<.04)lit*=1-(.3+edge)*.55;
        a=edge*13+.5;if(a>0){if(a>1)a=1;
         // Wheel paths darken the lane, the crown and the verge keep pale dust.
         const u=D-.62,ru=Math.abs(Math.abs(u)-.24),wear=ru<.13?.86+ru:1.04,dust=D<.3?(.3-D)*.9:0,l=wear;
         let r=concrete.rgb[e3]*ca[0]*l,g=concrete.rgb[e3+1]*ca[1]*l,b=concrete.rgb[e3+2]*ca[2]*l;
         r+=(L.soil[0]-r)*dust;g+=(L.soil[1]-g)*dust;b+=(L.soil[2]-b)*dust;
         if(D>.17&&D<.225&&concrete.lum[e]>-.35&&V<.72){r+=44;g+=42;b+=30}
         R0+=(r-R0)*a;G0+=(g-G0)*a;B0+=(b-B0)*a}
       }
       if(hasWet&&A>.03){
        if(wetland){
         const deep=(A-.42)*2.3,shore=(A-.12)*4.5;
         if(shore>0){const k=shore>1?.42:shore*.42;R0*=1-k;G0*=1-k*.9;B0*=1-k*.82}
         if(deep>0){const k=deep>1?1:deep;
          const wave=noise(sx*.045+py*.03,py*.21,11)*.65+noise(sx*.11,py*.5,12)*.35,gl=wave>.66?(wave-.66)*210:0;
          const f=sat(k*2.4)*.93,dk=1-k*.45;
          R0+=((52*dk+wave*16+gl)-R0)*f;G0+=((91*dk+wave*21+gl*1.06)-G0)*f;B0+=((94*dk+wave*21+gl*1.02)-B0)*f;
          if(k<.16){const w=1-Math.abs(k-.07)*12;if(w>0){R0+=w*30;G0+=w*32;B0+=w*27}}}
        }else{
         a=(A+hv*.1-.4)*2.4+.4;if(a>0){if(a>.9)a=.9;const crack=hv<-1.05?(-1.05-hv)*1.5:0,l=.62+hv*.13;
          const r=L.stony[0]*l*.8+crack*118,g=L.stony[1]*l*.8*.95+crack*42,b=L.stony[2]*l*.8*.93+crack*6;R0+=(r-R0)*a;G0+=(g-G0)*a;B0+=(b-B0)*a}
        }
       }
       if(ore0>.1){const k=ore0*.34*(1+hs*.2);R0+=(70-R0)*k;G0+=(92-G0)*k;B0+=(46-B0)*k}
       out[idx]=R0*lit;out[idx+1]=G0*lit;out[idx+2]=B0*lit;out[idx+3]=255
      }
     }
    }
    const t=upper;upper=lower;lower=t
   }
   c.putImageData(im,left,top)
  }
  markings(c,opt.routes);splat={a:sa,b:sb,w:cols,h:lines};meadow(n,ox,oy,W,H);lawn.ox=ox;lawn.oy=oy;return true
 }
 // Broken centre line, tar seams and shallow potholes, all in map space.
 function markings(c,routes){
  c.save();c.transform(30,15,-30,15,0,0);c.lineJoin='round';c.lineCap='butt';
  let seed=7717;const roll=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(const r of routes){
   if(r.half>1.05){
    // Centre dashes stop where another carriageway crosses.
    const busy=(x,y)=>routes.some(o=>o!==r&&o.line.some((p,i)=>i&&reach(x,y,o.line[i-1],p)<o.half+.35));
    const loose=looseEnd(routes),total=r.line.reduce((a,q,i)=>i?a+Math.hypot(q[0]-r.line[i-1][0],q[1]-r.line[i-1][1]):0,0),e0=loose(r.line[0],r)?4:0,e1=loose(r.line.at(-1),r)?total-4:total;let run=0;
    let left=.6,on=false;c.lineWidth=.085;
    for(let k=1;k<r.line.length;k++){
     const [x,y]=r.line[k-1],[u,v]=r.line[k],len=Math.hypot(u-x,v-y);let d=0;
     while(d<len){const go=Math.min(left,len-d);
      if(on&&run+d>=e0&&run+d+go<=e1){const a=d/len,b=(d+go)/len,m=(a+b)/2;if(!busy(x+(u-x)*m,y+(v-y)*m)){c.beginPath();c.moveTo(x+(u-x)*a,y+(v-y)*a);c.lineTo(x+(u-x)*b,y+(v-y)*b);c.strokeStyle=roll()<.24?'#a3946d4d':'#d9bd7a8f';c.stroke()}}
      d+=go;left-=go;if(left<1e-6){on=!on;left=on?1.15:.95}}
     run+=len
    }
   }
   for(let k=1;k<r.line.length;k++){
    const [x,y]=r.line[k-1],[u,v]=r.line[k],len=Math.hypot(u-x,v-y),dx=(u-x)/(len||1),dy=(v-y)/(len||1);
    for(let j=0;j<len;j++){
     if(roll()<.3){// repaired crack across a lane
      let a=roll()*len,b=(roll()*1.7-.85)*r.half;c.beginPath();c.moveTo(x+dx*a-dy*b,y+dy*a+dx*b);
      for(let i=0;i<4;i++){a+=(roll()-.35)*.3;b+=(roll()-.5)*.4;b=Math.max(-r.half*.9,Math.min(r.half*.9,b));c.lineTo(x+dx*a-dy*b,y+dy*a+dx*b)}
      c.lineWidth=.045;c.strokeStyle='#23242299';c.stroke()
     }
     if(roll()<.1){// patched pothole
      const a=roll()*len,b=(roll()-.5)*r.half*1.4;c.beginPath();c.ellipse(x+dx*a-dy*b,y+dy*a+dx*b,.13+roll()*.2,.09+roll()*.12,roll()*3,0,TAU);c.fillStyle='#2c2d2b88';c.fill();c.lineWidth=.03;c.strokeStyle='#a39c8a55';c.stroke()
     }
    }
   }
  }
  c.restore()
 }
 // Close view. The painted ground holds one pixel per map pixel; past that a fine layer of grit, chips and
 // pebbles takes over, squashed to the tilt of the camera and fixed to the map.
 const GRAIN=512,FINE=2.7;let grit=null;
 function gritTile(){
  const c=document.createElement('canvas');c.width=c.height=GRAIN;const g=c.getContext('2d'),d=g.createImageData(GRAIN,GRAIN),v=new Float32Array(GRAIN*GRAIN),A=mats[1].lum,B=mats[0].lum;
  // Two materials crossfaded at the border, so that the tile repeats without a seam.
  const take=(m,x,y)=>m[(y%side)*side+x%side],wrap=(m,x,y)=>{const p=sat((x-GRAIN+48)/48),q=sat((y-GRAIN+48)/48);return mix(mix(take(m,x+60,y+60),take(m,x+60-GRAIN+side,y+60),p),mix(take(m,x+60,y+60-GRAIN+side),take(m,x+60-GRAIN+side,y+60-GRAIN+side),p),q)};
  for(let y=0;y<GRAIN;y++)for(let x=0;x<GRAIN;x++)v[y*GRAIN+x]=wrap(A,x,y)*.6+wrap(B,x,y)*.55;
  // Only the fine part stays: the broad tones belong to the painted ground.
  const w=GRAIN-1,flat=new Float32Array(v.length),tmp=new Float32Array(v.length);
  for(let y=0;y<GRAIN;y++)for(let x=0;x<GRAIN;x++){let t=0;for(let k=-5;k<=5;k++)t+=v[y*GRAIN+((x+k)&w)];tmp[y*GRAIN+x]=t/11}
  for(let y=0;y<GRAIN;y++)for(let x=0;x<GRAIN;x++){let t=0;for(let k=-5;k<=5;k++)t+=tmp[((y+k)&w)*GRAIN+x];flat[y*GRAIN+x]=t/11}
  for(let i=0,j=0;i<v.length;i++,j+=4){const q=v[i]-flat[i],up=q>0;d.data[j]=up?255:16;d.data[j+1]=up?243:12;d.data[j+2]=up?214:7;d.data[j+3]=Math.min(up?78:128,Math.abs(q)*(up?48:84))}
  g.putImageData(d,0,0);
  // Angular chips: a cast shadow, a dull body and one lit facet.
  const chip=(X,Y,a,t,i,k)=>{g.beginPath();for(let q=0;q<6;q++){const h=q/6*TAU+t,m=a*(.7+R[i*7+q+2000]*.5)*k;q?g.lineTo(X+Math.cos(h)*m,Y+Math.sin(h)*m*.74):g.moveTo(X+Math.cos(h)*m,Y+Math.sin(h)*m*.74)}g.closePath();g.fill()};
  for(let i=0;i<150;i++){
   const x=R[i*3]*GRAIN,y=R[i*3+1]*GRAIN,q=R[i*3+2],a=1.2+q*q*q*q*5.4,t=R[i+1200]*3;
   for(const [ox,oy]of [[0,0],[GRAIN,0],[0,GRAIN],[-GRAIN,0],[0,-GRAIN]]){const X=x+ox,Y=y+oy;if(X< -12||Y< -12||X>GRAIN+12||Y>GRAIN+12)continue;
    g.fillStyle='#0b080599';chip(X+a*.5,Y+a*.42,a,t,i,1.08);g.fillStyle=i%3?'#6f6756':'#57534b';g.globalAlpha=.85;chip(X,Y,a,t,i,1);
    g.fillStyle='#b9ae93';g.globalAlpha=.38;chip(X-a*.22,Y-a*.24,a,t,i,.5);g.globalAlpha=1}
  }
  return c
 }
 // What the full-size grass tile holds beyond the painted half: single blades, as light and shade over the same spot.
 function detail(image,w){
  const A=pixels(image,0,0,w,w),c=document.createElement('canvas');c.width=c.height=w;const g=c.getContext('2d'),low=document.createElement('canvas');low.width=low.height=S;const lg=low.getContext('2d');lg.imageSmoothingQuality='high';lg.drawImage(image,0,0,w,w,0,0,S,S);g.drawImage(low,0,0,w,w);
  const d=g.getImageData(0,0,w,w),B=d.data;
  for(let i=0;i<A.length;i+=4){const q=(A[i]-B[i])*.3+(A[i+1]-B[i+1])*.59+(A[i+2]-B[i+2])*.11,up=q>0;B[i]=up?246:14;B[i+1]=up?243:20;B[i+2]=up?168:4;B[i+3]=Math.min(150,Math.abs(q)*(up?2.1:2.6))}
  g.putImageData(d,0,0);return c
 }
 // Where the blades grow, one sample per eight map pixels, lifted with the hills like the painted ground.
 let lawn=null;
 function meadow(n,ox,oy,W,H){
  const w=Math.ceil(W/8),h=Math.ceil(H/8),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),d=g.createImageData(w,h),p=d.data,{a,b,w:cols,h:lines}=splat;
  for(let y=0,i=3;y<h;y++)for(let x=0;x<w;x++,i+=4){
   const sx=(x*8+4-ox)/60;let z=0;for(let k=0;k<5;k++){const v=(y*8+4-oy+z)/30;z=Ridge.height(v+sx,v-sx)}
   const line=Math.min(lines-1,Math.max(0,Math.round((y*8+4+z)/4))),e=(line*cols+Math.min(cols-1,x))*4;
   const grass=a[e]/127.5-.5,rock=a[e+2]/127.5-.5,road=a[e+3]/85-1,track=b[e]/255,wet=b[e+1]/170-.25,pad=b[e+2]/85-1;
   p[i]=255*sat((grass-.3)*2.6)*(1-sat(rock*1.6-.3))*(1-sat(road*5+1))*(1-sat(pad*5+1))*(1-sat(wet*3))*(1-track*.75)
  }
  g.putImageData(d,0,0);lawn=c
 }
 let sod=null,blades=null;
 function grain(c,x,y,w,h,scale,quality){
  if(!mats||quality==='low'||scale<1.15)return;
  const k=sat((scale-1.15)/.7)*(quality==='high'?1:.75);
  grit??=c.createPattern(gritTile(),'repeat');if(grit&&scale>1.5){grit.setTransform(new DOMMatrix([1/FINE,0,0,.66/FINE,0,0]));c.save();c.globalAlpha=sat((scale-1.5)/.9)*.3;c.fillStyle=grit;c.fillRect(x,y,w,h);c.restore()}
  if(!lawn||!fineTile)return;
  // Blades are cut out by the meadow mask on a layer of their own, then laid over the ground.
  const W=c.canvas.width,H=c.canvas.height,m=c.getTransform();sod??=document.createElement('canvas');if(sod.width!==W||sod.height!==H){sod.width=W;sod.height=H;blades=null}
  const g=sod.getContext('2d');blades??=g.createPattern(fineTile,'repeat');g.setTransform(m);g.globalCompositeOperation='copy';g.fillStyle=blades;const f=S/fineTile.width;blades.setTransform(new DOMMatrix([f,0,0,f,-lawn.ox,-lawn.oy]));g.fillRect(x,y,w,h);
  g.globalCompositeOperation='destination-in';g.imageSmoothingEnabled=true;g.drawImage(lawn,-lawn.ox,-lawn.oy,lawn.width*8,lawn.height*8);
  c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=k;c.drawImage(sod,0,0);c.restore()
 }
 return {load,natural,paint,grain,smooth,noise,get ready(){return !!mats},get splat(){return splat},get water(){return water},get materials(){return mats&&{side,list:mats}}}
})();
