import { test } from "node:test";
import assert from "node:assert/strict";
import {
  toPaise,
  totals,
  duplicateOf,
  suggestCategory,
  type Transaction,
} from "../lib/domain";
import { parsePaymentEmail } from "../lib/parser";
import { parseCsv, exportCsv, readCsv } from "../lib/csv";
const base: Transaction = {
  id: "one",
  amount: 12345,
  merchant: "BigBasket",
  date: "2026-12-08",
  category: "Groceries",
  method: "UPI",
  kind: "expense",
  account: "Bank",
  source: "Manual",
  review: false,
  reference: "123456789012",
};
test("money is represented as exact integer paise", () => {
  assert.equal(toPaise("1,234.56"), 123456);
  assert.equal(toPaise("0.01"), 1);
  for (const invalid of ["0", "-12", "1.999", "1e3", "NaN"])
    assert.throws(() => toPaise(invalid));
});
test("transfers and card settlements do not inflate spending", () => {
  assert.deepEqual(
    totals([
      base,
      { ...base, id: "two", kind: "transfer" },
      { ...base, id: "three", kind: "refund", amount: 500 },
      { ...base, id: "four", kind: "income", amount: 2000 },
    ]),
    { spending: 12345, refunds: 500, income: 2000 },
  );
});
test("deduplicates cross-inbox references but not unrelated equal purchases", () => {
  assert.ok(duplicateOf({ ...base, id: "new", connectionId: "other" }, [base]));
  assert.equal(
    duplicateOf({ ...base, reference: undefined }, [base]),
    undefined,
  );
  assert.equal(duplicateOf({ ...base, kind: "refund" }, [base]), undefined);
});
test("custom merchant categories override suggestions", () => {
  assert.equal(
    suggestCategory("Amazon", [{ merchant: "amazon", category: "Education" }]),
    "Education",
  );
  assert.equal(suggestCategory("Unknown Person"), "Uncategorized");
});
test("parser imports a clear debit with a recognized merchant without requiring review", () => {
  const { transaction } = parsePaymentEmail(
    "INR 1,250.50 debited from A/c XX1234 to BigBasket on 08 Dec via UPI. UPI Ref 123456789012",
    "2026-12-08",
    "x",
  );
  assert.equal(transaction?.amount, 125050);
  assert.equal(transaction?.merchant, "BigBasket");
  assert.equal(transaction?.category, "Groceries");
  assert.equal(transaction?.reference, "123456789012");
  assert.equal(transaction?.review, false);
  assert.equal(transaction?.reviewDecision, "automatic");
});
test("parser skips OTP, failed payments, orders and bills due", () => {
  for (const text of [
    "OTP 123456 for payment of INR 120",
    "INR 100 payment failed",
    "Order confirmed. INR 900 due on delivery",
    "Your amount due is INR 500. Last month you spent INR 200.",
  ]) {
    assert.equal(parsePaymentEmail(text, "2026-12-08", "x").transaction, null);
  }
});
test("refunds are separate from expenses", () => {
  assert.equal(
    parsePaymentEmail(
      "Refund of INR 100 credited to account XX1234.",
      "2026-12-08",
      "x",
    ).transaction?.kind,
    "refund",
  );
});
test("CSV supports quotes, commas and newlines; rejects invalid dates", () => {
  const csv = exportCsv([{ ...base, merchant: 'Cafe, "Good"\nFood' }]);
  const parsed = parseCsv(csv);
  assert.equal(parsed[0].amount, base.amount);
  assert.equal(parsed[0].merchant, 'Cafe, "Good"\nFood');
  assert.throws(() => parseCsv("date,merchant,amount\n2026-02-31,Cafe,100"));
  assert.throws(() => readCsv('"unclosed'));
});
test("CSV export neutralizes spreadsheet formulas", () => {
  assert.match(
    exportCsv([{ ...base, merchant: "=HYPERLINK(1)" }]),
    /"'=HYPERLINK/,
  );
});
