import { readStudioDb, updateStudioDb } from "@/lib/storage/persistence";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerFalClient } from "@/lib/fal/client";
import { hasFalKey } from "@/lib/security/env";

const CancelSchema = z.object({
  responseId: z.string().trim().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CancelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cancel payload" }, { status: 400 });
    }

    if (!hasFalKey()) {
      return NextResponse.json({ error:"Agent access unavailable" },{status:403});
    }

    const db=await readStudioDb();
    const known=db.conversations.some(c=>c.messages.some(m=>m.role==="assistant" &&
      m.providerUsed==="agent"&&m.falResponseId===parsed.data.responseId && m.status!=="completed"));
    if(!known)return NextResponse.json({error:"Unknown or completed Agent response"},{status:404});
    const fal = getServerFalClient();
    const result = await fal.agent.responses.cancel(parsed.data.responseId);
    if(result.status==="cancelled"){
      await updateStudioDb(db=>{
        for(const c of db.conversations){
          const msg=c.messages.find(m=>m.falResponseId===parsed.data.responseId);
          if(!msg)continue;
          const job=db.jobs.find(j=>j.id===msg.jobId);
          if(job)job.status="cancelled";
          msg.phase="cancelled";msg.status="completed";msg.pendingInputs=[];
          msg.content=msg.content||"Cancelled by user.";
        }
      });
    }
    return NextResponse.json({ cancelled: result.status==="cancelled", status: result.status });
  } catch {
    return NextResponse.json(
      { error: "Cancel failed" },
      { status: 500 }
    );
  }
}
