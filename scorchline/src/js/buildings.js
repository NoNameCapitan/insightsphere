/* SCORCHLINE / Buildings of three armies, rendered from our own models by tools/art/base.py.
   Each army has its own sheet: structures, turning radar dishes and gun heads, an open factory gate, sixteen wall joints and every shadow. */
(()=>{'use strict';
 const FRAMES=window.BUILDING_FRAMES||{},ARMIES=['dawn','legion','spectre'],TAU=Math.PI*2,sheets=new Map();let ready=0;
 // Model space to game pixels: x runs down to the right, y up to the right, z is height.
 const at=(x,y,z=0)=>[(x+y)*7.015,(x-y)*3.507-z*8.591];
 const HEAD={radar:['radarhead',...at(.3,.5,3.95)],turret:['turrethead',...at(0,0,1.42)]};
 // Chimney mouths; the coil, the reactor and the domes that shine; gun tips of the turret heads.
 const STACKS={
  dawn:{refinery:[at(-3.2,4.4,8.4),at(-1.4,4.6,7.2)],power:[at(-2.55,2.6,6.4),at(-.35,2.6,5.9)],factory:[at(-4.3,4.3,6.9),at(-3,4.5,6.2)]},
  legion:{refinery:[at(-3.2,4.4,8.4),at(-1.4,4.6,7.2)],power:[at(-2.55,2.7,7.4),at(-.35,2.7,6.7)],factory:[at(-4.3,4.3,6.9),at(-3,4.5,6.2)],hq:[at(3.6,4.6,7.2)]},
  spectre:{refinery:[at(-3.2,4.4,8.4),at(-1.4,4.6,7.2)],factory:[at(-4.3,4.3,6.9),at(-3,4.5,6.2)]}
 };
 const GLOW={
  dawn:{coil:[...at(0,0,5.5),30,'#9fe0ff']},
  legion:{coil:[...at(0,0,5.5),30,'#ff8a52'],lab:[...at(-.7,.8,6.8),22,'#ff8a42'],power:[...at(-1.4,2.7,7.2),30,'#ff8a42']},
  spectre:{coil:[...at(0,0,5.5),32,'#9fe0ff'],power:[...at(0,.6,4),36,'#8fe6ff'],lab:[...at(-.7,.8,3.9),30,'#7fe0f5']}
 };
 const MUZZLE={dawn:[40,.78],legion:[42,.9],spectre:[33,.7]};
 const name=i=>ARMIES[i]||i,clean=t=>String(t).replace(/-$/,'');
 function need(army){
  let s=sheets.get(army);if(s)return s.job;s={im:null,job:null};sheets.set(army,s);
  s.job=new Promise(done=>{const im=new Image();im.onload=()=>{s.im=im;ready++;done(api)};im.onerror=()=>{sheets.delete(army);done(api)};im.src=window.__ashfrontAsset('assets/buildings/'+army+'.webp')});return s.job
 }
 // The enemy of Legion is Dawn, everybody else fights Legion: two sheets are enough for one battle.
 const load=(faction='dawn')=>Promise.all([...new Set(['legion',faction==='spectre'?'spectre':'dawn'])].map(need)).then(()=>api);
 function blit(c,army,key,frame=0,dx=0,dy=0,lit=true){
  army=name(army);const s=sheets.get(army),f=FRAMES[army]?.[key];if(!f)return false;if(!s?.im){need(army);return false}
  const k=f[0],i=1+(frame%((f.length-1)/6))*6,w=f[i+2],h=f[i+3],x=dx-f[i+4]/k,y=dy-f[i+5]/k;
  c.drawImage(s.im,f[i],f[i+1],w,h,x,y,w/k,h/k);if(lit)Optics.sprite(c,s.im,f[i],f[i+1],w,h,x,y,w/k,h/k,'model');return true
 }
 const turn=(a,n)=>((Math.round(a/TAU*n)%n)+n)%n,dirs=(army,key)=>((FRAMES[name(army)]?.[key]?.length||7)-1)/6;
 // A type with a trailing dash is the structure without its moving head.
 function draw(c,type,team,angle=.55){
  const bare=String(type).endsWith('-'),key=clean(type);if(!blit(c,team,key==='wall'?'wall5':key))return false;
  if(!bare&&HEAD[key])head(c,key,team,angle);return true
 }
 function head(c,type,army,angle){const h=HEAD[type];if(!h)return;blit(c,army,h[0],turn(angle,dirs(army,h[0])),h[1],h[2])}
 // Where a turret looks is only remembered for the picture; the battle does not know it.
 const gaze=new WeakMap();
 function aim(b,angle,time){const g=gaze.get(b)||{a:.55};g.to=angle;g.at=time;gaze.set(b,g)}
 function facing(b,time,still){
  if(b.type==='radar')return still?.6:time*.55+b.id;let g=gaze.get(b);if(!g)gaze.set(b,g={a:(b.id*2.4)%TAU,to:(b.id*2.4)%TAU,at:-99});
  const dt=Math.min(.1,Math.max(0,time-(g.last??time)));g.last=time;let goal=g.to;if(time-g.at>6&&!still)goal=g.to+Math.sin(time*.22+b.id)*.7;
  const d=((goal-g.a+Math.PI*3)%TAU)-Math.PI;g.a+=still?d:Math.max(-dt*6,Math.min(dt*6,d));return g.a
 }
 // Walls join their neighbours: +x, +y, -x, -y of the map.
 let joints=new Set(),stamp=-1;
 function survey(list,time){if(stamp===time)return;stamp=time;joints.clear();for(const b of list)if(b.type==='wall'&&b.hp>0)joints.add(Math.round(b.x)*512+Math.round(b.y)+(b.team===1?.5:0))}
 function look(b){
  if(b.type!=='wall')return HEAD[b.type]?b.type+'-':b.type;
  const k=Math.round(b.x)*512+Math.round(b.y)+(b.team===1?.5:0);return 'wall'+((joints.has(k+512)?1:0)|(joints.has(k+1)?2:0)|(joints.has(k-512)?4:0)|(joints.has(k-1)?8:0))
 }
 function shade(c,b,army,angle){
  const key=look(b);blit(c,army,clean(key)+'-cast',0,0,0,false);const h=HEAD[b.type];if(h)blit(c,army,h[0]+'-cast',turn(angle,dirs(army,h[0])),b.type==='radar'?h[1]:0,0,false)
 }
 const muzzle=(army,angle)=>{const [r,z]=MUZZLE[name(army)]||MUZZLE.dawn;return {offset:r,height:(1.42+z)*8.591,x:Math.cos(angle)*r,y:Math.sin(angle)*r*.5}};
 const api={load,draw,head,blit,aim,facing,survey,look,shade,muzzle,at,stacks:(type,army)=>STACKS[name(army)]?.[type],glow:(type,army)=>GLOW[name(army)]?.[type],clean,armies:ARMIES,get ready(){return ready},get bytes(){let n=0;for(const s of sheets.values())if(s.im)n+=s.im.width*s.im.height*4;return n}};
 window.AshBuildings=api
})();
