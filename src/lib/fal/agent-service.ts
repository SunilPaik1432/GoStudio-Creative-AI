import type { FalClient } from "@fal-ai/client";
import fs from "node:fs/promises";
import path from "node:path";

type AgentClient = FalClient["agent"];
type AgentRequest = Parameters<AgentClient["stream"]>[0];
type AgentResponseView = Awaited<ReturnType<AgentClient["run"]>>;
type AgentAnswer = Parameters<AgentClient["responses"]["answer"]>[1]["answer"];
type AgentArtifact = AgentResponseView["artifacts"][number];
type AgentInputRequest = AgentResponseView["pending_inputs"][number];
type AgentActivity = NonNullable<AgentResponseView["fal"]["activities"]>[number];
type AgentInputContent = Exclude<AgentRequest["input"], string>[number]["content"][number];
type AgentGenerationTask = keyof NonNullable<
  NonNullable<NonNullable<AgentRequest["fal"]>["generation_settings_overrides"]>["preferredModels"]
>;
import { getModelById, selectRecommendedModel } from "@/lib/catalog/models";
import { evaluateSpendGate, sumCommittedSpend } from "@/lib/cost/budget";
import { classifyFalAuthError } from "@/lib/fal/auth-status";
import { getServerFalClient } from "@/lib/fal/client";
import { getDataDir, getServerEnv, hasFalKey, isPaidGenerationDisabled } from "@/lib/security/env";
import { validateSafeReferenceUrl } from "@/lib/security/ssrf";
import {
  AgentActivityItem,
  ChatMessage,
  CreativeModality,
  GeneratedArtifact,
  MediaAttachment,
  PendingAgentInput,
  PendingQuestionField,
} from "@/lib/types/studio";
import { readStudioDb } from "@/lib/storage/persistence";

export interface AgentRunInput {
  conversationId: string;
  falConversationId?: string;
  projectId: string;
  prompt: string;
  modelId: string;
  modality: CreativeModality;
  aspectRatio?: "1:1" | "16:9" | "9:16" | "4:3";
  durationSec?: number;
  attachments?: MediaAttachment[];
  referenceUrls?: string[];
  inputArtifactIds?: string[];
  beforeImageUrl?: string;
  skills?: string[];
  approvedByUser?: boolean;
  reviewBeforeGenerating?: boolean;
}

export interface MappedAgentSnapshot {
  falResponseId?: string;
  falConversationId?: string;
  status: ChatMessage["status"];
  phase: string;
  outputText: string;
  activities: AgentActivityItem[];
  artifacts: GeneratedArtifact[];
  pendingInputs: PendingAgentInput[];
  activatedSkills: string[];
  modelUsed: string;
  settledCostUsd?: number;
  errorDetail?: string;
}

function mapModalityToTask(modality: CreativeModality, hasImageAttachment: boolean): AgentGenerationTask | null {
  if (modality === "image") return "text-to-image";
  if (modality === "video") return hasImageAttachment ? "image-to-video" : "text-to-video";
  if (modality === "audio") return "sound-effects";
  if (modality === "3d") return "image-to-3d";
  return null;
}

/**
 * Builds a typed @fal-ai/client AgentRequest from studio chat inputs.
 */
