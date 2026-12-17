// @vitest-environment node
import {beforeEach,afterEach,it,expect,vi} from "vitest";
import {mkdtemp,rm} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {GET,POST,PATCH} from "@/app/api/media-jobs/route";
import {POST as add,PATCH as edit,DELETE as remove,GET as list} from "@/app/api/skills/route";
import {mediaModels,mediaInput} from "@/lib/catalog/media";
import {safeMediaUrl} from "@/lib/fal/media-service";
import {readStudioDb} from "@/lib/storage/persistence";
import {validateUploadedMedia} from "@/lib/security/upload-validation";

const sdk=vi.hoisted(()=>({
  queue:{submit:vi.fn(),status:vi.fn(),result:vi.fn(),cancel:vi.fn()},
  agent:{skills:{list:vi.fn(),create:vi.fn(),retrieve:vi.fn(),save:vi.fn(),uninstall:vi.fn()}}
}));
vi.mock("@fal-ai/client",()=>({createFalClient:()=>sdk}));
let dir:string;
let clock=Date.now();
const modelId=mediaModels[1].id;
const request=(data:object)=>new Request("http://localhost",{method:"POST",body:JSON.stringify(data)});
const body={requestId:crypto.randomUUID(),approved:true,estimate:1,projectId:"proj-default",prompt:"A gentle breeze",modelId};
beforeEach(async()=>{
  vi.useFakeTimers({toFake:["Date"]});
  vi.setSystemTime(clock+=61000);
  dir=await mkdtemp(path.join(os.tmpdir(),"studio-media-"));
  vi.stubEnv("GOSTUDIO_DATA_DIR",dir);
  vi.stubEnv("GOSTUDIO_DISABLE_PAID_GENERATION","false");
  vi.stubEnv("GOSTUDIO_MEDIA_KEY","offline-only");
  vi.stubEnv("GOSTUDIO_MEDIA_ALLOWANCES_USD",JSON.stringify({[modelId]:1}));
  vi.stubEnv("FAL_KEY","offline_company");
  vi.stubGlobal("fetch",vi.fn(async()=>Response.json({models:[{endpoint_id:modelId,metadata:{status:"active"}}]})));
});
afterEach(async()=>{
  vi.useRealTimers();
  await rm(dir,{recursive:true,force:true});vi.unstubAllGlobals();vi.unstubAllEnvs();vi.clearAllMocks();
});
it("fails closed without separate access and when paid generation is disabled",async()=>{
  vi.stubEnv("GOSTUDIO_MEDIA_KEY","");
  expect((await POST(request(body))).status).toBe(403);
  vi.stubEnv("GOSTUDIO_MEDIA_KEY","optional_offline");
  vi.stubEnv("GOSTUDIO_DISABLE_PAID_GENERATION","true");
  expect((await POST(request(body))).status).toBe(403);
  expect(sdk.queue.submit).not.toHaveBeenCalled();
});
it("intersects discovery and allowances, rejects unrelated inputs and mismatched estimates",async()=>{
  const models=(await (await GET()).json()).models;
  expect(models.filter((m:{reason:string})=>!m.reason)).toHaveLength(1);
  expect((await POST(request({...body,modelId:"unknown"}))).status).toBe(403);
  expect((await POST(request({...body,estimate:.01}))).status).toBe(409);
  expect((await POST(request({...body,source:"https://localhost/input.png"}))).status).toBe(400);
  expect(safeMediaUrl("https://fal.media.example.org/a.png")).toBe(false);
  expect(sdk.queue.submit).not.toHaveBeenCalled();
});
it("recovers using a saved queue ID, blocks replay and reconciles once",async()=>{
  sdk.queue.submit.mockResolvedValue({request_id:"receipt"});
  sdk.queue.status.mockResolvedValueOnce({status:"IN_PROGRESS"}).mockResolvedValue({status:"COMPLETED"});
  sdk.queue.result.mockResolvedValue({data:{video:{url:"https://v3.fal.media/output.mp4"}}});
  const job=(await (await POST(request(body))).json()).job;
  expect((await POST(request(body))).status).toBe(409);
  const {id}=job;
  expect((await (await PATCH(request({id}))).json()).job.status).toBe("running");
  await Promise.all([PATCH(request({id})),PATCH(request({id}))]);
  expect(sdk.queue.submit).toHaveBeenCalledOnce();
  expect(sdk.queue.status).toHaveBeenCalledWith(modelId,{requestId:"receipt",logs:false});
  const db=await readStudioDb();
  expect(db.artifacts).toHaveLength(1);
  expect(db.spendLedger).toHaveLength(1);
});
it("blocks jobs above budget and never falls back on permission denial",async()=>{
  vi.stubEnv("GOSTUDIO_MAX_SESSION_SPEND_USD","0.5");
  expect((await POST(request(body))).status).toBe(409);
  vi.stubEnv("GOSTUDIO_MAX_SESSION_SPEND_USD","5");
  sdk.queue.submit.mockRejectedValueOnce({status:403});
  expect((await (await POST(request(body))).json()).job.status).toBe("failed");
  expect(sdk.queue.submit).toHaveBeenCalledOnce();
});
it("routes provider-specific input fields and validates video uploads",()=>{
  expect(mediaInput(mediaModels[2],"move","img")).toEqual({prompt:"move",image_url:"img"});
  expect(mediaInput(mediaModels[3],"edit","clip")).toEqual({prompt:"edit",video_url:"clip"});
  expect(mediaInput(mediaModels[6],"bang")).toEqual({text:"bang"});
  expect(mediaInput(mediaModels[7],"asset","img")).toEqual({image_url:"img"});
  expect(()=>mediaInput(mediaModels[3],"missing")).toThrow();
  const clip={fileName:"clip.mp4",mimeType:"video/mp4",sizeBytes:12,bytes:Uint8Array.of(0,0,0,24,102,116,121,112,105,115,111,109)};
  expect(validateUploadedMedia(clip).valid).toBe(true);
  expect(validateUploadedMedia({...clip,sizeBytes:101*1024**2}).valid).toBe(false);
  expect(validateUploadedMedia({...clip,mimeType:"image/png"}).valid).toBe(false);
});
it("creates, edits and deletes studio recipes and restricts remote writes to user skills",async()=>{
  const data={name:"Launch",description:"Launch story",steps:["Frame"],promptTemplate:"Product hero"};
  const {skill}=await (await add(request(data))).json();
  expect((await edit(request({...data,id:skill.id,name:"Revised"}))).ok).toBe(true);
  expect((await readStudioDb()).skills[0].name).toBe("Revised");
  expect((await remove(request({id:skill.id}))).ok).toBe(true);
  expect((await readStudioDb()).skills.some(s=>s.id===skill.id)).toBe(false);
  const remote={...data,remote:true,id:"owned"};
  sdk.agent.skills.list.mockResolvedValue([{...data,origin:"user",id:"owned",body:"Example"}]);
  sdk.agent.skills.retrieve.mockResolvedValueOnce({origin:"fal"}).mockResolvedValue({origin:"user"});
  expect((await (await list()).json()).skills).toHaveLength(1);
  expect((await remove(request(remote))).status).toBe(403);
  await edit(request({...remote,id:"new"}));await edit(request(remote));await remove(request(remote));
  for(const fn of [sdk.agent.skills.create,sdk.agent.skills.save,sdk.agent.skills.uninstall])expect(fn).toHaveBeenCalledOnce();
});

it("requests provider cancellation and holds the allowance until a terminal response",async()=>{
  sdk.queue.submit.mockResolvedValue({request_id:"to-cancel"});
  sdk.queue.status.mockResolvedValueOnce({status:"IN_PROGRESS"}).mockRejectedValueOnce({status:410});
  const {job}=await (await POST(request(body))).json();
  const response=await (await PATCH(request({id:job.id,cancel:true}))).json();
  expect(response.job.status).toBe("running");
  expect(sdk.queue.cancel).toHaveBeenCalledWith(modelId,{requestId:"to-cancel"});
  expect((await (await PATCH(request({id:job.id}))).json()).job.status).toBe("cancelled");
  expect((await readStudioDb()).spendLedger).toHaveLength(0);
});
it("keeps ambiguous submission receipts reserved and refuses a second submit",async()=>{
  sdk.queue.submit.mockRejectedValueOnce(new Error("timeout"));
  const result=await (await POST(request(body))).json();
  expect(result.job.media.phase).toBe("Submission uncertain");
  expect((await POST(request({...body,requestId:crypto.randomUUID()}))).status).toBe(409);
  expect(sdk.queue.submit).toHaveBeenCalledOnce();
});
