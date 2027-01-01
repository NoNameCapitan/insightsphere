/* SCORCHLINE / Tracks. Brown furrows with the print of the treads behind everything that rolls.
   Lives only in the view: nothing here is saved, and nothing in the battle reads it. */
window.Tracks=(()=>{
 'use strict';
 const DIRS=48,STEP=.34,TAU=Math.PI*2,LIMIT={high:1100,balanced:560,low:200};
 // A light car marks the ground for forty seconds, the heaviest hull for seventy.
 const LIFE=Roster.table({tank:58,artillery:60,harvester:64,mcv:68,scout:40},{bastion:70,sapphire:50,squall:52,longshot:58,surge:44}),LONGEST=70,WORN=.42;
 // Half gauge, width of one print, pitch of the cleats, in cells. Wheels leave narrow smooth ruts.
 const GAUGE=Roster.table({tank:[.27,.17,.085],artillery:[.27,.17,.085],harvester:[.31,.19,.1],mcv:[.34,.21,.11],scout:[.23,.09,.06]},{bastion:[.31,.24,.115],sapphire:[.25,.14,.07],squall:[.25,.11,.07],longshot:[.27,.14,.06],surge:[.27,.09,.06]});
 const SOIL={foundry:['#775a36','#49331a','#b79a68'],badlands:['#8a5a33','#452a12','#e0b27c'],floodplain:['#56431f','#291d0b','#a58e58'],ash:['#4f463a','#231d15','#a59a86'],dust:['#765532','#382510','#d0ac78']};
 let marks=[],last=new WeakMap(),sprites=new Map();
 const reset=()=>{marks=[];last=new WeakMap()};
 // Two prints of one rut: fresh, with every cleat cut into the soil, and worn, half filled with blown dust.
 function print(type,dir,tone,worn){
  const key=type+dir+tone+(worn?'w':'');let c=sprites.get(key);if(c)return c;const deep=type==='bastion'?1.3:1;
  c=document.createElement('canvas');c.width=104;c.height=64;const g=c.getContext('2d'),[gauge,w,pitch]=GAUGE[type],[body,cleat,light]=SOIL[tone]||SOIL.dust,L=STEP;
  g.translate(52,32);g.scale(2,2);g.transform(30,15,-30,15,0,0);g.rotate(dir/DIRS*TAU);
  for(const y of [-gauge,gauge]){
   g.fillStyle=light;g.globalAlpha=(worn?.16:.22)*deep;g.fillRect(-L/2,y-w/2-.03*deep,L,w+.06*deep);g.fillStyle=body;g.globalAlpha=Math.min(.95,(worn?.46:.74)*deep);g.fillRect(-L/2,y-w/2,L,w);
   if(deep>1){g.fillStyle=cleat;g.globalAlpha=worn?.14:.34;g.fillRect(-L/2,y-w/2,L,.045)}
   g.fillStyle=cleat;g.globalAlpha=(type==='scout'||type==='surge'?.14:.36)*(worn?.4:1)*deep;for(let x=-L/2;x<L/2-.001;x+=pitch){g.fillRect(x,y-w/2+.012,pitch*.46,w*.44);g.fillRect(x+pitch*.2,y+.006,pitch*.46,w*.44)}
   if(worn){g.fillStyle=light;for(let i=0;i<9;i++){const a=(i*.618+dir*.37+y)%1,b=(i*.382+dir*.21)%1;g.globalAlpha=.16+.16*((i*.77)%1);g.fillRect(-L/2+Math.abs(a)*L*.86,y-w*.42+Math.abs(b)*w*.6,L*.15,w*.22)}}
  }
  if(sprites.size>900)sprites.clear();sprites.set(key,c);return c
 }
 // One print per step of ground actually covered, so that the trail has no gaps at any speed.
 function roll(u,time,theatre,quality,hard){
  if(!GAUGE[u.type])return;let p=last.get(u);if(!p||Math.hypot(u.x-p[0],u.y-p[1])>3){last.set(u,[u.x,u.y]);return}
  let dx=u.x-p[0],dy=u.y-p[1],d=Math.hypot(dx,dy);if(d<STEP)return;const a=Math.atan2(dy,dx),slip=Math.abs(u.slip||0)>.13,k=(hard?.35:1)*(slip?1.25:1);dx/=d;dy/=d;
  while(d>=STEP){p[0]+=dx*STEP;p[1]+=dy*STEP;d-=STEP;marks.push([p[0]-dx*STEP/2,p[1]-dy*STEP/2,u.type,((Math.round(a/TAU*DIRS)%DIRS)+DIRS)%DIRS,time,k])}
  const over=marks.length-(LIMIT[quality]||LIMIT.high);if(over>0)marks.splice(0,over)
 }
 // fires: what burns now. A rut beside a flame holds glowing grit for as long as the flame lives.
 function draw(c,time,theatre,iso,inFrame,fires,still){
  const from=marks.findIndex(m=>time-m[4]<LONGEST&&m[4]<=time+.1);if(from<0){marks.length=0;return}if(from)marks.splice(0,from);
  const was=c.globalAlpha,hot=new Set();for(const f of fires||[])for(let y=Math.floor(f.y-f.r);y<=f.y+f.r;y++)for(let x=Math.floor(f.x-f.r);x<=f.x+f.r;x++)hot.add(y*512+x);let embers=0;
  for(const m of marks){const p=iso(m[0],m[1]);if(!inFrame(p.x,p.y,40))continue;const life=LIFE[m[2]]||55,age=(time-m[4])/life;if(age>=1)continue;const k=Math.min(1,(1-age)*2.6)*.92*Math.min(1,m[5]),mix=Math.max(0,Math.min(1,(age-WORN)/.16));
   if(mix<1){c.globalAlpha=k*(1-mix);c.drawImage(print(m[2],m[3],theatre,false),p.x-26,p.y-16,52,32)}if(mix>0){c.globalAlpha=k*mix;c.drawImage(print(m[2],m[3],theatre,true),p.x-26,p.y-16,52,32)}
   if(hot.size&&embers<70&&hot.has(Math.floor(m[1])*512+Math.floor(m[0]))){embers++;const a=m[3]/DIRS*TAU,g=GAUGE[m[2]][0],beat=still?.7:.55+.45*Math.sin(time*7+m[0]*9+m[1]*5);c.globalCompositeOperation='lighter';for(const side of [-g,g]){const q=iso(m[0]-Math.sin(a)*side,m[1]+Math.cos(a)*side);c.globalAlpha=.34*beat;c.fillStyle='#ff7a2a';c.fillRect(q.x-3.4,q.y-1.6,6.8,3.2);c.globalAlpha=.8*beat;c.fillStyle='#ffd08a';c.fillRect(q.x-1.1,q.y-.6,2.2,1.2)}c.globalCompositeOperation='source-over'}}
  c.globalAlpha=was
 }
 return {life:t=>LIFE[t]||55,roll,draw,reset,get count(){return marks.length}}
})();
