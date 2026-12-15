import { NextResponse } from "next/server";
import { z } from "zod";
import { updateStudioDb } from "@/lib/storage/persistence";

const ToggleFavoriteSchema = z.object({
  id: z.string().trim().min(1),
  favorite: z.boolean(),
});

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = ToggleFavoriteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid favorite payload" }, { status: 400 });
    }

    let updated = false;
    await updateStudioDb((db) => {
      const target = db.artifacts.find((a) => a.id === parsed.data.id);
      if (target) {
        target.favorite = parsed.data.favorite;
        updated = true;
      }
    });

    if (!updated) {
      return NextResponse.json({ error: "Artifact not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update artifact" }, { status: 500 });
  }
}