export function buildFalAgentRequest(input: AgentRunInput): AgentRequest {
  const parts: AgentInputContent[] = [{ type: "input_text", text: input.prompt }];

  for (const att of input.attachments ?? []) {
    if (att.kind === "image" && /^https:\/\//i.test(att.url)) {
      parts.push({ type: "input_image", image_url: att.url });
    } else if (/^https:\/\//i.test(att.url)) {
      parts.push({ type: "input_file", file_url: att.url, mime_type: att.mimeType });
    } else {
      parts.push({
        type: "input_text",
        text: `[Attached local ${att.kind}: ${att.name} (${att.mimeType}) — note: local preview only until hosted via HTTPS/fal.storage]`,
      });
    }
  }

  for (const rawUrl of input.referenceUrls ?? []) {
    const check = validateSafeReferenceUrl(rawUrl);
    if (!check.valid || !check.normalizedUrl) continue;
    const isImageExt = /\.(png|jpe?g|webp|gif)(\?|$)/i.test(check.normalizedUrl);
    if (isImageExt) {
      parts.push({ type: "input_image", image_url: check.normalizedUrl });
    } else {
      parts.push({ type: "input_file", file_url: check.normalizedUrl });
    }
  }

  for (const artifactId of input.inputArtifactIds ?? []) {
    parts.push({ type: "fal.input_artifact", artifact_id: artifactId, revision: 1 });
  }

  const hasImageAttachment = Boolean(
    input.attachments?.some((a) => a.kind === "image") ||
      input.referenceUrls?.some((u) => /\.(png|jpe?g|webp|gif)(\?|$)/i.test(u))
  );

  const taskKey = mapModalityToTask(input.modality, hasImageAttachment);
  const preferredModels: Partial<Record<AgentGenerationTask, string>> = {};
  if (input.modelId && input.modelId !== "fal-agent/auto" && taskKey) {
    preferredModels[taskKey] = input.modelId;
  }

  const falConfig: NonNullable<AgentRequest["fal"]> = {
    on_ambiguity: "ask",
  };

  if (input.skills && input.skills.length > 0) {
    falConfig.skills = input.skills.slice(0, 50);
  }

  if (
    Object.keys(preferredModels).length > 0 ||
    input.aspectRatio ||
    input.durationSec ||
    input.reviewBeforeGenerating !== undefined
  ) {
    falConfig.generation_settings_overrides = {
      ...(Object.keys(preferredModels).length > 0 ? { preferredModels } : {}),
      preferences: {
        ...(input.aspectRatio ? { aspect_ratio: input.aspectRatio } : {}),
        ...(input.durationSec ? { duration: input.durationSec } : {}),
      },
      ...(input.reviewBeforeGenerating !== undefined
        ? { reviewBeforeGenerating: input.reviewBeforeGenerating }
        : {}),
    };
  }

  const basePayload: AgentRequest = {
    input:
      parts.length === 1 && parts[0].type === "input_text"
        ? parts[0].text
        : [{ role: "user", content: parts }],
    fal: falConfig,
    ...(input.falConversationId ? { conversation: input.falConversationId } : {}),
  };

  return basePayload;
}

function mapActivity(act: AgentActivity): AgentActivityItem {
  return {
    id: act.id,
    label: act.label,
    status: act.status === "running" ? "in_progress" : "completed",
    detail:
      act.kind === "reasoning"
        ? act.content
        : act.name
          ? `Tool: ${act.name}`
          : `Node: ${act.node}`,
  };
}

function mapArtifact(
  art: AgentArtifact,
  conversationId: string,
  projectId: string,
  prompt: string,
  modelId: string,
  beforeImageUrl?: string
): GeneratedArtifact[] {
  const files = art.files ?? [];
  if (files.length === 0) return [];
  const createdAt = new Date().toISOString();
  return files.map((file, idx) => {
    const resolvedType =
      art.media_type ??
      (file.mime_type.startsWith("image/")
        ? "image"
        : file.mime_type.startsWith("video/")
          ? "video"
          : file.mime_type.startsWith("audio/")
            ? "audio"
            : "file");
    return {
      id: `${art.id}-${idx}`,
      title: `${art.media_type ?? art.kind} output`,
      type: resolvedType,
      url: file.url,
      mimeType: file.mime_type,
      modelId,
      prompt,
      ...(resolvedType === "image" && beforeImageUrl ? { beforeUrl: beforeImageUrl } : {}),
      createdAt,
      conversationId,
      projectId,
    };
  });
}

function mapPendingInput(req: AgentInputRequest, responseId: string): PendingAgentInput {
  if (req.kind === "approval") {
    return {
      inputRequestId: req.id,
      responseId,
      kind: "approval",
      title: "Execution Approval Required",
      description: req.prompt,
      status: req.status === "pending" ? "waiting" : req.status === "answered" ? "answered" : "rejected",
      fields: [
        {
          id: "approval-decision",
          prompt: req.prompt,
          type: "approval",
          required: true,
        },
      ],
    };
  }

  const fields: PendingQuestionField[] = req.questions.map((q) => ({
    id: q.id,
    prompt: q.text,
    type: q.options.length > 0 ? "choice" : "text",
    required: true,
    options: q.options.map((opt) => ({
      id: opt.id,
      label: opt.label,
      description: opt.description,
      value: opt.id,
    })),
  }));

  return {
    inputRequestId: req.id,
    responseId,
    kind: "question",
    title: "Clarification Needed",
    description: req.prompt,
    status: req.status === "pending" ? "waiting" : req.status === "answered" ? "answered" : "rejected",
    fields,
  };
}

