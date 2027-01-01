/* SCORCHLINE / Access. What a player can change about the interface itself: keys, size of the interface,
   colours of friend and enemy, flashes, one-channel sound. Kept in the browser, never in a save. */
window.Access=(()=>{
 'use strict';
 const L=(uk,en,ru)=>({uk,en,ru})[AshI18n.language],KEY='scorchline-access-v1',SIZES=[100,115,130,150];
 // The default key is the name of the action everywhere in the game.
 const ACTIONS=[
  ['m',L('Рух','Move','Движение')],['a',L('Атака в русі','Attack move','Атака в движении')],['s',L('Стоп','Stop','Стоп')],['g',L('Охорона','Guard','Охрана')],
  ['r',L('Патруль','Patrol','Патруль')],['x',L('Розосередити','Scatter','Рассредоточить')],['d',L('Розгорнути базу','Deploy base','Развернуть базу')],['j',L('Особлива дія машини','Vehicle\'s own action','Особое действие машины')],
  ['z',L('Маршрут (тримати)','Waypoints (hold)','Маршрут (держать)')],['f',L('Вся армія','Whole army','Вся армия')],['e',L('Бійці на екрані','Troops on screen','Бойцы на экране')],['q',L('Вільні бійці','Idle troops','Свободные бойцы')],
  ['w',L('Комбайни','Harvesters','Комбайны')],['t',L('Такі самі машини','Same type','Такие же машины')],['c',L('Камера до загону','Camera to squad','Камера к отряду')],['h',L('Камера до бази','Camera to base','Камера к базе')],
  [' ',L('Камера до події','Camera to event','Камера к событию')],['b',L('Споруди','Structures','Постройки')],['v',L('Техніка','Vehicles','Техника')],['n',L('Дослідження','Research','Исследования')],
  ['k',L('Ремонт','Repair','Ремонт')],['l',L('Продаж','Sell','Продажа')],['y',L('Темп бою','Game speed','Темп боя')],['p',L('Пауза','Pause','Пауза')]];
 const NAMES=new Set(ACTIONS.map(a=>a[0])),MARKS={Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:'\'',BracketLeft:'[',BracketRight:']',Backslash:'\\',Backquote:'`'};
 const allowed=k=>typeof k==='string'&&(/^[a-z ]$/.test(k)||Object.values(MARKS).includes(k));
 const fresh=()=>({size:100,safe:false,calm:false,mono:false,keys:{}});
 let own=fresh(),back=new Map(),scale=1;
 function read(){
  let raw=null;try{raw=JSON.parse(localStorage.getItem(KEY)||'null')}catch{}
  const o=fresh();if(!raw||typeof raw!=='object')return o;
  if(SIZES.includes(raw.size))o.size=raw.size;for(const k of ['safe','calm','mono'])o[k]=raw[k]===true;
  // Two actions on one key would make one of them unreachable: such a set is dropped whole.
  const keys={};for(const [k,v]of Object.entries(raw.keys&&typeof raw.keys==='object'?raw.keys:{}))if(NAMES.has(k)&&allowed(v)&&v!==k)keys[k]=v;
  if(new Set(ACTIONS.map(([k])=>keys[k]||k)).size===ACTIONS.length)o.keys=keys;
  return o;
 }
 function write(){try{localStorage.setItem(KEY,JSON.stringify(own))}catch{}}

 // ---- Keys -----------------------------------------------------------------
 const pressed=e=>/^Key[A-Z]$/.test(e.code||'')?e.code.slice(3).toLowerCase():e.code==='Space'?' ':MARKS[e.code]||'';
 const bound=k=>own.keys[k]||k;
 // The pressed key becomes the default key of its action; the old key of a moved action does nothing.
 function translate(e,k){const p=pressed(e);if(!p||e.key==='?')return k;return back.get(p)??(own.keys[p]?'':k)}
 const label=k=>{const b=bound(k);return b===' '?L('Пробіл','Space','Пробел'):b.toUpperCase()};
 function index(){back=new Map(Object.entries(own.keys).map(([k,v])=>[v,k]))}
 function bind(action,key){
  if(!NAMES.has(action)||!allowed(key))return false;const was=bound(action),other=ACTIONS.find(([k])=>k!==action&&bound(k)===key)?.[0];
  const put=(a,k)=>{if(a===k)delete own.keys[a];else own.keys[a]=k};put(action,key);if(other)put(other,was);
  index();write();labels();return true;
 }
 function labels(){for(const el of document.querySelectorAll('[data-key]'))el.textContent=label(el.dataset.key);AshI18n.keyTexts();window.dispatchEvent(new Event('scorchline-keys'))}

 // ---- Size -----------------------------------------------------------------
 // Panels are zoomed, the battlefield is not. The rules for small windows are moved by the same factor,
 // so a large interface in a big window is laid out like a normal one in a smaller window.
 const canZoom=!!window.CSS?.supports?.('zoom','1.3');let media=null;
 function rules(){
  if(media)return media;media=[];
  const walk=list=>{for(const r of list){if(r.media&&/\d(px)/.test(r.media.mediaText))media.push([r,r.media.mediaText]);if(r.cssRules)walk(r.cssRules)}};
  for(const sheet of document.styleSheets)try{walk(sheet.cssRules)}catch{}
  return media;
 }
 function fit(){
  const k=canZoom&&innerWidth>650?Math.max(1,Math.min(own.size/100,innerWidth/960,innerHeight/620)):1;
  if(Math.abs(k-scale)<.004)return false;scale=k;
  for(const [r,text]of rules())r.media.mediaText=k===1?text:text.replace(/([\d.]+)px/g,(m,n)=>+(n*k).toFixed(1)+'px');
  document.documentElement.style.setProperty('--ui',k.toFixed(3));return true;
 }

 // ---- Colours --------------------------------------------------------------
 // Blue against orange stays apart in every common form of colour blindness; the shapes differ as well.
 const PLAIN={ring:['#d8e9a7','#ee9771'],bar:['#c7dea1','#df896d'],low:['#d57556','#d57556'],mini:['#d3e6a7','#eb8a66'],node:['#6dd8df','#ed8363'],alarm:['#ff7440','#ff4a2a'],lesson:['#ffe08a','#ff9a62'],foothold:['#a9e07c','#ff7a55']};
 const SAFE={ring:['#8fd0ff','#ff9d2e'],bar:['#8fd0ff','#ff9d2e'],low:['#e9f6ff','#ff9d2e'],mini:['#8fd0ff','#ff9d2e'],node:['#8fd0ff','#ff9d2e'],alarm:['#fff06a','#ffffff'],lesson:['#ffffff','#ff9d2e'],foothold:['#8fd0ff','#ff9d2e']};
 const tone=(kind,team)=>(own.safe?SAFE:PLAIN)[kind][team===0?0:1];

 // ---- Sound ----------------------------------------------------------------
 const outs=new Set();
 function channel(n){n.channelCount=own.mono?1:2;n.channelCountMode='explicit';n.channelInterpretation='speakers'}
 // The last stage before the speakers. One channel carries everything that was on the left and on the right.
 function speakers(ac){const n=ac.createGain();channel(n);n.connect(ac.destination);outs.add(n);return n}

 // ---- Panels ---------------------------------------------------------------
 const make=(tag,cls,parent,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;parent?.append(e);return e};
 let listening=null,serial=0;
 function change(patch){
  Object.assign(own,patch);write();for(const n of outs)channel(n);document.documentElement.classList.toggle('safe-colours',own.safe);
  if(fit())window.dispatchEvent(new Event('resize'));for(const f of [...views])if(!f())views.delete(f);
 }
 const views=new Set();
 function comfort(parent){
  const box=make('div','access-box',parent),rows=make('div','audio-settings',box),id='accessSize'+(++serial);
  const cap=make('label','',rows,L('Розмір інтерфейсу','Interface size','Размер интерфейса'));cap.htmlFor=id;const size=make('select','',rows);size.id=id;
  for(const n of SIZES)size.add(new Option(n+'%',String(n)));size.disabled=!canZoom;size.addEventListener('change',()=>change({size:Number(size.value)}));
  const note=make('small','',rows);
  const ticks=[['safe',L('Кольори, безпечні для дальтоніків: свої сині, ворог помаранчевий','Colour-blind safe: friends blue, enemies orange','Цвета, безопасные для дальтоников: свои синие, враг оранжевый')],
   ['calm',L('Менше спалахів','Softer flashes','Меньше вспышек')],['mono',L('Моно: увесь звук в обох вухах','Mono: all sound in both ears','Моно: весь звук в обоих ушах')]].map(([k,text])=>{
   const l=make('label','field-guide-setting',box),i=make('input','',l);i.type='checkbox';i.dataset.access=k;make('span','',l,text);i.addEventListener('change',()=>change({[k]:i.checked}));return [k,i]});
  const sync=()=>{
   if(!box.isConnected)return false;size.value=String(own.size);for(const [k,i]of ticks)i.checked=own[k];
   note.textContent=!canZoom?L('Цей браузер не змінює розмір окремо: скористайтеся Ctrl і «+».','This browser cannot resize it separately: use Ctrl and “+”.','Этот браузер не меняет размер отдельно: используйте Ctrl и «+».')
    :own.size/100>scale+.01?L('Для цього вікна найбільший розмір: ','Largest size for this window: ','Для этого окна наибольший размер: ')+Math.round(scale*100)+'%':L('Поле бою не змінюється.','The battlefield stays as it is.','Поле боя не меняется.');
   return true};
  views.add(sync);sync();return box;
 }
 function stop(){if(listening){listening.classList.remove('listening');listening.textContent=label(listening.dataset.bind);listening=null}}
 function keyPanel(parent){
  const box=make('div','access-box',parent);make('p','access-note',box,L('Натисніть на дію, потім нову клавішу. Зайнята клавіша поміняється місцями. Esc скасовує.','Click an action, then press its new key. A key in use changes places. Esc cancels.','Нажмите на действие, затем новую клавишу. Занятая клавиша поменяется местами. Esc отменяет.'));
  const grid=make('div','key-grid',box);
  for(const [k,text]of ACTIONS){const row=make('div','key-row',grid);make('span','',row,text);const b=make('button','',row,label(k));b.type='button';b.dataset.bind=k;b.setAttribute('aria-label',text);
   b.addEventListener('click',()=>{const again=listening===b;stop();if(again)return;listening=b;b.classList.add('listening');b.textContent='…'})}
  const all=make('button','quiet-button key-reset',box,L('Повернути звичайні клавіші','Restore default keys','Вернуть обычные клавиши'));all.type='button';all.addEventListener('click',()=>{stop();own.keys={};index();write();labels()});
  const sync=()=>{if(!box.isConnected)return false;for(const b of box.querySelectorAll('[data-bind]'))if(b!==listening)b.textContent=label(b.dataset.bind);return true};
  views.add(sync);return box;
 }
 window.addEventListener('scorchline-keys',()=>{for(const f of [...views])if(!f())views.delete(f)});
 window.addEventListener('keydown',e=>{
  if(!listening)return;if(!listening.isConnected||!listening.getClientRects().length){listening=null;return}
  if(e.key==='Tab'){stop();return}e.preventDefault();e.stopImmediatePropagation();if(e.key==='Escape'){stop();return}
  const k=pressed(e);if(!allowed(k))return;const b=listening;listening=null;b.classList.remove('listening');bind(b.dataset.bind,k);
 },true);
 window.addEventListener('blur',stop);

 own=read();index();
 // The list of keys for the manual: always the keys that work now.
 const list=()=>ACTIONS.map(([k,text])=>[label(k),text]);
 function boot(){document.documentElement.classList.toggle('safe-colours',own.safe);fit();labels();window.addEventListener('resize',()=>{if(fit())for(const f of [...views])if(!f())views.delete(f)},true)}
 return {translate,label,bind,tone,speakers,comfort,keyPanel,list,boot,change,get safe(){return own.safe},get calm(){return own.calm},get mono(){return own.mono},get scale(){return scale}};
})();
