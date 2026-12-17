import {checkpoint} from "@/lib/workflow";
import { createHash } from "node:crypto";
import { remainingUsd } from "@/lib/cost/limits";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getModelById } from "@/lib/catalog/models";
import { checkpointAgent, agentFailure, executeAgentStream, resolveImageModel } from "@/lib/fal/agent-service";
import { executeLocalAgentStream } from "@/lib/local/ollama-agent";
import { getServerEnv, hasFalKey } from "@/lib/security/env";
import { getGlobalRateLimiter } from "@/lib/security/rate-limit";
import { validateSafeReferenceUrl } from "@/lib/security/ssrf";
import { readStudioDb, updateStudioDb } from "@/lib/storage/persistence";
import type { ChatMessage, GenerationJob } from "@/lib/types/studio";

const AttachmentSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().nonnegative(),
  kind: z.enum(["image", "video", "audio"]),
  url: z.string().min(1),
  source: z.enum(["upload", "url", "generated"]),
  uploadedToFal: z.boolean().optional(),
});

const StreamRequestSchema = z.object({
  requestId: z.string().uuid().optional(),
  conversationId: z.string().trim().min(1),
  projectId: z.string().trim().min(1).default("proj-default"),
  prompt: z.string().trim().min(1).max(6000),
  providerMode: z.enum(["local", "fal", "agent"]).optional(),
  ollamaModel: z.string().trim().min(1).max(80).optional(),
  modelId: z.string().trim().min(1).default("fal-agent/auto"),
  modality: z.enum(["auto", "image", "video", "audio", "3d"]).default("auto"),
  aspectRatio: z.enum(["1:1", "16:9", "9:16", "4:3"]).optional(),
  durationSec: z.number().int().min(1).max(60).optional(),
  attachments: z.array(AttachmentSchema).max(6).default([]),
  referenceUrls: z.array(z.string()).max(6).default([]),
  inputArtifactIds: z.array(z.string()).max(6).default([]),
  skills: z.array(z.string()).max(10).default([]),
  approvedByUser: z.boolean().default(false),
  reviewBeforeGenerating: z.boolean().optional(),
});

