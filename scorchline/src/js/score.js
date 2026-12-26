
/* Night Frequency. Music, place and radio use separate gain paths. No simulation RNG or timers. */
window.Score=(()=>{
 'use strict';
 const el=id=>document.getElementById(id),clamp=x=>Math.min(1,Math.max(0,x));
 const music=el('scoreVol'),atmos=el('airVol'),mode=el('musicStyle');
 const root=new URL('assets/soundscape/',document.currentScript?.src||location.href);
 let ac,master,bed,score,radio,duckBus,decoder,voice=null,serial=0,spoken=0,last=null,recent=0;
 let stress=0,pressure=0,duckUntil=0,blastUntil=0,scene='silent',active=false,legacy=false;
 const channels=new Map(),clips=new Map(),errors=new Set(),previous=new WeakMap();
 const settings=[[music,'scorchline-music'],[atmos,'scorchline-air'],[mode,'scorchline-score-mode']];
 for(const [input,key] of settings){
  try{const s=localStorage.getItem(key);if(s!=null&&(input!==mode||['front','classic'].includes(s)))input.value=s}catch{}
  input.addEventListener(input===mode?'change':'input',()=>{
   try{localStorage.setItem(key,input.value)}catch{}
   if(last)mix(...last)
  });
 }
 function gain(dest,val=0){const g=ac.createGain();g.gain.value=val;g.connect(dest);return g}
 function ramp(p,v,t=.1){
  if(!Number.isFinite(v)||previous.get(p)===v)return;
  previous.set(p,v);p.setTargetAtTime(v,ac.currentTime,t)
 }
 function bytes(b64){
  const raw=atob(b64),buf=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);
  return buf.buffer
 }
 function attach(ctx){
  if(ac)return;
  ac=ctx;
  master=gain(ac.destination);duckBus=gain(master,1);
  bed=gain(duckBus);score=gain(duckBus);radio=gain(master,1);
  // Keep decoded loops at 32 kHz even on 96 kHz audio hardware.
  try{decoder=new OfflineAudioContext(2,1,32000)}catch{decoder=ac}
 }
 function channel(id,bus){
  if(!channels.has(id)){
   const g=gain(bus),pan=id==='mill'&&ac.createStereoPanner?ac.createStereoPanner():null;
   if(pan)pan.connect(g);
   channels.set(id,{id,g,pan,to:pan||g,weight:0,buffer:null,pending:false,src:null,at:0,offset:0,quiet:0});
  }
  return channels.get(id)
 }
 function launch(c,at=ac.currentTime+.012){
  if(c.src||!c.buffer)return;
  const b=ac.createBufferSource();b.buffer=c.buffer;b.loop=true;b.connect(c.to);
  c.src=b;c.at=at;b.start(at,c.offset%c.buffer.duration);
 }
 function stop(c){
  if(!c.src)return;
  c.offset=(c.offset+Math.max(0,ac.currentTime-c.at))%c.buffer.duration;
  try{c.src.stop()}catch{}c.src.disconnect();c.src=null
 }
 async function fetchLoop(c){
  if(c.pending||errors.has(c.id))return;c.pending=true;
  try{
   const path=new URL(c.id+'.mp3',root).href;
   const link=window.__ashfrontAsset?.(path)||path;
   let data;
   if(link.startsWith('data:'))data=bytes(link.slice(link.indexOf(',')+1));
   else {const response=await fetch(link);if(!response.ok)throw Error('missing');data=await response.arrayBuffer()}
   const buffer=await decoder.decodeAudioData(data);
   if(!ac)return;
   c.buffer=buffer;
   if(active&&c.weight>0)launch(c);
  }catch{errors.add(c.id)}finally{c.pending=false}
 }
 function layer(id,bus,v,time=.9){
  const c=channel(id,bus);c.weight=v;
  if(v>.001){
   c.quiet=0;
   if(!c.buffer)fetchLoop(c);else launch(c)
  }else if(c.src){
   c.quiet||=ac.currentTime;
   // Long tails fade out before we release a silent source. Resume from the last phrase.
   if(ac.currentTime-c.quiet>8)stop(c)
  }
  ramp(c.g.gain,v,time);return c
 }
 const classic=[];
 function startClassic(){
  if(legacy)return;legacy=true;
  Promise.all(ScoreTracks.map(b=>decoder.decodeAudioData(bytes(b)))).then(buffers=>{
   if(!ac)return;
   const when=ac.currentTime+.08;
   buffers.forEach((buffer,i)=>{const c=channel('archive'+i,score);c.buffer=buffer;classic.push(c);launch(c,when)});
  }).catch(()=>errors.add('classic'))
 }
 function mute(){if(ac){active=false;scene='silent';ramp(master.gain,0,.014)}}
 function accent(type){
  if(!ac)return;
  if(type==='collapse'||type==='cookoff'||type==='volley')blastUntil=ac.currentTime+.52;
  if(type==='intercept'||type==='contact'||type==='horn')duckUntil=ac.currentTime+.62;
 }
 function duck(seconds){
  if(!ac)return;duckUntil=Math.max(duckUntil,ac.currentTime+seconds);
  ramp(duckBus.gain,.35,.044);
 }
 function mix(live,vol,s={}){
  if(!ac)return;
  last=[live,vol,s];const now=ac.currentTime,delta=Math.min(.32,Math.max(0,now-recent));recent=now;
  if(!live||!vol){mute();return}
  active=true;
  const menu=s.menu,over=s.over,classicOn=mode.value==='classic'||errors.has('night')||errors.has('furnace');
  const musical=Number(music.value)*.01,environmental=Number(atmos.value)*.01;
  ramp(master.gain,vol,.09);ramp(score.gain,musical,.085);ramp(bed.gain,environmental,.12);
  const dip=voice||now<duckUntil?.35:now<blastUntil?.62:1;
  ramp(duckBus.gain,dip,dip===1?.49:.047);
  // A brief contact raises the pulse, sustained overlapping attacks bring up the full rhythm.
  if(menu||over){pressure=stress=0}
  else{
   const target=clamp((s.shots||0)*.19+(s.alarm?.12:0)+(s.siege?.17:0));
   pressure+=(target-pressure)*(1-Math.exp(-delta/(target>pressure?1.75:5.4)));
   const k=clamp((pressure-.095)/.51);
   stress+=(k-stress)*(1-Math.exp(-delta/(k>stress?1.25:4.3)));
   if(stress<.006&&k===0)stress=0;
  }
  scene=menu?'menu':over?'aftermath':stress>.59?'combat':stress>.065||s.alarm?'contact':'quiet';
  const k=stress,normal=!(menu||over),main=!classicOn&&musical>0;
  const title=menu?.88:over?(s.won?.8:.12):0;
  const night=over?(s.won?.12:.84):menu?0:1-.79*k;
  layer('signal',score,main?title:0,.98);
  layer('night',score,main?night:0,menu?.65:1.15);
  layer('furnace',score,main&&normal?.80*k:0,.66);
  if(classicOn&&musical>0)startClassic();
  const archive=[.6-.19*k,.08+.52*k+(s.storm||s.mission===1?.13:0),.68*k+(s.army==='legion'?.045:0)];
  classic.forEach((c,i)=>ramp(c.g.gain,classicOn?(normal?archive[i]:i===0?.52:0):0,.6));
  const rain=s.theatre==='floodplain',mill=s.theatre==='foundry',storm=s.storm&&!menu;
  const air=environmental>0?(menu?.4:over?.5:1-.3*k):0;
  const close=clamp(s.industry||0);
  const machine=layer('mill',bed,air*(menu?.39:(mill?.34:0)+.36*close),1.4);
  if(machine.pan)ramp(machine.pan.pan,Math.round((s.pan||0)*20)/20,.47);
  layer('dust',bed,air*(menu?.41:rain?.14:mill?.18:storm?.82:.60),1.4);
  layer('wet',bed,air*(menu?0:storm?.78:rain?.55:0),1.75);
 }
 function cut(){
  serial++;
  if(voice){voice.b.onended=null;try{voice.b.stop()}catch{}voice.b.disconnect();voice.g.disconnect();voice=null}
 }
 function play(key,lang,vol){
  const data=RadioBank[lang.split('-')[0]]?.[key];if(!data||!ac||!vol)return false;
  cut();const id=serial;
  if(!clips.has(data))clips.set(data,ac.decodeAudioData(bytes(data)));
  clips.get(data).then(buffer=>{
   if(id!==serial||!ac)return;
   const b=ac.createBufferSource();b.buffer=buffer;const g=gain(radio,.94);
   b.connect(g);voice={b,g};duck(Math.min(buffer.duration,2.5));b.onended=()=>{if(voice?.b===b)voice=null;b.disconnect();g.disconnect()};b.start();spoken++
  }).catch(()=>clips.delete(data));return true;
 }
 function reset(){cut();stress=pressure=duckUntil=blastUntil=0;last=null}
 function destroy(){reset();if(!ac)return;channels.forEach(c=>{stop(c);c.g.disconnect();c.pan?.disconnect()});channels.clear();classic.length=0;clips.clear();master.disconnect();errors.clear();ac=decoder=null;legacy=false}
 return {attach,mix,play,cut,reset,destroy,mute,duck,accent,get atmosphere(){return Number(atmos.value)/100},
  get stats(){return {active,ready:[...channels.values()].filter(c=>c.buffer).length,spoken,scene,stress:+stress.toFixed(3),mode:mode.value,
   playing:[...channels.values()].filter(c=>c.src&&c.g.gain.value>.01).map(c=>c.id),errors:[...errors],ducked:!!voice||!!ac&&duckUntil>ac.currentTime}}};
})();

