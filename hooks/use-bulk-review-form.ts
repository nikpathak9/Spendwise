"use client";
import { useState } from "react";
import type { Rule, Transaction } from "@/lib/domain";
import type { BulkReviewOptions, BulkReviewPlan } from "@/types/bulk-review";
import { createBulkReviewPlan } from "@/lib/expenses/bulk-review";

export function useBulkReviewForm(
  selected: Transaction[],
  rules: Rule[],
  onPreview: (plan: BulkReviewPlan) => void,
) {
  const [action, setAction] = useState<BulkReviewOptions["action"]>("category");
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      const category = String(
        new FormData(event.currentTarget).get("category") || "",
      );
      onPreview(
        createBulkReviewPlan(selected, { action, category, confirm }, rules),
      );
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Check your selection.",
      );
    }
  }
  return { action, setAction, confirm, setConfirm, error, submit };
}
