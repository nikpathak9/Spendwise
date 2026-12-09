"use client";
import { Inbox } from "lucide-react";
import { monthLabel } from "@/lib/dates";
export default function ReviewEmptyState({
  month,
  hasFilters,
  onClear,
}: {
  month: string;
  hasFilters: boolean;
  onClear: () => void;
}) {
  return (
    <section className="panel review-empty-state" role="status">
      <span className="review-empty-icon" aria-hidden="true">
        <Inbox size={28} />
      </span>
      <h3>
        {hasFilters
          ? "No payments match these filters"
          : `No payments to review in ${monthLabel(month)}`}
      </h3>
      <p>
        {hasFilters
          ? "Clear the filters to see the rest of this month's review queue."
          : "Use the month selector above to check older imports."}
      </p>
      {hasFilters && (
        <button className="button secondary" onClick={onClear}>
          Clear filters
        </button>
      )}
    </section>
  );
}
