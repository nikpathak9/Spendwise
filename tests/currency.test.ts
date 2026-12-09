import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  currencyMoney,
  currencyOf,
  currencyTotals,
  decimalAmount,
  toMinorUnits,
  transactionMoney,
} from "../lib/currency";
import { duplicateOf, totals, type Transaction } from "../lib/domain";
import { monthlySummary, filterTransactions } from "../lib/expenses/selectors";
import { duplicateCandidate } from "../lib/expenses/duplicates";
import {
  previewAccounts,
  accountForTransaction,
  previewAccountSummary,
} from "../lib/expenses/account-preview";
import { enrichCardReceipt } from "../lib/expenses/card-enrichment";
import { receiptFromMessage } from "../lib/email/receipt";
import { parsePaymentEmail } from "../lib/parser";
import { transactionFromForm } from "../lib/expenses/transaction-form";
import { exportCsv, parseCsv } from "../lib/csv";
import {
  readDemoSnapshot,
  writeDemoSnapshot,
} from "../lib/expenses/demo-storage";
import { paymentIdentityLabel } from "../lib/expenses/payment-display";
import TransactionRow from "../components/transactions/transaction-row";
import CurrencySummary from "../components/transactions/currency-summary";

const subject = "Transaction alert for your ICICI Bank Credit Card";
const body =
  "Your ICICI Bank Credit Card XX1234 has been used for a transaction of USD 50.25 on Dec 06, 2026 at 11:05:26. Info: TEST* MERCHANT. The Available Credit Limit on your card is INR 32,230.89 and Total Credit Limit is INR 60,000.00.";
const parsed = parsePaymentEmail(
  `${subject}\n${body}`,
  "2026-12-06",
  "usd",
).transaction!;
const receipt = receiptFromMessage(
  {
    id: "alert",
    payload: {
      mimeType: "text/plain",
      headers: [
        { name: "Subject", value: subject },
        { name: "From", value: "credit_cards@icici.bank.in" },
      ],
      body: { data: Buffer.from(body).toString("base64url") },
    },
  },
  "owner@example.com",
  "expense",
);
const usd: Transaction = {
  ...parsed,
  messageId: "alert",
  connectionId: "inbox",
  reference: "same-ref",
  receipt,
};
const inr: Transaction = {
  ...usd,
  id: "inr",
  currency: undefined,
  amount: 5025,
  messageId: "other-alert",
  receipt: undefined,
};

test("foreign card alert preserves amount, currency, funding and merchant separately from category", () => {
  assert.equal(usd.amount, 5025);
  assert.equal(usd.currency, "USD");
  assert.equal(usd.method, "Card");
  assert.equal(usd.cardType, "credit");
  assert.equal(usd.receipt?.cardIdentity?.last4, "1234");
  assert.equal(usd.receipt?.cardIdentity?.issuer, "ICICI");
  assert.equal(usd.review, true);
  assert.deepEqual(usd.reviewReasons, ["uncategorized"]);
  assert.equal(transactionMoney(usd), "USD 50.25");
  assert.match(paymentIdentityLabel(usd), /ICICI.*Credit card.*1234/);
});

test("minor units respect currency precision and reject truncation or invalid amounts", () => {
  assert.equal(toMinorUnits("50.25", "USD"), 5025);
  assert.equal(toMinorUnits("1234", "JPY"), 1234);
  assert.equal(decimalAmount(1234, "JPY"), "1234");
  assert.equal(toMinorUnits("1.234", "KWD"), 1234);
  assert.throws(() => toMinorUnits("1.234", "USD"));
  assert.throws(() => toMinorUnits("50.25", "JPY"));
  assert.throws(() => toMinorUnits("0", "USD"));
  assert.throws(() => toMinorUnits("1", "XXX" as "USD"));
  assert.match(currencyMoney(1234, "KWD"), /1\.234/);
});

test("INR totals, categories, sources and charts do not add USD minor units", () => {
  assert.deepEqual(totals([inr, usd]), {
    spending: 5025,
    refunds: 0,
    income: 0,
  });
  const summary = monthlySummary([inr, usd], [], "2026-12", "2026-12-09");
  assert.equal(summary.figures.spending, 5025);
  assert.equal(summary.grouped[0].value, 5025);
  assert.equal(summary.grouped[0].count, 1);
  assert.equal(summary.merchants[0].count, 1);
  assert.equal(summary.paymentSources.sources[0].value, 5025);
  assert.equal(summary.chart.at(-1)?.spent, 50.25);
  assert.equal(summary.monthly.length, 2);
  assert.deepEqual(currencyTotals([inr, usd]), [
    { currency: "USD", spending: 5025, refunds: 0, income: 0, payments: 1 },
  ]);
});

