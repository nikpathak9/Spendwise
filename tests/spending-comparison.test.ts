import { test } from "node:test";
import assert from "node:assert/strict";
import {
  comparisonPeriods,
  compareSpending,
} from "../lib/expenses/spending-comparison";
import type { Transaction } from "../lib/domain";

const base: Transaction = {
  id: "one",
  merchant: "Zepto",
  amount: 10000,
  date: "2026-12-08",
  category: "Groceries",
  kind: "expense",
  method: "UPI",
  account: "HDFC",
  source: "Manual",
  review: false,
};
const periods = comparisonPeriods("2026-12", "2026-12-09");
if (periods.kind === "unavailable")
  throw new Error("Expected comparison periods");
test("current-month comparisons use equal completed-day windows in India", () => {
  assert.equal(periods.current.end, "2026-12-08");
  assert.equal(periods.previous.end, "2026-11-08");
  assert.equal(periods.current.before, "2026-12-08T18:30:00.000Z");
  const result = compareSpending(
    [
      base,
      { ...base, id: "today", amount: 99000, date: "2026-12-09" },
      { ...base, id: "prior", amount: 5000, date: "2026-11-08" },
      { ...base, id: "later-prior", date: "2026-11-09" },
    ],
    periods,
    "INR",
  );
  assert.equal(result.current.spending, 10000);
  assert.equal(result.previous.spending, 5000);
  assert.equal(result.change, 5000);
  assert.equal(result.percent, 1);
});
test("completed months use full calendar months, including February and year boundaries", () => {
  const feb = comparisonPeriods("2024-02", "2026-12-09");
  assert.equal(feb.kind === "unavailable" ? "" : feb.current.end, "2024-02-29");
  assert.equal(
    feb.kind === "unavailable" ? "" : feb.previous.end,
    "2024-01-31",
  );
  const jan = comparisonPeriods("2026-01", "2026-01-09");
  assert.equal(
    jan.kind === "unavailable" ? "" : jan.previous.end,
    "2025-12-08",
  );
});
test("matched current-month days clamp both windows to a shorter previous month", () => {
  const march = comparisonPeriods("2026-03", "2026-03-31");
  assert.equal(
    march.kind === "unavailable" ? "" : march.current.end,
    "2026-03-28",
  );
  assert.equal(
    march.kind === "unavailable" ? "" : march.previous.end,
    "2026-02-28",
  );
});
test("the first day, future periods and invalid calendar dates have no misleading comparison", () => {
  assert.deepEqual(comparisonPeriods("2026-12", "2026-12-01"), {
    kind: "unavailable",
    reason: "first-day",
  });
  assert.deepEqual(comparisonPeriods("2027-01", "2026-12-09"), {
    kind: "unavailable",
    reason: "future",
  });
  assert.deepEqual(comparisonPeriods("2026-13", "2026-12-09"), {
    kind: "unavailable",
    reason: "invalid",
  });
  assert.deepEqual(comparisonPeriods("2026-02", "2026-02-31"), {
    kind: "unavailable",
    reason: "invalid",
  });
});
test("category changes include disappeared and new categories and reconcile to the total delta", () => {
  const result = compareSpending(
    [
      base,
      { ...base, id: "other", category: "Food", amount: 2000 },
      {
        ...base,
        id: "prior",
        date: "2026-11-01",
        category: "Travel",
        amount: 40000,
      },
    ],
    periods,
    "INR",
  );
  assert.deepEqual(
    result.categories.map((item) => [item.name, item.change]),
    [
      ["Travel", -40000],
      ["Groceries", 10000],
      ["Food", 2000],
    ],
  );
  assert.equal(
    result.categories.reduce((sum, item) => sum + item.change, 0),
    result.change,
  );
});
test("refunds, transfers, excluded records and merged duplicates never become spending deltas", () => {
  const result = compareSpending(
    [
      base,
      { ...base, id: "refund", kind: "refund" },
      { ...base, id: "transfer", kind: "transfer" },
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
    ],
    periods,
    "INR",
  );
  assert.equal(result.current.count, 1);
  assert.equal(result.change, 10000);
  assert.equal(result.current.refunds, 10000);
});
test("zero baselines never produce infinite percentages and native currency precision is retained", () => {
  assert.equal(compareSpending([base], periods, "INR").percent, null);
  for (const [currency, amount] of [
    ["JPY", 123],
    ["KWD", 1234],
    ["USD", 5025],
  ] as const) {
    const result = compareSpending(
      [{ ...base, currency, amount }],
      periods,
      currency,
    );
    assert.equal(result.current.spending, amount);
    assert.equal(result.percent, null);
  }
  assert.equal(
    compareSpending(
      [{ ...base, currency: "USD", amount: 5025 }],
      periods,
      "INR",
    ).change,
    0,
  );
});
