"use client";
import { money, type Budget } from "@/lib/domain";
import CategoryIcon from "@/components/ui/category-icon";
export default function BudgetCard({
  budget: b,
  spent,
  onEdit,
}: {
  budget: Budget;
  spent: number;
  onEdit: (budget: Budget) => void;
}) {
  const ratio = b.limit ? spent / b.limit : 0;
  return (
    <button
      className={`panel budget-card ${ratio >= 1 ? "is-over" : ratio >= 0.8 ? "is-near" : ""}`}
      aria-label={`Edit ${b.category} budget`}
      key={b.category}
      onClick={() => onEdit(b)}
    >
      <div className="budget-card-top">
        <CategoryIcon category={b.category} />
        <span
          className={`budget-status ${ratio >= 1 ? "over" : ratio >= 0.8 ? "near" : ""}`}
        >
          {ratio >= 1
            ? "Over budget"
            : ratio >= 0.8
              ? "Getting close"
              : "On track"}
        </span>
      </div>
      <h3>{b.category}</h3>
      <div className="budget-amount">
        <small>Spent this month</small>
        <strong>{money(spent, true)}</strong>
        <span>Monthly limit {money(b.limit, true)}</span>
      </div>
      <div
        className={`progress ${ratio >= 1 ? "over" : ratio >= 0.8 ? "near" : ""}`}
        role="progressbar"
        aria-label={`${b.category} budget used`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.round(ratio * 100))}
        aria-valuetext={`${money(spent)} spent of ${money(b.limit)}`}
      >
        <i style={{ width: `${Math.min(100, ratio * 100)}%` }} />
      </div>
      <div className="budget-card-bottom">
        <span>
          {money(Math.abs(b.limit - spent), true)}{" "}
          {spent > b.limit ? "over" : "left"}
        </span>
        <span>{Math.round(ratio * 100)}%</span>
      </div>
    </button>
  );
}
