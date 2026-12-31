// node tests/monkey.mjs <page> [steps=250] [seeds=6] [first seed=1]
// A tester that presses everything: seeded keys, clicks, drags, wheel, buttons, menus, languages, quality levels and saves,
// in skirmishes and missions. After every step the game must hold a few promises; the first broken one is printed with the
// steps that led to it. The same seed repeats the same steps.
import { open, start } from './harness.mjs';
const [page, steps = 250, seeds = 6, first = 1] = process.argv.slice(2);
const KEYS = ['a', 'm', 'r', 'c', 'q', 'e', 'w', 's', 'g', 'd', 'j', 'x', 't', 'h', ' ', 'k', 'l', 'f', 'b', 'v', 'n', '+', '-', 'p', 'y', 'Escape', 'Escape', 'Escape', 'Tab', 'F1', '1', '2', '3',
  'Control+1', 'Control+2', 'Control+s', 'Alt+q', 'Alt+w', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// What must be true at any moment, whatever was pressed.
const CHECK = `(()=>{const bad=[],vis=id=>{const e=$(id);return !!e&&!e.hidden};
 if(!state)return '[]';
 for(const e of [...state.units,...state.buildings]){if(![e.x,e.y,e.hp,e.maxHp].every(Number.isFinite))bad.push('not a number in '+e.kind+' '+e.type);else if(e.x<-1||e.y<-1||e.x>N||e.y>N)bad.push('outside the map: '+e.type)}
 if(!Number.isFinite(state.credits)||state.credits<-.01)bad.push('credits '+state.credits);
 if(!Number.isFinite(camera.x+camera.y+camera.zoom))bad.push('camera is not a number');
 const ids=[...state.units,...state.buildings].map(e=>e.id);if(new Set(ids).size!==ids.length)bad.push('two objects share one id');
 const cover=['pauseModal','helpModal','briefing','resultModal','mapLoading'].some(vis)||!!document.querySelector('dialog[open]')||Stage.active||!!state.mission?.watch?.offer||lens.active;
 if(state.started&&!state.over&&state.paused&&!cover)bad.push('paused with nothing on the screen that says so');
 if(state.over&&!vis('resultModal')&&!vis('briefing')&&!document.querySelector('.victory-reveal'))bad.push('battle is over but no result is shown');
 const text=document.body.innerText;
 for(const w of ['undefined','NaN','[object','null'])if(text.includes(w))bad.push('visible text: ...'+text.slice(Math.max(0,text.indexOf(w)-40),text.indexOf(w)+30).replace(/\\s+/g,' '));
 const key=text.match(/\\b(?:game|html|polish|feel|campaign|spearhead|vertical|echo|v1\\d|v2\\d|air|frontier)\\.[a-z0-9]+(?:\\.[a-z]+)*\\b/);if(key&&!/index\\.html/.test(key[0]))bad.push('text key on the screen: '+key[0]);
 return JSON.stringify([...new Set(bad)])})()`;
let failed = 0;
async function run(seed) {
  const r = random(seed * 7919), pick = a => a[Math.floor(r() * a.length)], w = pick([1280, 1440, 1024, 1920]), h = pick([720, 900, 800]);
  const lang = pick(['uk', 'en', 'ru']), army = pick(['dawn', 'legion', 'spectre']), mission = seed % 2 ? null : Math.floor(r() * 17);
  const g = await open(page, { width: w, height: h, lang, quality: pick(['low', 'balanced']) }), log = [], name = `seed ${seed} ${w}x${h} ${lang} ${mission === null ? 'skirmish ' + army : 'mission ' + (mission + 1)}`;
  const fail = async (what) => { failed++; console.log('FAIL', name, 'step', log.length, '\n    ', what, '\n     steps:', log.slice(-12).join(' | ')); if (process.env.SHOT) await g.page.screenshot({ path: `${process.env.SHOT}-${seed}.png` }).catch(() => {}); };
  const seen = new Set(), counts = {};
  // The page itself is a local file and needs nothing else; a stray click on a link must not leave this machine.
  await g.page.context().route(/^https?:/, q => q.abort());
  g.page.on('dialog', d => d.dismiss().catch(() => {}));
  g.page.context().on('page', p => p !== g.page && p.close().catch(() => {}));
  try {
    if (mission === null) { await g.t(`chooseFaction('${army}')`); await start(g, 'newGame(true)'); } else await start(g, `AshCampaign.unlocked=()=>true;startMission(${mission})`);
    for (let n = 0; n < steps; n++) {
      const what = r(), x = Math.round(r() * w), y = Math.round(60 + r() * (h - 80));
      let note;
      if (what < .3) { const k = pick(KEYS); note = 'key ' + k; await g.page.keyboard.press(k); }
      else if (what < .42) { note = `click ${x},${y}`; await g.page.mouse.click(x, y, { button: r() < .5 ? 'right' : 'left', modifiers: [] }).catch(() => {}); }
      else if (what < .52) { const b = pick(['left', 'left', 'middle', 'right']); note = `drag ${b} ${x},${y}`; await g.page.mouse.move(x, y); await g.page.mouse.down({ button: b }); await g.page.mouse.move(Math.round(r() * w), Math.round(60 + r() * (h - 80)), { steps: 3 }); if (r() < .15) { await g.page.keyboard.press('Escape'); note += ' +Escape'; } await g.page.mouse.up({ button: b }); }
      else if (what < .56) { note = 'wheel'; await g.page.mouse.move(x, y); await g.page.mouse.wheel(0, r() < .5 ? 300 : -300); }
      else if (what < .8) {
        // Any button, tab, list or slider that can be reached right now. Leaving the page and paying are not the tester's business.
        note = await g.page.evaluate(q => {
          const all = [...document.querySelectorAll('button,select,input,summary,[role=button]')].filter(e => { if (e.disabled || e.closest('a[href^="http"]')) return false; const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) return false; const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, b.x + b.width / 2)), Math.min(innerHeight - 1, Math.max(0, b.y + b.height / 2))); return top && (e.contains(top) || top.contains(e)); });
          let e = all[Math.floor(q * all.length)]; if (!e) return 'no button';
          // Quitting the battle is one button among eighty; pressed at that rate it would leave no battle to test.
          if (e.id === 'restartButton' && q * 7919 % 1 > .15) e = document.getElementById('resumeButton');
          const id = '#' + (e.id || '') + '.' + String(e.className || '').split(' ')[0] + ' ' + (e.textContent || '').trim().slice(0, 24);
          if (e.tagName === 'SELECT') { e.selectedIndex = Math.floor(q * 7919 % 1 * e.options.length); e.dispatchEvent(new Event('change', { bubbles: true })); return 'choose ' + id + '=' + e.value; }
          if (e.type === 'range') { e.value = q * 7919 % 1 * 100; e.dispatchEvent(new Event('input', { bubbles: true })); return 'slide ' + id; }
          e.click(); return 'press ' + id;
        }, r());
      }
      else if (what < .97) { const s = 1 + Math.floor(r() * 9); note = `+${s}s`; if (await g.t('!!Stage.active')) await g.page.keyboard.press('Escape'); await g.t(`(()=>{if(state?.started&&!state.over&&!state.paused&&!Stage.active)for(let i=0;i<${s * 30}&&!state.over&&!state.paused;i++)tick(1/30)})()`); }
      else {
        note = 'save and load';
        const lost = await g.t(`(()=>{if(!state?.started||state.over||!$('briefing').hidden)return '';const shape=()=>state.units.length+'/'+state.buildings.length+'/'+Math.round(state.credits);const a=shape(),was=state.paused;if(!saveGame(true))return 'save refused';if(!loadGame())return 'own save refused';const b=shape();if(was)pause();return a===b?'':a+' became '+b})()`);
        if (lost) { await fail(lost); }
      }
      log.push(note); counts[note.split(' ')[0]] = (counts[note.split(' ')[0]] || 0) + 1;
      // A new language reloads the page: wait for it as for a loading map.
      await g.page.waitForFunction(() => { const l = document.getElementById('mapLoading'); return !!l && l.hidden && typeof window.__t === 'function' && window.__t('!!$(\'briefing\')'); }, null, { timeout: 60000 });
      // One frame, so that the interface shows the new state before it is judged.
      await g.page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
      for (const b of JSON.parse(await g.t(CHECK))) if (!seen.has(b)) { seen.add(b); await fail(b); }
      if (g.errors.length) { for (const e of new Set(g.errors.splice(0))) if (!seen.has(e)) { seen.add(e); await fail('script error: ' + e.slice(0, 600)); } }
      // Left in the menu or with a finished battle, the tester goes back to the front.
      if (await g.t(`!$('briefing').hidden||!state?.started||state.over`) && r() < .4) { log.push('new battle'); if (mission === null) await start(g, `$('resultModal').hidden=true;newGame(true)`); else await start(g, `$('resultModal').hidden=true;startMission(${mission})`); }
    }
    console.log(seen.size ? 'DONE' : 'PASS', name, JSON.stringify(counts), 'battle time', await g.t('Math.round(state.time)'));
  } catch (e) { await fail('stopped: ' + String(e).slice(0, 400)); }
  await g.close();
}
const queue = Array.from({ length: +seeds }, (_, i) => +first + i);
await Promise.all(Array.from({ length: +(process.env.JOBS || 3) }, async () => { while (queue.length) await run(queue.shift()); }));
console.log(failed ? `${failed} broken promises` : 'every promise held');
process.exitCode = failed ? 1 : 0;
