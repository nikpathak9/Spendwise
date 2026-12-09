import type { Transaction } from "../domain";
import type {
  CardType,
  PaymentChannel,
  PaymentChannelSummary,
  PaymentSourceRule,
  PaymentSourceSummary,
} from "../../types/payment-source";
import { explicitCardType } from "../email/payment-funding";
import { isActiveTransaction } from "./visibility";
import { isInr } from "../currency";

export function paymentSourceKey(transaction: Transaction): string {
  const account = transaction.account
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  // Keep differently named accounts separate, even if their last four digits match.
  const identity =
    transaction.method === "UPI" && transaction.payerUpiId
      ? `upi:${transaction.payerUpiId.toLowerCase()}`
      : account && account !== "unidentified account"
        ? `account:${account}`
        : `unknown:${transaction.id}`;
  return `${transaction.method}:${identity}`;
}

export function transactionCardType(
  transaction: Transaction,
  rules: PaymentSourceRule[] = [],
): CardType | undefined {
  const read = transaction.receipt?.cardIdentity;
  if (
    read?.status === "ambiguous" ||
    read?.status === "not-card" ||
    read?.status === "unverified"
  )
    return undefined;
  if (read?.type && (read.status === "identified" || read.status === "partial"))
    return read.type;
  const override = rules.find(
    (rule) => rule.key === paymentSourceKey(transaction),
  )?.cardType;
  return (
    override ||
    transaction.cardType ||
    (transaction.account
      .match(/\b(debit|credit)(?:\s+card)?\s*(?=[•*]|ending\b)/i)?.[1]
      .toLowerCase() as CardType | undefined) ||
    explicitCardType(
      `${transaction.account}\n${transaction.receipt?.subject || ""}\n${/^your\s.{0,65}\b(?:debit|credit)\s+card\b/i.test(transaction.merchant) ? transaction.merchant : ""}`,
    )
  );
}

export function paymentChannel(
  transaction: Transaction,
  rules: PaymentSourceRule[] = [],
): PaymentChannel {
  const read = transaction.receipt?.cardIdentity;
  if (read?.method === "UPI" && read.status !== "ambiguous") return "UPI";
  if (
    transaction.method !== "Card" &&
    !(read?.method === "Card" && read.status !== "ambiguous")
  )
    return transaction.method;
  const type = transactionCardType(transaction, rules);
  return type === "debit"
    ? "Debit card"
    : type === "credit"
      ? "Credit card"
      : "Card type unknown";
}

export function paymentSourceName(
  transaction: Transaction,
  rules: PaymentSourceRule[] = [],
): string {
  const rule = rules.find((item) => item.key === paymentSourceKey(transaction));
  return (
    rule?.label ||
    (transaction.method === "UPI" && transaction.payerUpiId) ||
    `${paymentChannel(transaction, rules)} · ${transaction.account}`
  );
}

export function paymentSourceBreakdown(
  items: Transaction[],
  rules: PaymentSourceRule[] = [],
) {
  const sources = new Map<string, PaymentSourceSummary>();
  const channels = new Map<PaymentChannel, PaymentChannelSummary>(
    (["UPI", "Debit card", "Credit card"] as const).map((name) => [
      name,
      { name, count: 0, value: 0 },
    ]),
  );
  for (const transaction of items) {
    if (
      transaction.kind !== "expense" ||
      !isActiveTransaction(transaction) ||
      !isInr(transaction)
    )
      continue;
    const channel = paymentChannel(transaction, rules);
    const total = channels.get(channel) || {
      name: channel,
      value: 0,
      count: 0,
    };
    total.value += transaction.amount;
    total.count++;
    channels.set(channel, total);
    // A source can contain ambiguous historical card records; keep those visible.
    const key = paymentSourceKey(transaction);
    const groupKey = `${key}|${channel}`;
    const source = sources.get(groupKey) || {
      key,
      name: paymentSourceName(transaction, rules),
      account: transaction.account,
      method: transaction.method,
      channel,
      value: 0,
      count: 0,
    };
    source.value += transaction.amount;
    source.count++;
    sources.set(groupKey, source);
  }
  return {
    channels: [...channels.values()],
    sources: [...sources.values()].sort(
      (a, b) => b.value - a.value || a.name.localeCompare(b.name),
    ),
  };
}

export function paymentSourceRuleFromForm(
  data: FormData,
  source: PaymentSourceSummary,
): PaymentSourceRule {
  const label = String(data.get("label") || "").trim();
  const cardType = String(data.get("cardType") || "");
  if (label.length > 100)
    throw new Error("Keep the source name under 100 characters.");
  if (
    cardType &&
    (source.method !== "Card" || !["debit", "credit"].includes(cardType))
  )
    throw new Error("Choose debit, credit, or leave the card type unknown.");
  return {
    key: source.key,
    label,
    ...(cardType ? { cardType: cardType as CardType } : {}),
  };
}
