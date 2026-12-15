import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BeforeAfterCompare } from "@/components/studio/BeforeAfterCompare";
import { PendingInputCard } from "@/components/studio/PendingInputCard";

describe("UI Components", () => {
  it("updates split percentage in BeforeAfterCompare slider", () => {
    render(
      <BeforeAfterCompare
        beforeUrl="https://example.com/before.png"
        afterUrl="https://example.com/after.png"
      />
    );
    const slider = screen.getByLabelText("Before and after comparison split percentage");
    fireEvent.change(slider, { target: { value: "75" } });
    expect(screen.getByText("Split (75%)")).toBeTruthy();
  });

  it("handles approval and cancellation actions in PendingInputCard", () => {
    const onApprove = vi.fn();
    render(
      <PendingInputCard
        pending={{
          inputRequestId: "req-1",
          responseId: "resp-1",
          kind: "approval",
          title: "Approve Expensive Video Render",
          description: "Estimated cost $0.35",
          status: "waiting",
          fields: [{ id: "f1", prompt: "Proceed?", type: "approval" }],
        }}
        onSubmitApproval={onApprove}
        onSubmitAnswers={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Approve & Run/i }));
    expect(onApprove).toHaveBeenCalledWith(expect.objectContaining({ inputRequestId: "req-1" }), "approve");
  });
});
