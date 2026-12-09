import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyBulkReviewPlan,
  bulkConfirmationIssue,
  createBulkReviewPlan,
  groupReviewItems,
} from "../lib/expenses/bulk-review";
import type { Transaction } from "../lib/domain";

const base: Transaction = {
  id: "one",
  amount: 37800,
  merchant: "Zepto",
  date: "2026-12-09",
  category: "Uncategorized",
  method: "UPI",
  account: "HDFC ending 3841",
  source: "Gmail",
  kind: "expense",
  review: true,
  reviewReasons: ["uncategorized"],
  reference: "123456789012",
  receipt: {
    contact: { direction: "to", upiId: "shop@ybl" },
    assessment: { status: "payment", amount: "378.00", kind: "expense" },
    cardIdentity: { version: 1, status: "not-card", method: "UPI" },
  },
};
test("category-only bulk updates retain review and all financial/source fields", () => {
  const plan = createBulkReviewPlan(
    [base],
    { action: "category", category: "Groceries", confirm: false },
    [],
  );
  const after = plan.changes[0].after;
  assert.equal(after.review, true);
  assert.deepEqual(after.reviewReasons, ["awaiting-confirmation"]);
  const { category: _category, reviewReasons: _reasons, ...rest } = after;
  const {
    category: _beforeCategory,
    reviewReasons: _beforeReasons,
    ...original
  } = base;
  assert.deepEqual(rest, original);
  assert.equal(base.category, "Uncategorized");
});
test("category changes and explicit confirmation can be previewed together", () => {
  const plan = createBulkReviewPlan(
    [base],
    { action: "category", category: "Groceries", confirm: true },
    [],
  );
  assert.equal(plan.entries.length, 1);
  assert.equal(plan.changes[0].after.review, false);
  assert.equal(plan.changes[0].after.reviewDecision, "user");
});
test("confirming uncategorized payments is a visible no-op", () => {
  const plan = createBulkReviewPlan(
    [base],
    { action: "confirm", confirm: true },
    [],
  );
  assert.equal(plan.changes.length, 0);
  assert.match(plan.entries[0].note, /Choose a category/);
});
test("saved-rule bulk actions use exact saved rules and do not substitute keyword guesses", () => {
  const other = { ...base, id: "other", merchant: "Swiggy" };
  const plan = createBulkReviewPlan(
    [base, other],
    { action: "rules", confirm: true },
    [{ merchant: " ZEPTO ", category: "Groceries" }],
  );
  assert.equal(plan.changes.length, 1);
  assert.equal(plan.changes[0].before.id, "one");
  assert.equal(plan.entries[1].changed, false);
  assert.match(plan.entries[1].note, /No saved merchant rule/);
});
test("ambiguous, mismatched and restored payments can be categorized but never bulk confirmed", () => {
  const cases: Transaction[] = [
    { ...base, reviewReasons: ["multiple-payments"] },
    { ...base, reviewReasons: ["details-mismatch"] },
    { ...base, importReview: { status: "kept", checkedAt: "2026-12-09" } },
    { ...base, merchant: "Unknown recipient" },
    { ...base, amount: 50000 },
    { ...base, currency: "USD" },
    { ...base, kind: "income" },
    { ...base, receipt: undefined },
    {
      ...base,
      receipt: {
        ...base.receipt!,
        assessment: {
          status: "payment",
          kind: "expense",
          amount: "378",
          multiplePayments: true,
        },
      },
    },
    {
      ...base,
      method: "Card",
      receipt: {
        ...base.receipt!,
        cardIdentity: { version: 1, status: "ambiguous" },
      },
    },
    {
      ...base,
      method: "Card",
      receipt: {
        ...base.receipt!,
        cardIdentity: {
          version: 1,
          status: "partial",
          type: "credit",
          last4: "4328",
        },
      },
    },
  ];
  for (const item of cases) {
    assert.ok(bulkConfirmationIssue(item));
    const plan = createBulkReviewPlan(
      [item],
      { action: "category", category: "Groceries", confirm: true },
      [],
    );
    assert.equal(plan.changes[0].after.review, true);
    assert.match(plan.entries[0].note, /Stays in Review/);
    assert.equal(plan.changes[0].after.amount, item.amount);
  }
});
test("identified cards with matching receipts can be confirmed without changing card details", () => {
  const card: Transaction = {
    ...base,
    method: "Card",
    category: "Shopping",
    reviewReasons: ["category-suggestion"],
    receipt: {
      ...base.receipt!,
      cardIdentity: {
        version: 1,
        status: "identified",
        issuer: "HDFC",
        type: "credit",
        last4: "4328",
        method: "Card",
      },
    },
  };
  const plan = createBulkReviewPlan(
    [card],
    { action: "confirm", confirm: true },
    [],
  );
  assert.equal(plan.changes[0].after.review, false);
  assert.deepEqual(plan.changes[0].after.receipt, card.receipt);
});
test("native currency amounts are matched with their own decimal precision", () => {
  for (const [currency, amount, literal] of [
    ["USD", 5025, "50.25"],
    ["JPY", 500, "500"],
    ["KWD", 1234, "1.234"],
  ] as const) {
    const item: Transaction = {
      ...base,
      currency,
      amount,
      category: "Shopping",
      receipt: {
        ...base.receipt!,
        assessment: {
          status: "payment",
          kind: "expense",
          currency,
          amount: literal,
        },
      },
    };
    assert.equal(bulkConfirmationIssue(item), null);
    assert.equal(
      createBulkReviewPlan([item], { action: "confirm", confirm: true }, [])
        .changes[0].after.amount,
      amount,
    );
  }
});
test("merchant groups normalize known aliases but do not combine unknown recipients", () => {
  const groups = groupReviewItems(
    [
      base,
      { ...base, id: "two", merchant: "ZEPTO MARKETPLACE PRIVATE LIMITED" },
      { ...base, id: "u1", merchant: "Unknown recipient" },
      { ...base, id: "u2", merchant: "Unknown recipient" },
    ],
    "merchant",
  );
  assert.equal(groups.length, 3);
  assert.equal(groups[0].name, "Zepto");
  assert.equal(groups[0].items.length, 2);
});
test("reason groups explain shared issues and omit excluded or merged payments", () => {
  const groups = groupReviewItems(
    [
      base,
      { ...base, id: "two", merchant: "Swiggy" },
      {
        ...base,
        id: "excluded",
        importReview: { status: "excluded", checkedAt: "2026-12-09" },
      },
      { ...base, id: "done", review: false },
    ],
    "reason",
  );
  assert.equal(groups.length, 1);
  assert.equal(groups[0].items.length, 2);
  assert.match(groups[0].name, /category/);
});
test("bulk previews reject empty, repeated or excessive selections and invalid categories", () => {
  const options = {
    action: "category" as const,
    category: "Groceries",
    confirm: false,
  };
  for (const items of [
    [],
    [base, base],
    Array.from({ length: 51 }, (_, i) => ({ ...base, id: String(i) })),
  ])
    assert.throws(
      () => createBulkReviewPlan(items, options, []),
      /Select between/,
    );
  assert.throws(
    () =>
      createBulkReviewPlan(
        [base],
        { ...options, category: "Uncategorized" },
        [],
      ),
    /Choose a category/,
  );
  assert.throws(
    () => createBulkReviewPlan([{ ...base, review: false }], options, []),
    /no longer/,
  );
});
test("stale previews are rejected before any local transaction changes", () => {
  const second = { ...base, id: "two" };
  const plan = createBulkReviewPlan(
    [base, second],
    { action: "category", category: "Groceries", confirm: true },
    [],
  );
  const current = [base, { ...second, amount: 99900 }];
  assert.throws(() => applyBulkReviewPlan(current, plan), /changed after/);
  assert.equal(current[0].review, true);
  const result = applyBulkReviewPlan([base, second], plan);
  assert.equal(result.filter((item) => !item.review).length, 2);
});
