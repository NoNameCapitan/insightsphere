// The picture on the graphics card: node tests/optics.mjs <test page>
// Every detail level compiles and draws, nothing it does reaches the simulation, settings are kept, and the plain canvas
// takes over whenever the card is missing, lost, too slow or not wanted.
import { open, start } from './harness.mjs';
const page = process.argv[2], only = process.argv[3];
const SEED = `let z=77;Math.random=()=>{z=z+0x6D2B79F5|0;let t=Math.imul(z^z>>>15,1|z);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};`;
const ARMY = `const h=state.buildings.find(b=>b.team===0)||state.units.find(u=>u.team===0),k=['tank','rifle','artillery','rocket','scout','mech','hover','harvester'];for(let i=0;i<16;i++)for(const team of [0,1]){const p=nearestFree(h.x+6+i%4*1.3+team*7,h.y+3+(i>>2)*1.5);const u=addUnit(k[i%8],team,p.x,p.y);if(i%8<7)u.order={kind:'attackmove',x:h.x+12,y:h.y+5}}
 state.explored.fill(1);const c=iso(h.x+10,h.y+5);camera.x=c.x;camera.y=c.y;camera.zoom=1`;
const LIB = `window.K={roll(n,drawn=true){state.paused=false;for(let i=0;i<n;i++){tick(1/30);animationTime+=1/30;frameDt=1/30;if(drawn)draw()}state.paused=true},
 // Share of lit pixels and their spread, read back from the picture the player sees.
 look(){const s=Optics.snapshot(canvas,opticsView()),c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(s,0,0,64,64);const d=x.getImageData(0,0,64,64).data;let lit=0,sum=0,sq=0;for(let i=0;i<d.length;i+=4){const l=(d[i]+d[i+1]+d[i+2])/3;if(l>12)lit++;sum+=l;sq+=l*l}const m=sum/4096;return {lit:lit/4096,mean:m,dev:Math.sqrt(sq/4096-m*m)}},
 hash(){let h=7;const add=v=>{h=Math.imul(h^Math.round(v*1000),16777619)>>>0};for(const u of state.units){add(u.id);add(u.x);add(u.y);add(u.hp);add(u.angle)}for(const b of state.buildings)add(b.hp);add(state.time);return state.units.length+':'+h}};`;
