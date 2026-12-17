import { createHash } from "node:crypto";
import { createFalClient, type FalClient } from "@fal-ai/client";
import { getServerEnv, hasFalKey } from "@/lib/security/env";

let cachedClient: FalClient | null = null;
let cachedKeyFingerprint: string | null = null;

/**
 * Returns a server-only FalClient configured with FAL_KEY.
 * Never import this module from Client Components.
 */
export function getServerFalClient(): FalClient {
  if (!hasFalKey()) {
    throw new Error(
      "FAL_KEY is not configured. Add a fal.ai API key with the AGENT permission preset to .env.local."
    );
  }

  const env = getServerEnv();
  const key = env.FAL_KEY!;
  const fingerprint = createHash("sha256").update(key).digest("hex");

  if (!cachedClient || cachedKeyFingerprint !== fingerprint) {
    cachedClient = createFalClient({
      credentials: key,
      retry: {
        maxRetries: 0,
        baseDelay: 500,
        maxDelay: 4000,
      },
    });
    cachedKeyFingerprint = fingerprint;
  }

  return cachedClient;
}
