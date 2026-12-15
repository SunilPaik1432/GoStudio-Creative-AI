import { afterEach, describe, expect, it, vi } from "vitest";
import { classifyFalAuthError, inspectProviderAuthStatus } from "@/lib/fal/auth-status";
import { executeLocalAgentStream } from "@/lib/local/ollama-agent";
import * as falClientModule from "@/lib/fal/client";

describe("fal Agent Auth Status & 6-State Classification", () => {
  const origKey = process.env.FAL_KEY;

  afterEach(() => {
    process.env.FAL_KEY = origKey;
    vi.restoreAllMocks();
  });

  it("classifies AGENT preset errors as permission_denied and network errors as provider_unavailable", () => {
    const denied = classifyFalAuthError(
      new Error("This API key requires the AGENT preset permissions")
    );
    expect(denied.state).toBe("permission_denied");

    const network = classifyFalAuthError(new Error("ECONNREFUSED upstream"));
    expect(network.state).toBe("provider_unavailable");
  });

  it("reports unconfigured, configured_unverified, verified, and permission_denied accurately", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ models: [{ name: "qwen2.5:3b" }] }), { status: 200 }))
    );

    delete process.env.FAL_KEY;
    const unconf = await inspectProviderAuthStatus({ verifyRemote: false });
    expect(unconf.falAuthState).toBe("unconfigured");
    expect(unconf.localReady).toBe(true);
    expect(unconf.ollamaModels).toContain("qwen2.5:3b");

    process.env.FAL_KEY = ["dummy", "key", "for", "status", "check"].join("_");
    const unverified = await inspectProviderAuthStatus({ verifyRemote: false });
    expect(unverified.falAuthState).toBe("configured_unverified");

    vi.spyOn(falClientModule, "getServerFalClient").mockReturnValue({
      agent: {
        models: {
          listAgentModels: async () => [{ id: "fal-agent/auto", label: "Auto" }],
        },
      },
    } as never);
    const verified = await inspectProviderAuthStatus({ verifyRemote: true });
    expect(verified.falAuthState).toBe("verified");

    vi.spyOn(falClientModule, "getServerFalClient").mockReturnValue({
      agent: {
        models: {
          listAgentModels: async () => {
            throw new Error("This API key requires the AGENT preset permissions");
          },
        },
      },
    } as never);
    const denied = await inspectProviderAuthStatus({ verifyRemote: true });
    expect(denied.falAuthState).toBe("permission_denied");
  });
});

describe("Local / Free Mode Agent (Ollama + Fallback)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("falls back gracefully without fabricating media when Ollama is unreachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("ECONNREFUSED");
      })
    );

    const chunks = [];
    for await (const snap of executeLocalAgentStream({
      conversationId: "conv-1",
      prompt: "Create a coffee mug photo",
      modelId: "fal-agent/auto",
      modality: "image",
    })) {
      chunks.push(snap);
    }
    expect(chunks).toHaveLength(1);
    expect(chunks[0].status).toBe("completed");
    expect(chunks[0].artifacts).toHaveLength(0);
    expect(chunks[0].outputText).toContain("INR 0");
  });

  it("streams real tokens from Ollama when reachable", async () => {
    const encoder = new TextEncoder();
    const ndjson = [
      JSON.stringify({ message: { content: "Shot 1: " }, done: false }),
      JSON.stringify({ message: { content: "Warm morning light." }, done: true }),
    ].join("\n");

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL) => {
        if (String(url).includes("/api/tags")) {
          return new Response(JSON.stringify({ models: [{ name: "qwen2.5:3b" }] }), { status: 200 });
        }
        return new Response(
          new ReadableStream({
            start(c) {
              c.enqueue(encoder.encode(ndjson));
              c.close();
            },
          }),
          { status: 200 }
        );
      })
    );

    const chunks = [];
    for await (const snap of executeLocalAgentStream({
      conversationId: "conv-1",
      prompt: "Plan a ceramic espresso shoot",
      modelId: "fal-agent/auto",
      modality: "image",
    })) {
      chunks.push(snap);
    }

    const last = chunks[chunks.length - 1];
    expect(last.status).toBe("completed");
    expect(last.modelUsed).toBe("ollama/qwen2.5:3b");
    expect(last.outputText).toContain("Shot 1: Warm morning light.");
  });
});
