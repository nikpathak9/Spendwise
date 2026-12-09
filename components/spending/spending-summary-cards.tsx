import { currencyMoney } from "@/lib/currency";
import type { SpendingSummary } from "@/types/spending";
import { CircleAlert, ReceiptText, RotateCcw } from "lucide-react";
import SpendingSummaryStat from "./spending-summary-stat";

export default function SpendingSummaryCards({
  summary,
}: {
  summary: SpendingSummary;
}) {
  return (
    <section className="spending-summary" aria-label="Actual monthly spending">
      <div className="spending-summary-main">
        <span className="spending-summary-kicker">
          <span />
          CAPTURED SPENDING · {summary.currency}
        </span>
        <h2>Total spent</h2>
        <strong>{currencyMoney(summary.spending, summary.currency)}</strong>
        <small>Before refunds</small>
      </div>
      <SpendingSummaryStat
        label="Payments"
        value={summary.count}
        hint="Recorded expenses"
        icon={ReceiptText}
        tone="payments"
      />
      <SpendingSummaryStat
        label="Refunds received"
        value={currencyMoney(summary.refunds, summary.currency)}
        hint="Shown separately"
        icon={RotateCcw}
        tone="refunds"
      />
      {summary.reviewCount > 0 && (
        <p className="spending-review-status">
          <CircleAlert size={14} aria-hidden="true" />
          {summary.reviewCount} included{" "}
          {summary.reviewCount === 1 ? "payment needs" : "payments need"}{" "}
          review.
        </p>
      )}
    </section>
  );
}
