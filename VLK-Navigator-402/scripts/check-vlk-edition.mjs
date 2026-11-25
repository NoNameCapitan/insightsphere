import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { check, approve } from './edition/core.mjs';
const root = resolve(import.meta.dirname, '..');
const lock = resolve(root, '.edition-check-lock');
try { await mkdir(lock); } catch { throw new Error('Перевірка вже працює або лишився lock; перевірте процес перед видаленням .edition-check-lock'); }
try {
  if (process.argv[2] === 'approve') {
    await approve(root, ...process.argv.slice(3));
    console.log('Перегляд зафіксовано. Правила та юридичний статус бази не змінено.');
  } else {
    await mkdir(resolve(root,'monitor/candidates'),{recursive:true});
    const state = await check(root);
    console.log(JSON.stringify(state,null,2));
    if (!state.review || state.latest.future) process.exitCode = 2;
  }
} catch(error) { console.error(error.message); process.exitCode=1; }
finally { await rm(lock,{recursive:true}); }
