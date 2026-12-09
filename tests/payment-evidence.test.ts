import { test } from "node:test";
import assert from "node:assert/strict";
import { assessPaymentEmail } from "../lib/email/payment-evidence";
import { parsePaymentEmail } from "../lib/parser";
import {
  canAuditImport,
  excludeImport,
  restoreImport,
  manuallyExcludeImport,
} from "../lib/expenses/import-review";
import { totals, type Transaction } from "../lib/domain";
import { filterTransactions, monthlySummary } from "../lib/expenses/selectors";

const rejected = [
  [
    "Exclusive offer: INR 5,000 cashback\nApply now. Cashback will be credited after your first purchase.",
    "promotion",
  ],
  [
    "Get insurance cover of Rs.50,00,000\nYour premium is paid monthly. Benefits are credited when eligible.",
    "promotion",
  ],
  [
    "Pre-approved credit card with INR 5,00,000 limit\nExample: INR 1,000 debited from your account. Apply now!",
    "promotion",
  ],
  [
    "Cashback offer for you\nYou paid INR 1,000 last month. Earn more cashback today.",
    "promotion",
  ],
  [
    "Payment reminder\nYour bill is INR 2,000. You paid INR 500 last month. Pay now.",
    "reminder",
  ],
  [
    "Your account update\nTotal amount due: INR 2,000.\nLast payment:\nINR 500 paid on 1 Nov.",
    "reminder",
  ],
  [
    "Upcoming debit\nYour account will be debited with INR 999 tomorrow.",
    "reminder",
  ],
  ["EMI due on 10 Dec\nINR 5,000 will be debited on the due date.", "reminder"],
  [
    "Your monthly statement\nINR 500 paid to Swiggy on 1 Nov. Total outstanding INR 2,000.",
    "statement",
  ],
  [
    "Payment failed\nINR 200 was not debited from your account.",
    "unsuccessful",
  ],
  [
    "Refund update\nA reversal of Rs. 441 has been initiated. Please allow 48 hours.",
    "unsuccessful",
  ],
  [
    "Your OTP is 123456\nUse this to approve payment of INR 500.",
    "authentication",
  ],
];
for (const [text, reason] of rejected)
  test(`rejects ${reason}: ${text.split("\n")[0]}`, () => {
    assert.deepEqual(assessPaymentEmail(text), { status: "excluded", reason });
    assert.equal(
      parsePaymentEmail(text, "2026-12-08", "test").transaction,
      null,
    );
  });

test("future, conditional, referral and example payments are not receipts", () => {
  for (const text of [
    "Get paid INR 500 for each referral.",
    "When INR 500 is paid, you will receive a voucher.",
    "Your account will be credited with INR 500 cashback.",
    "For example INR 100 is debited from an account.",
    "If you paid INR 100 you could earn a reward.",
    "INR 100 has not been credited.",
  ])
    assert.equal(
      parsePaymentEmail(text, "2026-12-08", "test").transaction,
      null,
      text,
    );
});

test("amount comes from the actual payment, not an earlier offer or account balance", () => {
  const transaction = parsePaymentEmail(
    "Payment successful\nAvailable balance INR 50,000. You have paid INR 250.50 to BigBasket on 8 Dec.",
    "2026-12-08",
    "test",
  ).transaction;
  assert.equal(transaction?.amount, 25050);
});

test("security and marketing footers do not suppress a real payment", () => {
  for (const text of [
    "UPI transaction alert\nRs.202.00 is debited from your account ending 1234 towards VPA shop@ybl (Swiggy Ltd) on 8 Dec.\nNever share your OTP.\nIf you did not authorize this transaction, call support.",
    "Payment successful\nINR 100 paid to Blinkit on 8 Dec.\nGet exclusive offers. Last payment amount INR 200.\nDo not share any verification code.",
    "Transaction alert\nINR 100 credited to account XX1234 from Amit on 8 Dec.\nIf a payment failed, contact support.",
  ])
    assert.ok(parsePaymentEmail(text, "2026-12-08", "test").transaction, text);
});

test("structured successful receipts are supported while unpaid invoices are skipped", () => {
  assert.equal(
    parsePaymentEmail(
      "Payment receipt\nPayment status: Success\nAmount: INR 250\nPayee: Blinkit",
      "2026-12-08",
      "test",
    ).transaction?.amount,
    25000,
  );
  assert.equal(
    parsePaymentEmail(
      "Invoice generated\nAmount: INR 250\nPayment status: Unpaid\nPay now",
      "2026-12-08",
      "test",
    ).transaction,
    null,
  );
});

