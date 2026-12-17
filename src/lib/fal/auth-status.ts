import { createHash } from "node:crypto";
import { getServerFalClient } from "@/lib/fal/client";
import { hasFalKey } from "@/lib/security/env";
import type { FalAuthState, ProviderAuthSnapshot } from "@/lib/types/studio";

const DEFAULT_OLLAMA_URL = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";

export async function probeLocalOllama(): Promise<{
  reachable: boolean;
  models: string[];
}> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${DEFAULT_OLLAMA_URL}/api/tags`, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) return { reachable: false, models: [] };
    const data = (await res.json()) as { models?: Array<{ name: string }> };
    const models = (data.models ?? [])
      .map((m) => m.name)
      .filter((name) => !name.includes("embed"));
    return { reachable: true, models };
  } catch {
    return { reachable: false, models: [] };
  }
}

export function classifyFalAuthError(err: unknown): {
  state: FalAuthState;
  message: string;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: number }).status)
      : undefined;

  if (
    /AGENT preset/i.test(raw) ||
    /permission/i.test(raw) ||
    status === 401 ||
    status === 403
  ) {
    return {
      state: "permission_denied",
      message:
        "Configured FAL_KEY lacks the required AGENT preset permission. Sign in at fal.ai/agent to activate Agent Early Access or contact support@fal.ai / careers@email.gostudio.ai.",
    };
  }

  return {
    state: "provider_unavailable",
    message: "Unable to reach fal Agent. Check connectivity and retry.",
  };
}

let cachedVerification: {
  fingerprint: string;
  checkedAtMs: number;
  state: FalAuthState;
  message: string;
} | null = null;

/**
 * Inspects authentication & local provider availability without spending credits.
 * When verifyRemote=true and FAL_KEY is configured, calls read-only listAgentModels().
 */
export async function inspectProviderAuthStatus(options?: {
  verifyRemote?: boolean;
}): Promise<ProviderAuthSnapshot> {
  const ollama = await probeLocalOllama();
  const configured = hasFalKey();
  const fingerprint = createHash("sha256").update(process.env.FAL_KEY ?? "").digest("hex");

  if (!configured) {
    cachedVerification = null;
    return {
      falAuthState: "unconfigured",
      falMessage: "FAL_KEY is not configured. Use Local / Free Mode or add an AGENT-preset FAL_KEY in .env.local.",
      localReady: ollama.reachable,
      ollamaReachable: ollama.reachable,
      ollamaModels: ollama.models,
      checkedAt: new Date().toISOString(),
    };
  }

  if (!options?.verifyRemote) {
    if (cachedVerification?.fingerprint === fingerprint && Date.now() - cachedVerification.checkedAtMs < 60_000) {
      return {
        falAuthState: cachedVerification.state,
        falMessage: cachedVerification.message,
        localReady: ollama.reachable,
        ollamaReachable: ollama.reachable,
        ollamaModels: ollama.models,
        checkedAt: new Date(cachedVerification.checkedAtMs).toISOString(),
      };
    }

    return {
      falAuthState: "configured_unverified",
      falMessage: "FAL_KEY is configured on server (unverified). Click Verify Key to check AGENT preset permissions without spending credits.",
      localReady: ollama.reachable,
      ollamaReachable: ollama.reachable,
      ollamaModels: ollama.models,
      checkedAt: new Date().toISOString(),
    };
  }

  try {
    const fal = getServerFalClient();
    await fal.agent.models.listAgentModels({ timeoutMs: 6000 });
    cachedVerification = {
      fingerprint, checkedAtMs: Date.now(),
      state: "verified",
      message: "FAL_KEY authenticated with fal Agent SDK permissions.",
    };
  } catch (err) {
    const classified = classifyFalAuthError(err);
    cachedVerification = {
      fingerprint, checkedAtMs: Date.now(),
      state: classified.state,
      message: classified.message,
    };
  }

  return {
    falAuthState: cachedVerification.state,
    falMessage: cachedVerification.message,
    localReady: ollama.reachable,
    ollamaReachable: ollama.reachable,
    ollamaModels: ollama.models,
    checkedAt: new Date(cachedVerification.checkedAtMs).toISOString(),
  };
}
