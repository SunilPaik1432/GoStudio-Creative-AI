import { NextResponse } from "next/server";
import { z } from "zod";
import { updateStudioDb } from "@/lib/storage/persistence";

const CreatePromptSchema = z.object({
  title: z.string().trim().min(1).max(100),
  category: z.enum(["image", "video", "edit", "audio", "3d"]),
  prompt: z.string().trim().min(3).max(2000),
  recommendedModelId: z.string().trim().min(1).default("fal-agent/auto"),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).default([]),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CreatePromptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid prompt payload" }, { status: 400 });
    }

    const newPrompt = {
      id: `pt-${Date.now().toString(36)}`,
      ...parsed.data,
    };

    await updateStudioDb((db) => {
      db.prompts.unshift(newPrompt);
    });

    return NextResponse.json({ prompt: newPrompt }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save prompt" }, { status: 500 });
  }
}
