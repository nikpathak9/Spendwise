import { test } from "node:test";
import assert from "node:assert/strict";
import { monthlySpending, spendingCurrencies } from "../lib/expenses/spending";
import { filterTransactions } from "../lib/expenses/selectors";
import type { Transaction } from "../lib/domain";

const base: Transaction = {
  id: "one",
  amount: 10000,
  merchant: "Zepto",
  date: "2026-12-09",
  category: "Groceries",
  method: "UPI",
  account: "HDFC 3841",
  source: "Gmail",
  kind: "expense",
  review: false,
};
test("actual monthly category totals include custom and uncategorized spending without budgets", () => {
  const items = [
    base,
    {
      ...base,
      id: "two",
      amount: 20000,
      merchant: "Custom merchant",
      category: "My custom category",
    },
    {
      ...base,
      id: "three",
      amount: 5000,
      category: "Uncategorized",
      review: true,
    },
  ];
  const summary = monthlySpending(items, "2026-12", "INR");
  assert.equal(summary.spending, 35000);
  assert.equal(summary.count, 3);
  assert.equal(summary.reviewCount, 1);
  assert.deepEqual(
    summary.categories.map((c) => c.name),
    ["My custom category", "Groceries", "Uncategorized"],
  );
  assert.ok(
    Math.abs(summary.categories.reduce((sum, c) => sum + c.share, 0) - 1) <
      1e-12,
  );
});
test("income, card repayments, excluded records and merged duplicates do not inflate spending", () => {
  const items: Transaction[] = [
    base,
    { ...base, id: "income", kind: "income" },
    { ...base, id: "repayment", kind: "transfer" },
    {
      ...base,
      id: "excluded",
      importReview: { status: "excluded", checkedAt: "2026-12-09" },
    },
    {
      ...base,
      id: "merged",
      duplicateMerge: {
        keptId: base.id,
        mergedAt: "2026-12-09",
        keptBefore: base,
        keptAfter: base,
      },
    },
    { ...base, id: "refund", kind: "refund", amount: 4000 },
  ];
  const summary = monthlySpending(items, "2026-12", "INR");
  assert.equal(summary.spending, 10000);
  assert.equal(summary.refunds, 4000);
  assert.equal(summary.count, 1);
});
test("original currency amounts stay separate, including legacy INR and zero/three decimal currencies", () => {
  const items: Transaction[] = [
    base,
    { ...base, id: "usd", currency: "USD", amount: 5025 },
    { ...base, id: "jpy", currency: "JPY", amount: 500 },
    { ...base, id: "kwd", currency: "KWD", amount: 1234 },
  ];
  for (const [currency, expected] of [
    ["INR", 10000],
    ["USD", 5025],
    ["JPY", 500],
    ["KWD", 1234],
  ] as const)
    assert.equal(
      monthlySpending(items, "2026-12", currency).spending,
      expected,
    );
  assert.deepEqual(spendingCurrencies(items, "2026-12"), [
    "INR",
    "JPY",
    "KWD",
    "USD",
  ]);
});
test("category drill-downs reconcile exactly with displayed spending and payment counts", () => {
  const items = [
    base,
    { ...base, id: "two", amount: 37800 },
    { ...base, id: "other", category: "Shopping" },
  ];
  const summary = monthlySpending(items, "2026-12", "INR");
  for (const category of summary.categories) {
    const rows = filterTransactions(items, {
      month: "2026-12",
      query: "",
      category: category.name,
      method: "All methods",
      reviewOnly: false,
      currency: "INR",
      expenseOnly: true,
    });
    assert.equal(rows.length, category.count);
    assert.equal(
      rows.reduce((sum, row) => sum + row.amount, 0),
      category.value,
    );
  }
});
test("merchant groups reuse aliases and separate unidentified recipients", () => {
  const summary = monthlySpending(
    [
      base,
      { ...base, id: "alias", merchant: "ZEPTO MARKETPLACE PRIVATE LIMITED" },
      { ...base, id: "u1", merchant: "Unknown recipient" },
      { ...base, id: "u2", merchant: "Unknown recipient" },
    ],
    "2026-12",
    "INR",
  );
  assert.equal(summary.merchants.length, 3);
  assert.equal(summary.merchants[0].name, "Zepto");
  assert.equal(summary.merchants[0].count, 2);
});
test("month boundaries and empty months never fall back to demo totals", () => {
  assert.equal(
    monthlySpending([{ ...base, date: "2026-11-30" }], "2026-12", "INR")
      .spending,
    0,
  );
  assert.equal(monthlySpending([base], "2027-01", "INR").categories.length, 0);
  assert.deepEqual(spendingCurrencies([base], "2027-01"), ["INR"]);
});
