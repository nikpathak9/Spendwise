"use client";
import { ChevronRight } from "lucide-react";
import { currencyMoney } from "@/lib/currency";
import type { Currency } from "@/types/currency";
import type { MerchantSelection, MerchantSpending } from "@/types/workspace";

export default function SpendingMerchantRow({
  merchant,
  currency,
  total,
  onSelect,
}: {
  merchant: MerchantSpending;
  currency: Currency;
  total: number;
  onSelect: (merchant: MerchantSelection) => void;
}) {
  const share = total > 0 ? merchant.value / total : 0;
  const percent = new Intl.NumberFormat("en-IN", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(share);
  return (
    <li>
      <button
        className="spending-category-row"
        aria-label={`View ${merchant.count} ${merchant.count === 1 ? "payment" : "payments"} for ${merchant.name}`}
        onClick={() => onSelect({ key: merchant.key, name: merchant.name })}
      >
        <span
          className="merchant-icon spending-merchant-initial"
          aria-hidden="true"
        >
          {Array.from(merchant.name)[0]?.toUpperCase() || "?"}
        </span>
        <span className="spending-category-content">
          <span className="spending-category-heading">
            <strong>{merchant.name}</strong>
            <strong>{currencyMoney(merchant.value, currency)}</strong>
          </span>
          <span className="spending-category-meta">
            <span>
              {merchant.count} {merchant.count === 1 ? "payment" : "payments"}
            </span>
            <span>{percent} of spending</span>
          </span>
          <span className="spending-share-bar" aria-hidden="true">
            <i style={{ width: `${share * 100}%` }} />
          </span>
        </span>
        <ChevronRight size={17} aria-hidden="true" />
      </button>
    </li>
  );
}
