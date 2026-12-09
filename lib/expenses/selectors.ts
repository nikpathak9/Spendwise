import {
  categories,
  totals,
  today,
  type Transaction,
  type Budget,
} from "@/lib/domain";
import type { CategorySpending, DailySpending } from "@/types/workspace";
import { merchantBreakdown, merchantIdentity } from "./merchant-summary";
import { compareTransactionRecency } from "./transaction-order";
import { isActiveTransaction } from "./visibility";
import {
  paymentChannel,
  paymentSourceKey,
  paymentSourceBreakdown,
} from "./payment-sources";
import type { PaymentSourceRule } from "../../types/payment-source";
import { currencyOf, isInr } from "../currency";
import type {
  AccountScope,
  FinancialAccount,
} from "../../types/account-preview";
import { matchesAccountScope } from "./account-scope";

export function filterTransactions(
  items: Transaction[],
  filters: {
    month: string;
    query: string;
    category: string;
    method: string;
    reviewOnly: boolean;
    merchantKey?: string | null;
    expenseOnly?: boolean;
    sourceKey?: string | null;
    currency?: string;
    accountScope?: AccountScope;
  },
  sourceRules: PaymentSourceRule[] = [],
  accounts: FinancialAccount[] = [],
) {
  const query = filters.query.toLowerCase();
  return items
    .filter(
      (transaction) =>
        isActiveTransaction(transaction) &&
        matchesAccountScope(
          transaction,
          filters.accountScope || "all",
          accounts,
          sourceRules,
        ) &&
        transaction.date.startsWith(filters.month) &&
        (!filters.reviewOnly || transaction.review) &&
        (!filters.currency ||
          filters.currency === "All currencies" ||
          currencyOf(transaction) === filters.currency) &&
        (!filters.expenseOnly || transaction.kind === "expense") &&
        (!filters.merchantKey ||
          merchantIdentity(transaction).key === filters.merchantKey) &&
        (!filters.sourceKey ||
          paymentSourceKey(transaction) === filters.sourceKey) &&
        (filters.category === "All categories" ||
          transaction.category === filters.category) &&
        (filters.method === "All methods" ||
          transaction.method === filters.method ||
          paymentChannel(transaction, sourceRules) === filters.method) &&
        `${transaction.merchant} ${transaction.account} ${transaction.category} ${transaction.currency || "INR"} ${transaction.receipt?.cardIdentity?.issuer || ""} ${transaction.receipt?.cardIdentity?.last4 || ""} ${transaction.reference || ""} ${transaction.receipt?.contact.upiId || ""} ${transaction.receipt?.contact.email || ""} ${transaction.receipt?.contact.name || ""}`
          .toLowerCase()
          .includes(query),
    )
    .sort(compareTransactionRecency);
}
export function availableCategories(items: Transaction[], budgets: Budget[]) {
  return Array.from(
    new Set([
      ...categories,
      ...items.map((t) => t.category),
      ...budgets.map((b) => b.category),
    ]),
  );
}
export function monthlySummary(
  items: Transaction[],
  budgets: Budget[],
  month: string,
  currentDate = today(),
  sourceRules: PaymentSourceRule[] = [],
) {
  const monthly = items.filter(
    (t) => isActiveTransaction(t) && t.date.startsWith(month),
  );
  const expenses = monthly.filter((t) => t.kind === "expense" && isInr(t));
  const categoryTotals: Record<string, number> = {};
  const categoryCounts: Record<string, number> = {};
  const dailyTotals: Record<string, number> = {};
  for (const transaction of expenses) {
    categoryTotals[transaction.category] =
      (categoryTotals[transaction.category] || 0) + transaction.amount;
    categoryCounts[transaction.category] =
      (categoryCounts[transaction.category] || 0) + 1;
    dailyTotals[transaction.date] =
      (dailyTotals[transaction.date] || 0) + transaction.amount;
  }
  const grouped: CategorySpending[] = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ name, value, count: categoryCounts[name] }));
  const days = new Date(
    Number(month.slice(0, 4)),
    Number(month.slice(5)),
    0,
  ).getDate();
  const currentDay =
    month === currentDate.slice(0, 7) ? Number(currentDate.slice(-2)) : days;
  let cumulative = 0;
  const chart: DailySpending[] = Array.from(
    { length: currentDay },
    (_, index) => {
      cumulative +=
        dailyTotals[`${month}-${String(index + 1).padStart(2, "0")}`] || 0;
      return { day: index + 1, spent: cumulative / 100 };
    },
  );
  return {
    monthly,
    figures: totals(monthly),
    budgetTotal: budgets.reduce((sum, b) => sum + b.limit, 0),
    currentDay,
    chart,
    grouped,
    merchants: merchantBreakdown(expenses),
    paymentSources: paymentSourceBreakdown(expenses, sourceRules),
  };
}
