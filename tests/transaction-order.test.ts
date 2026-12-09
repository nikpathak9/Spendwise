import { test } from "node:test";
import assert from "node:assert/strict";
import { filterTransactions } from "../lib/expenses/selectors";
import { transactionReceiptTimestamp } from "../lib/expenses/transaction-order";
import { displayTime } from "../lib/dates";
import type { Transaction } from "../lib/domain";

const base: Transaction = {
  id: "legacy",
  date: "2026-12-08",
  merchant: "Zepto",
  amount: 37800,
  category: "Groceries",
  kind: "expense",
  method: "UPI",
  account: "Account",
  source: "Gmail",
  review: false,
};
const filters = {
  month: "2026-12",
  query: "",
  category: "All categories",
  method: "All methods",
  reviewOnly: false,
};
function alert(id: string, receivedAt: string): Transaction {
  return { ...base, id, receipt: { contact: { direction: "to" }, receivedAt } };
}

test("the newest same-day payment is first in dashboard and transaction filters", () => {
  const older = alert("morning", "2026-12-08T03:30:00Z");
  const latest = alert("latest-zepto", "2026-12-08T15:48:00Z");
  const input = [base, older, latest];
  assert.deepEqual(
    filterTransactions(input, filters).map((item) => item.id),
    ["latest-zepto", "morning", "legacy"],
  );
  assert.deepEqual(
    input.map((item) => item.id),
    ["legacy", "morning", "latest-zepto"],
  );
  assert.equal(displayTime(transactionReceiptTimestamp(latest)!), "9:18 pm");
});

test("transaction dates take precedence over receipt timestamps", () => {
  const yesterday = {
    ...alert("yesterday", "2026-12-07T18:00:00Z"),
    date: "2026-12-07",
  };
  assert.deepEqual(
    filterTransactions([yesterday, base], filters).map((item) => item.id),
    ["legacy", "yesterday"],
  );
});

test("receipt times use the Indian calendar day and ignore invalid or edited dates", () => {
  const midnight = alert("midnight", "2026-12-07T19:00:00Z");
  assert.ok(transactionReceiptTimestamp(midnight));
  for (const item of [
    alert("invalid", "not a timestamp"),
    { ...midnight, date: "2026-12-07" },
    { ...midnight, source: "Manual" as const },
    base,
  ])
    assert.equal(transactionReceiptTimestamp(item), undefined);
  assert.deepEqual(
    filterTransactions([base, { ...base, id: "another-legacy" }], filters).map(
      (item) => item.id,
    ),
    ["legacy", "another-legacy"],
  );
});