test("a completed refund and credited cashback remain real incoming payments", () => {
  assert.equal(
    parsePaymentEmail(
      "Refund received\nRefund of INR 100 credited to account XX1234.",
      "2026-12-08",
      "test",
    ).transaction?.kind,
    "refund",
  );
  assert.equal(
    parsePaymentEmail(
      "Cashback credited\nINR 100 has been credited to your account XX1234.",
      "2026-12-08",
      "test",
    ).transaction?.kind,
    "income",
  );
});

test("HDFC credit-card purchase receipts are supported without the word debited", () => {
  for (const text of [
    "A payment was made using your Credit Card\nDear Customer,\nThank you for using your HDFC Bank Credit Card ending 4328 for INR 1,422.00 at MYNTRA DESIGNS on 8 Dec.\nAvailable limit INR 50,000.",
    "Card transaction alert\nYour Credit Card ending 4328 has been used for INR 1,422.00 at Myntra on 8 Dec.",
    "Transaction alert\nA payment of INR 1,422.00 was made using your Credit Card at Myntra.",
    "Payment receipt\nYou have made a payment of INR 1,422.00 to Myntra.",
    "A payment was made using your Credit Card\nDear Customer,\nTransaction amount\nINR 1,422.00\nMerchant\nMYNTRA\nAvailable credit limit INR 50,000.",
    "A payment was made using your Credit Card\nAvailable credit limit INR 50,000\nTransaction amount INR 1,422.00\nFor mobile view: transaction amount INR 1422.00\nMerchant MYNTRA",
  ])
    assert.equal(
      parsePaymentEmail(text, "2026-12-08", "test").transaction?.amount,
      142200,
      text,
    );
});

test("a card receipt title cannot turn a balance or credit limit into a transaction", () => {
  assert.equal(
    parsePaymentEmail(
      "A payment was made using your Credit Card\nAvailable credit limit INR 50,000.",
      "2026-12-08",
      "test",
    ).transaction,
    null,
  );
});

const original: Transaction = {
  id: "import",
  merchant: "Unknown recipient",
  amount: 500000,
  date: "2026-12-08",
  category: "Uncategorized",
  account: "Account •• 1234",
  method: "Card",
  kind: "expense",
  source: "Gmail",
  review: true,
  messageId: "message",
  connectionId: "connection",
};

test("cleanup is reversible and cannot change confirmed or manually restored payments", () => {
  const excluded = excludeImport(
    original,
    "promotion",
    "2026-12-08T00:00:00.000Z",
  )!;
  assert.deepEqual(
    { ...excluded, importReview: undefined },
    { ...original, importReview: undefined },
  );
  assert.equal(excluded.importReview?.status, "excluded");
  assert.equal(
    excludeImport({ ...original, review: false }, "promotion", "now"),
    null,
  );
  assert.equal(
    excludeImport({ ...original, source: "Manual" }, "promotion", "now"),
    null,
  );
  const restored = restoreImport(excluded);
  assert.equal(restored.importReview?.status, "kept");
  assert.equal(restored.review, true);
  assert.equal(canAuditImport(restored), false);
  assert.equal(canAuditImport(excluded), false);
});

test("excluded imports do not count in spending, charts, filters or exports", () => {
  const excluded = excludeImport(original, "reminder", "now")!;
  assert.equal(totals([excluded]).spending, 0);
  assert.equal(
    monthlySummary([excluded], [], "2026-12", "2026-12-08").monthly.length,
    0,
  );
  assert.equal(
    filterTransactions([excluded], {
      month: "2026-12",
      query: "",
      category: "All categories",
      method: "All methods",
      reviewOnly: true,
    }).length,
    0,
  );
  assert.equal(totals([restoreImport(excluded)]).spending, original.amount);
});

test("an explicit user action can reversibly exclude an already-confirmed Gmail import", () => {
  const confirmed = { ...original, review: false, category: "Shopping" };
  const excluded = manuallyExcludeImport(confirmed, "now");
  assert.equal(excluded.importReview?.reason, "user-excluded");
  assert.equal(totals([excluded]).spending, 0);
  assert.equal(restoreImport(excluded).review, true);
  assert.equal(restoreImport(excluded).amount, confirmed.amount);
  assert.throws(() =>
    manuallyExcludeImport({ ...confirmed, source: "Manual" }, "now"),
  );
});
