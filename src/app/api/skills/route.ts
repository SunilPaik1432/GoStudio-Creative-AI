import {hasFalKey} from "@/lib/security/env";
import {getServerFalClient} from "@/lib/fal/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { updateStudioDb } from "@/lib/storage/persistence";

const CreateSkillSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().min(3).max(300),
  category: z.enum(["image", "video", "workflow", "edit"]).default("workflow"),
  promptTemplate: z.string().trim().min(3).max(2000),
  steps: z.array(z.string().trim().min(1).max(120)).min(1).max(8),
  defaultModelId: z.string().trim().min(1).default("fal-agent/auto"),
  estimatedUsd: z.number().min(0).max(50).default(0.05),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CreateSkillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid skill payload" }, { status: 400 });
    }

    const slug = parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const skill = {
      id: crypto.randomUUID(),
      slug: slug || `skill-${Date.now()}`,
      ...parsed.data,
    };

    await updateStudioDb((db) => {
      db.skills.unshift(skill);
    });

    return NextResponse.json({ skill }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create skill" }, { status: 500 });
  }
}

const skillId=z.string().min(1).max(180);
export async function GET(){
  if(!hasFalKey())return NextResponse.json({error:"Configure Agent access to load provider skills."},{status:403});
  try{
    const list=await getServerFalClient().agent.skills.list({},{timeoutMs:6000});
    return NextResponse.json({skills:list.filter(s=>!s.disabled&&!s.shadowed).map(s=>({
      id:s.id,name:s.name,description:s.description,origin:s.origin,
      body:s.origin==="user"?s.body:undefined
    }))});
  }catch{return NextResponse.json({error:"Unable to list Agent skills. Verify AGENT permission."},{status:403});}
}
async function change(req:Request,remove:boolean){
  const data=await req.json().catch(()=>null);
  const id=skillId.safeParse(data?.id);
  if(!id.success)return NextResponse.json({error:"Invalid skill ID"},{status:400});
  const parsed=CreateSkillSchema.safeParse(data);
  if(!remove&&!parsed.success)return NextResponse.json({error:"Invalid skill. Check name, description and steps."},{status:400});
  if(data.remote===true){
    if(!hasFalKey())return NextResponse.json({error:"Agent key required."},{status:403});
    try{
      const api=getServerFalClient().agent.skills;
      if(id.data==="new"&&parsed.success&&!remove){
        await api.create({name:parsed.data.name,description:parsed.data.description,body:parsed.data.promptTemplate});
      }else{
        const current=await api.retrieve(id.data);
        if(current.origin!=="user")return NextResponse.json({error:"Only user-owned skills are editable."},{status:403});
        if(remove)await api.uninstall(id.data);
        else if(parsed.success)await api.save(id.data,{name:parsed.data.name,description:parsed.data.description,body:parsed.data.promptTemplate,references:current.references});
      }
      return NextResponse.json({ok:true});
    }catch{return NextResponse.json({error:"Agent skill change failed. Check provider permissions."},{status:403});}
  }
  let found=false;
  await updateStudioDb(db=>{
    const index=db.skills.findIndex(s=>s.id===id.data);
    if(index<0)return;
    found=true;
    if(remove)db.skills.splice(index,1);
    else if(parsed.success)Object.assign(db.skills[index],parsed.data);
  });
  return found?NextResponse.json({ok:true}):NextResponse.json({error:"Skill not found"},{status:404});
}
export async function PATCH(req:Request){return change(req,false);}
export async function DELETE(req:Request){return change(req,true);}
