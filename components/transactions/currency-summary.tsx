"use client";
import type { Transaction } from "@/lib/domain";
import { currencyMoney, currencyTotals } from "@/lib/currency";

export default function CurrencySummary({ items }: { items: Transaction[] }) {
  const groups = currencyTotals(items);
  if (!groups.length) return null;
  return (
    <section
      className="currency-summary"
      aria-label="Payments in other currencies"
    >
      <div>
        <h3>Payments in other currencies</h3>
        <p>
          Included in your activity, kept separate from INR totals. Amounts are
          shown in the currency used for each payment.
        </p>
      </div>
      <div className="currency-summary-values">
        {groups.map((group) => (
          <div key={group.currency}>
            <span>{group.currency} spending</span>
            <strong>{currencyMoney(group.spending, group.currency)}</strong>
            <small>
              {group.payments} {group.payments === 1 ? "payment" : "payments"}
            </small>
            {group.refunds > 0 && (
              <small>
                Refunds {currencyMoney(group.refunds, group.currency)}
              </small>
            )}
            {group.income > 0 && (
              <small>
                Income {currencyMoney(group.income, group.currency)}
              </small>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
