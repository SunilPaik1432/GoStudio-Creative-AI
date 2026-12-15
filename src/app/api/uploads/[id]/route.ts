import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { getDataDir } from "@/lib/security/env";

const SAFE_ID_REGEX = /^upl-[a-z0-9-]+(\.[a-z0-9]+)?$/i;

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!SAFE_ID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid file identifier" }, { status: 400 });
    }

    const uploadsDir = path.join(getDataDir(), "uploads");
    const targetPath = path.resolve(uploadsDir, id);
    if (!targetPath.startsWith(path.resolve(uploadsDir))) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const [bytes, metaRaw] = await Promise.all([
      fs.readFile(targetPath),
      fs.readFile(`${targetPath}.meta.json`, "utf8").catch(() => "{}"),
    ]);
    const meta = JSON.parse(metaRaw) as { mimeType?: string };

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": meta.mimeType || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
