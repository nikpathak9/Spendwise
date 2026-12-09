import { test } from "node:test";
import assert from "node:assert/strict";
import type { Transaction } from "../lib/domain";
import type { AccountScope, FinancialAccount } from "../types/account-preview";
import { accountFundingId } from "../lib/expenses/account-preview";
import {
  accountScopeLabel,
  scopeTransactions,
} from "../lib/expenses/account-scope";
import { monthlySpending, spendingCurrencies } from "../lib/expenses/spending";
import { filterTransactions } from "../lib/expenses/selectors";
import { exportCsv, parseCsv } from "../lib/csv";

const upi: Transaction = {
  id: "upi",
  amount: 37800,
  merchant: "Zepto",
  date: "2026-12-09",
  category: "Groceries",
  method: "UPI",
  account: "HDFC 3841",
  source: "Gmail",
  kind: "expense",
  review: false,
};
function card(
  id: string,
  issuer: string,
  type: "debit" | "credit",
  last4: string,
): Transaction {
  return {
    ...upi,
    id,
    method: "Card",
    account: "Unidentified account",
    receipt: {
      contact: { direction: "to" },
      cardIdentity: {
        version: 1,
        status: "identified",
        issuer,
        type,
        last4,
        method: "Card",
      },
    },
  };
}
const bankTransfer: Transaction = {
  ...upi,
  id: "bank-transfer",
  method: "Bank transfer",
  amount: 10000,
};
const debit = card("debit", "HDFC", "debit", "8324");
const diners = card("diners", "HDFC", "credit", "4328");
const rubyx = card("rubyx", "ICICI", "credit", "4328");
const unknown = card("unknown", "HDFC", "credit", "9999");
const sbi: Transaction = {
  ...upi,
  id: "sbi",
  account: "SBI 1234",
  amount: 620000,
};
const cash: Transaction = {
  ...upi,
  id: "cash",
  method: "Cash",
  account: "Cash",
  amount: 14900,
};
const items = [upi, bankTransfer, debit, diners, rubyx, unknown, sbi, cash];
const accounts: FinancialAccount[] = [
  {
    id: "hdfc",
    kind: "bank",
    name: "HDFC account",
    bank: "HDFC",
    last4: "3841",
    bindings: [upi, bankTransfer, debit].map((item) =>
      accountFundingId(item, []),
    ),
  },
  {
    id: "sbi",
    kind: "bank",
    name: "SBI account",
    bank: "SBI",
    last4: "1234",
    bindings: [accountFundingId(sbi, [])],
  },
  {
    id: "diners",
    kind: "credit",
    name: "Diners",
    bank: "HDFC",
    last4: "4328",
    bindings: [accountFundingId(diners, [])],
  },
  {
    id: "rubyx",
    kind: "credit",
    name: "ICICI Rubyx",
    bank: "ICICI",
    last4: "4328",
    bindings: [accountFundingId(rubyx, [])],
  },
];
const ids = (scope: AccountScope) =>
  scopeTransactions(items, scope, accounts).map((item) => item.id);

test("a bank scope combines linked UPI, transfers and debit-card alerts", () => {
  assert.deepEqual(ids("account:hdfc"), ["upi", "bank-transfer", "debit"]);
  assert.deepEqual(ids("bank"), ["upi", "bank-transfer", "debit", "sbi"]);
});
test("credit-card scopes distinguish issuers even when last four and legacy account labels match", () => {
  assert.deepEqual(ids("account:diners"), ["diners"]);
  assert.deepEqual(ids("account:rubyx"), ["rubyx"]);
  assert.deepEqual(ids("credit"), ["diners", "rubyx"]);
  assert.deepEqual(ids("unassigned"), ["unknown", "cash"]);
});
test("bank, credit and unassigned scopes reconcile to all spending without mutating records", () => {
  const before = JSON.stringify(items);
  const total = monthlySpending(items, "2026-12", "INR");
  const parts = (["bank", "credit", "unassigned"] as const).map((scope) =>
    monthlySpending(
      scopeTransactions(items, scope, accounts),
      "2026-12",
      "INR",
    ),
  );
  assert.equal(
    parts.reduce((sum, part) => sum + part.spending, 0),
    total.spending,
  );
  assert.equal(
    parts.reduce((sum, part) => sum + part.count, 0),
    total.count,
  );
  assert.equal(JSON.stringify(items), before);
});
test("scoped category, merchant and CSV drill-downs retain amount, currency, month and account", () => {
  const records: Transaction[] = [
    ...items,
    { ...diners, id: "usd", currency: "USD", amount: 5025 },
    { ...diners, id: "refund", kind: "refund", amount: 1000 },
    { ...diners, id: "repayment", kind: "transfer", amount: 900000 },
    { ...diners, id: "old", date: "2026-11-30" },
    {
      ...diners,
      id: "excluded",
      importReview: { status: "excluded", checkedAt: "2026-12-09" },
    },
  ];
  const scoped = scopeTransactions(records, "account:diners", accounts);
  assert.deepEqual(spendingCurrencies(scoped, "2026-12"), ["INR", "USD"]);
  for (const currency of ["INR", "USD"] as const) {
    const summary = monthlySpending(scoped, "2026-12", currency);
    const filters = {
      month: "2026-12",
      query: "",
      category: "All categories",
      method: "All methods",
      reviewOnly: false,
      currency,
      expenseOnly: true,
      accountScope: "account:diners" as const,
    };
    const rows = filterTransactions(records, filters, [], accounts);
    const csvRows = parseCsv(exportCsv(rows));
    assert.equal(rows.length, summary.count);
    assert.equal(
      csvRows.reduce((sum, row) => sum + row.amount, 0),
      summary.spending,
    );
    for (const category of summary.categories)
      assert.equal(
        filterTransactions(
          records,
          { ...filters, category: category.name },
          [],
          accounts,
        ).length,
        category.count,
      );
    for (const merchant of summary.merchants)
      assert.equal(
        filterTransactions(
          records,
          { ...filters, merchantKey: merchant.key },
          [],
          accounts,
        ).length,
        merchant.count,
      );
  }
  assert.equal(monthlySpending(scoped, "2026-12", "INR").refunds, 1000);
});
test("removed accounts stay empty instead of falling back to all accounts", () => {
  const remaining = accounts.filter((account) => account.id !== "diners");
  assert.deepEqual(scopeTransactions(items, "account:diners", remaining), []);
  assert.equal(
    accountScopeLabel("account:diners", remaining),
    "Account unavailable",
  );
  assert.equal(
    accountScopeLabel("account:hdfc", accounts),
    "HDFC account · ••3841",
  );
});
test("account scope resolves against current bindings after a source is reassigned", () => {
  const binding = accountFundingId(upi, []);
  const updated = accounts.map((account) => ({
    ...account,
    bindings:
      account.id === "sbi"
        ? [...account.bindings, binding]
        : account.bindings.filter((value) => value !== binding),
  }));
  assert.ok(
    !scopeTransactions(items, "account:hdfc", updated).some(
      (item) => item.id === upi.id,
    ),
  );
  assert.ok(
    scopeTransactions(items, "account:sbi", updated).some(
      (item) => item.id === upi.id,
    ),
  );
});
