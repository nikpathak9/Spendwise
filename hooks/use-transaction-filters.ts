"use client";
import { useMemo, useState } from "react";
import type { Transaction } from "@/lib/domain";
import { filterTransactions } from "@/lib/expenses/selectors";
import type { MerchantSelection, WorkspacePeriod } from "@/types/workspace";
import type { AccountScope, FinancialAccount } from "@/types/account-preview";
import { accountScopeLabel } from "@/lib/expenses/account-scope";
import type {
  PaymentSourceRule,
  PaymentSourceSelection,
} from "@/types/payment-source";
export function useTransactionFilters(
  items: Transaction[],
  reviewOnly: boolean,
  sourceRules: PaymentSourceRule[],
  period: WorkspacePeriod,
  accounts: FinancialAccount[],
) {
  const { month, setMonth, shiftMonth } = period;
  const [accountScope, setAccountScope] = useState<AccountScope>("all");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [method, setMethod] = useState("All methods");
  const [currency, setCurrency] = useState("All currencies");
  const [merchant, setMerchant] = useState<MerchantSelection | null>(null);
  const [expenseOnly, setExpenseOnly] = useState(false);
  const [paymentSource, setPaymentSource] =
    useState<PaymentSourceSelection | null>(null);
  const filtered = useMemo(
    () =>
      filterTransactions(
        items,
        {
          month,
          query,
          category,
          method,
          currency,
          reviewOnly,
          merchantKey: merchant?.key,
          expenseOnly,
          sourceKey: paymentSource?.key,
          accountScope,
        },
        sourceRules,
        accounts,
      ),
    [
      items,
      month,
      query,
      category,
      method,
      currency,
      reviewOnly,
      merchant,
      expenseOnly,
      paymentSource,
      sourceRules,
      accounts,
      accountScope,
    ],
  );
  function reset() {
    setQuery("");
    setCategory("All categories");
    setMethod("All methods");
    setCurrency("All currencies");
    setMerchant(null);
    setExpenseOnly(false);
    setPaymentSource(null);
    setAccountScope("all");
  }
  return {
    month,
    setMonth,
    query,
    setQuery,
    category,
    setCategory,
    method,
    setMethod,
    currency,
    setCurrency,
    merchant,
    setMerchant,
    expenseOnly,
    setExpenseOnly,
    paymentSource,
    setPaymentSource,
    filtered,
    sourceRules,
    accountScope,
    setAccountScope,
    accountLabel:
      accountScope === "all" ? "" : accountScopeLabel(accountScope, accounts),
    reset,
    shiftMonth,
    hasFilters: Boolean(
      query ||
      accountScope !== "all" ||
      category !== "All categories" ||
      method !== "All methods" ||
      currency !== "All currencies" ||
      merchant ||
      paymentSource ||
      expenseOnly,
    ),
  };
}