function buildAutoTitle(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 41).trimEnd()}...`;
}

export async function POST(req: Request) {
  try {
    const clientIp = "studio";
    const limiter = getGlobalRateLimiter();
    const rateDecision = limiter.check(clientIp);
    if (!rateDecision.allowed) {
      return NextResponse.json(
        {
          error: `Rate limit exceeded. Try again in ${rateDecision.retryAfterSeconds}s.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateDecision.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const parsed = StreamRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid agent request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    // Validate all external reference URLs against SSRF before execution
    const validatedUrls: string[] = [];
    for (const rawUrl of payload.referenceUrls) {
      const check = validateSafeReferenceUrl(rawUrl);
      if (!check.valid || !check.normalizedUrl) {
        return NextResponse.json(
          { error: `Unsafe reference URL rejected: ${check.reason}` },
          { status: 400 }
        );
      }
      validatedUrls.push(check.normalizedUrl);
    }

    const db = await readStudioDb();
    const effectiveProviderMode = payload.providerMode ?? db.settings.providerMode ?? "local";
    if (effectiveProviderMode !== "local") {
      try {
        payload.modelId = resolveImageModel(payload);
      } catch (error) {
        return NextResponse.json({ error: (error as Error).message }, { status: 400 });
      }
    }
    let conversation = db.conversations.find((c) => c.id === payload.conversationId);
    const now = new Date().toISOString();

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now().toString(36)}`,
      role: "user",
      content: payload.prompt,
      createdAt: now,
      status: "completed",
      attachments: payload.attachments,
      referenceUrls: validatedUrls,
    };

    const assistantMsgId = `msg-a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      createdAt: now,
      status: "streaming",
      providerUsed: effectiveProviderMode,
      phase: "queued",
      modelUsed: effectiveProviderMode === "local" ? `ollama/${payload.ollamaModel ?? db.settings.ollamaModel}` : payload.modelId,
      retryPayload: {
        skills: payload.skills, durationSec: payload.durationSec,
        aspectRatio: payload.aspectRatio,
        prompt: payload.prompt,
        modelId: payload.modelId,
        modality: payload.modality,
        providerMode: effectiveProviderMode,
        attachments: payload.attachments,
        referenceUrls: validatedUrls,
        inputArtifactIds: payload.inputArtifactIds,
      },
    };

    const selectedModel = getModelById(payload.modelId);
    const jobId = crypto.randomUUID();
    assistantMsg.jobId = jobId;
    const job: GenerationJob = {
      id: jobId,
      requestId: payload.requestId,
      fingerprint: createHash("sha256").update(JSON.stringify([
        payload.projectId,effectiveProviderMode,payload.modelId,payload.prompt,payload.modality,
        payload.aspectRatio,payload.attachments.map(a=>a.url),validatedUrls,payload.inputArtifactIds,payload.skills,
      ])).digest("hex"),
      conversationId: payload.conversationId,
      projectId: payload.projectId,
      title: buildAutoTitle(payload.prompt),
      modelId: effectiveProviderMode === "local" ? `ollama/${payload.ollamaModel ?? db.settings.ollamaModel}` : payload.modelId,
      modality: payload.modality,
      providerUsed: effectiveProviderMode,
      status: "running",
      progressPct: 10,
      estimatedUsd: effectiveProviderMode === "local" ? 0 : selectedModel.estimatedUnitUsd,
      createdAt: now,
      updatedAt: now,
    };

    const env = getServerEnv();
    let refusal = "";
    await updateStudioDb((current) => {
      const thread=current.conversations.find(c=>c.id===payload.conversationId);
      if(thread?.workflow?.steps.some(s=>s.id===payload.requestId)){
        const point=checkpoint(thread);
        if(point?.state!=="ready"||point.step.id!==payload.requestId||thread.workflow.provider!==effectiveProviderMode||
           thread.projectId!==payload.projectId||point.step.prompt.replaceAll("{{previous}}","the previous image")!==payload.prompt||
           point.source!==payload.inputArtifactIds[0]){
          refusal="Workflow step is blocked or already submitted.";
          return;
        }
        assistantMsg.workflowStep=point.step.id;
      }
      if(current.jobs.some(j=>(job.requestId && j.requestId === job.requestId) ||
        (j.fingerprint === job.fingerprint && (j.status==="running" || j.status==="waiting_for_input")
          && (j.providerUsed==="agent"||Date.now()-Date.parse(j.createdAt)<env.GOSTUDIO_REQUEST_TIMEOUT_MS)))){
        refusal="Duplicate request. Check the original job.";
        return;
      }
      if(effectiveProviderMode!=="local" && hasFalKey() &&
          job.estimatedUsd>remainingUsd(current)+1e-9){
        refusal="Insufficient session budget including pending jobs.";
        return;
      }
      let target = current.conversations.find((c) => c.id === payload.conversationId);
      if (!target) {
        target = {
          id: payload.conversationId,
          projectId: payload.projectId,
          title: buildAutoTitle(payload.prompt),
          preferredModelId: payload.modelId,
          modality: payload.modality,
          createdAt: now,
          updatedAt: now,
          messages: [],
        };
        current.conversations.unshift(target);
      } else if (
        target.title === "New Creative Session" ||
        target.title === "New Session" ||
        target.messages.every((m) => m.role !== "user")
      ) {
        target.title = buildAutoTitle(payload.prompt);
      }
      target.preferredModelId = payload.modelId;
      target.modality = payload.modality;
      target.updatedAt = now;
      target.messages.push(userMsg, assistantMsg);
      current.jobs.unshift(job);
      conversation = target;
    });

    if(refusal) return NextResponse.json({error:refusal},{status:409});
    const abortController = new AbortController();
    req.signal.addEventListener("abort",()=>abortController.abort(),{once:true});
    const timeoutHandle = setTimeout(() => abortController.abort(), env.GOSTUDIO_REQUEST_TIMEOUT_MS);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const emit = (event: Record<string, unknown>) => {
          if(req.signal.aborted) return;
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        };

        emit({
          type: "init",
          conversationId: payload.conversationId,
          userMessage: userMsg,
          assistantMessageId: assistantMsgId,
          jobId,
        });

        let latestSnapshot: Awaited<ReturnType<typeof executeAgentStream>> extends AsyncGenerator<infer T>
          ? T | null
          : null = null;

        try {
          const beforeImageUrl =
            payload.inputArtifactIds.length > 0
              ? db.artifacts.find(
                  (a) =>
                    payload.inputArtifactIds.some((id) => a.id.startsWith(id)) && a.type === "image"
                )?.url
              : undefined;

          const streamIterator =
            effectiveProviderMode === "local"
              ? executeLocalAgentStream(
                  {
                    conversationId: payload.conversationId,
                    prompt: payload.prompt,
                    modelId: payload.modelId,
                    ollamaModel: payload.ollamaModel ?? db.settings.ollamaModel,
                    modality: payload.modality,
                    aspectRatio: payload.aspectRatio,
                    attachments: payload.attachments,
                    referenceUrls: validatedUrls,
                    history: conversation?.messages ?? [],
                  },
                  abortController.signal
                )
              : executeAgentStream(
                  {
                    conversationId: payload.conversationId,
                    falConversationId: conversation?.falConversationId,
                    projectId: payload.projectId,
                    prompt: payload.prompt,
                    modelId: payload.modelId,
                    modality: payload.modality,
                    aspectRatio: payload.aspectRatio,
                    durationSec: payload.durationSec,
                    attachments: payload.attachments,
                    referenceUrls: validatedUrls,
                    inputArtifactIds: payload.inputArtifactIds,
                    beforeImageUrl,
                    skills: payload.skills,
                    requestId:payload.requestId,
                    useAgent: effectiveProviderMode === "agent",
                    approvedByUser: effectiveProviderMode === "fal" && payload.approvedByUser,
                    reviewBeforeGenerating: payload.reviewBeforeGenerating,
                  },
                  abortController.signal
                );

          for await (const snapshot of streamIterator) {
            for(const art of snapshot.artifacts) {
              art.estimatedCostUsd = job.estimatedUsd;
              art.beforeUrl ??= payload.attachments[0]?.url ?? beforeImageUrl;
            }
            latestSnapshot = snapshot;
            if (effectiveProviderMode === "agent") {
              await checkpointAgent(payload.conversationId, assistantMsgId, snapshot);
            }
            emit({
              type: "snapshot",
              assistantMessageId: assistantMsgId,
              providerUsed: effectiveProviderMode,
              snapshot,
            });
          }

          await updateStudioDb((current) => {
            const conv = current.conversations.find((c) => c.id === payload.conversationId);
            const msg = conv?.messages.find((m) => m.id === assistantMsgId);
            const trackedJob = current.jobs.find((j) => j.id === jobId);

            if (msg && latestSnapshot) {
              msg.content = latestSnapshot.outputText;
              msg.status = latestSnapshot.status;
              msg.phase = latestSnapshot.phase;
              msg.falResponseId = latestSnapshot.falResponseId;
              msg.modelUsed = latestSnapshot.modelUsed;
              msg.activities = latestSnapshot.activities;
              msg.artifacts = latestSnapshot.artifacts;
              msg.pendingInputs = latestSnapshot.pendingInputs;
              msg.activatedSkills = latestSnapshot.activatedSkills;
              msg.errorDetail = latestSnapshot.errorDetail;
            }
            if (conv && latestSnapshot?.falConversationId) {
              conv.falConversationId = latestSnapshot.falConversationId;
            }
            if (latestSnapshot?.artifacts?.length) {
              const existingIds = new Set(current.artifacts.map((a) => a.id));
              for (const art of latestSnapshot.artifacts) {
                if (!existingIds.has(art.id)) {
                  current.artifacts.unshift(art);
                }
              }
            }
            if (trackedJob && latestSnapshot) {
              trackedJob.updatedAt = new Date().toISOString();
              if (latestSnapshot.status === "completed") {
                trackedJob.status = "completed";
                trackedJob.progressPct = 100;
              } else if (latestSnapshot.status === "waiting_for_input") {
                trackedJob.status = "waiting_for_input";
                trackedJob.progressPct = 45;
              } else if (latestSnapshot.status === "error" || latestSnapshot.status === "unconfigured") {
                trackedJob.status = "failed";
                trackedJob.progressPct = 0;
                trackedJob.errorMessage = latestSnapshot.errorDetail ?? "Credentials not configured";
              }
            }
            if (
              effectiveProviderMode !== "local" &&
              latestSnapshot &&
              latestSnapshot.status === "completed" &&
              hasFalKey() && !current.spendLedger.some(r=>r.id===assistantMsgId)
            ) {
              current.spendLedger.unshift({
                id: assistantMsgId,
                conversationId: payload.conversationId,
                modelId: latestSnapshot.modelUsed,
                modality: payload.modality === "auto" ? "agent" : payload.modality,
                estimatedUsd: selectedModel.estimatedUnitUsd,
                actualUsd: latestSnapshot.settledCostUsd,
                createdAt: new Date().toISOString(),
                status: "charged",
              });
            }
          });

          emit({ type: "done", assistantMessageId: assistantMsgId });
        } catch (err) {
          const message =
            effectiveProviderMode === "agent" ? agentFailure(err) : err instanceof Error ? err.message : "Unexpected error communicating with fal Agent SDK.";

          await updateStudioDb((current) => {
            const conv = current.conversations.find((c) => c.id === payload.conversationId);
            const msg = conv?.messages.find((m) => m.id === assistantMsgId);
            const trackedJob = current.jobs.find((j) => j.id === jobId);
            if (msg?.phase==="cancelled")return;
            if (msg) {
              msg.status = "error";
              msg.phase = "failed";
              msg.content = `Generation interrupted: ${message}`;
              msg.errorDetail = message;
            }
            if (trackedJob) {
              trackedJob.status = msg?.falResponseId ? "running" : req.signal.aborted ? "cancelled" : "failed";
              trackedJob.errorMessage = message;
              trackedJob.updatedAt = new Date().toISOString();
            }
          });

          emit({
            type: "error",
            assistantMessageId: assistantMsgId,
            error: message,
          });
        } finally {
          clearTimeout(timeoutHandle);
          if(!req.signal.aborted) controller.close();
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
    return NextResponse.json({ error: "Failed to initialize agent stream" }, { status: 500 });
  }
}
