// The player's own settings in the real page: node tests/access.mjs <test page> [keys|layout]
// Keys, interface size, colours, flashes, one-channel sound, the manual, and readable text on every screen.
import { open, start } from './harness.mjs';
const page = process.argv[2], KEY = 'scorchline-access-v1';
let bad = 0;
const say = (ok, name, note = '') => { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', name, note); };
const battle = async (g, task = 'AshCampaign.unlocked=()=>true;startMission(4)') => {
  g.page.setDefaultTimeout(9000); g.page.setDefaultNavigationTimeout(60000);
  await start(g, task);
  for (let i = 0; i < 25 && await g.t('!!Stage.active'); i++) { await g.page.keyboard.press('Escape'); await g.page.waitForTimeout(120); }
  await g.t("$('pauseModal').hidden=true;state.paused=false;selectArmy();updateUI(true)");
};

async function keys() {
  const g = await open(page, { width: 1440, height: 900, lang: 'en' }); await battle(g);
  const press = async k => { await g.t('cancelModes()'); await g.page.locator('#world').focus(); await g.page.keyboard.press(k); return g.t('attackMode?"attack":mobileMode||""'); };
  say(await press('a') === 'attack' && await press('m') === 'move', 'default keys work');
  await g.t('pause()'); await g.page.click('#pauseTab-controls');
  const rebind = async (a, k) => { await g.page.click(`#pausePane-controls [data-bind="${a}"]`); await g.page.keyboard.press(k); };
  await rebind('a', 'u'); await rebind('p', 'o');
  say(await g.t('state.paused') && !await g.t("$('pauseModal').hidden"), 'a key pressed for a new binding does nothing else');
  await g.t('pause()');
  say(await press('u') === 'attack' && await press('a') === '', 'attack move goes to U, A is free');
  say(await g.t("$('orderAttack').querySelector('kbd').textContent") === 'U' && /· U$/.test(await g.t("$('orderAttack').title")), 'button and hint show the new key');
  await press('o'); say(await g.t('state.paused'), 'pause moved to O'); await press('o'); say(!await g.t('state.paused'), 'and ends with O');
  await g.t("Access.bind('m','s')"); say(await press('s') === 'move' && await g.t("Access.label('s')") === 'M', 'a key in use changes places');
  await g.page.keyboard.press('Control+s'); say(/ok|save|збер|сохр/i.test(await g.t("$('eventLog').textContent")), 'Ctrl + S still saves');
  await g.t("selected=new Set(state.units.filter(u=>u.team===0&&U[u.type].damage).map(u=>u.id));Access.bind('z','i')");
  await g.page.keyboard.down('i'); const held = await g.t('waypointHeld'); await g.page.keyboard.up('i'); say(held && !await g.t('waypointHeld'), 'a held key works on its new place');
  await g.t('openHelp()'); say(await g.t("[...document.querySelectorAll('#manualKeys dt')].slice(0,2).map(e=>e.textContent).join()") === 'S,U', 'the manual lists the keys that work now'); await g.t('closeHelp()');
  await g.page.reload(); await g.page.waitForFunction(() => typeof window.__t === 'function'); await battle(g);
  const kept = await press('u'); say(kept === 'attack', 'keys survive a reload', kept === 'attack' ? '' : await g.t("localStorage.getItem('scorchline-access-v1')+' selected '+selected.size+' paused '+state.paused+' over '+state.over"));
  for (const [name, raw] of [['two actions on one key', { keys: { a: 'm' } }], ['wrong types', { size: '9', keys: [1], safe: 'yes' }], ['unknown names', { keys: { constructor: 'u', a: 'enter' } }], ['not an object', 7]]) {
    await g.page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, raw]); await g.page.reload(); await g.page.waitForFunction(() => typeof window.__t === 'function');
    say(await g.t("localStorage.getItem('scorchline-access-v1')") === JSON.stringify(raw) && await g.t("Access.label('a')==='A'&&Access.scale===1&&!Access.safe"), 'broken settings are ignored: ' + name);
  }
  say(!g.errors.length, 'no errors', g.errors.join().slice(0, 300)); await g.close();
}

// Every visible panel stays in the window, and texts are large enough and stand out from what is behind them.
const LAYOUT = `(()=>{const out=[],W=innerWidth,H=innerHeight;const root=['#helpModal','#pauseModal','#briefing'].map(q=>document.querySelector(q)).find(e=>!e.hidden&&e.checkVisibility())||document.querySelector('#app');
 for(const s of ['.topbar','.sidebar','.statusbar','#selectionPanel','#desktopOrders','#missionHud','.map-top-right','#homeButton','.production-section','.support-section','.modal','#sideView','#mainNav'])for(const e of root.querySelectorAll(s)){if(!e.checkVisibility()||!e.getClientRects().length)continue;const r=e.getBoundingClientRect();if(r.width<2)continue;if(r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1)out.push(s+' leaves the window '+[r.left,r.top,r.right,r.bottom].map(Math.round))}
 if(root.id==='app'){const a=document.querySelector('#selectionPanel').getBoundingClientRect(),b=document.querySelector('#desktopOrders').getBoundingClientRect();if(a.width&&b.width&&a.right>b.left+1&&a.bottom>b.top+1&&b.right>a.left)out.push('orders over the portrait');
 const o=document.querySelector('.sidebar').getBoundingClientRect();if(b.right>o.left+1&&o.width)out.push('orders under the sidebar')}
 for(const e of root.querySelectorAll('.command-buttons button,.classic-tabs button.active small,.pause-tabs button,.access-box label,.key-row span'))if(e.checkVisibility()&&e.scrollWidth>e.clientWidth+2&&e.clientWidth)out.push('cut text: '+e.textContent.trim());
 return JSON.stringify(out)})()`;
