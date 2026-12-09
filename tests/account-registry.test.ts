import { test } from "node:test";
import assert from "node:assert/strict";
import {
  accountRegistrySchema,
  needsAccountMigration,
  registryFromRow,
} from "../lib/expenses/account-registry";
import {
  previewAccounts,
  accountForTransaction,
} from "../lib/expenses/account-preview";
import {
  readAccountPreview,
  writeAccountPreview,
} from "../services/account-preview-storage";
import type { FinancialAccount } from "../types/account-preview";
import type { Transaction } from "../lib/domain";

const cards: FinancialAccount[] = [
  {
    id: "diners",
    kind: "credit",
    name: "Diners",
    bank: "HDFC",
    last4: "4328",
    bindings: [],
  },
  {
    id: "rubyx",
    kind: "credit",
    name: "ICICI Rubyx",
    bank: "ICICI",
    last4: "8006",
    bindings: [],
  },
];
test("a fresh browser loads both profiles and their funding identities from the cloud record", () => {
  const emptyBrowser = { getItem: () => null };
  assert.deepEqual(readAccountPreview(emptyBrowser, "owner").accounts, []);
  const remote = registryFromRow({
    account_registry: cards,
    account_registry_version: 1,
  });
  assert.equal(needsAccountMigration(remote, []), false);
  const transaction: Transaction = {
    id: "usd",
    amount: 5025,
    currency: "USD",
    merchant: "Merchant",
    date: "2026-12-06",
    category: "Other",
    method: "Card",
    kind: "expense",
    account: "Account •• 8006",
    source: "Gmail",
    review: true,
    receipt: {
      contact: { direction: "to" },
      cardIdentity: {
        version: 1,
        status: "identified",
        issuer: "ICICI",
        type: "credit",
        last4: "8006",
      },
    },
  };
  const accounts = previewAccounts([transaction], [], remote.accounts);
  assert.equal(
    accounts.filter((account) => account.kind === "credit").length,
    2,
  );
  assert.equal(accountForTransaction(transaction, accounts, [])?.id, "rubyx");
});
test("only an uninitialized cloud registry imports local preview profiles", () => {
  const pending = registryFromRow({
    account_registry: null,
    account_registry_version: 0,
  });
  assert.equal(needsAccountMigration(pending, cards), true);
  assert.equal(needsAccountMigration(pending, []), false);
  const removed = registryFromRow({
    account_registry: [],
    account_registry_version: 5,
  });
  assert.equal(needsAccountMigration(removed, cards), false);
  assert.equal(
    needsAccountMigration(
      registryFromRow({ account_registry: cards, account_registry_version: 2 }),
      cards,
    ),
    false,
  );
});
test("registry validation rejects overlapping funding links, duplicate profiles and full card numbers", () => {
  assert.throws(() => accountRegistrySchema.parse([cards[0], cards[0]]));
  assert.throws(() =>
    accountRegistrySchema.parse(
      cards.map((card) => ({ ...card, bindings: ["one-source"] })),
    ),
  );
  assert.throws(() =>
    accountRegistrySchema.parse([{ ...cards[0], last4: "1234567812345678" }]),
  );
  assert.equal(accountRegistrySchema.parse(cards).length, 2);
});
test("local cache remains owner-isolated and cannot restore a cloud-deleted card", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) || null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
  writeAccountPreview(storage, "first", { accounts: cards });
  const deletedRemote = registryFromRow({
    account_registry: [],
    account_registry_version: 8,
  });
  assert.equal(
    needsAccountMigration(
      deletedRemote,
      readAccountPreview(storage, "first").accounts,
    ),
    false,
  );
  assert.deepEqual(readAccountPreview(storage, "second").accounts, []);
  assert.equal(values.has("spendwise-demo-v1"), false);
  assert.deepEqual(readAccountPreview(storage, "first").accounts, cards);
});
