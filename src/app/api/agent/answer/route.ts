import { remainingUsd } from "@/lib/cost/limits";
import { getModelById } from "@/lib/catalog/models";
import { NextResponse } from "next/server";
import { z } from "zod";
import { checkpointAgent, agentFailure, streamRemote, executeAgentStream } from "@/lib/fal/agent-service";
import { isPaidGenerationDisabled, getServerEnv, hasFalKey } from "@/lib/security/env";
import { readStudioDb, updateStudioDb } from "@/lib/storage/persistence";

const answering = new Set<string>();
const AnswerSchema = z.object({
  conversationId: z.string().trim().min(1),
  assistantMessageId: z.string().trim().min(1),
  responseId: z.string().trim().min(1),
  inputRequestId: z.string().trim().default(""),
  kind: z.enum(["answers", "approval", "resume"]),
  decision: z.enum(["approve", "reject"]).optional(),
  answers: z
    .array(
      z.object({
        question_id: z.string(),
        selected_option_ids: z.array(z.string()).default([]),
        text: z.string().optional(),
      })
    )
    .optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = AnswerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid answer payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    if(answering.has(payload.assistantMessageId)) return NextResponse.json({error:"Answer already in progress"},{status:409});
    const db = await readStudioDb();
    const conv = db.conversations.find((c) => c.id === payload.conversationId);
    const msg = conv?.messages.find((m) => m.id === payload.assistantMessageId);

    if (!conv || !msg) {
      return NextResponse.json({ error: "Target message not found" }, { status: 404 });
    }

    const isLocalBudgetGate = payload.responseId.startsWith("local-approval-");
    const retry = msg.retryPayload;
    const remote = retry?.providerMode === "agent";
    const resume = payload.kind === "resume";
    const pending = msg.pendingInputs?.find(p => p.status === "waiting" &&
      p.responseId === payload.responseId && p.inputRequestId === payload.inputRequestId);
    if (!retry || (isLocalBudgetGate ? (retry.providerMode !== "fal" && !remote) || payload.kind !== "approval"
      : !remote || msg.falResponseId !== payload.responseId) ||
      (resume ? !["error", "streaming"].includes(msg.status ?? "") :
        !pending || (payload.kind === "approval" ? pending.kind !== "approval" || !payload.decision
          : pending.kind !== "question" || !payload.answers?.length))) {
      return NextResponse.json({ error: "Invalid or stale response." }, { status: 409 });
    }
    if(!resume && pending){
      if(payload.kind==="approval" && pending.accepted && !pending.accepted.includes(payload.decision!))
        return NextResponse.json({error:"Unsupported approval decision."},{status:400});
      if(payload.kind==="answers" && (payload.answers?.length!==pending.fields.length||pending.fields.some(f=>{
        const a=payload.answers?.find(item=>item.question_id===f.id);
        return !a || (!f.multiple&&a.selected_option_ids.length>1) ||
          (f.allowText===false&&a.text) || (f.required&&!a.text?.trim()&&!a.selected_option_ids.length) ||
          a.selected_option_ids.some(id=>!f.options?.some(o=>o.id===id));
      })))return NextResponse.json({error:"Answer each current question using its allowed choices."},{status:400});
    }
    if (!isLocalBudgetGate && !resume && isPaidGenerationDisabled()) {
      return NextResponse.json({ error: "Paid generation disabled." }, { status: 403 });
    }
    const encoder = new TextEncoder();
    const env = getServerEnv();
    if(!resume && payload.decision!=="reject" && remainingUsd(db)<-1e-9)
      return NextResponse.json({error:"Session budget exceeded"},{status:409});
    if(answering.has(msg.id)) return NextResponse.json({error:"Answer already in progress"},{status:409});
    answering.add(msg.id);
    const abortController = new AbortController();
    req.signal.addEventListener("abort",()=>abortController.abort(),{once:true});
    const timeout = setTimeout(() => abortController.abort(), env.GOSTUDIO_REQUEST_TIMEOUT_MS);

    const stream = new ReadableStream({
      async start(controller) {
        const emit = (event: Record<string, unknown>) => {
          if(req.signal.aborted)return;
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        };

        try {
          if (isLocalBudgetGate && payload.decision === "reject") {
            await updateStudioDb((current) => {
              const c = current.conversations.find((item) => item.id === payload.conversationId);
              const m = c?.messages.find((item) => item.id === payload.assistantMessageId);
              const job = current.jobs.find(j=>j.id===msg.jobId);
              if(job) job.status="cancelled";
              if (m) {
                m.status = "completed";
                m.phase = "cancelled_by_user";
                m.content = "Execution cancelled by user at the cost approval checkpoint.";
                m.pendingInputs = (m.pendingInputs ?? []).map((p) => ({
                  ...p,
                  status: "rejected",
                }));
              }
            });
            emit({ type: "done", assistantMessageId: payload.assistantMessageId });
            return;
          }

          if (!hasFalKey()) {
            emit({
              type: "error",
              assistantMessageId: payload.assistantMessageId,
              error: "FAL_KEY is required to execute approved generations.",
            });
            return;
          }

          if(isLocalBudgetGate){
            let claimed=false;
            await updateStudioDb(current=>{
              const stored=current.conversations.find(c=>c.id===conv.id)?.messages.find(m=>m.id===msg.id);
              if(!stored?.pendingInputs?.some(p=>p.status==="waiting"&&p.inputRequestId===payload.inputRequestId))return;
              stored.pendingInputs=[];
              stored.status="streaming";
              stored.phase="approved";
              claimed=true;
            });
            if(!claimed){emit({type:"error",assistantMessageId:msg.id,error:"Already submitted."});return;}
          }
          let latest: Awaited<ReturnType<typeof executeAgentStream>> extends AsyncGenerator<infer T>
            ? T | null
            : null = null;
          const input = { ...retry, requestId:msg.id, conversationId: conv.id, projectId: conv.projectId,
            falConversationId: conv.falConversationId, useAgent: remote, approvedByUser: true };
          const iterator = isLocalBudgetGate ? executeAgentStream(input, abortController.signal)
            : streamRemote(input, { id: payload.responseId, reply: resume ? undefined : {
              input_request_id: payload.inputRequestId,
              answer: payload.kind === "approval" ? { kind: "approval", decision: payload.decision! }
                : { kind: "answers", answers: payload.answers! },
            } }, abortController.signal);
          for await (const snapshot of iterator) {
            for(const art of snapshot.artifacts){
              art.estimatedCostUsd=getModelById(snapshot.modelUsed).estimatedUnitUsd;
              art.beforeUrl ??= retry.attachments?.[0]?.url;
            }
            latest = snapshot;
            if (remote) await checkpointAgent(conv.id, msg.id, snapshot);
            emit({ type: "snapshot", assistantMessageId: msg.id, snapshot });
          }

          await updateStudioDb((current) => {
            const c = current.conversations.find((item) => item.id === payload.conversationId);
            const m = c?.messages.find((item) => item.id === payload.assistantMessageId);
            if (c && latest?.falConversationId) c.falConversationId = latest.falConversationId;
            const job = current.jobs.find(j => j.id === msg.jobId);
            if (job && latest) {
              job.status = latest.status === "completed" ? "completed" :
                latest.status === "waiting_for_input" ? "waiting_for_input" : "failed";
              job.progressPct = job.status === "completed" ? 100 : job.status === "failed" ? 0 : 45;
            }
            if (m && latest) {
              if(payload.decision==="reject")m.workflowRejected=true;
              m.errorDetail = latest.errorDetail;
              m.activatedSkills = latest.activatedSkills;
              m.content = latest.outputText;
              m.status = latest.status;
              m.phase = latest.phase;
              m.falResponseId = latest.falResponseId;
              m.artifacts = latest.artifacts;
              m.activities = latest.activities;
              m.pendingInputs = latest.pendingInputs;
            }
            if (latest?.status === "completed" && !current.spendLedger.some(e => e.id === msg.id)) {
              current.spendLedger.unshift({ id: msg.id, actualUsd: latest.settledCostUsd, conversationId: conv.id,
                modelId: latest.modelUsed, modality: "image", estimatedUsd: getModelById(latest.modelUsed).estimatedUnitUsd,
                createdAt: new Date().toISOString(), status: "charged" });
              current.artifacts.unshift(...latest.artifacts.filter(a => !current.artifacts.some(old => old.id === a.id)));
            }
          });
          emit({ type: "done", assistantMessageId: msg.id });
        } catch (err) {
          const message = remote ? agentFailure(err) : err instanceof Error ? err.message : "Failed to submit answer to fal Agent.";
          if(isLocalBudgetGate){
            await updateStudioDb(current=>{
              const saved=current.conversations.find(c=>c.id===conv.id)?.messages.find(m=>m.id===msg.id);
              const job=current.jobs.find(j=>j.id===msg.jobId);
              if(saved){saved.status="error";saved.errorDetail=message;saved.content=message;}
              if(job&&!saved?.falResponseId)job.status="failed";
            });
          }
          emit({ type: "error", assistantMessageId: msg.id, error: message });
        } finally {
          answering.delete(msg.id);
          clearTimeout(timeout);
          if(!req.signal.aborted)controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to process answer" }, { status: 500 });
  }
}
