import { NextResponse } from "next/server";
import { inspectProviderAuthStatus } from "@/lib/fal/auth-status";
import { getPublicRuntimeStatus } from "@/lib/security/env";

export async function GET() {
  const runtime = getPublicRuntimeStatus();
  const auth = await inspectProviderAuthStatus({ verifyRemote: true });
  return NextResponse.json({
    falConfigured: runtime.falConfigured,
    ...auth,
  });
}
