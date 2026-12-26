// node tests/shot.mjs <page> <out.png> '<setup js>' [w h quality lang]
import { open, start } from './harness.mjs';
const [page,out,code='',w='1440',h='900',quality='high',lang='uk']=process.argv.slice(2);
const g=await open(page,{width:+w,height:+h,quality,lang});
await start(g,'newGame(true);state.paused=true');
await g.t("document.getElementById('briefing').hidden=true");
if(code)await g.t(code);
await g.page.waitForTimeout(900);
await g.page.screenshot({path:out});
if(g.errors.length)console.log('ERRORS',g.errors.slice(0,5));
await g.close();
