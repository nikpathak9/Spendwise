import { type Transaction } from "../domain";
import { currencyOf, toMinorUnits } from "../currency";
import type { PaymentReceipt } from "../../types/payment-receipt";
import { isActiveTransaction } from "./visibility";

export function canReadCardDetails(item: Transaction): boolean {
  return (
    item.source === "Gmail" &&
    isActiveTransaction(item) &&
    Boolean(item.messageId && item.connectionId) &&
    (item.method === "Card" ||
      /\bcard\b/i.test(
        `${item.account}\n${item.receipt?.subject || ""}\n${item.merchant}`,
      ) ||
      (item.method === "Bank transfer" &&
        item.account === "Unidentified account"))
  );
}
export function cardReceiptMatchesPayment(
  existing: Transaction,
  receipt: PaymentReceipt,
): boolean {
  if (!canReadCardDetails(existing) || !receipt.cardIdentity) return false;
  // Preserve user corrections and all payment fields. Unverified amounts cannot drive assignment.
  if (
    receipt.assessment?.status !== "payment" ||
    receipt.assessment.kind !== existing.kind ||
    receipt.assessment.multiplePayments
  )
    return false;
  try {
    return (
      currencyOf(receipt.assessment) === currencyOf(existing) &&
      toMinorUnits(
        receipt.assessment.amount,
        currencyOf(receipt.assessment),
      ) === existing.amount
    );
  } catch {
    return false;
  }
}
export function enrichCardReceipt(
  existing: Transaction,
  receipt: PaymentReceipt,
): Transaction | null {
  if (!canReadCardDetails(existing) || !receipt.cardIdentity) return null;
  const verified = cardReceiptMatchesPayment(existing, receipt);
  const updated = {
    ...existing,
    receipt: {
      ...receipt,
      ...existing.receipt,
      assessment: receipt.assessment,
      cardIdentity: verified
        ? receipt.cardIdentity
        : { version: 1 as const, status: "unverified" as const },
    },
  };
  return JSON.stringify(updated) === JSON.stringify(existing) ? null : updated;
}
