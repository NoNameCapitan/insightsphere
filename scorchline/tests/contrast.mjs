// How well units stand out from what is around and in front of them.  GPU=1 node tests/contrast.mjs <page> [quality]
// One frozen moment of a smoky battle is measured with the outline pass off and on. The painted canvas, with and without units, gives their exact shape;
// the number is the colour step across that shape's border in the finished picture. `lost` is the share of the border with a step too small to see.
import { open, start } from './harness.mjs';
const [page, quality = 'high'] = process.argv.slice(2);
const g = await open(page, { quality, width: 1200, height: 760 });
await start(g, `newGame(true);state.paused=true`);
await g.t(`document.getElementById('briefing').hidden=true;Optics.force=true`);
for (let i = 0; i < 60 && !await g.t('draw(),Optics.active'); i++) await g.page.waitForTimeout(250);
if (!await g.t('Optics.active')) { console.log('FAIL the light stage did not start', await g.t('Optics.error')); process.exit(1); }
const out = await g.t(`(()=>{
 const cx=46,cy=34,mix=['tank','rifle','rocket','tank','mech','scout','artillery','rifle','hover','rocket'];
 for(let i=0;i<48;i++)for(const team of [0,1]){const p=nearestFree(cx-6+i%8*1.3,cy+(team?-3-Math.floor(i/8)*1.4:3+Math.floor(i/8)*1.4));if(p){const u=addUnit(mix[i%10],team,p.x,p.y);u.maxHp=u.hp=u.hp*3;u.order={kind:'attackmove',x:cx+(u.id%9-4),y:cy}}}
 state.explored.fill(1);state.nextWave=1e9;const p=iso(cx,cy);camera.x=p.x;camera.y=p.y-Ridge.height(cx,cy);
 const shot=()=>{draw();const c=Optics.snapshot(canvas,opticsView()),d=c.getContext('2d').getImageData(0,0,c.width,c.height);return d};
 const L=(d,i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2],res={};
 for(const [name,zoom] of [['near',1.2],['middle',.75],['far',.45]]){
  camera.zoom=zoom;
  state.paused=false;for(let i=0;i<34;i++){animationTime+=1/30;tick(1/30);frameDt=1/30;if(i>8)draw()}state.paused=true;frameDt=0;draw();
  const W=canvas.width,H=canvas.height,raw=()=>{draw();return ctx.getImageData(0,0,W,H).data},keep=state.units,p1=raw();state.units=[];const p0=raw();state.units=keep;
  const mask=new Uint8Array(W*H);for(let i=0;i<W*H;i++)mask[i]=Math.hypot(p1[i*4]-p0[i*4],p1[i*4+1]-p0[i*4+1],p1[i*4+2]-p0[i*4+2])>26?1:0;
  const border=[];for(let y=70;y<H-170;y++)for(let x=4;x<W-250;x++){const i=y*W+x;if(!mask[i]||!mask[i+1]&&!mask[i-1])continue;for(const o of [2,-2,2*W,-2*W])if(!mask[i+o]&&!mask[i+o*1.5]){border.push([i*4,(i+o)*4]);break}}
  const step=edge=>{Optics.edge=edge;const d=shot().data;let sum=0,lost=0;for(const [i,j]of border){const e=Math.hypot(d[i]-d[j],d[i+1]-d[j+1],d[i+2]-d[j+2]);sum+=e;if(e<14)lost++}return [+(sum/border.length).toFixed(1),+(lost/border.length).toFixed(3)]};
  const off=step(0),on=step(1);res[name]={contrast:[off[0],on[0]],lost:[off[1],on[1]],border:border.length};
 }
 return res})()`);
console.log(quality, JSON.stringify(out), g.errors.slice(0, 2));
await g.close();
