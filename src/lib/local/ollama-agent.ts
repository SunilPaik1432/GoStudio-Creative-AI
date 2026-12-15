import { selectRecommendedModel } from "@/lib/catalog/models";
import { probeLocalOllama } from "@/lib/fal/auth-status";
import type {
  ChatMessage,
  CreativeModality,
  MediaAttachment,
} from "@/lib/types/studio";
import type { MappedAgentSnapshot } from "@/lib/fal/agent-service";

const DEFAULT_OLLAMA_URL = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";

const CREATIVE_DIRECTOR_SYSTEM_PROMPT = `You are GoStudio Creative AI running in Local / Free Mode (powered by Ollama at INR 0).
Help the user plan, refine, and execute creative image, video, audio, and 3D production workflows:
1. Write crisp, production-grade prompts, lighting/camera directions, and multi-step shot breakdowns.
2. Recommend the best fal model (e.g., FLUX.1 Schnell/Dev/Pro, BiRefNet, Clarity Upscaler, Kling Video, Google Veo, Stable Audio, TripoSR) and aspect ratio.
3. Ask 1–2 concise clarifying questions if the brief is underspecified.
4. IMPORTANT HONESTY RULE: You are a local text/planning LLM — NEVER claim you generated an image/video file or invent fake image URLs. State clearly when local canvas tools in Image Studio / Video Studio can handle edits/filters/frame capture at INR 0, or when cloud pixel synthesis requires fal Agent SDK Mode with an AGENT-preset key.`;

export interface LocalAgentInput {
  conversationId: string;
  prompt: string;
  modelId: string;
  ollamaModel?: string;
  modality: CreativeModality;
  aspectRatio?: string;
  attachments?: MediaAttachment[];
  referenceUrls?: string[];
  history?: ChatMessage[];
}

/**
 * Streams a real local LLM creative director response from Ollama (INR 0)
 * when running in Local / Free Mode, with graceful deterministic fallback if Ollama is offline.
 */
