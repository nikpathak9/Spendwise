import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SpendingComparisonSummary from "../components/spending/spending-comparison-summary";
import CategoryChanges from "../components/spending/category-changes";
import {
  comparisonPeriods,
  compareSpending,
} from "../lib/expenses/spending-comparison";
import type { Transaction } from "../lib/domain";

const periods = comparisonPeriods("2026-12", "2026-12-09");
if (periods.kind === "unavailable") throw new Error("Expected periods");
const base: Transaction = {
  id: "one",
  amount: 15000,
  merchant: "Store",
  date: "2026-12-08",
  category: "Shopping",
  kind: "expense",
  method: "UPI",
  account: "HDFC",
  source: "Manual",
  review: false,
};
const comparison = compareSpending(
  [base, { ...base, id: "prior", date: "2026-11-08", amount: 10000 }],
  periods,
  "INR",
);
test("uncertain coverage never renders a decrease or percentage as an established change", () => {
  const markup = renderToStaticMarkup(
    createElement(SpendingComparisonSummary, {
      comparison,
      periods,
      currency: "INR",
      ready: false,
    }),
  );
  assert.match(markup, /withheld until import coverage is verified/);
  assert.doesNotMatch(markup, /increase|decrease|more recorded|less recorded/);
  assert.doesNotMatch(markup, /comparison-period-track/);
});
test("verified comparisons display signed direction, dates and finite percentages", () => {
  const markup = renderToStaticMarkup(
    createElement(SpendingComparisonSummary, {
      comparison,
      periods,
      currency: "INR",
      ready: true,
    }),
  );
  assert.match(markup, /₹50 more recorded spending/);
  assert.match(markup, /50% increase/);
  assert.match(markup, /1 Dec–8 Dec 2026/);
  assert.match(markup, /1 Nov–8 Nov 2026/);
  assert.match(markup, /comparison-period-track/);
});
test("native currency totals and zero baselines never render INR zero or Infinity", () => {
  const usd = compareSpending(
    [{ ...base, currency: "USD", amount: 5025 }],
    periods,
    "USD",
  );
  const markup = renderToStaticMarkup(
    createElement(SpendingComparisonSummary, {
      comparison: usd,
      periods,
      currency: "USD",
      ready: true,
    }),
  );
  assert.match(markup, /USD.*50\.25/);
  assert.match(markup, /No previous-period spending/);
  assert.doesNotMatch(markup, /₹|Infinity|NaN/);
});
test("category change labels retain previous/current amounts and the change direction", () => {
  const markup = renderToStaticMarkup(
    createElement(CategoryChanges, {
      changes: [
        { name: "Groceries", current: 15000, previous: 10000, change: 5000 },
        { name: "Travel", current: 0, previous: 20000, change: -20000 },
      ],
      currency: "INR",
    }),
  );
  assert.match(markup, /\+₹50/);
  assert.match(markup, /-₹200/);
  assert.match(markup, /Previous ₹100 → Current ₹150/);
});
