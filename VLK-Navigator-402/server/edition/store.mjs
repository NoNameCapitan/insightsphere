import {get,put,list,BlobPreconditionFailedError} from '@vercel/blob';
import {limitedText,MAX_CANDIDATE} from './monitor.mjs';
export const blobStore = {
  async read(path) {
    const result=await get(path,{access:'private',useCache:false,abortSignal:AbortSignal.timeout(15000)});
    if (!result) return null;
    if (result.statusCode!==200) throw new Error('Unexpected Blob response');
    const text=await limitedText(new Response(result.stream),MAX_CANDIDATE);
    return {value:JSON.parse(text),etag:result.blob.etag};
  },
  async write(path,value,etag) {
    const result=await put(path,JSON.stringify(value),{access:'private',addRandomSuffix:false,allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{}),contentType:'application/json',cacheControlMaxAge:60,abortSignal:AbortSignal.timeout(15000)});
    return result.etag;
  },
  async inventory(prefix) {
    const result=await list({prefix,limit:21,abortSignal:AbortSignal.timeout(15000)});
    return {count:result.blobs.length,bytes:result.blobs.reduce((sum,b)=>sum+b.size,0),more:result.hasMore};
  },
  conflict(error) { return error instanceof BlobPreconditionFailedError || error?.message?.includes('already exists'); }
};
