import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePaymentEmail } from "../lib/parser";
import { totals } from "../lib/domain";
import { isCardRepayment } from "../lib/email/card-repayment";

test("explicit completed credit-card settlements are transfers, not another purchase or income", () => {
  for (const body of [
    "INR 5,000 debited from your HDFC Bank account ending 3841 towards your ICICI Bank credit card ending 8006.",
    "Rs. 5,000 debited from your HDFC Bank account ending 3841 towards your ICICI Bank credit card ending 8006.",
    "We have received your payment of INR 5,000 towards your HDFC Bank Credit Card ending 4328.",
  ]) {
    const transaction = parsePaymentEmail(
      `Payment successful\n${body}`,
      "2026-12-09",
      "repayment",
    ).transaction!;
    assert.equal(transaction.kind, "transfer");
    assert.equal(transaction.method, "Bank transfer");
    assert.equal(transaction.cardType, undefined);
    assert.equal(transaction.review, true);
    assert.equal(totals([transaction]).spending, 0);
    assert.equal(totals([transaction]).income, 0);
  }
  const debit = parsePaymentEmail(
    "Payment successful\nINR 5,000 debited from your HDFC Bank account ending 3841 towards your ICICI Bank credit card ending 8006.",
    "2026-12-09",
    "debit",
  ).transaction!;
  assert.equal(debit.account, "Account •• 3841");
});
test("purchases, refunds, future repayments and footer instructions are not relabelled as settled transfers", () => {
  assert.equal(
    parsePaymentEmail(
      "Credit card alert\nINR 1,000 spent using your HDFC Bank credit card ending 4328 at Myntra.",
      "2026-12-09",
      "purchase",
    ).transaction?.kind,
    "expense",
  );
  assert.equal(
    parsePaymentEmail(
      "Refund completed\nINR 1,000 refunded to your HDFC Bank credit card ending 4328.",
      "2026-12-09",
      "refund",
    ).transaction?.kind,
    "refund",
  );
  assert.equal(
    parsePaymentEmail(
      "Payment reminder\nINR 5,000 will be paid towards your HDFC Bank credit card ending 4328.",
      "2026-12-09",
      "future",
    ).transaction,
    null,
  );
  assert.equal(
    isCardRepayment(
      "INR 100 paid to Zepto.\nImportant note\nPay towards your HDFC Bank credit card ending 4328.",
    ),
    false,
  );
  assert.equal(
    isCardRepayment(
      "INR 100 paid to Zepto. You can make a payment towards your HDFC Bank credit card ending 4328.",
    ),
    false,
  );
});
