"use client";
import { Target } from "lucide-react";
export default function BudgetEmptyState({
  onSpending,
}: {
  onSpending: () => void;
}) {
  return (
    <section className="panel budget-empty-state">
      <span className="empty-state-icon">
        <Target size={26} />
      </span>
      <h3>No budgets set</h3>
      <p>
        Your spending is already tracked. Add a monthly limit only when you want
        to plan for a category.
      </p>
      <button className="button secondary" onClick={onSpending}>
        View actual spending
      </button>
    </section>
  );
}
