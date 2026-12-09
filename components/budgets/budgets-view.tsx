"use client";
import { Plus, Target } from "lucide-react";
import { type Transaction, type Budget } from "@/lib/domain";
import BudgetCard from "./budget-card";
import { isInr } from "@/lib/currency";
import BudgetEmptyState from "./budget-empty-state";
export default function BudgetsView({
  budgets,
  monthly,
  onEdit,
  onSpending,
  onClear,
  loading,
}: {
  budgets: Budget[];
  monthly: Transaction[];
  onEdit: (budget: Budget) => void;
  onSpending: () => void;
  onClear: () => void;
  loading: boolean;
}) {
  if (loading)
    return (
      <section className="panel budget-empty-state" role="status">
        Loading your budget settings…
      </section>
    );
  return (
    <div className="budgets-view">
      <section className="budget-intro">
        <span className="budget-intro-icon">
          <Target size={23} aria-hidden="true" />
        </span>
        <div>
          <span className="budget-intro-kicker">PLAN AT YOUR OWN PACE</span>
          <h2>Your monthly limits</h2>
          <p>
            Set a monthly INR limit only for the categories you want to plan.
            Actual spending is available separately.
          </p>
        </div>
        <button
          className="button secondary"
          onClick={() => onEdit({ category: "", limit: 0 })}
        >
          <Plus size={16} />
          Add budget
        </button>
      </section>
      <div className="budget-page-actions">
        <button className="text-button" onClick={onSpending}>
          View actual monthly spending →
        </button>
        {budgets.length > 1 && (
          <button className="text-button" onClick={onClear}>
            Clear all budget limits
          </button>
        )}
      </div>
      {!budgets.length && <BudgetEmptyState onSpending={onSpending} />}
      {budgets.length > 0 && (
        <div className="budget-grid">
          {budgets.map((budget) => (
            <BudgetCard
              key={budget.category}
              budget={budget}
              spent={monthly
                .filter(
                  (t) =>
                    t.kind === "expense" &&
                    isInr(t) &&
                    t.category === budget.category,
                )
                .reduce((sum, t) => sum + t.amount, 0)}
              onEdit={onEdit}
            />
          ))}
        </div>
      )}
    </div>
  );
}
