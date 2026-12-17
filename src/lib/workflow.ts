import {z} from "zod";
import type {ConversationThread} from "@/lib/types/studio";

export const workflowSchema=z.object({
  provider:z.enum(["local","fal","agent"]),
  model:z.string().min(1).max(160),
  ratio:z.enum(["1:1","16:9","9:16","4:3"]),
  sourceId:z.string().max(200).optional(),
  skills:z.array(z.string().max(150)).max(10).default([]),
  steps:z.array(z.object({id:z.string().uuid(),prompt:z.string().trim().min(1).max(6000)})).min(1).max(8),
}).refine(w=>new Set(w.steps.map(step=>step.id)).size===w.steps.length);

export type Workflow=z.infer<typeof workflowSchema>;

export function checkpoint(thread:ConversationThread){
  const plan=thread.workflow;
  if(!plan)return;
  let previous=plan.sourceId;
  for(const [index,step] of plan.steps.entries()){
    const reply=thread.messages.find(m=>m.workflowStep===step.id);
    const chained=index>0&&step.prompt.includes("{{previous}}");
    if(!reply){
      if(chained&&!previous)return {index,state:"missing input"} as const;
      return {index,state:"ready",step,source:chained?previous:plan.sourceId} as const;
    }
    if(reply.phase==="cancelled"||reply.phase==="cancelled_by_user"||reply.workflowRejected)
      return {index,state:"cancelled"} as const;
    if(reply.status!=="completed")return {index,state:reply.status??"streaming"} as const;
    previous=reply.artifacts?.find(a=>a.type==="image")?.id;
  }
  return {index:plan.steps.length,state:"complete"} as const;
}