export async function* executeLocalAgentStream(
  input: LocalAgentInput,
  signal?: AbortSignal
): AsyncGenerator<MappedAgentSnapshot> {
  const recommended = selectRecommendedModel({
    prompt: input.prompt,
    requestedModality: input.modality,
    hasImageAttachment: input.attachments?.some((a) => a.kind === "image"),
    hasVideoAttachment: input.attachments?.some((a) => a.kind === "video"),
  });

  const probe = await probeLocalOllama();
  const chosenLocalModel =
    input.ollamaModel && probe.models.includes(input.ollamaModel)
      ? input.ollamaModel
      : probe.models.includes("qwen2.5:3b")
        ? "qwen2.5:3b"
        : probe.models[0];

  if (!probe.reachable || !chosenLocalModel) {
    yield {
      status: "completed",
      phase: "local_plan_ready",
      modelUsed: `local/planner (${recommended.id} recommended)`,
      outputText: [
        `### Local / Free Mode — Creative Plan Ready (INR 0)`,
        ``,
        `- **Target Modality:** \`${input.modality}\` (${input.aspectRatio ?? "16:9"})`,
        `- **Recommended fal Model (when live key active):** **${recommended.name}** (\`${recommended.id}\`, est. ~$${recommended.estimatedUnitUsd.toFixed(3)})`,
        `- **Attachments Validated:** ${input.attachments?.length ?? 0} file(s), ${input.referenceUrls?.length ?? 0} HTTPS URL(s)`,
        ``,
        `**Note:** Local Ollama (\`127.0.0.1:11434\`) was not detected in this runtime, and no local pixel diffusion model was executed. Start \`ollama serve\` locally for live free LLM creative planning, or use **Image Studio** / **Video Studio** client-side canvas tools (filters, adjustments, before/after comparison, and frame capture) at **INR 0**.`,
      ].join("\n"),
      activities: [
        {
          id: "local-route",
          label: `Planned local workflow & fal route (${recommended.name})`,
          status: "completed",
          detail: "Zero-cost pre-flight validation and prompt structuring completed.",
          modelId: recommended.id,
        },
      ],
      artifacts: [],
      pendingInputs: [],
      activatedSkills: [],
    };
    return;
  }

  yield {
    status: "streaming",
    phase: "local_reasoning",
    modelUsed: `ollama/${chosenLocalModel}`,
    outputText: "",
    activities: [
      {
        id: "ollama-init",
        label: `Local Creative Agent (${chosenLocalModel} • INR 0)`,
        status: "in_progress",
        detail: `Recommended cloud target: ${recommended.name} (${recommended.id})`,
        modelId: chosenLocalModel,
      },
    ],
    artifacts: [],
    pendingInputs: [],
    activatedSkills: [],
  };

  const recentHistory = (input.history ?? [])
    .slice(-6)
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));

  const contextNotes: string[] = [];
  if (input.attachments?.length) {
    contextNotes.push(
      `User attached media: ${input.attachments.map((a) => `${a.name} (${a.kind})`).join(", ")}.`
    );
  }
  if (input.referenceUrls?.length) {
    contextNotes.push(`User supplied reference URLs: ${input.referenceUrls.join(", ")}.`);
  }
  contextNotes.push(
    `Preferred modality: ${input.modality}. Aspect ratio: ${input.aspectRatio ?? "16:9"}. Suggested fal model: ${recommended.name} (${recommended.id}).`
  );

  const messages = [
    { role: "system", content: CREATIVE_DIRECTOR_SYSTEM_PROMPT },
    ...recentHistory,
    {
      role: "user",
      content: `${input.prompt}\n\n[Studio Context: ${contextNotes.join(" ")}]`,
    },
  ];

  const res = await fetch(`${DEFAULT_OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      model: chosenLocalModel,
      messages,
      stream: true,
      think: false,
    }),
  });

  if (!res.ok || !res.body) {
    throw new Error(`Local Ollama returned status ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let accumulated = "";
  let lastEmitAt = 0;

  let emittedCompleted = false;

  const processLine = (line: string): MappedAgentSnapshot | null => {
    if (!line.trim()) return null;
    try {
      const chunk = JSON.parse(line) as {
        message?: { content?: string };
        done?: boolean;
      };
      if (chunk.message?.content) {
        accumulated += chunk.message.content;
      }
      const now = Date.now();
      if (now - lastEmitAt > 65 || chunk.done) {
        lastEmitAt = now;
        if (chunk.done) emittedCompleted = true;
        return {
          status: chunk.done ? "completed" : "streaming",
          phase: chunk.done ? "finished" : "local_reasoning",
          modelUsed: `ollama/${chosenLocalModel}`,
          outputText: accumulated,
          activities: [
            {
              id: "ollama-init",
              label: `Local Creative Agent (${chosenLocalModel} • INR 0)`,
              status: chunk.done ? "completed" : "in_progress",
              detail: `Planned prompt & model route (${recommended.name}) — $0.00 spent`,
              modelId: chosenLocalModel,
            },
          ],
          artifacts: [],
          pendingInputs: [],
          activatedSkills: [],
        };
      }
    } catch {
      // Ignore partial line
    }
    return null;
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const snap = processLine(line);
      if (snap) yield snap;
    }
  }

  if (buffer.trim()) {
    const tailSnap = processLine(buffer);
    if (tailSnap) yield tailSnap;
  }

  if (!emittedCompleted) {
    yield {
      status: "completed",
      phase: "finished",
      modelUsed: `ollama/${chosenLocalModel}`,
      outputText: accumulated,
      activities: [
        {
          id: "ollama-init",
          label: `Local Creative Agent (${chosenLocalModel} • INR 0)`,
          status: "completed",
          detail: `Planned prompt & model route (${recommended.name}) — $0.00 spent`,
          modelId: chosenLocalModel,
        },
      ],
      artifacts: [],
      pendingInputs: [],
      activatedSkills: [],
    };
  }
}
