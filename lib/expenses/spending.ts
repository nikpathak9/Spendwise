import type { Transaction } from "../domain";
import type { Currency } from "../../types/currency";
import type { SpendingSummary } from "../../types/spending";
import { currencyOf } from "../currency";
import { isActiveTransaction } from "./visibility";
import { merchantIdentity } from "./merchant-summary";

export function spendingCurrencies(
  items: Transaction[],
  month: string,
): Currency[] {
  const found = new Set<Currency>(["INR"]);
  for (const item of items)
    if (
      isActiveTransaction(item) &&
      item.date.startsWith(month) &&
      ["expense", "refund"].includes(item.kind)
    )
      found.add(currencyOf(item));
  return [...found].sort((a, b) =>
    a === "INR" ? -1 : b === "INR" ? 1 : a.localeCompare(b),
  );
}
// Actual spending is independent of whether a category has a budget.
export function monthlySpending(
  items: Transaction[],
  month: string,
  currency: Currency,
): SpendingSummary {
  const result: SpendingSummary = {
    currency,
    spending: 0,
    refunds: 0,
    count: 0,
    reviewCount: 0,
    categories: [],
    merchants: [],
  };
  const categories = new Map<string, { value: number; count: number }>();
  const merchants = new Map<string, SpendingSummary["merchants"][number]>();
  for (const item of items) {
    if (
      !isActiveTransaction(item) ||
      !item.date.startsWith(month) ||
      currencyOf(item) !== currency
    )
      continue;
    if (item.kind === "refund") result.refunds += item.amount;
    if (item.kind !== "expense") continue;
    result.spending += item.amount;
    result.count++;
    if (item.review) result.reviewCount++;
    const category = categories.get(item.category) || { value: 0, count: 0 };
    category.value += item.amount;
    category.count++;
    categories.set(item.category, category);
    const identity = merchantIdentity(item);
    const merchant = merchants.get(identity.key) || {
      ...identity,
      value: 0,
      count: 0,
      categories: [],
    };
    merchant.value += item.amount;
    merchant.count++;
    if (!merchant.categories.includes(item.category))
      merchant.categories.push(item.category);
    merchants.set(identity.key, merchant);
  }
  result.categories = [...categories]
    .map(([name, value]) => ({
      name,
      ...value,
      share: result.spending ? value.value / result.spending : 0,
    }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  result.merchants = [...merchants.values()].sort(
    (a, b) => b.value - a.value || a.name.localeCompare(b.name),
  );
  return result;
}
