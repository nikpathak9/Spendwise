"use client";
import { Search } from "lucide-react";
import { currencies } from "@/lib/currency";

export default function TransactionFilters({
  query,
  setQuery,
  category,
  setCategory,
  method,
  setMethod,
  allCategories,
  currency,
  setCurrency,
}: {
  query: string;
  setQuery: (value: string) => void;
  category: string;
  setCategory: (value: string) => void;
  method: string;
  setMethod: (value: string) => void;
  allCategories: string[];
  currency: string;
  setCurrency: (value: string) => void;
}) {
  return (
    <div className="filterbar payment-filters">
      <label className="search">
        <Search size={17} />
        <input
          aria-label="Search transactions"
          placeholder="Search merchant, account, or reference…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <select
        aria-label="Filter category"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
      >
        <option>All categories</option>
        {allCategories.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <select
        aria-label="Filter payment method"
        value={method}
        onChange={(e) => setMethod(e.target.value)}
      >
        <option>All methods</option>
        {[
          "UPI",
          "Card",
          "Debit card",
          "Credit card",
          "Card type unknown",
          "Bank transfer",
          "Cash",
        ].map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
      <select
        aria-label="Filter currency"
        value={currency}
        onChange={(event) => setCurrency(event.target.value)}
      >
        <option>All currencies</option>
        {currencies.map((value) => (
          <option key={value}>{value}</option>
        ))}
      </select>
    </div>
  );
}
