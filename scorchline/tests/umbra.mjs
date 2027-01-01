// Shadows, fog and the edge of the map: node tests/umbra.mjs <test page>
// The shortcuts that keep the frame cheap must not show: each is compared with the same picture drawn the long way.
import { open, start } from './harness.mjs';
const page = process.argv[2], only = process.argv[3];
const LIB = `window.K={shot(){draw();return ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data},
 // Share of pixels that differ by more than a hair, and the largest step between the two pictures.
 diff(a,b){let n=0,top=0;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d>top)top=d;if(d>6)n++}return {part:+(n/(a.length/4)).toFixed(5),top}},
 base(){const h=state.units.find(u=>u.team===0)||state.buildings[0];for(const [t,x,y]of [['power',-4,2],['barracks',3,-3],['factory',6,3]])addBuilding(t,0,Math.round(h.x+x),Math.round(h.y+y));state.explored.fill(1);state.visible.fill(1);FieldCache.veil();const c=iso(h.x,h.y);camera.x=c.x;camera.y=c.y;camera.zoom=.9}};`;
const game = (g, extra = '') => start(g, `newGame(true);state.paused=true;document.getElementById('briefing').hidden=true;${extra}`).then(() => g.t(LIB));
const small = { width: 900, height: 600 };
const wait = ms => new Promise(r => setTimeout(r, ms));
const cases = {
  // The second frame with a resting camera takes the shadows of standing things from the kept layer.
  async kept() {
    const g = await open(page, { ...small, quality: 'high' });
    try {
      await game(g); await g.t('K.base()'); await wait(700);
      const r = await g.t(`(()=>{K.shot();const real=Umbra.still;Umbra.still=(s,paint)=>paint();const long=K.shot(),casts=Umbra.count;Umbra.still=real;K.shot();const kept=K.shot();return {...K.diff(long,kept),casts,count:Umbra.count}})()`);
      const without = await g.t(`(()=>{const a=K.shot(),real=Umbra.still;Umbra.still=()=>{};const b=K.shot();Umbra.still=real;return K.diff(a,b)})()`);
      return { same: r.part < .002, counted: r.count === r.casts && r.casts > 20, seen: without.part > .01, clean: !g.errors.length };
    } finally { await g.close(); }
  },
  // A building that falls must not leave its shadow behind.
  async gone() {
    const g = await open(page, { ...small, quality: 'balanced' });
    try {
      await game(g); await g.t('K.base()'); await wait(700);
      await g.t(`K.shot();K.shot();state.buildings=state.buildings.filter(b=>b.type!=='factory');K.shot();0`); await wait(350);
      const r = await g.t(`(()=>{K.shot();const kept=K.shot(),real=Umbra.still;Umbra.still=(s,paint)=>paint();const long=K.shot();Umbra.still=real;return K.diff(long,kept)})()`);
      return { gone: r.part < .002, clean: !g.errors.length };
    } finally { await g.close(); }
  },
  // Fog is laid only where there is fog; the picture is the one of a whole sheet.
  async fog() {
    const g = await open(page, { ...small, quality: 'balanced' });
    try {
      await game(g); await wait(700);
      const look = `(()=>{K.shot();const part=K.shot(),real=CanvasRenderingContext2D.prototype.clip;let cut=0;CanvasRenderingContext2D.prototype.clip=function(...a){if(this===ctx&&K.in){cut++;return}return real.apply(this,a)};const sh=FieldCache.shroud;FieldCache.shroud=(...a)=>{K.in=true;try{sh(...a)}finally{K.in=false}};const whole=K.shot();FieldCache.shroud=sh;CanvasRenderingContext2D.prototype.clip=real;return {...K.diff(part,whole),cut}})()`;
      await g.t(`(()=>{const n=state.mapSize,c=iso(n/2,n/2);camera.x=c.x;camera.y=c.y;camera.zoom=.6;state.visible.fill(0);state.explored.fill(0);for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(Math.hypot(x-n/2,y-n/2)<19)state.visible[y*n+x]=state.explored[y*n+x]=1;FieldCache.veil()})()`); for (let i = 0; i < 14; i++) { await g.t('draw()'); await wait(120); } // the fog lifts softly
      const edge = await g.t(look);
      const open_ = await g.t(`(async()=>{state.visible.fill(1);state.explored.fill(1);FieldCache.veil();for(let i=0;i<8;i++){draw();await new Promise(r=>setTimeout(r,120))}let n=0;const real=ctx.drawImage,sh=FieldCache.shroud;FieldCache.shroud=(...a)=>{ctx.drawImage=function(...b){n++;return real.apply(this,b)};try{sh(...a)}finally{delete ctx.drawImage}};draw();FieldCache.shroud=sh;return n})()`);
      if (edge.top > 2 || edge.cut !== 1 || open_) console.log(edge, open_);
      return { same: edge.top <= 2, partial: edge.cut === 1, nothingInTheOpen: open_ === 0, clean: !g.errors.length };
    } finally { await g.close(); }
  },
  // Cliffs never rise over the far edges of the map, and they do not hold the loading up.
  async edge() {
    const g = await open(page, { ...small, quality: 'low' });
    try {
      await game(g);
      const r = await g.t(`(()=>{const o=Cliffs.paint;let over=0,inside=0,ms=0;Cliffs.paint=function(c,...a){const t=performance.now(),v=o.call(this,c,...a);c.getImageData(0,0,1,1);ms=performance.now()-t;
       for(let k=2;k<state.mapSize-3;k+=.5)for(const [x,y]of [[-.5,k],[k,-.5]])for(const d of [-40,-20,-8,-3,6]){const p=c.getImageData((x-y)*30+ORIGIN_X,(x+y)*15+ORIGIN_Y+d,1,1).data;if(d<0){if(p[3])over++}else if(p[3]===255)inside++}return v};renderTerrain();Cliffs.paint=o;return {over,inside,ms:Math.round(ms)}})()`);
      if (r.over || r.ms > 2500) console.log(r);
      return { cut: r.over === 0, ground: r.inside > 100, quick: r.ms < 2500, clean: !g.errors.length };
    } finally { await g.close(); }
  },
  // Every level has a ceiling: a thousand casters cost no more than the budget.
  async budget() {
    const out = {};
    for (const quality of ['high', 'balanced', 'low']) {
      const g = await open(page, { ...small, quality });
      try {
        await game(g);
        out[quality] = await g.t(`(()=>{let n=0;ctx.save();Umbra.begin(ctx,'${quality}');for(let i=0;i<1000;i++)Umbra.cast(0,0,()=>n++);const moving=n;Umbra.still('t',()=>{for(let i=0;i<1000;i++)Umbra.cast(0,0,()=>n++)});Umbra.flush();ctx.restore();return moving===${{ high: 260, balanced: 200, low: 110 }[quality]}&&n-moving===${{ high: 420, balanced: 300, low: 80 }[quality]}})()`) && !g.errors.length;
      } finally { await g.close(); }
    }
    return out;
  },
};
let bad = 0;
for (const [name, run] of Object.entries(cases)) {
  if (only && only !== name) continue;
  const r = await run(), ok = Object.values(r).every(Boolean); if (!ok) bad++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + ' ' + JSON.stringify(r));
}
console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
