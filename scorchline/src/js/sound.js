
/* Scorchline 14.3 sound (10.3 mixer lineage). Hybrid Web Audio mixer: licensed local recordings plus original synthesis. See assets/audio/SOURCES.md.
   Mix: four buses (small arms, main, engines/world, radio/UI), priority voice budget,
   ducking for big moments, distance = quieter + darker, gentle top-end for long sessions.
   Faction voice: Dawn low, round and long; Legion higher, driven, bright and short. */
(()=>{'use strict';
let altitude=[],view='',landscape=null,ac=null,master=null,B=null,noiseBuf=null,brownBuf=null,crackleBuf=null,listener=null,engines=null,enabled=false;
const last=Object.create(null),ends=Object.create(null),recentSmall=[];let allEnds=[],volume=.45,focused=true,paused=false,capture=null;const nodes=new Set(),voices=[];
function node(method){const n=ac[method]();nodes.add(n);if(capture)capture.nodes.push(n);return n;}
function release(v){const i=voices.indexOf(v);if(i>=0)voices.splice(i,1);for(const n of v.nodes){try{n.stop?.();}catch{}try{n.disconnect();}catch{}nodes.delete(n);}}
function live(now){for(const v of [...voices])if(v.end<=now)release(v);return voices.length;}
function liveOf(type,now){live(now);return voices.filter(v=>v.type===type).length;}
function output(){if(ac&&master)master.gain.setTargetAtTime(enabled&&focused&&!paused?volume:0,ac.currentTime,.035);}
function setVolume(value){volume=Math.max(0,Math.min(1,Number(value)||0));output();}
function focus(value){focused=!!value;output();}
function pause(value){paused=!!value;output();if(paused)setEngines(null);}
function silence(){for(const v of [...voices])release(v);setEngines(null);}
function destroy(){sampleGeneration++;samples={};samplePromise=null;silence();for(const n of [...nodes]){try{n.stop?.();}catch{}try{n.disconnect();}catch{}}nodes.clear();ac=null;master=null;engines=null;B=null;enabled=false;for(const k of Object.keys(last))delete last[k];recentSmall.length=0;}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a);
/* ---------- buffers ---------- */
function buffers(){
 const sr=ac.sampleRate,len=Math.floor(sr*2);
 noiseBuf=ac.createBuffer(1,len,sr);brownBuf=ac.createBuffer(1,len,sr);crackleBuf=ac.createBuffer(1,len,sr);
 const w=noiseBuf.getChannelData(0),b=brownBuf.getChannelData(0),c=crackleBuf.getChannelData(0);
 let lb=0,hp=0,prev=0;const a=Math.exp(-2*Math.PI*25/sr);
 // Brown noise with its DC drift removed at the source.
 for(let i=0;i<len;i++){w[i]=Math.random()*2-1;lb=(lb+.02*w[i])/1.02;const x=lb*3.5;hp=a*(hp+x-prev);prev=x;b[i]=hp;}
 // Fire crackle: sparse, uneven pops with short tails.
 for(let k=0;k<180;k++){const at=Math.floor(Math.random()*(len-2000)),amp=Math.random()**2*.9+.1,dec=60+Math.random()*500;for(let j=0;j<1400;j++)c[at+j]+=(Math.random()*2-1)*amp*Math.exp(-j/dec);}
}
function drive(amount){const n=257,curve=new Float32Array(n);for(let i=0;i<n;i++){const x=i/128-1;curve[i]=Math.tanh(x*amount);}const s=node('createWaveShaper');s.curve=curve;return s;}
function impulse(seconds,decay){const len=Math.floor(ac.sampleRate*seconds),buf=ac.createBuffer(2,len,ac.sampleRate);for(let ch=0;ch<2;ch++){const d=buf.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,decay)*(i<ac.sampleRate*.012?.3:1);}return buf;}
/* ---------- graph ---------- */
function attach(context){
 if(!context||ac===context)return !!ac;if(ac)destroy();ac=context;buffers();
 master=node('createGain');master.gain.value=0;
 // Long-session comfort: soften the top, strip infrasound, glue, then catch peaks.
 const shelf=node('createBiquadFilter');shelf.type='highshelf';shelf.frequency.value=5500;shelf.gain.value=-3.5;
 const top=node('createBiquadFilter');top.type='lowpass';top.frequency.value=14500;top.Q.value=.5;
 const hp1=node('createBiquadFilter'),hp2=node('createBiquadFilter');for(const h of [hp1,hp2]){h.type='highpass';h.frequency.value=32;h.Q.value=.7;}
 const glue=node('createDynamicsCompressor');glue.threshold.value=-18;glue.knee.value=10;glue.ratio.value=3.5;glue.attack.value=.006;glue.release.value=.25;
 const limit=node('createDynamicsCompressor');limit.threshold.value=-3;limit.knee.value=0;limit.ratio.value=20;limit.attack.value=.001;limit.release.value=.1;
 const pre=node('createGain');pre.connect(hp1);hp1.connect(hp2);hp2.connect(shelf);shelf.connect(top);top.connect(glue);glue.connect(limit);limit.connect(master);master.connect(Access.speakers(ac));
 const room=node('createConvolver');room.buffer=impulse(.75,3.2);const wet=node('createGain');wet.gain.value=.15;room.connect(wet);wet.connect(pre);
 // Every battlefield bus passes through an "altitude" stage: the higher the camera, the duller and thinner the ground.
 const bus=(send,high)=>{const g=node('createGain');let out=pre;if(high){const lp=node('createBiquadFilter'),lv=node('createGain');lp.type='lowpass';lp.frequency.value=15000;lp.Q.value=.4;lv.gain.value=1;lp.connect(lv);lv.connect(pre);out=lp;altitude.push({lp,lv,low:high[0],drop:high[1]});}
  g.connect(out);if(send){const s=node('createGain');s.gain.value=send;g.connect(s);s.connect(room);}return g;};
 altitude=[];view='';
 B={small:bus(.7,[1200,.77]),main:bus(1,[1350,.60]),world:bus(.35,[850,.70]),ui:bus(.15)};
 // Weight of heavy guns and charges. Kept apart so nearby blasts press on the mix without muddying it.
 const sub=node('createGain'),subTop=node('createBiquadFilter');subTop.type='lowpass';subTop.frequency.value=150;subTop.Q.value=.7;sub.connect(subTop);subTop.connect(pre);B.sub=sub;
 // Two filtered, non-feedback returns for heavy weapons only. No additional nodes per shot.
 const cut=node('createBiquadFilter');cut.type='lowpass';cut.frequency.value=1600;cut.Q.value=.56;
 B.main.connect(cut);
 const reflections=[-.55,.55].map(side=>{
  const delay=node('createDelay'),level=node('createGain');
  delay.delayTime.value=side<0?.13:.24;level.gain.value=0;
  cut.connect(delay);delay.connect(level);
  if(ac.createStereoPanner){const pan=node('createStereoPanner');pan.pan.value=side;level.connect(pan);pan.connect(pre)}else level.connect(pre);
  return {delay,level}
 });
 landscape={wet,cut,reflections,signature:''};
 buildEngines();loadSamples();return true;
}
function setSpace(theatre,storm,air){
 if(!ac||!landscape)return;
 const sig=theatre+'/'+!!storm+'/'+air;if(landscape.signature===sig)return;
 const {wet,cut,reflections}=landscape;
 const [l,r,amplitude,low,room]=theatre==='foundry'?[.087,.154,.115,2500,.19]:
   theatre==='floodplain'?[.146,.306,.062,1260,.128]:[.236,.412,.091,1580,.11];
 const now=ac.currentTime;
 wet.gain.setTargetAtTime(room,now,.3);
 cut.frequency.setTargetAtTime(low*(storm?.71:1),now,.45);
 reflections.forEach(({delay,level},j)=>{
  if(!landscape.signature)delay.delayTime.value=j?r:l;
  else if(theatre!==landscape.theatre)delay.delayTime.setTargetAtTime(j?r:l,now,.085);
  level.gain.setTargetAtTime(amplitude*(j?.58:1)*air,now,.19)
 });
 landscape.signature=sig;landscape.theatre=theatre
}
// height: 0 above the fighting, 1 high over the map or far from the front.
function setView(height){
 if(!ac||!altitude.length)return;const h=Math.round(clamp(Number(height)||0,0,1)*24)/24,sig=String(h);if(sig===view)return;view=sig;const now=ac.currentTime;
 for(const a of altitude){a.lp.frequency.setTargetAtTime(15000*Math.pow(a.low/15000,h),now,.35);a.lv.gain.setTargetAtTime(1-a.drop*h,now,.35);}
}
function setEnabled(on){enabled=!!on;output();if(!enabled)silence();}
function setListener(fn){listener=typeof fn==='function'?fn:null;}
/* Local recordings are decoded only after the user has created the AudioContext.
   Missing/unsupported files fall back to the existing synthesis, never blocking play. */
