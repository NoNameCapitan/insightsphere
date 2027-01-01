/* SCORCHLINE / Roster. The units that belong to one army only, and the older machine each of them is kin to.
   A rule written for a class of units takes its newcomers from here, so no list forgets them. */
window.Roster=(()=>{
 'use strict';
 const KIN={warden:'rifle',torch:'rifle',marker:'rifle',bastion:'tank',sapphire:'harvester',cinder:'scout',squall:'artillery',longshot:'artillery',surge:'scout'};
 const ARMY={warden:'dawn',bastion:'dawn',sapphire:'dawn',torch:'legion',cinder:'legion',squall:'legion',marker:'spectre',longshot:'spectre',surge:'spectre'};
 // foot: infantry of its own; hulls: the two machines of its workshop.
 const LINE={dawn:{foot:'warden',hulls:['bastion','sapphire']},legion:{foot:'torch',hulls:['cinder','squall']},spectre:{foot:'marker',hulls:['longshot','surge']}};
 const of=type=>KIN[type]||type,army=type=>ARMY[type]||null,is=(u,type)=>of(u?.type)===type;
 const list=(types,...without)=>[...types,...Object.keys(KIN).filter(t=>types.includes(KIN[t])&&!types.includes(t)&&!without.includes(t))];
 const set=(types,...without)=>new Set(list(types,...without));
 // A table of values by type: a newcomer without a line of its own takes that of its kin.
 const table=(base,own={})=>{const out={...base};for(const t in KIN)if(base[KIN[t]]!==undefined)out[t]=base[KIN[t]];return Object.assign(out,own)};
 const mine=(type,side)=>!ARMY[type]||ARMY[type]===side;
 return Object.freeze({KIN,ARMY,LINE,of,is,army,list,set,table,mine,types:Object.keys(KIN)})
})();
