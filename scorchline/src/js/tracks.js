/* SCORCHLINE / Tracks. Brown furrows with the print of the treads behind everything that rolls.
   Lives only in the view: nothing here is saved, and nothing in the battle reads it. */
window.Tracks=(()=>{
 'use strict';
 const DIRS=48,STEP=.34,TAU=Math.PI*2,LIMIT={high:1100,balanced:560,low:200},LIFE=70;
 // Half gauge, width of one print, pitch of the cleats, in cells. Wheels leave narrow smooth ruts.
 const GAUGE={tank:[.27,.17,.085],artillery:[.27,.17,.085],harvester:[.31,.19,.1],mcv:[.34,.21,.11],scout:[.23,.09,.06]};
 const SOIL={foundry:['#775a36','#49331a','#b79a68'],badlands:['#8a5a33','#452a12','#e0b27c'],floodplain:['#56431f','#291d0b','#a58e58'],ash:['#4f463a','#231d15','#a59a86'],dust:['#765532','#382510','#d0ac78']};
 let marks=[],last=new WeakMap(),sprites=new Map();
 const reset=()=>{marks=[];last=new WeakMap()};
 function print(type,dir,tone){
  const key=type+dir+tone;let c=sprites.get(key);if(c)return c;
  c=document.createElement('canvas');c.width=104;c.height=64;const g=c.getContext('2d'),[gauge,w,pitch]=GAUGE[type],[body,cleat,light]=SOIL[tone]||SOIL.dust,L=STEP;
  g.translate(52,32);g.scale(2,2);g.transform(30,15,-30,15,0,0);g.rotate(dir/DIRS*TAU);
  for(const y of [-gauge,gauge]){
   g.fillStyle=light;g.globalAlpha=.20;g.fillRect(-L/2,y-w/2-.03,L,w+.06);g.fillStyle=body;g.globalAlpha=.74;g.fillRect(-L/2,y-w/2,L,w);
   g.fillStyle=cleat;g.globalAlpha=type==='scout'?.14:.36;for(let x=-L/2;x<L/2-.001;x+=pitch){g.fillRect(x,y-w/2+.012,pitch*.46,w*.44);g.fillRect(x+pitch*.2,y+.006,pitch*.46,w*.44)}
  }
  if(sprites.size>700)sprites.clear();sprites.set(key,c);return c
 }
 // One print per step of ground actually covered, so that the trail has no gaps at any speed.
 function roll(u,time,theatre,quality,hard){
  if(!GAUGE[u.type])return;let p=last.get(u);if(!p||Math.hypot(u.x-p[0],u.y-p[1])>3){last.set(u,[u.x,u.y]);return}
  let dx=u.x-p[0],dy=u.y-p[1],d=Math.hypot(dx,dy);if(d<STEP)return;const a=Math.atan2(dy,dx),slip=Math.abs(u.slip||0)>.13,k=(hard?.35:1)*(slip?1.25:1);dx/=d;dy/=d;
  while(d>=STEP){p[0]+=dx*STEP;p[1]+=dy*STEP;d-=STEP;marks.push([p[0]-dx*STEP/2,p[1]-dy*STEP/2,u.type,((Math.round(a/TAU*DIRS)%DIRS)+DIRS)%DIRS,time,k])}
  const over=marks.length-(LIMIT[quality]||LIMIT.high);if(over>0)marks.splice(0,over)
 }
 function draw(c,time,theatre,iso,inFrame){
  const from=marks.findIndex(m=>time-m[4]<LIFE&&m[4]<=time+.1);if(from<0){marks.length=0;return}if(from)marks.splice(0,from);
  const was=c.globalAlpha;
  for(const m of marks){const p=iso(m[0],m[1]);if(!inFrame(p.x,p.y,40))continue;c.globalAlpha=Math.min(1,(LIFE-time+m[4])/22)*.92*Math.min(1,m[5]);c.drawImage(print(m[2],m[3],theatre),p.x-26,p.y-16,52,32)}
  c.globalAlpha=was
 }
 return {roll,draw,reset,get count(){return marks.length}}
})();