// Behind a text stands the middle tone of a gradient: a bright rim a few pixels wide does not count.
const TEXT = `(()=>{const lum=c=>{const f=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]},parse=s=>(s.match(/[\\d.]+/g)||[0,0,0,0]).map(Number),out=new Set();const root=['#helpModal','#pauseModal','#briefing'].map(q=>document.querySelector(q)).find(e=>!e.hidden&&e.checkVisibility())||document.querySelector('#app');
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const t=n.textContent.trim();if(t.length<2)continue;const e=n.parentElement;if(['SCRIPT','STYLE','OPTION'].includes(e.tagName)||!(getComputedStyle(e).display==='contents'?e.parentElement:e).checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
  const r=document.createRange();r.selectNodeContents(n);const q=r.getBoundingClientRect();if(q.width<2)continue;const box=(e.closest('button,.modal,#sideView,.sidebar,.topbar,.statusbar,.battlefield')||e);if(box.matches(':disabled')||e.closest(':disabled'))continue;
  const c=getComputedStyle(e),px=parseFloat(c.fontSize);if(px<10.4)out.add(px+' px: '+t.slice(0,30)+' ('+(e.closest('[id]')?.id||'')+')');
  let bg=null,o=1;for(let p=e;p;p=p.parentElement){const s=getComputedStyle(p),k=parse(s.backgroundColor);o*=+s.opacity;if(!bg&&(k[3]===undefined||k[3]>.75))bg=k;if(!bg&&s.backgroundImage!=='none'){const g=[...s.backgroundImage.matchAll(/rgba?\\([^)]+\\)/g)].map(m=>parse(m[0])).filter(v=>v[3]===undefined||v[3]>.75);if(g.length)bg=g.sort((x,y)=>lum(x)-lum(y))[g.length>>1]}}
  if(bg){const f=parse(c.color),a=(f[3]??1)*o,mix=f.slice(0,3).map((v,i)=>v*a+bg[i]*(1-a)),x=lum(mix),y=lum(bg),k=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);if(k<4.4)out.add('contrast '+k.toFixed(1)+': '+t.slice(0,30)+' ('+(e.closest('[id]')?.id||'')+')')}}
 return JSON.stringify([...out])})()`;
async function layout(width, height, lang, size) {
  const name = `${width}x${height} ${lang} ${size}%`, g = await open(page, { width, height, lang, storage: { [KEY]: JSON.stringify({ size }) } }), found = [];
  const look = async where => { await g.page.waitForTimeout(120); for (const x of JSON.parse(await g.t(LAYOUT))) found.push(where + ': ' + x); if (width > 900) for (const x of JSON.parse(await g.t(TEXT))) found.push(where + ': ' + x); };
  await g.page.click('#guideBtn'); await look('controls page');
  await battle(g); await g.t('for(let i=0;i<240;i++)tick(1/30);updateUI(true)'); await look('battle');
  // The map and the minimap answer where they are pressed, whatever the size of the panels.
  const spot = await g.t("(()=>{const r=canvas.getBoundingClientRect(),m=mini.getBoundingClientRect();return [r.left,r.top,m.left+m.width/2,m.top+m.height/2]})()");
  await g.page.mouse.move(spot[0] + 300, spot[1] + 260); const at = await g.t('[pointer.x,pointer.y]');
  if (Math.hypot(at[0] - 300, at[1] - 260) > 1.5) found.push('pointer on the map is off by ' + at);
  await g.page.mouse.click(spot[2], spot[3]); const c = await g.t('(()=>{const w=toWorld(view.w/2,view.h/2);return [w.x,w.y]})()');
  if (Math.hypot(c[0] - 64, c[1] - 64) > 5) found.push('minimap centre leads to ' + c.map(Math.round));
  await g.t('pause()'); for (const tab of ['sound', 'graphics', 'controls', 'radio', 'access']) { await g.page.click('#pauseTab-' + tab); await look('pause/' + tab); }
  if (!await g.t("$('pausePane-access').querySelector('select')?.checkVisibility()")) found.push('settings of comfort are not shown');
  await g.t('pause();openHelp()'); await look('manual');
  const scale = await g.t('Access.scale');
  say(!found.length && !g.errors.length, 'layout ' + name, 'scale ' + scale.toFixed(2) + [...new Set(found)].slice(0, 9).map(x => '\n       ' + x).join('') + g.errors.join().slice(0, 200)); await g.close();
}

