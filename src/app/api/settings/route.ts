import { NextResponse } from "next/server";
import { z } from "zod";
import { updateStudioDb } from "@/lib/storage/persistence";

const SettingsSchema = z.object({
  theme: z.enum(["light", "dark", "aurora", "neon"]).optional(),
  providerMode: z.enum(["local", "fal", "agent"]).optional(),
  ollamaModel: z.string().trim().min(1).max(80).optional(),
  defaultModelId: z.string().trim().min(1).optional(),
  defaultAspectRatio: z.enum(["1:1", "16:9", "9:16", "4:3"]).optional(),
  autoApproveUnderUsd: z.number().min(0).max(100).optional(),
  maxSessionSpendUsd: z.number().min(0.1).max(1000).optional(),
  requireApprovalForExpensive: z.boolean().optional(),
  reduceMotion: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = SettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = await updateStudioDb((current) => {
      current.settings = { ...current.settings, ...parsed.data };
    });

    return NextResponse.json({ settings: db.settings });
  } catch {
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
