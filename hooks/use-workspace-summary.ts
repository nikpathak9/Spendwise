"use client";
import { useMemo } from "react";
import type { Transaction, Budget } from "@/lib/domain";
import { availableCategories, monthlySummary } from "@/lib/expenses/selectors";
import type { PaymentSourceRule } from "@/types/payment-source";
import { today } from "@/lib/domain";
export function useWorkspaceSummary(
  items: Transaction[],
  budgets: Budget[],
  month: string,
  sourceRules: PaymentSourceRule[] = [],
) {
  const summary = useMemo(
    () => monthlySummary(items, budgets, month, today(), sourceRules),
    [items, budgets, month, sourceRules],
  );
  const allCategories = useMemo(
    () => availableCategories(items, budgets),
    [items, budgets],
  );
  const reviewCount = useMemo(
    () => items.filter((transaction) => transaction.review).length,
    [items],
  );
  return { ...summary, allCategories, reviewCount, sourceRules };
}