export function mapFalResponseSnapshot(
  view: AgentResponseView,
  context: {
    conversationId: string;
    projectId: string;
    prompt: string;
    modelId: string;
    beforeImageUrl?: string;
  }
): MappedAgentSnapshot {
  const mappedArtifacts = view.artifacts.flatMap((a) =>
    mapArtifact(
      a,
      context.conversationId,
      context.projectId,
      context.prompt,
      context.modelId,
      context.beforeImageUrl
    )
  );
  const mappedPending = view.pending_inputs.map((p) => mapPendingInput(p, view.id));
  const activities = (view.fal.activities ?? []).map(mapActivity);

  let status: ChatMessage["status"] = "streaming";
  if (view.fal.phase === "waiting_for_input" || mappedPending.some((p) => p.status === "waiting")) {
    status = "waiting_for_input";
  } else if (view.status === "completed") {
    status = "completed";
  } else if (view.status === "failed" || view.status === "cancelled" || view.status === "incomplete") {
    status = "error";
  }

  return {
    falResponseId: view.id,
    falConversationId: view.fal.conversation_id,
    status,
    phase: view.fal.phase,
    outputText: view.output_text || "",
    activities,
    artifacts: mappedArtifacts,
    pendingInputs: mappedPending,
    activatedSkills: view.fal.activated_skills ?? [],
    modelUsed: context.modelId,
    settledCostUsd: view.usage?.cost?.settled ?? view.usage?.cost?.estimated ?? undefined,
    errorDetail: view.error ? `${view.error.code}: ${view.error.message}` : undefined,
  };
}

/**
 * Evaluates cost guardrails & credential availability before calling fal Agent SDK,
 * then streams real AgentResponseView snapshots via fal.agent.stream().
 */