async function colours() {
  const g = await open(page, { width: 1280, height: 800, storage: { [KEY]: JSON.stringify({ safe: true }) } }); await battle(g);
  const r = JSON.parse(await g.t(`(()=>{const M=[[[1,0,0],[0,1,0],[0,0,1]],[[.367322,.860646,-.227968],[.280085,.672501,.047413],[-.01182,.04294,.968881]],[[.152286,1.052583,-.204868],[.114503,.786281,.099216],[-.003882,-.048116,1.051998]]];
   const lin=h=>[1,3,5].map(i=>{const v=parseInt(h.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}),lab=l=>{const f=[[.4124,.3576,.1805,.9505],[.2126,.7152,.0722,1],[.0193,.1192,.9505,1.089]].map(m=>{const v=(m[0]*l[0]+m[1]*l[1]+m[2]*l[2])/m[3];return v>.008856?Math.cbrt(v):7.787*v+16/116});return [116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])]};
   const seen=(m,h)=>lab(m.map(q=>Math.min(1,Math.max(0,q[0]*lin(h)[0]+q[1]*lin(h)[1]+q[2]*lin(h)[2])))),far=k=>Math.min(...M.map(m=>{const a=seen(m,Access.tone(k,0)),b=seen(m,Access.tone(k,1));return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])}));
   const safe=['ring','bar','mini','node'].map(far);Access.change({safe:false});const plain=['ring','bar','mini','node'].map(far);Access.change({safe:true});return JSON.stringify({safe,plain})})()`));
  say(Math.min(...r.safe) > 60, 'friend and enemy stay apart in every kind of sight', 'smallest distance ' + Math.round(Math.min(...r.safe)) + ', usual colours ' + Math.round(Math.min(...r.plain)));
  const px = await g.t(`(()=>{const a=state.units.find(u=>u.team===0&&U[u.type].damage);for(let i=0;i<5;i++)addUnit('tank',1,a.x+3,a.y-2+i).stunned=99;updateVision();drawMinimap();draw();const near=(h,d)=>{let n=0;const q=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));for(let i=0;i<d.length;i+=4)if(Math.abs(d[i]-q[0])+Math.abs(d[i+1]-q[1])+Math.abs(d[i+2]-q[2])<70)n++;return n};const m=mc.getImageData(0,0,mini.width,mini.height).data;return [near('#8fd0ff',m),near('#ff9d2e',m)]})()`);
  say(px[0] > 3 && px[1] > 3, 'the minimap is drawn in the safe colours', px.join(' / ')); say(!g.errors.length, 'no errors', g.errors.join().slice(0, 200)); await g.close();
}

async function senses() {
  const g = await open(page, { width: 1000, height: 640 }); await battle(g);
  const flash = calm => g.t(`(()=>{Access.change({calm:${calm}});AshFeel.reset();AshFeel.flashScreen(.2,'255,255,255');const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');AshFeel.overlay(x,64,64);return Math.max(...x.getImageData(0,0,64,64).data)})()`);
  say(await flash(false) > 20 && await flash(true) === 0, 'softer flashes leave out the flash over the whole screen');
  // Left and right are rendered through the same last stage the game uses.
  const sides = await g.page.evaluate(async () => { const out = []; for (const mono of [false, true]) { window.__t(`Access.change({mono:${mono}})`); const ac = new OfflineAudioContext(2, 4410, 44100), o = ac.createOscillator(), p = ac.createStereoPanner(); p.pan.value = -1; o.connect(p); p.connect(window.__t('Access').speakers(ac)); o.start(); const b = await ac.startRendering(), top = i => Math.max(...b.getChannelData(i)); out.push([top(0), top(1)]) } return out; });
  say(sides[0][1] < .01 && sides[1][1] > .2 && Math.abs(sides[1][0] - sides[1][1]) < .01, 'mono puts the left side into both ears', sides.map(s => s.map(v => v.toFixed(2)).join('/')).join(' → '));
  await g.t('Access.change({mono:false})'); say(!g.errors.length, 'no errors', g.errors.join().slice(0, 200)); await g.close();
}
const SIZES = [[1920, 1080, 'ru', 100], [1920, 1080, 'uk', 150], [1366, 768, 'en', 150], [2560, 1440, 'uk', 130], [1280, 720, 'en', 100], [1024, 768, 'ru', 115]];
const part = process.argv[3]; // 'keys' or 'layout' runs one half
const jobs = [...(part === 'layout' ? [] : [keys, colours, senses]), ...(part === 'keys' ? [] : SIZES.map(s => () => layout(...s)))];
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await jobs.shift()().catch(e => say(false, 'stopped', String(e).slice(0, 400))); }));
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0); // browsers of a stopped part may still be open
