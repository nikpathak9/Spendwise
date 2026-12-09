import { test } from "node:test";
import assert from "node:assert/strict";
import { comparisonPeriods } from "../lib/expenses/spending-comparison";
import { comparisonCoverage } from "../lib/expenses/comparison-coverage";
import type {
  ImportCoverageSnapshot,
  InboxMonthCoverage,
} from "../types/import-coverage";
import type { Transaction } from "../lib/domain";

const periods = comparisonPeriods("2026-12", "2026-12-09");
if (periods.kind === "unavailable")
  throw new Error("Expected comparison periods");
function scan(
  email: string,
  month: string,
  before: string,
): InboxMonthCoverage {
  return {
    inbox_email: email,
    month,
    started_at: "2026-12-09T04:00:00Z",
    scan_before: before,
    status: "complete",
    checked_count: 0,
    completed_before: before,
    last_completed_at: "2026-12-09T04:01:00Z",
    completed_query_version: 1,
  };
}
const snapshot: ImportCoverageSnapshot = {
  inboxes: [{ id: "one", email: "one@example.test" }],
  months: [
    scan("one@example.test", "2026-12", periods.current.before),
    scan("one@example.test", "2026-11", periods.previous.before),
  ],
};
test("a fully traversed zero-result scan is valid coverage, not an assumed zero", () => {
  const result = comparisonCoverage(snapshot, periods, [], "INR");
  assert.equal(result.ready, true);
  assert.equal(result.checks.length, 2);
});
test("every connected inbox needs both periods, even before its first payment is imported", () => {
  const result = comparisonCoverage(
    {
      ...snapshot,
      inboxes: [...snapshot.inboxes, { id: "two", email: "two@example.test" }],
    },
    periods,
    [],
    "INR",
  );
  assert.equal(result.ready, false);
  assert.equal(
    result.checks.filter((item) => item.status === "not-scanned").length,
    2,
  );
});
test("partial pagination, old snapshots and outdated query versions cannot certify a comparison", () => {
  for (const first of [
    { ...snapshot.months[0], completed_before: null },
    { ...snapshot.months[0], completed_before: "2026-12-07T18:30:00Z" },
    { ...snapshot.months[0], completed_query_version: 0 },
  ])
    assert.equal(
      comparisonCoverage(
        { ...snapshot, months: [first, snapshot.months[1]] },
        periods,
        [],
        "INR",
      ).ready,
      false,
    );
});
test("an interrupted newer rescan does not erase prior adequate coverage", () => {
  assert.equal(
    comparisonCoverage(
      {
        ...snapshot,
        months: snapshot.months.map((item) => ({ ...item, status: "failed" })),
      },
      periods,
      [],
      "INR",
    ).ready,
    true,
  );
});
test("manual-only history and unidentifiable imported inboxes stay unverified", () => {
  assert.equal(
    comparisonCoverage({ inboxes: [], months: [] }, periods, [], "INR")
      .recordsOnly,
    true,
  );
  const payment: Transaction = {
    id: "payment",
    amount: 100,
    merchant: "Store",
    date: "2026-12-08",
    category: "Shopping",
    method: "Card",
    kind: "expense",
    account: "Unknown",
    source: "Gmail",
    review: false,
  };
  const result = comparisonCoverage(snapshot, periods, [payment], "INR");
  assert.equal(result.unknownInbox, true);
  assert.equal(result.ready, false);
  const disconnected = {
    ...payment,
    receipt: {
      contact: { direction: "to" as const },
      inboxEmail: "old@example.test",
    },
  };
  assert.equal(
    comparisonCoverage(snapshot, periods, [disconnected], "INR").checks.length,
    4,
  );
});
test("records outside selected windows and currencies do not invent unidentified inbox requirements", () => {
  const payment: Transaction = {
    id: "payment",
    amount: 100,
    merchant: "Store",
    date: "2026-12-09",
    category: "Shopping",
    method: "UPI",
    kind: "expense",
    account: "Unknown",
    source: "Gmail",
    review: false,
  };
  assert.equal(
    comparisonCoverage(
      snapshot,
      periods,
      [payment, { ...payment, date: "2026-12-08", currency: "USD" }],
      "INR",
    ).ready,
    true,
  );
});
