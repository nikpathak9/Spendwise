"use client";
import { CopyCheck } from "lucide-react";
import type { Transaction } from "@/lib/domain";
import type { DuplicateCandidate } from "@/types/duplicate-review";
import type { PaymentSourceRule } from "@/types/payment-source";
import type { useDuplicateReview } from "@/hooks/use-duplicate-review";
import { useDuplicateView } from "@/hooks/use-duplicate-view";
import Pagination from "@/components/ui/pagination";
import DuplicatePairCard from "./duplicate-pair-card";
import DuplicateMergeHistory from "./duplicate-merge-history";

export default function DuplicateReviewView({
  review,
  items,
  sourceRules,
  busy,
  onEdit,
  onMerge,
}: {
  review: ReturnType<typeof useDuplicateReview>;
  items: Transaction[];
  sourceRules: PaymentSourceRule[];
  busy: boolean;
  onEdit: (transaction: Transaction) => void;
  onMerge: (pair: DuplicateCandidate) => void;
}) {
  const view = useDuplicateView(review.candidates, review.kept, review.merged);
  const pairs = view.view === "kept" ? review.kept : review.candidates;
  return (
    <div className="duplicate-review">
      <p className="duplicate-intro">
        Across your full payment history. Suggestions do not change totals.
        Different transaction references are kept separate automatically.
      </p>
      <div
        className="breakdown-tabs duplicate-tabs"
        role="group"
        aria-label="Duplicate review sections"
      >
        <button
          aria-pressed={view.view === "possible"}
          onClick={() => view.setView("possible")}
        >
          Possible duplicates ({review.candidates.length})
        </button>
        <button
          aria-pressed={view.view === "kept"}
          onClick={() => view.setView("kept")}
        >
          Kept separate ({review.kept.length})
        </button>
        <button
          aria-pressed={view.view === "merged"}
          onClick={() => view.setView("merged")}
        >
          Merged ({review.merged.length})
        </button>
      </div>
      {view.view === "merged"
        ? review.merged
            .slice(view.start, view.end)
            .map((removed) => (
              <DuplicateMergeHistory
                key={removed.id}
                removed={removed}
                retained={items.find(
                  (item) => item.id === removed.duplicateMerge?.keptId,
                )}
                busy={busy}
                onUndo={review.undo}
                onEdit={onEdit}
              />
            ))
        : pairs
            .slice(view.start, view.end)
            .map((pair) => (
              <DuplicatePairCard
                key={pair.key}
                pair={pair}
                sourceRules={sourceRules}
                busy={busy}
                separated={view.view === "kept"}
                onKeep={review.keepBoth}
                onMerge={onMerge}
                onReopen={review.reopen}
                onEdit={onEdit}
              />
            ))}
      {!view.total && (
        <div className="panel empty">
          <span className="empty-state-icon">
            <CopyCheck size={26} />
          </span>
          <h3>
            {view.view === "possible"
              ? "No possible duplicates found"
              : view.view === "merged"
                ? "No merged payments"
                : "No pairs marked separate"}
          </h3>
          <p>
            {view.view === "possible"
              ? "New imports are checked automatically as they arrive in the workspace."
              : "Your decisions will appear here."}
          </p>
        </div>
      )}
      {view.total > 5 && (
        <Pagination
          page={view.page}
          total={view.total}
          pageSize={5}
          onPageChange={view.setPage}
        />
      )}
    </div>
  );
}
