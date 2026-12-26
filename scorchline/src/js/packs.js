
/* API 1. Load trusted local modules after this script and before game.js. */
window.ScorchPacks=(()=>{
 'use strict';
 const packs=new Map(),styles=new Map(),channels=new Map(),failures=[];
 let locked=false;
 function style(id,p){
  if(!/^[a-z0-9_-]{1,48}$/.test(id)||!p||!['bullet','shell','rocket'].includes(p.shape))throw Error('Invalid flight style '+id);
  const limits={speed:[3,80],arc:[0,115],trail:[.01,.28],radius:[.1,2],time:[.04,.35],glow:[0,2]};
  for(const k of Object.keys(limits))if(!Number.isFinite(p[k])||p[k]<limits[k][0]||p[k]>limits[k][1])throw Error('Invalid '+id+' / '+k);
  return Object.freeze({...p})
 }
 function add(pack){
  if(locked||!pack||pack.api!==1||!Number.isSafeInteger(pack.revision)||pack.revision<1||!/^[a-z][a-z0-9_-]{1,39}$/.test(pack.id)||packs.has(pack.id))throw Error('Invalid or duplicate Scorchline pack');
  const pending=Object.entries(pack.flights||{}).map(([key,p])=>[key,style(key,p)]);
  const hooks=Object.entries(pack.on||{});
  if(hooks.some(([k,f])=>!['start','impact','loss','finish','restore','ground','supply','objective'].includes(k)||typeof f!=='function'))throw Error('Invalid hook');
  for(const [key,p] of pending)styles.set(key,p);
  for(const [k,f] of hooks){if(!channels.has(k))channels.set(k,[]);channels.get(k).push({id:pack.id,f})}
  packs.set(pack.id,pack.revision)
 }
 function emit(event,fields){
  const subscribers=channels.get(event);if(!subscribers)return;
  const info=Object.freeze({...fields});for(const sub of subscribers)if(!sub.disabled)try{sub.f(info)}catch(e){sub.disabled=true;failures.push(sub.id+'/'+event);console.warn('Scorchline',sub.id,event,e)}
 }
 const kit=(shape,speed,arc,trail,radius,time,glow)=>({shape,speed,arc,trail,radius,time,glow});
 add({id:'echoes',api:1,revision:2,flights:{
   rifle:kit('bullet',46,.9,.032,.25,.079,.23),scout:kit('bullet',41,1.6,.044,.34,.09,.36),
   tank:kit('bullet',20,3,.062,.82,.115,.92),turret:kit('bullet',21,3,.052,.67,.12,.68),
   gunship:kit('rocket',19,6,.063,.68,.118,.65),mech:kit('bullet',19,5,.07,.97,.115,1),
   rocket:kit('rocket',12,11,.086,.85,.135,.78),artillery:kit('shell',8,104,.058,1.3,.23,1.14)
 }});
 return Object.freeze({add,emit,lock(){locked=true},get(t){return styles.get(t)||styles.get('tank')},get versions(){return Object.fromEntries(packs)},get errors(){return failures.slice()}})
})();

