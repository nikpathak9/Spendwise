import type { Transaction } from "../domain";

const receiptDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function transactionReceiptTimestamp(
  transaction: Transaction,
): number | undefined {
  if (transaction.source !== "Gmail" || !transaction.receipt?.receivedAt)
    return undefined;
  const timestamp = Date.parse(transaction.receipt.receivedAt);
  // An edited transaction date must not inherit a time from a different day.
  if (
    !Number.isFinite(timestamp) ||
    receiptDate.format(timestamp) !== transaction.date
  )
    return undefined;
  return timestamp;
}

export function compareTransactionRecency(a: Transaction, b: Transaction) {
  const byDate = b.date.localeCompare(a.date);
  if (byDate) return byDate;
  // Entries without a known receipt time retain their relative order.
  return (
    (transactionReceiptTimestamp(b) ?? 0) -
    (transactionReceiptTimestamp(a) ?? 0)
  );
}
