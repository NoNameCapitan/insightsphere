/* SCORCHLINE / Umbra. True shadows of vehicles, soldiers and buildings, cast by the lamp of tools/art/forge.py.
   Every shadow goes opaque into one layer and the layer is laid on the ground once, so crossing shadows never add up.
   Low quality skips the layer and draws the same pictures straight on the ground. */
window.Umbra=(()=>{
 'use strict';
 const BUDGET={high:260,balanced:200,low:110},STILL={high:420,balanced:300,low:80},sheet=()=>{const a=document.createElement('canvas');return [a,a.getContext('2d')]},[pad,pc]=sheet(),[rest,rc]=sheet(),HOLD=250;
 // What stands keeps its shadows in a second layer while the camera rests: where it was, when it was painted, how many it holds.
 let seen='',held='',since=0,many=0;
 // Ground shift of a shadow for one game pixel of height: right along the screen, slightly down.
 const LEAN=[.95/.8,.45*.6/.8];
 let c=null,g=null,k=1,left=0,more=0,layer=false,depth=.5,m=null,w=0,h=0,used=0;
 function begin(ctx,quality,dark=.55,dpr=1){
  c=ctx;left=BUDGET[quality]??BUDGET.balanced;more=STILL[quality]??STILL.balanced;layer=quality!=='low';depth=dark;used=0;m=c.getTransform();
  if(!layer){g=c;c.save();c.globalAlpha=dark*.8;return}
  k=1/Math.max(1,dpr*.8); // one to one with the screen: laying a stretched layer costs five times as much
  w=Math.ceil(c.canvas.width*k);h=Math.ceil(c.canvas.height*k);
  if(pad.width<w||pad.height<h){pad.width=Math.max(pad.width,w);pad.height=Math.max(pad.height,h)}
  clean(pc);g=pc
 }
 const clean=q=>{q.setTransform(1,0,0,1,0,0);q.clearRect(0,0,w,h);q.setTransform(m.a*k,m.b*k,m.c*k,m.d*k,m.e*k,m.f*k);q.globalAlpha=1;q.imageSmoothingEnabled=true};
 // Shadows of things that stand. Call it after the moving ones: it has a budget of its own. stamp names what stands on the map.
 function still(stamp,paint){
  if(!g)return;left=more;if(!layer){paint();return}
  const key=[w,h,m.a,m.e,m.f,stamp].join(),now=performance.now();
  if(key!==seen){seen=key;held='';paint();return}
  if(held!==key||now-since>HOLD){
   if(rest.width<w||rest.height<h){rest.width=Math.max(rest.width,w);rest.height=Math.max(rest.height,h)}
   const was=used;clean(rc);g=rc;paint();g=pc;many=used-was;used=was;held=key;since=now
  }
  used+=many;pc.setTransform(1,0,0,1,0,0);pc.drawImage(rest,0,0,w,h,0,0,w,h)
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
 return {begin,cast,still,flush,LEAN,get count(){return used},get bytes(){return (pad.width*pad.height+rest.width*rest.height)*4}}
})();
