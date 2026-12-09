"use client";
import { Inbox } from "lucide-react";

export default function TransactionEmptyState({
  reviewOnly,
  hasFilters,
  onAdd,
}: {
  reviewOnly: boolean;
  hasFilters: boolean;
  onAdd: () => void;
}) {
  return (
    <div className="empty">
      <span className="empty-state-icon">
        <Inbox size={26} />
      </span>
      <h3>
        {reviewOnly
          ? "You're all caught up"
          : hasFilters
            ? "No matching payments"
            : "No transactions here yet"}
      </h3>
      <p>
        {hasFilters
          ? "Try a different search or filter."
          : "Add an expense, import a CSV, or connect Gmail to get started."}
      </p>
      <button className="button secondary" onClick={() => onAdd()}>
        Add a transaction
      </button>
    </div>
  );
}
