import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {del} from '@vercel/blob';
import {blobStore as store} from '../server/edition/store.mjs';
const key='edition-v1/verification/'+randomUUID()+'.json';
try {
  const creates=await Promise.allSettled([store.write(key,{probe:1}),store.write(key,{probe:2})]);
  assert.equal(creates.filter(r=>r.status==='fulfilled').length,1);
  const old=await store.read(key);
  const updates=await Promise.allSettled([store.write(key,{probe:3},old.etag),store.write(key,{probe:4},old.etag)]);
  assert.equal(updates.filter(r=>r.status==='fulfilled').length,1);
  const rejected=updates.find(r=>r.status==='rejected');
  console.log("CAS rejection type:",rejected.reason.name,"message:",rejected.reason.message.replace(/https?:\/\/\S+/g,"[URL]"));
  assert.equal(store.conflict(rejected.reason),true);
  console.log('PASS: real Blob create-if-absent and ETag CAS; one winner each');
} finally {const current=await store.read(key);if(current)await del(key,{ifMatch:current.etag});}
