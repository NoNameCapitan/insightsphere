
/* Screen-space details for the existing vehicle atlas. No simulated decisions here. */
window.IronArt=(()=>{
'use strict';
const caps={low:[12,8,0],balanced:[38,24,2],high:[72,46,4]};
let zoom=1,smoke=0,dirt=0,embers=0,reduced=false;
function begin(q,z,reduce){
 zoom=z;reduced=!!reduce;[dirt,smoke,embers]=caps[q]||caps.balanced;
 if(reduced){dirt=embers=0;smoke=0}
}
const ink={legion:['#422e24','#ff914c','#ffc55e'],dawn:['#708790','#c0eaff','#f8d265'],spectre:['#387275','#91ffe3','#89efe2']};
const tools=new Map();
function vapor(c,x,y,r,h,color,alpha){
 let img=tools.get(color);
 if(!img){
  img=document.createElement('canvas');img.width=img.height=64;
  const g=img.getContext('2d'),f=g.createRadialGradient(32,32,1,32,32,31);
  f.addColorStop(0,color);f.addColorStop(.52,color+'a0');f.addColorStop(1,color+'00');
  g.fillStyle=f;g.fillRect(0,0,64,64);tools.set(color,img);
 }
 c.globalAlpha=alpha;c.drawImage(img,x-r,y-h,r*2,h*2);
}
const body={tank:18,scout:14,artillery:20,harvester:22,mcv:23,mech:10,hover:17};
function wake(c,u,t,a){
 if(!body[u.type]||!dirt||!u.moving||zoom<.73)return;
 dirt--;
 const leg=u.army==='legion',palette=ink[u.army]||ink.dawn;
 const f=Math.min(1,(u.driveSpeed||0)/u.speed),dir=u.reversing?1:-1;
 const dx=Math.cos(a),dy=Math.sin(a),sz=body[u.type];
 c.save();
 if(u.type!=='mech'&&u.type!=='hover'){
  const x=-sz*dx-6*dy,y=(-sz*dy+6*dx)*.6-9;
  for(let j=0;j<3;j++){
   const p=(t*(leg?1.07:1.47)+u.id*.3+j/3)%1,r=3+p*(leg?10:7);
   vapor(c,x+p*(6-11*dx),y-p*((leg?22:15)+5*dy),r,r,palette[0],(.36+.45*f)*(1-p));
  }
  vapor(c,x,y,3,2,palette[1],.45*f);
 }
 for(let j=0;j<4;j++){
  const p=(t*1.22+u.id*.213+j*.25)%1,off=j%2?9:-9,x=dir*(sz+p*24*f);
  vapor(c,x*dx-off*dy+p*6,(x*dy+off*dx)*.6+3-p*6,6+p*10,3+p*6,u.type==='hover'?'#9cb8bc':'#c9ad7e',(.12+f*.29)*(1-p));
 }
 c.restore();
}
function coat(c,u,t,a){
 const sz=body[u.type];if(!sz)return;
 const leg=u.army==='legion',h=u.type==='mech'?31:u.type==='mcv'||u.type==='harvester'?15:11;
 const palette=ink[u.army]||ink.dawn;
 c.save();c.translate(0,-h);
 const dx=Math.cos(a),dy=Math.sin(a);
 if(zoom>.74){
  if(u.soot>.03){
   const side=(u.id%2?-1:1)*.37*sz;
   vapor(c,side*dx,side*dy*.6,sz*.8,sz*.52,'#171510',.67*u.soot);
   c.globalAlpha=.73*u.soot;
   for(let j=0;j<11;j++){
    c.fillStyle=j%4?'#161515':'#ab9771';
    c.fillRect(Math.sin(u.id+j*44.1)*sz*.48,Math.cos(j*4.1+u.id)*4,1.7,1.25)
   }
  }
  if(u.recoil>.7&&!reduced){
   const aim=u.aimAngle??a;
   vapor(c,Math.cos(aim)*sz,Math.sin(aim)*sz*.6,sz,11,palette[1],.38*(u.recoil-.7)/.3);
  }
  if(u.type!=='mech'){
   // Hazard paint at the two forward track guards, foreshortened with the hull.
   c.globalAlpha=1;c.transform(dx,dy*.6,-dy,dx*.6,0,3);
   for(const y of [-8,8]){
    c.fillStyle='#141815';c.fillRect(sz*.53-2,y-2,5,4);
    c.fillStyle=palette[2];c.fillRect(sz*.53-1,y-1.6,leg?3:1.8,3.2);
    if(!leg)c.fillRect(sz*.53-3.4,y-1.6,1.25,3.2);
   }
  }
 }else{
  // At strategic zoom the chassis reads as one of seven distinct silhouettes.
  c.scale(1/zoom,1/zoom);c.translate(0,-3);
  c.strokeStyle='#0c100f';c.lineWidth=3.6;c.lineJoin='round';c.lineCap='round';c.beginPath();
  const p=glyphs[u.type];
  for(let j=0;j<p.length;j+=2)if(j===0||p[j]==null){if(p[j]==null)j+=2;c.moveTo(p[j],p[j+1])}else c.lineTo(p[j],p[j+1]);
  c.stroke();c.strokeStyle=palette[2];c.lineWidth=1.55;c.stroke();
 }
 c.restore()
}
const glyphs={tank:[-4,1,0,-2,4,1],scout:[-3,-2,2,0,-3,2],artillery:[-4,2,3,-3,null,0,0,-3,3,-3,3,0],mcv:[-4,2,-4,-2,4,-2,4,2,-4,2],harvester:[-4,-2,-2,2,2,2,4,-2],mech:[-4,2,-3,-2,0,1,3,-2,4,2],hover:[-4,0,0,-3,4,0,0,3,-4,0]};
function facade(c,b,size,t,army){
 const hp=b.hp/b.maxHp;if(b.type!=='wall'||hp>.78)return;
 const stage=hp>.53?1:hp>.26?2:3,side=b.id%2?-1:1;
 const palette=ink[army]||ink.dawn,scale=Math.min(1.34,size*.52);
 c.save();
 c.translate(side*size*6,b.type==='wall'?-6:-size*6-7);
 c.scale(side*scale,scale);c.transform(1,-.37,0,1,0,0);
 // The same breach grows in place. Repairing the wall closes it in reverse.
 const w=4+stage*3;
 vapor(c,0,-1,w*2.15,w*1.65,'#100e0c',.76);
 c.globalAlpha=.96;c.beginPath();
 for(let j=0;j<18;j++){
  const a=j*Math.PI/9,r=w*(.81+.24*Math.sin(b.id+18*j));
  c.lineTo(Math.cos(a)*r,Math.sin(a)*r*.91);
 }
 c.closePath();c.strokeStyle='#8a7350';c.lineWidth=1.45;c.stroke();c.fillStyle='#141512';c.fill();
 c.fillStyle='#080b0b';c.fillRect(-w*.56,-w*.48,w*1.12,w*.9);
 for(let j=0;j<stage+2;j++){
  const x=(j-1.5)*4;
  c.fillStyle='#66533c';c.fillRect(x,-w*.86,1.4,w*(j%2?.78:.4));
  c.fillStyle='#a08b64';c.fillRect(x,w*.4,2,w*.45);
  c.fillStyle='#3d392f';c.fillRect(x-2,w*.76,5,2.3);
 }
 if(stage>=2&&b.type!=='wall'){
  const phase=reduced?.5:.5+.5*Math.sin(t*17+b.id);
  vapor(c,1,1,w*.86,6,'#ee6526',.53+phase*.26);
  c.fillStyle='#ffce62';c.fillRect(-2,1,4,1);
  if(smoke>0){
   smoke--;c.transform(1,.37,0,1,0,0);
   for(let j=0;j<stage+2;j++){
    const p=(t*(army==='legion'?.36:.46)+j/(stage+2)+b.id*.117)%1;
    const x=side*(p*p*23+Math.sin(4*p+t)*3);
    vapor(c,x,-p*(35+11*stage),7+13*p,8+19*p,army==='legion'?'#231d19':'#292e2c',.95*(1-p));
   }
   for(let j=0;j<embers;j++){
    const p=(t*1.2+b.id*.29+j*.21)%1;
    c.globalAlpha=1-p;c.fillStyle=j%2?palette[1]:'#ffac43';
    c.fillRect(p*(j%2?-16:13),p*(37*p-32),1.6,2.1)
   }
  }
 }
 c.restore()
}
return {begin,wake,coat,facade};
})();

