"use client";
import type { Currency } from "@/types/currency";
import type { SpendingSummary } from "@/types/spending";
import type { MerchantSelection } from "@/types/workspace";
import SpendingBreakdownSwitch from "./spending-breakdown-switch";
import SpendingCategories from "./spending-categories";
import SpendingMerchants from "./spending-merchants";

export default function SpendingBreakdown({
  summary,
  view,
  onChange,
  onCategorySelect,
  onMerchantSelect,
}: {
  summary: SpendingSummary;
  view: "categories" | "merchants";
  onChange: (view: "categories" | "merchants") => void;
  onCategorySelect: (category: string, currency: Currency) => void;
  onMerchantSelect: (merchant: MerchantSelection, currency: Currency) => void;
}) {
  return (
    <div className="spending-breakdown">
      <div className="spending-breakdown-heading">
        <SpendingBreakdownSwitch view={view} onChange={onChange} />
        <details className="spending-scope-note">
          <summary>What’s included?</summary>
          <p>
            Outgoing expenses in the selected month, currency and accounts.
            Refunds are separate; income, transfers and excluded or merged
            entries are left out. Payments awaiting review are included. This
            reflects imported and added payments.
          </p>
        </details>
      </div>
      {view === "categories" ? (
        <SpendingCategories
          categories={summary.categories}
          currency={summary.currency}
          onSelect={(category) => onCategorySelect(category, summary.currency)}
        />
      ) : (
        <SpendingMerchants
          merchants={summary.merchants}
          currency={summary.currency}
          total={summary.spending}
          onSelect={(merchant) => onMerchantSelect(merchant, summary.currency)}
        />
      )}
    </div>
  );
}
