import { NextResponse } from "next/server";
import { inspectProviderAuthStatus } from "@/lib/fal/auth-status";
import { getPublicRuntimeStatus } from "@/lib/security/env";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const verify = url.searchParams.get("verify") === "true";

  const [status, auth] = await Promise.all([
    Promise.resolve(getPublicRuntimeStatus()),
    inspectProviderAuthStatus({ verifyRemote: verify }),
  ]);

  return NextResponse.json({
    ok: true,
    service: "GoStudio Creative AI",
    sdk: "@fal-ai/client@1.11.0-alpha.4",
    timestamp: new Date().toISOString(),
    ...status,
    auth,
  });
}
