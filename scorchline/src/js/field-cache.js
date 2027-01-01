
/* Project visibility once for the terrain. Reuse the palette and radar surface on camera moves. */
window.FieldCache=(()=>{
 let fog,radar,shade;
 function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
 function reset(){fog=radar=null}
 // Screen sample -> map position. Whole cell in the key, the fraction in 1/16 steps for soft edges.
 function lookup(s,w,h,x0,y0,dx,dy,soft){
  const keys=new Uint16Array(w*h),part=soft&&new Uint8Array(w*h),n=s.mapSize;
  for(let y=0;y<h;y++){
   const b=(y+.5-y0)*dy/30;
   for(let x=0;x<w;x++){
    const a=(x+.5-x0)*dx/60,xx=b+a,yy=b-a;
    if(xx< -4||yy< -4||xx>=n||yy>=n)continue;
    let z=0;for(let j=0;j<6;j++)z=Ridge.height(xx+z,yy+z)/30;
    if(soft){
     const u=Math.max(0,Math.min(n-1.001,xx+z)),v=Math.max(0,Math.min(n-1.001,yy+z)),i=u|0,k=v|0;
     if(xx+z> -.8&&yy+z> -.8&&xx+z<n-.2&&yy+z<n-.2){keys[y*w+x]=1+i+k*n;part[y*w+x]=((u-i)*16|0)<<4|((v-k)*16|0)}
    }else{
     const i=Math.round(xx+z),k=Math.round(yy+z);
     if(i>=0&&k>=0&&i<n&&k<n)keys[y*w+x]=1+i+k*n
    }
   }
  }return {keys,part,data:soft?null:new ImageData(w,h),palette:soft?null:new Uint32Array(n*n+1)}
 }
 function blit(c,b){
  const p=new Uint32Array(b.data.data.buffer),k=b.keys,colors=b.palette;
  for(let j=0;j<p.length;j++)p[j]=colors[k[j]];
  c.putImageData(b.data,0,0)
 }
 function veil(){if(fog)fog.stale=true;if(radar)radar.dirty=true}
 // Blocks of the picture that hold any fog, joined along the row; area is their share of the whole.
 function runs(p,w,h,B=6){
  const list=[];let sum=0;
  for(let y=0;y<h;y+=B){const b=Math.min(B,h-y);let from=-1;
   for(let x=0;x<w+B;x+=B){
    let hit=false;if(x<w)scan:for(let v=y;v<y+b;v++)for(let u=x,e=Math.min(w,x+B);u<e;u++)if(p[v*w+u]>>>24){hit=true;break scan}
    if(hit){if(from<0)from=x}else if(from>=0){const a=Math.min(x,w)-from;list.push([from,y,a,b]);sum+=a*b;from=-1}
   }
  }
  list.area=sum/(w*h);return list
 }
 // Soft shroud for the part of the map on screen. Opacity eases per cell, so the front line of sight never pops.
 function shroud(c,s,im,ox,oy,left,top,w,h){
  const n=s.mapSize,N=n*n;
  if(!fog||fog.n!==n)fog={...lookup(s,im.width,im.height,ox/8,oy/8,8,8,true),n,now:new Float32Array(N).fill(-1),soft:new Uint8Array(N),stale:true,moving:true,at:0,w:0,h:0,im:null};
  const t=performance.now(),k=Math.min(1,(t-fog.at)/190);fog.at=t;
  if(fog.stale||fog.moving){
   const now=fog.now;let moving=false;
   for(let i=0;i<N;i++){const goal=s.visible[i]?0:s.explored[i]?96:246;let v=now[i];if(v<0)v=goal;else if(v!==goal){v+=(goal-v)*k;if(Math.abs(goal-v)<1.5)v=goal;else moving=true}now[i]=v}
   const o=fog.soft;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,a=x?1:0,b=x<n-1?1:0,e=y?n:0,f=y<n-1?n:0;o[i]=(now[i]*4+(now[i-a]+now[i+b]+now[i-e]+now[i+f])*2+now[i-e-a]+now[i-e+b]+now[i+f-a]+now[i+f+b])/16}
   fog.moving=moving;fog.stale=false;fog.paint=true;fog.stamp=(fog.stamp||0)+1
  }
  left=Math.max(0,left);top=Math.max(0,top);w=Math.min(w,im.width-left);h=Math.min(h,im.height-top);if(w<1||h<1)return;
  const key=left+':'+top+':'+w+':'+h;
  if(fog.paint||fog.key!==key){
   if(!fog.im||fog.im.width!==w||fog.im.height!==h)fog.im=new ImageData(w,h);
   const p=new Uint32Array(fog.im.data.buffer),o=fog.soft,W=im.width,keys=fog.keys,part=fog.part;
   for(let y=0,j=0;y<h;y++)for(let x=0,q=(top+y)*W+left;x<w;x++,q++,j++){
    const i=keys[q]-1;if(i<0){p[j]=0xff0b0f0d;continue}
    const f=part[q],u=f>>4,v=f&15,a=o[i]*(16-u)+o[i+1]*u,b=o[i+n]*(16-u)+o[i+n+1]*u;
    p[j]=(a*(16-v)+b*v>>8)<<24|0x0b0f0d
   }
   fog.runs=runs(p,w,h);
   im.getContext('2d').putImageData(fog.im,left,top);fog.key=key;fog.paint=false
  }
  // In the open there is nothing to lay, and stretching an empty picture over the screen costs as much as a full one.
  const list=fog.runs;if(!list.length)return;
  c.save();if(list.area<.8){c.beginPath();for(const [x,y,a,b]of list)c.rect((left+x-1)*8-ox,(top+y-1)*8-oy,(a+2)*8,(b+2)*8);c.clip()}
  c.imageSmoothingEnabled=true;c.drawImage(im,left,top,w,h,left*8-ox,top*8-oy,w*8,h*8);c.restore()
 }
 function map(c,s,w,h,pad,kx,ky){
  if(!radar||radar.w!==w||radar.h!==h)radar={w,h,dirty:true,im:canvas(w*2,h*2),...lookup(s,w*2,h*2,w,2*pad,.5/kx,.5/ky)};
  if(radar.dirty){
   let n=s.mapSize;for(let i=0;i<n*n;i++){
    const z=Ridge.height(i%n,(i/n)|0);
    radar.palette[i+1]=!s.explored[i]?0xff141b0e:s.resource[i]>0?(s.visible[i]?0xffa2bb92:0xff596f42):s.tiles[i]===2?0xff6e5636:s.tiles[i]?0xff525062:s.surfaces?.[i]===2?0xff5c6968:z>=60?0xff6c9ca8:z>=40?0xff557980:z>=16?0xff425f58:0xff2d4735
   }blit(radar.im.getContext('2d'),radar);radar.dirty=false
  }
  c.save();c.resetTransform();c.drawImage(radar.im,0,0,w,h);c.restore()
 }
 function air(c,v,i){
  if(!shade||shade.i!==i||shade.w!==v.w||shade.h!==v.h||shade.dpr!==v.dpr){
   const w=c.canvas.width,h=c.canvas.height,im=canvas(w,h),ctx=im.getContext('2d');
   if(i!=null){let g=ctx.createLinearGradient(0,0,w*.3,h);g.addColorStop(0,['#ffc27431','#3d689e48','#dd623330'][i]);g.addColorStop(.6,'#282c3902');g.addColorStop(1,['#3e271a1c','#13264243','#261c351a'][i]);ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}
   let g=ctx.createRadialGradient(w*.46,h*.42,h*.27,w*.5,h*.5,w*.66);
   g.addColorStop(0,'#100f0600');g.addColorStop(.6,'#05100b00');g.addColorStop(1,'#08100a18');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
   shade={i,w:v.w,h:v.h,dpr:v.dpr,im}
  }c.save();c.resetTransform();c.drawImage(shade.im,0,0);c.restore()
 }
 return {reset,veil,shroud,map,air,get veiled(){return fog&&{data:fog.soft,stamp:fog.stamp||0}}}
})();

