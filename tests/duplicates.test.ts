import { test } from "node:test";
import assert from "node:assert/strict";
import { totals, duplicateOf, type Transaction } from "../lib/domain";
import {
  duplicateCandidate,
  findDuplicateCandidates,
  keepDuplicatePair,
  keptSeparate,
  mergeDuplicatePair,
  undoDuplicateMerge,
  reopenDuplicatePair,
} from "../lib/expenses/duplicates";
import { filterTransactions, monthlySummary } from "../lib/expenses/selectors";
import { paymentSourceBreakdown } from "../lib/expenses/payment-sources";
import { merchantBreakdown } from "../lib/expenses/merchant-summary";
import { canAuditImport } from "../lib/expenses/import-review";
import { needsGmailRepair } from "../lib/expenses/gmail-repair";
import { exportCsv, readCsv } from "../lib/csv";
import {
  readDemoSnapshot,
  writeDemoSnapshot,
} from "../lib/expenses/demo-storage";

const manual: Transaction = {
  id: "manual",
  amount: 37800,
  merchant: "Zepto",
  date: "2026-12-08",
  method: "UPI",
  account: "Account •• 3841",
  source: "Manual",
  kind: "expense",
  category: "Household",
  review: false,
  reviewDecision: "user",
};
const gmail: Transaction = {
  ...manual,
  id: "gmail",
  merchant: "ZEPTO MARKETPLACE PRIVATE LIMITED",
  source: "Gmail",
  category: "Groceries",
  reviewDecision: "automatic",
  reference: "211830006166",
  messageId: "message",
  connectionId: "inbox",
  receipt: {
    contact: { direction: "to", upiId: "shop@ybl" },
    receivedAt: "2026-12-08T15:48:00Z",
  },
};
const time = "2026-12-08T16:00:00Z";

