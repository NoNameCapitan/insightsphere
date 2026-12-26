
/* Scorchline aftermath: ground that remembers the fighting.
   Scars are stamped once into the cached terrain canvas (no per-frame cost), kept in the save
   as a bounded list and replayed when terrain is rebuilt. Low alpha, dark, never bright:
   they read as history under the units, not as clutter on top of them. Cosmetic only. */
(()=>{'use strict';
const TAU=Math.PI*2,CAP=720,KINDS=new Set(['burn','crater','rubble']);
const round=v=>Math.round(v*100)/100;
function rng(seed){let s=(seed>>>0)||1;return()=>{s=Math.imul(s^(s>>>15),2246822507);s=Math.imul(s^(s>>>13),3266489909);s^=s>>>16;return(s>>>0)/4294967296;};}
function blot(c,x,y,rx,ry,r,color,alpha,rough=.42,rot=0){c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();const cr=Math.cos(rot),sr=Math.sin(rot);for(let i=0;i<16;i++){const a=i/16*TAU,k=1-rough+r()*rough*1.4,ex=Math.cos(a)*rx*k,ey=Math.sin(a)*rx*k;const px=x+ex*cr-ey*sr,py=y+(ex*sr+ey*cr)*(ry/rx);i?c.lineTo(px,py):c.moveTo(px,py);}c.closePath();c.fill();}
function streaks(c,x,y,rx,ry,r,n,color,alpha){c.strokeStyle=color;for(let i=0;i<n;i++){const a=r()*TAU,l=.55+r()*.6;c.globalAlpha=alpha*(.5+r()*.5);c.lineWidth=1+r()*1.6;c.beginPath();c.moveTo(x+Math.cos(a)*rx*.25,y+Math.sin(a)*ry*.25);c.lineTo(x+Math.cos(a)*rx*(1+l),y+Math.sin(a)*ry*(1+l));c.stroke();}}
function shards(c,x,y,rx,ry,r,n,alpha,size){for(let i=0;i<n;i++){const a=r()*TAU,d=.25+Math.sqrt(r())*.9,px=x+Math.cos(a)*rx*d,py=y+Math.sin(a)*ry*d,w=size*(.7+r()*1.1),h=size*(.4+r()*.6),b=r()*TAU;c.globalAlpha=alpha*(.6+r()*.4);c.fillStyle=['#5b5951','#3d3c36','#5e3d27','#6f6c62'][i%4];c.beginPath();c.moveTo(px+Math.cos(b)*w,py+Math.sin(b)*h);c.lineTo(px+Math.cos(b+2.1)*w*.7,py+Math.sin(b+2.1)*h);c.lineTo(px+Math.cos(b+4)*w,py+Math.sin(b+4)*h*.8);c.closePath();c.fill();c.globalAlpha*=.6;c.fillStyle='#0b0a08';c.fillRect(px-w*.3,py+h*.5,w*.9,1);}}
function specks(c,x,y,rx,ry,r,n,colors,alpha,size){for(let i=0;i<n;i++){const a=r()*TAU,d=Math.sqrt(r());c.globalAlpha=alpha*(.6+r()*.4);c.fillStyle=colors[i%colors.length];const w=size*(.6+r()),h=size*(.35+r()*.5);c.fillRect(x+Math.cos(a)*rx*d-w/2,y+Math.sin(a)*ry*d-h/2,w,h);}}
// Draw one scar in terrain space; iso() maps cells to pixels relative to the terrain origin.
function draw(c,s,iso){
 if(!s||!KINDS.has(s.k))return;const p=iso(s.x,s.y),r=rng(s.r||1),size=Math.max(.3,Math.min(3,s.s||1));c.save();
 if(s.k==='burn'){
  // A wreck burned here: oily soot, then torn plate and ash.
  const rot=r()*TAU;blot(c,p.x,p.y,26*size,12*size,r,'#100f0b',.22,.55,rot);blot(c,p.x+(r()-.5)*6,p.y+(r()-.5)*3,13*size,6*size,r,'#060504',.26,.5,rot+1);
  streaks(c,p.x,p.y,20*size,9*size,r,7,'#0d0c09',.2);specks(c,p.x,p.y,28*size,13*size,r,10,['#8a8577','#6f6b5f'],.2,1.6);
  shards(c,p.x,p.y,24*size,11*size,r,7+Math.round(size*3),.75,2.6*size);
 }else if(s.k==='crater'){
  if(size>.8){
   blot(c,p.x,p.y,27*size,13*size,r,'#221c16',.36,.44);
   blot(c,p.x,p.y+.7,16*size,8*size,r,'#c19d69',.56,.26);
   blot(c,p.x,p.y-.8,15*size,7.6*size,r,'#211d18',.83,.23);
   blot(c,p.x+2,p.y+1.3,10*size,5*size,r,'#6d5841',.69,.32);
   shards(c,p.x,p.y,22*size,10*size,r,15,.88,2.7*size);
   specks(c,p.x,p.y,24*size,12*size,r,17,['#beab83','#2a241f'],.66,1.8);
  }
  // Shell crater: dark bowl, a lighter thrown-up rim, clods around it.
  blot(c,p.x,p.y,14*size,7*size,r,'#1a160f',.22,.35);blot(c,p.x,p.y+.5,8*size,3.8*size,r,'#0b0906',.24,.3);c.globalAlpha=.24;c.strokeStyle='#8a7854';c.lineWidth=1.8;c.beginPath();c.ellipse(p.x,p.y-.5,13*size,6*size,0,Math.PI*1.05,Math.PI*1.95);c.stroke();
  streaks(c,p.x,p.y,14*size,7*size,r,5,'#2a2216',.18);specks(c,p.x,p.y,21*size,10*size,r,8,['#3b3324','#5a4c33'],.45,2.4);
 }else{
  // A structure stood here: rubble field, soot shadow and a few broken beams.
  blot(c,p.x,p.y,42*size,21*size,r,'#14120d',.28);
  for(let i=0;i<9+Math.round(size*5);i++){const a=r()*TAU,d=Math.sqrt(r()),x=p.x+Math.cos(a)*34*size*d,y=p.y+Math.sin(a)*16*size*d,w=3+r()*7,h=2+r()*4;c.globalAlpha=.38+r()*.22;c.fillStyle=['#4b4a44','#3a3833','#5d594f','#2d2b27'][i%4];c.beginPath();c.moveTo(x-w,y);c.lineTo(x-w*.3,y-h);c.lineTo(x+w,y-h*.4);c.lineTo(x+w*.6,y+h*.3);c.closePath();c.fill();}
  c.globalAlpha=.32;c.strokeStyle='#26241f';c.lineWidth=1.4;for(let i=0;i<3;i++){const a=r()*TAU,x=p.x+Math.cos(a)*20*size*r(),y=p.y+Math.sin(a)*9*size*r(),l=8+r()*12,b=r()*Math.PI;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(b)*l,y+Math.sin(b)*l*.5);c.stroke();}
 }
 c.restore();
}
function record(state,kind,x,y,size=1){
 if(!state||!KINDS.has(kind)||!Number.isFinite(x)||!Number.isFinite(y))return null;
 const list=Array.isArray(state.scars)?state.scars:(state.scars=[]);
 // Do not pile a dozen identical marks onto one spot: merge into the nearest recent scar.
 for(let i=list.length-1;i>=Math.max(0,list.length-40);i--){const o=list[i];if(o.k===kind&&Math.abs(o.x-x)<.35&&Math.abs(o.y-y)<.35){o.s=round(Math.min(3,o.s+.08));return null;}}
 const scar={k:kind,x:round(x),y:round(y),s:round(Math.max(.3,Math.min(3,size))),r:(Math.random()*4294967295)>>>0};list.push(scar);if(list.length>CAP)list.splice(0,list.length-CAP);return scar;
}
// Saves are data: keep only well-formed scars inside the current map.
function sanitize(state){
 const n=state?.mapSize||state?.N||80;if(!state)return;if(!Array.isArray(state.scars)){if(state.scars!=null)delete state.scars;return;}
 state.scars=state.scars.filter(s=>s&&KINDS.has(s.k)&&Number.isFinite(s.x)&&Number.isFinite(s.y)&&s.x>=0&&s.y>=0&&s.x<n&&s.y<n&&Number.isFinite(s.s)).slice(-CAP).map(s=>({k:s.k,x:round(s.x),y:round(s.y),s:round(Math.max(.3,Math.min(3,s.s))),r:(Number(s.r)>>>0)||1}));
}
function replay(c,state,iso){if(!Array.isArray(state?.scars))return;for(const s of state.scars)draw(c,s,iso);}
window.ScorchAftermath={record,draw,replay,sanitize,cap:CAP};
})();

