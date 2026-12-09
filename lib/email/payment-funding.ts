import type { CardType } from "../../types/payment-source";
import type { Transaction } from "../domain";

export function explicitCardType(text: string): CardType | undefined {
  const debit = /\bdebit\s+card\b/i.test(text);
  const credit = /\bcredit\s+card\b/i.test(text);
  return debit === credit ? undefined : debit ? "debit" : "credit";
}

export function paymentFunding(text: string) {
  const evidence = text.split(
    /(?:^|\n)\s*(?:if\s+you\s+did\s+not|important\s+note|need\s+help|warm\s+regards|disclaimer|terms\s+(?:and|&))/i,
  )[0];
  const payerUpiId = evidence
    .match(
      /(?:^|\n)\s*(?:your\s+(?:UPI(?:\s+ID)?|VPA)|payer\s+(?:UPI(?:\s+ID)?|VPA))\s*[:=]\s*([A-Za-z0-9._+-]+@[A-Za-z0-9.-]+)/i,
    )?.[1]
    .replace(/[.,;:]+$/, "")
    .toLowerCase();
  const cardType = explicitCardType(evidence);
  return {
    ...(cardType ? { cardType } : {}),
    ...(payerUpiId ? { payerUpiId } : {}),
  };
}

export function paymentMethod(text: string): Transaction["method"] {
  const subject = text.split("\n")[0];
  if (/\bUPI\b/i.test(subject)) return "UPI";
  if (/\b(?:credit|debit)\s+card\b/i.test(subject)) return "Card";
  const evidence = text.split(
    /(?:^|\n)\s*(?:if\s+you\s+did\s+not|important\s+note|need\s+help|warm\s+regards|disclaimer)/i,
  )[0];
  return /\bUPI\b|\b(?:to|towards)\s+VPA\b/i.test(evidence)
    ? "UPI"
    : /\bcard\b/i.test(evidence)
      ? "Card"
      : "Bank transfer";
}