export async function* executeAgentStream(
  input: AgentRunInput,
  signal?: AbortSignal
): AsyncGenerator<MappedAgentSnapshot> {
  const db = await readStudioDb();
  const env = getServerEnv();

  const effectiveModel =
    input.modelId && input.modelId !== "fal-agent/auto"
      ? getModelById(input.modelId)
      : selectRecommendedModel({
          prompt: input.prompt,
          requestedModality: input.modality,
          hasImageAttachment: input.attachments?.some((a) => a.kind === "image"),
          hasVideoAttachment: input.attachments?.some((a) => a.kind === "video"),
        });

  const currentSpend = sumCommittedSpend(db.spendLedger);
  const spendCheck = evaluateSpendGate({
    estimatedUsd: effectiveModel.estimatedUnitUsd,
    unitDescription: effectiveModel.unitLabel,
    currentSessionSpendUsd: currentSpend,
    policy: {
      maxSessionSpendUsd: db.settings.maxSessionSpendUsd ?? env.GOSTUDIO_MAX_SESSION_SPEND_USD,
      approvalThresholdUsd: db.settings.requireApprovalForExpensive
        ? db.settings.autoApproveUnderUsd ?? env.GOSTUDIO_APPROVAL_THRESHOLD_USD
        : Number.POSITIVE_INFINITY,
    },
    approvedByUser: input.approvedByUser,
  });

  if (spendCheck.exceedsSessionBudget) {
    yield {
      status: "error",
      phase: "budget_blocked",
      outputText: `Generation blocked by session spending cap. ${spendCheck.reason}`,
      activities: [
        {
          id: "guard-budget",
          label: "Session Spend Guardrail",
          status: "failed",
          detail: spendCheck.reason,
        },
      ],
      artifacts: [],
      pendingInputs: [],
      activatedSkills: [],
      modelUsed: effectiveModel.id,
      errorDetail: spendCheck.reason,
    };
    return;
  }

  if (isPaidGenerationDisabled()) {
    yield {
      status: "error",
      phase: "paid_generation_disabled",
      modelUsed: effectiveModel.id,
      outputText: [
        `### Paid Cloud Generation Disabled (\`GOSTUDIO_DISABLE_PAID_GENERATION=true\`)`,
        ``,
        `Server safety policy currently disables paid \`fal.ai\` model execution so **INR 0 / $0.00** is spent.`,
        ``,
        `- Use **Local / Free Mode** (Ollama + HTML5 canvas tools) for zero-cost creative planning, color grading, and video frame capture.`,
        `- You can still verify your API key permissions without spending credits via **Settings → Verify FAL_KEY (INR 0)**.`,
      ].join("\n"),
      activities: [
        {
          id: "guard-zero-spend",
          label: "Zero-Spend Policy Gate",
          status: "failed",
          detail: "GOSTUDIO_DISABLE_PAID_GENERATION=true prevented paid fal.ai execution.",
        },
      ],
      artifacts: [],
      pendingInputs: [],
      activatedSkills: [],
      errorDetail: "Paid cloud generation is disabled by GOSTUDIO_DISABLE_PAID_GENERATION=true.",
    };
    return;
  }

  // Graceful non-destructive preview when FAL_KEY is not configured.
  if (!hasFalKey()) {
    yield {
      status: "unconfigured",
      phase: "awaiting_credentials",
      modelUsed: effectiveModel.id,
      outputText: [
        `### fal.ai API Key Required for Live Generation`,
        ``,
        `Your request was validated and routed via **${effectiveModel.name}** (\`${effectiveModel.id}\`, est. **$${spendCheck.estimatedUsd.toFixed(3)}** ${spendCheck.unitDescription}).`,
        ``,
        `Because \`FAL_KEY\` is not configured on this server, **no live generation was executed and no media was fabricated**.`,
        ``,
        `**To run live fal Agent generations:**`,
        `1. Create an API key with the **AGENT** permission preset at \`https://fal.ai/dashboard/keys\`.`,
        `2. Set \`FAL_KEY=your_key_here\` in \`.env.local\` and restart the dev server.`,
        `3. Click **Retry** on this message to execute it with \`@fal-ai/client\` (\`agent.stream()\`).`,
      ].join("\n"),
      activities: [
        {
          id: "preflight-route",
          label: `Planned model route: ${effectiveModel.name}`,
          status: "completed",
          detail: `Validated prompt, ${input.attachments?.length ?? 0} attachment(s), and ${input.referenceUrls?.length ?? 0} reference URL(s).`,
          modelId: effectiveModel.id,
        },
        {
          id: "preflight-creds",
          label: "Checking server-side FAL_KEY",
          status: "failed",
          detail: "FAL_KEY environment variable is unset.",
        },
      ],
      artifacts: [],
      pendingInputs: [],
      activatedSkills: input.skills ?? [],
    };
    return;
  }

  // Human approval gate before calling paid fal Agent execution for expensive models
  if (spendCheck.requiresApproval) {
    const localApprovalId = `local-approval-${Date.now()}`;
    yield {
      status: "waiting_for_input",
      phase: "waiting_for_input",
      modelUsed: effectiveModel.id,
      outputText: `This operation routes to **${effectiveModel.name}** (\`${effectiveModel.id}\`) with an estimated cost of **$${spendCheck.estimatedUsd.toFixed(3)}** (${spendCheck.unitDescription}). Approve execution to proceed.`,
      activities: [
        {
          id: "cost-gate",
          label: "Cost Approval Checkpoint",
          status: "in_progress",
          detail: spendCheck.reason,
          modelId: effectiveModel.id,
        },
      ],
      artifacts: [],
      pendingInputs: [
        {
          inputRequestId: localApprovalId,
          responseId: localApprovalId,
          kind: "approval",
          title: `Approve Estimated $${spendCheck.estimatedUsd.toFixed(3)} Generation`,
          description: spendCheck.reason,
          status: "waiting",
          fields: [
            {
              id: "cost-approval",
              prompt: `Proceed with ${effectiveModel.name} (~$${spendCheck.estimatedUsd.toFixed(3)})?`,
              type: "approval",
              required: true,
              estimatedCostUsd: spendCheck.estimatedUsd,
            },
          ],
        },
      ],
      activatedSkills: input.skills ?? [],
    };
    return;
  }

  const fal = getServerFalClient();

  // Promote any local staged uploads (/api/uploads/<name>) to fal.storage CDN before invoking fal.agent.stream
  const promotedAttachments: MediaAttachment[] = [];
  for (const att of input.attachments ?? []) {
    if (!att.uploadedToFal && att.url.startsWith("/api/uploads/")) {
      const fileKey = decodeURIComponent(att.url.slice("/api/uploads/".length));
      if (/^upl-[a-z0-9-]+(\.[a-z0-9]+)?$/i.test(fileKey)) {
        try {
          const uploadsDir = path.resolve(getDataDir(), "uploads");
          const fullPath = path.resolve(uploadsDir, fileKey);
          if (fullPath.startsWith(uploadsDir)) {
            const bytes = await fs.readFile(fullPath);
            const uploadedUrl = await fal.storage.upload(new Blob([bytes], { type: att.mimeType }));
            promotedAttachments.push({ ...att, url: uploadedUrl, uploadedToFal: true });
            continue;
          }
        } catch {
          // Fall back to original attachment metadata if storage upload fails
        }
      }
    }
    promotedAttachments.push(att);
  }

  const requestPayload = buildFalAgentRequest({
    ...input,
    attachments: promotedAttachments,
  });

  const beforeImageUrl =
    input.beforeImageUrl ||
    promotedAttachments.find((a) => a.kind === "image" && /^https:\/\//i.test(a.url))?.url ||
    input.referenceUrls?.find((u) => /\.(png|jpe?g|webp|gif)(\?|$)/i.test(u));

  try {
    for await (const snapshot of fal.agent.stream(requestPayload, {
      signal,
      timeoutMs: env.GOSTUDIO_REQUEST_TIMEOUT_MS,
    })) {
      yield mapFalResponseSnapshot(snapshot, {
        conversationId: input.conversationId,
        projectId: input.projectId,
        prompt: input.prompt,
        modelId: effectiveModel.id,
        beforeImageUrl,
      });
    }
  } catch (err) {
    const classified = classifyFalAuthError(err);
    if (classified.state === "permission_denied") {
      yield {
        status: "error",
        phase: "permission_denied",
        modelUsed: effectiveModel.id,
        outputText: [
          `### fal Agent Permission Required (\`AGENT\` Preset)`,
          ``,
          classified.message,
          ``,
          `**Legitimate resolution steps:**`,
          `1. Sign in at \`https://fal.ai/agent\` to complete Agent Early Access onboarding, then re-check \`https://fal.ai/dashboard/keys\`.`,
          `2. If the \`AGENT\` preset is still unavailable on your account, contact \`support@fal.ai\` or apply at \`https://fal.ai/agent-access/claim\`, or email \`careers@email.gostudio.ai\` regarding the assignment.`,
          `3. Switch to **Local / Free Mode** (top bar or Settings) to continue developing and planning at **INR 0** with local Ollama and canvas tools.`,
        ].join("\n"),
        activities: [
          {
            id: "auth-denied",
            label: "fal Agent SDK Authorization",
            status: "failed",
            detail: classified.message,
          },
        ],
        artifacts: [],
        pendingInputs: [],
        activatedSkills: [],
        errorDetail: classified.message,
      };
      return;
    }
    throw err;
  }
}

export async function* answerAndResumeAgentStream(params: {
  responseId: string;
  inputRequestId: string;
  answer: AgentAnswer;
  conversationId: string;
  projectId: string;
  prompt: string;
  modelId: string;
  idempotencyKey?: string;
  signal?: AbortSignal;
}): AsyncGenerator<MappedAgentSnapshot> {
  const env = getServerEnv();
  const fal = getServerFalClient();

  const answered = await fal.agent.responses.answer(
    params.responseId,
    {
      input_request_id: params.inputRequestId,
      answer: params.answer,
    },
    {
      signal: params.signal,
      timeoutMs: env.GOSTUDIO_REQUEST_TIMEOUT_MS,
      idempotencyKey: params.idempotencyKey,
    }
  );

  yield mapFalResponseSnapshot(answered, {
    conversationId: params.conversationId,
    projectId: params.projectId,
    prompt: params.prompt,
    modelId: params.modelId,
  });

  if (answered.fal.phase !== "finished") {
    for await (const snapshot of fal.agent.responses.stream(params.responseId, {
      signal: params.signal,
      timeoutMs: env.GOSTUDIO_REQUEST_TIMEOUT_MS,
    })) {
      yield mapFalResponseSnapshot(snapshot, {
        conversationId: params.conversationId,
        projectId: params.projectId,
        prompt: params.prompt,
        modelId: params.modelId,
      });
    }
  }
}
