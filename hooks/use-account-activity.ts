"use client";
import { useMemo, useState } from "react";
import type { Transaction } from "@/lib/domain";
import { totals } from "@/lib/domain";
import {
  availableCategories,
  filterTransactions,
} from "@/lib/expenses/selectors";
import type { PaymentSourceRule } from "@/types/payment-source";

export function useAccountActivity(
  items: Transaction[],
  month: string,
  sourceRules: PaymentSourceRule[],
) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [method, setMethod] = useState("All methods");
  const [currency, setCurrency] = useState("All currencies");
  const [kind, setKind] = useState("all");
  const filtered = useMemo(
    () =>
      filterTransactions(
        items,
        { month, query, category, method, currency, reviewOnly: false },
        sourceRules,
      ).filter((item) => kind === "all" || item.kind === kind),
    [items, month, query, category, method, currency, kind, sourceRules],
  );
  const monthly = useMemo(
    () => items.filter((item) => item.date.startsWith(month)),
    [items, month],
  );
  return {
    query,
    setQuery,
    category,
    setCategory,
    method,
    setMethod,
    currency,
    setCurrency,
    kind,
    setKind,
    filtered,
    figures: totals(monthly),
    monthly,
    categories: availableCategories(items, []),
    hasFilters: Boolean(
      query ||
      category !== "All categories" ||
      method !== "All methods" ||
      currency !== "All currencies" ||
      kind !== "all",
    ),
  };
}
