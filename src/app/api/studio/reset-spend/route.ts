import {dailySpend} from "@/lib/cost/limits";
import { NextResponse } from "next/server";
import { updateStudioDb } from "@/lib/storage/persistence";

export async function POST() {
  try {
    await updateStudioDb((db) => {
      db.priorSpend=dailySpend(db);
      db.spendLedger = [];
    });
    return NextResponse.json({ reset: true });
  } catch {
    return NextResponse.json({ error: "Failed to reset spend ledger" }, { status: 500 });
  }
}
