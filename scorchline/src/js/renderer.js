
/* Scorchline Render 2 — bounded 2.5D rendering pipeline, no external runtime. */
(()=>{'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const presets={high:{dpr:2,lights:36,shadows:80,ash:60,lightScale:.4},balanced:{dpr:1.5,lights:22,shadows:48,ash:32,lightScale:.3},low:{dpr:.74,lights:10,shadows:16,ash:12,lightScale:.2}};
const SAVED='ashfall-graphics-v1';
// Versions 15 to 17 wrote the player's choice under a wrong name and never read it back. Pick it up once and clean.
function remembered(){let q=null;try{q=localStorage.getItem(SAVED);const lost=Object.keys(localStorage).filter(k=>k===''||/^\d+:\d+:[\d.]+:/.test(k));for(const k of lost){const v=localStorage.getItem(k);if(v==='auto'||presets[v])q=v;localStorage.removeItem(k)}if(lost.length&&q)localStorage.setItem(SAVED,q)}catch{}return q==='auto'||presets[q]?q:'auto'}
class FixedClock{
 constructor(hz=30,maxSteps=5){this.step=1/hz;this.maxSteps=maxSteps;this.reset();}
 reset(){this.accumulator=0;this.steps=0;}
 advance(seconds,tick,beforeStep){this.accumulator+=clamp(Number.isFinite(seconds)?seconds:0,0,.25);let steps=0;while(this.accumulator+1e-9>=this.step&&steps<this.maxSteps){beforeStep?.();tick(this.step);this.accumulator-=this.step;steps++;}if(steps===this.maxSteps&&this.accumulator>=this.step)this.accumulator%=this.step;this.steps=steps;return clamp(this.accumulator/this.step,0,1);}
}
function create(){
 const make=()=>document.createElement('canvas'),lightmap=make(),glows=new Map(),shadows=new Map(),previous=new Map(),clock=new FixedClock();
 let quality=remembered();
 let level='high',width=0,height=0,scale=.3,frameLights=[],shadowCount=0,view=null,camera=null,frameStart=0,slowTime=0,fastTime=0;
 const reducedMotion=!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const stats={version:'2.0',drawn:0,culled:0,lights:0,shadows:0,frameMs:0,dpr:1,groundPixels:0};
 const current=()=>presets[quality==='auto'?level:quality];
 function configure(value){if(value!=='auto'&&!presets[value])return false;quality=value;slowTime=0;fastTime=0;if(value==='auto')level=width<700?'balanced':'high';try{localStorage.setItem(SAVED,value);}catch{}return true;}
 function begin(v,cam){view=v;camera=cam;frameStart=performance.now();width=v.w;height=v.h;scale=current().lightScale;const w=Math.max(1,Math.ceil(width*scale)),h=Math.max(1,Math.ceil(height*scale));if(lightmap.width!==w||lightmap.height!==h){lightmap.width=w;lightmap.height=h;}frameLights=[];shadowCount=0;stats.drawn=stats.culled=stats.lights=stats.shadows=stats.groundPixels=0;stats.dpr=v.dpr;}
 function capture(units){previous.clear();for(const u of units)previous.set(u.id,{x:u.x,y:u.y,angle:u.angle,aimAngle:u.aimAngle??u.angle});}
 function position(e,alpha=1){const p=previous.get(e.id);if(!p||e.kind!=='unit')return {x:e.x,y:e.y,angle:e.angle,aimAngle:e.aimAngle??e.angle};const a=clamp(alpha,0,1),turn=(from,to)=>from+(((to-from+Math.PI*3)%(Math.PI*2))-Math.PI)*a;return{x:p.x+(e.x-p.x)*a,y:p.y+(e.y-p.y)*a,angle:turn(p.angle,e.angle),aimAngle:turn(p.aimAngle,e.aimAngle??e.angle)};}
 function screen(x,y){return{x:((x-y)*30-camera.x)*camera.zoom+width/2,y:((x+y)*15-Ridge.height(x,y)-camera.y)*camera.zoom+height/2};}
 function collect(groups,alpha=1){const out=[];for(const group of groups)for(const e of group.items){if(group.test&&!group.test(e))continue;const pos=group.kind==='unit'?position(e,alpha):e,p=screen(pos.x,pos.y),pad=(['building','remnant'].includes(group.kind)?230:group.kind==='unit'||group.kind==='clutter'?140:70)*Math.max(1,camera.zoom);if(p.x< -pad||p.x>width+pad||p.y< -pad||p.y>height+pad){stats.culled++;continue;}out.push({e,kind:group.kind,x:pos.x,y:pos.y,angle:pos.angle,aimAngle:pos.aimAngle,depth:pos.x+pos.y-Ridge.height(pos.x,pos.y)/15+(['building','remnant'].includes(group.kind)?.15:group.kind==='unit'?.3:group.kind==='node'?.1:0)+(group.flying?.(e)?3:0)});}out.sort((a,b)=>a.depth-b.depth);stats.drawn=out.length;return out;}
 // One idle-camera tile. Cache on the second stationary frame, bypass on pans and shakes.
 let tile=null,frame='',hits=0;
 function dirty(){hits=0;frame=''}
 function ground(c,image,originX,originY){
  const t=c.getTransform(),k=[width,height,t.a,t.d,t.e,t.f].join(':');
  if(k!==frame){frame=k;hits=0}
  if(++hits<2||c.canvas.width*c.canvas.height>4300000){base(c,image,originX,originY);return}
  if(!tile)tile=make();
  if(hits===2){
   tile.width=c.canvas.width;tile.height=c.canvas.height;
   const m=tile.getContext('2d',{alpha:false});
   m.fillStyle='#142117';m.fillRect(0,0,tile.width,tile.height);m.setTransform(t);base(m,image,originX,originY)
  }
  c.save();c.resetTransform();c.drawImage(tile,0,0);c.restore()
 }
 function base(c,image,originX,originY){const left=camera.x-width/2/camera.zoom,top=camera.y-height/2/camera.zoom,x=clamp(Math.floor(left+originX)-2,0,image.width),y=clamp(Math.floor(top+originY)-2,0,image.height),right=clamp(Math.ceil(left+originX+width/camera.zoom)+2,0,image.width),bottom=clamp(Math.ceil(top+originY+height/camera.zoom)+2,0,image.height),w=right-x,h=bottom-y;if(w>0&&h>0){c.drawImage(image,x,y,w,h,x-originX,y-originY,w,h);stats.groundPixels=w*h;}}
 function glow(color){if(glows.has(color))return glows.get(color);const canvas=make();canvas.width=canvas.height=96;const c=canvas.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);g.addColorStop(0,color);g.addColorStop(.2,color);g.addColorStop(.48,color+'66');g.addColorStop(1,color+'00');c.fillStyle=g;c.fillRect(0,0,96,96);if(glows.size>=12)glows.delete(glows.keys().next().value);glows.set(color,canvas);return canvas;}
 function addLight(x,y,z=0,radius=50,color='#f3bf73',strength=.4){if(frameLights.length>=current().lights)return false;if(window.Access?.calm)strength=Math.min(.3,strength*.5);const p=screen(x,y);p.y-=z*camera.zoom;const r=radius*camera.zoom;if(p.x< -r||p.y< -r||p.x>width+r||p.y>height+r)return false;frameLights.push({x:p.x,y:p.y,r,color,strength,mx:x,my:y,mz:z});return true;}
 function shadow(c,x,y,size=24,height=12,flying=false){if(shadowCount>=current().shadows)return;const w=Math.round(clamp(size*2.8,20,230)),h=Math.round(clamp(size*1.5,12,135)),cacheKey=w+':'+h;let im=shadows.get(cacheKey);if(!im){im=make();im.width=w;im.height=h;const g=im.getContext('2d');g.save();g.translate(w/2,h/2);g.scale(1,.45);const gradient=g.createRadialGradient(0,0,1,0,0,w*.46);gradient.addColorStop(0,'#070d13a0');gradient.addColorStop(.4,'#070d1360');gradient.addColorStop(1,'#070d1300');g.fillStyle=gradient;g.fillRect(-w/2,-h,w,h*2);g.restore();if(shadows.size>=24)shadows.delete(shadows.keys().next().value);shadows.set(cacheKey,im);}c.save();c.globalAlpha=flying?.34:.34;c.translate((x-y)*30,(x+y)*15-Ridge.height(x,y));c.drawImage(im,-w/2+height*.45,-h/2+height*.22);c.restore();shadowCount++;stats.shadows=shadowCount;}
 function illuminate(c,tint='dust',storm=false){
  // Small and sparse sources do not need a full screen light buffer.
  if(frameLights.length<=8||current()===presets.low){
   c.save();c.setTransform(view.dpr,0,0,view.dpr,0,0);
   if(storm){c.fillStyle='#453e2810';c.fillRect(0,0,width,height)}
   c.globalCompositeOperation='lighter';c.imageSmoothingEnabled=true;
   for(const f of frameLights){c.globalAlpha=clamp(f.strength,0,1);c.drawImage(glow(f.color),f.x-f.r,f.y-f.r,2*f.r,2*f.r)}
   c.restore();stats.lights=frameLights.length;return
  }
  const l=lightmap.getContext('2d');l.setTransform(1,0,0,1,0,0);l.clearRect(0,0,lightmap.width,lightmap.height);l.globalCompositeOperation='lighter';for(const f of frameLights){l.globalAlpha=clamp(f.strength,0,1);const r=f.r*scale;l.drawImage(glow(f.color),f.x*scale-r,f.y*scale-r,r*2,r*2);}l.globalAlpha=1;l.globalCompositeOperation='source-over';c.save();c.setTransform(view.dpr,0,0,view.dpr,0,0);if(storm){c.fillStyle='#453e2810';c.fillRect(0,0,width,height)}if(frameLights.length){c.globalCompositeOperation='lighter';c.imageSmoothingEnabled=true;c.drawImage(lightmap,0,0,width,height)}c.restore();stats.lights=frameLights.length;}
 function end(dt=.016){const ms=Math.max(0,performance.now()-frameStart);stats.frameMs=stats.frameMs?stats.frameMs*.92+ms*.08:ms;if(quality!=='auto')return false;// The browser may defer rendering until after the CPU frame. Include its cadence.
  if(dt>.036||stats.frameMs>24){slowTime+=dt;fastTime=0;}else if(stats.frameMs<12&&dt<.021){fastTime+=dt;slowTime=Math.max(0,slowTime-dt);}else{slowTime=Math.max(0,slowTime-dt*.5);fastTime=0;}const order=['low','balanced','high'],i=order.indexOf(level);if(slowTime>1.35&&i>0){level=order[i-1];slowTime=0;fastTime=0;return true;}if(fastTime>12&&i<2&&width>=700){level=order[i+1];fastTime=0;return true;}return false;}
 function reset(){dirty();previous.clear();clock.reset();frameLights=[];}
 return {get lightList(){return frameLights},begin,collect,ground,dirty,shadow,addLight,illuminate,end,capture,position,configure,reset,clock,stats,reducedMotion,get quality(){return quality},get resolvedQuality(){return quality==='auto'?level:quality},get preset(){return current()},get cacheEntries(){return {glows:glows.size,shadows:shadows.size}},get previousCount(){return previous.size},dpr(device=1,w=1200){if(quality==='auto'&&!width&&w<700)level='balanced';return Math.min(device,current().dpr);}};
}
window.AshRenderer={create,FixedClock,presets,version:'2.0'};
})();

