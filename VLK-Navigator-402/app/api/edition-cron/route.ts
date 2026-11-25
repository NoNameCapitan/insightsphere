import { authorized, runMonitor } from '@/server/edition/monitor.mjs';
import { blobStore } from '@/server/edition/store.mjs';
import base from '@/server/edition/base.json';
export const runtime = 'nodejs';
export const maxDuration = 300;
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  if (!authorized(request.headers.get('authorization'), process.env.CRON_SECRET)) return new Response('Unauthorized', {status:401});
  try {return Response.json(await runMonitor(blobStore,base),{headers:{'Cache-Control':'no-store'}});}
  catch {return Response.json({error:'Перевірка не завершена'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
