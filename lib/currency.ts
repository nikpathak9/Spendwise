import type { Currency } from "../types/currency";
import type { Transaction } from "./domain";
import { isActiveTransaction } from "./expenses/visibility";

export const currencies: Currency[] = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "SGD",
  "AUD",
  "CAD",
  "JPY",
  "VND",
  "THB",
  "CHF",
  "CNY",
  "HKD",
  "NPR",
  "LKR",
  "MYR",
  "IDR",
  "SAR",
  "QAR",
  "KWD",
  "BHD",
  "OMR",
  "KRW",
];
export function isCurrency(value: string): value is Currency {
  return currencies.includes(value as Currency);
}
export const currencyOf = (item: { currency?: Currency }): Currency =>
  item.currency || "INR";
export const isInr = (item: { currency?: Currency }) =>
  currencyOf(item) === "INR";
export function currencyDigits(currency: Currency): number {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits!;
}
export function toMinorUnits(value: string, currency: Currency): number {
  if (!isCurrency(currency)) throw new Error("Choose a supported currency.");
  const clean = value.trim().replace(/,/g, "");
  const digits = currencyDigits(currency);
  if (
    !new RegExp(`^\\d+${digits ? `(\\.\\d{1,${digits}})?` : ""}$`).test(clean)
  )
    throw new Error(
      `Enter a positive ${currency} amount with at most ${digits} decimal places.`,
    );
  const [whole, fraction = ""] = clean.split(".");
  const amount =
    Number(whole) * 10 ** digits + Number(fraction.padEnd(digits, "0"));
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 10_000_000_000)
    throw new Error("Enter a positive amount within the supported limit.");
  return amount;
}
export function decimalAmount(amount: number, currency: Currency): string {
  return (amount / 10 ** currencyDigits(currency)).toFixed(
    currencyDigits(currency),
  );
}
export function currencyMoney(amount: number, currency: Currency): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    currencyDisplay: currency === "INR" ? "symbol" : "code",
    ...(currency === "INR"
      ? {
          minimumFractionDigits: amount % 100 ? 2 : 0,
          maximumFractionDigits: 2,
        }
      : {}),
  }).format(amount / 10 ** currencyDigits(currency));
}
export const transactionMoney = (
  item: Pick<Transaction, "amount" | "currency">,
) => currencyMoney(item.amount, currencyOf(item));
export function currencyTotals(items: Transaction[], foreignOnly = true) {
  const groups = new Map<
    Currency,
    {
      currency: Currency;
      spending: number;
      refunds: number;
      income: number;
      payments: number;
    }
  >();
  for (const item of items) {
    if (
      !isActiveTransaction(item) ||
      item.kind === "transfer" ||
      (foreignOnly && isInr(item))
    )
      continue;
    const currency = currencyOf(item);
    const group = groups.get(currency) || {
      currency,
      spending: 0,
      refunds: 0,
      income: 0,
      payments: 0,
    };
    if (item.kind === "expense") {
      group.spending += item.amount;
      group.payments++;
    }
    if (item.kind === "refund") group.refunds += item.amount;
    if (item.kind === "income") group.income += item.amount;
    groups.set(currency, group);
  }
  return [...groups.values()].sort((a, b) =>
    a.currency.localeCompare(b.currency),
  );
}
