"use client";
import type { Transaction } from "@/lib/domain";
import { currencyOf, isCurrency } from "@/lib/currency";
import type { useTransactionFilters } from "@/hooks/use-transaction-filters";
import TransactionFilters from "./transaction-filters";
import TransactionTable from "./transaction-table";
import PaymentSelectionSummary from "./payment-selection-summary";
import CurrencySummary from "./currency-summary";
import TransactionResultsHeading from "./transaction-results-heading";
type TransactionsViewProps = {
  filters: ReturnType<typeof useTransactionFilters>;
  allCategories: string[];
  onEdit: (transaction: Transaction) => void;
  onAdd: () => void;
};
export default function TransactionsView({
  filters,
  allCategories,
  onEdit,
  onAdd,
}: TransactionsViewProps) {
  return (
    <section className="panel transactions-panel">
      <TransactionResultsHeading count={filters.filtered.length} />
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
      {filters.expenseOnly && (
        <PaymentSelectionSummary
          title={
            [
              filters.merchant?.name,
              filters.accountLabel,
              filters.paymentSource?.name,
              filters.method !== "All methods" ? filters.method : undefined,
              filters.category !== "All categories"
                ? filters.category
                : undefined,
            ]
              .filter(Boolean)
              .join(" · ") || "Outgoing payments"
          }
          month={filters.month}
          count={filters.filtered.length}
          spending={filters.filtered
            .filter(
              (item) =>
                item.kind === "expense" &&
                currencyOf(item) ===
                  (isCurrency(filters.currency) ? filters.currency : "INR"),
            )
            .reduce((sum, item) => sum + item.amount, 0)}
          currency={isCurrency(filters.currency) ? filters.currency : "INR"}
          onClear={filters.reset}
        />
      )}
      {!(filters.expenseOnly && isCurrency(filters.currency)) && (
        <CurrencySummary items={filters.filtered} />
      )}
      <TransactionTable
        rows={filters.filtered}
        sourceRules={filters.sourceRules}
        hasFilters={filters.hasFilters}
        onEdit={onEdit}
        onAdd={onAdd}
      />
    </section>
  );
}
