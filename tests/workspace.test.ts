import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filterTransactions,
  monthlySummary,
  availableCategories,
} from "../lib/expenses/selectors";
import {
  readDemoSnapshot,
  writeDemoSnapshot,
} from "../lib/expenses/demo-storage";
import { transactionFromForm } from "../lib/expenses/transaction-form";
import type { Transaction } from "../lib/domain";
const transaction: Transaction = {
  id: "test-id",
  amount: 12550,
  merchant: "Cafe",
  date: "2026-01-02",
  category: "Food & dining",
  method: "UPI",
  kind: "expense",
  account: "Bank •• 1234",
  source: "Gmail",
  review: true,
  messageId: "gmail-message",
  connectionId: "gmail-account",
  reference: "123456789012",
};
test("monthly summary excludes other months and transfers, and stops at today's date", () => {
  const items = [
    transaction,
    {
      ...transaction,
      id: "transfer",
      kind: "transfer" as const,
      amount: 50000,
    },
    { ...transaction, id: "refund", kind: "refund" as const, amount: 550 },
    { ...transaction, id: "last-month", date: "2025-12-31" },
  ];
  const summary = monthlySummary(
    items,
    [{ category: "Food & dining", limit: 50000 }],
    "2026-01",
    "2026-01-08",
  );
  assert.deepEqual(summary.figures, {
    spending: 12550,
    refunds: 550,
    income: 0,
  });
  assert.equal(summary.chart.length, 8);
  assert.equal(summary.chart[0].spent, 0);
  assert.equal(summary.chart[7].spent, 125.5);
  assert.equal(summary.budgetTotal, 50000);
  assert.deepEqual(summary.grouped, [
    { name: "Food & dining", value: 12550, count: 1 },
  ]);
});
test("filters combine month, review, method, category, and case-insensitive account search", () => {
  const filters = {
    month: "2026-01",
    query: "BANK",
    category: "Food & dining",
    method: "UPI",
    reviewOnly: true,
  };
  assert.deepEqual(
    filterTransactions(
      [
        transaction,
        { ...transaction, id: "confirmed", review: false },
        { ...transaction, id: "card", method: "Card" },
        { ...transaction, id: "previous", date: "2025-12-31" },
      ],
      filters,
    ).map((item) => item.id),
    ["test-id"],
  );
  assert.equal(
    filterTransactions([transaction], { ...filters, query: "not found" })
      .length,
    0,
  );
});
test("custom categories from both transactions and budgets remain available", () => {
  const categories = availableCategories(
    [{ ...transaction, category: "Pets" }],
    [{ category: "House repairs", limit: 1000 }],
  );
  assert.ok(categories.includes("Pets"));
  assert.ok(categories.includes("House repairs"));
  assert.equal(
    categories.filter((category) => category === "Groceries").length,
    1,
  );
});
test("demo persistence preserves the existing storage key and data", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) || null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
  const snapshot = {
    items: [transaction],
    budgets: [{ category: "Food & dining", limit: 50000 }],
    rules: [{ merchant: "Cafe", category: "Food & dining" }],
  };
  writeDemoSnapshot(storage, snapshot);
  assert.ok(values.has("spendwise-demo-v1"));
  assert.deepEqual(readDemoSnapshot(storage), snapshot);
});
test("corrupt demo storage safely falls back to usable sample records", () => {
  for (const value of [
    "invalid JSON",
    JSON.stringify({ items: [{ amount: "wrong" }], budgets: [], rules: [] }),
  ]) {
    const result = readDemoSnapshot({ getItem: () => value });
    assert.ok(result.items.length > 0);
    assert.ok(result.items.every((item) => Number.isSafeInteger(item.amount)));
  }
});
test("editing an imported transaction preserves its source and marks it reviewed", () => {
  const form = new FormData();
  for (const [name, value] of Object.entries({
    amount: "125.50",
    merchant: "Cafe updated",
    date: "2026-01-02",
    method: "UPI",
    kind: "expense",
    account: "Bank •• 1234",
    reference: "123456789012",
  }))
    form.set(name, value);
  const result = transactionFromForm(form, transaction, "Food & dining");
  assert.equal(result.id, transaction.id);
  assert.equal(result.messageId, "gmail-message");
  assert.equal(result.connectionId, "gmail-account");
  assert.equal(result.source, "Gmail");
  assert.equal(result.amount, 12550);
  assert.equal(result.review, false);
  form.set("date", "2026-02-31");
  assert.throws(() => transactionFromForm(form, transaction, "Food & dining"));
});
