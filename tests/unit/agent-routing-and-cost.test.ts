import { describe, expect, it } from "vitest";
import { selectRecommendedModel } from "@/lib/catalog/models";
import { evaluateSpendGate, sumCommittedSpend } from "@/lib/cost/budget";
import { buildFalAgentRequest, mapFalResponseSnapshot } from "@/lib/fal/agent-service";

describe("Agent Model Routing & Request Mapping", () => {
  it("pins Auto and rejects unsupported or mismatched requests", () => {
    const base = { conversationId:"c", projectId:"p", modelId:"fal-agent/auto", prompt:"poster", modality:"auto" as const };
    expect(buildFalAgentRequest(base).fal?.generation_settings_overrides?.preferredModels).toEqual({"text-to-image":"fal-ai/flux/schnell"});
    for (const change of [{prompt:"generate video"}, {modelId:"unknown"}, {modelId:"openai/gpt-image-2/edit"},
      {modelId:"fal-ai/flux/dev",inputArtifactIds:["a"]}]) {
      expect(() => buildFalAgentRequest({...base,...change})).toThrow();
    }
  });

  it("routes prompts to appropriate specialized models", () => {
    expect(
      selectRecommendedModel({ prompt: "Remove background from this sneaker photo" }).id
    ).toBe("google/nano-banana-2.1/edit");

    expect(
      selectRecommendedModel({ prompt: "Upscale this portrait to 4K" }).id
    ).toBe("google/nano-banana-2.1/edit");

    expect(
      selectRecommendedModel({ prompt: "Create a 5s cinematic video clip of ocean waves" }).id
    ).toBe("fal-ai/kling-video/v2/master/text-to-video");

    expect(
      selectRecommendedModel({ prompt: "Generate a calm ambient music soundtrack" }).id
    ).toBe("fal-ai/stable-audio");

    expect(
      selectRecommendedModel({ prompt: "Convert this product photo into a 3D mesh" }).id
    ).toBe("fal-ai/triposr");
  });

  it("builds a valid @fal-ai/client AgentRequest with conversation context, URLs, and model overrides", () => {
    const req = buildFalAgentRequest({
      conversationId: "conv-1",
      falConversationId: "fal-conv-99",
      projectId: "proj-1",
      prompt: "Restyle this mug with warm studio lighting",
      modelId: "google/nano-banana-2.1/edit",
      modality: "image",
      aspectRatio: "16:9",
      referenceUrls: ["https://v3b.fal.media/files/mug.png"],
      inputArtifactIds: ["art-123"],
      skills: ["product-photography"],
    });

    expect(req.conversation).toBe("fal-conv-99");
    expect(Array.isArray(req.input)).toBe(true);
    if (Array.isArray(req.input)) {
      const content = req.input[0].content;
      expect(content).toEqual(
        expect.arrayContaining([
          { type: "input_text", text: "Restyle this mug with warm studio lighting" },
          { type: "input_image", image_url: "https://v3b.fal.media/files/mug.png" },
          { type: "fal.input_artifact", artifact_id: "art-123", revision: 1 },
        ])
      );
    }
    expect(req.fal?.generation_settings_overrides?.preferredModels?.["text-to-image"]).toBe(
      "google/nano-banana-2.1/edit"
    );
    expect(req.fal?.skills).toEqual(["product-photography"]);
  });

  it("maps fal AgentResponseView snapshots with artifacts, activities, and pending clarifications", () => {
    const mapped = mapFalResponseSnapshot(
      {
        id: "resp_1",
        status: "in_progress",
        output: [],
        error: null,
        usage: { cost: { currency: "USD", estimated: 0.04 } },
        output_text: "Pick an aspect ratio before I render.",
        artifacts: [
          {
            id: "art_1",
            type: "fal.artifact",
            kind: "media",
            media_type: "image",
            revision: 1,
            files: [
              {
                role: "output",
                url: "https://v3b.fal.media/files/out.png",
                mime_type: "image/png",
              },
            ],
          },
        ],
        final_artifacts: [],
        pending_inputs: [
          {
            id: "req_1",
            type: "fal.input_request",
            kind: "clarification",
            status: "pending",
            prompt: "Choose frame size",
            questions: [
              {
                id: "q_ratio",
                text: "Which aspect ratio?",
                multiple: false,
                allow_text: true,
                options: [
                  { id: "opt_16_9", label: "16:9 Widescreen" },
                  { id: "opt_1_1", label: "1:1 Square" },
                ],
              },
            ],
          },
        ],
        fal: {
          conversation_id: "conv_fal_1",
          phase: "waiting_for_input",
          sequence_number: 2,
          pending_input_ids: ["req_1"],
          final_artifact_ids: [],
          activities: [
            {
              id: "act_1",
              turn_id: "turn_1",
              kind: "tool",
              node: "planner",
              name: "select_model",
              label: "Selected FLUX.1 Dev",
              status: "completed",
              started_at: 1000,
            },
          ],
          activated_skills: ["editorial-lighting"],
        },
      },
      {
        conversationId: "conv-local",
        projectId: "proj-default",
        prompt: "Make a poster",
        modelId: "google/nano-banana-2.1/edit",
      }
    );

    expect(mapped.status).toBe("waiting_for_input");
    expect(mapped.falConversationId).toBe("conv_fal_1");
    expect(mapped.artifacts).toHaveLength(1);
    expect(mapped.artifacts[0].url).toBe("https://v3b.fal.media/files/out.png");
    expect(mapped.pendingInputs).toHaveLength(1);
    expect(mapped.pendingInputs[0].fields[0].options).toHaveLength(2);
    expect(mapped.activities[0].status).toBe("completed");
    expect(mapped.activatedSkills).toEqual(["editorial-lighting"]);
  });
});

describe("Cost Guardrails & Spend Ledger", () => {
  it("requires approval above threshold and blocks beyond session budget", () => {
    const gated = evaluateSpendGate({
      estimatedUsd: 0.35,
      unitDescription: "per clip",
      currentSessionSpendUsd: 1.0,
      policy: { maxSessionSpendUsd: 10, approvalThresholdUsd: 0.25 },
    });
    expect(gated.requiresApproval).toBe(true);
    expect(gated.exceedsSessionBudget).toBe(false);

    const blocked = evaluateSpendGate({
      estimatedUsd: 2.0,
      unitDescription: "per batch",
      currentSessionSpendUsd: 9.5,
      policy: { maxSessionSpendUsd: 10, approvalThresholdUsd: 0.25 },
      approvedByUser: true,
    });
    expect(blocked.exceedsSessionBudget).toBe(true);
  });

  it("ignores failed and cancelled records in committed spend", () => {
    const total = sumCommittedSpend([
      {
        id: "1",
        conversationId: "c1",
        modelId: "m1",
        modality: "image",
        estimatedUsd: 0.05,
        actualUsd: 0.04,
        createdAt: "",
        status: "charged",
      },
      {
        id: "2",
        conversationId: "c1",
        modelId: "m2",
        modality: "video",
        estimatedUsd: 0.35,
        createdAt: "",
        status: "cancelled",
      },
    ]);
    expect(total).toBe(0.04);
  });
});
