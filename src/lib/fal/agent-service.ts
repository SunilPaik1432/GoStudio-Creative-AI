import type { FalClient } from "@fal-ai/client";
import fs from "node:fs/promises";
import path from "node:path";

type AgentClient = FalClient["agent"];
type AgentRequest = Parameters<AgentClient["stream"]>[0];
type AgentResponseView = Awaited<ReturnType<AgentClient["run"]>>;
type AgentArtifact = AgentResponseView["artifacts"][number];
type AgentInputRequest = AgentResponseView["pending_inputs"][number];
type AgentActivity = NonNullable<AgentResponseView["fal"]["activities"]>[number];
type AgentInputContent = Exclude<AgentRequest["input"], string>[number]["content"][number];
type AgentGenerationTask = keyof NonNullable<
  NonNullable<NonNullable<AgentRequest["fal"]>["generation_settings_overrides"]>["preferredModels"]
>;
import { getModelById, imageIds } from "@/lib/catalog/models";
import { evaluateSpendGate, sumCommittedSpend } from "@/lib/cost/budget";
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
import { readStudioDb, updateStudioDb } from "@/lib/storage/persistence";

export interface AgentRunInput {
  conversationId: string;
  useAgent?: boolean;
  requestId?:string;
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

type RouteInput = Pick<AgentRunInput, "modality" | "modelId" | "prompt" | "attachments" | "referenceUrls" | "inputArtifactIds">;

function imagePreferences(input: RouteInput) {
  if (!["image","auto"].includes(input.modality) || input.attachments?.some(a => a.kind !== "image") ||
      (input.modality === "auto" && /\b(video|animation|animate|footage|reel|audio|music|speech|soundtrack|sfx|3d|mesh|glb)\b/i.test(input.prompt))) {
    throw new Error("Cloud video, audio and 3D require Version 2.");
  }
  const edit = Boolean(input.attachments?.length || input.referenceUrls?.length || input.inputArtifactIds?.length);
  const id = input.modelId === "fal-agent/auto" ? imageIds[edit ? 4 : 0] : input.modelId;
  const model = imageIds.find(m => m === id);
  if (!model) throw new Error("Model unavailable in Version 1.");
  if (model.endsWith("/edit") !== edit) throw new Error("Attach an image for editing and select an edit model or Auto.");
  return { "text-to-image": model } satisfies Partial<Record<AgentGenerationTask, string>>;
}

export function resolveImageModel(input: RouteInput) {
  return imagePreferences(input)["text-to-image"];
}

export async function reserveGeneration() {
  const cap = Number(process.env.REVIEWER_GENERATION_LIMIT ?? 5);
  if (!Number.isInteger(cap) || cap < 1 || cap > 100) throw new Error("Generation disabled.");
  const dir = path.join(getDataDir(), "generation-slots");
  await fs.mkdir(dir, { recursive: true });
  for (let n = 0; n < cap; n++) {
    try {
      await fs.writeFile(path.join(dir, String(n)), new Date().toISOString(), { flag: "wx" });
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
  throw new Error("Reviewer generation limit reached.");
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

  // This SDK version has one image task. The endpoint and input distinguish edits.
  const preferredModels = imagePreferences(input);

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
      accepted:req.accepted_answers,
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
    multiple:q.multiple,allowText:q.allow_text,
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

  for (const op of view.output ?? []) {
    if (op.type !== "fal.operation" || !op.progress) continue;
    const { completed, total, message } = op.progress;
    activities.push({
      id: op.id, label: op.name,
      status: op.status === "completed" ? "completed" :
        op.status === "failed" || op.status === "cancelled" ? "failed" : "in_progress",
      detail: [total ? completed + "/" + total : String(completed), message].filter(Boolean).join(" "),
    });
  }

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
    settledCostUsd: view.usage?.cost?.settled ?? undefined,
    errorDetail: view.error ? `${view.error.code}: ${view.error.message}` : undefined,
  };
}

/**
 * Evaluates cost guardrails & credential availability before calling fal Agent SDK,
 * then executes the selected cloud mode.
 */
export async function* executeAgentStream(
  input: AgentRunInput,
  signal?: AbortSignal
): AsyncGenerator<MappedAgentSnapshot> {
  const db = await readStudioDb();
  const env = getServerEnv();

  const endpoint = resolveImageModel(input);
  const effectiveModel = getModelById(endpoint);
  const currentSpend = sumCommittedSpend(db.spendLedger);
  const spendCheck = evaluateSpendGate({
    estimatedUsd: effectiveModel.estimatedUnitUsd,
    unitDescription: effectiveModel.unitLabel,
    currentSessionSpendUsd: currentSpend,
    policy: {
      maxSessionSpendUsd: Math.min(db.settings.maxSessionSpendUsd ?? Infinity, env.GOSTUDIO_MAX_SESSION_SPEND_USD),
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
        "3. Click **Retry** in the selected cloud mode.",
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

  const references = [...(input.referenceUrls ?? [])];
  const attachments = [...(input.attachments ?? [])];
  for (const id of input.inputArtifactIds ?? []) {
    const art = db.artifacts.find(a=>a.type==="image" && a.id===id);
    if(!art) throw new Error("The selected source image is no longer available.");
    if(art.url.startsWith("/api/uploads/")) {
      attachments.push({id,kind:"image",name:art.title,mimeType:art.mimeType??"image/png",
        source:"upload",sizeBytes:0,url:art.url});
    } else references.push(art.url);
  }
  if (references.some(url => !url.startsWith("https://") || !validateSafeReferenceUrl(url).valid)) {
    throw new Error("Select an available image or provide a public HTTPS image URL.");
  }
  const fal = getServerFalClient();
  if (input.useAgent) {
    await fal.agent.models.listAgentModels({ signal, timeoutMs: 6000 });
  }
  await reserveGeneration();

  // Promote any local staged uploads (/api/uploads/<name>) to fal.storage CDN before editing
  const promotedAttachments: MediaAttachment[] = [];
  for (const att of attachments) {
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

  const urls = [
    ...promotedAttachments.map(a => a.url),
    ...references,
  ];
  if (urls.some(url => !url.startsWith("https://") || !validateSafeReferenceUrl(url).valid)) {
    throw new Error("A valid HTTPS image or successful upload is required.");
  }
  if (input.useAgent) {
    const request = buildFalAgentRequest({
      ...input, attachments: promotedAttachments, referenceUrls: references,
      inputArtifactIds: [], reviewBeforeGenerating: true,
    });
    yield* streamRemote(input, { request }, signal);
    return;
  }
  const ratio = input.aspectRatio ?? "1:1";
  const size = {"1:1":"square_hd","16:9":"landscape_16_9","9:16":"portrait_16_9","4:3":"landscape_4_3"}[ratio];
  // Agent preferences cannot enforce an allowlist. Submit only the pinned endpoint.
  const result = await fal.subscribe(endpoint, {
    input: { prompt: input.prompt, num_images: 1,
      ...(urls.length ? { image_urls: urls } : {}),
      ...(endpoint.startsWith("google/") ? { aspect_ratio: ratio } :
        endpoint.startsWith("fal-ai/") ? { image_size: size } : {}),
    },
    abortSignal: signal,
  }).catch(() => { throw new Error("Image request failed. Check endpoint access and quota before retrying."); });
  const data = result.data as { images?: { url: string; content_type?: string; width?:number; height?:number }[] };
  const image = data.images?.[0];
  if (!image || !validateSafeReferenceUrl(image.url).valid) throw new Error("No usable image returned.");
  yield {
    status: "completed", phase: "finished", modelUsed: endpoint, outputText: "Generated studio image.",
    activities: [], pendingInputs: [], activatedSkills: [],
    artifacts: [{ id: crypto.randomUUID(), title: input.prompt.slice(0,80), type: "image",
      url: image.url, width:image.width,height:image.height, mimeType: image.content_type, beforeUrl: urls[0], prompt: input.prompt,
      modelId: endpoint, provider: "fal", createdAt: new Date().toISOString(),
      conversationId: input.conversationId, projectId: input.projectId }],
  };
}

type RemoteAction = { request: AgentRequest } | {
  id: string;
  reply?: Parameters<AgentClient["responses"]["answer"]>[1];
};

export function agentFailure(error: unknown) {
  const status = (error as { status?: number } | null)?.status;
  if (status === 401 || status === 403) return "Access denied. Verify the server key and fal AGENT permission.";
  return "Agent connection interrupted. Resume a saved response before starting another paid request.";
}

export async function* streamRemote(input: AgentRunInput, action: RemoteAction, signal?: AbortSignal) {
  const api = getServerFalClient().agent.responses;
  if (isPaidGenerationDisabled() && ("request" in action || action.reply)) {
    throw new Error("Paid generation disabled.");
  }
  const initial = "request" in action
    ? await api.create(action.request, { signal, idempotencyKey:input.requestId })
    : action.reply
      ? await api.answer(action.id, action.reply, { signal, idempotencyKey: action.reply.input_request_id })
      : await api.retrieve(action.id, { signal });
  const first = mapFalResponseSnapshot(initial, input);
  yield first;
  if (first.status !== "streaming") return;
  for await (const view of api.stream(initial.id, { signal, maxReconnects: 3 })) {
    const snapshot = mapFalResponseSnapshot(view, input);
    yield snapshot;
    if (snapshot.status !== "streaming") return;
  }
  throw new Error("Incomplete Agent stream.");
}

export async function checkpointAgent(conversationId: string, messageId: string, snapshot: MappedAgentSnapshot) {
  if (!snapshot.falResponseId) return;
  await updateStudioDb(current => {
    const c = current.conversations.find(item => item.id === conversationId);
    const m = c?.messages.find(item => item.id === messageId);
    if (!c || !m) return;
    c.falConversationId = snapshot.falConversationId ?? c.falConversationId;
    m.falResponseId = snapshot.falResponseId;
    m.content = snapshot.outputText;
    m.phase = snapshot.phase;
    m.activities = snapshot.activities;
    m.status = "streaming";
    m.pendingInputs = [];
  });
}