test("foreign refunds and income stay separate and excluded or merged records do not contribute", () => {
  const groups = currencyTotals([
    usd,
    { ...usd, id: "refund", kind: "refund", amount: 1000 },
    { ...usd, id: "income", kind: "income", amount: 2000 },
    { ...usd, id: "transfer", kind: "transfer" },
    {
      ...usd,
      id: "excluded",
      importReview: {
        status: "excluded",
        reason: "user-excluded",
        checkedAt: "now",
      },
    },
  ]);
  assert.deepEqual(groups, [
    {
      currency: "USD",
      spending: 5025,
      refunds: 1000,
      income: 2000,
      payments: 1,
    },
  ]);
});

test("same reference and minor units in different currencies are separate payments", () => {
  assert.equal(duplicateOf(usd, [inr]), undefined);
  assert.equal(duplicateCandidate(usd, inr), null);
  assert.equal(
    duplicateOf({ ...inr, id: "explicit", currency: "INR" }, [inr])?.id,
    "inr",
  );
});

test("native currency payments automatically match the same registered credit card", () => {
  const accounts = previewAccounts(
    [usd],
    [],
    [
      {
        id: "card",
        kind: "credit",
        name: "Registered ICICI card",
        bank: "ICICI",
        last4: "",
        bindings: [],
      },
    ],
  );
  const account = accountForTransaction(usd, accounts, [])!;
  assert.equal(account.last4, "1234");
  const summary = previewAccountSummary(account, [usd], "2026-12", []);
  assert.equal(summary.spending, 0);
  assert.equal(summary.payments, 1);
  assert.equal(summary.foreignSpending[0].spending, 5025);
  assert.equal(
    enrichCardReceipt(usd, receipt)?.receipt?.cardIdentity?.status ??
      usd.receipt?.cardIdentity?.status,
    "identified",
  );
  assert.equal(
    enrichCardReceipt({ ...usd, currency: "INR" }, receipt)?.receipt
      ?.cardIdentity?.status,
    "unverified",
  );
});

test("currency filters and card detail search keep drill-down results explicit", () => {
  const filters = {
    month: "2026-12",
    query: "",
    category: "All categories",
    method: "All methods",
    reviewOnly: false,
    currency: "USD",
  };
  assert.deepEqual(
    filterTransactions([inr, usd], filters).map((item) => item.id),
    ["usd"],
  );
  assert.deepEqual(
    filterTransactions([inr, usd], { ...filters, query: "HDFC" }),
    [],
  );
  assert.equal(
    filterTransactions([inr, usd], { ...filters, query: "ICICI" }).length,
    1,
  );
});

test("CSV and demo persistence preserve native currencies while old INR data still loads", () => {
  const roundtrip = parseCsv(exportCsv([inr, usd]));
  assert.equal(currencyOf(roundtrip[0]), "INR");
  assert.equal(roundtrip[1].currency, "USD");
  assert.equal(roundtrip[1].amount, 5025);
  const store = new Map<string, string>();
  writeDemoSnapshot(
    { setItem: (key, value) => store.set(key, value) },
    { items: [inr, usd], rules: [], budgets: [] },
  );
  const loaded = readDemoSnapshot({ getItem: (key) => store.get(key) || null });
  assert.equal(loaded.items[1].currency, "USD");
  assert.equal(loaded.items[1].amount, 5025);
});

test("editing a category on a foreign payment preserves its native amount and currency", () => {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    amount: "50.25",
    date: "2026-12-06",
    merchant: usd.merchant,
    method: "Card",
    kind: "expense",
    account: usd.account,
  }))
    data.set(key, value);
  const edited = transactionFromForm(data, usd, "Travel");
  assert.equal(edited.amount, 5025);
  assert.equal(edited.currency, "USD");
  assert.equal(edited.category, "Travel");
});

test("readable rows and summaries show currency and the identified card without rupee substitution", () => {
  const markup = renderToStaticMarkup(
    createElement(TransactionRow, {
      transaction: usd,
      onEdit: () => {},
    }),
  );
  assert.match(markup, /USD/);
  assert.match(markup, /50\.25/);
  assert.match(markup, /ICICI/);
  assert.match(markup, /1234/);
  assert.doesNotMatch(markup, /₹/);
  const summary = renderToStaticMarkup(
    createElement(CurrencySummary, { items: [usd] }),
  );
  assert.match(summary, /kept separate from INR totals/);
});

test("foreign promotions and future debits remain excluded", () => {
  for (const text of [
    "Exclusive offer\nSpend USD 50 using your credit card to earn rewards.",
    "Payment reminder\nYour ICICI Credit Card XX1234 will be used for a transaction of USD 50 tomorrow.",
  ])
    assert.equal(
      parsePaymentEmail(text, "2026-12-06", "not-payment").transaction,
      null,
    );
});
