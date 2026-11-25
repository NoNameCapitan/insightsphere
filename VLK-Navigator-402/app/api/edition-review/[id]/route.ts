import { PREFIX, verifyCandidate } from '@/server/edition/monitor.mjs';
import { blobStore } from '@/server/edition/store.mjs';
import base from '@/server/edition/base.json';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(_request: Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if (!/^[a-f0-9]{64}$/.test(id)) return new Response('Not found',{status:404});
  try {
    const record=await blobStore.read(PREFIX+`candidates/${id}.json`);
    if (!record) return new Response('Not found',{status:404});
    const candidate=verifyCandidate(record.value,id,base.hash);
    return new Response(candidate.files['diff.txt'],{headers:{'Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=86400, s-maxage=86400'}});
  } catch {return new Response('Diff тимчасово недоступний',{status:503});}
}
