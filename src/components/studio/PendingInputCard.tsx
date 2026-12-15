"use client";

import React, { useState } from "react";
import { ShieldAlert, HelpCircle, Check, X } from "lucide-react";
import type { PendingAgentInput } from "@/lib/types/studio";

interface PendingInputCardProps {
  pending: PendingAgentInput;
  disabled?: boolean;
  onSubmitApproval: (pending: PendingAgentInput, decision: "approve" | "reject") => void;
  onSubmitAnswers: (
    pending: PendingAgentInput,
    answers: Array<{ question_id: string; selected_option_ids: string[]; text?: string }>
  ) => void;
}

export function PendingInputCard({
  pending,
  disabled,
  onSubmitApproval,
  onSubmitAnswers,
}: PendingInputCardProps) {
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string[]>>({});
  const [freeText, setFreeText] = useState<Record<string, string>>({});

  const isResolved = pending.status !== "waiting";

  const toggleOption = (fieldId: string, optionId: string) => {
    setSelectedOptions((prev) => {
      const current = prev[fieldId] ?? [];
      return {
        ...prev,
        [fieldId]: current.includes(optionId) ? [] : [optionId],
      };
    });
  };

  if (pending.kind === "approval") {
    return (
      <div className="mt-3 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning)]/10 p-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--warning)]" />
          <div className="flex-1">
            <h4 className="text-sm font-semibold text-[var(--text-primary)]">{pending.title}</h4>
            {pending.description && (
              <p className="mt-1 text-xs text-[var(--text-secondary)]">{pending.description}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {isResolved ? (
                <span className="rounded-md bg-black/20 px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                  Status: {pending.status}
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSubmitApproval(pending, "approve")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve & Run
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSubmitApproval(pending, "reject")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 p-4">
      <div className="flex items-start gap-3">
        <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
        <div className="flex-1 space-y-3">
          <div>
            <h4 className="text-sm font-semibold text-[var(--text-primary)]">{pending.title}</h4>
            {pending.description && (
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{pending.description}</p>
            )}
          </div>

          {pending.fields.map((field) => (
            <div key={field.id} className="space-y-2">
              <p className="text-xs font-medium text-[var(--text-primary)]">{field.prompt}</p>
              {field.options && field.options.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {field.options.map((opt) => {
                    const active = (selectedOptions[field.id] ?? []).includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={disabled || isResolved}
                        onClick={() => toggleOption(field.id, opt.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]"
                            : "border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
              <input
                type="text"
                disabled={disabled || isResolved}
                value={freeText[field.id] ?? ""}
                onChange={(e) =>
                  setFreeText((prev) => ({ ...prev, [field.id]: e.target.value }))
                }
                placeholder="Or enter custom detail..."
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          ))}

          {!isResolved && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                const answers = pending.fields.map((f) => ({
                  question_id: f.id,
                  selected_option_ids: selectedOptions[f.id] ?? [],
                  ...(freeText[f.id]?.trim() ? { text: freeText[f.id].trim() } : {}),
                }));
                onSubmitAnswers(pending, answers);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              Submit Answer
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
