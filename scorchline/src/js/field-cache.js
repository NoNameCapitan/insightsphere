
/* Project visibility once for the terrain. Reuse the palette and radar surface on camera moves. */
window.FieldCache=(()=>{
 let fog,radar,shade;
 function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
 function reset(){fog=radar=null}
 function lookup(s,w,h,x0,y0,dx,dy){
  const keys=new Uint16Array(w*h),n=s.mapSize;
  for(let y=0;y<h;y++){
   const b=(y+.5-y0)*dy/30;
   for(let x=0;x<w;x++){
    const a=(x+.5-x0)*dx/60,xx=b+a,yy=b-a;
    if(xx< -4||yy< -4||xx>=n||yy>=n)continue;
    let z=0;for(let j=0;j<6;j++)z=Ridge.height(xx+z,yy+z)/30;
    const i=Math.round(xx+z),k=Math.round(yy+z);
    if(i>=0&&k>=0&&i<n&&k<n)keys[y*w+x]=1+i+k*n
   }
  }return {keys,data:new ImageData(w,h),palette:new Uint32Array(n*n+1)}
 }
 function blit(c,b){
  const p=new Uint32Array(b.data.data.buffer),k=b.keys,colors=b.palette;
  for(let j=0;j<p.length;j++)p[j]=colors[k[j]];
  c.putImageData(b.data,0,0)
 }
 function veil(s,im,ox,oy){
  if(!im)return;
  if(!fog)fog=lookup(s,im.width,im.height,ox/8,oy/8,8,8);
  let dirty=false;
  for(let i=0;i<s.visible.length;i++){
    const v=s.visible[i]?0:s.explored[i]?0x981b1207:0xf4150e05;
    if(v!==fog.palette[i+1]){fog.palette[i+1]=v;dirty=true}
  }
  if(dirty)blit(im.getContext('2d'),fog);
  if(radar)radar.dirty=true
 }
 function map(c,s,w,h,pad,kx,ky){
  if(!radar||radar.w!==w||radar.h!==h)radar={w,h,dirty:true,im:canvas(w*2,h*2),...lookup(s,w*2,h*2,w,2*pad,.5/kx,.5/ky)};
  if(radar.dirty){
   let n=s.mapSize;for(let i=0;i<n*n;i++){
    const z=Ridge.height(i%n,(i/n)|0);
    radar.palette[i+1]=!s.explored[i]?0xff141b0e:s.resource[i]>0?(s.visible[i]?0xffa2bb92:0xff596f42):s.tiles[i]?0xff525062:s.surfaces?.[i]===2?0xff5c6968:z>44?0xff557980:z>22?0xff425f58:0xff2d4735
   }blit(radar.im.getContext('2d'),radar);radar.dirty=false
  }
  c.save();c.resetTransform();c.drawImage(radar.im,0,0,w,h);c.restore()
 }
 function air(c,v,i){
  if(!shade||shade.i!==i||shade.w!==v.w||shade.h!==v.h||shade.dpr!==v.dpr){
   const w=c.canvas.width,h=c.canvas.height,im=canvas(w,h),ctx=im.getContext('2d');
   if(i!=null){let g=ctx.createLinearGradient(0,0,w*.3,h);g.addColorStop(0,['#ffc27431','#3d689e48','#dd623330'][i]);g.addColorStop(.6,'#282c3902');g.addColorStop(1,['#3e271a1c','#13264243','#261c351a'][i]);ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}
   let g=ctx.createRadialGradient(w*.46,h*.42,h*.27,w*.5,h*.5,w*.66);
   g.addColorStop(0,'#100f0600');g.addColorStop(.52,'#05100b08');g.addColorStop(1,'#08100a58');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
   shade={i,w:v.w,h:v.h,dpr:v.dpr,im}
  }c.save();c.resetTransform();c.drawImage(shade.im,0,0);c.restore()
 }
 return {reset,veil,map,air}
})();

