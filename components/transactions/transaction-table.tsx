"use client";
import { type Transaction } from "@/lib/domain";
import TransactionRow from "./transaction-row";
import TransactionEmptyState from "./transaction-empty-state";
import Pagination from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import type { PaymentSourceRule } from "@/types/payment-source";
export default function TransactionTable({
  rows,
  onEdit,
  onAdd,
  reviewOnly = false,
  hasFilters = false,
  limit,
  sourceRules = [],
}: {
  rows: Transaction[];
  onEdit: (transaction: Transaction) => void;
  onAdd: () => void;
  reviewOnly?: boolean;
  hasFilters?: boolean;
  limit?: number;
  sourceRules?: PaymentSourceRule[];
}) {
  const { page, setPage } = usePagination(rows, 10);
  const shown = limit
    ? rows.slice(0, limit)
    : rows.slice((page - 1) * 10, page * 10);
  return (
    <>
      <div className="table-scroll">
        <table className="transaction-table">
          <thead>
            <tr>
              <th>Transaction</th>
              <th>Category</th>
              <th>Paid using</th>
              <th>Date</th>
              <th className="amount">Amount</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((transaction) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
                sourceRules={sourceRules}
                onEdit={onEdit}
              />
            ))}
          </tbody>
        </table>
      </div>
      {!shown.length && (
        <TransactionEmptyState
          reviewOnly={reviewOnly}
          hasFilters={hasFilters}
          onAdd={onAdd}
        />
      )}
      {!limit && rows.length > 10 && (
        <Pagination
          page={page}
          total={rows.length}
          pageSize={10}
          onPageChange={setPage}
        />
      )}
    </>
  );
}
