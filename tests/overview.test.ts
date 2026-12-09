import { test } from "node:test";
import assert from "node:assert/strict";
import { overviewWeeks } from "../lib/expenses/overview";
import { monthlySpending } from "../lib/expenses/spending";
import type { Transaction } from "../lib/domain";

const payment: Transaction = {
  id: "payment",
  date: "2026-12-07",
  amount: 37800,
  merchant: "Zepto",
  category: "Groceries",
  method: "UPI",
  account: "Bank",
  source: "Gmail",
  kind: "expense",
  review: false,
};

test("weekly Overview chart reconciles to captured spending with the same visibility and currency rules", () => {
  const items: Transaction[] = [
    payment,
    { ...payment, id: "week-two", date: "2026-12-08", amount: 50000 },
    { ...payment, id: "last", date: "2026-12-31", amount: 10000, review: true },
    { ...payment, id: "refund", kind: "refund" },
    { ...payment, id: "income", kind: "income" },
    { ...payment, id: "repayment", kind: "transfer" },
    { ...payment, id: "foreign", currency: "USD" },
    { ...payment, id: "prior", date: "2026-11-30" },
    {
      ...payment,
      id: "excluded",
      importReview: { status: "excluded", checkedAt: "2026-12-09" },
    },
    {
      ...payment,
      id: "merged",
      duplicateMerge: {
        keptId: payment.id,
        mergedAt: "2026-12-09",
        keptBefore: payment,
        keptAfter: payment,
      },
    },
  ];
  const weeks = overviewWeeks(items, "2026-12");
  assert.deepEqual(
    weeks.map((week) => week.amount),
    [37800, 50000, 0, 0, 10000],
  );
  assert.equal(
    weeks.reduce((sum, week) => sum + week.amount, 0),
    monthlySpending(items, "2026-12", "INR").spending,
  );
});

test("weekly chart respects short and leap months and represents empty months without invented data", () => {
  assert.deepEqual(
    overviewWeeks([], "2026-02").map((week) => week.label),
    ["1–7", "8–14", "15–21", "22–28"],
  );
  const leap = overviewWeeks([{ ...payment, date: "2028-02-29" }], "2028-02");
  assert.equal(leap[4].start, "2028-02-29");
  assert.equal(leap[4].end, "2028-02-29");
  assert.equal(leap[4].amount, payment.amount);
  assert.ok(overviewWeeks([], "2027-01").every((week) => week.amount === 0));
  assert.deepEqual(overviewWeeks([payment], "2026-13"), []);
});
