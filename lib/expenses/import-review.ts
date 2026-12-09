import type { Transaction } from "../domain";
import type { EmailRejectionReason } from "../../types/email-assessment";

export function canAuditImport(transaction: Transaction): boolean {
  return (
    transaction.source === "Gmail" &&
    !transaction.duplicateMerge &&
    (transaction.review === true ||
      transaction.reviewDecision === "automatic") &&
    !transaction.importReview &&
    Boolean(transaction.messageId && transaction.connectionId)
  );
}

export function excludeImport(
  transaction: Transaction,
  reason: EmailRejectionReason,
  checkedAt: string,
): Transaction | null {
  if (!canAuditImport(transaction)) return null;
  return {
    ...transaction,
    importReview: { status: "excluded", reason, checkedAt },
  };
}

export function restoreImport(transaction: Transaction): Transaction {
  return {
    ...transaction,
    review: true,
    reviewDecision: undefined,
    reviewReasons: ["restored"],
    importReview: { status: "kept", checkedAt: new Date().toISOString() },
  };
}

export function manuallyExcludeImport(
  transaction: Transaction,
  checkedAt: string,
): Transaction {
  if (transaction.source !== "Gmail")
    throw new Error(
      "Only Gmail imports can be excluded as non-payment emails.",
    );
  return {
    ...transaction,
    importReview: { status: "excluded", reason: "user-excluded", checkedAt },
  };
}
