import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePaymentEmail } from "../lib/parser";
import { categorySuggestion } from "../lib/expenses/categorization";
import { repairGmailCategory } from "../lib/expenses/gmail-repair";
import { canAuditImport, restoreImport } from "../lib/expenses/import-review";
import { transactionFromForm } from "../lib/expenses/transaction-form";
import type { Transaction } from "../lib/domain";

const date = "2026-12-08";
const receipt =
  "Rs.202.00 is debited from your account ending 1234 towards VPA *****123@ybl (ZEPTO MARKETPLACE PRIVATE LIMITED) on 8 Dec. UPI Ref 123456789012";
const parsed = () => parsePaymentEmail(receipt, date, "payment").transaction!;
const queued = (): Transaction => ({
  ...parsed(),
  review: true,
  reviewDecision: undefined,
  reviewReasons: undefined,
  messageId: "message",
  connectionId: "connection",
});

test("clear payments from recognized merchants are categorized without entering Review", () => {
  const transaction = parsed();
  assert.equal(transaction.category, "Groceries");
  assert.equal(transaction.review, false);
  assert.equal(transaction.reviewDecision, "automatic");
  assert.deepEqual(transaction.reviewReasons, []);
  assert.equal(categorySuggestion("ZEPTONOW").confidence, "high");
});

test("a saved custom merchant rule skips Review for future matching payments", () => {
  const transaction = parsePaymentEmail(
    "INR 500 paid to Amit Kumar on 8 Dec via UPI.",
    date,
    "payment",
    [{ merchant: "amit kumar", category: "Family" }],
  ).transaction!;
  assert.equal(transaction.category, "Family");
  assert.equal(transaction.review, false);
  assert.equal(
    categorySuggestion("Amit Kumar", [
      { merchant: "amit kumar", category: "Family" },
    ]).source,
    "rule",
  );
});

test("a guessed category still needs review and explains why", () => {
  const transaction = parsePaymentEmail(
    "INR 500 paid to Corner Cafe on 8 Dec.",
    date,
    "payment",
  ).transaction!;
  assert.equal(transaction.category, "Food & dining");
  assert.equal(transaction.review, true);
  assert.ok(transaction.reviewReasons?.includes("category-suggestion"));
});

test("unknown recipients and unmatched categories stay in Review", () => {
  const unknown = parsePaymentEmail(
    "INR 500 debited from account XX1234.",
    date,
    "payment",
  ).transaction!;
  assert.equal(unknown.review, true);
  assert.ok(unknown.reviewReasons?.includes("unknown-merchant"));
  const person = parsePaymentEmail(
    "INR 500 paid to Amit Kumar on 8 Dec.",
    date,
    "payment",
  ).transaction!;
  assert.ok(person.reviewReasons?.includes("uncategorized"));
});

test("multiple amounts tied to separate payments require review even for known merchants", () => {
  const transaction = parsePaymentEmail(
    "Payment receipt\nINR 100 paid to Zepto on 8 Dec. INR 200 paid to Zepto on 8 Dec.",
    date,
    "payment",
  ).transaction!;
  assert.equal(transaction.category, "Groceries");
  assert.equal(transaction.review, true);
  assert.ok(transaction.reviewReasons?.includes("multiple-payments"));
});

test("saved category rules cannot auto-accept promotions or payment reminders", () => {
  const rules = [{ merchant: "Zepto", category: "Groceries" }];
  for (const text of [
    "Exclusive offer from Zepto\nGet paid INR 100 cashback.",
    "Payment reminder\nINR 100 will be debited for Zepto tomorrow.",
  ])
    assert.equal(
      parsePaymentEmail(text, date, "payment", rules).transaction,
      null,
    );
});

test("reassessment clears an already categorized queue entry without changing payment details", () => {
  const existing = queued();
  const updated = repairGmailCategory(existing, parsed(), [])!;
  assert.equal(updated.review, false);
  assert.equal(updated.reviewDecision, "automatic");
  for (const key of [
    "id",
    "amount",
    "date",
    "account",
    "kind",
    "reference",
    "category",
    "messageId",
    "connectionId",
  ] as const)
    assert.equal(updated[key], existing[key]);
});

test("reassessment does not auto-clear edited details, custom categories, restored imports, or ambiguous payments", () => {
  for (const existing of [
    { ...queued(), amount: 99900 },
    { ...queued(), kind: "transfer" as const },
    { ...queued(), category: "Office supplies" },
    restoreImport({
      ...queued(),
      importReview: {
        status: "excluded",
        reason: "promotion",
        checkedAt: "now",
      },
    }),
  ])
    assert.notEqual(repairGmailCategory(existing, parsed(), [])?.review, false);
  const ambiguous = {
    ...parsed(),
    review: true,
    reviewDecision: undefined,
    reviewReasons: ["multiple-payments" as const],
  };
  assert.equal(repairGmailCategory(queued(), ambiguous, [])?.review, true);
});

test("automatic category matches remain auditable while user confirmations are protected", () => {
  assert.equal(
    canAuditImport({
      ...parsed(),
      messageId: "message",
      connectionId: "connection",
    }),
    true,
  );
  const form = new FormData();
  for (const [name, value] of Object.entries({
    amount: "202",
    merchant: parsed().merchant,
    date,
    method: "UPI",
    kind: "expense",
    account: parsed().account,
    reference: "123456789012",
  }))
    form.set(name, value);
  const confirmed = transactionFromForm(
    form,
    { ...parsed(), messageId: "message", connectionId: "connection" },
    "Groceries",
  );
  assert.equal(confirmed.reviewDecision, "user");
  assert.equal(canAuditImport(confirmed), false);
});