test("manual/imported aliases become suggestions without changing totals", () => {
  assert.equal(duplicateCandidate(manual, gmail)?.strength, "possible");
  assert.equal(findDuplicateCandidates([manual, gmail]).length, 1);
  assert.equal(totals([manual, gmail]).spending, 75600);
});
test("different references always preserve repeated same-amount purchases", () => {
  assert.equal(
    duplicateCandidate({ ...manual, reference: "111111111111" }, gmail),
    null,
  );
  assert.equal(
    duplicateCandidate(
      {
        ...manual,
        reference: "111111111111",
        messageId: gmail.messageId,
        connectionId: gmail.connectionId,
      },
      gmail,
    ),
    null,
  );
});
test("normalized matching references and Gmail identities are strong evidence", () => {
  assert.equal(
    duplicateCandidate(
      {
        ...manual,
        reference: "abc12345",
        merchant: "Different label",
        date: "2026-12-07",
      },
      { ...gmail, reference: " ABC12345 " },
    )?.strength,
    "reference",
  );
  assert.equal(
    duplicateCandidate(
      { ...manual, messageId: "message", connectionId: "inbox" },
      gmail,
    )?.strength,
    "reference",
  );
});
test("different amounts, dates, accounts, banks, methods, card types and kinds are not fuzzy duplicates", () => {
  for (const changed of [
    { ...manual, amount: 37900 },
    { ...manual, date: "2026-12-07" },
    { ...manual, account: "Account •• 9999" },
    { ...manual, method: "Card" as const },
    { ...manual, kind: "refund" as const },
    { ...manual, payerUpiId: "first@ybl" },
    { ...manual, merchant: "Swiggy" },
  ])
    assert.equal(
      duplicateCandidate(changed, { ...gmail, payerUpiId: "second@ybl" }),
      null,
    );
  assert.equal(
    duplicateCandidate(
      { ...manual, account: "HDFC •• 3841" },
      { ...gmail, account: "ICICI •• 3841" },
    ),
    null,
  );
  assert.equal(
    duplicateCandidate(
      { ...manual, method: "Card", cardType: "credit" },
      { ...gmail, method: "Card", cardType: "debit" },
    ),
    null,
  );
});
test("unknown merchants and excluded records do not produce fuzzy duplicate suggestions", () => {
  assert.equal(
    duplicateCandidate(
      { ...manual, merchant: "Unknown recipient" },
      { ...gmail, merchant: "Unknown recipient" },
    ),
    null,
  );
  assert.equal(
    duplicateCandidate(
      {
        ...manual,
        importReview: {
          status: "excluded",
          reason: "user-excluded",
          checkedAt: time,
        },
      },
      gmail,
    ),
    null,
  );
});
test("Keep both survives category edits, while changed identifying details or Reopen invalidate the decision", () => {
  const plan = keepDuplicatePair(manual, gmail, time);
  assert.equal(keptSeparate(...plan.after), true);
  assert.equal(findDuplicateCandidates(plan.after).length, 0);
  assert.equal(
    findDuplicateCandidates([
      { ...plan.after[0], category: "Office" },
      plan.after[1],
    ]).length,
    0,
  );
  assert.equal(
    keptSeparate(
      { ...plan.after[0], reference: "new-reference" },
      plan.after[1],
    ),
    false,
  );
  assert.equal(
    findDuplicateCandidates(reopenDuplicatePair(...plan.after).after).length,
    1,
  );
  assert.equal(totals(plan.after).spending, 75600);
});
test("merge retains the Gmail receipt and chosen category, preserving originals", () => {
  const before = JSON.stringify([manual, gmail]);
  const [kept, removed] = mergeDuplicatePair(
    manual,
    gmail,
    "Household",
    time,
  ).after;
  assert.equal(kept.id, gmail.id);
  assert.equal(kept.category, "Household");
  assert.deepEqual(kept.receipt, gmail.receipt);
  assert.equal(removed.duplicateMerge?.keptId, gmail.id);
  assert.equal(removed.amount, manual.amount);
  assert.equal(kept.reference, gmail.reference);
  assert.equal(JSON.stringify([manual, gmail]), before);
  assert.equal(totals([kept, removed]).spending, 37800);
  assert.equal(findDuplicateCandidates([kept, removed]).length, 0);
});
test("merged copies stay out of spending views, counts, budget data and exports", () => {
  const plan = mergeDuplicatePair(manual, gmail, "Household", time);
  const summary = monthlySummary(
    plan.after,
    [{ category: "Household", limit: 100000 }],
    "2026-12",
    "2026-12-08",
  );
  assert.equal(summary.monthly.length, 1);
  assert.equal(summary.figures.spending, 37800);
  assert.equal(summary.grouped[0].count, 1);
  assert.equal(summary.chart.at(-1)?.spent, 378);
  assert.equal(paymentSourceBreakdown(plan.after).sources[0].count, 1);
  assert.equal(merchantBreakdown(plan.after)[0].count, 1);
  assert.equal(
    filterTransactions(plan.after, {
      month: "2026-12",
      query: "",
      category: "All categories",
      method: "All methods",
      reviewOnly: false,
    }).length,
    1,
  );
  assert.equal(readCsv(exportCsv(plan.after)).length, 2);
});
test("undo restores original records and totals exactly", () => {
  const undone = undoDuplicateMerge(
    ...mergeDuplicatePair(manual, gmail, "Household", time).after,
  );
  assert.deepEqual(undone.after, [gmail, manual]);
  assert.equal(totals(undone.after).spending, 75600);
  assert.equal(findDuplicateCandidates(undone.after).length, 1);
});
test("undo preserves later edits and requires newer chained merges to be undone first", () => {
  const [kept, removed] = mergeDuplicatePair(
    manual,
    gmail,
    "Household",
    time,
  ).after;
  const edited = { ...kept, category: "Later correction", amount: 40000 };
  assert.deepEqual(undoDuplicateMerge(edited, removed).after[0], edited);
  assert.throws(
    () =>
      undoDuplicateMerge(
        {
          ...kept,
          duplicateMerge: {
            keptId: "newer",
            mergedAt: time,
            keptBefore: gmail,
            keptAfter: gmail,
          },
        },
        removed,
      ),
    /newer merge/,
  );
});
test("merge validation rejects unrelated records and invented categories", () => {
  assert.throws(() =>
    mergeDuplicatePair(manual, { ...gmail, amount: 90000 }, "Household", time),
  );
  assert.throws(() =>
    mergeDuplicatePair(manual, gmail, "Invented category", time),
  );
});
test("hidden Gmail copies retain deduplication identity and are protected from import audits", () => {
  const another = {
    ...manual,
    source: "Gmail" as const,
    messageId: "other-message",
    connectionId: "inbox",
    review: true,
  };
  const plan = mergeDuplicatePair(gmail, another, "Household", time);
  assert.equal(duplicateOf(plan.after[1], plan.after)?.id, plan.after[1].id);
  assert.equal(canAuditImport(plan.after[1]), false);
  assert.equal(needsGmailRepair(plan.after[1]), false);
});
test("demo persistence retains reversible history and Keep both with the existing key", () => {
  const snapshot = {
    items: mergeDuplicatePair(manual, gmail, "Household", time).after,
    budgets: [],
    rules: [],
  };
  let saved = "",
    key = "";
  writeDemoSnapshot(
    {
      setItem: (name, value) => {
        key = name;
        saved = value;
      },
    },
    snapshot,
  );
  assert.equal(key, "spendwise-demo-v1");
  const loaded = readDemoSnapshot({ getItem: () => saved });
  assert.deepEqual(loaded, snapshot);
  assert.equal(
    totals(undoDuplicateMerge(loaded.items[0], loaded.items[1]).after).spending,
    75600,
  );
  writeDemoSnapshot(
    {
      setItem: (_name, value) => {
        saved = value;
      },
    },
    { ...snapshot, items: keepDuplicatePair(manual, gmail, time).after },
  );
  assert.equal(
    findDuplicateCandidates(readDemoSnapshot({ getItem: () => saved }).items)
      .length,
    0,
  );
});
