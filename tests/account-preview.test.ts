import { test } from "node:test";
import assert from "node:assert/strict";
import { totals, type Transaction } from "../lib/domain";
import {
  accountForTransaction,
  accountFundingId,
  accountFundingSources,
  previewAccounts,
  previewAccountSummary,
  accountFromForm,
  savePreviewAccount,
  canonicalAccountBinding,
} from "../lib/expenses/account-preview";
import {
  readAccountPreview,
  writeAccountPreview,
} from "../services/account-preview-storage";
import type { FinancialAccount } from "../types/account-preview";

const upi: Transaction = {
  id: "upi",
  amount: 37800,
  merchant: "Zepto",
  date: "2026-12-08",
  method: "UPI",
  account: "HDFC •• 3841",
  source: "Gmail",
  kind: "expense",
  category: "Groceries",
  review: false,
};
const transfer: Transaction = {
  ...upi,
  id: "bank",
  method: "Bank transfer",
  amount: 10000,
};
const card: Transaction = {
  ...upi,
  id: "credit",
  method: "Card",
  cardType: "credit",
  account: "HDFC Credit card •• 4328",
  amount: 142200,
};
const debit: Transaction = {
  ...upi,
  id: "debit",
  method: "Card",
  cardType: "debit",
  account: "Card •• 8324",
  amount: 14900,
};
const items = [upi, transfer, card, debit];
const registeredCredit: FinancialAccount = {
  id: "registered-credit",
  kind: "credit",
  name: "Diners",
  bank: "HDFC",
  last4: "4328",
  bindings: [accountFundingId(card, [])],
};

test("registered credit cards remain exactly two across months and new unidentified alerts", () => {
  const rubyx: FinancialAccount = {
    id: "rubyx",
    kind: "credit",
    name: "ICICI Rubyx",
    bank: "ICICI",
    last4: "",
    bindings: [],
  };
  const extra: Transaction[] = [
    {
      ...card,
      id: "unknown",
      account: "Unidentified account",
      date: "2026-11-02",
    },
    {
      ...card,
      id: "debit-mislabelled",
      account: debit.account,
      cardType: "credit",
    },
    {
      ...card,
      id: "next-month",
      account: "Unknown card •• 4444",
      date: "2027-01-02",
    },
  ];
  const registry = previewAccounts(
    [...items, ...extra],
    [],
    [registeredCredit, rubyx],
  );
  assert.deepEqual(
    registry
      .filter((account) => account.kind === "credit")
      .map((account) => account.name),
    ["Diners", "ICICI Rubyx"],
  );
  for (const item of extra)
    assert.equal(accountForTransaction(item, registry, []), undefined);
  for (const month of ["2026-11", "2026-12", "2027-01"])
    assert.equal(
      registry
        .filter((account) => account.kind === "credit")
        .map((account) =>
          previewAccountSummary(account, [...items, ...extra], month, []),
        ).length,
      2,
    );
});

test("card classification changes do not split identities and legacy links continue to match", () => {
  const unknown = { ...card, cardType: undefined, account: "Account •• 4328" };
  const known = { ...unknown, id: "known", cardType: "credit" as const };
  assert.equal(accountFundingId(unknown, []), accountFundingId(known, []));
  const legacy = JSON.stringify([
    "Card:account:account •• 4328",
    "Credit card",
  ]);
  assert.equal(canonicalAccountBinding(legacy), accountFundingId(known, []));
  const profile = { ...registeredCredit, bindings: [legacy] };
  const registry = previewAccounts([unknown, known], [], [profile]);
  assert.equal(accountForTransaction(unknown, registry, [])?.id, profile.id);
  assert.equal(accountForTransaction(known, registry, [])?.id, profile.id);
  assert.equal(
    previewAccountSummary(registry[0], [unknown, known], "2026-12", [])
      .payments,
    2,
  );
});

test("conflicting debit and credit alerts form one uncertain source, never two credit-card profiles", () => {
  const conflicting = {
    ...debit,
    id: "conflicting",
    cardType: "credit" as const,
  };
  const sources = accountFundingSources([debit, conflicting], []);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].channel, "Card type unknown");
  assert.match(sources[0].name, /Conflicting card alerts/);
  assert.equal(previewAccounts([debit, conflicting], [], []).length, 0);
});

