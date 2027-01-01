/* SCORCHLINE / Umbra. True shadows of vehicles, soldiers and buildings, cast by the lamp of tools/art/forge.py.
   Every shadow goes opaque into one layer and the layer is laid on the ground once, so crossing shadows never add up.
   Low quality skips the layer and draws the same pictures straight on the ground. */
window.Umbra=(()=>{
 'use strict';
 const BUDGET={high:420,balanced:240,low:110},FINE={high:.72,balanced:.5},pad=document.createElement('canvas'),pc=pad.getContext('2d');
 // Ground shift of a shadow for one game pixel of height: right along the screen, slightly down.
 const LEAN=[.95/.8,.45*.6/.8];
 let c=null,g=null,k=1,left=0,layer=false,depth=.5,m=null,w=0,h=0,used=0;
 function begin(ctx,quality,dark=.55,dpr=1){
  c=ctx;left=BUDGET[quality]??BUDGET.balanced;layer=quality!=='low';depth=dark;used=0;m=c.getTransform();
  if(!layer){g=c;c.save();c.globalAlpha=dark*.8;return}
  k=(FINE[quality]||.5)/Math.max(1,dpr*.8);w=Math.ceil(c.canvas.width*k);h=Math.ceil(c.canvas.height*k);
  if(pad.width<w||pad.height<h){pad.width=Math.max(pad.width,w);pad.height=Math.max(pad.height,h)}
  pc.setTransform(1,0,0,1,0,0);pc.clearRect(0,0,w,h);pc.setTransform(m.a*k,m.b*k,m.c*k,m.d*k,m.e*k,m.f*k);pc.globalAlpha=1;pc.imageSmoothingEnabled=true;g=pc
 }
 // One shadow: paint gets a context whose origin is the ground point of the caster.
 function cast(x,y,paint,alpha=1){
  if(!g||left<=0)return false;left--;used++;const keep=g.globalAlpha;g.translate(x,y);if(alpha<1)g.globalAlpha=keep*alpha;paint(g);if(alpha<1)g.globalAlpha=keep;g.translate(-x,-y);return true
 }
 function flush(){
  if(!g)return;if(!layer)c.restore();
  else if(used){c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=depth;c.imageSmoothingEnabled=true;c.drawImage(pad,0,0,w,h,0,0,w/k,h/k);c.restore()}
  g=null
 }
 return {begin,cast,flush,LEAN,get count(){return used},get bytes(){return pad.width*pad.height*4}}
})();
