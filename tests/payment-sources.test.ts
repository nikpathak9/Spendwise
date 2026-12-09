import { test } from "node:test";
import assert from "node:assert/strict";
import type { Transaction } from "../lib/domain";
import { totals } from "../lib/domain";
import { parsePaymentEmail } from "../lib/parser";
import {
  paymentSourceBreakdown,
  paymentSourceKey,
  paymentSourceName,
  paymentChannel,
  paymentSourceRuleFromForm,
} from "../lib/expenses/payment-sources";
import { filterTransactions, monthlySummary } from "../lib/expenses/selectors";
import { parseCsv, exportCsv } from "../lib/csv";
import {
  readDemoSnapshot,
  writeDemoSnapshot,
} from "../lib/expenses/demo-storage";
import type { PaymentSourceRule } from "../types/payment-source";
import { transactionFromForm } from "../lib/expenses/transaction-form";

const base: Transaction = {
  id: "upi",
  amount: 37800,
  merchant: "Zepto",
  date: "2026-12-08",
  method: "UPI",
  kind: "expense",
  category: "Groceries",
  account: "Account •• 3841",
  source: "Gmail",
  review: false,
};
const credit: Transaction = {
  ...base,
  id: "credit",
  method: "Card",
  account: "Card •• 4328",
  cardType: "credit",
  amount: 10000,
};
const debit: Transaction = {
  ...credit,
  id: "debit",
  account: "Card •• 8324",
  cardType: "debit",
  amount: 20000,
};

test("editing payment methods clears incompatible card and payer details", () => {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    amount: "378",
    merchant: "Zepto",
    date: base.date,
    method: "UPI",
    kind: "expense",
    account: base.account,
    payerUpiId: "sampleuser@ybl",
  }))
    form.set(key, value);
  const upi = transactionFromForm(form, credit, base.category);
  assert.equal(upi.cardType, undefined);
  assert.equal(upi.payerUpiId, "sampleuser@ybl");
  form.set("method", "Card");
  form.set("cardType", "debit");
  const card = transactionFromForm(form, upi, base.category);
  assert.equal(card.payerUpiId, undefined);
  assert.equal(card.cardType, "debit");
  form.set("cardType", "unknown-value");
  assert.throws(
    () => transactionFromForm(form, card, base.category),
    /card type/,
  );
});

test("UPI, debit, credit and other payment channels reconcile exactly with spending", () => {
  const items: Transaction[] = [
    base,
    credit,
    debit,
    { ...credit, id: "unknown", cardType: undefined, account: "Card •• 4567" },
    { ...base, id: "bank", method: "Bank transfer" },
    { ...base, id: "cash", method: "Cash" },
    { ...base, id: "refund", kind: "refund" },
    { ...base, id: "income", kind: "income" },
    { ...base, id: "repayment", kind: "transfer" },
    {
      ...base,
      id: "excluded",
      importReview: {
        status: "excluded",
        reason: "user-excluded",
        checkedAt: "now",
      },
    },
  ];
  const breakdown = paymentSourceBreakdown(items);
  assert.equal(
    breakdown.channels.reduce((sum, group) => sum + group.value, 0),
    totals(items).spending,
  );
  assert.equal(
    breakdown.sources.reduce((sum, group) => sum + group.count, 0),
    6,
  );
  assert.deepEqual(
    breakdown.channels.map((group) => [group.name, group.count]),
    [
      ["UPI", 1],
      ["Debit card", 1],
      ["Credit card", 1],
      ["Card type unknown", 1],
      ["Bank transfer", 1],
      ["Cash", 1],
    ],
  );
});

test("new receipts retain explicit debit and credit card types and never turn a payee VPA into your UPI ID", () => {
  for (const type of ["Debit", "Credit"]) {
    const parsed = parsePaymentEmail(
      `A payment was made using your ${type} Card\nINR 500 paid to Myntra using your ${type} Card ending 4328.\nIf you did not make this UPI transaction contact support.`,
      base.date,
      "new",
    ).transaction!;
    assert.equal(parsed.method, "Card");
    assert.equal(parsed.cardType, type.toLowerCase());
  }
  const upi = parsePaymentEmail(
    "UPI payment\nINR 378 debited from account ending 3841 towards VPA shop@ybl (Zepto).",
    base.date,
    "upi",
  ).transaction!;
  assert.equal(upi.payerUpiId, undefined);
  const own = parsePaymentEmail(
    "UPI payment\nINR 378 paid to Zepto.\nYour UPI ID: sampleuser@ybl",
    base.date,
    "own",
  ).transaction!;
  assert.equal(own.payerUpiId, "sampleuser@ybl");
});

