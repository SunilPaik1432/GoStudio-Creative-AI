import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { getDataDir } from "@/lib/security/env";
import { validateUploadedMedia } from "@/lib/security/upload-validation";
import type { MediaAttachment } from "@/lib/types/studio";

const uploads = new SlidingWindowRateLimiter(30,60000);
export async function POST(req: Request) {
  try {
    if(!uploads.check("studio").allowed)return NextResponse.json({error:"Upload limit reached"},{status:429});
    if(Number(req.headers.get("content-length"))>101*1024*1024)return NextResponse.json({error:"Upload too large"},{status:413});
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
      return NextResponse.json({ error: "Missing multipart 'file' field" }, { status: 400 });
    }

    if(file.size>100*1024*1024)return NextResponse.json({error:"Upload too large"},{status:413});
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

    const id = "upl-"+crypto.randomUUID();
    const ext = path.extname(validation.safeName) || ".bin";
    const storedName = `${id}${ext}`;
    const uploadsDir = path.join(getDataDir(), "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.writeFile(path.join(uploadsDir, storedName), bytes);
    await fs.writeFile(
      path.join(uploadsDir, `${storedName}.meta.json`),
      JSON.stringify({ mimeType: file.type, originalName: validation.safeName })
    );

    const publicUrl = `/api/uploads/${encodeURIComponent(storedName)}`;
    const uploadedToFal = false;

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
