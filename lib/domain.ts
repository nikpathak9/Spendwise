import type { PaymentReceipt } from "../types/payment-receipt";
import type { Currency } from "../types/currency";
import { currencyOf, isInr } from "./currency";
import type { ImportReview } from "../types/email-assessment";
import type { CardType } from "../types/payment-source";
import type {
  DuplicateKeepDecision,
  DuplicateMerge,
} from "../types/duplicate-review";
import { isActiveTransaction } from "./expenses/visibility";
import type {
  ReviewDecision,
  TransactionReviewReason,
} from "../types/transaction-review";

export const categories = [
  "Groceries",
  "Food & dining",
  "Shopping",
  "Transport",
  "Bills & utilities",
  "Subscriptions",
  "Healthcare",
  "Travel",
  "Education",
  "Entertainment",
  "Rent",
  "Family & gifts",
  "Other",
  "Uncategorized",
] as const;
export type Category = (typeof categories)[number];
export type Transaction = {
  id: string;
  amount: number;
  currency?: Currency;
  merchant: string;
  date: string;
  category: string;
  method: "UPI" | "Card" | "Bank transfer" | "Cash";
  cardType?: CardType;
  payerUpiId?: string;
  kind: "expense" | "income" | "refund" | "transfer";
  account: string;
  source: "Manual" | "Gmail" | "CSV" | "Demo";
  review: boolean;
  reviewDecision?: ReviewDecision;
  reviewReasons?: TransactionReviewReason[];
  reference?: string;
  messageId?: string;
  connectionId?: string;
  receipt?: PaymentReceipt;
  importReview?: ImportReview;
  duplicateKeptWith?: DuplicateKeepDecision[];
  duplicateMerge?: DuplicateMerge;
};
export type Budget = { category: string; limit: number };
export type Rule = { merchant: string; category: string };
export function money(paise: number, compact = false) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: compact ? 0 : 2,
    minimumFractionDigits: !compact && paise % 100 !== 0 ? 2 : 0,
  }).format(paise / 100);
}
export function toPaise(value: string): number {
  const clean = value.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean))
    throw new Error("Enter a positive amount with at most two decimal places.");
  const [whole, fraction = ""] = clean.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 100_000_000_00)
    throw new Error("Enter an amount between ₹0.01 and ₹10 crore.");
  return amount;
}
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export { suggestCategory } from "./expenses/categorization";
export function duplicateOf(
  item: Transaction,
  existing: Transaction[],
): Transaction | undefined {
  return existing.find(
    (t) =>
      (item.messageId &&
        item.connectionId &&
        t.messageId === item.messageId &&
        t.connectionId === item.connectionId) ||
      (item.reference &&
        t.reference === item.reference &&
        t.kind === item.kind &&
        currencyOf(t) === currencyOf(item) &&
        t.amount === item.amount),
  );
}
export function totals(items: Transaction[]) {
  items = items.filter((item) => isActiveTransaction(item) && isInr(item));
  return {
    spending: items
      .filter((t) => t.kind === "expense")
      .reduce((sum, t) => sum + t.amount, 0),
    refunds: items
      .filter((t) => t.kind === "refund")
      .reduce((sum, t) => sum + t.amount, 0),
    income: items
      .filter((t) => t.kind === "income")
      .reduce((sum, t) => sum + t.amount, 0),
  };
}
export function seedTransactions(): Transaction[] {
  const month = today().slice(0, 7);
  const rows: [
    string,
    number,
    string,
    string,
    Transaction["method"],
    number,
    boolean,
  ][] = [
    ["BigBasket", 184250, "Groceries", "HDFC •• 4821", "UPI", 8, false],
    [
      "Blue Tokai Coffee",
      38500,
      "Food & dining",
      "HDFC •• 4821",
      "UPI",
      8,
      false,
    ],
    ["Uber", 24800, "Transport", "ICICI •• 9012", "UPI", 7, false],
    ["Amazon", 249900, "Shopping", "HDFC Credit •• 7740", "Card", 7, false],
    [
      "Airtel Broadband",
      117900,
      "Bills & utilities",
      "ICICI •• 9012",
      "UPI",
      6,
      false,
    ],
    [
      "Spotify",
      11900,
      "Subscriptions",
      "HDFC Credit •• 7740",
      "Card",
      6,
      false,
    ],
    ["Ramesh Kumar", 65000, "Uncategorized", "HDFC •• 4821", "UPI", 5, true],
    ["Zomato", 64200, "Food & dining", "ICICI •• 9012", "UPI", 5, false],
    ["Blinkit", 98600, "Groceries", "HDFC •• 4821", "UPI", 4, false],
    [
      "Apollo Pharmacy",
      78000,
      "Healthcare",
      "HDFC Credit •• 7740",
      "Card",
      3,
      false,
    ],
    ["Metro recharge", 50000, "Transport", "HDFC •• 4821", "UPI", 2, false],
    ["Local store", 32000, "Uncategorized", "ICICI •• 9012", "UPI", 1, true],
  ];
  const day = Number(today().slice(-2));
  return rows.map(
    ([merchant, amount, category, account, method, d, review], i) => ({
      id: `demo-${i}`,
      merchant,
      amount,
      category,
      account,
      method,
      review,
      date: `${month}-${String(Math.min(d, day)).padStart(2, "0")}`,
      kind: "expense",
      source: "Demo",
    }),
  );
}
export const defaultBudgets: Budget[] = [
  { category: "Groceries", limit: 800000 },
  { category: "Food & dining", limit: 400000 },
  { category: "Shopping", limit: 600000 },
  { category: "Transport", limit: 250000 },
  { category: "Bills & utilities", limit: 400000 },
  { category: "Subscriptions", limit: 150000 },
];
