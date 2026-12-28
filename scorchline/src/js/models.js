/* Vehicle sprites of both armies: direction atlases rendered from our own Blender models (tools/art/vehicles.py). */
(function(){'use strict';
 const TAU=Math.PI*2,fw=192,fh=160,cols=8,PX=14;
 const parts={tank:['body','turret','barrel'],scout:['body','turret'],artillery:['body','turret'],hover:['body','turret'],harvester:['body','full'],mcv:['body'],mech:['body','walk','walk2'],gunship:['body']};
 const widths={tank:120,scout:112,artillery:128,harvester:132,mcv:138,hover:120,mech:116,gunship:120};
 const turrets=new Set(['tank','scout','artillery','hover']),models={dawn:{},legion:{}},teal=new WeakMap();let started=null,ready=0;
 const count=type=>type==='tank'?64:32;
 function img(path){return new Promise(resolve=>{const i=new Image();i.onload=async()=>{try{resolve(await createImageBitmap(i))}catch{resolve(i)}};i.onerror=()=>resolve(null);i.src=window.__ashfrontAsset('assets/units/'+path+'.webp')})}
 function load(){return started??=Promise.all(Object.keys(models).flatMap(army=>Object.keys(parts).map(async type=>{
  const list=await Promise.all(parts[type].map(p=>img(army+'-'+type+'-'+p)));if(!list[0])return;
  models[army][type]=Object.fromEntries(parts[type].map((p,i)=>[p,list[i]]));ready++
 })))}
 // Spectre fields Dawn hulls in cold grey with cyan panels. Repainted once per atlas.
 function repaint(base){
  let c=teal.get(base);if(c)return c;c=document.createElement('canvas');c.width=base.width;c.height=base.height;const g=c.getContext('2d');g.drawImage(base,0,0);
  try{const im=g.getImageData(0,0,c.width,c.height),d=im.data;
   for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const r=d[i],v=d[i+1],b=d[i+2],sat=r-b,l=.3*r+.58*v+.12*b;
    if(r>70&&sat>r*.52){d[i]=l*.28;d[i+1]=Math.min(255,l*1.12);d[i+2]=Math.min(255,l*1.1)}else if(l>16){d[i]=l*.86;d[i+1]=l*.99;d[i+2]=l*1.04}}
   g.putImageData(im,0,0)}catch{}
  teal.set(base,c);return c
 }
 const supports=type=>Object.prototype.hasOwnProperty.call(parts,type);
 const frame=(a,n)=>((Math.round((a%TAU)/TAU*n)%n)+n)%n;
 function layer(c,base,type,team,faction,angle,dx=0,dy=0){
  if(!base)return;if(team!==1&&faction==='spectre')base=repaint(base);
  const f=frame(angle,count(type)),w=widths[type],h=w*fh/fw;c.drawImage(base,f%cols*fw,Math.floor(f/cols)*fh,fw,fh,-w/2+dx,-h*.76+dy,w,h)
 }
 function project(type,x,y,z,a){const k=PX*widths[type]/fw;return [(x*Math.cos(a)-y*Math.sin(a))*k,((x*Math.sin(a)+y*Math.cos(a))*.6-z*.8)*k]}
 function rotor(c,x,y,rx,ry,t,blades,color){
  c.fillStyle='#c8ccc01c';c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();c.strokeStyle='#d8dcc82b';c.lineWidth=.8;c.stroke();
  c.strokeStyle=color;c.lineWidth=2;for(let i=0;i<blades;i++){const a=t+i*TAU/blades;for(let j=0;j<3;j++){c.globalAlpha=.62-j*.21;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a-j*.16)*rx,y+Math.sin(a-j*.16)*ry);c.stroke()}}c.globalAlpha=1
 }
 function draw(c,type,team=0,faction='dawn',angle=0,t=0,aimAngle=null,recoil=0,moving=false){
  const army=team===1?'legion':'dawn',m=models[army][type];if(!m)return false;if(!Number.isFinite(angle))angle=0;if(aimAngle==null||!Number.isFinite(aimAngle))aimAngle=angle;
  const run=typeof moving==='number'?moving>.03:!!moving,part=(p,a,x,y)=>layer(c,m[p],type,team,faction,a,x,y);
  c.save();c.imageSmoothingEnabled=true;
  if(type==='hover')c.translate(0,Math.sin(t*3.2)*.8);if(type==='gunship')c.translate(0,Math.sin(t*2.4)*.5);if(type==='mech'&&run)c.translate(0,-Math.abs(Math.sin(t*Math.PI*2.2))*.9);
  if(turrets.has(type)){
   part('body',angle);const kick=type==='tank'?0:recoil*2.4,ox=-Math.cos(aimAngle)*kick,oy=-Math.sin(aimAngle)*kick*.6;
   const gun=()=>{const age=(1-recoil)*.32,k=recoil>0?(age<.045?age/.045:Math.exp(-(age-.045)/.065)):0;part('barrel',aimAngle,-Math.cos(aimAngle)*k*5.4,-Math.sin(aimAngle)*k*3.24)};
   if(m.barrel&&Math.sin(aimAngle)<0)gun();part('turret',aimAngle,ox,oy);if(m.barrel&&Math.sin(aimAngle)>=0)gun()
  }else if(type==='mech')part(run?['walk','body','walk2','body'][Math.floor(t*4.4)&3]:'body',angle);
  else part(type==='harvester'&&api.load01>.3?'full':'body',angle);
  if(type==='gunship'){const p=project(type,-.5,0,army==='legion'?3.75:3.85,angle);rotor(c,p[0],p[1],37,20,t*30,army==='legion'?3:4,'#23282a');if(army==='dawn'){const q=project(type,-5.6,.16,3.9,angle);rotor(c,q[0],q[1],3.4,4.4,t*43,3,'#2c3230')}}
  c.restore();return true
 }
 // Aircraft throw their own outline on the ground, not a disc.
 const dusk=new Map();
 function shade(c,type,team,angle){
  const base=models[team===1?'legion':'dawn'][type]?.body;if(!base)return;let a=dusk.get(base);
  if(!a){a=document.createElement('canvas');a.width=base.width/2;a.height=base.height/2;const g=a.getContext('2d');g.drawImage(base,0,0,a.width,a.height);g.globalCompositeOperation='source-in';g.fillStyle='#04080a';g.fillRect(0,0,a.width,a.height);dusk.set(base,a)}
  const f=frame(angle,count(type)),w=widths[type],h=w*fh/fw;c.save();c.globalAlpha*=.42;c.transform(1,0,.18,.7,20,15);c.drawImage(a,f%cols*fw/2,Math.floor(f/cols)*fh/2,fw/2,fh/2,-w/2,-h*.6,w,h);c.restore()
 }
 function piece(c,type,team,side,angle,key){
  const m=models[team===1?'legion':'dawn'][type];if(!m)return false;
  if(key==='top'){if(!m.turret)return false;if(m.barrel)layer(c,m.barrel,type,team,side,angle);layer(c,m.turret,type,team,side,angle)}
  else{layer(c,m.body,type,team,side,angle);if(m.turret&&type!=='tank'&&type!=='artillery')layer(c,m.turret,type,team,side,angle)}
  return true
 }
 const api={load,draw,piece,shade,supports,load01:0,get ready(){return ready},framesFor:count};
 window.AshModels=api
})();