let samples={},samplePromise=null,sampleGeneration=0,sampleIndex=0;
function setSamples(bank){samples={...bank};if(!ac||!engines)return;for(const key of ['heavy','legion','rotor']){const e=engines[key],buffer=key==='rotor'?samples.rotor:samples.diesel;if(!buffer||e.recorded)continue;const src=node('createBufferSource'),g=node('createGain'),filter=node('createBiquadFilter');src.buffer=buffer;src.loop=true;filter.type='lowpass';filter.frequency.value=key==='heavy'?1700:key==='rotor'?4200:2300;g.gain.value=key==='heavy'?1.7:key==='rotor'?1.4:1.4;src.connect(filter);filter.connect(g);g.connect(e.output);src.playbackRate.value=key==='heavy'?.86:key==='rotor'?1:1.08;src.start();e.recorded=src;e.synthetic.gain.setTargetAtTime(.12,ac.currentTime,.15);}}
function loadSamples(){if(samplePromise||!ac?.decodeAudioData||typeof fetch!=='function')return samplePromise;const context=ac,generation=sampleGeneration;
 const files={cannonA:'cannon-a',cannonB:'cannon-b',diesel:'diesel-loop',blastA:'blast-a',blastB:'blast-b',rifle:'rifle-shot',plate:'armor-plate',thud:'mechanical-thud',rotor:'rotor-loop'};
 samplePromise=Promise.all(Object.entries(files).map(async([key,file])=>{try{const url='assets/audio/'+file+'.wav',r=await fetch(window.__ashfrontAsset?.(url)||url);if(!r.ok)return null;return [key,await context.decodeAudioData(await r.arrayBuffer())];}catch{return null;}})).then(rows=>{if(ac!==context||generation!==sampleGeneration)return false;setSamples(Object.fromEntries(rows.filter(Boolean)));return true;});return samplePromise;
}
function recording(type,dest,t,opts){
 const gun=['shot','burst'].includes(type),metal=['metal','ricochet','tink'].includes(type),mechanism=['turretland','halt'].includes(type),sample=gun?samples.rifle:metal?samples.plate:mechanism?samples.thud:null;
 let chainDest=null;if(sample&&gun)gunLayer(dest,t,type,opts);
 if(sample){const count=type==='burst'?3:1,rate=gun?(isLegion(opts)?1.07:.98):type==='tink'?1.75:opts.critical?.78:.95;for(let j=0;j<count;j++){const source=node('createBufferSource'),gain=node('createGain');source.buffer=sample;source.playbackRate.value=rate*(1+(sampleIndex++%5-2)*.012);gain.gain.value=gun?(type==='burst'?.65:.8):type==='tink'?.25:.58;source.connect(gain);gain.connect(gun?(chainDest||(chainDest=factionChain(dest,opts,'gun'))):dest);source.start(t+j*.072);source.stop(t+j*.072+sample.duration/rate+.03);}if(type==='ricochet')tone(dest,t+.04,.27,{f:2800,f2:1100,v:.06});return sample.duration/rate+(count-1)*.072;}
 const cannon=['cannon','artillery'].includes(type),blast=['explosion','small','impact','secondary','cookoff','collapse'].includes(type);if(!cannon&&!blast)return 0;
 const bank=cannon?[samples.cannonA,samples.cannonB]:[samples.blastA,samples.blastB],buffer=bank[sampleIndex++%2]||bank.find(Boolean);if(!buffer)return 0;
 const rate=cannon?(type==='artillery'?(isLegion(opts)?.86:.74):isLegion(opts)?1.1:.93):type==='collapse'?.65:type==='small'||type==='impact'?1.4:1;
 const src=node('createBufferSource'),gain=node('createGain');src.buffer=buffer;src.playbackRate.value=rate;gain.gain.value=cannon?.95:blast?.9:1;src.connect(gain);gain.connect(factionChain(dest,opts,cannon?'gun':'blast'));src.start(t);src.stop(t+buffer.duration/rate+.02);
 if(cannon){plate(dest,t+.19,.055,.55,.7);noise(dest,t+.28,.16,{type:'highpass',f:2100,v:.035});gunLayer(dest,t,type,opts);}if(blast){if(type!=='impact'&&type!=='small')grit(dest,t+.32,.85,4,.06);blastLayer(dest,t,type,opts);}
 const extra=type==='collapse'?7.5:blast&&(type==='cookoff'||opts.size>1)?4.2:0;if(extra)return Math.max(buffer.duration/rate,extra);
 // A quiet authored mechanism gives each gun a distinct breech without masking the recording.
 return buffer.duration/rate;
}
/* ---------- ducking: big moments push the clutter back ---------- */
function duck(names,amount,hold){const now=ac.currentTime;for(const n of names){const g=B[n].gain;g.cancelScheduledValues(now);g.setValueAtTime(g.value,now);g.linearRampToValueAtTime(1-amount,now+.03);g.setTargetAtTime(1,now+hold,.3);}}
/* ---------- spatial ---------- */
function place(opts){
 // Listener returns pan (-1..1) and d: 0 at screen centre, 1 at the screen edge.
 let pan=0,d=0,near=0,lift=0;if(listener&&opts&&Number.isFinite(opts.x)){const l=listener(opts.x,opts.y);if(l){pan=l.pan;d=Math.max(0,l.d??0);near=clamp(l.near??0,0,1);lift=clamp(l.lift??0,0,1);}}
 // Off-screen events recede smoothly: quieter and darker, never cut dead until far away.
 const gain=d<=1?1:clamp(1/(1+(d-1)*1.5),0,1)*(d>4.5?clamp(1-(d-4.5)/1.5,0,1):1);
 const cutoff=d<=1?15000:Math.max(700,15000/(1+(d-1)*5));
 // A camera raised over the field puts air between the player and the guns: softer, duller.
 return {gain:gain*(1-.36*lift),pan:clamp(pan,-.95,.95),cutoff:Math.min(cutoff,15000*Math.pow(.14,lift)),d,near};
}
function voice(bus,opts,volume){
 const p=place(opts),g=node('createGain');g.gain.value=volume*p.gain;let tail=g;
 if(p.cutoff<14000){const lp=node('createBiquadFilter');lp.type='lowpass';lp.frequency.value=p.cutoff;lp.Q.value=.5;g.connect(lp);tail=lp;}
 if(ac.createStereoPanner){const pn=node('createStereoPanner');pn.pan.value=p.pan;tail.connect(pn);tail=pn;}
 tail.connect(B[bus]);return {node:g,gain:p.gain,d:p.d,near:p.near};
}
// Pressure wave of a heavy gun or charge. Only the closest ones carry it: [seconds, start Hz, end Hz, level, onset].
const WEIGHT={cannon:[.42,64,34,.34,0],artillery:[.95,54,28,.78,.012],explosion:[.8,58,30,.6,.01],secondary:[.6,62,34,.42,0],cookoff:[1.15,52,27,.85,.02],collapse:[1.7,46,26,.95,.35],volley:[1.2,50,28,.8,0],pulse:[1.3,48,27,.9,0],brace:[.5,58,36,.4,0],lance:[.8,52,26,.7,0],emp:[1.1,46,24,.8,0],mg:[.3,70,42,.16,0]};
function pressure(type,t,near,opts,volume){
 const w=WEIGHT[type];if(!w||near<.12)return;const k=near*near*w[3]*volume*(type==='explosion'&&opts.size>1?1.35:1);
 tone(B.sub,t+w[4],w[0],{f:w[1],f2:w[2],v:k,attack:.008});
 // Second, slower push: the ground answers after the air.
 if(w[3]>.5)tone(B.sub,t+w[4]+.11,w[0]*1.35,{f:w[1]*.72,f2:w[2],v:k*.5,attack:.06});
 noise(B.sub,t+w[4],w[0]*.8,{type:'lowpass',f:120,f2:50,v:k*.8,buf:'brown',attack:.012});
}
/* ---------- primitives ---------- */
function noise(dest,t,dur,{type='lowpass',f=1000,f2=null,q=.7,v=1,attack=.002,buf='white'}){
 const s=node('createBufferSource');s.buffer=buf==='brown'?brownBuf:buf==='crackle'?crackleBuf:noiseBuf;const fl=node('createBiquadFilter');fl.type=type;fl.frequency.setValueAtTime(f,t);if(f2)fl.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+dur);fl.Q.value=q;
 const g=node('createGain');g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 s.connect(fl);fl.connect(g);g.connect(dest);s.start(t,Math.random()*1.3,dur+.05);
}
function tone(dest,t,dur,{f=100,f2=null,w='sine',v=1,attack=.003}){
 const o=node('createOscillator');o.type=w;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(Math.max(15,f2),t+dur);
 const g=node('createGain');g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(dest);o.start(t);o.stop(t+dur+.02);
}
// Sub-bass plus its own saturated 2nd-4th harmonics: weight that survives laptop speakers.
function body(dest,t,dur,f0,f1,v){
 tone(dest,t,dur,{f:f0,f2:f1,v});
 const o=node('createOscillator');o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(15,f1),t+dur);
 const pre=node('createGain');pre.gain.value=3;const sh=drive(3.5),bp=node('createBiquadFilter');bp.type='bandpass';bp.frequency.value=Math.min(260,f0*3);bp.Q.value=.6;
 const g=node('createGain');g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v*.42,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+dur*.85);
 o.connect(pre);pre.connect(sh);sh.connect(bp);bp.connect(g);g.connect(dest);o.start(t);o.stop(t+dur+.02);
}
// Struck armour plate: modal partials with a pitch sag, a dull clunk and a bright crack.
function plate(dest,t,v,base=1,size=1){
 for(const [ratio,decay,amp] of [[1,.32,1],[1.59,.26,.7],[2.14,.22,.55],[2.76,.18,.5],[3.9,.12,.35],[5.4,.09,.28]]){const f=260*base*ratio*rnd(.97,1.03);tone(dest,t,decay*size,{f,f2:f*.985,v:v*amp*.42});}
 tone(dest,t,.14,{f:170*base,f2:95*base,v:v*.9,w:'triangle'});noise(dest,t,.03,{type:'bandpass',f:3200,q:.8,v:v*.7});noise(dest,t,.12,{type:'bandpass',f:900*base,q:1.2,v:v*.25});
}
// Grit and pebbles raining back down after a blast.
function grit(dest,t,span,count,v,bright=1){for(let i=0;i<count;i++){const tt=t+Math.pow(Math.random(),.7)*span,k=1-(tt-t)/span;noise(dest,tt,rnd(.03,.08),{type:'bandpass',f:rnd(900,2600)*bright,q:2,v:v*rnd(.5,1)*(.4+k*.6)});}}
function radioChain(dest){const hp=node('createBiquadFilter');hp.type='highpass';hp.frequency.value=420;const lp=node('createBiquadFilter');lp.type='lowpass';lp.frequency.value=2900;const d=drive(2.2);hp.connect(d);d.connect(lp);lp.connect(dest);return hp;}
/* ---------- aftertaste: the rumble rolls on and the debris settles ---------- */
function tail(d,t,strength=1,len=3.2){for(let i=0;i<3;i++){const tt=t+.35+i*len*.28;noise(d,tt,len*.55,{type:'lowpass',f:170-i*25,f2:60,v:(.32-i*.07)*strength,buf:'brown',attack:.25});}body(d,t+.4,len*.5,38,22,.45*strength);}
function settle(d,t,span=2.4,n=9){for(let i=0;i<n;i++){const tt=t+Math.pow(Math.random(),.6)*span,k=1-(tt-t)/span;if(i%4===0)plate(d,tt,.08*(.4+k),rnd(.9,1.6),.4);else noise(d,tt,rnd(.03,.06),{type:'bandpass',f:rnd(1200,2800),q:2,v:.07*(.4+k*.6)});}}
function collapseLayers(d,t){
 for(let i=0;i<3;i++){const tt=t+.35+i*.55,o=node('createOscillator');o.type='sawtooth';o.frequency.setValueAtTime(rnd(85,110),tt);o.frequency.exponentialRampToValueAtTime(rnd(55,70),tt+1);const bp=node('createBiquadFilter');bp.type='bandpass';bp.frequency.value=320;bp.Q.value=3;const g=node('createGain');g.gain.setValueAtTime(.0001,tt);g.gain.linearRampToValueAtTime(.2,tt+.25);g.gain.exponentialRampToValueAtTime(.0001,tt+1.05);o.connect(bp);bp.connect(g);g.connect(d);o.start(tt);o.stop(tt+1.1);}
 noise(d,t+1.5,1.2,{type:'lowpass',f:700,f2:120,v:.9,buf:'brown',attack:.12});body(d,t+1.55,.9,48,20,1.25);
 for(let i=0;i<16;i++){const tt=t+1.7+Math.pow(Math.random(),.8)*2;if(i%3===0)plate(d,tt,.3,rnd(.45,1),.8);else noise(d,tt,.06,{type:'bandpass',f:rnd(700,2500),q:1.5,v:.22});}
 tail(d,t+2.4,1.2,4.2);settle(d,t+3.6,3,10);}
