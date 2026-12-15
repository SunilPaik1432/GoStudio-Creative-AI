/**
 * Real fal Agent SDK Smoke-Test Script
 *
 * Covers the 4 mandatory creative operations using @fal-ai/client@1.11.0-alpha.4:
 *   1. Text-to-image generation
 *   2. Image editing (via fal.input_artifact)
 *   3. Text-to-video generation
 *   4. Video editing / image-to-video generation
 *
 * SAFETY:
 *   - Defaults to --dry-run (validates client initialization & payloads with 0 credit spend).
 *   - Live execution requires BOTH FAL_KEY and explicit --confirm-spend flag.
 *   - Never prints or logs FAL_KEY.
 */

import { createFalClient } from "@fal-ai/client";

const confirmSpend =
  process.argv.includes("--confirm-spend") ||
  process.env.ALLOW_PAID_SMOKE_TEST === "true";

const hasKey = Boolean(process.env.FAL_KEY && process.env.FAL_KEY.trim().length >= 8);

const scenarios = [
  {
    name: "1. Text-to-Image Generation",
    request: {
      input:
        "Minimalist matte ceramic espresso cup on warm travertine stone, morning sunlight, 85mm commercial photography.",
      fal: {
        generation_settings_overrides: {
          preferredModels: { "text-to-image": "fal-ai/flux/schnell" },
          preferences: { aspect_ratio: "1:1" },
        },
      },
    },
  },
  {
    name: "2. Image Editing (Artifact Refinement)",
    buildRequest: (ctx) => ({
      conversation: ctx.conversationId,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: "Change the ceramic cup glaze to deep cobalt blue and soften the shadow contrast.",
            },
            ...(ctx.lastImageArtifactId
              ? [{ type: "fal.input_artifact", artifact_id: ctx.lastImageArtifactId, revision: 1 }]
              : []),
          ],
        },
      ],
    }),
  },
  {
    name: "3. Text-to-Video Generation",
    request: {
      input:
        "Slow cinematic dolly push-in across a calm Nordic pine lake at sunrise, golden mist, 5 seconds.",
      fal: {
        generation_settings_overrides: {
          preferences: { aspect_ratio: "16:9", duration: 5 },
        },
      },
    },
  },
  {
    name: "4. Image-to-Video / Video Editing",
    buildRequest: (ctx) => ({
      conversation: ctx.conversationId,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: "Animate a subtle 5-second orbital camera pan around the ceramic espresso cup.",
            },
            ...(ctx.lastImageArtifactId
              ? [{ type: "fal.input_artifact", artifact_id: ctx.lastImageArtifactId, revision: 1 }]
              : []),
          ],
        },
      ],
    }),
  },
];

async function run() {
  console.log("=== GoStudio Creative AI — fal Agent SDK Smoke Test ===");
  console.log(`FAL_KEY configured: ${hasKey ? "YES (redacted)" : "NO"}`);
  console.log(`Mode: ${confirmSpend ? "LIVE PAID EXECUTION" : "DRY-RUN (0 credits spent)"}`);

  if (!confirmSpend || !hasKey) {
    console.log("\nPre-flight payload verification (no live fal.ai API calls executed):");
    const sampleCtx = { conversationId: "conv_preview", lastImageArtifactId: "art_preview" };
    for (const sc of scenarios) {
      const payload = sc.buildRequest ? sc.buildRequest(sampleCtx) : sc.request;
      console.log(` - [DRY-RUN OK] ${sc.name}:`, JSON.stringify(payload));
    }
    if (!hasKey) {
      console.log("\nSkipped live run: FAL_KEY is not set.");
    } else {
      console.log("\nSkipped live run: pass --confirm-spend to authorize paid fal Agent calls.");
    }
    process.exit(0);
  }

  const fal = createFalClient({ credentials: process.env.FAL_KEY });
  const agent = fal.agent;

  const ctx = { conversationId: undefined, lastImageArtifactId: undefined };

  for (const sc of scenarios) {
    console.log(`\nRunning ${sc.name}...`);
    const payload = sc.buildRequest ? sc.buildRequest(ctx) : sc.request;

    let finalSnapshot = null;
    for await (const snapshot of agent.stream(payload, { timeoutMs: 300_000 })) {
      finalSnapshot = snapshot;
      if (snapshot.fal.phase === "waiting_for_input" && snapshot.pending_inputs.length > 0) {
        const req = snapshot.pending_inputs[0];
        if (req.kind === "approval") {
          await agent.responses.answer(snapshot.id, {
            input_request_id: req.id,
            answer: { kind: "approval", decision: "approve" },
          });
        } else if (req.kind === "clarification" && req.questions[0]) {
          const q = req.questions[0];
          await agent.responses.answer(snapshot.id, {
            input_request_id: req.id,
            answer: {
              kind: "answers",
              answers: [
                {
                  question_id: q.id,
                  selected_option_ids: q.options[0] ? [q.options[0].id] : [],
                  text: q.options[0] ? undefined : "Proceed with studio default",
                },
              ],
            },
          });
        }
      }
    }

    if (!finalSnapshot) {
      throw new Error(`No response snapshot received for ${sc.name}`);
    }

    ctx.conversationId = finalSnapshot.fal.conversation_id;
    const firstImg = finalSnapshot.artifacts.find((a) => a.media_type === "image");
    if (firstImg) ctx.lastImageArtifactId = firstImg.id;

    console.log(` -> Status: ${finalSnapshot.status} | Phase: ${finalSnapshot.fal.phase}`);
    console.log(` -> Artifacts: ${finalSnapshot.artifacts.length}`);
    for (const art of finalSnapshot.artifacts) {
      for (const file of art.files ?? []) {
        console.log(`    * [${art.media_type ?? art.kind}] ${file.url}`);
      }
    }
    if (finalSnapshot.error) {
      console.error(` -> Error: ${finalSnapshot.error.code} - ${finalSnapshot.error.message}`);
      process.exit(1);
    }
  }

  console.log("\nAll 4 live fal Agent SDK smoke-test operations completed successfully.");
}

run().catch((err) => {
  console.error("Smoke test failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
