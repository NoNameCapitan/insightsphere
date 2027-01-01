// Build the playable package: node tools/release.mjs  ->  dist/Scorchline-21.0-Play/{index.html,START.txt,SHA256.txt}
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { assemble } from './build.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'dist/Scorchline-21.0-Play');
const html = assemble();
if (/\{\{(file|data|score|radio|assetmap)/.test(html) || html.includes('window.__t=')) throw new Error('unresolved placeholder or test hook in the release');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), html);
writeFileSync(join(out, 'START.txt'), readFileSync(join(root, 'release/START.txt')));
writeFileSync(join(out, 'SHA256.txt'), createHash('sha256').update(html).digest('hex') + '  index.html\n');
console.log(out, (html.length / 1048576).toFixed(1) + ' MB');
