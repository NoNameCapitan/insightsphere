import { CONTROL, publicState } from '@/server/edition/monitor.mjs';
import { blobStore } from '@/server/edition/store.mjs';
import base from '@/server/edition/base.json';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    const record=await blobStore.read(CONTROL);
    return Response.json(publicState(record?.value,base),{headers:{'Cache-Control':'public, max-age=60, s-maxage=900'}});
  } catch {return Response.json({error:'Живий статус недоступний',live:false},{status:503,headers:{'Cache-Control':'public, max-age=60, s-maxage=60'}});}
}
