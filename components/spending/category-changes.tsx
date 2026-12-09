"use client";
import { useId, useState } from "react";
import type { CategoryChange } from "@/types/spending-comparison";
import type { Currency } from "@/types/currency";
import { currencyMoney } from "@/lib/currency";
import CategoryIcon from "@/components/ui/category-icon";

export default function CategoryChanges({
  changes,
  currency,
}: {
  changes: CategoryChange[];
  currency: Currency;
}) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  return (
    <section
      className="panel comparison-category-changes"
      aria-label="Category changes between comparison periods"
    >
      <div className="panel-heading">
        <div>
          <h2>Category changes</h2>
          <p>Recorded increases and decreases across the comparison periods.</p>
        </div>
        <span className="spending-group-count">
          {changes.length} {changes.length === 1 ? "category" : "categories"}
        </span>
      </div>
      {!changes.length ? (
        <p className="comparison-changes-empty">
          No category changes in these comparison periods.
        </p>
      ) : (
        <>
          <ul id={listId}>
            {(expanded ? changes : changes.slice(0, 3)).map((item) => (
              <li key={item.name}>
                <div>
                  <span className="comparison-category-name">
                    <CategoryIcon category={item.name} />
                    <strong>{item.name}</strong>
                  </span>
                  <strong>
                    {item.change > 0 ? "+" : ""}
                    {currencyMoney(item.change, currency)}
                  </strong>
                </div>
                <small>
                  Previous {currencyMoney(item.previous, currency)} → Current{" "}
                  {currencyMoney(item.current, currency)}
                </small>
              </li>
            ))}
          </ul>
          {changes.length > 3 && (
            <button
              className="text-button"
              aria-expanded={expanded}
              aria-controls={listId}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded
                ? "Show top 3 changes"
                : `Show all ${changes.length} category changes`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
