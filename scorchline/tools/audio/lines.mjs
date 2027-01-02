// Collects every spoken line of the game in three languages: node tools/audio/lines.mjs <test page> <out.json>
import { open } from '../../tests/harness.mjs';
import { writeFileSync } from 'node:fs';
const [page, out] = process.argv.slice(2), all = {};
for (const lang of ['uk', 'en', 'ru']) {
  const g = await open(page, { lang });
  all[lang] = JSON.parse(await g.t(`(()=>{
   const out={},C=window.AshLocaleCatalogs[AshI18n.language],who=AshCampaign.characters,id=name=>who.find(p=>p.name===name)?.id;
   const add=(text,voice)=>{if(!text||/[{}]/.test(text))return;const t=Herald.spoken(text),n=/^([^\\s:.!?]{3,16}):\\s/.exec(text)?.[1];out[Herald.say(text)]={text:t,voice:n?(who.find(p=>p.name.includes(n))?.id||(/^(Myr|Мир)$/.test(n)?'mir':/^(Dispatch|Диспетчер)/.test(n)?'dispatch':'engineer')):voice}};
   Echo.lines.forEach(([k,t])=>add(t,who[k].id));
   for(const m of [...AshCampaign.missions,AshOperation])for(const r of m.radio||[])add(r.text,id(r.speaker)||'dispatch');
   for(const m of [...AshCampaign.missions,AshOperation])add(m.goal,'volkova');
   // Briefings come over the desk microphone of headquarters; the torn phrases of the enemy have one voice per army.
   for(const m of AshCampaign.missions)add(m.brief,'staff');
   for(const k in C){
    const ack=/^v22\\.ack\\.(\\w+)\\./.exec(k),foe=/^scorch\\.intercept\\.(\\w+)\\.(.+)$/.exec(k);
    if(ack)out[k]={text:C[k],voice:'crew-'+ack[1]};
    if(foe)out['foe.'+foe[1]+'.'+foe[2]]={text:/[«“](.+)[»”]/.exec(C[k])[1],voice:'foe-'+foe[1]}
   }
   for(const [,,w,,texts] of Object.values(Front.LINES))for(const t of texts)add(Echo.L(...t),['volkova','mir','orlov'][w]);
   for(const [w,t] of Incidents.LINES)add(Echo.L(...t),w);
   for(const [w,t] of [...Lesson.lines(),...Corridor.lines(),...Moments.lines()])add(t,w);
   for(const k in C)if(/^v19\\.crew\\./.test(k))add(C[k],'crew');
   for(const k in C)if(/^deep\\.story\\./.test(k)||/^prerelease\\.(beachhead|blackout|iron_line|zero_protocol)\\./.test(k)||/^vertical\\.(phase\\.[1-5]|extended\\.[5-7]|pursuit)$/.test(k))add(C[k],'volkova');
   for(const id of Object.keys(AshFrontier.events)){const r=AshFrontier.line(id);r&&add(r.text,who.find(p=>p.name===r.speaker)?.id||'dispatch')}
   watchStory.forEach(t=>add(t,'dispatch'));
   for(const k in Herald.LINES){const text=Herald.line(k);out[Herald.hq('dawn',k)]={text,voice:'hq'};out[Herald.hq('legion',k)]={text,voice:'hq-legion'}}
   return JSON.stringify(out)})()`));
  await g.close();
  const v = Object.values(all[lang]); console.log(lang, v.length, 'lines', v.reduce((a, l) => a + l.text.length, 0), 'characters');
}
writeFileSync(out, JSON.stringify(all, null, 1));
