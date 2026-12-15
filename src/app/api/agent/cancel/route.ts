import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerFalClient } from "@/lib/fal/client";
import { hasFalKey } from "@/lib/security/env";

const CancelSchema = z.object({
  responseId: z.string().trim().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CancelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cancel payload" }, { status: 400 });
    }

    if (!hasFalKey()) {
      return NextResponse.json({ cancelled: true, mode: "local" });
    }

    const fal = getServerFalClient();
    const result = await fal.agent.responses.cancel(parsed.data.responseId);
    return NextResponse.json({ cancelled: true, status: result.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Cancel failed" },
      { status: 500 }
    );
  }
}
