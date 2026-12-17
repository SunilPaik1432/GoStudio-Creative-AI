import {createHash} from "node:crypto";
import {z} from "zod";
import {requestSchema,mediaModels,mediaInput} from "@/lib/catalog/media";
import {capabilities,mediaClient,mediaOutput,prepareSource} from "@/lib/fal/media-service";
import {reserveGeneration} from "@/lib/fal/agent-service";
import { remainingUsd } from "@/lib/cost/limits";
import {readStudioDb,updateStudioDb} from "@/lib/storage/persistence";
import {getGlobalRateLimiter,SlidingWindowRateLimiter} from "@/lib/security/rate-limit";
import type {GenerationJob} from "@/lib/types/studio";

const limiter=new SlidingWindowRateLimiter(90,60000);
const submissions=getGlobalRateLimiter();
const fail=(error:string,status=400)=>Response.json({error},{status});
function log(job:GenerationJob){
  console.info(JSON.stringify({event:"media_job",job:job.id,model:job.modelId,state:job.status,phase:job.media?.phase}));
}
export async function GET(){
  return Response.json({models:await capabilities()},{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(req:Request){
  if(!submissions.check("studio").allowed)return fail("Wait before submitting another job.",429);
  const parsed=requestSchema.safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return fail("Confirm a valid media request and price.");
  const p=parsed.data;
  const model=(await capabilities()).find(m=>m.id===p.modelId);
  if(!model||model.reason)return fail(model?.reason||"Unsupported model.",403);
  if(model.estimate!==p.estimate)return fail("Allowance changed. Refresh before confirming.",409);
  let source;
  try{source=await prepareSource(model,p.source);}
  catch{return fail("Use a validated upload or matching fal.media HTTPS reference.");}
  const now=new Date().toISOString();
  const job:GenerationJob={id:crypto.randomUUID(),requestId:p.requestId,projectId:p.projectId,
    fingerprint:createHash("sha256").update(JSON.stringify([p.projectId,p.modelId,p.prompt,p.source])).digest("hex"),
    conversationId:"",modelId:model.id,modality:model.type,title:p.prompt.slice(0,80),status:"queued",
    estimatedUsd:model.estimate,progressPct:0,createdAt:now,updatedAt:now,
    media:{phase:"Preparing",prompt:p.prompt,source:p.source}};
  let reason="";
  await updateStudioDb(db=>{
    if(!db.projects.some(project=>project.id===p.projectId))reason="Unknown project.";
    else if(db.jobs.some(j=>j.requestId===job.requestId||j.fingerprint===job.fingerprint&&["queued","running"].includes(j.status)))
      reason="Request already submitted. Check the media queue.";
    else if(model.estimate>remainingUsd(db)+1e-9)
      reason="Insufficient budget including pending jobs.";
    else db.jobs.unshift(job);
  });
  if(reason)return fail(reason,409);
  let submitting=false;
  try{
    const client=mediaClient();
    const url=source instanceof Blob?await client.storage.upload(source):source;
    await reserveGeneration();
    submitting=true;
    const accepted=await client.queue.submit(model.id,{input:mediaInput(model,p.prompt,url)});
    job.media!.remoteId=accepted.request_id;
    job.media!.phase="Queued";
  }catch(error){
    const status=(error as {status?:number})?.status;
    const uncertain=submitting && (!status||status>=500||status===408);
    job.status=uncertain?"queued":"failed";
    job.media!.phase=uncertain?"Submission uncertain":"Rejected";
    job.errorMessage=uncertain?"Do not resubmit. Check provider history before reconciliation.":
      status===401||status===403?"Media key lacks endpoint permission.":"Check upload, endpoint access and generation limit.";
  }
  await updateStudioDb(db=>{const saved=db.jobs.find(j=>j.id===job.id);if(saved)Object.assign(saved,job);});
  log(job);
  return Response.json({job});
}

const action=z.object({id:z.string().uuid(),cancel:z.boolean().default(false)});
export async function PATCH(req:Request){
  if(!limiter.check("poll").allowed)return fail("Too many updates. Wait a minute.",429);
  const parsed=action.safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return fail("Invalid job.");
  const job=(await readStudioDb()).jobs.find(j=>j.id===parsed.data.id);
  const model=mediaModels.find(m=>m.id===job?.modelId);
  if(!job?.media||!model)return fail("Unknown media job.",404);
  if(!["queued","running"].includes(job.status))return Response.json({job});
  const requestId=job.media.remoteId;
  if(!requestId)return fail("No provider receipt yet. Check history before retrying.",409);
  try{
    const api=mediaClient().queue;
    if(parsed.data.cancel)await api.cancel(model.id,{requestId});
    const result=await api.status(model.id,{requestId,logs:false});
    const output=result.status==="COMPLETED"?mediaOutput(model,(await api.result(model.id,{requestId})).data):undefined;
    const db=await updateStudioDb(current=>{
      const saved=current.jobs.find(j=>j.id===job.id);
      if(!saved?.media||!["queued","running"].includes(saved.status))return;
      saved.updatedAt=new Date().toISOString();
      saved.status=output?"completed":result.status==="IN_QUEUE"?"queued":"running";
      saved.media.phase=output?"Delivered":parsed.data.cancel?"Cancellation requested":
        result.status==="IN_QUEUE"?"Queue position "+result.queue_position:"Processing";
      saved.progressPct=output?100:0;
      if(output){
        current.artifacts.unshift({...output,id:saved.id,title:saved.title,type:model.type,projectId:saved.projectId,
          conversationId:"",modelId:model.id,estimatedCostUsd:saved.estimatedUsd,createdAt:saved.updatedAt,prompt:saved.media.prompt});
        current.spendLedger.unshift({id:saved.id,conversationId:"",modelId:model.id,modality:model.type,
          estimatedUsd:saved.estimatedUsd,status:"estimated",createdAt:saved.updatedAt});
      }
    });
    const saved=db.jobs.find(j=>j.id===job.id)!;
    if(saved.status!==job.status)log(saved);
    return Response.json({job:saved});
  }catch(error){
    const status=(error as {status?:number})?.status;
    if(status===422||status===410){
      const db=await updateStudioDb(current=>{
        const saved=current.jobs.find(j=>j.id===job.id);
        if(!saved?.media||saved.status==="completed")return;
        saved.status=status===410?"cancelled":"failed";
        saved.media.phase=status===410?"Cancelled":"Provider rejected input";
      });
      return Response.json({job:db.jobs.find(j=>j.id===job.id)});
    }
    return fail("Provider status unavailable. Resume this job later without resubmitting.",503);
  }
}
