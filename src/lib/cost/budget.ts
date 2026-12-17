export interface CostEstimate {
  estimatedUsd: number;
  unitDescription: string;
  requiresApproval: boolean;
  exceedsSessionBudget: boolean;
  remainingSessionBudgetUsd: number;
  reason?: string;
}

export interface BudgetPolicy {
  maxSessionSpendUsd: number;
  approvalThresholdUsd: number;
}

export interface SpendRecord {
  id: string;
  conversationId: string;
  modelId: string;
  modality: "image" | "video" | "audio" | "3d" | "agent";
  estimatedUsd: number;
  actualUsd?: number;
  createdAt: string;
  status: "estimated" | "charged" | "cancelled" | "failed";
}

/**
 * Evaluates an operation's estimated cost against the session spending cap
 * and human-approval threshold.
 */
export function evaluateSpendGate(params: {
  estimatedUsd: number;
  unitDescription: string;
  currentSessionSpendUsd: number;
  policy: BudgetPolicy;
  approvedByUser?: boolean;
}): CostEstimate {
  const remaining = Math.max(0, Number((params.policy.maxSessionSpendUsd - params.currentSessionSpendUsd).toFixed(4)));
  const exceedsSessionBudget = params.currentSessionSpendUsd + params.estimatedUsd > params.policy.maxSessionSpendUsd;
  const requiresApproval =
    !params.approvedByUser && params.estimatedUsd >= params.policy.approvalThresholdUsd;

  let reason: string | undefined;
  if (exceedsSessionBudget) {
    reason = `Estimated cost ($${params.estimatedUsd.toFixed(3)}) would exceed remaining session budget ($${remaining.toFixed(3)}).`;
  } else if (requiresApproval) {
    reason = `Estimated cost ($${params.estimatedUsd.toFixed(3)}) meets or exceeds approval threshold ($${params.policy.approvalThresholdUsd.toFixed(2)}).`;
  }

  return {
    estimatedUsd: Number(params.estimatedUsd.toFixed(4)),
    unitDescription: params.unitDescription,
    requiresApproval,
    exceedsSessionBudget,
    remainingSessionBudgetUsd: remaining,
    reason,
  };
}

export function sumCommittedSpend(records: readonly SpendRecord[]): number {
  const total = records.reduce((acc, rec) => {
    if (rec.status === "cancelled" || rec.status === "failed") return acc;
    return acc + (rec.actualUsd ?? rec.estimatedUsd);
  }, 0);
  return Number(total.toFixed(4));
}

export function reservedUsd(jobs: readonly import("../types/studio").GenerationJob[]) {
  return jobs.reduce((total,j)=>total+(
    j.providerUsed !== "local" && (j.status==="queued" || j.status==="running" || j.status==="waiting_for_input")
      ? j.estimatedUsd : 0),0);
}