test("bank accounts combine UPI and bank transfers while credit cards stay separate", () => {
  const accounts = previewAccounts(items, [], [registeredCredit]);
  assert.equal(accounts.length, 2);
  const bank = accounts.find((account) => account.kind === "bank")!;
  assert.equal(bank.last4, "3841");
  assert.equal(bank.bindings.length, 2);
  assert.equal(
    previewAccountSummary(bank, items, "2026-12", []).spending,
    47800,
  );
  assert.equal(accountForTransaction(card, accounts, [])?.kind, "credit");
  assert.equal(accountForTransaction(debit, accounts, []), undefined);
});
test("account summaries and unassigned spending reconcile without modifying original records", () => {
  const before = JSON.stringify(items);
  const accounts = previewAccounts(items, [], []);
  const assigned = accounts.reduce(
    (sum, account) =>
      sum + previewAccountSummary(account, items, "2026-12", []).spending,
    0,
  );
  const unassigned = items.filter(
    (item) => !accountForTransaction(item, accounts, []),
  );
  assert.equal(assigned + totals(unassigned).spending, totals(items).spending);
  assert.equal(JSON.stringify(items), before);
});
test("linking a debit card to its bank is explicit and does not claim a second credit card", () => {
  const bank = previewAccounts(items, [], []).find(
    (account) => account.kind === "bank",
  )!;
  const linked = {
    ...bank,
    bindings: [...bank.bindings, accountFundingId(debit, [])],
  };
  const accounts = previewAccounts(items, [], [linked, registeredCredit]);
  assert.equal(accountForTransaction(debit, accounts, [])?.id, bank.id);
  assert.equal(accountForTransaction(card, accounts, [])?.kind, "credit");
  assert.equal(previewAccountSummary(linked, items, "2026-12", []).payments, 3);
});
test("moving a source to another preview account never assigns it twice", () => {
  const original = previewAccounts(items, [], [])[0];
  const other: FinancialAccount = {
    ...original,
    id: "added:other",
    name: "Everyday",
    bindings: [accountFundingId(upi, [])],
  };
  const saved = savePreviewAccount([original], other);
  const accounts = previewAccounts(items, [], saved);
  assert.equal(
    accounts.filter((account) =>
      account.bindings.includes(accountFundingId(upi, [])),
    ).length,
    1,
  );
  assert.equal(accountForTransaction(upi, accounts, [])?.id, "added:other");
});
test("different bank names stay separate and credit-card alerts never create profiles", () => {
  const accounts = previewAccounts(
    [
      upi,
      { ...upi, id: "icici", account: "ICICI •• 3841" },
      card,
      { ...card, id: "other-card", account: "ICICI Credit card •• 4328" },
    ],
    [],
    [],
  );
  assert.equal(accounts.length, 2);
  assert.ok(accounts.every((account) => account.kind === "bank"));
});
test("cash, unidentified accounts and unknown card types stay unassigned until linked", () => {
  const unknowns: Transaction[] = [
    { ...upi, account: "Unidentified account" },
    { ...card, cardType: undefined, account: "Account •• 1111" },
    { ...upi, id: "cash", method: "Cash" },
  ];
  assert.equal(previewAccounts(unknowns, [], []).length, 0);
  const sources = accountFundingSources(unknowns, []);
  const form = new FormData();
  form.set("name", "My card");
  form.set("bank", "HDFC");
  form.set("last4", "1111");
  form.append("bindings", accountFundingId(unknowns[1], []));
  const account = accountFromForm(form, undefined, "credit", sources);
  assert.equal(
    accountForTransaction(
      unknowns[1],
      previewAccounts(unknowns, [], [account]),
      [],
    )?.id,
    account.id,
  );
});
test("account summary excludes other months, refunds, transfers and excluded imports from spending", () => {
  const all: Transaction[] = [
    upi,
    { ...upi, id: "prior", date: "2026-11-08" },
    { ...upi, id: "refund", kind: "refund" },
    { ...upi, id: "repayment", kind: "transfer" },
    {
      ...upi,
      id: "excluded",
      importReview: {
        status: "excluded",
        reason: "user-excluded",
        checkedAt: "now",
      },
    },
  ];
  const account = previewAccounts(all, [], [])[0];
  assert.equal(
    previewAccountSummary(account, all, "2026-12", []).spending,
    37800,
  );
  assert.equal(previewAccountSummary(account, all, "2026-12", []).payments, 1);
});
test("preview form accepts only last four digits and appropriate source types", () => {
  const form = new FormData();
  form.set("name", "My card");
  form.set("last4", "1234567890123456");
  assert.throws(
    () =>
      accountFromForm(
        form,
        undefined,
        "credit",
        accountFundingSources(items, []),
      ),
    /last four/,
  );
  form.set("last4", "4328");
  form.append("bindings", accountFundingId(upi, []));
  assert.throws(
    () =>
      accountFromForm(
        form,
        undefined,
        "credit",
        accountFundingSources(items, []),
      ),
    /account type/,
  );
  form.delete("bindings");
  assert.equal(
    accountFromForm(form, undefined, "credit", []).bindings.length,
    0,
  );
});
test("account cache ignores the retired layout preference and preserves owner-isolated profiles", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) || null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
  const settings = {
    accounts: previewAccounts(items, [], []),
  };
  writeAccountPreview(storage, "first-user", settings);
  values.set(
    "spendwise-account-preview-v1:first-user",
    JSON.stringify({ ...settings, mode: "classic" }),
  );
  assert.deepEqual(readAccountPreview(storage, "first-user"), settings);
  assert.deepEqual(readAccountPreview(storage, "second-user"), {
    accounts: [],
  });
  assert.equal(values.has("spendwise-demo-v1"), false);
  assert.deepEqual(
    readAccountPreview({ getItem: () => "broken" }, "first-user"),
    { accounts: [] },
  );
});
