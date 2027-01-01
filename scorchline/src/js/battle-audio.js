
/* Command-facing adapter for the single 10.3-derived battlefield mixer. Lazy, remembered and focus aware. */
(()=>{'use strict';
const clamp01=x=>Math.max(0,Math.min(1,x));
function create(options={}){
 const sound=window.AshSound,Context=options.Context||window.AudioContext||window.webkitAudioContext;
 let context=null,enabled=false,volume=.45,focused=true,paused=false,levels=null;
 function unlock(){if(!Context)return false;try{if(!context){context=new Context();sound.attach(context);Score.attach(context);}sound.setVolume(volume);const resume=context.resume?.();resume?.catch?.(()=>{});return true;}catch{return false;}}
 function setEnabled(value){if(value&&!unlock())return false;enabled=!!value;sound.setEnabled(enabled);if(!enabled){Score.mute();cancelSpeech();}return true;}
 let crew=true,lastSpeech=-Infinity;
 const speech=options.speech||window.speechSynthesis,Utterance=options.Utterance||window.SpeechSynthesisUtterance;
 function cancelSpeech(){Score.cut();try{speech?.cancel?.();}catch{}}
 function setCrew(value){crew=!!value;if(!crew)cancelSpeech();}
 function speak(text,lang,cls,priority=false,key){
  if(!context||!crew||!enabled||!focused||paused||volume<=0 )return false;
  if(context.currentTime-lastSpeech<(priority?1.12:1.74))return false;
  if(key&&Score.play(key,lang,volume)){lastSpeech=context.currentTime;return true}
  if(!speech||!Utterance)return false;
  let voice;try{const voices=speech.getVoices().filter(v=>v.lang.toLowerCase().split('-')[0]===lang.split('-')[0]);voices.sort((a,b)=>Number(/natural|premium|enhanced/i.test(b.name||''))-Number(/natural|premium|enhanced/i.test(a.name||''))||Number(b.localService)-Number(a.localService));const role=['tank','scout','rifle','rocket','engineer','artillery','mech','hover','gunship','harvester','mcv'].indexOf(Roster.of(cls));voice=voices.length?voices[Math.max(0,role)%Math.min(voices.length,3)]:null;}catch{return false;}
  const now=context?.currentTime??0;if(!voice||now-lastSpeech<(priority?1.4:2.4))return false;if(speech.speaking||speech.pending){if(!priority)return false;cancelSpeech();}
  const tuning={tank:[.94,.88],artillery:[.90,.86],mech:[.88,.82],scout:[1.08,1.05],rifle:[1.02,1],rocket:[.98,.94],engineer:[1.01,1.02],harvester:[.94,.92],mcv:[.92,.9],gunship:[1.08,.98],hover:[1.03,.96]}[Roster.of(cls)]||[.98,.98];
  const line=new Utterance(text);line.voice=voice;line.lang=voice.lang;line.volume=volume;line.rate=tuning[0];line.pitch=tuning[1];
  try{speech.speak(line);Score.duck(Math.min(3,text.length*.076));lastSpeech=now;return true;}catch{return false;}
 }
 const tongue=()=>(window.AshI18n?.language||'en').split('-')[0];
 const has=key=>!!RadioBank[tongue()]?.[key];
 // Headquarters and scripted radio have their own channel: they never cut a crew off, the crew steps back instead.
 function herald(key,story){return context&&enabled&&focused&&!paused&&volume>0?Score.play(key,tongue(),volume,story?'story':'hq'):0}
 function setVolume(value){volume=Math.max(0,Math.min(1,Number(value)||0));sound.setVolume(volume);if(!volume){Score.mute();cancelSpeech();}}
 function focus(value){focused=!!value;sound.focus(focused);if(!focused){Score.mute();cancelSpeech();}}
 function cue(type,opts={}){if(!enabled||!focused||paused)return false;const aliases={rifle:'shot',armor:'metal',foot:'step',ack:'radio'},name=aliases[type]||type;const played=sound.play(name,{...opts,team:opts.army==='legion'?1:opts.army?0:opts.team,cls:opts.cls||(opts.heavy?'mech':undefined)});if(played)Score.accent(name);return played;}
 function scene(s={}){
  const previous=paused;paused=!!s.paused;
  if(paused&&!previous)cancelSpeech();
  if(focused!==(s.focused!==false))focus(s.focused!==false);
  if(previous!==paused)sound.pause(paused);
  const playing=enabled&&focused&&!paused;
  if(s.levels)levels=s.levels;
  Score.mix(playing&&(s.started||s.menu||s.over),volume,s);
  const on=playing&&s.started&&!s.menu&&!s.over;
  const air=Score.atmosphere,far=on?Score.distance:0,near=on?Score.closeness:0,push=1+.3*near;
  if(on){sound.setSpace(s.theatre,s.storm,air);sound.setView(far)}
  // Leaving the fight trades engines and steel for wind and a rumble over the horizon.
  sound.setEngines(on&&levels?{...levels,heavy:levels.heavy*push,legion:levels.legion*push,light:levels.light*push,ambience:levels.ambience*air*(.36+.74*far)*(1-.3*near),front:far*air*clamp01((s.shots||0)/3.8),frontPan:s.fightPan||0}:null)
 }
 function setListener(fn){sound.setListener(fn);}
 function reset(){Score.reset();cancelSpeech();lastSpeech=-Infinity;levels=null;sound.silence();}
 function destroy(){cancelSpeech();enabled=false;Score.destroy();sound.destroy();context?.close?.();context=null;}
 return {setCrew,speak,has,herald,cancelSpeech,unlock,setEnabled,setVolume,focus,cue,scene,setListener,reset,destroy,get enabled(){return enabled},get volume(){return volume},get stats(){return sound.stats}};
}
window.AshBattleAudio={create};
})();

