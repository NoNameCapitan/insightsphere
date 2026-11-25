import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, readdir, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
export const hash = value => createHash('sha256').update(value).digest('hex');
export const CARD = 'https://data.rada.gov.ua/laws/card/z1109-08.json';
export const TXT = 'https://data.rada.gov.ua/laws/show/z1109-08.txt';
export const pinned = date => `https://data.rada.gov.ua/laws/show/z1109-08/ed${date.replaceAll('-', '')}.txt`;
export const scope = 'Картка та TXT; окремі DOCX-додатки, зокрема ТДВ, не перевірені. TXT не замінює таблиці.';
export function edition(value) {
  const s = String(value);
  if (!/^\d{8}$/.test(s)) throw new Error('Некоректна дата редакції');
  const iso = `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
  const d = new Date(iso + 'T00:00:00Z');
  if (!Number.isFinite(+d) || d.toISOString().slice(0,10) !== iso) throw new Error('Неможлива дата редакції');
  return iso;
}
export async function json(path) { return JSON.parse(await readFile(path, 'utf8')); }
export async function save(path, value) {
  await mkdir(join(path, '..'), { recursive: true });
  await writeFile(path + '.tmp', JSON.stringify(value, null, 2) + '\n');
  await rename(path + '.tmp', path);
}
export async function corpus(root) {
  const entries = [];
  async function walk(dir) {
    for (const e of (await readdir(join(root, dir), { withFileTypes: true })).sort((a,b) => a.name.localeCompare(b.name,'en'))) {
      const path = `${dir}/${e.name}`;
      if (e.isDirectory()) await walk(path);
      else entries.push([path, hash(await readFile(join(root, path)))]);
    }
  }
  await walk('lib');
  return hash(JSON.stringify(entries));
}
export function client(cacheDir, fetcher = fetch, pause = ms => new Promise(r => setTimeout(r, ms))) {
  let last = 0;
  return async function get(url, isJson = false) {
    const key = join(cacheDir, hash(url) + '.json');
    let cached;
    try { cached = await json(key); } catch { /* Missing or corrupt cache: unconditional request. */ }
    if (!cached || cached.url !== url || typeof cached.text !== 'string' || hash(cached.text) !== cached.hash) cached = undefined;
    async function request(conditional) {
      await pause(Math.max(0, 6000 - (Date.now() - last)));
      last = Date.now();
      return fetcher(url, { headers: { 'User-Agent': 'OpenData', Accept: isJson ? 'application/json' : 'text/plain', ...(conditional && cached?.modified ? { 'If-Modified-Since': cached.modified } : {}) }, signal: AbortSignal.timeout(30000), redirect: 'error' });
    }
    let response = await request(!isJson && !!cached);
    if (response.status === 304 && !cached) response = await request(false);
    if (response.status === 304 && cached && !isJson) return cached.text;
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
    const text = await response.text();
    if (!text.trim() || /<(?:!doctype html|html)\b/i.test(text)) throw new Error('Джерело повернуло порожній текст або HTML');
    if (isJson) JSON.parse(text);
    await save(key, { url, text, hash: hash(text), modified: isJson ? null : response.headers.get('last-modified') });
    return text;
  };
}
export async function verifyCandidate(root, id, baseHash) {
  if (!/^[a-f0-9]{64}$/.test(id)) throw new Error('Некоректний хеш кандидата');
  const dir = join(root, 'monitor/candidates', id);
  const m = await json(join(dir, 'manifest.json'));
  if (hash(JSON.stringify(m)) !== id || m.baseHash !== baseHash || await corpus(root) !== baseHash) throw new Error('Кандидат або перевірювана база змінилися');
  for (const [name, sha] of Object.entries(m.files)) if (hash(await readFile(join(dir, name))) !== sha) throw new Error(`Пошкоджено ${name}`);
  return m;
}
export async function approve(root, id, baseHash, reviewer, note) {
  if (!reviewer?.trim() || !note?.trim()) throw new Error('Потрібні ім’я рецензента та опис перевірки');
  const manifest = await verifyCandidate(root, id, baseHash);
  const state = await json(join(root, 'monitor/state.json'));
  if (state.latest?.id !== id || state.status === 'error' || manifest.future) throw new Error('Схвалювати можна лише останній успішно отриманий немайбутній кандидат');
  const record = { candidateHash: id, baseHash, reviewer, note, reviewedAt: new Date().toISOString(), scope, legalVerification: false };
  // Review acknowledgement only. Never changes corpus, base edition, or legal verification.
  await mkdir(join(root, 'monitor/reviews'), { recursive: true });
  await writeFile(join(root, 'monitor/reviews', hash(JSON.stringify(record)) + '.json'), JSON.stringify(record,null,2), { flag:'wx' });
  state.review = record;
  await save(join(root, 'monitor/state.json'), state);
}
export async function check(root, get = client(join(root, '.edition-cache')), now = new Date()) {
  const path = join(root, 'monitor/state.json');
  const previous = await json(path); // Corrupt state must never silently reset the baseline.
  const attemptedAt = now.toISOString();
  try {
    const baseHash = await corpus(root);
    const cardText = await get(CARD, true);
    const card = JSON.parse(cardText);
    const detected = edition(card.datred);
    const future = detected > attemptedAt.slice(0,10);
    const text = await get(TXT);
    const exact = await get(pinned(detected));
    if (hash(text) !== hash(exact)) throw new Error('Картка, поточний TXT і пінована редакція не узгоджені; повторіть пізніше');
    const baseline = await get(pinned(previous.base.edition));
    const temporary = join(root, '.edition-cache/diff');
    await mkdir(temporary, {recursive:true});
    await writeFile(join(temporary,'base.txt'),baseline.replaceAll('\r\n','\n'));
    await writeFile(join(temporary,'source.txt'),exact.replaceAll('\r\n','\n'));
    const diff = spawnSync('diff', ['-u', '--label', `База ${previous.base.edition}`, '--label', `Джерело ${detected}`, join(temporary,'base.txt'),join(temporary,'source.txt')], {encoding:'utf8',maxBuffer:32*1024*1024});
    if (diff.error || ![0,1].includes(diff.status)) throw new Error('Не вдалося створити повний diff');
    const files = { 'card.json': cardText, 'source.txt': exact, 'base.txt': baseline, 'diff.txt': diff.stdout || 'TXT збігаються. Це не підтверджує DOCX-додатки або правила застосунку.\n' };
    const manifest = { schema:1, diffNormalization:'CRLF to LF only; original TXT hashes preserved', edition:detected, future, baseEdition:previous.base.edition, baseHash, scope, urls:{card:CARD,current:TXT,source:pinned(detected),base:pinned(previous.base.edition)}, files:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,hash(v)])) };
    const id = hash(JSON.stringify(manifest));
    const dir = join(root,'monitor/candidates',id);
    try {
      await mkdir(dir, {recursive:false});
      for (const [name, content] of Object.entries(files)) await writeFile(join(dir,name),content,{flag:'wx'});
      await writeFile(join(dir,'manifest.json'),JSON.stringify(manifest,null,2),{flag:'wx'});
    } catch (error) { if (error.code !== 'EEXIST') throw error; }
    await verifyCandidate(root,id,baseHash);
    const publicDir = join(root,'public/edition-review',id);
    await mkdir(publicDir,{recursive:true});
    await writeFile(join(publicDir,'diff.txt'),'\uFEFF' + files['diff.txt']);
    let review = null;
    if (previous.review?.candidateHash === id && previous.review?.baseHash === baseHash) {
      try {
        const stored = await json(join(root, 'monitor/reviews', hash(JSON.stringify(previous.review)) + '.json'));
        if (JSON.stringify(stored) === JSON.stringify(previous.review) && stored.legalVerification === false) review = stored;
      } catch { /* A missing or tampered approval record is not an approval. */ }
    }
    const next = { ...previous, status:future?'future':'detected', attemptedAt, checkedAt:attemptedAt, error:null, latest:{id,edition:detected,baseHash,future,diffUrl:`/edition-review/${id}/diff.txt`}, review };
    await save(path,next);
    return next;
  } catch(error) {
    await save(path,{...previous,status:'error',attemptedAt,error:[error.message, error.cause?.code].filter(Boolean).join(': '),review:null});
    throw error;
  }
}
