import { createHash, timingSafeEqual } from 'node:crypto';
import { createTwoFilesPatch } from 'diff';

export const sha = value => createHash('sha256').update(value).digest('hex');
export const PREFIX = 'edition-v1/';
export const CONTROL = PREFIX + 'control.json';
export const MAX_SOURCE = 4 * 1024 * 1024;
export const MAX_CANDIDATE = 20 * 1024 * 1024;
export const MAX_STORAGE = 200 * 1024 * 1024;
export const CARD = 'https://data.rada.gov.ua/laws/card/z1109-08.json';
export const TXT = 'https://data.rada.gov.ua/laws/show/z1109-08.txt';
const pinned = date => `https://data.rada.gov.ua/laws/show/z1109-08/ed${date.replaceAll('-', '')}.txt`;
export const scope = 'Картка та TXT; окремі DOCX-додатки, зокрема ТДВ, не перевірені. TXT не замінює таблиці.';
export function authorized(header, secret) {
  if (!secret || secret.length < 32 || typeof header !== 'string') return false;
  const expected = Buffer.from(`Bearer ${secret}`), actual = Buffer.from(header);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export function edition(value) {
  const s = String(value);
  if (!/^\d{8}$/.test(s)) throw new Error('Некоректна дата редакції');
  const iso = `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
  const d = new Date(iso + 'T00:00:00Z');
  if (!Number.isFinite(+d) || d.toISOString().slice(0,10) !== iso) throw new Error('Неможлива дата редакції');
  return iso;
}
export async function limitedText(response, max = MAX_SOURCE) {
  if (Number(response.headers.get('content-length')) > max) throw new Error('Перевищено межу розміру джерела');
  if (!response.body) throw new Error('Порожня відповідь');
  const reader = response.body.getReader(); const chunks = []; let size = 0;
  try {
    while (true) { const {done,value} = await reader.read(); if (done) break; size += value.byteLength;
      if (size > max) throw new Error('Перевищено межу розміру джерела'); chunks.push(value); }
  } finally { await reader.cancel(); }
  return Buffer.concat(chunks).toString('utf8');
}
export function radaClient(entries = {}, fetcher = fetch, pause = ms => new Promise(r => setTimeout(r, ms))) {
  let last = 0; const used = {};
  async function get(url, isJson = false) {
    let cached = entries[sha(url)];
    if (!cached || cached.url !== url || typeof cached.text !== 'string' || Buffer.byteLength(cached.text) > MAX_SOURCE || sha(cached.text) !== cached.hash) cached = undefined;
    async function request(conditional) {
      await pause(Math.max(0,6000-(Date.now()-last))); last = Date.now();
      return fetcher(url,{headers:{'User-Agent':'OpenData',Accept:isJson?'application/json':'text/plain',...(!isJson && conditional && cached?.modified?{'If-Modified-Since':cached.modified}:{})},redirect:'error',signal:AbortSignal.timeout(30000)});
    }
    let response = await request(!!cached);
    if (response.status === 304 && (!cached || isJson)) response = await request(false);
    if (response.status === 304 && cached && !isJson) {used[sha(url)] = cached; return cached.text;}
    if (!response.ok) throw new Error(`Rada HTTP ${response.status}`);
    const text = await limitedText(response, isJson ? 128*1024 : MAX_SOURCE);
    if (!text.trim() || /<(?:!doctype html|html)\b/i.test(text)) throw new Error('Джерело повернуло порожній текст або HTML');
    if (isJson) JSON.parse(text);
    used[sha(url)]={url,text,hash:sha(text),modified:isJson?null:response.headers.get('last-modified')};
    return text;
  }
  return {get,used};
}
export function verifyCandidate(candidate, id, baseHash) {
  if (!candidate?.manifest || sha(JSON.stringify(candidate.manifest)) !== id || candidate.manifest.baseHash !== baseHash) throw new Error('Пошкоджений кандидат або інша база');
  for (const name of ['card.json','source.txt','base.txt','diff.txt']) {
    if (typeof candidate.files?.[name] !== 'string' || sha(candidate.files[name]) !== candidate.manifest.files[name]) throw new Error('Пошкоджено файл кандидата');
  }
  return candidate;
}
export function publicState(state, base, now = Date.now()) {
  if (!state || state.baseHash !== base.hash) throw new Error('Немає стану для цієї бази');
  const stale = !state.checkedAt || now-Date.parse(state.checkedAt)>36*3600000;
  const interrupted = state.status === 'checking' && now-Date.parse(state.attemptedAt)>10*60000;
  return {status:interrupted?'error':state.status,checkedAt:state.checkedAt,attemptedAt:state.attemptedAt,latest:state.latest,review:null,base:{edition:base.edition,legalVerification:false},verifiedBase:null,stale,live:true,error:interrupted?'Перевірка не завершилася':state.error??null};
}
// Daily claim and final commit use the same ETag: duplicate and stale workers cannot publish.
// No approvals, rule writes, external URLs from requests, or patient data enter this module.
export async function runMonitor(store, base, {now = new Date(), fetcher = fetch, pause} = {}) {
  const old = await store.read(CONTROL);
  if (old && old.value.baseHash !== base.hash) throw new Error('Змінилася база: потрібне контрольоване перенесення стану');
  const day = now.toISOString().slice(0,10);
  if (old?.value.day >= day) return {skipped:true};
  const state = old?.value ?? {baseHash:base.hash,checkedAt:null,latest:null,error:null};
  const claimed = {...state,day,status:'checking',attemptedAt:now.toISOString(),error:null};
  let etag;
  try { etag = await store.write(CONTROL,claimed,old?.etag); }
  catch(error) { if (store.conflict(error)) return {skipped:true}; throw error; }
  let phase = 'cache';
  try {
    const cache = await store.read(PREFIX+'cache.json');
    const client = radaClient(cache?.value??{},fetcher,pause);
    phase = 'rada-card';
    const cardText=await client.get(CARD,true), card=JSON.parse(cardText), detected=edition(card.datred);
    phase = 'rada-txt';
    const current=await client.get(TXT), source=await client.get(pinned(detected));
    if (sha(current)!==sha(source)) throw new Error('Картка і TXT не узгоджені');
    phase = 'rada-base';
    const baseline=await client.get(pinned(base.edition));
    phase = 'diff';
    const diff=createTwoFilesPatch(`База ${base.edition}`,`Джерело ${detected}`,baseline.replaceAll('\r\n','\n'),source.replaceAll('\r\n','\n'),'', '', {timeout:5000});
    if (typeof diff !== 'string') throw new Error('Не вдалося створити diff у межах часу');
    const files={'card.json':cardText,'source.txt':source,'base.txt':baseline,'diff.txt':diff};
    const manifest={schema:1,diffNormalization:'CRLF to LF only; original TXT hashes preserved',edition:detected,future:detected>day,baseEdition:base.edition,baseHash:base.hash,scope,urls:{card:CARD,current:TXT,source:pinned(detected),base:pinned(base.edition)},files:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,sha(v)]))};
    const id=sha(JSON.stringify(manifest)), candidate={manifest,files}, path=PREFIX+`candidates/${id}.json`;
    const bytes=Buffer.byteLength(JSON.stringify(candidate));
    if (bytes>MAX_CANDIDATE) throw new Error('Кандидат перевищує 20 MiB');
    phase = 'candidate';
    const existing=await store.read(path);
    if (existing) verifyCandidate(existing.value,id,base.hash);
    else {
      const inventory=await store.inventory(PREFIX+'candidates/');
      if (inventory.more || inventory.count>=20 || inventory.bytes+bytes>MAX_STORAGE) throw new Error('Ліміт архіву: потрібне ручне збереження та обслуговування');
      await store.write(path,candidate);
      verifyCandidate((await store.read(path))?.value,id,base.hash);
    }
    phase = 'cache-write';
    await store.write(PREFIX+'cache.json',client.used,cache?.etag);
    const complete={...claimed,status:manifest.future?'future':'detected',checkedAt:now.toISOString(),latest:{id,edition:detected,baseHash:base.hash,future:manifest.future,diffUrl:`/api/edition-review/${id}`},error:null};
    phase = 'publish';
    await store.write(CONTROL,complete,etag);
    return {skipped:false,status:complete.status,id};
  } catch(error) {
    // Never include credentials, raw provider responses, or request headers in public status.
    await store.write(CONTROL,{...claimed,status:'error',failure:phase + ':' + (/^Rada HTTP \d{3}$/.test(error.message)?error.message: String(error.name??'Error').replace(/[^a-zA-Z]/g,'').slice(0,40)),error:'Перевірка джерела або збереження не вдалися. Попередній результат збережено.'},etag);
    throw error;
  }
}
