
window.Inspection=(()=>{
 const COMMON={tank:'029',scout:'032',mech:'050',artillery:'035',hover:'053',gunship:'056',harvester:'038',mcv:'062',rifle:'021',rocket:'023',engineer:'026'},factions=['dawn','legion','spectre'],T=AshI18n.t;
 // The three units that only this army has come first: they are what sets it apart.
 const own=a=>{const l=Roster.LINE[factions[a]];return [...l.hulls,l.foot]},foot=t=>AshInfantry.supports(t),lists=factions.map((f,a)=>[...own(a).filter(t=>!foot(t)),...Object.keys(COMMON).filter(t=>!foot(t)),...own(a).filter(foot),...Object.keys(COMMON).filter(foot)]),name=t=>COMMON[t]?T('game.'+COMMON[t]):T('v22.'+t);
 let ix=0,army=0,types=lists[0],angle=.48,last=0,drag=null,freeze=0;
 const el=document.createElement('div');el.className='inspection';document.querySelector('.briefing-art').append(el);
 el.innerHTML='<canvas width="660" height="350"></canvas><div class="inspect-select"><button>‹</button><b></b><button>›</button></div><div class="inspect-armies"></div>';
 const canvas=el.firstChild,g=canvas.getContext('2d'),panel=el.lastChild;
 function label(){el.querySelector('b').textContent=name(types[ix]);Array.from(panel.children).forEach((b,n)=>b.setAttribute('aria-pressed',army===n))}
 ;['game.088','feel.faction.legion','game.089'].forEach((key,n)=>{const b=document.createElement('button');b.textContent=T(key).replace(/^.*«(.*)».*$/,'$1');b.onclick=()=>{const t=types[ix];army=n;types=lists[n];ix=Math.max(0,types.indexOf(t));label()};panel.append(b)});
 el.querySelectorAll('.inspect-select button').forEach((b,i)=>{b.onclick=()=>{ix=(ix+types.length+(i?1:-1))%types.length;label()};b.ariaLabel=i?'›':'‹'});label();
 canvas.onpointerdown=e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(drag!=null){angle+=(e.clientX-drag)*.019;drag=e.clientX;freeze=performance.now()+2200}};canvas.onlostpointercapture=()=>drag=null;
 const calm=matchMedia('(prefers-reduced-motion: reduce)');
 function draw(now){
  if(!el.offsetWidth||now-last<33)return;let t=now*.001;if(drag==null&&now>freeze&&!calm.matches)angle+=Math.min(65,now-last)*.00029;last=now;
  g.setTransform(2,0,0,2,330,204);g.clearRect(-165,-102,330,175);
  const id=factions[army],team=+(army===1),type=types[ix],accent=['#f5c769','#ff684c','#4ae4d6'][army];
  g.save();g.scale(1,.42);const grad=g.createRadialGradient(0,0,10,0,0,135);grad.addColorStop(0,accent+'43');grad.addColorStop(1,accent+'00');g.fillStyle=grad;g.fillRect(-140,-140,280,280);
  for(let r of [86,113,123]){g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.lineWidth=r===123?7:1;g.setLineDash(r===123?[1.4,4.96]:[]);g.strokeStyle=accent+(r===86?'44':'a1');g.stroke()}g.restore();
  g.save();const man=foot(type);let k=man?3.15:({mech:1.8,harvester:2.11,mcv:1.94,gunship:2.21,scout:3.4,bastion:2.1,sapphire:2.3,cinder:2.8,squall:2.2,longshot:2.2,surge:2.5})[type]||2.54;g.translate(0,man?30:type==='mech'?26:0);g.scale(k,k); // Tall figures stand lower on the disc so that their heads stay in the frame.
  SpriteBank.need(AshModels.armyOf(team,id)+'-'+type,true);AshModels.detail=2*k;if(man)AshInfantry.draw(g,type,team,id,angle,0,0,null);else AshModels.draw(g,type,team,id,angle,t,angle+(calm.matches?0:Math.sin(t*.57)*.48),0,false);AshModels.detail=0;g.restore()
 }
 return {draw}
})();

