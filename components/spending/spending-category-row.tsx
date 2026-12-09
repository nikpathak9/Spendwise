"use client";
import { ChevronRight } from "lucide-react";
import { currencyMoney } from "@/lib/currency";
import { categoryAppearance } from "@/lib/category-appearance";
import CategoryIcon from "@/components/ui/category-icon";
import type { Currency } from "@/types/currency";
import type { SpendingCategory } from "@/types/spending";
export default function SpendingCategoryRow({
  category,
  currency,
  onSelect,
}: {
  category: SpendingCategory;
  currency: Currency;
  onSelect: (category: string) => void;
}) {
  const appearance = categoryAppearance(category.name);
  const percent = new Intl.NumberFormat("en-IN", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(category.share);
  return (
    <li>
      <button
        className="spending-category-row"
        onClick={() => onSelect(category.name)}
        aria-label={`View ${category.count} ${category.count === 1 ? "payment" : "payments"} in ${category.name}`}
      >
        <CategoryIcon category={category.name} />
        <span className="spending-category-content">
          <span className="spending-category-heading">
            <strong>{category.name}</strong>
            <strong>{currencyMoney(category.value, currency)}</strong>
          </span>
          <span className="spending-category-meta">
            <span>
              {category.count} {category.count === 1 ? "payment" : "payments"}
            </span>
            <span>{percent} of spending</span>
          </span>
          <span className="spending-share-bar" aria-hidden="true">
            <i
              style={{
                width: `${category.share * 100}%`,
                background: appearance.color,
              }}
            />
          </span>
        </span>
        <ChevronRight size={17} aria-hidden="true" />
      </button>
    </li>
  );
}
