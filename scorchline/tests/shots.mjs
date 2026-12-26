// node tests/shots.mjs <page> <jobs.json>
// jobs: [{ "out": "a.png", "setup": "file.js", "before": "window.x=1", "after": "", "w":1440, "h":900, "quality":"high", "lang":"uk", "wait":900 }]
// Every job runs in its own browser, all at the same time.
import { readFileSync } from 'node:fs';
import { open, start } from './harness.mjs';
const [page, jobsFile] = process.argv.slice(2);
const jobs = JSON.parse(readFileSync(jobsFile, 'utf8'));
await Promise.all(jobs.map(async j => {
  const g = await open(page, { width: j.w || 1440, height: j.h || 900, quality: j.quality || 'high', lang: j.lang || 'uk' });
  try {
    await start(g, j.start || 'newGame(true);state.paused=true');
    await g.t("document.getElementById('briefing').hidden=true");
    if (j.before) await g.t(j.before);
    if (j.setup) await g.t(readFileSync(j.setup, 'utf8'));
    if (j.after) await g.t(j.after);
    await g.page.waitForTimeout(j.wait || 900);
    await g.page.screenshot({ path: j.out });
    console.log(j.out, g.errors.length ? 'ERRORS ' + JSON.stringify(g.errors.slice(0, 4)) : 'ok');
  } catch (e) { console.log(j.out, 'FAILED', String(e).slice(0, 400), g.errors.slice(0, 3)); }
  await g.close();
}));
