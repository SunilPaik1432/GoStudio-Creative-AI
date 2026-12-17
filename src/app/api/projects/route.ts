import { readFile } from "node:fs/promises";
import path from "node:path";
import { getDataDir } from "@/lib/security/env";
import { workspaceSchema } from "@/lib/workspace";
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

const change = z.object({
  projectId: z.string().min(1),
  workspace: workspaceSchema.optional(),
  asset: z.object({
    title: z.string().max(250), url: z.string().regex(/^\/api\/uploads\/upl-[a-z0-9-]+\.(png|jpe?g|webp|gif)$/i),
    mimeType: z.string().regex(/^image\/(png|jpeg|webp|gif)$/),
    beforeUrl: z.string().max(4096).optional(), width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
  }).optional(),
});

export async function PATCH(req: Request) {
  const parsed = change.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid workspace or image" }, { status: 400 });
  const { projectId, workspace, asset } = parsed.data;
  const now = new Date().toISOString();
  if(asset) {
    const file=path.join(getDataDir(),"uploads",path.basename(asset.url)+".meta.json");
    const metadata=await readFile(file,"utf8").then(raw=>JSON.parse(raw)).catch(()=>null);
    if(metadata?.mimeType!==asset.mimeType) return NextResponse.json({error:"Missing or mismatched upload"},{status:400});
  }
  const id = crypto.randomUUID();
  const db = await updateStudioDb(current => {
    const project = current.projects.find(p => p.id === projectId);
    if (!project) return;
    if (workspace) project.workspace = workspace;
    if (asset) {
      const parent = current.artifacts.find(a => a.projectId === projectId && a.url === asset.beforeUrl);
      current.artifacts.unshift({ ...asset, beforeUrl: parent?.url, type: "image", id, projectId,
        modelId: parent ? "Local canvas" : "Upload", estimatedCostUsd: 0,
        provider: "local", conversationId: parent?.conversationId ?? "", createdAt: now });
    }
    project.updatedAt = now;
  });
  if (!db.projects.some(p => p.id === projectId)) return NextResponse.json({error:"Project not found"}, {status:404});
  return NextResponse.json({ saved: true, artifact: db.artifacts.find(a => a.id === id) });
}
