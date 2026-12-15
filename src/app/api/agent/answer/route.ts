import { NextResponse } from "next/server";
import { z } from "zod";
import { answerAndResumeAgentStream, executeAgentStream } from "@/lib/fal/agent-service";
import { getServerEnv, hasFalKey } from "@/lib/security/env";
import { readStudioDb, updateStudioDb } from "@/lib/storage/persistence";

const AnswerSchema = z.object({
  conversationId: z.string().trim().min(1),
  assistantMessageId: z.string().trim().min(1),
  responseId: z.string().trim().min(1),
  inputRequestId: z.string().trim().min(1),
  kind: z.enum(["answers", "approval"]),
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
    const db = await readStudioDb();
    const conv = db.conversations.find((c) => c.id === payload.conversationId);
    const msg = conv?.messages.find((m) => m.id === payload.assistantMessageId);

    if (!conv || !msg) {
      return NextResponse.json({ error: "Target message not found" }, { status: 404 });
    }

    const isLocalBudgetGate = payload.responseId.startsWith("local-approval-");
    const encoder = new TextEncoder();
    const env = getServerEnv();
    const abortController = new AbortController();
    const timeout = setTimeout(() => abortController.abort(), env.GOSTUDIO_REQUEST_TIMEOUT_MS);

    const stream = new ReadableStream({
      async start(controller) {
        const emit = (event: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        };

        try {
          if (isLocalBudgetGate) {
            if (payload.decision === "reject") {
              await updateStudioDb((current) => {
                const c = current.conversations.find((item) => item.id === payload.conversationId);
                const m = c?.messages.find((item) => item.id === payload.assistantMessageId);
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

            let latest: Awaited<ReturnType<typeof executeAgentStream>> extends AsyncGenerator<infer T>
              ? T | null
              : null = null;
            for await (const snapshot of executeAgentStream(
              {
                conversationId: conv.id,
                falConversationId: conv.falConversationId,
                projectId: conv.projectId,
                prompt: msg.retryPayload?.prompt || "Continue approved generation",
                modelId: msg.retryPayload?.modelId || conv.preferredModelId,
                modality: msg.retryPayload?.modality || conv.modality,
                approvedByUser: true,
              },
              abortController.signal
            )) {
              latest = snapshot;
              emit({ type: "snapshot", assistantMessageId: msg.id, snapshot });
            }

            await updateStudioDb((current) => {
              const c = current.conversations.find((item) => item.id === payload.conversationId);
              const m = c?.messages.find((item) => item.id === payload.assistantMessageId);
              if (m && latest) {
                m.content = latest.outputText;
                m.status = latest.status;
                m.phase = latest.phase;
                m.falResponseId = latest.falResponseId;
                m.artifacts = latest.artifacts;
                m.activities = latest.activities;
                m.pendingInputs = latest.pendingInputs;
              }
              if (latest?.artifacts?.length) {
                current.artifacts.unshift(...latest.artifacts);
              }
            });
            emit({ type: "done", assistantMessageId: msg.id });
            return;
          }

          const answerBody =
            payload.kind === "approval"
              ? ({ kind: "approval", decision: payload.decision ?? "approve" } as const)
              : ({ kind: "answers", answers: payload.answers ?? [] } as const);

          let latest: Awaited<
            ReturnType<typeof answerAndResumeAgentStream>
          > extends AsyncGenerator<infer T>
            ? T | null
            : null = null;

          for await (const snapshot of answerAndResumeAgentStream({
            responseId: payload.responseId,
            inputRequestId: payload.inputRequestId,
            answer: answerBody,
            conversationId: conv.id,
            projectId: conv.projectId,
            prompt: msg.retryPayload?.prompt || "",
            modelId: msg.modelUsed || conv.preferredModelId,
            idempotencyKey: `ans-${payload.inputRequestId}-${Date.now()}`,
            signal: abortController.signal,
          })) {
            latest = snapshot;
            emit({ type: "snapshot", assistantMessageId: msg.id, snapshot });
          }

          await updateStudioDb((current) => {
            const c = current.conversations.find((item) => item.id === payload.conversationId);
            const m = c?.messages.find((item) => item.id === payload.assistantMessageId);
            if (m && latest) {
              m.content = latest.outputText;
              m.status = latest.status;
              m.phase = latest.phase;
              m.artifacts = latest.artifacts;
              m.activities = latest.activities;
              m.pendingInputs = latest.pendingInputs;
            }
            if (latest?.artifacts?.length) {
              current.artifacts.unshift(...latest.artifacts);
            }
          });

          emit({ type: "done", assistantMessageId: msg.id });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Failed to submit answer to fal Agent.";
          emit({ type: "error", assistantMessageId: msg.id, error: message });
        } finally {
          clearTimeout(timeout);
          controller.close();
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
