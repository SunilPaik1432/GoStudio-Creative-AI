// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getAuthStatus } from "@/app/api/fal/auth-status/route";
import { GET as getCapabilities } from "@/app/api/fal/capabilities/route";
import { POST as validateUrlPost } from "@/app/api/validate-url/route";
import { POST as createProjectPost } from "@/app/api/projects/route";
import {
  POST as createConversationPost,
  PATCH as patchConversation,
  DELETE as deleteConversation,
} from "@/app/api/conversations/route";
import { POST as agentStreamPost } from "@/app/api/agent/stream/route";
import { POST as agentAnswerPost } from "@/app/api/agent/answer/route";
import { POST as agentCancelPost } from "@/app/api/agent/cancel/route";
import { POST as uploadPost } from "@/app/api/uploads/route";
import { GET as getUploadedFile } from "@/app/api/uploads/[id]/route";
import { POST as resetSpendPost } from "@/app/api/studio/reset-spend/route";
import { PATCH as patchSettings } from "@/app/api/settings/route";
import { GET as getStudio } from "@/app/api/studio/route";
import { getGlobalRateLimiter } from "@/lib/security/rate-limit";
import * as falClientModule from "@/lib/fal/client";

describe("Integration: Studio API Routes (Mocked/Local Storage)", () => {
  let tempDir: string;
  const origKey = process.env.FAL_KEY;
  const origDataDir = process.env.GOSTUDIO_DATA_DIR;
  const origDisablePaid = process.env.GOSTUDIO_DISABLE_PAID_GENERATION;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "gostudio-test-"));
    process.env.GOSTUDIO_DATA_DIR = tempDir;
    delete process.env.FAL_KEY;
    delete process.env.GOSTUDIO_DISABLE_PAID_GENERATION;
    getGlobalRateLimiter().reset();
  });

  afterEach(async () => {
    process.env.FAL_KEY = origKey;
    process.env.GOSTUDIO_DATA_DIR = origDataDir;
    process.env.GOSTUDIO_DISABLE_PAID_GENERATION = origDisablePaid;
    vi.restoreAllMocks();
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("GET /api/health & /api/fal/capabilities report unconfigured mode cleanly without secrets", async () => {
    const res = await getHealth(new Request("http://localhost/api/health"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.falConfigured).toBe(false);
    expect(body.mode).toBe("unconfigured");

    const capRes = await getCapabilities();
    expect(capRes.status).toBe(200);
    const capBody = await capRes.json();
    expect(capBody.falConfigured).toBe(false);
    expect(capBody.source).toBe("local-catalog");
  });

  it("POST /api/validate-url rejects SSRF targets and accepts safe HTTPS URLs", async () => {
    const badRes = await validateUrlPost(
      new Request("http://localhost/api/validate-url", {
        method: "POST",
        body: JSON.stringify({ url: "http://169.254.169.254/latest/meta-data" }),
      })
    );
    expect(badRes.status).toBe(400);

    const okRes = await validateUrlPost(
      new Request("http://localhost/api/validate-url", {
        method: "POST",
        body: JSON.stringify({ url: "https://v3b.fal.media/files/sample.png" }),
      })
    );
    expect(okRes.status).toBe(200);
  });

  it("persists projects, conversations (create/rename/delete), and settings", async () => {
    const projRes = await createProjectPost(
      new Request("http://localhost/api/projects", {
        method: "POST",
        body: JSON.stringify({ name: "Brand Campaign", description: "Q4 assets" }),
      })
    );
    expect(projRes.status).toBe(201);
    const { project } = await projRes.json();

    const convRes = await createConversationPost(
      new Request("http://localhost/api/conversations", {
        method: "POST",
        body: JSON.stringify({ projectId: project.id, title: "Hero Banner" }),
      })
    );
    expect(convRes.status).toBe(201);
    const { conversation } = await convRes.json();

    const patchRes = await patchConversation(
      new Request("http://localhost/api/conversations", {
        method: "PATCH",
        body: JSON.stringify({ id: conversation.id, title: "Updated Hero Banner" }),
      })
    );
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.conversation.title).toBe("Updated Hero Banner");

    const settingsRes = await patchSettings(
      new Request("http://localhost/api/settings", {
        method: "PATCH",
        body: JSON.stringify({ theme: "aurora", maxSessionSpendUsd: 25 }),
      })
    );
    expect(settingsRes.status).toBe(200);

    const delRes = await deleteConversation(
      new Request("http://localhost/api/conversations", {
        method: "DELETE",
        body: JSON.stringify({ id: conversation.id }),
      })
    );
    expect(delRes.status).toBe(200);
  });

  it("enforces sliding-window rate limits with 429 and Retry-After", async () => {
    for (let i = 0; i < 12; i++) {
      const ok = await agentStreamPost(
        new Request("http://localhost/api/agent/stream", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.10" },
          body: JSON.stringify({ conversationId: "conv-welcome", prompt: `Ping ${i}` }),
        })
      );
      expect(ok.status).toBe(200);
    }

    const blocked = await agentStreamPost(
      new Request("http://localhost/api/agent/stream", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.10" },
        body: JSON.stringify({ conversationId: "conv-welcome", prompt: "Ping 13" }),
      })
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });

  it("POST /api/uploads validates PNG magic bytes, serves uploaded file safely, and blocks traversal", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const validForm = new FormData();
    validForm.append("file", new File([pngBytes], "test.png", { type: "image/png" }));

    const okRes = await uploadPost(
      new Request("http://localhost/api/uploads", { method: "POST", body: validForm })
    );
    expect(okRes.status).toBe(201);
    const okBody = await okRes.json();
    expect(okBody.attachment.kind).toBe("image");

    const fileId = decodeURIComponent(okBody.attachment.url.split("/").pop());
    const serveRes = await getUploadedFile(new Request("http://localhost/api/uploads/" + fileId), {
      params: Promise.resolve({ id: fileId }),
    });
    expect(serveRes.status).toBe(200);
    expect(serveRes.headers.get("Content-Type")).toBe("image/png");

    const traversalRes = await getUploadedFile(
      new Request("http://localhost/api/uploads/..%2F..%2Fetc%2Fpasswd"),
      { params: Promise.resolve({ id: "../../etc/passwd" }) }
    );
    expect(traversalRes.status).toBe(400);

    const spoofForm = new FormData();
    spoofForm.append("file", new File(["<script>alert(1)</script>"], "evil.png", { type: "image/png" }));
    const badRes = await uploadPost(
      new Request("http://localhost/api/uploads", { method: "POST", body: spoofForm })
    );
    expect(badRes.status).toBe(400);
  });

  it("triggers local cost approval gate for expensive models and completes after approval (mocked SDK)", async () => {
    process.env.FAL_KEY = ["test", "mocked", "agent", "key", "123456"].join("_");

    const mockFalClient = {
      storage: {
        upload: vi.fn(async () => "https://v3b.fal.media/files/promoted-upload.png"),
      },
      agent: {
        stream: async function* () {
          yield {
            id: "resp_video_1",
            status: "completed",
            output: [],
            error: null,
            usage: { cost: { currency: "USD", settled: 0.35 } },
            output_text: "Rendered 5s Kling clip.",
            artifacts: [
              {
                id: "art_vid_1",
                type: "fal.artifact",
                kind: "media",
                media_type: "video",
                revision: 1,
                files: [
                  {
                    role: "output",
                    url: "https://v3b.fal.media/files/clip.mp4",
                    mime_type: "video/mp4",
                  },
                ],
              },
            ],
            final_artifacts: [],
            pending_inputs: [],
            fal: {
              conversation_id: "fal_conv_vid",
              phase: "finished",
              sequence_number: 1,
              pending_input_ids: [],
              final_artifact_ids: ["art_vid_1"],
              activities: [],
            },
          };
        },
        responses: {
          cancel: vi.fn(async () => ({ status: "cancelled" })),
        },
      },
    };
    vi.spyOn(falClientModule, "getServerFalClient").mockReturnValue(mockFalClient as never);

    // 1. Expensive model ($0.35 >= $0.25 threshold) pauses at local cost approval checkpoint
    const gatedRes = await agentStreamPost(
      new Request("http://localhost/api/agent/stream", {
        method: "POST",
        body: JSON.stringify({
          conversationId: "conv-welcome",
          providerMode: "fal",
          prompt: "Generate a 5s cinematic mountain drone video",
          modelId: "fal-ai/kling-video/v2/master/text-to-video",
          modality: "video",
        }),
      })
    );
    const gatedNdjson = await gatedRes.text();
    expect(gatedNdjson).toContain("local-approval-");

    const lines = gatedNdjson.trim().split("\n").map((l) => JSON.parse(l));
    const initEvent = lines[0] as { assistantMessageId: string };
    const snapEvent = lines[1] as {
      snapshot: { pendingInputs: Array<{ inputRequestId: string; responseId: string }> };
    };
    const pending = snapEvent.snapshot.pendingInputs[0];

    // 2. Approving executes the mocked fal.agent.stream() and generates the video
    const approveRes = await agentAnswerPost(
      new Request("http://localhost/api/agent/answer", {
        method: "POST",
        body: JSON.stringify({
          conversationId: "conv-welcome",
          assistantMessageId: initEvent.assistantMessageId,
          responseId: pending.responseId,
          inputRequestId: pending.inputRequestId,
          kind: "approval",
          decision: "approve",
        }),
      })
    );
    const approveNdjson = await approveRes.text();
    expect(approveNdjson).toContain("https://v3b.fal.media/files/clip.mp4");

    // 3. Cancel endpoint calls fal.agent.responses.cancel
    const cancelRes = await agentCancelPost(
      new Request("http://localhost/api/agent/cancel", {
        method: "POST",
        body: JSON.stringify({ responseId: "resp_video_1" }),
      })
    );
    expect(cancelRes.status).toBe(200);
    expect(mockFalClient.agent.responses.cancel).toHaveBeenCalledWith("resp_video_1");

    // 4. Reset spend clears ledger
    await resetSpendPost();
    const studioRes = await getStudio();
    const studioJson = await studioRes.json();
    expect(studioJson.spendLedger).toHaveLength(0);
  });

  it("streams mocked fal.agent.stream() responses, promotes local uploads, and resumes via /api/agent/answer", async () => {
    process.env.FAL_KEY = ["test", "mocked", "agent", "key", "123456"].join("_");

    // Stage a local PNG upload before FAL_KEY upload promotion
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    delete process.env.FAL_KEY;
    const validForm = new FormData();
    validForm.append("file", new File([pngBytes], "mug.png", { type: "image/png" }));
    const upRes = await uploadPost(
      new Request("http://localhost/api/uploads", { method: "POST", body: validForm })
    );
    const { attachment } = await upRes.json();
    expect(attachment.uploadedToFal).toBe(false);

    process.env.FAL_KEY = ["test", "mocked", "agent", "key", "123456"].join("_");

    const waitingSnapshot = {
      id: "resp_mock_1",
      status: "in_progress",
      output: [],
      error: null,
      usage: null,
      output_text: "Select aspect ratio",
      artifacts: [],
      final_artifacts: [],
      pending_inputs: [
        {
          id: "req_mock_1",
          type: "fal.input_request",
          kind: "clarification",
          status: "pending",
          prompt: "Aspect ratio?",
          questions: [
            {
              id: "q1",
              text: "Aspect ratio",
              multiple: false,
              allow_text: false,
              options: [{ id: "opt_16_9", label: "16:9" }],
            },
          ],
        },
      ],
      fal: {
        conversation_id: "fal_conv_mock",
        phase: "waiting_for_input",
        sequence_number: 1,
        pending_input_ids: ["req_mock_1"],
        final_artifact_ids: [],
        activities: [],
      },
    };

    const completedSnapshot = {
      ...waitingSnapshot,
      status: "completed",
      output_text: "Generated studio image.",
      pending_inputs: [],
      artifacts: [
        {
          id: "art_mock_1",
          type: "fal.artifact",
          kind: "media",
          media_type: "image",
          revision: 1,
          files: [
            {
              role: "output",
              url: "https://v3b.fal.media/files/mock-result.png",
              mime_type: "image/png",
            },
          ],
        },
      ],
      fal: {
        ...waitingSnapshot.fal,
        phase: "finished",
        sequence_number: 2,
        pending_input_ids: [],
        final_artifact_ids: ["art_mock_1"],
      },
    };

    const storageUploadMock = vi.fn(async () => "https://v3b.fal.media/files/mug-promoted.png");
    const mockFalClient = {
      storage: { upload: storageUploadMock },
      agent: {
        stream: async function* () {
          yield waitingSnapshot;
        },
        responses: {
          answer: async () => ({
            ...waitingSnapshot,
            fal: { ...waitingSnapshot.fal, phase: "running" },
          }),
          stream: async function* () {
            yield completedSnapshot;
          },
        },
      },
    };

    vi.spyOn(falClientModule, "getServerFalClient").mockReturnValue(mockFalClient as never);

    const streamRes = await agentStreamPost(
      new Request("http://localhost/api/agent/stream", {
        method: "POST",
        body: JSON.stringify({
          conversationId: "conv-welcome",
          providerMode: "fal",
          prompt: "Restyle attached mug photo",
          modelId: "fal-ai/flux/dev",
          modality: "image",
          attachments: [attachment],
        }),
      })
    );
    expect(streamRes.status).toBe(200);
    const ndjson = await streamRes.text();
    expect(storageUploadMock).toHaveBeenCalledTimes(1);
    expect(ndjson).toContain("resp_mock_1");
    expect(ndjson).toContain("waiting_for_input");

    const initLine = JSON.parse(ndjson.trim().split("\n")[0]) as { assistantMessageId: string };
    const answerRes = await agentAnswerPost(
      new Request("http://localhost/api/agent/answer", {
        method: "POST",
        body: JSON.stringify({
          conversationId: "conv-welcome",
          assistantMessageId: initLine.assistantMessageId,
          responseId: "resp_mock_1",
          inputRequestId: "req_mock_1",
          kind: "answers",
          answers: [{ question_id: "q1", selected_option_ids: ["opt_16_9"] }],
        }),
      })
    );
    expect(answerRes.status).toBe(200);
    const answerNdjson = await answerRes.text();
    expect(answerNdjson).toContain("https://v3b.fal.media/files/mock-result.png");
    expect(answerNdjson).toContain("Generated studio image.");
  });

  it("GET /api/fal/auth-status classifies missing AGENT preset cleanly without leaking secrets", async () => {
    process.env.FAL_KEY = ["dummy", "key", "missing", "agent", "preset"].join("_");
    vi.spyOn(falClientModule, "getServerFalClient").mockReturnValue({
      agent: {
        models: {
          listAgentModels: async () => {
            throw new Error("This API key requires the AGENT preset permissions");
          },
        },
      },
    } as never);

    const res = await getAuthStatus();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.falAuthState).toBe("permission_denied");
    expect(JSON.stringify(json)).not.toContain("dummy_key_missing");
  });

  it("blocks paid fal generation when GOSTUDIO_DISABLE_PAID_GENERATION=true", async () => {
    process.env.FAL_KEY = ["dummy", "key", "paid", "blocked", "123"].join("_");
    process.env.GOSTUDIO_DISABLE_PAID_GENERATION = "true";

    const res = await agentStreamPost(
      new Request("http://localhost/api/agent/stream", {
        method: "POST",
        body: JSON.stringify({
          conversationId: "conv-welcome",
          providerMode: "fal",
          prompt: "Generate a studio image",
          modelId: "fal-ai/flux/schnell",
          modality: "image",
        }),
      })
    );
    expect(res.status).toBe(200);
    const ndjson = await res.text();
    expect(ndjson).toContain("paid_generation_disabled");
    expect(ndjson).toContain("GOSTUDIO_DISABLE_PAID_GENERATION=true");
  });
});
