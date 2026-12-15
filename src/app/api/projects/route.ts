import { NextResponse } from "next/server";
import { z } from "zod";
import { updateStudioDb } from "@/lib/storage/persistence";

const CreateProjectSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).default(""),
  accentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#6366f1"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CreateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid project payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const projectId = `proj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const newProject = {
      id: projectId,
      name: parsed.data.name,
      description: parsed.data.description,
      accentColor: parsed.data.accentColor,
      createdAt: now,
      updatedAt: now,
    };

    await updateStudioDb((db) => {
      db.projects.unshift(newProject);
    });

    return NextResponse.json({ project: newProject }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
  }
}
