/* SCORCHLINE / Places. Names of heights, passes and landmarks on the ground and on the minimap.
   Reads the layout (Lands.names) and draws only; nothing here is saved. */
window.Places=(()=>{
 'use strict';
 const L=Echo.L,HELD=4.6,TONE=['#eee6c4','#c9ec96','#ff9f79','#ffd66b'];
 let cache=null;
 // Which places exist, how high they are and who stands there. Two looks a second are enough.
 function list(s,seen){
  if(!s?.started||!window.Lands||s.mission?.watch)return [];
  if(!cache||cache.s!==s||cache.key!==s.runKey+'|'+s.layout+'|'+AshI18n.language){
   const all=Lands.names(s);cache={s,key:s.runKey+'|'+s.layout+'|'+AshI18n.language,at:-9,all:all.map(p=>({...p,z:p.kind==='height'?Ridge.height(p.x,p.y):0,held:0}))};
  }
  if(Math.abs(s.time-cache.at)>=.5){
   cache.at=s.time;
   for(const p of cache.all){let own=0,foe=0;for(const u of s.units){if(u.hp<=0||Math.abs(u.x-p.x)>HELD||Math.abs(u.y-p.y)>HELD)continue;if(u.team===0)own++;else if(seen(u))foe++}p.held=own&&foe?3:own?1:foe?2:0}
  }
  return cache.all;
 }
 const pips=p=>p.kind!=='height'?0:Math.max(1,Depth.tier(p.z));
 // Peak: triangle; pass: two rocks with a gap; landmark: square.
 function sign(c,p,r,color){
  c.fillStyle=color;c.beginPath();
  if(p.kind==='height'){c.moveTo(0,-r);c.lineTo(r,r*.75);c.lineTo(-r,r*.75);c.closePath()}
  else if(p.kind==='pass'){c.rect(-r,-r*.8,r*.62,r*1.6);c.rect(r*.38,-r*.8,r*.62,r*1.6)}
  else c.rect(-r*.7,-r*.7,r*1.4,r*1.4);
  c.fill();
 }
 function near(s,x,y,reach=15){let best=null,d=reach;for(const p of cache&&cache.s===s?cache.all:[]){const q=Math.hypot(p.x-x,p.y-y);if(q<d){d=q;best=p}}return best}
 // Minimap: signs only, the name goes to the caption line of the radar.
 function map(c,s,toMap,seen,at){
  const all=list(s,seen);if(!all.length)return '';
  c.save();for(const p of all){const q=toMap(p.x,p.y),on=at&&Math.hypot(p.x-at.x,p.y-at.y)<.1;c.save();c.translate(q.x,q.y);sign(c,p,on?7.4:6,'#0d150ed9');sign(c,p,on?5.6:4,TONE[p.held]);c.restore()}c.restore();
 }
 function caption(s,x,y,reach){const p=near(s,x,y,reach);if(!p)return null;const who=['',L('наші','ours','наши'),L('ворог','enemy','враг'),L('бій','fighting','бой')][p.held];return {p,text:(p.kind==='height'?'▲'.repeat(pips(p))+' ':p.kind==='pass'?'▮▯▮ ':'■ ')+p.text+(who?'  ·  '+who:'')}}
 // Ground: a plate over the place. It steps back when the camera is close or an objective says the same thing.
 function field(c,s,iso,seen,{zoom=1,marks=[],inside}={}){
  const all=list(s,seen);if(!all.length)return;const k=1/Math.max(.45,zoom),far=Math.min(1,Math.max(.42,1.55-zoom*.62));
  c.save();c.textAlign='center';c.font='600 11px "Segoe UI",system-ui,sans-serif';
  for(const p of all){
   const q=iso(p.x,p.y);if(inside&&!inside(q))continue;if(marks.some(m=>Math.abs(m.x-p.x)+Math.abs(m.y-p.y)<4))continue;
   c.save();c.translate(q.x,q.y);c.scale(k,k);c.globalAlpha=far;
   const w=c.measureText(p.text).width,n=pips(p),lead=n?n*8+4:14,half=(w+lead)/2+7,y=-46;
   c.strokeStyle='#0d150e88';c.lineWidth=3;c.beginPath();c.moveTo(0,-4);c.lineTo(0,y+9);c.stroke();c.strokeStyle=TONE[p.held]+'aa';c.lineWidth=1;c.stroke();
   c.fillStyle='#10190fcc';c.fillRect(-half,y-9,half*2,18);c.fillStyle=TONE[p.held];c.fillRect(-half,y+8,half*2,1.4);
   if(n)for(let i=0;i<n;i++){c.save();c.translate(-half+9+i*8,y);sign(c,p,3.6,TONE[p.held]);c.restore()}else{c.save();c.translate(-half+11,y);sign(c,p,4.4,TONE[p.held]);c.restore()}
   c.fillStyle='#f0ead2';c.fillText(p.text,lead/2,y+4);c.restore();
  }
  c.restore();
 }
 // Objective plate: the same size on the screen at any distance of the camera.
 function plate(c,text,zoom){
  const k=1/Math.max(.45,Math.min(1.25,zoom));c.save();c.globalAlpha=.95;c.translate(0,-62);c.scale(k,k);c.font='700 11.5px "Segoe UI",system-ui,sans-serif';c.textAlign='center';
  const w=c.measureText(text).width/2+8;c.fillStyle='#12160ce6';c.fillRect(-w,-10,w*2,20);c.fillStyle='#ffcf5c';c.fillRect(-w,-10,w*2,1.6);c.beginPath();c.moveTo(-5,10);c.lineTo(5,10);c.lineTo(0,16);c.closePath();c.fill();c.fillStyle='#ffe9b0';c.fillText(text,0,4.4);c.restore();
 }
 return {list,map,field,near,caption,pips,plate};
})();
