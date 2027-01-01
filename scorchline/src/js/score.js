
/* Night Frequency. Music, place and radio use separate gain paths. No simulation RNG or timers. */
window.Score=(()=>{
 'use strict';
 const el=id=>document.getElementById(id),clamp=x=>Math.min(1,Math.max(0,x));
 const music=el('scoreVol'),atmos=el('airVol'),mode=el('musicStyle'),depth=el('soundDepth');
 const root=new URL('assets/soundscape/',document.currentScript?.src||location.href);
 let ac,master,bed,score,veil,bass,field,radio,duckBus,distance=0,closeness=0,decoder,lanes={},serials={},spoken=0,last=null,recent=0;
 let stress=0,pressure=0,duckUntil=0,blastUntil=0,scene='silent',active=false,legacy=false;
 const channels=new Map(),clips=new Map(),errors=new Set(),previous=new WeakMap();
 const settings=[[music,'scorchline-music'],[atmos,'scorchline-air'],[mode,'scorchline-score-mode']];
 for(const [input,key] of settings){
  try{const s=localStorage.getItem(key);if(s!=null&&(input!==mode||['front','night','classic'].includes(s)))input.value=s}catch{}
  input.addEventListener(input===mode?'change':'input',()=>{
   try{localStorage.setItem(key,input.value)}catch{}
   if(last)mix(...last)
  });
 }
 try{depth.checked=localStorage.getItem('scorchline-sound-depth')!=='0'}catch{}
 depth.addEventListener('change',()=>{try{localStorage.setItem('scorchline-sound-depth',depth.checked?'1':'0')}catch{}if(last)mix(...last)});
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
  master=gain(Access.speakers(ac));duckBus=gain(master,1);
  bed=gain(duckBus);
  // Music runs through a veil: far from the fighting it loses its edge and keeps its low end.
  veil=ac.createBiquadFilter();veil.type='lowpass';veil.frequency.value=16000;veil.Q.value=.4;
  bass=ac.createBiquadFilter();bass.type='lowshelf';bass.frequency.value=170;bass.gain.value=0;
  veil.connect(bass);bass.connect(duckBus);score=gain(veil);
  // Two soft returns: music heard across an open field instead of inside the cabin.
  field=gain(bass,0);for(const [t,g]of [[.19,.8],[.43,.55]]){const d=ac.createDelay(.6),lv=gain(field,g);d.delayTime.value=t;veil.connect(d);d.connect(lv)}radio=gain(master,1);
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
 // Battle tracks come in two loops of equal length, "base" and "heat". They always start on the same sample.
 const TRACKS=[['iron',48*240/126],['cinder',96],['furnace',48*240/138]],HORIZON=32*240/108;
 let tune=-1,tuneAt=0;
 function launch(c,at=ac.currentTime+.012){
  if(c.src||!c.buffer)return;
  const b=ac.createBufferSource();b.buffer=c.buffer;b.loop=true;b.connect(c.to);
  // Encoder padding would open a gap at the seam, so loop the exact musical length.
  if(c.beats&&c.buffer.duration>c.beats+.02){const pad=Math.min(1105/32000,c.buffer.duration-c.beats);b.loopStart=pad;b.loopEnd=pad+c.beats}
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
   if(active&&c.weight>0&&!c.paired)launch(c);
  }catch{errors.add(c.id)}finally{c.pending=false}
 }
 function song(i,base,heat,time){
  const [id,beats]=TRACKS[i],a=channel(id+'-base',score),b=channel(id+'-heat',score);
  a.weight=base;b.weight=heat;a.paired=b.paired=true;a.beats=b.beats=beats;
  if(base+heat>.001){
   a.quiet=0;if(!a.buffer)fetchLoop(a);if(!b.buffer)fetchLoop(b);
   if(a.buffer&&b.buffer&&!a.src&&!b.src){const at=ac.currentTime+.05;launch(a,at);launch(b,at);tuneAt=at}
  }else if(a.src){
   a.quiet||=ac.currentTime;
   // Forty megabytes of samples are not worth keeping for a silent track.
   if(ac.currentTime-a.quiet>7){stop(a);stop(b);a.offset=b.offset=0;a.buffer=b.buffer=null}
  }
  ramp(a.g.gain,base,time);ramp(b.g.gain,heat,time);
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
  // Distance follows the camera slowly, like stepping back from a window. Two slow tides keep the calm alive.
  const goal=menu||over||!depth.checked?0:clamp(s.far||0);
  distance+=(goal-distance)*(1-Math.exp(-delta/(goal>distance?1.3:.6)));if(Math.abs(goal-distance)<.004)distance=goal;
  // Right over the guns the score steps forward and the wind steps back.
  const lean=menu||over||!depth.checked?0:clamp(s.near||0)*(1-distance);closeness+=(lean-closeness)*(1-Math.exp(-delta/.9));if(Math.abs(lean-closeness)<.004)closeness=lean;
  const near=Math.round(closeness*20)/20;
  const far=Math.round(distance*40)/40,tide=menu||over||!depth.checked?0:Math.round((Math.sin(now*.37)*.6+Math.sin(now*.151+1.7)*.4)*20)/20;
  ramp(veil.frequency,16000*Math.pow(.052,far)*(1+.16*tide*far),.5);ramp(bass.gain,5.5*far-1.2*near,.6);ramp(field.gain,.34*far*far,.8);
  ramp(master.gain,vol,.09);ramp(score.gain,musical*(1-.30*far+.10*near+.10*tide*(.35+far)),.45);ramp(bed.gain,environmental,.12);
  const dip=lanes.crew||lanes.hq||now<duckUntil?.35:now<blastUntil?.62:1;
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
  // Seen from afar even a hard battle sinks under the night theme.
  const night=over?(s.won?.12:.84):menu?0:1-.79*k*(1-.62*far);
  const front=main&&mode.value==='front'&&!['iron-base','iron-heat'].some(x=>errors.has(x)),old=main&&!front;
  const march=channel('horizon',score);march.beats=HORIZON;
  layer('horizon',score,front&&menu?1.1:0,.98);
  layer('signal',score,old||over?(main?title:0):0,.98);
  // A camera pulled back from the line hears the night theme; near the guns the score takes over.
  layer('night',score,old?night:front&&!menu?(over?night:.5*far*(1-.6*k)):0,menu?.65:1.15);
  layer('furnace',score,old&&normal?.80*k*(1-.56*far):0,.66);
  if(front&&normal){
   if(tune<0){tune=((s.mission||0)*2+(s.army==='legion'?1:0))%TRACKS.length;tuneAt=now}
   else if(now-tuneAt>TRACKS[tune][1]*2-3&&channel(TRACKS[tune][0]+'-base',score).src){tune=(tune+1)%TRACKS.length;tuneAt=now}
  }
  TRACKS.forEach((_,i)=>{const on=front&&normal&&i===tune;song(i,on?(1.32-.16*k)*(1-.32*far):0,on?1.5*Math.min(1,k*1.25)*(1-.3*far):0,on?(k>.02?.55:1.6):1.5)});
  if(classicOn&&musical>0)startClassic();
  const archive=[.6-.19*k,.08+.52*k+(s.storm||s.mission===1?.13:0),.68*k+(s.army==='legion'?.045:0)];
  classic.forEach((c,i)=>ramp(c.g.gain,classicOn?(normal?archive[i]:i===0?.52:0):0,.6));
  const rain=s.theatre==='floodplain',mill=s.theatre==='foundry',storm=s.storm&&!menu;
  const air=environmental>0?(menu?.4:over?.5:(1-.3*k*(1-far))*(1+.85*far-.34*near+.14*tide*far)):0;
  const close=clamp(s.industry||0);
  const machine=layer('mill',bed,air*(menu?.39:(mill?.34:0)+.36*close),1.4);
  if(machine.pan)ramp(machine.pan.pan,Math.round((s.pan||0)*20)/20,.47);
  layer('dust',bed,air*(menu?.41:rain?.14:mill?.18:storm?.82:.60),1.4);
  layer('wet',bed,air*(menu?0:storm?.78:rain?.55:0),1.75);
 }
 // Two lanes of speech: crews answer in one, headquarters reports in the other.
 function silence(lane){
  const v=lanes[lane];serials[lane]=(serials[lane]||0)+1;delete lanes[lane];
  if(v){v.b.onended=null;try{v.b.stop()}catch{}v.b.disconnect();v.g.disconnect()}
 }
 function cut(){silence('crew');silence('hq')}
 function play(key,lang,vol,as='crew'){
  const data=RadioBank[lang.split('-')[0]]?.[key];if(!data||!ac||!vol)return 0;
  const lane=as==='crew'?'crew':'hq';silence(lane);const id=serials[lane],length=data.length*.75/(lane==='hq'?3000:5000);
  if(!clips.has(data))clips.set(data,ac.decodeAudioData(bytes(data)));
  clips.get(data).then(buffer=>{
   if(id!==serials[lane]||!ac)return;
   const b=ac.createBufferSource();b.buffer=buffer;const g=gain(radio,lane==='hq'?(as==='story'?.72:.82):lanes.hq ? .42 : .94);
   if(lane==='hq'&&lanes.crew)ramp(lanes.crew.g.gain,.36,.05);
   b.connect(g);lanes[lane]={b,g};duck(Math.min(buffer.duration,as==='story'?9:2.5));b.onended=()=>{if(lanes[lane]?.b===b)delete lanes[lane];b.disconnect();g.disconnect()};b.start();spoken++
  }).catch(()=>clips.delete(data));return length;
 }
 function reset(){cut();closeness=distance=stress=pressure=duckUntil=blastUntil=0;last=null;tune=-1}
 function destroy(){reset();if(!ac)return;channels.forEach(c=>{stop(c);c.g.disconnect();c.pan?.disconnect()});channels.clear();classic.length=0;clips.clear();master.disconnect();errors.clear();ac=decoder=null;legacy=false}
 return {attach,mix,play,cut,reset,destroy,mute,duck,accent,get atmosphere(){return Number(atmos.value)/100},get distance(){return distance},get closeness(){return closeness},
  get stats(){return {active,ready:[...channels.values()].filter(c=>c.buffer).length,spoken,scene,stress:+stress.toFixed(3),far:+distance.toFixed(3),near:+closeness.toFixed(3),veil:veil?Math.round(veil.frequency.value):0,mode:mode.value,
   playing:[...channels.values()].filter(c=>c.src&&c.g.gain.value>.01).map(c=>c.id),errors:[...errors],ducked:!!lanes.crew||!!lanes.hq||!!ac&&duckUntil>ac.currentTime}}};
})();

