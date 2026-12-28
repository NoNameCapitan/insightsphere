
/* Local battle camera. It operates on the visible battlefield and never disables fog. */
window.BattleLens=({canvas,L,canOpen,move,zoom,resize,clear,follow,camera,simTime,picture=()=>canvas})=>{
 const el=(name,id,root,t='')=>{const b=document.createElement(name);b.id=id;b.textContent=t;root.append(b);return b};
 let on=false,rolling=false,anchor=null,tracing=false,origin=null;
 const keys=new Set(),hint=L('Камера бою','Battle camera','Камера боя');
 const toggle=el('button','lensButton',document.querySelector('.map-top-right'));
 toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg>';
 toggle.title=hint+'  ·  F2';toggle.setAttribute('aria-label',toggle.title);
 const bar=el('div','lensBar',document.body);bar.hidden=true;
 const tip=el('span','lensTip',bar,L('Тягніть мишею · Коліщатко змінює масштаб','Drag to pan · Scroll to zoom','Тяните мышью · Колесо меняет масштаб'));
 const btn=el('button','lensPlay',bar);
 const trail=el('button','lensTrack',bar,L('За загоном','Follow squad','За отрядом'));
 const save=el('button','lensSave',bar,L('Зберегти PNG','Save PNG','Сохранить PNG'));
 const exit=el('button','lensExit',bar,L('До бою','Exit camera','В бой')+'  Esc');
 function sync(){
  btn.textContent=rolling?'Ⅱ   '+L('Стоп-кадр','Freeze','Стоп-кадр'):'▶   0.25×';
  btn.title=L('Пробіл','Space','Пробел');trail.setAttribute('aria-pressed',String(tracing))
 }
 function enter(){
  if(on||!canOpen())return;
  clear();on=true;rolling=false;tracing=false;origin={...camera()};bar.hidden=false;
  document.body.classList.add('in-lens');resize();trail.disabled=!follow(false,0);sync();canvas.focus({preventScroll:true})
 }
 function close(){
  if(!on)return;
  anchor=null;keys.clear();on=rolling=tracing=false;bar.hidden=true;
  document.body.classList.remove('in-lens');Object.assign(camera(),origin);
  resize();clear();canvas.focus({preventScroll:true})
 }
 function track(){
  if(trail.disabled)return;tracing=!tracing;if(tracing)follow(true,1);sync()
 }
 function play(){rolling=!rolling;sync();canvas.focus({preventScroll:true})}
 function capture(){
  picture().toBlob(blob=>{
   if(!blob)return;
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);
   a.download='Scorchline-'+Math.floor(simTime()*1000)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)
  },'image/png')
 }
 toggle.onclick=enter;btn.onclick=play;exit.onclick=close;trail.onclick=track;save.onclick=capture;
 function pan(x,y){if(tracing){tracing=false;sync()}move(x,y)}
 for(const event of ['pointerdown','pointermove','pointerup','pointercancel','wheel','dblclick','contextmenu']){
  canvas.addEventListener(event,e=>{
   if(!on)return;
   e.preventDefault();e.stopImmediatePropagation();
   if(event==='wheel'){zoom(e.deltaY<0?1.1:1/1.1,e.clientX,e.clientY);return}
   if(event==='pointerdown'){anchor=e;canvas.setPointerCapture(e.pointerId)}
   if(event==='pointermove'&&anchor){pan(anchor.clientX-e.clientX,anchor.clientY-e.clientY);anchor=e}
   if(event==='pointerup'||event==='pointercancel')anchor=null
  },{capture:true,passive:false})
 }
 window.addEventListener('keydown',e=>{
  if(!on){if(e.key==='F2'&&!e.repeat&&canOpen()){e.preventDefault();enter()}return}
  e.stopImmediatePropagation();if(e.key==='Tab'||e.key==='Enter'&&e.target!==canvas||e.ctrlKey||e.metaKey)return;
  e.preventDefault();keys.add(e.key);if(e.repeat)return;
  if(e.key==='Escape'||e.key==='F2')close();else if(e.code==='Space')play();
  else if(e.code==='KeyC')track();else if(e.key==='+'||e.key==='=')zoom(1.1);else if(e.key==='-')zoom(1/1.1)
 },true);
 window.addEventListener('keyup',e=>keys.delete(e.key),true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close()},true);
 window.addEventListener('blur',()=>{keys.clear();anchor=null});
 function step(dt){
  if(!on)return;
  if(!canOpen()){close();return}
  const x=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),y=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
  if(x||y)pan(x*dt*620,y*dt*620);
  if(tracing&&!follow(true,1-Math.exp(-dt*8))){tracing=false;trail.disabled=true;sync()}
 }
 return {close,step,get savedView(){return on?origin:camera()},get active(){return on},get frozen(){return on&&!rolling},get rate(){return on?(rolling?.25:0):1}}
};

