"use client";
import { ArrowUpRight } from "lucide-react";
import { money, type Transaction } from "@/lib/domain";
import { currencyMoney, currencyTotals } from "@/lib/currency";
import { monthLabel } from "@/lib/dates";
import { overviewWeeks } from "@/lib/expenses/overview";
import type { SpendingSummary } from "@/types/spending";
import WeeklySpendingChart from "./weekly-spending-chart";

export default function SpendingSnapshot({
  spending,
  items,
  month,
  onExplore,
}: {
  spending: SpendingSummary;
  items: Transaction[];
  month: string;
  onExplore: () => void;
}) {
  const foreign = currencyTotals(items);
  return (
    <section
      className="overview-summary"
      aria-label="Monthly spending snapshot"
    >
      <div className="overview-summary-main">
        <span className="overview-kicker">
          <span />
          {monthLabel(month)} · INR
        </span>
        <h2>Spending captured</h2>
        <strong className="overview-total">{money(spending.spending)}</strong>
        <p className="overview-payment-count">
          {spending.count} {spending.count === 1 ? "payment" : "payments"} this
          month
        </p>
        {foreign.length > 0 && (
          <div className="overview-foreign">
            {foreign.map((group) => (
              <span key={group.currency}>
                {currencyMoney(group.spending, group.currency)}{" "}
                <small>separate</small>
              </span>
            ))}
          </div>
        )}
        <button className="overview-explore" onClick={onExplore}>
          Explore spending <ArrowUpRight size={16} />
        </button>
      </div>
      <WeeklySpendingChart key={month} weeks={overviewWeeks(items, month)} />
      <p className="overview-coverage">
        Based on imported and added payments, not a live account balance.
      </p>
    </section>
  );
}
