import {workflowSchema} from "@/lib/workflow";
import { NextResponse } from "next/server";
import { z } from "zod";
import { updateStudioDb } from "@/lib/storage/persistence";

const CreateConversationSchema = z.object({
  workflow:workflowSchema.optional(),
  projectId: z.string().trim().min(1).default("proj-default"),
  title: z.string().trim().min(1).max(120).default("New Creative Session"),
  preferredModelId: z.string().trim().min(1).default("fal-agent/auto"),
  modality: z.enum(["auto", "image", "video", "audio", "3d"]).default("auto"),
});

const PatchConversationSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1).max(120).optional(),
  preferredModelId: z.string().trim().min(1).optional(),
  modality: z.enum(["auto", "image", "video", "audio", "3d"]).optional(),
});

const DeleteConversationSchema = z.object({
  id: z.string().trim().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CreateConversationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid conversation payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const conv = {
      id: `conv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      projectId: parsed.data.projectId,
      title: parsed.data.title,
      preferredModelId: parsed.data.preferredModelId,
      modality: parsed.data.modality,
      createdAt: now,
      updatedAt: now,
      messages: [], workflow:parsed.data.workflow,
    };

    await updateStudioDb((db) => {
      db.conversations.unshift(conv);
    });

    return NextResponse.json({ conversation: conv }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create conversation" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = PatchConversationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
    }

    let updated = null as unknown;
    await updateStudioDb((db) => {
      const target = db.conversations.find((c) => c.id === parsed.data.id);
      if (!target) return;
      if (parsed.data.title) target.title = parsed.data.title;
      if (parsed.data.preferredModelId) target.preferredModelId = parsed.data.preferredModelId;
      if (parsed.data.modality) target.modality = parsed.data.modality;
      target.updatedAt = new Date().toISOString();
      updated = target;
    });

    if (!updated) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
    return NextResponse.json({ conversation: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update conversation" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const body = await req.json();
    const parsed = DeleteConversationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid delete payload" }, { status: 400 });
    }

    await updateStudioDb((db) => {
      db.conversations = db.conversations.filter((c) => c.id !== parsed.data.id);
      if (db.conversations.length === 0) {
        const now = new Date().toISOString();
        db.conversations.push({
          id: `conv-${Date.now().toString(36)}`,
          projectId: db.projects[0]?.id ?? "proj-default",
          title: "New Creative Session",
          preferredModelId: "fal-agent/auto",
          modality: "auto",
          createdAt: now,
          updatedAt: now,
          messages: [],
        });
      }
    });

    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete conversation" }, { status: 500 });
  }
}
