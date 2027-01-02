// node tests/sound.mjs <page>
// Runs a real battle with sound on and measures what leaves the mixer: overall level, the share below 120 Hz and above 400 Hz
// (and, in thousandths, above 2.5 kHz),
// how both change with camera height, and that each player control really silences its layer.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
import { open } from './harness.mjs';
const file = process.argv[2];
const TAP = () => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...r) {
    if (to instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) {
      // Score and AshSound reach the speakers separately: one analyser hears both.
      const c = this.context; if (!c.__tap) { c.__tap = c.createAnalyser(); c.__tap.fftSize = 8192; c.__tap.smoothingTimeConstant = 0; window.__tap = c.__tap; }
      connect.call(this, c.__tap);
    }
    return connect.call(this, to, ...r);
  };
};
const FIGHT = `newGame(true);state.nextWave=1e9;state.classic=false;const C={x:46,y:30};
 state.tiles.fill(0);state.explored.fill(1);rebuildBlocked();
 const add=(t,team,x,y)=>{const p=nearestFree(x,y);if(p){const u=addUnit(t,team,p.x,p.y);u.maxHp=u.hp=60000;u.hold=true;u.range=Math.max(u.range,7);return u}};
 for(let i=0;i<8;i++){add(['tank','artillery','rocket','artillery','rifle','mech','tank','artillery'][i],0,C.x-4+i%4*1.4,C.y+3+Math.floor(i/4)*1.5);add(['tank','artillery','rocket','tank','rifle','mech','artillery','tank'][i],1,C.x-4+i%4*1.4,C.y-3-Math.floor(i/4)*1.5)}
 window.view_=(z,dx=0)=>{const p=iso(C.x+dx,C.y-dx);camera.x=p.x;camera.y=p.y-Ridge.height(C.x,C.y);camera.zoom=z};view_(1.7)`;
