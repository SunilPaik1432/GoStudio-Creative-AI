import { NextResponse } from "next/server";
import { z } from "zod";
import { updateStudioDb } from "@/lib/storage/persistence";

const CreateSkillSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().min(3).max(300),
  category: z.enum(["image", "video", "workflow", "edit"]).default("workflow"),
  promptTemplate: z.string().trim().min(3).max(2000),
  steps: z.array(z.string().trim().min(1).max(120)).min(1).max(8),
  defaultModelId: z.string().trim().min(1).default("fal-agent/auto"),
  estimatedUsd: z.number().min(0).max(50).default(0.05),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CreateSkillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid skill payload" }, { status: 400 });
    }

    const slug = parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const skill = {
      id: `skill-${Date.now().toString(36)}`,
      slug: slug || `skill-${Date.now()}`,
      ...parsed.data,
    };

    await updateStudioDb((db) => {
      db.skills.unshift(skill);
    });

    return NextResponse.json({ skill }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create skill" }, { status: 500 });
  }
}
