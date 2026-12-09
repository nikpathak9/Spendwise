"use client";
import { useMemo, useState } from "react";
import type { Rule, Transaction } from "@/lib/domain";
import type { BulkReviewPlan } from "@/types/bulk-review";
import type { useTransactionFilters } from "@/hooks/use-transaction-filters";
import { useReviewSelection } from "@/hooks/use-review-selection";
import { groupReviewItems, bulkReviewLimit } from "@/lib/expenses/bulk-review";
import { monthLabel } from "@/lib/dates";
import TransactionFilters from "@/components/transactions/transaction-filters";
import ReviewEmptyState from "./review-empty-state";
import Pagination from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import ReviewGroupCard from "./review-group-card";
import BulkReviewToolbar from "./bulk-review-toolbar";

export default function ReviewInboxView({
  filters,
  rules,
  allCategories,
  busy,
  onPreview,
  onEdit,
  loading,
}: {
  filters: ReturnType<typeof useTransactionFilters>;
  rules: Rule[];
  allCategories: string[];
  busy: boolean;
  onPreview: (plan: BulkReviewPlan) => void;
  onEdit: (item: Transaction) => void;
  loading: boolean;
}) {
  const [groupBy, setGroupBy] = useState<"merchant" | "reason">("merchant");
  const groups = useMemo(
    () => groupReviewItems(filters.filtered, groupBy),
    [filters.filtered, groupBy],
  );
  const scope = JSON.stringify([
    filters.month,
    filters.query,
    filters.category,
    filters.method,
    filters.currency,
    groupBy,
  ]);
  const selection = useReviewSelection(filters.filtered, scope);
  const { page, setPage } = usePagination(groups, 10);
  if (loading)
    return (
      <section className="panel review-group-card" role="status">
        Loading payments to review…
      </section>
    );
  return (
    <div className="review-inbox-view">
      <section className="panel review-filters">
        <TransactionFilters
          query={filters.query}
          setQuery={filters.setQuery}
          category={filters.category}
          setCategory={filters.setCategory}
          method={filters.method}
          setMethod={filters.setMethod}
          currency={filters.currency}
          setCurrency={filters.setCurrency}
          allCategories={allCategories}
        />
        <div className="review-inbox-heading">
          <div>
            <h2>
              {filters.filtered.length}{" "}
              {filters.filtered.length === 1 ? "payment" : "payments"} to review
            </h2>
            <p>
              {monthLabel(filters.month)}
              {groups.length > 0 &&
                ` · Select payments or whole groups, up to ${bulkReviewLimit} at a time.`}
            </p>
          </div>
          {groups.length > 0 && (
            <label className="field">
              Group by
              <select
                value={groupBy}
                onChange={(event) =>
                  setGroupBy(event.target.value as typeof groupBy)
                }
              >
                <option value="merchant">Merchant</option>
                <option value="reason">Review reason</option>
              </select>
            </label>
          )}
        </div>
      </section>
      {selection.selected.length > 0 && (
        <BulkReviewToolbar
          key={scope}
          selected={selection.selected}
          rules={rules}
          allCategories={allCategories}
          busy={busy}
          onClear={selection.clear}
          onPreview={onPreview}
        />
      )}
      {selection.error && (
        <p className="form-error" role="alert">
          {selection.error}
        </p>
      )}
      {groups.length > 0 && (
        <div className="review-groups">
          {groups.slice((page - 1) * 10, page * 10).map((group) => (
            <ReviewGroupCard
              key={group.key}
              group={group}
              selected={selection.ids}
              busy={busy}
              sourceRules={filters.sourceRules}
              onSelect={selection.toggle}
              onEdit={onEdit}
            />
          ))}
        </div>
      )}
      {!groups.length && (
        <ReviewEmptyState
          month={filters.month}
          hasFilters={filters.hasFilters}
          onClear={filters.reset}
        />
      )}
      {groups.length > 10 && (
        <Pagination
          page={page}
          total={groups.length}
          pageSize={10}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
