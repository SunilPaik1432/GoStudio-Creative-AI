import { NextResponse } from "next/server";
import { z } from "zod";
import { validateSafeReferenceUrl } from "@/lib/security/ssrf";

const ValidateUrlSchema = z.object({
  url: z.string(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = ValidateUrlSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ valid: false, reason: "Invalid request body" }, { status: 400 });
    }

    const result = validateSafeReferenceUrl(parsed.data.url);
    return NextResponse.json(result, { status: result.valid ? 200 : 400 });
  } catch {
    return NextResponse.json({ valid: false, reason: "Malformed JSON payload" }, { status: 400 });
  }
}