test("legacy receipt titles and account labels identify cards without guessing unknown types", () => {
  assert.equal(
    paymentChannel({
      ...credit,
      cardType: undefined,
      receipt: {
        contact: { direction: "to" },
        subject: "A payment was made using your Credit Card",
      },
    }),
    "Credit card",
  );
  assert.equal(
    paymentChannel({
      ...credit,
      cardType: undefined,
      account: "HDFC Debit •• 1234",
    }),
    "Debit card",
  );
  assert.equal(
    paymentChannel({
      ...credit,
      cardType: undefined,
      merchant: "your HDFC Bank Debit Card ending 8324 at YOUTUBE",
    }),
    "Debit card",
  );
  assert.equal(
    paymentChannel({ ...credit, cardType: undefined }),
    "Card type unknown",
  );
});

test("saved source names and card types apply to existing and future matching payments without modifying amounts", () => {
  const unknown = { ...credit, cardType: undefined };
  const rules: PaymentSourceRule[] = [
    { key: paymentSourceKey(base), label: "sampleuser@ybl" },
    {
      key: paymentSourceKey(unknown),
      label: "My credit card",
      cardType: "credit",
    },
  ];
  assert.equal(paymentSourceName(base, rules), "sampleuser@ybl");
  assert.equal(paymentChannel(unknown, rules), "Credit card");
  assert.equal(
    paymentChannel({ ...unknown, id: "next-import" }, rules),
    "Credit card",
  );
  assert.equal(
    paymentSourceBreakdown([base, unknown], rules).sources.find(
      (group) => group.method === "UPI",
    )?.name,
    "sampleuser@ybl",
  );
  assert.equal(totals([unknown]).spending, 10000);
});

test("source and channel drill-downs match displayed counts and totals", () => {
  const items = [
    base,
    { ...base, id: "another" },
    credit,
    debit,
    { ...base, id: "last-month", date: "2026-11-30" },
  ];
  const rules = [{ key: paymentSourceKey(base), label: "sampleuser@ybl" }];
  const summary = monthlySummary(items, [], "2026-12", "2026-12-08", rules);
  for (const source of summary.paymentSources.sources) {
    const selected = filterTransactions(
      items,
      {
        month: "2026-12",
        query: "",
        category: "All categories",
        method: source.channel,
        reviewOnly: false,
        sourceKey: source.key,
        expenseOnly: true,
      },
      rules,
    );
    assert.equal(selected.length, source.count);
    assert.equal(totals(selected).spending, source.value);
  }
  assert.equal(
    filterTransactions(items, {
      month: "2026-12",
      query: "",
      category: "All categories",
      method: "Card",
      reviewOnly: false,
    }).length,
    2,
  );
});

test("unidentified accounts and differently named banks do not share source rules", () => {
  assert.notEqual(
    paymentSourceKey(base),
    paymentSourceKey({ ...base, account: "Other bank •• 3841" }),
  );
  assert.notEqual(
    paymentSourceKey({ ...base, account: "Unidentified account" }),
    paymentSourceKey({ ...base, id: "other", account: "Unidentified account" }),
  );
  assert.notEqual(
    paymentSourceKey({ ...base, payerUpiId: "first@ybl" }),
    paymentSourceKey({ ...base, payerUpiId: "second@ybl" }),
  );
});

test("source form validation supports reverting a name or card classification", () => {
  const source = paymentSourceBreakdown([credit]).sources[0];
  const data = new FormData();
  data.set("label", "Personal credit card");
  data.set("cardType", "credit");
  assert.deepEqual(paymentSourceRuleFromForm(data, source), {
    key: source.key,
    label: "Personal credit card",
    cardType: "credit",
  });
  data.set("label", "");
  data.set("cardType", "");
  assert.deepEqual(paymentSourceRuleFromForm(data, source), {
    key: source.key,
    label: "",
  });
  data.set("cardType", "invalid");
  assert.throws(() => paymentSourceRuleFromForm(data, source));
});

test("CSV and existing demo storage retain payment-source details", () => {
  const own = { ...base, payerUpiId: "sampleuser@ybl" };
  const csv = parseCsv(exportCsv([own, credit]));
  assert.equal(csv[0].payerUpiId, own.payerUpiId);
  assert.equal(csv[1].cardType, "credit");
  const snapshot = {
    items: [own, credit],
    budgets: [],
    rules: [],
    paymentSources: [{ key: paymentSourceKey(base), label: "sampleuser@ybl" }],
  };
  let saved = "";
  writeDemoSnapshot(
    {
      setItem: (_key, value) => {
        saved = value;
      },
    },
    snapshot,
  );
  assert.deepEqual(readDemoSnapshot({ getItem: () => saved }), snapshot);
});
