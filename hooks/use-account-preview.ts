"use client";
import { useEffect, useMemo, useState } from "react";
import type { Transaction } from "@/lib/domain";
import type { PaymentSourceRule } from "@/types/payment-source";
import type { AccountKind, FinancialAccount } from "@/types/account-preview";
import {
  accountForTransaction,
  accountFundingSources,
  previewAccounts,
  previewAccountSummary,
  savePreviewAccount,
} from "@/lib/expenses/account-preview";
import { useAccountRegistry } from "./use-account-registry";
import type { AccountRegistry } from "@/lib/expenses/account-registry";

export function useAccountPreview(
  owner: string,
  items: Transaction[],
  rules: PaymentSourceRule[],
  month: string,
) {
  const registry = useAccountRegistry(owner);
  const [loadedOwner, setLoadedOwner] = useState<string | null>(null);
  const [selectedId, selectAccount] = useState<string | null>(null);
  const [editor, setEditor] = useState<{
    kind: AccountKind;
    account?: FinancialAccount;
    base: AccountRegistry;
  } | null>(null);
  useEffect(() => {
    setLoadedOwner(owner);
    selectAccount(null);
    setEditor(null);
  }, [owner]);
  const saved = registry.snapshot.accounts;
  const accounts = useMemo(
    () => previewAccounts(items, rules, saved),
    [items, rules, saved],
  );
  const sources = useMemo(
    () => accountFundingSources(items, rules),
    [items, rules],
  );
  const summaries = useMemo(
    () =>
      accounts.map((account) =>
        previewAccountSummary(account, items, month, rules),
      ),
    [accounts, items, month, rules],
  );
  const unassigned = useMemo(
    () => items.filter((item) => !accountForTransaction(item, accounts, rules)),
    [items, accounts, rules],
  );
  const selected = accounts.find((account) => account.id === selectedId);
  const detailItems = useMemo(
    () =>
      selectedId === "unassigned"
        ? unassigned
        : selected
          ? items.filter(
              (item) =>
                accountForTransaction(item, accounts, rules)?.id ===
                selected.id,
            )
          : [],
    [selectedId, selected, unassigned, items, accounts, rules],
  );
  const detailMonthly = useMemo(
    () => detailItems.filter((item) => item.date.startsWith(month)),
    [detailItems, month],
  );
  const bankMonthly = useMemo(
    () =>
      items.filter(
        (item) =>
          item.date.startsWith(month) &&
          accountForTransaction(item, accounts, rules)?.kind === "bank",
      ),
    [items, accounts, rules, month],
  );
  const creditMonthly = useMemo(
    () =>
      items.filter(
        (item) =>
          item.date.startsWith(month) &&
          accountForTransaction(item, accounts, rules)?.kind === "credit",
      ),
    [items, accounts, rules, month],
  );
  return {
    ready: registry.ready,
    error: registry.error,
    reload: registry.reload,
    accounts,
    summaries,
    sources,
    unassigned,
    selectedId: loadedOwner === owner ? selectedId : null,
    selected,
    detailItems,
    detailMonthly,
    bankMonthly,
    creditMonthly,
    selectAccount,
    editor: loadedOwner === owner ? editor : null,
    setEditor: (
      value: { kind: AccountKind; account?: FinancialAccount } | null,
    ) => {
      setEditor(value ? { ...value, base: registry.snapshot } : null);
    },
    save: async (account: FinancialAccount) => {
      if (!editor) return;
      await registry.save(
        savePreviewAccount(editor.base.accounts, account),
        editor.base,
      );
      setEditor(null);
    },
    remove: async (account: FinancialAccount) => {
      if (!editor) return;
      await registry.save(
        editor.base.accounts.filter((item) => item.id !== account.id),
        editor.base,
      );
      setEditor(null);
      selectAccount(null);
    },
  };
}