// Faction layer over a recorded gun: Dawn gets a deep rounded body, Legion a driven crack and steel ring.
function gunLayer(d,t,type,o){const f=F(o);
 // Spectre: the charge is small, the coil does the work. A falling ring over a short dry thump.
 if(f.spectre){const big=type==='cannon'||type==='artillery',n=type==='burst'?3:1;for(let j=0;j<n;j++){const tt=t+j*.07;tone(d,tt,big?.34:.07,{f:big?1750:2300,f2:big?260:980,v:big?.15:.08});tone(d,tt+.01,big?.5:.05,{f:big?610:1240,f2:big?590:1180,v:big?.05:.03})}if(big){body(d,t,type==='artillery'?.6:.4,84,34,.8);noise(d,t,.02,{type:'highpass',f:3000,v:.4})}return}
 if(type==='cannon'){if(f.legion){const h=drive(6);h.connect(d);noise(h,t,.06,{type:'highpass',f:1400,v:.8});tone(d,t+.01,.18,{f:1240,f2:1180,v:.16});tone(d,t+.01,.12,{f:1860,v:.08});}else{body(d,t,.6,72,29,1.25);noise(d,t+.08,1.1,{type:'lowpass',f:240,f2:70,v:.3,buf:'brown',attack:.06});}}
 else if(type==='artillery'){if(f.legion){const h=drive(5);h.connect(d);noise(h,t,.09,{type:'highpass',f:1000,v:.5});tone(d,t,.22,{f:880,f2:820,v:.07});}else{body(d,t,.9,52,21,1.15);noise(d,t+.12,1.4,{type:'bandpass',f:190,q:.6,v:.3,buf:'brown',attack:.08});}}
 else if(type==='shot'||type==='burst'){const n=type==='burst'?3:1;for(let j=0;j<n;j++){const tt=t+j*(f.legion?.05:.07);if(f.legion){noise(d,tt,.012,{type:'highpass',f:4200,v:.3});noise(legionDriveNode(d),tt,.03,{type:'bandpass',f:2700,q:1.3,v:.38});}else{tone(d,tt,.07,{f:140,f2:86,v:.4});noise(d,tt,.09,{type:'lowpass',f:520,v:.3,buf:'brown'});}}}}
// Recordings are shared by both armies, so the army colours them: Dawn darker and fuller, Legion brighter and driven.
function factionChain(dest,o,kind){const legion=isLegion(o),spectre=isSpectre(o),lo=node('createBiquadFilter'),hi=node('createBiquadFilter'),pk=node('createBiquadFilter');
 lo.type='lowshelf';lo.frequency.value=180;lo.gain.value=legion?-3:spectre?(kind==='gun'?-1:3):(kind==='gun'?4:5);hi.type='highshelf';hi.frequency.value=2600;hi.gain.value=legion?5:spectre?-1:-6;pk.type='peaking';pk.frequency.value=legion?1900:spectre?1250:420;pk.Q.value=1;pk.gain.value=legion?4:3;
 lo.connect(hi);hi.connect(pk);if(legion&&kind!=='blast'){const d=drive(2.4),g=node('createGain');g.gain.value=.8;pk.connect(d);d.connect(g);g.connect(dest);}else pk.connect(dest);return lo;}
function legionDriveNode(d){const h=drive(4);h.connect(d);return h;}
// Weight under a recorded blast: sub body, Legion ammunition crackle, the long tail for big ones.
function blastLayer(d,t,type,o){const f=F(o),big=type==='collapse'||type==='cookoff'||o&&o.size>1;
 if(type==='collapse'){collapseLayers(d,t);return;}
 if(type==='small'||type==='impact'){body(d,t,.3,72,30,.55);return;}
 body(d,t,big?1.15:.7,58,20,big?1.5:1.1);if(o&&o.vehicle)plate(d,t+rnd(.35,.6),.32,rnd(.6,.9),.8);
 if(type==='cookoff')for(let i=0;i<9;i++){const tt=t+.08+i*.11+rnd(0,.08);noise(d,tt,.05,{type:'bandpass',f:rnd(700,2400),q:1.5,v:.28});}
 if(f.legion)for(let i=0;i<5;i++)noise(d,t+rnd(.2,1),.03,{type:'bandpass',f:rnd(1500,3200),q:2,v:.18});
 if(big){tail(d,t+.2,1,3.4);settle(d,t+1.4,2,7);}}