async function session(name, steps) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 900, height: 600 } })).newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(TAP);
  await page.addInitScript(() => { localStorage.setItem('ashfall-language-v1', 'uk'); localStorage.setItem('ashfall-graphics-v1', 'low'); });
  await page.goto(pathToFileURL(resolve(file)).href);
  await page.waitForFunction(() => typeof window.__t === 'function', null, { timeout: 60000 });
  const t = c => page.evaluate(x => window.__t(x), c);
  await page.mouse.click(5, 5);
  await t(`prepareMap(()=>{${FIGHT}})`);
  await page.waitForFunction(() => window.__t("$('mapLoading').hidden&&state.started"), null, { timeout: 60000 });
  await t(`if(!soundOn)toggleSound();$('briefing').hidden=true;state.paused=false`);
  const measure = ms => page.evaluate(async ms => {
    const a = window.__tap, wave = new Float32Array(a.fftSize), f = new Float32Array(a.frequencyBinCount), hz = a.context.sampleRate / a.fftSize;
    let sum = 0, n = 0, low = 0, all = 0, high = 0, top = 0, peak = 0; const end = performance.now() + ms;
    while (performance.now() < end) {
      a.getFloatTimeDomainData(wave); for (const v of wave) { sum += v * v; n++; peak = Math.max(peak, Math.abs(v)); }
      a.getFloatFrequencyData(f); f.forEach((d, i) => { const e = 10 ** (d / 10), q = i * hz; all += e; if (q < 120) low += e; if (q > 400) high += e; if (q > 2500) top += e; });
      await new Promise(r => setTimeout(r, 60));
    }
    return { state: a.context.state, rms: +Math.sqrt(sum / n).toFixed(4), peak: +peak.toFixed(2), low: +(low / all).toFixed(3), high: +(high / all).toFixed(3), top: +(1000 * top / all).toFixed(3) };
  }, ms);
  const out = {};
  for (const [label, code, wait = 2500, ms = 5000] of steps) { await t(code); await page.waitForTimeout(wait); out[label] = { ...await measure(ms), voices: await t('AshSound.stats.voices') }; }
  const stats = await t('JSON.stringify(window.Score?Score.stats:{})');
  await browser.close();
  return { name, out, stats: JSON.parse(stats), errors };
}
const set = (id, v) => `$('${id}').value=${v};$('${id}').dispatchEvent(new Event('input',{bubbles:true}));$('${id}').dispatchEvent(new Event('change',{bubbles:true}));`;
const mute = `if($('hqSpeech').checked)$('hqSpeech').click();if($('crewSpeech').checked)$('crewSpeech').click();Score.cut();`;
const [mix, music, controls, voice] = await Promise.all([
  session('battle, no music', [['near', mute + set('scoreVol', 0) + set('airVol', 0) + 'view_(1.7)', 4000], ['far', 'view_(.42)'], ['near 2', 'view_(1.7)'], ['far 2', 'view_(.42)'], ['away', 'view_(1.2,-22)']]),
  session('music only', [['near', mute + set('airVol', 0) + set('scoreVol', 80) + 'view_(1);state.units.length=0', 4000], ['close', 'view_(2)', 3500], ['far', 'view_(.4)', 5000], ['far, depth off', `$('soundDepth').click()`, 4000]]),
  session('controls', [['all on', set('scoreVol', 60) + set('airVol', 70)], ['guns only', set('scoreVol', 0) + set('airVol', 0), 4000], ['nothing left', `state.units.length=0;state.projectiles.length=0`, 7000, 2500], ['master zero', set('soundVolume', 0), 1500, 2000]]),
  session('voices', [['silence', mute + set('scoreVol', 0) + set('airVol', 0) + `state.units.length=0;state.projectiles.length=0;state.nextWave=1e9`, 9000, 1000], ['report', `$('hqSpeech').click();Herald.reset('dawn');Herald.report('tech')`, 500, 1000], ['switched off', mute + `Herald.report('hauler')`, 700, 1300]]),
]);
for (const r of [mix, music, controls, voice]) { console.log('\n' + r.name); for (const [k, v] of Object.entries(r.out)) console.log('  ' + k.padEnd(20), JSON.stringify(v)); console.log('  score', JSON.stringify(r.stats), r.errors.length ? 'ERRORS ' + r.errors.slice(0, 3) : 'no errors'); }
const pair = (k, a, b) => (mix.out[a][k] + mix.out[a + ' 2'][k]) / (mix.out[b][k] + mix.out[b + ' 2'][k]);
const checks = [
  ['close battle is louder than a far one', pair('rms', 'near', 'far') > 1.25],
  // Bass fades with height as well, so the share above 400 Hz says little; the band the camera filter cuts starts near 2 kHz.
  ['height removes the top end', pair('top', 'far', 'near') < .5],
  ['close battle carries low end', mix.out.near.low > .1],
  ['no clipping', mix.out.near.peak <= 1.0],
  ['music loses brightness with height', music.out.far.high < music.out['far, depth off'].high * .8],
  ['music sinks with height', music.out.far.rms < music.out.close.rms * .92],
  ['ambience and music at zero leave the guns', controls.out['guns only'].rms > .01],
  ['nothing else leaks', controls.out['nothing left'].rms < controls.out['guns only'].rms * .1],
  ['master zero is silent', controls.out['master zero'].rms < .0005],
  ['headquarters is heard', voice.out.report.rms > .01 && voice.out.silence.rms < .001],
  ['headquarters can be switched off', voice.out['switched off'].rms < .001],
  ['no page errors', !voice.errors.length && !mix.errors.length && !music.errors.length && !controls.errors.length],
];
// Every line of the lessons, the corridor and the situations has a voice in three languages.
for (const lang of ['uk', 'en', 'ru']) { const w = await open(file, { lang, quality: 'low', width: 500, height: 320 }); const mute = await w.t(`[...Lesson.lines(),...Corridor.lines(),...Moments.lines()].filter(([,t])=>!RadioBank['${lang}'][Herald.say(t)]).map(l=>l[1]).join(' | ')`); checks.push(['the new people are never mute, ' + lang + (mute ? ': ' + mute.slice(0, 200) : ''), !mute]); await w.close(); }
console.log(); for (const [n, ok] of checks) console.log(ok ? 'PASS' : 'FAIL', n);
