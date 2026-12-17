import {createFalClient} from "@fal-ai/client";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {z} from "zod";
import {mediaModels,type Capability,type MediaModel} from "@/lib/catalog/media";
import {isPaidGenerationDisabled,getDataDir} from "@/lib/security/env";
import {validateSafeReferenceUrl} from "@/lib/security/ssrf";
import {validateUploadedMedia} from "@/lib/security/upload-validation";

const prices=z.record(z.string(),z.number().positive().max(1000));
function config(){
  try{return prices.parse(JSON.parse(process.env.GOSTUDIO_MEDIA_ALLOWANCES_USD||"{}"));}
  catch{return {} as Record<string,number>;}
}
export function mediaClient(){
  const credentials=process.env.GOSTUDIO_MEDIA_KEY?.trim();
  if(!credentials||credentials===process.env.FAL_KEY?.trim())throw new Error("Media provider unavailable.");
  return createFalClient({credentials,retry:{maxRetries:0,baseDelay:500,maxDelay:2000}});
}
let cached:{until:number;ids:Set<string>}|undefined;
export async function capabilities():Promise<Capability[]>{
  const limits=config();
  let reason=isPaidGenerationDisabled()?"Paid generation disabled on this server.":
    !process.env.GOSTUDIO_MEDIA_KEY?.trim()?"Optional media provider is not configured. Company image mode is unchanged.":"";
  if(!reason&&process.env.GOSTUDIO_MEDIA_KEY?.trim()===process.env.FAL_KEY?.trim())reason="Configure a separate media key. Company credentials are reserved for image mode.";
  if(!reason && (!cached||cached.until<Date.now())){
    try{
      const url=new URL("https://api.fal.ai/v1/models");
      for(const m of mediaModels)url.searchParams.append("endpoint_id",m.id);
      const res=await fetch(url,{signal:AbortSignal.timeout(6000),redirect:"error",cache:"no-store"});
      if(!res.ok)throw new Error();
      const {models}=z.object({models:z.array(z.object({endpoint_id:z.string(),metadata:z.object({
        status:z.string().optional()
      }).nullish()}))}).parse(await res.json());
      cached={until:Date.now()+300000,ids:new Set(models.filter(m=>!m.metadata?.status||m.metadata.status==="active").map(m=>m.endpoint_id))};
    }catch{reason="Model discovery unavailable. Retry later.";}
  }
  return mediaModels.map(m=>({...m,estimate:limits[m.id]||0,reason:reason||(!limits[m.id]?
    "Endpoint needs an explicit allowance in the media configuration.":!cached?.ids.has(m.id)?"Unavailable in fal catalog.":"")}));
}
export function safeMediaUrl(raw:string){
  const check=validateSafeReferenceUrl(raw);
  if(!check.normalizedUrl||!check.valid)return false;
  const url=new URL(check.normalizedUrl);
  return !url.port && (url.hostname==="fal.media"||url.hostname.endsWith(".fal.media"));
}
export async function prepareSource(model:MediaModel,source:string){
  if(model.source==="none"){
    if(source)throw new Error("Unexpected attachment.");
    return;
  }
  if(safeMediaUrl(source)){
    const pathname=new URL(source).pathname;
    if(model.source==="video"?/\.(mp4|webm|mov)$/i.test(pathname):/\.(png|webp|jpe?g)$/i.test(pathname))return source;
  }
  if(!/^\/api\/uploads\/upl-[a-z0-9-]+\.[a-z0-9]+$/i.test(source))throw new Error("Use a local upload or a fal.media file with a matching extension.");
  const file=path.join(getDataDir(),"uploads",path.basename(source));
  const bytes=await readFile(file);
  const {mimeType}=JSON.parse(await readFile(file+".meta.json","utf8"));
  const check=validateUploadedMedia({fileName:file,mimeType,sizeBytes:bytes.length,bytes});
  if(!check.valid||check.kind!==model.source)throw new Error("Source type mismatch.");
  return new Blob([bytes],{type:mimeType});
}
export function mediaOutput(model:MediaModel,data:unknown){
  const result=z.record(z.string(),z.unknown()).parse(data)[model.output];
  const file=z.object({url:z.string().refine(safeMediaUrl),content_type:z.string().nullish(),
    width:z.number().optional(),height:z.number().optional()}).parse(Array.isArray(result)?result[0]:result);
  return {url:file.url,mimeType:file.content_type??undefined,width:file.width,height:file.height};
}
