"use client";
import { useState } from "react";
import { PieChart } from "lucide-react";
import type { SpendingCategory } from "@/types/spending";
import type { Currency } from "@/types/currency";
import SpendingCategoryRow from "./spending-category-row";
export default function SpendingCategories({
  categories,
  currency,
  onSelect,
}: {
  categories: SpendingCategory[];
  currency: Currency;
  onSelect: (category: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <section
      className="panel spending-categories"
      aria-label="Monthly spending by category"
    >
      <div className="panel-heading">
        <div>
          <h2>Where your money went</h2>
          <p>
            {categories.length
              ? "Open a category to see its individual payments."
              : "Your expenses will be grouped here."}
          </p>
        </div>
        <span className="spending-group-count">
          {categories.length}{" "}
          {categories.length === 1 ? "category" : "categories"}
        </span>
      </div>
      {categories.length ? (
        <>
          <ul className="spending-rows">
            {(expanded ? categories : categories.slice(0, 10)).map(
              (category) => (
                <SpendingCategoryRow
                  key={category.name}
                  category={category}
                  currency={currency}
                  onSelect={onSelect}
                />
              ),
            )}
          </ul>
          {categories.length > 10 && (
            <button
              className="text-button spending-show-more"
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded
                ? "Show top 10 categories"
                : `Show all ${categories.length} categories`}
            </button>
          )}
        </>
      ) : (
        <div className="spending-empty">
          <span className="spending-empty-icon">
            <PieChart size={24} aria-hidden="true" />
          </span>
          <h3>No spending recorded in this currency</h3>
          <p>Try another month or currency, or import your payments.</p>
        </div>
      )}
    </section>
  );
}
