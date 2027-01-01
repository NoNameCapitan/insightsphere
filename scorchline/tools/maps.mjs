// Pictures of the three skirmish maps for the menu, taken from the real ground of the game: node tools/maps.mjs <test page>
// Run it again after a change in lands.js or ground.js; the test page comes from testBuild in tests/harness.mjs.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, start } from '../tests/harness.mjs';
const out = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'assets/maps'), page = process.argv[2], W = 720;
mkdirSync(out, { recursive: true });
await Promise.all(['foundry', 'badlands', 'floodplain'].map(async id => {
  const g = await open(page, { width: 1200, height: 760, quality: 'high' });
  await start(g, `$('theatreSelect').value='${id}';$('startStyle').value='fortified';newGame(true);state.paused=true`);
  await g.page.waitForTimeout(1500);
  const r = JSON.parse(await g.t(`(()=>{const c=document.createElement('canvas'),k=${W}/terrain.width,at=(a,b)=>{const p=iso(a,b);return [(p.x+ORIGIN_X)*k,(p.y+ORIGIN_Y)*k]};
    const e=[at(1,1),at(N-2,1),at(N-2,N-2),at(1,N-2)],top=Math.floor(e[0][1]),low=Math.ceil(e[2][1]);c.width=${W};c.height=low-top;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.translate(0,-top);
    x.beginPath();e.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.clip();x.filter='brightness(1.18) contrast(1.06)';x.drawImage(terrain,0,0,c.width,terrain.height*k);x.filter='none';
    const ore=state.crystals.filter(p=>state.resource[at2(p.x,p.y)]>0);x.fillStyle='#4be08a';for(const p of ore){const [a,b]=at(p.x,p.y);x.fillRect(a-1.5,b-1.5,3,3)}
    const pin=(p,r,fill)=>{x.beginPath();x.arc(...p,r,0,7);x.fillStyle=fill;x.fill();x.lineWidth=2;x.strokeStyle='#10140f';x.stroke()};
    for(const n of state.nodes)pin(at(n.x,n.y),6,'#6dd8df');for(const b of state.buildings)if(b.type==='hq')pin(at(b.x,b.y),10,b.team?'#ee6a4a':'#ffd25c');
    return JSON.stringify({url:c.toDataURL('image/webp',.8),w:c.width,h:c.height})})()`.replace(/at2\(/g, '((a,b)=>b*N+a)(')));
  const bytes = Buffer.from(r.url.split(',')[1], 'base64'); writeFileSync(join(out, id + '.webp'), bytes);
  console.log(id, r.w + 'x' + r.h, (bytes.length / 1024).toFixed(0) + ' KB'); await g.close();
}));
