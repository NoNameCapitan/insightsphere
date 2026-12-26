
/* Original volumetric geometry for all eight vehicle classes; legacy source credits retained in SOURCES.md.
   Geometry/provenance: assets/models/SOURCES.md; editable generator: scripts/build-volume-vehicles.py. */
(function(){'use strict';
 const root=new URL('assets/models/',document.currentScript?.src||location.href),frames=32,fw=192,fh=160,cols=8;
 const models={},mapping={tank:'tank',scout:'scout',artillery:'artillery',harvester:'harvester',mcv:'mcv',hover:'hover',mech:'mech',gunship:'gunship'};
 const layered=new Set(['tank','scout','artillery','hover']);const pivots={tank:0,scout:-.35,artillery:-.45,hover:-.30};
 const widths={tank:120,scout:108,artillery:130,harvester:132,mcv:138,hover:118,mech:112,gunship:116};let started=null,ready=0,paintPixels=0;
 function img(name){return new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>resolve(null);i.src=window.__ashfrontAsset(new URL(name+'.webp',root).href);});}
 function tinted(mask,count=frames){
  const c=document.createElement('canvas');c.width=mask.width;c.height=mask.height;const g=c.getContext('2d');g.drawImage(mask,0,0);const raw=g.getImageData(0,0,c.width,c.height).data,mw=c.width;const palettes=['#fac14c','#51dfd4','#ff523d'].map(hex=>[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]),result=palettes.map(()=>[]);
  for(let f=0;f<count;f++){const sx=f%cols*fw,sy=Math.floor(f/cols)*fh;let left=fw,top=fh,right=-1,bottom=-1;for(let y=0;y<fh;y++)for(let x=0;x<fw;x++)if(raw[((sy+y)*mw+sx+x)*4+3]>0){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}if(right<left){for(const list of result)list.push(null);continue;}
   const w=right-left+1,h=bottom-top+1;for(let team=0;team<palettes.length;team++){const tile=document.createElement('canvas');tile.width=w;tile.height=h;const tg=tile.getContext('2d'),pixels=tg.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const from=((sy+top+y)*mw+sx+left+x)*4,to=(y*w+x)*4;for(let k=0;k<3;k++)pixels.data[to+k]=raw[from+k]*palettes[team][k]/255;pixels.data[to+3]=raw[from+3];}tg.putImageData(pixels,0,0);paintPixels+=w*h;result[team].push({image:tile,x:left,y:top,w,h});}
  }c.width=1;c.height=1;return result;
 }

 async function part(name,count=frames){const [base,mask]=await Promise.all([img(name),img(name+'-mark')]);if(!base)return null;return {base,frames:count,paint:mask?tinted(mask,count):null};}
 function load(){if(started)return started;started=Promise.all(Object.keys(mapping).map(async name=>{if(name==='tank'){const [body,turret,barrel]=await Promise.all(['body','turret','barrel'].map(p=>part('bastion-'+p+'64',64)));if(body&&turret&&barrel){models[name]={body,turret,barrel};ready++;return;}}if(layered.has(name)){const [body,turret]=await Promise.all([part(name+'-body'),part(name+'-turret')]);if(body&&turret){models[name]={body,turret};ready++;}}else{const base=await part(name);if(base){models[name]={single:base};if(name==='mech')models[name].walk=await part('mech-walk');ready++;}}}));return started;}
 function supports(type){return Object.prototype.hasOwnProperty.call(mapping,type);}
 function frame(angle,count=frames){return ((Math.round((angle%(Math.PI*2))/(Math.PI*2)*count)%count)+count)%count;}
 function layer(c,part,type,team,faction,angle,dx=0,dy=0){const f=frame(angle,part.frames),sx=f%cols*fw,sy=Math.floor(f/cols)*fh,w=widths[type],h=w*fh/fw;c.drawImage(FieldKit.finish(part.base,FieldKit.index(team,faction)),sx,sy,fw,fh,-w/2+dx,-h*.76+dy,w,h);if(part.paint){const p=part.paint[team===0?(faction==='spectre'?1:0):2][f];if(p)c.drawImage(p.image,-w/2+dx+p.x*w/fw,-h*.76+dy+p.y*h/fh,p.w*w/fw,p.h*h/fh);}}
 function project(type,x,y,z,angle){const k=14*widths[type]/fw;if(z>1.45)z=1.45+(z-1.45)*1.18;return [(x*Math.cos(angle)-y*Math.sin(angle))*k,((x*Math.sin(angle)+y*Math.cos(angle))*.6-z*.8)*k];}
 function draw(c,type,team=0,faction='dawn',angle=0,t=0,aimAngle=null,recoil=0,moving=false){const name=mapping[type],model=models[name];if(!model)return false;if(!Number.isFinite(angle))angle=0;if(aimAngle==null||!Number.isFinite(aimAngle))aimAngle=angle;
 c.save();if(type!=='gunship'){c.fillStyle='#07101570';c.beginPath();c.ellipse(2,3,type==='mech'?13:type==='scout'?19:type==='mcv'?29:25,type==='mech'?5:8,0,0,Math.PI*2);c.fill();}c.imageSmoothingEnabled=true;const isMoving=typeof moving==='number'?moving>.03:!!moving;if(type==='hover')c.translate(0,Math.sin(t*3.2)*.8);if(type==='gunship')c.translate(0,Math.sin(t*2.4)*.5);if(type==='mech'&&isMoving)c.translate(0,-Math.abs(Math.sin(t*Math.PI*2.2))*.7);
 if(model.body){layer(c,model.body,type,team,faction,angle);FieldKit.draw(c,type,team,faction,angle);const p=(pivots[type]||0)*14*widths[type]/fw;const stroke=model.barrel?0:recoil*2,barrel=()=>{const age=(1-recoil)*.32,k=recoil>0?(age<.045?age/.045:Math.exp(-(age-.045)/.065)):0;layer(c,model.barrel,type,team,faction,aimAngle,-Math.cos(aimAngle)*k*5.4,-Math.sin(aimAngle)*k*3.24);};if(model.barrel&&Math.sin(aimAngle)<0)barrel();layer(c,model.turret,type,team,faction,aimAngle,Math.cos(angle)*p-Math.cos(aimAngle)*stroke,Math.sin(angle)*p*.6-Math.sin(aimAngle)*stroke*.6);c.save();c.translate(Math.cos(angle)*p-Math.cos(aimAngle)*stroke,Math.sin(angle)*p*.6-Math.sin(aimAngle)*stroke*.6);FieldKit.draw(c,type,team,faction,aimAngle,'turret');c.restore();if(model.barrel&&Math.sin(aimAngle)>=0)barrel();}else layer(c,type==='mech'&&isMoving&&Math.floor(t*2.2)%2&&model.walk?model.walk:model.single,type,team,faction,angle);
 if(!model.body)FieldKit.draw(c,type,team,faction,angle);
 // Moving running gear is projected from the same 3D wheel/track coordinates as the bake.
 if(isMoving&&['tank','artillery','harvester','scout','mcv'].includes(type)){
  const side=Math.cos(angle)>=0?1:-1,tracked=['tank','artillery','harvester'].includes(type),y=side*(tracked?(type==='harvester'?2.41:2.11):type==='mcv'?2.21:1.62),xs=tracked?[-2.67,-1.60,-.53,.53,1.60,2.67]:type==='mcv'?[-2.9,-1.15,1.15,2.9]:[-1.8,0,1.8];
  c.strokeStyle='#a9ac836e';c.lineWidth=.65;const ph=t*11;
  for(const x of xs){const p=project(type,x,y,tracked?.76:.68,angle),q=project(type,x+Math.cos(ph)*.15,y,(tracked?.76:.68)+Math.sin(ph)*.15,angle);c.beginPath();c.moveTo(...p);c.lineTo(...q);c.stroke();}
  if(tracked){c.strokeStyle='#8c907763';for(let j=0;j<7;j++){const x=(((t*2.4+j*.8)%5.6+5.6)%5.6)-2.8,p=project(type,x,y,.45,angle),q=project(type,x+.08,y,.61,angle);c.beginPath();c.moveTo(...p);c.lineTo(...q);c.stroke();}}
 }
 if(type==='hover'){c.strokeStyle='#73977a65';c.lineWidth=.8;for(const side of [-1,1]){const p=project(type,-2.8,side*1.55,.82,angle);c.beginPath();c.ellipse(p[0],p[1],2+Math.sin(t*9)*.3,1.2,0,0,Math.PI*2);c.stroke();}}
 if(type==='gunship'){
  const p=project(type,-.5,0,3.90,angle);c.globalAlpha=.11;c.strokeStyle='#a9b29b';c.lineWidth=.7;c.beginPath();c.ellipse(p[0],p[1],32,13,0,0,Math.PI*2);c.stroke();
  c.globalAlpha=.65;c.strokeStyle='#2b332c';c.lineWidth=1.4;for(let i=0;i<4;i++){const a=t*38+i*Math.PI/2;c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(p[0]+Math.cos(a)*32,p[1]+Math.sin(a)*13);c.stroke();}
  const tail=project(type,-5.38,.12,3.32,angle);c.strokeStyle='#8b977e';c.lineWidth=.7;c.globalAlpha=.45;c.beginPath();c.arc(tail[0],tail[1],3,0,Math.PI*2);c.stroke();for(let j=0;j<3;j++){const a=t*51+j*Math.PI*2/3;c.beginPath();c.moveTo(tail[0],tail[1]);c.lineTo(tail[0]+Math.cos(a)*2.8,tail[1]+Math.sin(a)*3.1);c.stroke();}
 }
 c.globalAlpha=1;
 if(['tank','scout','artillery','harvester','mcv'].includes(type)&&Math.sin(angle)>.1){c.fillStyle='#e0c77d';for(const y of [-.93,.93]){const p=project(type,type==='mcv'?4:type==='harvester'?3.3:type==='scout'?2.6:3.2,y,1.73,angle);c.beginPath();c.ellipse(p[0],p[1],.9,.65,0,0,Math.PI*2);c.fill();}}
 c.restore();return true;}
 function piece(c,type,team,side,angle,key){
  const m=models[mapping[type]];if(!m)return false;
  if(key==='top'){
   if(!m.turret)return false;
   if(m.barrel)layer(c,m.barrel,type,team,side,angle);
   layer(c,m.turret,type,team,side,angle)
  }else{
   layer(c,m.body||m.single,type,team,side,angle);
   if(m.turret&&type!=='tank'&&type!=='artillery')layer(c,m.turret,type,team,side,angle)
  }
  return true
 }
 window.AshModels={load,draw,piece,supports,get ready(){return ready;},get paintPixels(){return paintPixels;},frames,framesFor:t=>models[mapping[t]]?.body?.frames||frames,source:'assets/models/SOURCES.md'};
})();

