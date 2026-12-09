"use client";
import { currencyMoney } from "@/lib/currency";
import type { Currency } from "@/types/currency";
import { monthLabel } from "@/lib/dates";

export default function PaymentSelectionSummary({
  title,
  month,
  count,
  spending,
  onClear,
  currency = "INR",
}: {
  title: string;
  month: string;
  count: number;
  spending: number;
  onClear: () => void;
  currency?: Currency;
}) {
  return (
    <div className="payment-selection-summary" role="status">
      <div>
        <strong>{title}</strong>
        <p>
          {count} outgoing {count === 1 ? "payment" : "payments"} ·{" "}
          {monthLabel(month)} · {currencyMoney(spending, currency)}
        </p>
      </div>
      <button type="button" className="text-button" onClick={onClear}>
        Clear filters
      </button>
    </div>
  );
}