/* ---------- faction voice ---------- */
const isLegion=o=>!!o&&(o.army!=null?o.army==='legion':o.team===1);
const isSpectre=o=>!!o&&o.army==='spectre';
const F=o=>isLegion(o)?{legion:true,pitch:1.2,tail:.7,bright:1.35}:{legion:false,spectre:isSpectre(o),pitch:1,tail:1.25,bright:1};
function legionDrive(d,amount=5){const h=drive(amount);h.connect(d);return h;}
const CLASS_PITCH={tank:.84,mech:.7,artillery:.78,scout:1.22,hover:1.1,harvester:.8,mcv:.75,rifle:1,rocket:.95,engineer:1.05,gunship:1.15};
/* ---------- library ---------- */
const L={
 // Machine guns: Dawn thumps, Legion snaps.
 shot(d,t,o){const f=F(o);if(f.legion){const h=legionDrive(d,4);noise(h,t,.04,{type:'bandpass',f:2700,q:1.3,v:.55});noise(d,t,.012,{type:'highpass',f:4200,v:.22});noise(d,t,.07,{type:'lowpass',f:1200,v:.18,buf:'brown'});}
  else{noise(d,t,.05,{type:'bandpass',f:1500,q:1.1,v:.55});noise(d,t,.11,{type:'lowpass',f:650,v:.32,buf:'brown'});tone(d,t,.05,{f:140,f2:90,v:.18});}},
 burst(d,t,o){const f=F(o),n=f.legion?3:2,gap=f.legion?.052:.075;for(let i=0;i<n;i++){const tt=t+i*gap;if(f.legion){const h=legionDrive(d,4);noise(h,tt,.04,{type:'bandpass',f:2000,q:1.4,v:.5});tone(d,tt,.035,{f:240,v:.18,w:'square'});}else{noise(d,tt,.05,{type:'bandpass',f:1250,q:1.2,v:.5});tone(d,tt,.06,{f:170,f2:110,v:.28});}}},
 cannon(d,t,o){const f=F(o);plate(d,t+.21,.07,f.legion?1.05:.65,.55);
  if(f.legion){const h=legionDrive(d,6);noise(h,t,.07,{type:'highpass',f:1300,v:.9});noise(h,t,.35,{type:'lowpass',f:1400,f2:200,v:.8,buf:'brown'});body(d,t,.3,96,44,.9);tone(d,t+.01,.18,{f:1240,f2:1180,v:.12});tone(d,t+.01,.12,{f:1860,v:.06});}
  else{noise(d,t,.012,{type:'highpass',f:2400,v:.5});noise(d,t,.08,{type:'highpass',f:850,v:.6});noise(d,t,.6,{type:'lowpass',f:850,f2:110,v:1,buf:'brown'});body(d,t,.5,74,30,1.25);noise(d,t+.08,1,{type:'lowpass',f:260,f2:70,v:.35,buf:'brown',attack:.06});}},
 artillery(d,t,o){const f=F(o);plate(d,t+.26,.12,.48,.8);grit(d,t+.1,.35,3,.055,f.bright);
  if(f.legion){const h=legionDrive(d,5);noise(h,t,.1,{type:'highpass',f:900,v:.8});noise(h,t,.8,{type:'lowpass',f:1000,f2:90,v:1,buf:'brown'});body(d,t,.55,66,26,1.2);tone(d,t,.25,{f:880,f2:820,v:.08});}
  else{noise(d,t,.12,{type:'highpass',f:600,v:.7});noise(d,t,1.3,{type:'lowpass',f:700,f2:65,v:1.1,buf:'brown'});body(d,t,.85,52,21,1.4);noise(d,t+.12,1.3,{type:'bandpass',f:200,q:.6,v:.32,buf:'brown',attack:.08});}},
 rocket(d,t,o){const f=F(o);
  if(f.legion){const h=legionDrive(d,4);noise(h,t,.5,{type:'bandpass',f:1300,f2:4200,q:3,v:.5,attack:.02});noise(d,t,.06,{type:'highpass',f:3000,v:.25});}
  else{noise(d,t,.14,{type:'lowpass',f:500,v:.6,buf:'brown'});noise(d,t,.5,{type:'bandpass',f:380,f2:1500,q:1.6,v:.5,attack:.03});tone(d,t,.12,{f:90,f2:55,v:.4});}},
 plasma(d,t,o){const f=F(o);tone(d,t,.32,{f:1100*f.pitch,f2:160,w:'sawtooth',v:.2});tone(d,t,.25,{f:1650*f.pitch,f2:420,v:.16});noise(d,t,.2,{type:'bandpass',f:3000,q:2,v:.16});body(d,t,.2,90,50,.4);},
 metal(d,t,o){const legion=o&&o.team===1,v=(o&&o.critical)?1.15:.85;plate(d,t,v,legion?1.15:.92,legion?.8:1.15);tone(d,t,.22,{f:legion?1750:1450,f2:legion?1700:1400,v:.12*v});body(d,t,.18,110,70,.45*v);},
 tink(d,t){for(const [f,dec] of [[2300,.05],[3700,.04],[5200,.03]])tone(d,t,dec,{f:f*rnd(.95,1.05),v:.16});noise(d,t,.02,{type:'bandpass',f:4500,q:1,v:.25});},
 // Braced-walker deflection: a heavy clang and the round whining away.
 ricochet(d,t){plate(d,t,.9,.7,1.4);const s=node('createOscillator');s.frequency.setValueAtTime(3200,t+.02);s.frequency.exponentialRampToValueAtTime(1100,t+.45);const g=node('createGain');g.gain.setValueAtTime(.0001,t+.02);g.gain.linearRampToValueAtTime(.14,t+.05);g.gain.exponentialRampToValueAtTime(.0001,t+.45);s.connect(g);g.connect(d);s.start(t+.02);s.stop(t+.5);noise(d,t+.04,.35,{type:'bandpass',f:2400,f2:900,q:4,v:.12});},
 // Shell into dirt: punch, a short body, then soil pattering down.
 small(d,t,o){const f=F(o);noise(d,t,.015,{type:'highpass',f:1800,v:.5});noise(d,t,.45*f.tail,{type:'lowpass',f:1300,f2:170,v:.9,buf:'brown'});body(d,t,.32,72,30,.8);grit(d,t+.12,.55,5,.14,f.bright);},
 // Big blast: punch → body → falling grit and debris.
 explosion(d,t,o){const f=F(o),big=o&&o.size>1;
  noise(d,t,.02,{type:'highpass',f:1500,v:.75});tone(d,t,.06,{f:180,f2:70,v:.6,w:'triangle'});
  noise(d,t+.005,big?1.8:1.15,{type:'lowpass',f:big?900:1250,f2:55,v:1.2,buf:'brown',attack:.006});body(d,t,big?1.15:.7,60,20,big?1.75:1.35);
  if(big)noise(d,t+.18,2.2,{type:'lowpass',f:230,f2:45,v:.5,buf:'brown',attack:.15});
  grit(d,t+.25,big?1.6:.9,big?12:6,.2,f.bright);if(o&&o.vehicle){plate(d,t+rnd(.35,.6),.35,rnd(.6,.9),.8);if(big)plate(d,t+rnd(.8,1.2),.25,rnd(.5,.8),.7);}
  if(f.legion)for(let i=0;i<5;i++)noise(d,t+rnd(.2,1),.03,{type:'bandpass',f:rnd(1500,3200),q:2,v:.22});
  if(big){tail(d,t+.3,1,3.4);settle(d,t+1.4,2,7);}},
 cookoff(d,t){body(d,t,1.05,50,18,1.65);noise(d,t,1.3,{type:'lowpass',f:700,f2:50,v:1.1,buf:'brown'});for(let i=0;i<10;i++){const tt=t+.08+i*.11+rnd(0,.08);noise(d,tt,.05,{type:'bandpass',f:rnd(700,2400),q:1.5,v:.32});if(i%3===0)tone(d,tt,.06,{f:rnd(110,190),f2:60,v:.3});}},
 secondary(d,t){noise(d,t,.02,{type:'highpass',f:1500,v:.5});noise(d,t,.9,{type:'lowpass',f:900,f2:60,v:1,buf:'brown'});body(d,t,.6,58,24,1.3);grit(d,t+.2,.8,6,.16);plate(d,t+rnd(.1,.3),.3,rnd(.45,.7),1);},
 // Structure falling: blast, stressed steel groaning, the frame giving way, then a debris cascade.
 collapse(d,t){noise(d,t,.03,{type:'highpass',f:1300,v:.7});body(d,t,2.4,42,16,1.7);noise(d,t,3.8,{type:'lowpass',f:480,f2:35,v:1.25,buf:'brown',attack:.08});
  for(let i=0;i<3;i++){const tt=t+.35+i*.55,o=node('createOscillator');o.type='sawtooth';o.frequency.setValueAtTime(rnd(85,110),tt);o.frequency.exponentialRampToValueAtTime(rnd(55,70),tt+1);const bp=node('createBiquadFilter');bp.type='bandpass';bp.frequency.value=320;bp.Q.value=3;const g=node('createGain');g.gain.setValueAtTime(.0001,tt);g.gain.linearRampToValueAtTime(.2,tt+.25);g.gain.exponentialRampToValueAtTime(.0001,tt+1.05);o.connect(bp);bp.connect(g);g.connect(d);o.start(tt);o.stop(tt+1.1);}
  noise(d,t+1.5,1.2,{type:'lowpass',f:700,f2:120,v:.9,buf:'brown',attack:.12});body(d,t+1.55,.9,48,20,1.2);
  for(let i=0;i<18;i++){const tt=t+1.7+Math.pow(Math.random(),.8)*2;if(i%3===0)plate(d,tt,.3,rnd(.45,1),.8);else noise(d,tt,.06,{type:'bandpass',f:rnd(700,2500),q:1.5,v:.22});}
  noise(d,t+2.6,1.6,{type:'bandpass',f:1500,q:.5,v:.08,attack:.4});},
 clash(d,t){plate(d,t,1,.7,.9);body(d,t,.55,72,30,.5);grit(d,t+.03,.5,.5,.2);},
 timber(d,t){grit(d,t,.55,.35,.12);body(d,t+.05,.22,95,48,.25);},
 turretland(d,t){plate(d,t,.8,.55,1.2);body(d,t,.35,60,30,.9);grit(d,t+.05,.4,4,.12);},
 // Fuel catching: a soft punch, the flame running up, then crackle.
 ignite(d,t){body(d,t,.16,120,60,.4);noise(d,t,.55,{type:'bandpass',f:260,f2:1500,q:.9,v:.75,attack:.05});noise(d,t+.1,.9,{type:'lowpass',f:520,f2:140,v:.5,buf:'brown',attack:.12});for(let i=0;i<7;i++)noise(d,t+.18+i*.1+rnd(0,.07),.025,{type:'bandpass',f:rnd(1600,3400),q:2,v:.2});},
 casualty(d,t){noise(d,t,.18,{type:'bandpass',f:500,q:.8,v:.22,buf:'brown'});},
 step(d,t,o){const w=o&&o.weight||1;body(d,t,.28,58,27,1.3*w);noise(d,t,.16,{type:'lowpass',f:900,v:.55,buf:'brown'});tone(d,t,.09,{f:150,f2:80,v:.35*w,w:'triangle'});plate(d,t+.01,.13,.45,.5);
  const s=node('createOscillator');s.type='sawtooth';s.frequency.setValueAtTime(260,t+.05);s.frequency.exponentialRampToValueAtTime(470,t+.32);const bp=node('createBiquadFilter');bp.type='bandpass';bp.frequency.value=900;bp.Q.value=2;const g=node('createGain');g.gain.setValueAtTime(.0001,t+.05);g.gain.linearRampToValueAtTime(.05,t+.12);g.gain.exponentialRampToValueAtTime(.0001,t+.34);s.connect(bp);bp.connect(g);g.connect(d);s.start(t+.05);s.stop(t+.36);
  // Now and then the frame complains under its own weight.
  if(Math.random()<.22){const c=node('createOscillator');c.type='sawtooth';c.frequency.setValueAtTime(rnd(170,210),t+.15);c.frequency.linearRampToValueAtTime(rnd(130,160),t+.6);const cb=node('createBiquadFilter');cb.type='bandpass';cb.frequency.value=600;cb.Q.value=5;const cg=node('createGain');cg.gain.setValueAtTime(.0001,t+.15);cg.gain.linearRampToValueAtTime(.09,t+.3);cg.gain.exponentialRampToValueAtTime(.0001,t+.62);c.connect(cb);cb.connect(cg);cg.connect(d);c.start(t+.15);c.stop(t+.65);}},
 brace(d,t){noise(d,t,.45,{type:'highpass',f:2500,f2:800,v:.28,attack:.02});plate(d,t+.28,.9,.55,1.3);body(d,t+.3,.55,48,22,1.55);noise(d,t+.3,.5,{type:'lowpass',f:380,v:.6,buf:'brown'});plate(d,t+.62,.45,.8,.7);noise(d,t+.66,.5,{type:'highpass',f:3200,f2:1500,v:.1,attack:.03});},
 charge(d,t){tone(d,t,.6,{f:140,f2:1300,w:'sawtooth',v:.11,attack:.05});tone(d,t,.6,{f:280,f2:2000,v:.07,attack:.05});},
 pulse(d,t){tone(d,t,.5,{f:900,f2:60,w:'sawtooth',v:.32});noise(d,t,.4,{type:'bandpass',f:1800,f2:300,q:3,v:.36});body(d,t,.6,62,26,1.15);for(let i=0;i<7;i++)noise(d,t+rnd(.08,1.1),.025,{type:'bandpass',f:3400,q:1.5,v:.22});},
 // Engine cues by class: pulling away, braking, and the rev when selected.
 launch(d,t,o={}){const c=o.cls||'heavy',w=o.weight||1;
  if(c==='heavy'){tone(d,t,.6,{f:36,f2:58,w:'sawtooth',v:.28*w,attack:.08});noise(d,t,.6,{type:'lowpass',f:220,f2:700,v:.4*w,buf:'brown',attack:.08});plate(d,t+.05,.12,.6,.6);body(d,t+.02,.45,40,52,.6*w);}
  else if(c==='light'){tone(d,t,.35,{f:110,f2:230,w:'sawtooth',v:.12,attack:.03});noise(d,t,.35,{type:'bandpass',f:2200,q:.6,v:.1,attack:.05});}
  else if(c==='hover'){noise(d,t,.5,{type:'bandpass',f:400,f2:1800,q:1.2,v:.22,attack:.08});tone(d,t,.5,{f:200,f2:420,v:.1,attack:.08});}
  else if(c==='walker'){noise(d,t,.3,{type:'highpass',f:2600,f2:1200,v:.14,attack:.02});plate(d,t+.2,.25,.5,.8);}
  else if(c==='rotor'){noise(d,t,.6,{type:'bandpass',f:120,f2:180,q:.8,v:.4,buf:'brown',attack:.1});tone(d,t,.6,{f:900,f2:1400,v:.05,attack:.1});}},
 halt(d,t,o={}){const c=o.cls||'heavy',w=o.weight||1;if(c==='light'){noise(d,t,.25,{type:'bandpass',f:1600,f2:900,q:.8,v:.12});return;}noise(d,t,.2,{type:'bandpass',f:2300,f2:1400,q:4,v:.08*w});tone(d,t+.05,.22,{f:48,f2:30,v:.38*w});plate(d,t+.12,.1,.5,.6);},
 rev(d,t,o={}){const c=o.cls;
  if(c==='heavy'){const s=node('createOscillator');s.type='sawtooth';s.frequency.setValueAtTime(42,t);s.frequency.linearRampToValueAtTime(68,t+.18);s.frequency.exponentialRampToValueAtTime(44,t+.55);const lp=node('createBiquadFilter');lp.type='lowpass';lp.frequency.value=380;const g=node('createGain');g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.26,t+.08);g.gain.exponentialRampToValueAtTime(.0001,t+.6);s.connect(lp);lp.connect(g);g.connect(d);s.start(t);s.stop(t+.62);body(d,t,.4,46,40,.35);}
  else if(c==='light'){tone(d,t,.28,{f:120,f2:180,w:'sawtooth',v:.09,attack:.03});}
  else if(c==='hover'){tone(d,t,.35,{f:240,f2:380,v:.08,attack:.05});noise(d,t,.3,{type:'bandpass',f:900,q:1.5,v:.06});}
  else if(c==='walker'){noise(d,t,.25,{type:'highpass',f:2800,f2:1400,v:.1,attack:.02});tone(d,t+.05,.25,{f:300,f2:420,w:'sawtooth',v:.03});}
  else if(c==='rotor'){noise(d,t,.4,{type:'bandpass',f:150,q:.8,v:.3,buf:'brown',attack:.06});}},
 select(d,t,o={}){noise(d,t,.012,{type:'bandpass',f:2600,q:2,v:.32});tone(d,t+.004,.012,{f:1600,v:.06,w:'square'});noise(d,t+.03,.01,{type:'bandpass',f:1900,q:2,v:.18});if(o.cls&&o.cls!=='infantry')L.rev(d,t+.04,o);},
 groupset(d,t){plate(d,t,.28,1.6,.35);tone(d,t+.06,.05,{f:1100,v:.07,w:'square'});tone(d,t+.12,.07,{f:1480,v:.07,w:'square'});},
 order(d,t){noise(d,t,.018,{type:'bandpass',f:2600,q:2,v:.2});tone(d,t+.005,.025,{f:900,v:.045,w:'square'});},
 // Radio: squelch, a call sign pitched by unit class, cadence by situation, squelch tail.
 radio(d,t,o={}){
  const r=radioChain(d),cls=CLASS_PITCH[o.cls]||1,spec=o.faction==='spectre',kind=o.kind||'move';
  noise(r,t,.04,{type:'bandpass',f:1800,q:.8,v:.4});const base=(spec?980:720)*cls;let seq;
  if(kind==='attack')seq=[[1,.06],[1.33,.07]];else if(kind==='kill')seq=[[1,.05],[1.26,.05],[1.5,.09]];else if(kind==='contact')seq=[[1.5,.05],[1.12,.05],[1.5,.05],[1.12,.07]];else if(kind==='underfire')seq=[[1.5,.04],[1.5,.04],[1.12,.08]];else if(kind==='clear')seq=[[1.33,.08],[1,.12]];else if(kind==='victory')seq=[[1,.08],[1.26,.08],[1.5,.08],[2,.2]];else seq=[[1,.06],[1.12,.06]];
  if(spec&&kind==='move')seq=[[1,.04],[1.19,.04],[1.41,.05]];
  let tt=t+.05;for(const [m,dur] of seq){tone(r,tt,dur,{f:base*m,v:.15,w:'square'});tt+=dur+.018;}
  if(kind==='underfire'||kind==='contact')noise(r,t+.05,tt-t,{type:'bandpass',f:2400,q:.6,v:.06,buf:'crackle'});
  noise(r,tt+.02,.07,{type:'bandpass',f:2200,q:.7,v:.3});},
 contact(d,t,o){L.radio(d,t,{...o,kind:'contact'});},
 allclear(d,t,o){L.radio(d,t,{...o,kind:'clear'});},
 // Short brass-like stingers for the moments that should land.
 stinger(d,t,o={}){const major=o.kind==='major',chords=major?[[0,[110,165,220,277]],[.42,[147,220,294,370]]]:[[0,[147,220,294]]];
  for(const [at,notes] of chords){const lp=node('createBiquadFilter');lp.type='lowpass';lp.frequency.setValueAtTime(400,t+at);lp.frequency.exponentialRampToValueAtTime(2400,t+at+.12);lp.frequency.exponentialRampToValueAtTime(700,t+at+(major?.9:.5));const g=node('createGain');g.gain.setValueAtTime(.0001,t+at);g.gain.linearRampToValueAtTime(.12,t+at+.04);g.gain.exponentialRampToValueAtTime(.0001,t+at+(major?1:.55));lp.connect(g);g.connect(d);
   for(const n of notes)for(const det of [-4,4]){const os=node('createOscillator');os.type='sawtooth';os.frequency.value=n;os.detune.value=det;os.connect(lp);os.start(t+at);os.stop(t+at+(major?1.05:.6));}}
  if(major)body(d,t,.6,55,30,.9);},
 ready(d,t){tone(d,t,.12,{f:660,v:.11,w:'triangle'});tone(d,t+.1,.18,{f:990,v:.11,w:'triangle'});},
 deploy(d,t){noise(d,t,.6,{type:'highpass',f:1800,f2:600,v:.22,attack:.05});plate(d,t+.5,.9,.5,1.2);body(d,t+.5,.5,46,24,1.2);},
 alert(d,t){for(let i=0;i<2;i++)tone(d,t+i*.22,.18,{f:420,f2:300,v:.13,w:'triangle'});},
 error(d,t){tone(d,t,.14,{f:140,f2:110,v:.16,w:'square'});},
 victory(d,t){[523,659,784,1047].forEach((f,i)=>tone(d,t+i*.12,.5,{f,v:.11,w:'triangle'}));},
 // Heavy lifter: two turbines and a rotor wash that swells, idles and climbs away.
 lifter(d,t){for(const [f,g]of [[62,.34],[93,.2]])tone(d,t,4.3,{f,f2:f*1.35,v:g,w:'sawtooth',attack:1.2});noise(d,t,2.4,{type:'lowpass',f:240,f2:900,v:.5,buf:'brown',attack:1.1});noise(d,t+2.2,2.2,{type:'lowpass',f:900,f2:160,v:.5,buf:'brown',attack:.2});plate(d,t+1.55,.6,.42,.8)},
 horn(d,t){tone(d,t,.55,{f:196,v:.12,w:'sawtooth',attack:.03});tone(d,t,.55,{f:247,v:.09,w:'sawtooth',attack:.03});body(d,t,.4,60,40,.3);},
 distant(d,t){plate(d,t,.5,rnd(.35,.6),1.5);noise(d,t+.05,.8,{type:'lowpass',f:300,v:.3,buf:'brown'});},
