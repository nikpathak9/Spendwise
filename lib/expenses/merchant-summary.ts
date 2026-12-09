import type { Transaction } from "../domain";
import type { MerchantSpending } from "../../types/workspace";
import { normalizeMerchant } from "./categorization";
import { isActiveTransaction } from "./visibility";
import { isInr } from "../currency";

const merchantAliases: [RegExp, string][] = [
  [/\b(zepto|zeptonow|kiranakart)\b/, "Zepto"],
  [/\b(blinkit|blink commerce)\b/, "Blinkit"],
  [
    /\b(bigbasket|big basket|innovative retail concepts|supermarket grocery supplies)\b/,
    "BigBasket",
  ],
  [/\b(swiggy|bundl technologies)\b/, "Swiggy"],
  [/\b(zomato|eternal limited)\b/, "Zomato"],
  [/\b(myntra)\b/, "Myntra"],
  [/\b(flipkart)\b/, "Flipkart"],
  [/\b(amazon(?!\s+pay\b)|amzn)\b/, "Amazon"],
  [/\b(youtube|google youtube)\b/, "YouTube"],
  [/\b(uber)\b/, "Uber"],
];

export function merchantIdentity(transaction: Transaction): {
  key: string;
  name: string;
} {
  const normalized = normalizeMerchant(transaction.merchant);
  // Unknown recipients are not evidence of one common merchant.
  if (
    !normalized ||
    /^(unknown recipient|unknown|unidentified|rs|inr)$/.test(normalized)
  )
    return {
      key: `unknown:${transaction.id}`,
      name: transaction.merchant || "Unknown recipient",
    };
  const alias = merchantAliases.find(([pattern]) => pattern.test(normalized));
  if (alias)
    return { key: `merchant:${normalizeMerchant(alias[1])}`, name: alias[1] };
  return { key: `merchant:${normalized}`, name: transaction.merchant.trim() };
}

export function merchantBreakdown(items: Transaction[]): MerchantSpending[] {
  const groups = new Map<string, MerchantSpending>();
  for (const transaction of items) {
    if (
      transaction.kind !== "expense" ||
      !isActiveTransaction(transaction) ||
      !isInr(transaction)
    )
      continue;
    const identity = merchantIdentity(transaction);
    const group = groups.get(identity.key) || {
      ...identity,
      value: 0,
      count: 0,
      categories: [],
    };
    group.value += transaction.amount;
    group.count++;
    if (!group.categories.includes(transaction.category))
      group.categories.push(transaction.category);
    groups.set(identity.key, group);
  }
  return [...groups.values()].sort(
    (a, b) => b.value - a.value || a.name.localeCompare(b.name),
  );
}
