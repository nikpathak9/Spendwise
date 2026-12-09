import type { Transaction } from "../domain";

export function isActiveTransaction(transaction: Transaction): boolean {
  return (
    transaction.importReview?.status !== "excluded" &&
    !transaction.duplicateMerge
  );
}