// Massed volley: several heavy guns within a fraction of a second become one punishing crump.
 volley(d,t,o){const f=F(o);body(d,t,1.2,46,19,1.7);noise(d,t,1.3,{type:'lowpass',f:f.legion?900:520,f2:60,v:1,buf:'brown',attack:.01});if(f.legion){const h=drive(5);h.connect(d);noise(h,t,.08,{type:'highpass',f:1200,v:.45});}else noise(d,t+.1,1.6,{type:'lowpass',f:200,f2:55,v:.4,buf:'brown',attack:.1});tail(d,t+.3,.8,2.6);},
 // Legion radio intercept: rougher squelch, a hard falling call sign, crackle under it.
 // Each army is heard through its own set: Dawn on a clean old valve radio, Spectre through a scrambler.
 intercept(d,t,o){const r=radioChain(d);
  if(o?.army==='spectre'){for(let i=0;i<7;i++)tone(r,t+.04+i*.052,.036,{f:[1480,1976,1318,2349,1760,1174,1568][i],v:.11});noise(r,t,.42,{type:'bandpass',f:3200,q:5,v:.10});tone(r,t+.44,.16,{f:880,f2:2640,v:.06});return}
  if(o?.army==='dawn'){noise(r,t,.09,{type:'bandpass',f:1500,q:.8,v:.30,attack:.02});tone(r,t+.07,.16,{f:587,v:.12,attack:.02});tone(r,t+.25,.24,{f:440,v:.12,attack:.02});noise(r,t+.05,.5,{type:'lowpass',f:1900,v:.06,buf:'pink'});return}
  const h=drive(5);h.connect(r);noise(r,t,.05,{type:'bandpass',f:1500,q:.8,v:.45});let tt=t+.06;for(const m of [1.5,1.26,1]){tone(h,tt,.05,{f:520*m,v:.14,w:'sawtooth'});tt+=.065;}noise(r,t+.05,tt-t+.1,{type:'bandpass',f:2200,q:.6,v:.1,buf:'crackle'});noise(r,tt+.03,.08,{type:'bandpass',f:1900,q:.7,v:.3});},
 impact(d,t){L.small(d,t,{});},
 /* ---- states of the infantry and the machines only one army has ---- */
 // Spades: the blade bites, soil lands beside the hole.
 dig(d,t){for(let i=0;i<4;i++){const tt=t+i*.29+rnd(0,.05);noise(d,tt,.13,{type:'bandpass',f:rnd(1100,1700),f2:620,q:1.1,v:.42,attack:.03});tone(d,tt+.02,.07,{f:rnd(1900,2300),v:.035});noise(d,tt+.15,.16,{type:'lowpass',f:420,f2:150,v:.5,buf:'brown',attack:.02});if(i%2)grit(d,tt+.18,.2,3,.1)}},
 // The gun goes on its legs: two locks and the bolt.
 mgset(d,t){plate(d,t,.16,1.9,.3);noise(d,t,.02,{type:'bandpass',f:2600,q:2,v:.4});plate(d,t+.14,.2,1.5,.35);noise(d,t+.27,.05,{type:'bandpass',f:1500,f2:2600,q:2,v:.3});noise(d,t+.34,.018,{type:'bandpass',f:3100,q:2,v:.5})},
 // Heavy machine gun from a rest: slow, round, even.
 mg(d,t,o){for(let i=0;i<5;i++){const tt=t+i*.088;round(d,tt,.8,.78);noise(d,tt,.07,{type:'bandpass',f:820,q:1,v:.42});tone(d,tt,.08,{f:128,f2:66,v:.42});noise(d,tt+.045,.012,{type:'bandpass',f:3300,q:3,v:.07})}},
 // A hoarse shout of several men and fuel catching at the muzzles.
 storm(d,t,o){const h=drive(3.4);h.connect(d);for(let i=0;i<3;i++){const tt=t+i*.035,f=[172,205,148][i]*rnd(.96,1.05),s=node('createOscillator');s.type='sawtooth';s.frequency.setValueAtTime(f*.86,tt);s.frequency.linearRampToValueAtTime(f*1.22,tt+.10);s.frequency.exponentialRampToValueAtTime(f*.72,tt+.46);
   for(const [fq,q,v]of [[720,7,.34],[1180,8,.24],[2500,7,.10]]){const b=node('createBiquadFilter'),g=node('createGain');b.type='bandpass';b.frequency.setValueAtTime(fq,tt);b.frequency.linearRampToValueAtTime(fq*.86,tt+.42);b.Q.value=q;g.gain.setValueAtTime(.0001,tt);g.gain.linearRampToValueAtTime(v,tt+.045);g.gain.setValueAtTime(v,tt+.2);g.gain.exponentialRampToValueAtTime(.0001,tt+.47);s.connect(b);b.connect(g);g.connect(h)}s.start(tt);s.stop(tt+.5)}
  noise(d,t+.12,.7,{type:'bandpass',f:900,f2:3200,q:.8,v:.24,attack:.1});for(let i=0;i<5;i++)noise(d,t+.2+i*.08+rnd(0,.05),.02,{type:'bandpass',f:rnd(2200,3800),q:2,v:.16})},
 // Short angry bursts with burning rounds: the crack first, the hiss after it.
 flare(d,t){const h=legionDrive(d,5);for(let i=0;i<4;i++){const tt=t+i*.05;round(d,tt,1.18,.6);noise(h,tt,.03,{type:'bandpass',f:2400,q:1.3,v:.44})}noise(d,t+.1,.32,{type:'bandpass',f:4200,f2:2400,q:1.2,v:.13,attack:.03});},
 grenade(d,t){noise(d,t,.014,{type:'bandpass',f:3600,q:3,v:.4});tone(d,t+.02,.05,{f:2900,v:.06});noise(d,t+.1,.34,{type:'bandpass',f:640,f2:1500,q:1.6,v:.2,attack:.1})},
 // Breath held: three small clicks of the sight and a thin tone that settles.
 lockin(d,t){for(let i=0;i<3;i++)noise(d,t+i*.13,.008,{type:'bandpass',f:3900+i*400,q:4,v:.34});tone(d,t+.1,.75,{f:520,f2:1040,v:.035,attack:.2})},
 locked(d,t){tone(d,t,.05,{f:1568,v:.1});tone(d,t+.085,.11,{f:2093,v:.1});noise(d,t+.085,.006,{type:'bandpass',f:5200,q:3,v:.14})},
 // The aimed round: almost no charge, a whip crack that travels away.
 snipe(d,t){noise(d,t,.014,{type:'highpass',f:3400,v:.62});tone(d,t,.10,{f:2100,f2:330,v:.2});noise(d,t+.01,.09,{type:'bandpass',f:1500,q:1,v:.34});body(d,t,.14,120,58,.34);noise(d,t+.09,.7,{type:'bandpass',f:1250,f2:420,q:.9,v:.10,attack:.03});tone(d,t+.3,.06,{f:3100,f2:2500,v:.025})},
 marked(d,t){for(let i=0;i<3;i++)tone(d,t+i*.07,.035,{f:2637,v:.075})},
 beacon(d,t){noise(d,t,.05,{type:'lowpass',f:500,v:.4,buf:'brown'});tone(d,t+.05,.5,{f:96,f2:392,v:.10,attack:.1});tone(d,t+.55,.05,{f:1760,v:.06});tone(d,t+.67,.05,{f:1760,v:.05})},
 // The discharge and the engines dying under it.
 emp(d,t){tone(d,t,.75,{f:1500,f2:44,w:'sawtooth',v:.27});noise(d,t,.5,{type:'bandpass',f:2600,f2:420,q:2.4,v:.4});body(d,t,.75,60,23,1.2);for(let i=0;i<9;i++)noise(d,t+rnd(.05,1.1),.018,{type:'highpass',f:rnd(3000,5200),v:.24});const s=node('createOscillator'),g=node('createGain');s.type='triangle';s.frequency.setValueAtTime(430,t+.1);s.frequency.exponentialRampToValueAtTime(34,t+1.4);g.gain.setValueAtTime(.0001,t+.1);g.gain.linearRampToValueAtTime(.16,t+.16);g.gain.exponentialRampToValueAtTime(.0001,t+1.4);s.connect(g);g.connect(d);s.start(t+.1);s.stop(t+1.45)},
 smokescreen(d,t){body(d,t,.16,130,66,.5);noise(d,t,.05,{type:'bandpass',f:900,q:1,v:.5});noise(d,t+.06,1.5,{type:'bandpass',f:2100,f2:760,q:.6,v:.26,attack:.05})},
 // Rounds going into wet sand: a dull pat and a trickle.
 bags(d,t){for(let i=0;i<2;i++){const tt=t+i*rnd(.05,.08);noise(d,tt,.09,{type:'lowpass',f:760,f2:190,v:.95,buf:'brown',attack:.002});tone(d,tt,.06,{f:150,f2:84,v:.3})}grit(d,t+.06,.2,3,.12)},
 // Fuel in the air and the new fire catching.
 leap(d,t){noise(d,t,.3,{type:'bandpass',f:420,f2:1900,q:1.1,v:.42,attack:.07});noise(d,t+.24,.6,{type:'lowpass',f:900,f2:190,v:.85,buf:'brown',attack:.012});body(d,t+.24,.2,98,46,.6);for(let i=0;i<4;i++)noise(d,t+.3+rnd(0,.4),.02,{type:'bandpass',f:rnd(1800,3400),q:2,v:.16})},
 // The last seam is done: a hatch falls shut and two warm notes.
 whole(d,t){plate(d,t,.3,1.15,.5);tone(d,t+.1,.3,{f:440,v:.09,w:'triangle',attack:.01});tone(d,t+.21,.5,{f:659,v:.085,w:'triangle',attack:.01})},
 cavein(d,t){noise(d,t,1.1,{type:'lowpass',f:820,f2:120,v:.9,buf:'brown',attack:.06});for(let i=0;i<3;i++)noise(d,t+i*.13,.04,{type:'bandpass',f:rnd(480,760),q:5,v:.5});grit(d,t+.2,.9,8,.16);body(d,t+.05,.3,74,38,.45)},
 // Repair: warm, rising, with an arc spitting inside it.
 mendpulse(d,t){for(const [i,f]of [220,330,440,554].entries())tone(d,t+i*.05,.95-i*.08,{f,f2:f*1.015,v:.075,w:'triangle',attack:.09});body(d,t,.35,58,88,.5);for(let i=0;i<12;i++)noise(d,t+.1+rnd(0,.9),.02,{type:'highpass',f:rnd(3200,5200),v:.13})},
 weldstart(d,t){const b=node('createBiquadFilter');b.type='bandpass';b.frequency.value=1900;b.Q.value=.7;b.connect(d);tone(b,t,.95,{f:100,f2:97,w:'sawtooth',v:.42,attack:.02});for(let i=0;i<16;i++)noise(d,t+i*.058+rnd(0,.04),rnd(.012,.03),{type:'highpass',f:rnd(2600,5200),v:rnd(.10,.26)});noise(d,t,.02,{type:'bandpass',f:2400,q:1,v:.5})},
 point(d,t){noise(d,t,.5,{type:'highpass',f:2200,f2:900,v:.17,attack:.05});plate(d,t+.34,.5,.8,.8);body(d,t+.35,.3,64,36,.7);tone(d,t+.5,.8,{f:100,f2:102,w:'sawtooth',v:.04,attack:.2});L.ready(d,t+.9)},
 // The long gun: a crack like a split beam and a wire singing after it.
 lance(d,t){noise(d,t,.018,{type:'highpass',f:2800,v:.8});tone(d,t,.3,{f:2900,f2:170,v:.24});body(d,t,.8,58,23,1.3);noise(d,t+.02,.9,{type:'lowpass',f:760,f2:80,v:.7,buf:'brown'});tone(d,t+.06,1.1,{f:740,f2:705,v:.05});tone(d,t+.06,.9,{f:1112,f2:1050,v:.03})},
 // Burning fuel thrown from a tube.
 firelance(d,t){const h=legionDrive(d,3);noise(h,t,.7,{type:'bandpass',f:260,f2:1700,q:1.1,v:.5,attack:.03});noise(d,t,.9,{type:'lowpass',f:620,f2:130,v:.8,buf:'brown',attack:.05});body(d,t,.2,104,52,.6);for(let i=0;i<5;i++)noise(d,t+.15+rnd(0,.5),.025,{type:'bandpass',f:rnd(1700,3400),q:2,v:.18})},
 arc(d,t){tone(d,t,.16,{f:1320,f2:190,w:'sawtooth',v:.2});noise(d,t,.05,{type:'highpass',f:3600,v:.34});for(let i=0;i<3;i++)noise(d,t+.05+i*.04,.014,{type:'highpass',f:4300,v:.2});tone(d,t,.1,{f:92,f2:60,v:.3})}
};
// One recorded rifle round, lower for a heavy gun and higher for a fast one.
function round(d,t,rate,v){if(!samples.rifle)return;const s=node('createBufferSource'),g=node('createGain');s.buffer=samples.rifle;s.playbackRate.value=rate*rnd(.985,1.015);g.gain.value=v;s.connect(g);g.connect(d);s.start(t);s.stop(t+samples.rifle.duration/rate+.02)}
/* ---------- mix table: bus, priority (0 low … 3 must play), volume, min gap, max voices, length ---------- */
const MIX={
 shot:['small',0,.6,.03,6,.15],burst:['small',0,.45,.045,4,.25],tink:['small',0,.24,.15,1,.1],casualty:['small',0,.75,.1,2,.2],
 cannon:['main',1,.42,.05,4,.8],artillery:['main',1,.5,.1,3,1.4],rocket:['main',1,.7,.06,4,.6],plasma:['main',1,.42,.08,3,.4],
 metal:['main',1,.48,.045,4,.4],ricochet:['main',2,.42,.1,2,.5],small:['main',0,.38,.05,4,.7],explosion:['main',2,.55,.08,4,4.2],
 cookoff:['main',2,.55,.25,2,4.2],secondary:['main',2,.5,.12,3,1.1],collapse:['main',3,.5,.4,2,7.5],turretland:['main',1,.45,.2,2,.4],clash:['main',2,.62,.12,3,.7],ignite:['main',2,.6,.25,3,1.1],timber:['main',0,.36,.12,3,.3],
 step:['world',1,.36,.07,3,.6],brace:['main',2,.5,.2,2,1.2],charge:['main',1,.55,.2,2,.6],pulse:['main',2,.5,.15,2,1.2],
 launch:['world',1,.5,.12,2,.7],halt:['world',0,.45,.12,2,.4],rev:['world',1,.6,.1,2,.6],distant:['world',0,.18,2,1,1],
 select:['ui',3,.9,.05,1,.6],groupset:['ui',3,.9,.1,1,.3],order:['ui',3,.7,.05,1,.1],radio:['ui',3,.75,.12,2,.6],contact:['ui',3,.85,1,1,.6],allclear:['ui',3,.8,1,1,.6],stinger:['ui',3,.7,.8,1,1.1],
 ready:['ui',2,.85,.3,1,.3],deploy:['main',2,.5,.3,1,1.1],alert:['ui',3,.75,.6,1,.5],error:['ui',2,.55,.15,1,.2],victory:['ui',3,.65,1,1,1],lifter:['main',3,.62,2,2,4.6],horn:['ui',3,.85,1,1,.6],impact:['main',0,.38,.05,4,.7],volley:['main',2,.55,.6,1,3.2],intercept:['ui',3,.7,1,1,.7],
 dig:['main',2,.66,.2,3,1.3],mgset:['main',1,.6,.15,2,.5],bags:['main',1,.55,.11,3,.3],leap:['main',2,.55,.3,2,1],whole:['main',1,.5,.7,1,.8],mg:['small',1,.6,.05,4,.6],storm:['main',2,.55,.5,2,.9],flare:['small',0,.5,.045,4,.5],grenade:['main',0,.5,.12,2,.5],lockin:['main',1,.55,.25,2,.9],locked:['main',1,.5,.2,2,.3],snipe:['main',1,.5,.05,4,.9],marked:['main',1,.5,.3,1,.3],
 beacon:['main',1,.55,.3,2,.8],emp:['main',2,.55,.3,2,1.6],smokescreen:['main',1,.55,.2,2,1.7],cavein:['main',2,.5,.25,2,1.3],mendpulse:['main',2,.6,.4,2,1.2],weldstart:['main',1,.34,.45,2,1.1],point:['main',2,.55,.4,1,1.8],lance:['main',2,.5,.12,3,1.2],firelance:['main',1,.5,.07,3,1.1],arc:['small',1,.6,.05,3,.3]
};
const MAX_VOICES=30;
function play(type,opts={}){
 if(!enabled||!focused||paused||!ac||!L[type])return false;
 const [bus,basePriority,vol,gap,max,len]=MIX[type]||['main',1,.3,.05,3,.5],prio=Math.max(basePriority,opts.priority?2:0),now=ac.currentTime;
 live(now);if(!opts.force&&(now-(last[type]??-9)<gap||liveOf(type,now)>=max))return false;
 if(voices.length>=MAX_VOICES){const old=voices.find(v=>v.prio<prio);if(!old)return false;release(old);}
 if(voices.length>=MAX_VOICES*.75&&prio===0&&!opts.force)return false;
 const placeInfo=place(opts);if(placeInfo.gain<.03)return false;
 last[type]=now;let density=1;if(bus==='small'){recentSmall.push(now);while(recentSmall.length&&now-recentSmall[0]>.25)recentSmall.shift();density=1/Math.sqrt(1+recentSmall.length*.3);}
 const delay=clamp(Number(opts.delay)||0,0,2),record={type,prio,end:now+delay+len+.2,nodes:[]};capture=record;
 try{const v=voice(bus,opts,vol*clamp(opts.volume??1,0,2)*density);voices.push(record);const duration=recording(type,v.node,now+.005+delay,opts);if(duration)record.end=now+delay+duration+.2;else L[type](v.node,now+.005+delay,opts);
  if(WEIGHT[type]&&!opts.force)pressure(type,now+.005+delay,v.near,opts,clamp(opts.volume??1,0,1.5));
  if(!opts.force&&v.d<1.6){if(type==='collapse'||type==='cookoff'||type==='explosion'&&opts.size>1)duck(['small','world'],.45,.5);else if(['explosion','secondary','brace','pulse'].includes(type))duck(['small'],.3,.3);}
  if(!opts.force&&bus==='ui'&&['radio','contact','allclear','stinger','horn','intercept'].includes(type))duck(['small','main','world'],.32,.55);
 }catch{release(record);return false;}finally{capture=null;}
 return true;
}
/* ---------- engine, fire and ambience beds ---------- */
function buildEngines(){
 const mk=(scale)=>{const output=node('createGain'),g=node('createGain');output.gain.value=0;g.gain.value=1;g.connect(output);output.connect(B.world);return {g,output,synthetic:g,level:0,scale};};
 const loop=(buf,f,type,q,dest)=>{const s=node('createBufferSource');s.buffer=buf;s.loop=true;const fl=node('createBiquadFilter');fl.type=type;fl.frequency.value=f;fl.Q.value=q;s.connect(fl);fl.connect(dest);s.start(0,Math.random());return fl;};
 const osc=(f,w,dest,v=1)=>{const o=node('createOscillator');o.type=w;o.frequency.value=f;const g=node('createGain');g.gain.value=v;o.connect(g);g.connect(dest);o.start();return o;};
 const lfo=(rate,depth,param,w='sine')=>{const o=node('createOscillator');o.type=w;o.frequency.value=rate;const g=node('createGain');g.gain.value=depth;o.connect(g);g.connect(param);o.start();return o;};
 const harm=(src,dest,f,v)=>{const sh=drive(3),bp=node('createBiquadFilter');bp.type='bandpass';bp.frequency.value=f;bp.Q.value=.8;const g=node('createGain');g.gain.value=v;src.connect(sh);sh.connect(bp);bp.connect(g);g.connect(dest);};
 const inner=(dest,v)=>{const g=node('createGain');g.gain.value=v;g.connect(dest);return g;};
 engines={};
 // Heavy tracks (Dawn): detuned sub saws + harmonics, a diesel chug whose firing rate climbs with revs, clattering links.
 const heavy=mk(.21),hf=node('createBiquadFilter');hf.type='lowpass';hf.frequency.value=170;hf.connect(heavy.g);const h1=osc(41,'sawtooth',hf,.5),h2=osc(43.7,'sawtooth',hf,.45);harm(hf,heavy.g,190,.35);
 const chug=inner(heavy.g,.35);const chugLfo=lfo(22,.3,chug.gain,'square');loop(brownBuf,260,'lowpass',.7,chug);
 const clatter=inner(heavy.g,.22);const cl=lfo(8.5,.2,clatter.gain);loop(noiseBuf,340,'bandpass',1.2,clatter);
 heavy.osc=[h1,h2];heavy.base=[41,43.7];heavy.rates=[[cl,7,7],[chugLfo,18,16]];engines.heavy=heavy;
 // Light wheels: buzzy engine, gearbox whine and gravel hiss that grow with speed.
 const light=mk(.22),lf=node('createBiquadFilter');lf.type='lowpass';lf.frequency.value=560;lf.connect(light.g);const lo=osc(96,'sawtooth',lf,.35);lfo(5,4,lo.frequency);const wh=osc(720,'sine',light.g,.03);
 const gravel=inner(light.g,.05);loop(noiseBuf,2400,'bandpass',.7,gravel);light.osc=[lo,wh];light.base=[96,720];light.extra=gravel;engines.light=light;
 // Hover: clean coil tones, slow tremolo, an air rush that grows with speed.
 const hover=mk(.17),hg=inner(hover.g,.5);osc(212,'sine',hg,.4);const ho=osc(319,'sine',hg,.2);lfo(3.2,.22,hg.gain);const rush=inner(hover.g,.05);const rushF=loop(noiseBuf,900,'bandpass',1.4,rush);hover.osc=[ho];hover.base=[319];hover.extra=rush;hover.rushF=rushF;engines.hover=hover;
 // Rotor: chopped low noise with a turbine whine above it.
 const rotor=mk(.26),rg=inner(rotor.g,.4);loop(brownBuf,140,'bandpass',.8,rg);lfo(12.5,.38,rg.gain,'square');osc(1650,'sine',rotor.g,.012);engines.rotor=rotor;
 // Walker: hydraulic servo hum pulsing with the stride.
 const walker=mk(.3),wf=node('createBiquadFilter');wf.type='bandpass';wf.frequency.value=420;wf.Q.value=1.5;wf.connect(walker.g);const wo=osc(140,'sawtooth',wf,.4);lfo(1.6,60,wo.frequency);const wt=inner(walker.g,.5);loop(noiseBuf,2600,'bandpass',3,wt);lfo(1.6,.4,wt.gain);engines.walker=walker;
 // Legion armour: rougher two-stroke rasp, faster track rattle, driven harder.
 const legion=mk(.15),ld=drive(5),lgf=node('createBiquadFilter');lgf.type='lowpass';lgf.frequency.value=420;const lgIn=inner(legion.g,.8);ld.connect(lgf);lgf.connect(lgIn);const l1=osc(58,'sawtooth',ld,.35),l2=osc(87,'square',ld,.18);lfo(11,.2,lgIn.gain);const lr=inner(legion.g,.22);lfo(12.5,.2,lr.gain);loop(noiseBuf,520,'bandpass',1.4,lr);legion.osc=[l1,l2];legion.base=[58,87];engines.legion=legion;
 // Fire bed: burning wrecks crackle and roar, audible at a moderate distance.
 const fire=mk(.32);loop(crackleBuf,1800,'bandpass',.6,inner(fire.g,.7));const roar=inner(fire.g,.5);loop(brownBuf,320,'lowpass',.6,roar);lfo(.7,.18,roar.gain);engines.fire=fire;
 // The unseen front: a slow, uneven roll of guns beyond the horizon, heard once the camera leaves the fighting.
 const front=mk(.5),fg=inner(front.g,.55);loop(brownBuf,92,'lowpass',.9,fg);lfo(.23,.3,fg.gain);lfo(.61,.22,fg.gain);const thud=inner(front.g,.3);loop(brownBuf,58,'bandpass',1.6,thud);lfo(1.3,.28,thud.gain,'triangle');lfo(.37,.2,thud.gain);
 if(ac.createStereoPanner){const p=node('createStereoPanner');front.output.disconnect();front.output.connect(p);p.connect(ac&&B.ui?B.main:B.world);front.pan=p;}engines.front=front;
 // Ambience: low wind over the industrial front, slowly breathing.
 const amb=mk(.07),ag=inner(amb.g,.6);const af=loop(brownBuf,380,'bandpass',.5,ag);lfo(.11,120,af.frequency);lfo(.07,.3,ag.gain);engines.ambience=amb;
}
let lastDistant=0;
function setEngines(levels){
 if(!engines||!ac)return;const now=ac.currentTime;live(now);
 for(const key of Object.keys(engines)){const e=engines[key],target=enabled&&levels?clamp(levels[key]||0,0,1)*e.scale:0;e.output.gain.setTargetAtTime(target,now,target>e.level?.25:.45);e.level=target;}
 if(!levels||!enabled)return;
 const rh=clamp(levels.revHeavy||0,0,1),rl=clamp(levels.revLight||0,0,1),rv=clamp(levels.revHover||0,0,1);
 for(const key of ['heavy','legion'])if(engines[key].recorded)engines[key].recorded.playbackRate.setTargetAtTime((key==='heavy'?.86:1.08)+rh*.3,now,.35);
 engines.heavy.osc.forEach((o,i)=>o.frequency.setTargetAtTime(engines.heavy.base[i]*(1+rh*.38),now,.35));for(const [l,b,k] of engines.heavy.rates)l.frequency.setTargetAtTime(b+rh*k,now,.35);
 engines.light.osc.forEach((o,i)=>o.frequency.setTargetAtTime(engines.light.base[i]*(1+rl*.5),now,.2));engines.light.extra.gain.setTargetAtTime(.04+rl*.22,now,.2);
 engines.hover.osc.forEach((o,i)=>o.frequency.setTargetAtTime(engines.hover.base[i]*(1+rv*.25),now,.3));engines.hover.extra.gain.setTargetAtTime(.04+rv*.25,now,.3);engines.hover.rushF.frequency.setTargetAtTime(900+rv*900,now,.3);
 engines.front.pan?.pan.setTargetAtTime(clamp(levels.frontPan||0,-.85,.85),now,.5);
 // Somewhere out of sight the front is still working: a rare, distant clank.
 if(levels.ambience>0&&now-lastDistant>9&&Math.random()<.04){lastDistant=now;play('distant',{x:levels.distantX,y:levels.distantY});}
}

window.AshSound={attach,setSpace,setView,loadSamples,setSamples,setEnabled,setVolume,focus,pause,silence,destroy,setListener,play,setEngines,get stats(){return {voices:ac?live(ac.currentTime):0,nodes:nodes.size,loops:engines?Object.keys(engines).length:0,recordings:Object.keys(samples).length}},get ready(){return !!ac},get enabled(){return enabled},get activeVoices(){return ac?live(ac.currentTime):0},version:6};
})();

