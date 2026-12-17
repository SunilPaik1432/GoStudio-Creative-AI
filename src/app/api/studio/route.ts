import {remainingUsd} from "@/lib/cost/limits";
import { NextResponse } from "next/server";
import { MODEL_CATALOG } from "@/lib/catalog/models";
import { sumCommittedSpend } from "@/lib/cost/budget";
import { inspectProviderAuthStatus } from "@/lib/fal/auth-status";
import { reviewerScope,getPublicRuntimeStatus } from "@/lib/security/env";
import { readStudioDb } from "@/lib/storage/persistence";

export async function GET() {
  const [db, runtime, auth] = await Promise.all([
    readStudioDb(),
    Promise.resolve(getPublicRuntimeStatus()),
    inspectProviderAuthStatus({ verifyRemote: false }),
  ]);
  const totalSpendUsd = sumCommittedSpend(db.spendLedger);

  return NextResponse.json({
    ...db, scope:reviewerScope(),
    models: MODEL_CATALOG,
    runtime,
    auth,
    analytics: {
      totalSpendUsd,
      remainingBudgetUsd: Math.max(
        0,
        Number((remainingUsd(db)).toFixed(4))
      ),
      totalGenerations: db.jobs.length,
      completedGenerations: db.jobs.filter((j) => j.status === "completed").length,
      totalArtifacts: db.artifacts.length,
      totalConversations: db.conversations.length,
    },
  });
}
