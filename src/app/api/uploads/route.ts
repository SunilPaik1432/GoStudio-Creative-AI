import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { getDataDir, hasFalKey } from "@/lib/security/env";
import { validateUploadedMedia } from "@/lib/security/upload-validation";
import { getServerFalClient } from "@/lib/fal/client";
import type { MediaAttachment } from "@/lib/types/studio";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
      return NextResponse.json({ error: "Missing multipart 'file' field" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const validation = validateUploadedMedia({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      bytes,
    });

    if (!validation.valid || !validation.kind || !validation.safeName) {
      return NextResponse.json({ error: validation.reason ?? "Invalid upload" }, { status: 400 });
    }

    const id = `upl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const ext = path.extname(validation.safeName) || ".bin";
    const storedName = `${id}${ext}`;
    const uploadsDir = path.join(getDataDir(), "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.writeFile(path.join(uploadsDir, storedName), bytes);
    await fs.writeFile(
      path.join(uploadsDir, `${storedName}.meta.json`),
      JSON.stringify({ mimeType: file.type, originalName: validation.safeName })
    );

    let publicUrl = `/api/uploads/${encodeURIComponent(storedName)}`;
    let uploadedToFal = false;

    if (hasFalKey()) {
      try {
        const fal = getServerFalClient();
        const blob = new Blob([bytes], { type: file.type });
        publicUrl = await fal.storage.upload(blob);
        uploadedToFal = true;
      } catch {
        // Keep safe local preview URL if fal storage upload fails transiently
        uploadedToFal = false;
      }
    }

    const attachment: MediaAttachment = {
      id,
      name: validation.safeName,
      mimeType: file.type,
      sizeBytes: file.size,
      kind: validation.kind,
      url: publicUrl,
      source: "upload",
      uploadedToFal,
    };

    return NextResponse.json({ attachment }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Upload processing failed" }, { status: 500 });
  }
}
