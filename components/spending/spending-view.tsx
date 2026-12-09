"use client";
import { useMemo, useState } from "react";
import type { Transaction } from "@/lib/domain";
import type { Currency } from "@/types/currency";
import type { MerchantSelection, WorkspacePeriod } from "@/types/workspace";
import type { AccountScope, FinancialAccount } from "@/types/account-preview";
import type { PaymentSourceRule } from "@/types/payment-source";
import { monthlySpending, spendingCurrencies } from "@/lib/expenses/spending";
import { scopeTransactions } from "@/lib/expenses/account-scope";
import SpendingControls from "./spending-controls";
import SpendingSummaryCards from "./spending-summary-cards";
import SpendingBreakdown from "./spending-breakdown";
import SpendingSkeleton from "./spending-skeleton";
import SpendingComparison from "./spending-comparison";

export default function SpendingView({
  items,
  period,
  loading,
  accountError,
  onRetryAccounts,
  accounts,
  sourceRules,
  accountScope,
  onAccountScopeChange,
  currency,
  onCurrencyChange,
  onCategorySelect,
  onMerchantSelect,
  onImport,
  onExport,
  owner,
  onImportMonth,
}: {
  items: Transaction[];
  period: WorkspacePeriod;
  loading: boolean;
  accountError: string;
  onRetryAccounts: () => void;
  accounts: FinancialAccount[];
  sourceRules: PaymentSourceRule[];
  accountScope: AccountScope;
  onAccountScopeChange: (scope: AccountScope) => void;
  currency: Currency;
  onCurrencyChange: (currency: Currency) => void;
  onCategorySelect: (category: string, currency: Currency) => void;
  onMerchantSelect: (merchant: MerchantSelection, currency: Currency) => void;
  onImport: () => void;
  onExport: () => void;
  owner: string | null;
  onImportMonth: (month: string) => void;
}) {
  const [view, setView] = useState<"categories" | "merchants">("categories");
  const scoped = useMemo(
    () => scopeTransactions(items, accountScope, accounts, sourceRules),
    [items, accountScope, accounts, sourceRules],
  );
  const currencies = useMemo(
    () => spendingCurrencies(scoped, period.month),
    [scoped, period.month],
  );
  const options = currencies.includes(currency)
    ? currencies
    : [...currencies, currency];
  const summary = useMemo(
    () => monthlySpending(scoped, period.month, currency),
    [scoped, period.month, currency],
  );
  if (loading && !accountError) return <SpendingSkeleton />;
  if (loading)
    return (
      <section className="panel spending-empty" role="status">
        <p>{accountError || "Loading monthly spending…"}</p>
        {accountError && (
          <button className="button secondary" onClick={onRetryAccounts}>
            Retry loading accounts
          </button>
        )}
      </section>
    );
  const selectionKey = `${period.month}:${currency}:${accountScope}`;
  return (
    <div className="spending-view">
      {accountError && (
        <p className="form-error" role="status">
          Could not refresh your accounts. Showing the last loaded account
          setup.{" "}
          <button className="text-button" onClick={onRetryAccounts}>
            Retry
          </button>
        </p>
      )}
      <SpendingControls
        period={period}
        accounts={accounts}
        scope={accountScope}
        onScopeChange={onAccountScopeChange}
        currency={currency}
        currencies={options}
        onCurrencyChange={onCurrencyChange}
        count={summary.count}
        onImport={onImport}
        onExport={onExport}
      />
      <SpendingSummaryCards summary={summary} />
      <div className="spending-content">
        <SpendingBreakdown
          key={selectionKey}
          summary={summary}
          view={view}
          onChange={setView}
          onCategorySelect={onCategorySelect}
          onMerchantSelect={onMerchantSelect}
        />
        <SpendingComparison
          items={scoped}
          month={period.month}
          currency={currency}
          owner={owner}
          onImportMonth={onImportMonth}
        />
      </div>
    </div>
  );
}