const game = (g, extra = '') => start(g, `${extra}newGame(true);state.paused=true;document.getElementById('briefing').hidden=true;Optics.force=true`).then(() => g.t(LIB));
const small = { width: 720, height: 480 };
const cases = {
  async levels() {
    const out = {};
    for (const quality of ['high', 'balanced', 'low']) {
      const g = await open(page, { ...small, quality });
      try {
        await game(g);
        if (quality === 'low') await g.t('Optics.force=false');
        await g.t(`(()=>{${ARMY}})()`); await g.t('K.roll(12)');
        const r = await g.t(`({on:Optics.active,tier:Optics.tier,error:String(Optics.error||''),...K.look(),dots:Swarm.count})`);
        const want = { high: 3, balanced: 2 }[quality];
        out[quality] = !g.errors.length && !r.error && r.lit > .6 && r.dev > 12 && (want ? r.on && r.tier === want && r.dots > 20 : !r.on);
        if (!out[quality]) console.log(quality, r, g.errors.slice(0, 2));
      } finally { await g.close(); }
    }
    return out;
  },
  async theatres() { // every climate through the same shaders
    const g = await open(page, { ...small, quality: 'high' }), out = {};
    try {
      await game(g); await g.t(`(()=>{${ARMY}})()`);
      for (const air of ['foundry', 'badlands', 'floodplain', 'dust', 'ash', 'amber', 'rain', 'furnace']) {
        const r = await g.t(`(()=>{const v=opticsView();v.air='${air}';v.dt=5;for(let i=0;i<4;i++){frameDt=1/30;draw();Optics.snapshot(canvas,v)}return K.look()})()`);
        out[air] = r.mean > 22 && r.mean < 150 && r.dev > 10;
        if (!out[air]) console.log(air, r);
      }
      out.clean = !g.errors.length && !(await g.t('String(Optics.error||"")'));
    } finally { await g.close(); }
    return out;
  },
  async apart() { // the same battle with the stage on, off, and never drawn
    const runs = [];
    for (const [q, drawn] of [['high', true], ['low', true], ['high', false]]) {
      const g = await open(page, { ...small, quality: q });
      try {
        await game(g, SEED); if (q === 'low') await g.t('Optics.force=false');
        await g.t(`(()=>{${SEED}${ARMY}})()`); await g.t(`K.roll(100,${drawn})`); runs.push(await g.t('K.hash()'));
      } finally { await g.close(); }
    }
    if (new Set(runs).size > 1) console.log(runs);
    return { same: runs[0] === runs[1], undrawn: runs[0] === runs[2] };
  },
  async kept() { // player's settings after a restart
    const g = await open(page, { ...small, quality: 'balanced', lang: 'ru' }), out = {};
    try {
      await g.t(`(()=>{const set=(id,v,e)=>{const el=$(id);el.value=v;el.dispatchEvent(new Event(e,{bubbles:true}))};set('bloomLevel',40,'input');set('shaftLevel',150,'input');set('pictureContrast',-20,'input');set('lookSelect','film','change');set('graphicsQuality','low','change')})()`);
      await g.page.waitForTimeout(2500); // the browser writes storage to disk a moment later
      await g.page.reload(); await g.page.waitForFunction(() => typeof window.__t === 'function', null, { timeout: 60000 });
      const r = await g.t(`({b:$('bloomLevel').value,s:$('shaftLevel').value,c:$('pictureContrast').value,l:$('lookSelect').value,q:$('graphicsQuality').value,r:renderEngine.resolvedQuality,p:{...Optics.picture}})`);
      out.fields = r.b === '40' && r.s === '150' && r.c === '-20' && r.l === 'film'; out.applied = r.p.bloom === 40 && r.p.look === 'film'; out.quality = r.q === 'low' && r.r === 'low';
      await g.t(`$('pictureReset').click()`); out.reset = await g.t(`$('bloomLevel').value==='100'&&Optics.picture.look==='theatre'`);
      out.words = await g.t(`$('gpuState').textContent.length>10&&!/v18/.test($('pictureSettings').textContent)`);
      if (Object.values(out).includes(false)) console.log(r);
    } finally { await g.close(); }
    return out;
  },
  async lost() { // the browser takes the context away in the middle of a battle
    const g = await open(page, { ...small, quality: 'high' }), out = {};
    try {
      await game(g); await g.t(`(()=>{${ARMY}})()`); await g.t('K.roll(6)'); out.before = await g.t('Optics.active');
      await g.t(`Gpu.gl.getExtension('WEBGL_lose_context').loseContext()`); await g.page.waitForTimeout(400);
      await g.t('K.roll(6)'); const r = await g.t(`({on:Optics.active,...K.look(),shown:!canvas.hidden})`);
      out.plain = !r.on && r.lit > .6 && r.dev > 12; out.clean = !g.errors.filter(e => !/context/i.test(e)).length;
      if (!out.plain || !out.clean) console.log(r, g.errors.slice(0, 3));
    } finally { await g.close(); }
    return out;
  },
  async software() { // a machine without a real card is left on the plain canvas, and says so
    const g = await open(page, { ...small, quality: 'high' });
    try {
      await start(g, `newGame(true);state.paused=true;document.getElementById('briefing').hidden=true`); await g.t(LIB); await g.t('K.roll(5)');
      return { plain: !(await g.t('Optics.active')), told: await g.t(`Optics.state('high')`) === 'none', clean: !g.errors.length };
    } finally { await g.close(); }
  },
  async camera() { // F2 battle camera and its picture
    const g = await open(page, { ...small, quality: 'high' }), out = {};
    try {
      await game(g); await g.t(`(()=>{${ARMY}})()`); await g.t('K.roll(4)');
      out.open = await g.t(`(()=>{state.paused=false;Stage.skip?.();$('lensButton').click();const ok=document.body.classList.contains('in-lens');state.paused=true;return ok})()`);
      await g.t('frameDt=1/30;draw()');
      const r = await g.t(`new Promise(done=>{HTMLCanvasElement.prototype.toBlob=function(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.drawImage(this,0,0,64,64);const d=x.getImageData(0,0,64,64).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]>40)n++;done(n/4096)};$('lensSave').click()})`);
      out.photo = r > .6; out.clean = !g.errors.length; if (!out.photo) console.log(r);
    } finally { await g.close(); }
    return out;
  },
  async shapes() { // generated stones and crystals: same seed, same shape; filled; different from each other
    const g = await open(page, { ...small, quality: 'low' });
    try {
      return await g.t(`(()=>{const pic=f=>{const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d',{willReadFrequently:true});x.translate(80,110);f(x);const d=x.getImageData(0,0,160,160).data;let n=0,h=7;for(let i=0;i<d.length;i+=4){if(d[i+3]>40)n++;h=Math.imul(h^d[i]^d[i+1]<<8^d[i+3]<<16,16777619)>>>0}return {n,h}};
       const a=[.05,.3,.55,.8].map(k=>pic(c=>Geometry.rock(c,k,'dust'))),b=pic(c=>Geometry.rock(c,.05,'dust')),e=[.1,.5,.9].map(k=>pic(c=>Geometry.gem(c,k,1)));
       return {filled:a.concat(e).every(v=>v.n>60),varied:new Set(a.map(v=>v.h)).size>=3&&new Set(e.map(v=>v.h)).size>=2,same:a[0].h===b.h}})()`);
    } finally { await g.close(); }
  },
};
let bad = 0;
const list = Object.entries(cases).filter(([n]) => !only || n.includes(only));
await Promise.all([0, 1, 2].map(async k => {
  for (const [name, run] of list.filter((_, i) => i % 3 === k)) {
    let r; try { r = await run(); } catch (e) { r = { error: false }; console.log(name, String(e).slice(0, 400)); }
    const ok = Object.values(r).every(v => v === true); if (!ok) bad++;
    console.log((ok ? 'ok   ' : 'FAIL ') + name, JSON.stringify(r));
  }
}));
console.log(`${list.length - bad}/${list.length}`);
process.exit(bad ? 1 : 0);
