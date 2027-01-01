/* SCORCHLINE / Sprite bank. Trimmed direction sheets rendered from our own Blender models (tools/art).
   Only the armies on the field are kept in memory. A half-size copy serves distant views and low quality. */
window.SpriteBank=(()=>{
 'use strict';
 const FRAMES=window.UNIT_FRAMES||{},sheets=new Map();let revision=0,wantFull=false,ink=1;
 const picture=path=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>resolve(null);i.src=window.__ashfrontAsset(path)});
 async function halve(im){
  const w=im.width>>1,h=im.height>>1;
  try{return await createImageBitmap(im,{resizeWidth:w,resizeHeight:h,resizeQuality:'high'})}catch{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,w,h);return c}
 }
 // Full-size pixels are loaded for close views only, or for the one machine shown on the setup screen.
 function need(name,close=wantFull){
  if(!FRAMES[name])return Promise.resolve(null);
  let s=sheets.get(name);
  if(s&&(s.full||!close||s.wide))return s.job;
  const fresh={full:s?.full||null,half:s?.half||null,wide:close,job:null};sheets.set(name,fresh);
  fresh.job=(async()=>{
   const im=await picture('assets/units/'+name+'.webp');if(!im)return null;
   // Shadows are packed at half size once and for all.
   if(name.endsWith('-cast')){let b=im;try{b=await createImageBitmap(im)}catch{}if(sheets.get(name)!==fresh)return null;fresh.half=b;return fresh}
   const half=fresh.half||await halve(im);let full=null;
   if(fresh.wide)try{full=await createImageBitmap(im)}catch{full=im}
   if(sheets.get(name)!==fresh){full?.close?.();return null}
   if(!fresh.wide){full?.close?.();full=null}
   fresh.half=half;fresh.full=full;revision++;return fresh
  })();
  return fresh.job
 }
 function keep(names){const set=new Set(names);for(const [name,s]of sheets)if(!set.has(name)){sheets.delete(name);s.full?.close?.();s.half?.close?.()}}
 // Quality decides whether full sheets are worth their memory; scale is device pixels per game pixel.
 function configure(full){wantFull=!!full;if(!wantFull){for(const s of sheets.values()){s.wide=false;s.full?.close?.();s.full=null}return false}let grow=false;for(const [name,s]of sheets)if(!s.wide){need(name);grow=true}return grow}
 const has=name=>!!sheets.get(name)?.half,parts=name=>FRAMES[name]?.parts;
 // k is game pixels per sheet pixel. Every frame knows where the ground point of its subject lies.
 function shade(c,name,part,frame,k,dx=0,dy=0){
  const s=sheets.get(name+'-cast'),f=FRAMES[name+'-cast']?.parts[part];if(!s?.half||!f)return false;const i=frame*6,w=f[i+2],h=f[i+3];
  if(w)c.drawImage(s.half,f[i],f[i+1],w,h,dx-f[i+4]*k,dy-f[i+5]*k,w*k,h*k);return true
 }
 function blit(c,name,part,frame,k,dx=0,dy=0,scale=ink){
  const s=sheets.get(name),f=FRAMES[name]?.parts[part];if(!s?.half||!f)return false;
  const i=frame*6,w=f[i+2],h=f[i+3];if(!w)return true;
  const full=s.full&&k*scale>.52,m=full?1:.5;Optics.unit(c,name,f[i],f[i+1],w,h,dx-f[i+4]*k,dy-f[i+5]*k,w*k,h*k);if(Optics.ghost)return true;
  c.drawImage(full?s.full:s.half,f[i]*m,f[i+1]*m,w*m,h*m,dx-f[i+4]*k,dy-f[i+5]*k,w*k,h*k);return true
 }
 const count=(name,part)=>(FRAMES[name]?.parts[part]?.length||0)/6;
 return {need,keep,configure,has,parts,count,blit,shade,view(scale){ink=scale},get revision(){return revision},get bytes(){let n=0;for(const s of sheets.values())for(const b of [s.full,s.half])if(b)n+=b.width*b.height*4;return n},frames:FRAMES}
})();
