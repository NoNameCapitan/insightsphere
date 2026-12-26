// Assemble the single-file game.  node tools/build.mjs [output.html]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const text = p => readFileSync(join(root, p), 'utf8');
const b64 = p => readFileSync(join(root, p)).toString('base64');

const assetMap = () => 'window.__ashfrontAssetMap={' + JSON.parse(text('src/assets.json'))
  .map(a => `${JSON.stringify(a.path)}: "data:${a.mime};base64,${b64(a.path)}"`).join(', ') + '}';
const radio = () => 'window.RadioBank={' + Object.entries(JSON.parse(text('src/radio.json')))
  .map(([lang, keys]) => `"${lang}":{` + keys.map(k => `"${k}":"${b64(`assets/radio/${lang}/${k}.mp3`)}"`).join(',') + '}').join(',') + '};';
const score = n => 'window.ScoreTracks=[' + Array.from({ length: n }, (_, i) => `"${b64(`assets/soundscape/score-${i + 1}.mp3`)}"`).join(', ') + '];';

export function assemble() {
  // Function replacers only: sources contain `$&`-like sequences that string replacers would expand.
  const data = s => s.replace(/\{\{data:([^:}]+):([^}]+)\}\}/g, (_, mime, p) => `data:${mime};base64,${b64(p)}`);
  return data(text('src/shell.html')
    .replace(/\{\{file:([^}]+)\}\}/g, (_, p) => text('src/' + p)))
    .replace('{{assetmap}}', () => assetMap()).replace(/\{\{score:(\d+)\}\}/, (_, n) => score(+n)).replace('{{radio}}', () => radio());
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = resolve(process.argv[2] || join(root, 'dist/index.html')), html = assemble();
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, html);
  console.log(out, (html.length / 1048576).toFixed(1) + ' MB', createHash('sha256').update(html).digest('hex'));
}
